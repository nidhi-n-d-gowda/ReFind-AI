import axios from "axios";

const getAiBaseUrl = () =>
  (process.env.AI_SERVICE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

const getAiTimeout = () =>
  Number.parseInt(process.env.AI_SERVICE_TIMEOUT_MS, 10) || 15000;

const createClient = () =>
  axios.create({
    baseURL: getAiBaseUrl(),
    timeout: getAiTimeout(),
    headers: { "Content-Type": "application/json" },
  });

/**
 * Checks Python AI service health.
 */
export const checkAiHealth = async () => {
  const { data } = await createClient().get("/health");
  return data;
};

/**
 * Requests CLIP image and Sentence Transformer text embeddings for an item.
 * Best-effort: returns null on failure so item CRUD remains resilient.
 */
export const generateItemEmbeddings = async ({
  title,
  description,
  imageUrl,
}) => {
  try {
    const { data } = await createClient().post("/embed", {
      title: title || "",
      description: description || "",
      imageUrl: imageUrl || "",
    });
    return data;
  } catch (error) {
    console.warn(
      `[AI] Embedding generation skipped (${error.message}). Item will still be saved.`
    );
    return null;
  }
};

/**
 * Calls Python AI service /match to rank candidate items against sourceItem.
 */
export const findAiMatches = async ({
  sourceItem,
  candidates,
  minScore,
  limit = 10,
}) => {
  try {
    const payload = {
      sourceItem,
      candidates,
      limit,
    };

    if (typeof minScore === "number" && !Number.isNaN(minScore)) {
      payload.minScore = minScore;
    }

    const { data } = await createClient().post("/match", payload);
    return data;
  } catch (error) {
    const err = new Error(
      error.response?.data?.detail ||
        "AI matching service is currently unavailable."
    );
    err.statusCode = error.response?.status || 503;
    throw err;
  }
};
