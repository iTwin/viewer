# Desktop Viewer Sample

This is an example of using the iTwin Viewer in a Electron desktop application using React. It is meant to be used as a development environment for the components in the packages in this monorepo. It is not intended to be used as a seed/starter application. You should use the [iTwin Desktop Viewer Template](https://github.com/itwin/viewer/tree/main/packages/templates/desktop) to seed a new application.

This project was built with [Vite](https://github.com/vitejs/vite).

## Configuration

Prior to running or building the application, you should add a valid OIDC client id so the `ITWIN_VIEWER_CLIENT_ID` variable in the .env file or in a .env.local file. You can generate a client [here](https://developer.bentley.com/register/). Ensure that your client is a "Desktop/Mobile" type and uses the Visualization API association.

## Available Scripts

In the project directory, you can run:

### `rushx start`

Runs the app in the development mode. It should open the app in a new Electron window<br />

The page will reload if you make edits.<br />
You will also see any lint errors in the console.

## Translate property text

See the [Property Translation Architecture Wiki](PROPERTY_TRANSLATION_ARCHITECTURE.md)
for the current processing logic, model footprint, measured timings, limitations
and step-by-step Windows startup instructions.

The optional local API uses FastAPI and the MIT-licensed
[`facebook/m2m100_418M`](https://huggingface.co/facebook/m2m100_418M)
multilingual neural translation model. This is a translation model rather than a
general-purpose chat LLM. It translates between the model's supported languages.

In a Windows Command Prompt, install Python 3.12 and run:

```cmd
cd /d C:\Desktop-Viewer\viewer\packages\apps\desktop-viewer-test
py -3.12 -m venv translation-api\.venv
translation-api\.venv\Scripts\python -m pip install -r translation-api\requirements.txt
cd translation-api
.venv\Scripts\python -c "from app import load_model; load_model()"
.venv\Scripts\python -m uvicorn app:app --host 127.0.0.1 --port 8765
```

The first model load downloads weights and tokenizer files from Hugging Face;
allow several gigabytes for dependencies and model files. Subsequent inference
runs locally and can be slow on CPU. Keep this command window open. The API
accepts `POST /translate` with
`{"texts":["Wall","Door"],"source_language":"en","target_language":"ru"}` and returns
`{"translations":[...]}` in the same order. The target uses an M2M100 language
code; omitted `source_language` defaults to English and `target_language`
defaults to Russian for compatibility. It
loads the model on the first translation request if the separate preload step
is skipped.

For an NVIDIA GPU with a compatible driver, stop the API and install a
CUDA-enabled PyTorch build in the same virtual environment:

```cmd
cd /d C:\Desktop-Viewer\viewer\packages\apps\desktop-viewer-test
translation-api\.venv\Scripts\python -m pip install --force-reinstall torch --index-url https://download.pytorch.org/whl/cu128
```

Restart the API using the commands above. It automatically uses CUDA when
available, otherwise it uses the CPU. `http://127.0.0.1:8765/health` reports
the selected device. The CUDA build and model require additional disk space
and GPU memory.

In a second Command Prompt, start the desktop viewer:

```cmd
cd /d C:\Desktop-Viewer\viewer\packages\apps\desktop-viewer-test
npm run start
```

Open a `.bim` or `.ibim` and select an element. At the top of the Properties
widget, choose the displayed **Property language** and **Tooltip language**.
The displayed property language defaults to the original iModel text; tooltips
default to English. Hover over a property name or value to see it in the chosen
tooltip language. Select **Original (iModel)** to show the original text
without translating that target. Choices last for the current viewer session.
To default the property language to Russian on startup, set
`IMJS_TRANSLATE_PROPERTIES=true` in the viewer command window before starting
it.

Property and category labels and conservatively identified text
text values are translated. Values
that look like identifiers, names, codes, URLs, paths, single words or values
containing numbers are left unchanged; some prose may therefore remain in
English. The underlying iModel and raw values are never modified. The model
may produce inaccurate translations, especially for technical terminology.
Short property texts are translated in batches and cached separately for each
source and target language; a new language or uncached properties still require
local inference. The source language is detected from the selected element's
text locally. Detection may be inaccurate for short or mixed-language text.
If the API fails, a notification appears and original properties are shown;
after starting the API, select an element again to retry.

The Electron backend sends selected property text only to `127.0.0.1:8765`;
do not expose this unauthenticated API to a network. Model weights are
downloaded from Hugging Face, but property text is not sent there. The API and
the viewer should only be used on a trusted machine: other local processes can
access the API and cached translations remain in viewer memory for the session.
To disable translation, select **Original (iModel)** for both languages.

## Troubleshooting

If File > Open does nothing and the renderer reports `Class extends value undefined`,
keep the explicit `@itwin/appui-react` entry in `vite.config.ts`'s `optimizeDeps.include`.
It prevents the dependency optimizer from initializing App UI classes in the wrong order.
Restart `rushx start` after updating the configuration. Open displays a native picker
for local `.bim` and `.ibim` files.

## Learn More

[Learn React](https://reactjs.org/).

[Learn Electron.js](https://www.electronjs.org/docs/tutorial/quick-start).

[Learn iTwin.js](https://www.itwinjs.org/learning/).
