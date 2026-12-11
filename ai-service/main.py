import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.matcher import rank_matches
from app.models_loader import model_registry
from app.schemas import EmbedRequest, EmbedResponse, MatchRequest, MatchResponse

logging.basicConfig(
    level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("refind_ai.api")


@asynccontextmanager
async def lifespan(app: FastAPI):
    model_registry.load_models()
    yield


app = FastAPI(
    title="ReFind AI Matching Service",
    version="1.0.0",
    description="CPU-compatible CLIP + Sentence Transformers matching microservice for ReFind AI.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.BACKEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"success": False, "message": "Internal AI service error."},
    )


@app.get("/health")
async def health_check():
    return {
        "success": True,
        "status": "ok" if model_registry.loaded else "loading",
        "service": "refind-ai-service",
        "device": model_registry.device,
        "modelsLoaded": model_registry.loaded,
        "clipModel": settings.CLIP_MODEL_NAME,
        "textModel": settings.TEXT_MODEL_NAME,
    }


@app.post("/embed", response_model=EmbedResponse)
async def generate_embeddings(payload: EmbedRequest):
    if not model_registry.loaded:
        raise HTTPException(status_code=503, detail="AI models are still loading.")

    if not payload.title and not payload.description and not payload.imageUrl:
        raise HTTPException(
            status_code=400,
            detail="At least one of title, description, or imageUrl must be provided.",
        )

    text_embedding = model_registry.encode_text(payload.title, payload.description)
    image_embedding = model_registry.encode_image_from_url(payload.imageUrl)

    return EmbedResponse(
        success=True,
        imageEmbedding=image_embedding,
        textEmbedding=text_embedding,
        hasImageEmbedding=image_embedding is not None,
        hasTextEmbedding=text_embedding is not None,
    )


@app.post("/match", response_model=MatchResponse)
async def match_items(payload: MatchRequest):
    if not model_registry.loaded:
        raise HTTPException(status_code=503, detail="AI models are still loading.")

    min_score = (
        settings.DEFAULT_MIN_SCORE if payload.minScore is None else payload.minScore
    )
    limit = payload.limit or 10

    matches, weights_used = rank_matches(
        source_item=payload.sourceItem,
        candidates=payload.candidates,
        min_score=min_score,
        limit=limit,
        image_weight=payload.imageWeight,
        text_weight=payload.textWeight,
        metadata_weight=payload.metadataWeight,
    )

    return MatchResponse(
        success=True,
        sourceItemId=payload.sourceItem.id,
        totalCandidatesEvaluated=len(payload.candidates),
        matches=matches,
        weightsUsed=weights_used,
    )
