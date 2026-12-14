import unittest
from unittest.mock import patch

from pydantic import ValidationError
import torch

import app


class TranslationTests(unittest.TestCase):
    def test_request_limits(self):
        for texts in ([], [""], ["x"] * 65, ["x" * 2001]):
            with self.subTest(texts=len(texts)), self.assertRaises(ValidationError):
                app.TranslationRequest(texts=texts)

    def test_batch_and_target_language(self):
        class FakeTokenizer:
            lang_code_to_id = {"en": 41, "ru": 42, "fr": 43}

            def __call__(self, texts, **kwargs):
                self.texts = texts
                return {"input_ids": torch.ones((len(texts), 2), dtype=torch.long)}

            def get_lang_id(self, language):
                self.target = language
                return 42

            def batch_decode(self, output, **kwargs):
                return ["стена", "дверь"]

        class FakeModel:
            def generate(self, **kwargs):
                self.arguments = kwargs
                return []

        tokenizer, model = FakeTokenizer(), FakeModel()
        with patch.object(app, "load_model", return_value=(tokenizer, model, torch.device("cpu"))):
            result = app.translate(app.TranslationRequest(texts=["wall", "door"]))
        self.assertEqual(result.translations, ["стена", "дверь"])
        self.assertEqual(tokenizer.texts, ["wall", "door"])
        self.assertEqual(tokenizer.src_lang, "en")
        self.assertEqual(tokenizer.target, "ru")
        self.assertEqual(model.arguments["forced_bos_token_id"], 42)
        with patch.object(app, "load_model", return_value=(tokenizer, model, torch.device("cpu"))):
            app.translate(app.TranslationRequest(texts=["стена", "дверь"], source_language="ru", target_language="fr"))
            self.assertEqual(tokenizer.src_lang, "ru")
            self.assertEqual(tokenizer.target, "fr")
            with self.assertRaises(app.HTTPException) as error:
                app.translate(app.TranslationRequest(texts=["wall"], target_language="xx"))
            self.assertEqual(error.exception.status_code, 422)
            with self.assertRaises(app.HTTPException) as error:
                app.translate(app.TranslationRequest(texts=["wall"], source_language="xx"))
            self.assertEqual(error.exception.status_code, 422)

    def test_detect_language(self):
        with patch.object(app.langid, "classify", return_value=("fr", -1)) as classify:
            response = app.detect_language(app.LanguageDetectionRequest(texts=["Bonjour", "monde"]))
        self.assertEqual(response, {"language": "fr"})
        classify.assert_called_once_with("Bonjour monde")
        with patch.object(app.langid, "classify", return_value=("wa", -1)):
            with self.assertRaises(app.HTTPException) as error:
                app.detect_language(app.LanguageDetectionRequest(texts=["test"]))
            self.assertEqual(error.exception.status_code, 422)

    def test_load_model_uses_available_device(self):
        for cuda_available in (False, True):
            with self.subTest(cuda_available=cuda_available):
                app.load_model.cache_clear()
                with patch.object(app.torch.cuda, "is_available", return_value=cuda_available), \
                     patch.object(app.M2M100Tokenizer, "from_pretrained") as tokenizer, \
                     patch.object(app.M2M100ForConditionalGeneration, "from_pretrained") as model:
                    loaded_tokenizer, loaded_model, device = app.load_model()
                    self.assertIs(loaded_tokenizer, tokenizer.return_value)
                    self.assertIs(loaded_model, model.return_value)
                    self.assertEqual(device.type, "cuda" if cuda_available else "cpu")
                    model.return_value.to.assert_called_once_with(device)
                    model.return_value.eval.assert_called_once()
        app.load_model.cache_clear()


if __name__ == "__main__":
    unittest.main()
