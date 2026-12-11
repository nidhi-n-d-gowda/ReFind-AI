import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    HOST: str = os.getenv("HOST", "127.0.0.1")
    PORT: int = int(os.getenv("PORT", "8000"))
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "info")
    BACKEND_ORIGIN: str = os.getenv("BACKEND_ORIGIN", "http://localhost:5000")

    CLIP_MODEL_NAME: str = os.getenv("CLIP_MODEL_NAME", "openai/clip-vit-base-patch32")
    TEXT_MODEL_NAME: str = os.getenv("TEXT_MODEL_NAME", "sentence-transformers/all-MiniLM-L6-v2")

    IMAGE_WEIGHT: float = float(os.getenv("IMAGE_WEIGHT", "0.50"))
    TEXT_WEIGHT: float = float(os.getenv("TEXT_WEIGHT", "0.35"))
    METADATA_WEIGHT: float = float(os.getenv("METADATA_WEIGHT", "0.15"))
    DEFAULT_MIN_SCORE: float = float(os.getenv("DEFAULT_MIN_SCORE", "0"))

    IMAGE_DOWNLOAD_TIMEOUT: float = float(os.getenv("IMAGE_DOWNLOAD_TIMEOUT", "10.0"))
    MAX_IMAGE_BYTES: int = int(os.getenv("MAX_IMAGE_BYTES", str(10 * 1024 * 1024)))


settings = Settings()
