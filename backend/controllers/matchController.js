import Item from "../models/Item.js";
import { checkAiHealth, findAiMatches } from "../utils/aiClient.js";

const toMatchPayload = (item) => ({
  id: item._id.toString(),
  type: item.type,
  title: item.title,
  description: item.description,
  category: item.category,
  location: item.location,
  imageUrl: item.imageUrl || "",
  imageEmbedding:
    Array.isArray(item.imageEmbedding) && item.imageEmbedding.length > 0
      ? item.imageEmbedding
      : null,
  textEmbedding:
    Array.isArray(item.textEmbedding) && item.textEmbedding.length > 0
      ? item.textEmbedding
      : null,
});

/**
 * GET /api/matches/health
 * Checks Python FastAPI AI service status.
 */
export const getAiServiceHealth = async (req, res, next) => {
  try {
    const health = await checkAiHealth();
    return res.status(200).json({
      success: true,
      aiService: health,
    });
  } catch (error) {
    const err = new Error("AI matching service is unreachable.");
    err.statusCode = 503;
    return next(err);
  }
};

/**
 * GET /api/matches/item/:itemId
 * Finds ranked opposite-type (lost <-> found) matches for a given item.
 */
export const getMatchesForItem = async (req, res, next) => {
  try {
    const { itemId } = req.params;
    const minScore =
      req.query.minScore !== undefined
        ? Number.parseFloat(req.query.minScore)
        : 0;
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
    );

    if (Number.isNaN(minScore) || minScore < 0 || minScore > 100) {
      const err = new Error("minScore must be a number between 0 and 100.");
      err.statusCode = 400;
      return next(err);
    }

    const sourceItem = await Item.findById(itemId)
      .select("+imageEmbedding +textEmbedding")
      .populate("reportedBy", "name role");

    if (!sourceItem) {
      const err = new Error("Source item not found.");
      err.statusCode = 404;
      return next(err);
    }

    const oppositeType = sourceItem.type === "lost" ? "found" : "lost";

    const candidates = await Item.find({
      _id: { $ne: sourceItem._id },
      type: oppositeType,
      status: "open",
    })
      .select("+imageEmbedding +textEmbedding")
      .populate("reportedBy", "name role")
      .sort({ createdAt: -1 })
      .limit(100);

    if (candidates.length === 0) {
      return res.status(200).json({
        success: true,
        sourceItem: {
          id: sourceItem._id,
          title: sourceItem.title,
          type: sourceItem.type,
          category: sourceItem.category,
          location: sourceItem.location,
        },
        totalCandidatesEvaluated: 0,
        matches: [],
        disclaimer:
          "AI similarity scores are assistive indicators only and do not prove ownership.",
      });
    }

    const aiResponse = await findAiMatches({
      sourceItem: toMatchPayload(sourceItem),
      candidates: candidates.map(toMatchPayload),
      minScore,
      limit,
    });

    const candidateMap = new Map(
      candidates.map((c) => {
        const obj = c.toObject();
        delete obj.imageEmbedding;
        delete obj.textEmbedding;
        delete obj.imagePublicId;
        return [c._id.toString(), obj];
      })
    );

    const enrichedMatches = aiResponse.matches.map((m) => ({
      ...m,
      item: candidateMap.get(m.itemId) || null,
    }));

    return res.status(200).json({
      success: true,
      sourceItem: {
        id: sourceItem._id,
        title: sourceItem.title,
        type: sourceItem.type,
        category: sourceItem.category,
        location: sourceItem.location,
      },
      totalCandidatesEvaluated: aiResponse.totalCandidatesEvaluated,
      weightsUsed: aiResponse.weightsUsed,
      matches: enrichedMatches,
      disclaimer:
        "AI similarity scores are assistive indicators only and do not prove ownership.",
    });
  } catch (error) {
    return next(error);
  }
};
