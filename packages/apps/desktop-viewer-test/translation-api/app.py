from functools import lru_cache
from threading import Lock
from typing import Annotated

import torch
import langid
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from transformers import M2M100ForConditionalGeneration, M2M100Tokenizer
from transformers.models.m2m_100.tokenization_m2m_100 import FAIRSEQ_LANGUAGE_CODES

MODEL_NAME = "facebook/m2m100_418M"
MAX_INPUT_TOKENS = 512
app = FastAPI(title="iTwin property translation")
model_lock = Lock()


class TranslationRequest(BaseModel):
    texts: Annotated[list[Annotated[str, Field(min_length=1, max_length=2000)]], Field(min_length=1, max_length=64)]
    source_language: Annotated[str, Field(min_length=2, max_length=3)] = "en"
    target_language: Annotated[str, Field(min_length=2, max_length=3)] = "ru"


class TranslationResponse(BaseModel):
    translations: list[str]


class LanguageDetectionRequest(BaseModel):
    texts: Annotated[list[Annotated[str, Field(min_length=1, max_length=2000)]], Field(min_length=1, max_length=64)]


@lru_cache(maxsize=1)
def load_model():
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    tokenizer = M2M100Tokenizer.from_pretrained(MODEL_NAME, src_lang="en")
    model = M2M100ForConditionalGeneration.from_pretrained(MODEL_NAME)
    model.to(device)
    model.eval()
    return tokenizer, model, device


@app.get("/health")
def health():
    return {"status": "ok", "model": MODEL_NAME, "device": "cuda" if torch.cuda.is_available() else "cpu"}


@app.post("/detect-language")
def detect_language(request: LanguageDetectionRequest):
    language, _ = langid.classify(" ".join(request.texts)[:6000])
    if language not in FAIRSEQ_LANGUAGE_CODES["m2m100"]:
        raise HTTPException(status_code=422, detail=f"Detected language '{language}' is not supported by the translation model.")
    return {"language": language}


@app.post("/translate", response_model=TranslationResponse)
def translate(request: TranslationRequest):
    with model_lock:
        tokenizer, model, device = load_model()
        if request.source_language not in tokenizer.lang_code_to_id:
            raise HTTPException(status_code=422, detail="Unsupported source language.")
        if request.target_language not in tokenizer.lang_code_to_id:
            raise HTTPException(status_code=422, detail="Unsupported target language.")
        tokenizer.src_lang = request.source_language
        encoded = tokenizer(request.texts, padding=True, return_tensors="pt")
        if encoded["input_ids"].shape[1] > MAX_INPUT_TOKENS:
            raise HTTPException(status_code=422, detail="A text exceeds the model's 512-token input limit.")
        encoded = {name: tensor.to(device) for name, tensor in encoded.items()}
        with torch.inference_mode():
            output = model.generate(**encoded, forced_bos_token_id=tokenizer.get_lang_id(request.target_language), max_new_tokens=512)
        translations = tokenizer.batch_decode(output, skip_special_tokens=True)
    if len(translations) != len(request.texts) or any(not item.strip() for item in translations):
        raise HTTPException(status_code=500, detail="The model returned an invalid translation.")
    return TranslationResponse(translations=translations)
