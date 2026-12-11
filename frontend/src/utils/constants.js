export const ITEM_CATEGORIES = [
  { value: "electronics", label: "Electronics" },
  { value: "documents", label: "Documents & IDs" },
  { value: "accessories", label: "Accessories" },
  { value: "keys", label: "Keys" },
  { value: "clothing", label: "Clothing" },
  { value: "bags", label: "Bags & Backpacks" },
  { value: "books", label: "Books & Notes" },
  { value: "other", label: "Other" },
];

export const ITEM_STATUSES = [
  { value: "open", label: "Open" },
  { value: "matched", label: "Matched" },
  { value: "claimed", label: "Claimed" },
  { value: "closed", label: "Closed" },
];

export const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const extractApiError = (error, fallback = "Something went wrong.") => {
  const data = error?.response?.data;
  if (data?.errors && Array.isArray(data.errors) && data.errors.length > 0) {
    return data.errors.map((e) => e.message).join(" • ");
  }
  return data?.message || error?.message || fallback;
};
