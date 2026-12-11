import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ExternalLink,
  Image as ImageIcon,
  MapPin,
  Package,
  Sparkles,
  Type as TypeIcon,
} from "lucide-react";
import { itemsApi, matchesApi } from "../api/services";
import { StatusBadge, TypeBadge } from "../components/StatusBadge";
import {
  EmptyState,
  ErrorAlert,
  LoadingSpinner,
} from "../components/LoadingSpinner";
import { extractApiError, formatDate } from "../utils/constants";

const ScoreBar = ({ label, value, icon: Icon }) => {
  const hasValue = typeof value === "number";
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
          {Icon && <Icon className="h-3.5 w-3.5 text-slate-400" />}
          {label}
        </span>
        <span className="font-semibold text-slate-900">
          {hasValue ? `${value}%` : "N/A"}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            !hasValue
              ? "bg-slate-200"
              : value >= 75
                ? "bg-emerald-500"
                : value >= 50
                  ? "bg-indigo-500"
                  : "bg-amber-500"
          }`}
          style={{ width: `${hasValue ? Math.min(100, Math.max(0, value)) : 0}%` }}
        />
      </div>
    </div>
  );
};

export const AiMatchesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialItemId = searchParams.get("itemId") || "";

  const [itemsList, setItemsList] = useState([]);
  const [selectedItemId, setSelectedItemId] = useState(initialItemId);
  const [minScore, setMinScore] = useState(25);
  const [matchResult, setMatchResult] = useState(null);
  const [loadingItems, setLoadingItems] = useState(true);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadSelectableItems = async () => {
      setLoadingItems(true);
      try {
        const res = await itemsApi.list({ page: 1, limit: 50 });
        const list = res.items || [];
        setItemsList(list);
        if (!initialItemId && list.length > 0) {
          setSelectedItemId(list[0]._id);
        }
      } catch (err) {
        setError(extractApiError(err, "Failed to load items list."));
      } finally {
        setLoadingItems(false);
      }
    };
    loadSelectableItems();
  }, [initialItemId]);

  const runMatching = useCallback(async () => {
    if (!selectedItemId) {
      setMatchResult(null);
      return;
    }

    setLoadingMatches(true);
    setError("");
    try {
      const data = await matchesApi.getForItem(selectedItemId, {
        minScore,
        limit: 12,
      });
      setMatchResult(data);
    } catch (err) {
      setError(extractApiError(err, "Unable to compute AI matches."));
      setMatchResult(null);
    } finally {
      setLoadingMatches(false);
    }
  }, [selectedItemId, minScore]);

  useEffect(() => {
    if (selectedItemId) {
      runMatching();
    }
  }, [selectedItemId, runMatching]);

  const handleSelectChange = (id) => {
    setSelectedItemId(id);
    if (id) {
      setSearchParams({ itemId: id });
    } else {
      setSearchParams({});
    }
  };

  return (
    <div className="space-y-6">
      {/* Assistive AI Disclaimer */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 text-sm text-amber-900">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-semibold">
            AI Similarity Disclaimer (Assistive Indicator Only)
          </p>
          <p className="mt-0.5 text-xs text-amber-800">
            CLIP image scores and Sentence Transformer text scores highlight
            visually or semantically similar reports.{" "}
            <strong>Similarity scores do not prove ownership</strong>—always
            verify physical details before returning or claiming an item.
          </p>
        </div>
      </div>

      {/* Item Selector & Score Threshold */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-3 md:items-end">
          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Select Item to Match (Compares Lost ↔ Found Open Reports)
            </label>
            <select
              value={selectedItemId}
              disabled={loadingItems}
              onChange={(e) => handleSelectChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:bg-white"
            >
              <option value="">-- Choose a reported item --</option>
              {itemsList.map((it) => (
                <option key={it._id} value={it._id}>
                  [{it.type.toUpperCase()}] {it.title} — {it.location}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-600">
              <span>Min Similarity</span>
              <span className="text-indigo-600">{minScore}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={90}
              step={5}
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>
        </div>
      </div>

      <ErrorAlert message={error} onRetry={runMatching} />

      {loadingItems || loadingMatches ? (
        <LoadingSpinner label="Running CLIP & Sentence Transformer matching..." />
      ) : !selectedItemId ? (
        <EmptyState
          icon={Sparkles}
          title="No items available to match"
          description="Report a lost or found item first to compare it against campus reports."
        />
      ) : matchResult && matchResult.matches?.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No matches found above this threshold"
          description={`Evaluated ${matchResult.totalCandidatesEvaluated || 0} opposite-type open report(s). Try lowering the minimum similarity slider.`}
        />
      ) : matchResult ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
            <span>
              Matching against{" "}
              <strong className="text-slate-900">
                {matchResult.sourceItem?.title}
              </strong>{" "}
              ({matchResult.sourceItem?.type})
            </span>
            <span>
              Evaluated {matchResult.totalCandidatesEvaluated} candidate(s) •
              Showing {matchResult.matches.length} ranked match(es)
            </span>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {matchResult.matches.map((match, idx) => {
              const cand = match.item;
              if (!cand) return null;

              return (
                <div
                  key={match.itemId}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:shadow-md"
                >
                  <div className="flex flex-col gap-4 sm:flex-row">
                    <div className="h-32 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-32">
                      {cand.imageUrl ? (
                        <img
                          src={cand.imageUrl}
                          alt={cand.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                          <Package className="h-8 w-8" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                            #{idx + 1}
                          </span>
                          <TypeBadge type={cand.type} />
                          <StatusBadge status={cand.status} />
                        </div>
                        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                          {match.overallScore}% Overall
                        </span>
                      </div>

                      <Link
                        to={`/items/${cand._id}`}
                        className="mt-2 block truncate text-base font-bold text-slate-900 hover:text-indigo-600"
                      >
                        {cand.title}
                      </Link>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                        {cand.description}
                      </p>
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {cand.location} • {formatDate(cand.date)}
                      </p>
                    </div>
                  </div>

                  {/* Separate Similarity Breakdown */}
                  <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
                    <ScoreBar
                      label="CLIP Image Similarity"
                      value={match.imageSimilarity}
                      icon={ImageIcon}
                    />
                    <ScoreBar
                      label="Sentence Transformer Text Similarity"
                      value={match.textSimilarity}
                      icon={TypeIcon}
                    />
                    <ScoreBar
                      label="Category & Location Score"
                      value={match.metadataScore}
                      icon={MapPin}
                    />
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <span className="text-[11px] text-slate-400">
                      Indicator only — does not prove ownership
                    </span>
                    <Link
                      to={`/items/${cand._id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      Inspect Item
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
};
