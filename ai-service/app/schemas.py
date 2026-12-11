from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


class EmbedRequest(BaseModel):
    title: Optional[str] = Field(default="", max_length=200)
    description: Optional[str] = Field(default="", max_length=2500)
    imageUrl: Optional[str] = Field(default="", max_length=2048)

    @field_validator("title", "description", "imageUrl", mode="before")
    @classmethod
    def coerce_none_to_str(cls, v):
        return "" if v is None else str(v).strip()


class EmbedResponse(BaseModel):
    success: bool = True
    imageEmbedding: Optional[List[float]] = None
    textEmbedding: Optional[List[float]] = None
    hasImageEmbedding: bool = False
    hasTextEmbedding: bool = False


class MatchItemPayload(BaseModel):
    id: str = Field(..., min_length=1)
    type: Optional[str] = Field(default="")
    title: Optional[str] = Field(default="")
    description: Optional[str] = Field(default="")
    category: Optional[str] = Field(default="")
    location: Optional[str] = Field(default="")
    imageUrl: Optional[str] = Field(default="")
    imageEmbedding: Optional[List[float]] = None
    textEmbedding: Optional[List[float]] = None

    @field_validator("title", "description", "category", "location", "imageUrl", "type", mode="before")
    @classmethod
    def coerce_none_to_str(cls, v):
        return "" if v is None else str(v).strip()


class MatchRequest(BaseModel):
    sourceItem: MatchItemPayload
    candidates: List[MatchItemPayload] = Field(default_factory=list)
    minScore: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    limit: Optional[int] = Field(default=10, ge=1, le=50)
    imageWeight: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    textWeight: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    metadataWeight: Optional[float] = Field(default=None, ge=0.0, le=1.0)


class MatchResult(BaseModel):
    itemId: str
    imageSimilarity: Optional[float] = None
    textSimilarity: Optional[float] = None
    metadataScore: float
    overallScore: float
    hasImageComparison: bool
    hasTextComparison: bool
    note: str = "AI similarity score is an indicator only and does not prove ownership."


class MatchResponse(BaseModel):
    success: bool = True
    sourceItemId: str
    totalCandidatesEvaluated: int
    matches: List[MatchResult]
    weightsUsed: dict
