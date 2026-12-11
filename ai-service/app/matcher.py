import re
from typing import Dict, List, Optional, Tuple

import numpy as np

from app.config import settings
from app.models_loader import model_registry
from app.schemas import MatchItemPayload, MatchResult


def cosine_similarity_percent(vec_a: Optional[List[float]], vec_b: Optional[List[float]]) -> Optional[float]:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return None

    a = np.asarray(vec_a, dtype=np.float32)
    b = np.asarray(vec_b, dtype=np.float32)

    norm_a = float(np.linalg.norm(a))
    norm_b = float(np.linalg.norm(b))
    if norm_a == 0.0 or norm_b == 0.0:
        return None

    sim = float(np.dot(a, b) / (norm_a * norm_b))
    # Map cosine similarity [-1, 1] -> [0, 100], clamping negative similarities to 0
    clamped = max(0.0, min(1.0, sim))
    return round(clamped * 100.0, 2)


def _tokenize_location(location: str) -> set:
    return {tok for tok in re.findall(r"[a-z0-9]+", location.lower()) if len(tok) > 1}


def compute_metadata_score(source: MatchItemPayload, candidate: MatchItemPayload) -> float:
    """
    Computes a 0-100 metadata score based on category match (60%) and location overlap (40%).
    """
    cat_score = 0.0
    if source.category and candidate.category:
        if source.category.lower() == candidate.category.lower():
            cat_score = 100.0

    loc_score = 0.0
    src_tokens = _tokenize_location(source.location)
    cand_tokens = _tokenize_location(candidate.location)
    if src_tokens and cand_tokens:
        intersection = len(src_tokens & cand_tokens)
        union = len(src_tokens | cand_tokens)
        if union > 0:
            loc_score = (intersection / union) * 100.0

    return round(0.60 * cat_score + 0.40 * loc_score, 2)


def _ensure_embeddings(item: MatchItemPayload) -> Tuple[Optional[List[float]], Optional[List[float]]]:
    img_emb = item.imageEmbedding
    txt_emb = item.textEmbedding

    if img_emb is None and item.imageUrl:
        img_emb = model_registry.encode_image_from_url(item.imageUrl)

    if txt_emb is None and (item.title or item.description):
        txt_emb = model_registry.encode_text(item.title, item.description)

    return img_emb, txt_emb


def compute_weighted_score(
    image_sim: Optional[float],
    text_sim: Optional[float],
    metadata_score: float,
    image_weight: float,
    text_weight: float,
    metadata_weight: float,
) -> float:
    active_components: List[Tuple[float, float]] = []

    if image_sim is not None and image_weight > 0:
        active_components.append((image_sim, image_weight))
    if text_sim is not None and text_weight > 0:
        active_components.append((text_sim, text_weight))
    if metadata_weight > 0:
        active_components.append((metadata_score, metadata_weight))

    total_weight = sum(w for _, w in active_components)
    if total_weight <= 0:
        return 0.0

    weighted = sum(score * (w / total_weight) for score, w in active_components)
    return round(max(0.0, min(100.0, weighted)), 2)


def rank_matches(
    source_item: MatchItemPayload,
    candidates: List[MatchItemPayload],
    min_score: float,
    limit: int,
    image_weight: Optional[float] = None,
    text_weight: Optional[float] = None,
    metadata_weight: Optional[float] = None,
) -> Tuple[List[MatchResult], Dict[str, float]]:
    w_img = settings.IMAGE_WEIGHT if image_weight is None else image_weight
    w_txt = settings.TEXT_WEIGHT if text_weight is None else text_weight
    w_meta = settings.METADATA_WEIGHT if metadata_weight is None else metadata_weight

    src_img_emb, src_txt_emb = _ensure_embeddings(source_item)

    results: List[MatchResult] = []
    for candidate in candidates:
        if candidate.id == source_item.id:
            continue

        cand_img_emb, cand_txt_emb = _ensure_embeddings(candidate)

        img_sim = cosine_similarity_percent(src_img_emb, cand_img_emb)
        txt_sim = cosine_similarity_percent(src_txt_emb, cand_txt_emb)
        meta_score = compute_metadata_score(source_item, candidate)

        overall = compute_weighted_score(
            image_sim=img_sim,
            text_sim=txt_sim,
            metadata_score=meta_score,
            image_weight=w_img,
            text_weight=w_txt,
            metadata_weight=w_meta,
        )

        if overall >= min_score:
            results.append(
                MatchResult(
                    itemId=candidate.id,
                    imageSimilarity=img_sim,
                    textSimilarity=txt_sim,
                    metadataScore=meta_score,
                    overallScore=overall,
                    hasImageComparison=img_sim is not None,
                    hasTextComparison=txt_sim is not None,
                )
            )

    results.sort(key=lambda r: r.overallScore, reverse=True)
    weights_used = {
        "imageWeight": w_img,
        "textWeight": w_txt,
        "metadataWeight": w_meta,
    }
    return results[:limit], weights_used
