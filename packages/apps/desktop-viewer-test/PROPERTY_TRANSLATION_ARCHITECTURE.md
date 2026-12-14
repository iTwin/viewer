# iTwin Property Translation — Architecture Wiki

Updated: 14 December 2026.

## 1. Purpose and current behavior

The Electron desktop viewer translates selected iModel property labels and
eligible text values using a local Python service. Translation changes the
presentation only: it does not update the BIM database or raw property values.

The Properties widget has two independent selectors:

- **Property language:** defaults to **Original (iModel)**.
- **Tooltip language:** defaults to **English**.

There is no iModel-language selector. The source language is detected locally
from the selected element's original text. Hover over a property name or value
to see its corresponding text in the tooltip language. Selecting
**Original (iModel)** for either target preserves original text for that target.
Language choices last for the current renderer session.

## 2. Architecture

```text
Local .bim / .ibim
        |
iTwin PresentationPropertyDataProvider
        |
TranslatedPropertyDataProvider
        |
        +-- collect original labels and eligible values
        +-- detect source language through Electron IPC
        +-- look up source/target/text translation cache
        |
        +-- cache misses --> Electron backend --> HTTP on loopback
                                                    |
                                              FastAPI service
                                                    |
                                 langid detection / M2M100 translation
                                                    |
                                             CUDA GPU or CPU
        |
Cloned PropertyData and PropertyRecords
        |
Properties widget + translated native hover tooltips
```

### Components

| Component | Responsibility |
|---|---|
| [ViewerRoute](src/frontend/components/routes/ViewerRoute.tsx) | Registers the custom property provider, language controls and tooltip event handlers. |
| [PropertyLanguageSelector](src/frontend/components/PropertyLanguageSelector.tsx) | Offers the model's 100 languages and Original (iModel) for display and tooltips. |
| [Language state](src/frontend/services/propertyLanguage.ts) | Stores the two choices in memory and notifies providers when they change. |
| [TranslatedPropertyDataProvider](src/frontend/services/TranslatedPropertyDataProvider.ts) | Collects text, detects source language, batches and caches translations, clones records and supplies tooltip metadata. |
| [PropertyTranslationTooltip](src/frontend/components/PropertyTranslationTooltip.tsx) | Adds hidden row metadata and temporarily overrides the hovered cell element's native `title`, restoring it when the pointer or focus leaves. |
| [ViewerHandler](src/backend/ViewerHandler.ts) | Validates HTTP responses and bridges Electron IPC to the local API. |
| [FastAPI application](translation-api/app.py) | Detects language, loads the translation model and runs serialized inference. |

Tooltip integration uses the property grid's action-renderer extension to place
hidden metadata without reserving action-column width. It is not a visible info
button. The hover adapter depends on the installed App UI property-cell CSS
classes and should be checked when that dependency is upgraded.

### Selection and translation flow

1. Read the selected element's original property data.
2. Recursively collect category labels, property labels and eligible text values.
3. If either target is not Original, build a detection sample: up to 64 distinct
   strings, each limited to 2,000 characters, including the element label when
   available. The API classifies up to 6,000 joined characters.
4. Detect one source language for that selection. Detection is performed on
   provider requests requiring translation; it is not cached by the viewer.
5. Translate uncached display text, then uncached tooltip text. Skip inference
   for a target equal to the detected source. If display and tooltip targets are
   identical, reuse the same resolved translations.
6. Clone property records, preserving names, raw values, metadata and hierarchy.
   Change display labels/display values and attach tooltip label/value metadata.
7. Refresh the property grid when language choices change. Before additional
   batches, check that the choices are still current. Already-running API
   inference is not cancelled by a selector change.

If translation or detection fails, the provider logs the error, notifies the
user and returns original properties. It does not silently claim success.

## 3. AI models and inference

### M2M100

- Model: [facebook/m2m100_418M](https://huggingface.co/facebook/m2m100_418M).
- Type: multilingual encoder-decoder neural machine translation model.
- Published size: 418 million parameters; supports 100 languages.
- Model license: MIT, as declared by its model repository.
- Runtime: Hugging Face Transformers, PyTorch and SentencePiece.
- Not a general-purpose chat LLM, and not fine-tuned for BIM terminology.

The tokenizer is configured with the detected source language. Generation forces
the selected target-language token. The code uses evaluation/inference mode,
without explicit quantization or reduced precision. Generation otherwise uses
the model's defaults, including its configured beam search; the API limits
generation to 512 new tokens.

The model loads lazily once per API process. CUDA is selected when
`torch.cuda.is_available()` is true; otherwise the service uses CPU. Changing
language does not load another model. A lock serializes translation requests and
protects the shared tokenizer's mutable source-language setting.

### Language detection

`langid` 1.1.6 is a separate local statistical language classifier, not an LLM.
Unsupported detected languages are rejected. The classifier's score is currently
discarded: there is no confidence threshold or per-field detection.

## 4. Caching, batching and data protection

- Cache: up to 2,000 in-memory translations, keyed by source language, target
  language and original text. Oldest inserted keys are evicted when full.
- Cache is not persisted across renderer reloads and does not eliminate source
  detection requests.
- Viewer batches: up to 32 strings, normally up to 1,024 total characters.
  A single longer string is sent alone and remains subject to API limits.
- API limits: 1–64 nonempty strings per request, at most 2,000 characters per
  string, with a 512-token input limit.
- Numeric/raw values, stable property/category identifiers and the database
  remain unchanged.
- Text-value eligibility is deliberately conservative: string/text types only,
  no enums or links, and no technical identifier/name-like property names.
  Most eligible values are letter-only multiword text; certain East Asian
  unspaced strings are also accepted.
- Single words, strings containing numbers, combining marks or punctuation
  outside the supported pattern may remain untranslated. Label translation has
  different eligibility rules and accepts labels containing Unicode letters.

The API has no semantic correctness validator. Nonempty output of the expected
length can still be an incorrect translation.

## 5. Memory footprint

The following are historical observations from this workstation, not guaranteed
requirements or fresh measurements on every startup.

| Resource | Observation / estimate |
|---|---|
| Weight storage arithmetic | 418 million FP32 parameters require approximately 1.56 GiB, before runtime overhead; this is not a measured total allocation. |
| Downloaded checkpoint | Approximately 1.80 GiB for one observed large model file. |
| Hugging Face cache | 3.61 GiB observed, including two large cached files; not necessarily the minimum required download. |
| Host RAM | About 1.32 GiB API working set observed while using GPU; a separate CPU-service observation was about 2.3 GiB. Neither is a peak measurement. |
| GPU | Tested on NVIDIA RTX 3500 Ada Generation Laptop GPU with about 12 GB VRAM. Model-specific peak VRAM was not isolated. |
| Environment | Python packages and CUDA-enabled PyTorch require additional disk space; the downloaded CUDA PyTorch wheel alone was about 2.75 GB. |

Inference requires more memory than the weights alone: tokenization, activations,
beam-search state, CUDA runtime and allocator buffers add overhead. Other desktop
applications share GPU memory. Larger batches or long text can run out of memory.

## 6. Loading and translation latency

Historical measurements on this workstation, using synthetic short property
strings and English-to-Russian translation:

| Scenario | Time |
|---|---:|
| CPU, already-loaded model, 8 strings | 5.67 s |
| CPU, already-loaded model, 32 strings | 8.15 s |
| CUDA, first 32-string request including model loading | 10.07 s |
| CUDA, already-loaded model, 32 strings | 0.61 s |

These are API-request timings, not guaranteed element-selection latency. They
are not measurements of every language pair. Standalone loading time, detection
latency and first-download time were not separately measured. The sample
32-string workload repeated eight short strings; real properties can be longer.

A new target language still requires inference for uncached strings, but it does
not reload the model. Separate display/tooltip targets can require two sets of
inference. Multiple batches, language detection, queued requests and UI work add
to user-visible latency. Cached translations avoid inference, but detection may
still occur.

## 7. Translation quality and known limitations

### Reported Bengali failure

The user observed:

```text
Source:  Vertical Inside Bend
Target:  Bengali (bn)
Output:  ভেঙে ভেঙে ভেঙে
```

The output is repetitive and does not preserve the technical component meaning.
This is a user-reported example, not a reproducible guarantee for every run or
configuration. The intended translation should be established by a Bengali
speaker with the relevant engineering context, rather than guessed.

### Why errors occur

- Short labels provide little context. "Bend" may describe geometry, a fitting or
  an action; the model does not receive schema or component context.
- Training is general multilingual translation, not project-specific BIM data.
- Quality varies across language pairs and specialized terminology.
- Decoding can produce repetition, omissions, mistranslations or plausible but
  incorrect phrases. GPU acceleration changes speed, not domain knowledge.
- One detected source language is applied to the selection; mixed-language
  labels/values or classification errors can degrade output.
- Tooltips are machine translations too, not an independent correctness check.
- Incorrect translations can be cached until eviction or renderer reload.

Use Original (iModel) for comparison. Do not treat translated output as an
authoritative engineering specification. Recommended future work includes an
approved terminology glossary, reviewed translation-memory overrides,
language-specific regression datasets and domain adaptation. These safeguards
are recommendations, not features currently implemented.

## 8. Run the translator and viewer on Windows

Commands below are for **Command Prompt**, using this existing checkout:
`C:\Desktop-Viewer\viewer`. Viewer dependencies must already be restored and the
workspace packages built. Use the repository's Rush workflow for a fresh clone,
not an independent `npm install` in this workspace package.

### Prerequisites

- Python 3.12 with the `py` launcher.
- A Node.js version compatible with the checkout's tooling (Node 20.19+ was
  used in development), npm and the restored Rush workspace.
- Internet for initial dependency/model downloads.
- For GPU acceleration: a compatible NVIDIA driver and CUDA-enabled PyTorch.
  A GPU/driver alone is insufficient if PyTorch is CPU-only.

### A. One-time Python setup

```cmd
cd /d C:\Desktop-Viewer\viewer\packages\apps\desktop-viewer-test
py -3.12 -m venv translation-api\.venv
translation-api\.venv\Scripts\python -m pip install -r translation-api\requirements.txt
```

For the tested NVIDIA CUDA 12.8 wheel channel:

```cmd
translation-api\.venv\Scripts\python -m pip install --force-reinstall "torch>=2.6,<3" --index-url https://download.pytorch.org/whl/cu128
translation-api\.venv\Scripts\python -c "import torch; print(torch.__version__); print('CUDA available:', torch.cuda.is_available())"
```

Use a driver-compatible build from the official
[PyTorch installation guide](https://pytorch.org/get-started/locally/) if that
channel does not suit your machine. Stop the API before replacing its packages.
The project-local environment above is reproducible and does not depend on an
assistant session's temporary virtual environment.

### B. Start the translator (first command window)

```cmd
cd /d C:\Desktop-Viewer\viewer\packages\apps\desktop-viewer-test\translation-api
.venv\Scripts\python -m uvicorn app:app --host 127.0.0.1 --port 8765
```

Keep the window open. The first translation request loads the model and may
download missing files. Optionally download/cache the model beforehand:

```cmd
.venv\Scripts\python -c "from app import load_model; load_model()"
```

That optional command runs in a separate process: it fills the disk cache but
does **not** keep the subsequent Uvicorn process's model warm.

In another window, check availability:

```cmd
curl http://127.0.0.1:8765/health
```

Expect `status: "ok"` and `device: "cuda"` or `"cpu"`. Health reports device
availability; it does not prove that the model is loaded or inference succeeds.

### C. Configure and start the viewer (second command window)

The frontend reads `IMJS_VIEWER_CLIENT_ID`; the Electron backend reads
`ITWIN_VIEWER_CLIENT_ID`. Use the same registered Desktop/Mobile application
client ID for both. Preserve other required OIDC settings already configured in
the application's environment files.

```cmd
cd /d C:\Desktop-Viewer\viewer\packages\apps\desktop-viewer-test
set "ITWIN_VIEWER_CLIENT_ID=YOUR_REGISTERED_CLIENT_ID"
set "IMJS_VIEWER_CLIENT_ID=%ITWIN_VIEWER_CLIENT_ID%"
npm run start
```

Alternatively, set both IDs in the application's `.env.local` instead of the
command window. Open a new command window after changing Windows user
environment variables; already-running processes do not inherit later changes.
Do not commit credentials or tokens.

`npm run start` compiles the backend, starts Vite on port 3000 and launches
Electron. Use the **Electron window**, not a normal browser tab: native file-open
and IPC require Electron.

For an explicit build before starting:

```cmd
npm run build
npm run start
```

### D. Use the feature

1. Choose **File > Open** or **Ctrl+O** and open a `.bim` or `.ibim`.
2. Select an element to reveal the Properties widget.
3. Select Property language and Tooltip language independently.
4. Hover over a property name or value for its translated tooltip.
5. To avoid all translation/detection calls, set both selectors to Original
   (iModel). English tooltips otherwise remain enabled by default.

For an optional Russian property-language startup default, set
`IMJS_TRANSLATE_PROPERTIES=true` before starting the viewer.

### E. Stop or restart

Close the Electron window and press Ctrl+C in the viewer command window to stop
remaining development processes. Press Ctrl+C in the API window to stop the
translator. Restart both after changes to Electron IPC contracts; restart the
translator after Python changes unless explicitly running a development reloader.

## 9. API contract

| Endpoint | Purpose |
|---|---|
| `GET /health` | Service status, model name and available device. |
| `POST /detect-language` | Accepts `{"texts":["Wall","Height"]}` and returns a language code, e.g. `{"language":"en"}`. |
| `POST /translate` | Accepts texts plus source/target language codes and returns ordered translations. |

Example request:

```json
{
  "texts": ["Wall", "Concrete wall"],
  "source_language": "en",
  "target_language": "ru"
}
```

Response shape:

```json
{
  "translations": ["<translation of first input>", "<translation of second input>"]
}
```

Source defaults to `en` and target to `ru` when omitted by direct API callers.
The viewer supplies its detected source explicitly. Invalid languages/oversized
inputs produce errors; model/runtime failures are not successful translations.

## 10. Troubleshooting and privacy

- **Port 3000 or 8765 occupied:** reuse the intended service or stop the specific
  process you own. Do not terminate unrelated processes. The Electron bridge
  currently targets port 8765; changing only Uvicorn's port breaks that bridge.
- **CUDA reports false:** check the Python executable and `torch.__version__`.
  A `+cpu` build cannot use the GPU.
- **Slow first selection:** allow model loading/download and detection. Compare a
  subsequent uncached request rather than confusing cache speed with GPU speed.
- **Wrong tooltip language:** check Tooltip language, detection quality and that
  both API and Electron backend were restarted after updates.
- **File Open does nothing:** use Electron. Preserve the App UI prebundle entry
  documented in the [application README](README.md).
- **Offline operation:** inference uses local files after dependencies and model
  assets are available; a completely uncached installation requires downloads.
  Hugging Face tooling may still check remote metadata unless configured offline.
- **Local-only data path:** property text goes through Electron to loopback.
  Hugging Face supplies model assets, not hosted inference for these properties.
- **Access:** the API has no authentication; bind to loopback and use a trusted
  machine. Other local processes can call it. Do not expose it on a network.

## References

- [Application setup](README.md)
- [Python requirements](translation-api/requirements.txt)
- [M2M100 model card](https://huggingface.co/facebook/m2m100_418M)
- [M2M100 paper](https://arxiv.org/abs/2010.11125)
- [langid project](https://github.com/saffsd/langid.py)
