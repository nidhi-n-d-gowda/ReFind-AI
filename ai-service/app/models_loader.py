import logging
from io import BytesIO
from typing import List, Optional

import httpx
import numpy as np
import torch
from PIL import Image, UnidentifiedImageError
from sentence_transformers import SentenceTransformer
from transformers import CLIPModel, CLIPProcessor

from app.config import settings

logger = logging.getLogger("refind_ai.models")


class AIModelRegistry:
    def __init__(self) -> None:
        self.device = "cpu"
        self.clip_model: Optional[CLIPModel] = None
        self.clip_processor: Optional[CLIPProcessor] = None
        self.text_model: Optional[SentenceTransformer] = None
        self.loaded: bool = False

    def load_models(self) -> None:
        logger.info("Loading CLIP model (%s) on CPU...", settings.CLIP_MODEL_NAME)
        self.clip_processor = CLIPProcessor.from_pretrained(settings.CLIP_MODEL_NAME)
        self.clip_model = CLIPModel.from_pretrained(settings.CLIP_MODEL_NAME).to(self.device)
        self.clip_model.eval()

        logger.info("Loading Sentence Transformer model (%s) on CPU...", settings.TEXT_MODEL_NAME)
        self.text_model = SentenceTransformer(settings.TEXT_MODEL_NAME, device=self.device)

        self.loaded = True
        logger.info("All AI models loaded successfully on CPU.")

    def encode_text(self, title: str, description: str) -> Optional[List[float]]:
        if not self.loaded or self.text_model is None:
            raise RuntimeError("Text model is not loaded.")

        combined = " ".join(part for part in [title.strip(), description.strip()] if part)
        if not combined:
            return None

        embedding = self.text_model.encode(combined, normalize_embeddings=True)
        return np.asarray(embedding, dtype=np.float32).tolist()

    def encode_image_from_url(self, image_url: str) -> Optional[List[float]]:
        if not image_url or not image_url.strip():
            return None
        if not self.loaded or self.clip_model is None or self.clip_processor is None:
            raise RuntimeError("CLIP model is not loaded.")

        url = image_url.strip()
        if not (url.startswith("http://") or url.startswith("https://")):
            logger.warning("Skipping non-HTTP image URL.")
            return None

        try:
            with httpx.Client(timeout=settings.IMAGE_DOWNLOAD_TIMEOUT, follow_redirects=True) as client:
                response = client.get(url)
                response.raise_for_status()

            content_type = response.headers.get("content-type", "").lower()
            if content_type and not content_type.startswith("image/"):
                logger.warning("URL did not return an image content-type (%s).", content_type)
                return None

            if len(response.content) > settings.MAX_IMAGE_BYTES:
                logger.warning("Image exceeds max allowed size (%d bytes).", len(response.content))
                return None

            image = Image.open(BytesIO(response.content)).convert("RGB")
        except (httpx.HTTPError, UnidentifiedImageError, OSError) as exc:
            logger.warning("Could not load image from URL (%s): %s", url, exc)
            return None

        inputs = self.clip_processor(images=image, return_tensors="pt")
        inputs = {k: v.to(self.device) for k, v in inputs.items()}

        with torch.no_grad():
            vision_outputs = self.clip_model.get_image_features(**inputs)
            if hasattr(vision_outputs, "pooler_output"):
                features = vision_outputs.pooler_output
            elif isinstance(vision_outputs, torch.Tensor):
                features = vision_outputs
            else:
                features = vision_outputs[0]

            features = features / features.norm(p=2, dim=-1, keepdim=True)

        return features.squeeze(0).cpu().numpy().astype(np.float32).tolist()


model_registry = AIModelRegistry()
