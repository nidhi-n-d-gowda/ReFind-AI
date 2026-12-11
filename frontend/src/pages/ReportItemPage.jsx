import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, ImagePlus, Loader2, PackageMinus, PackagePlus, X } from "lucide-react";
import { deskApi, itemsApi } from "../api/services";
import { ITEM_CATEGORIES, extractApiError } from "../utils/constants";

export const ReportItemPage = ({ defaultType = "lost" }) => {
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("electronics");
  const [location, setLocation] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [deskInfo, setDeskInfo] = useState(null);

  useEffect(() => {
    if (defaultType !== "found") return;
    deskApi
      .getConfig()
      .then((res) => setDeskInfo(res.desk || null))
      .catch(() => {});
  }, [defaultType]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setError("");
    if (!file) return;

    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setError("Unsupported image format. Please choose JPEG, PNG, or WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be 5 MB or smaller.");
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const clearImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(null);
    setPreviewUrl("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (title.trim().length < 3) {
      setError("Item title must be at least 3 characters.");
      return;
    }
    if (description.trim().length < 5) {
      setError("Description must be at least 5 characters.");
      return;
    }
    if (location.trim().length < 2) {
      setError("Please specify the campus location.");
      return;
    }

    const formData = new FormData();
    formData.append("title", title.trim());
    formData.append("description", description.trim());
    formData.append("category", category);
    formData.append("location", location.trim());
    formData.append("date", date);
    formData.append("type", defaultType);
    if (imageFile) {
      formData.append("image", imageFile);
    }

    setSubmitting(true);
    try {
      const res = await itemsApi.create(formData);
      navigate(`/items/${res.item._id}`, {
        state: { justCreated: true },
      });
    } catch (err) {
      setError(extractApiError(err, "Failed to submit item report."));
    } finally {
      setSubmitting(false);
    }
  };

  const isLost = defaultType === "lost";

  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-5">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
              isLost
                ? "bg-rose-50 text-rose-600"
                : "bg-emerald-50 text-emerald-600"
            }`}
          >
            {isLost ? (
              <PackageMinus className="h-5 w-5" />
            ) : (
              <PackagePlus className="h-5 w-5" />
            )}
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {isLost ? "Report a Lost Item" : "Report a Found Item"}
            </h2>
            <p className="text-sm text-slate-500">
              {isLost
                ? "Describe what you lost and upload a reference photo if available."
                : "Upload a photo and location so the rightful owner can be matched via AI."}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {!isLost && (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3.5 text-sm text-sky-900">
            <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-sky-600" />
            <div>
              <p className="font-semibold">
                Deposit Instructions for Found Items
              </p>
              <p className="mt-0.5 text-xs text-sky-800">
                After submitting this report, please deposit the found item at:{" "}
                <strong>
                  {deskInfo?.deskLocation || "Designated Campus Security Room"}
                </strong>{" "}
                ({deskInfo?.collectionHours || "Standard Campus Desk Hours"}),
                then click <strong>Confirm Deposit</strong> on the item page.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Item Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isLost
                  ? "e.g., Black Sony WH-1000XM4 Headphones"
                  : "e.g., Found Blue Hydro Flask Water Bottle"
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white"
              >
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Date {isLost ? "Lost" : "Found"} *
              </label>
              <input
                type="date"
                value={date}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Campus Location *
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Main Library 2nd Floor, CS Building Lab 104"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Detailed Description *
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include color, brand, unique marks, stickers, case details..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          {/* Image Upload */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Item Photograph (Optional, JPEG/PNG/WebP up to 5 MB)
            </label>
            {previewUrl ? (
              <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="max-h-72 w-full object-contain"
                />
                <button
                  type="button"
                  onClick={clearImage}
                  className="absolute top-3 right-3 rounded-full bg-slate-900/75 p-1.5 text-white transition hover:bg-slate-900"
                  aria-label="Remove image"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-8 text-center transition hover:border-indigo-400 hover:bg-indigo-50/30">
                <ImagePlus className="h-8 w-8 text-slate-400" />
                <span className="mt-2 text-sm font-semibold text-slate-700">
                  Click to upload an item photo
                </span>
                <span className="mt-1 text-xs text-slate-500">
                  Uploaded securely to Cloudinary &amp; analyzed by CLIP
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting
                ? "Submitting & Indexing..."
                : `Submit ${isLost ? "Lost" : "Found"} Report`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
