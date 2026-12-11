import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Edit3,
  KeyRound,
  Loader2,
  MapPin,
  Package,
  Sparkles,
  Tag,
  Trash2,
  User,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { deskApi, itemsApi } from "../api/services";
import {
  HandoverBadge,
  StatusBadge,
  TypeBadge,
} from "../components/StatusBadge";
import { ErrorAlert, LoadingSpinner } from "../components/LoadingSpinner";
import {
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  extractApiError,
  formatDate,
  formatDateTime,
} from "../utils/constants";

export const ItemDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [collectionNote, setCollectionNote] = useState("");
  const [requestingCollection, setRequestingCollection] = useState(false);
  const [collectionMsg, setCollectionMsg] = useState("");
  const [claimEligibility, setClaimEligibility] = useState(null);
  const [checkingEligibility, setCheckingEligibility] = useState(false);
  const [deskInfo, setDeskInfo] = useState(null);
  const [confirmingDeposit, setConfirmingDeposit] = useState(false);
  const [depositMsg, setDepositMsg] = useState("");
  const [pickupStatus, setPickupStatus] = useState(null);
  const [formState, setFormState] = useState({
    title: "",
    description: "",
    category: "other",
    location: "",
    status: "open",
  });

  const loadItem = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await itemsApi.getById(id);
      setItem(data.item);
      setFormState({
        title: data.item.title || "",
        description: data.item.description || "",
        category: data.item.category || "other",
        location: data.item.location || "",
        status: data.item.status || "open",
      });
    } catch (err) {
      setError(extractApiError(err, "Unable to load item details."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadItem();
  }, [loadItem]);

  useEffect(() => {
    const userId = user?.id || user?._id;
    const reporterId = item?.reportedBy?._id || item?.reportedBy;
    if (!item || item.type !== "found") {
      setDeskInfo(null);
      setPickupStatus(null);
      return;
    }

    deskApi
      .getConfig()
      .then((res) => setDeskInfo(res.desk || null))
      .catch(() => {});

    if (
      user?.role === "student" &&
      userId &&
      item.approvedClaimant &&
      item.approvedClaimant.toString() === userId.toString()
    ) {
      itemsApi
        .getPickupStatus(item._id)
        .then((res) => setPickupStatus(res))
        .catch(() => setPickupStatus(null));
    } else {
      setPickupStatus(null);
    }

    const shouldCheck =
      user?.role === "student" &&
      (item.status === "open" || item.status === "matched") &&
      userId &&
      reporterId !== userId;

    if (!shouldCheck) {
      setClaimEligibility(null);
      return;
    }

    let cancelled = false;
    setCheckingEligibility(true);
    itemsApi
      .getClaimEligibility(item._id)
      .then((res) => {
        if (!cancelled) setClaimEligibility(res);
      })
      .catch(() => {
        if (!cancelled) setClaimEligibility(null);
      })
      .finally(() => {
        if (!cancelled) setCheckingEligibility(false);
      });

    return () => {
      cancelled = true;
    };
  }, [item, user]);

  if (loading) {
    return <LoadingSpinner label="Loading item details..." />;
  }

  if (error && !item) {
    return (
      <div className="space-y-4">
        <Link
          to="/items"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Browse Items
        </Link>
        <ErrorAlert message={error} onRetry={loadItem} />
      </div>
    );
  }

  if (!item) return null;

  const userId = user?.id || user?._id;
  const reporterId = item.reportedBy?._id || item.reportedBy;
  const isOwner = Boolean(userId && reporterId === userId);
  const canManage = user?.role === "admin" || isOwner;
  const showClaimSection =
    user?.role === "student" &&
    !isOwner &&
    item.type === "found" &&
    (item.status === "open" || item.status === "matched");

  const handleRequestCollection = async (e) => {
    e.preventDefault();
    setRequestingCollection(true);
    setError("");
    setCollectionMsg("");
    try {
      const res = await itemsApi.requestCollection(item._id, collectionNote);
      setCollectionMsg(
        res.message ||
          "Collection request sent to campus administrators for verification."
      );
      setCollectionNote("");
      setClaimEligibility((prev) =>
        prev
          ? {
              ...prev,
              eligible: false,
              alreadyRequested: true,
              claimStatus: "pending",
              reason:
                "You have already submitted a collection request (status: pending).",
            }
          : prev
      );
    } catch (err) {
      setError(extractApiError(err, "Failed to submit collection request."));
    } finally {
      setRequestingCollection(false);
    }
  };

  const handleConfirmDeposit = async () => {
    setConfirmingDeposit(true);
    setError("");
    setDepositMsg("");
    try {
      const res = await itemsApi.confirmDeposit(item._id);
      setItem(res.item);
      setDepositMsg(
        res.message ||
          "Deposit confirmed. Awaiting physical verification by an administrator."
      );
    } catch (err) {
      setError(extractApiError(err, "Failed to confirm deposit."));
    } finally {
      setConfirmingDeposit(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await itemsApi.update(item._id, formState);
      setItem(res.item);
      setEditing(false);
    } catch (err) {
      setError(extractApiError(err, "Failed to update item."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this report?")) {
      return;
    }
    setDeleting(true);
    try {
      await itemsApi.remove(item._id);
      navigate("/items", { replace: true });
    } catch (err) {
      setError(extractApiError(err, "Failed to delete item."));
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/items"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Browse Items
        </Link>

        <Link
          to={`/matches?itemId=${item._id}`}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Sparkles className="h-4 w-4" />
          Find AI Matches
        </Link>
      </div>

      {location.state?.justCreated && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          Report submitted successfully! Click <strong>Find AI Matches</strong>{" "}
          above to inspect potential matches.
        </div>
      )}

      <ErrorAlert message={error} />

      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
        <div className="grid lg:grid-cols-2">
          {/* Image Column */}
          <div className="flex min-h-[280px] items-center justify-center bg-slate-100 p-4">
            {item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt={item.title}
                className="max-h-[440px] w-full rounded-2xl object-contain"
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                <Package className="h-14 w-14 stroke-[1.5]" />
                <p className="mt-2 text-sm font-medium">
                  No photograph uploaded
                </p>
              </div>
            )}
          </div>

          {/* Details / Edit Column */}
          <div className="flex flex-col justify-between p-6 sm:p-8">
            {editing ? (
              <form onSubmit={handleSave} className="space-y-4">
                <h2 className="text-lg font-bold text-slate-900">
                  Edit Item Report
                </h2>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Title
                  </label>
                  <input
                    type="text"
                    value={formState.title}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, title: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                      Category
                    </label>
                    <select
                      value={formState.category}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          category: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    >
                      {ITEM_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                      Status
                    </label>
                    <select
                      value={formState.status}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, status: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    >
                      {ITEM_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Location
                  </label>
                  <input
                    type="text"
                    value={formState.location}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, location: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Description
                  </label>
                  <textarea
                    rows={4}
                    value={formState.description}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        description: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
                    required
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    Save Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <TypeBadge type={item.type} />
                  <StatusBadge status={item.status} />
                  {item.type === "found" && (
                    <HandoverBadge status={item.handoverStatus} />
                  )}
                </div>

                <h2 className="mt-3 text-2xl font-bold text-slate-900">
                  {item.title}
                </h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>

                <dl className="mt-6 grid grid-cols-1 gap-3 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2">
                  <div className="flex items-center gap-2 text-slate-600">
                    <Tag className="h-4 w-4 text-slate-400" />
                    <span className="font-medium text-slate-900 capitalize">
                      {item.category}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    <span className="font-medium text-slate-900">
                      {item.location}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <Calendar className="h-4 w-4 text-slate-400" />
                    <span>
                      Item Date:{" "}
                      <strong className="text-slate-900">
                        {formatDate(item.date)}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <User className="h-4 w-4 text-slate-400" />
                    <span>
                      Reported by{" "}
                      <strong className="text-slate-900">
                        {item.reportedBy?.name || "Campus Member"}
                      </strong>
                    </span>
                  </div>
                </dl>

                <p className="mt-4 text-xs text-slate-400">
                  Submitted {formatDateTime(item.createdAt)}
                </p>
              </div>
            )}

            {isOwner && item.type === "found" && user?.role === "student" && !editing && (
              <div className="mt-6 space-y-3 rounded-2xl border border-sky-200 bg-sky-50/60 p-4">
                <div className="flex items-start gap-2.5">
                  <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-sky-600" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Found Item Deposit &amp; Custody Status
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Desk:{" "}
                      <strong>
                        {deskInfo?.deskLocation || "Designated Campus Security Room"}
                      </strong>{" "}
                      ({deskInfo?.collectionHours || "Standard Desk Hours"})
                    </p>
                  </div>
                </div>

                {depositMsg && (
                  <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                    {depositMsg}
                  </p>
                )}

                {(!item.handoverStatus || item.handoverStatus === "not_deposited") && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="text-xs text-slate-600">
                      Once you hand this item to the desk staff, click Confirm
                      Deposit.
                    </p>
                    <button
                      type="button"
                      disabled={confirmingDeposit}
                      onClick={handleConfirmDeposit}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
                    >
                      {confirmingDeposit ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Confirm Deposit
                    </button>
                  </div>
                )}

                {item.handoverStatus === "awaiting_admin_verification" && (
                  <p className="text-xs font-medium text-amber-800">
                    Deposit confirmed ({formatDateTime(item.depositConfirmedAt)}).
                    Awaiting physical receipt confirmation from an administrator.
                  </p>
                )}

                {item.handoverStatus === "received_at_desk" && (
                  <p className="text-xs font-medium text-sky-800">
                    Physically received at the desk on{" "}
                    {formatDateTime(item.receivedAt)}.
                  </p>
                )}

                {item.handoverStatus === "ready_for_pickup" && (
                  <p className="text-xs font-medium text-indigo-800">
                    Claim approved by administrator. Scheduled for claimant pickup.
                  </p>
                )}

                {item.handoverStatus === "collected" && (
                  <p className="text-xs font-medium text-emerald-800">
                    Collected/Returned on {formatDateTime(item.collectedAt)}.
                  </p>
                )}
              </div>
            )}

            {pickupStatus && !editing && (
              <div className="mt-6 space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                  <KeyRound className="h-4 w-4 text-emerald-600" />
                  <span>
                    {pickupStatus.used
                      ? "Item Collected"
                      : "Your Claim is Approved — Ready for Pickup"}
                  </span>
                </div>
                <p className="text-xs text-emerald-800">
                  Location: <strong>{pickupStatus.deskLocation}</strong> (
                  {pickupStatus.collectionHours})
                </p>
                {!pickupStatus.used && (
                  <p className="text-xs text-emerald-800">
                    Check your private{" "}
                    <Link
                      to="/notifications"
                      className="font-semibold underline"
                    >
                      Notifications
                    </Link>{" "}
                    for your one-time pickup code (expires{" "}
                    {formatDateTime(pickupStatus.expiresAt)}).
                  </p>
                )}
              </div>
            )}

            {showClaimSection && !editing && (
              <div className="mt-6 space-y-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4">
                {collectionMsg && (
                  <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                    {collectionMsg}
                  </p>
                )}

                {checkingEligibility ? (
                  <p className="text-xs text-slate-500">
                    Checking claim eligibility against your lost reports...
                  </p>
                ) : claimEligibility?.eligible ? (
                  <form onSubmit={handleRequestCollection} className="space-y-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Think this is yours? Request Collection
                      </h3>
                      <p className="text-xs text-slate-600">
                        Matched with your lost report:{" "}
                        <strong>
                          {claimEligibility.matchingLostItem?.title || "Open lost item"}
                        </strong>
                        {claimEligibility.matchingLostItem?.similarityScore !== null &&
                        claimEligibility.matchingLostItem?.similarityScore !== undefined
                          ? ` (${claimEligibility.matchingLostItem.similarityScore}% AI similarity)`
                          : ""}
                        . An admin will verify your claim before approving.
                      </p>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        maxLength={300}
                        value={collectionNote}
                        onChange={(e) => setCollectionNote(e.target.value)}
                        placeholder="Optional verification detail for admin..."
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                      />
                      <button
                        type="submit"
                        disabled={requestingCollection}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                      >
                        {requestingCollection && (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        )}
                        Request Collection
                      </button>
                    </div>
                  </form>
                ) : (
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Collection Request Unavailable
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {claimEligibility?.reason ||
                        "Only students with a matching open lost report can request collection."}
                    </p>
                    {!claimEligibility?.alreadyRequested && (
                      <Link
                        to="/report-lost"
                        className="mt-2 inline-block text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Report a matching lost item first →
                      </Link>
                    )}
                  </div>
                )}
              </div>
            )}

            {canManage && !editing && (
              <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Edit3 className="h-4 w-4" />
                  Edit / Update Status
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                >
                  {deleting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                  Delete Report
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
