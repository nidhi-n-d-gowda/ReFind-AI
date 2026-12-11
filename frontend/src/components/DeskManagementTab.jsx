import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  PackageCheck,
  Save,
} from "lucide-react";
import { adminApi, deskApi } from "../api/services";
import { HandoverBadge } from "./StatusBadge";
import { ErrorAlert, LoadingSpinner } from "./LoadingSpinner";
import { extractApiError, formatDateTime } from "../utils/constants";

export const DeskManagementTab = ({ onDataChanged }) => {
  const [deskItems, setDeskItems] = useState([]);
  const [deskConfig, setDeskConfig] = useState({
    deskLocation: "",
    collectionHours: "",
    instructions: "",
  });
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [confirmingId, setConfirmingId] = useState("");
  const [pickupCodeInput, setPickupCodeInput] = useState("");
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [verifiedData, setVerifiedData] = useState(null);
  const [confirmingHandover, setConfirmingHandover] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const loadDeskData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [cfgRes, itemsRes] = await Promise.all([
        deskApi.getConfig(),
        adminApi.getDeskItems(),
      ]);
      if (cfgRes.desk) {
        setDeskConfig({
          deskLocation: cfgRes.desk.deskLocation || "",
          collectionHours: cfgRes.desk.collectionHours || "",
          instructions: cfgRes.desk.instructions || "",
        });
      }
      setDeskItems(itemsRes.items || []);
    } catch (err) {
      setError(extractApiError(err, "Failed to load Lost & Found Desk data."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDeskData();
  }, [loadDeskData]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    setError("");
    setFeedback("");
    try {
      const res = await adminApi.updateDeskConfig(deskConfig);
      setFeedback(res.message || "Desk settings updated.");
    } catch (err) {
      setError(extractApiError(err, "Failed to update desk settings."));
    } finally {
      setSavingConfig(false);
    }
  };

  const handleConfirmReceipt = async (itemId) => {
    setConfirmingId(itemId);
    setError("");
    setFeedback("");
    try {
      const res = await adminApi.confirmPhysicalReceipt(itemId);
      setFeedback(res.message || "Physical receipt confirmed.");
      await loadDeskData();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setError(extractApiError(err, "Failed to confirm physical receipt."));
    } finally {
      setConfirmingId("");
    }
  };

  const handleVerifyPickup = async (e) => {
    e.preventDefault();
    setVerifyingCode(true);
    setError("");
    setFeedback("");
    setVerifiedData(null);
    try {
      const res = await adminApi.verifyPickupCode(pickupCodeInput.trim());
      setVerifiedData(res.verification);
      setFeedback(res.message || "Pickup code verified.");
    } catch (err) {
      setError(extractApiError(err, "Pickup code verification failed."));
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleConfirmHandover = async () => {
    if (!verifiedData?.itemId) return;
    setConfirmingHandover(true);
    setError("");
    setFeedback("");
    try {
      const res = await adminApi.confirmPhysicalHandover(
        verifiedData.itemId,
        pickupCodeInput.trim()
      );
      setFeedback(
        res.message || "Physical handover confirmed. Item marked Collected/Returned."
      );
      setVerifiedData(null);
      setPickupCodeInput("");
      await loadDeskData();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setError(extractApiError(err, "Failed to confirm physical handover."));
    } finally {
      setConfirmingHandover(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading Lost & Found Desk..." />;
  }

  const awaitingReceipt = deskItems.filter(
    (it) => it.handoverStatus === "awaiting_admin_verification"
  );

  return (
    <div className="space-y-6">
      <ErrorAlert message={error} onRetry={loadDeskData} />

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Desk Configuration */}
        <form
          onSubmit={handleSaveConfig}
          className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Building2 className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Desk Location &amp; Collection Hours
              </h3>
              <p className="text-xs text-slate-500">
                Shown to finders for deposit and claimants for pickup.
              </p>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
              Desk Location *
            </label>
            <input
              type="text"
              value={deskConfig.deskLocation}
              onChange={(e) =>
                setDeskConfig((p) => ({ ...p, deskLocation: e.target.value }))
              }
              placeholder="e.g., Campus Security Room, Block A"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
              Collection Hours *
            </label>
            <input
              type="text"
              value={deskConfig.collectionHours}
              onChange={(e) =>
                setDeskConfig((p) => ({
                  ...p,
                  collectionHours: e.target.value,
                }))
              }
              placeholder="e.g., Monday - Friday, 9:00 AM - 5:00 PM"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
              Instructions
            </label>
            <input
              type="text"
              value={deskConfig.instructions}
              onChange={(e) =>
                setDeskConfig((p) => ({ ...p, instructions: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {savingConfig ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save Desk Settings
          </button>
        </form>

        {/* Pickup Code Verification & Handover */}
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <KeyRound className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Pickup Code Verification &amp; Handover
              </h3>
              <p className="text-xs text-slate-500">
                Verify the student&apos;s one-time code before confirming
                handover.
              </p>
            </div>
          </div>

          <form onSubmit={handleVerifyPickup} className="flex gap-2">
            <input
              type="text"
              value={pickupCodeInput}
              onChange={(e) => {
                setPickupCodeInput(e.target.value.toUpperCase());
                setVerifiedData(null);
              }}
              placeholder="Enter pickup code (e.g., RF-XXXX-XXXX)"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-mono uppercase outline-none focus:border-indigo-500 focus:bg-white"
              required
            />
            <button
              type="submit"
              disabled={verifyingCode}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {verifyingCode && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Verify Code
            </button>
          </form>

          {verifiedData && (
            <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-emerald-950">
                  Verified: {verifiedData.title}
                </span>
                <HandoverBadge status={verifiedData.handoverStatus} />
              </div>
              <div className="space-y-1 text-xs text-emerald-900">
                <p>
                  Approved Claimant:{" "}
                  <strong>
                    {verifiedData.claimant?.name} ({verifiedData.claimant?.email})
                  </strong>
                </p>
                <p>
                  Found By: <strong>{verifiedData.finder?.name}</strong> •{" "}
                  Expires: {formatDateTime(verifiedData.expiresAt)}
                </p>
              </div>
              <button
                type="button"
                disabled={confirmingHandover}
                onClick={handleConfirmHandover}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {confirmingHandover ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <PackageCheck className="h-3.5 w-3.5" />
                )}
                Confirm Physical Handover
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Items Awaiting Physical Receipt */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h3 className="text-base font-bold text-slate-900">
          Awaiting Physical Receipt ({awaitingReceipt.length})
        </h3>
        <p className="mb-4 text-xs text-slate-500">
          Confirm receipt only after physically inspecting the item at the desk.
        </p>

        {awaitingReceipt.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-4 py-5 text-center text-xs text-slate-500">
            No items are currently awaiting physical receipt verification.
          </p>
        ) : (
          <div className="space-y-3">
            {awaitingReceipt.map((item) => (
              <div
                key={item._id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-600">
                    Finder: {item.reportedBy?.name} ({item.reportedBy?.email}) •
                    Confirmed deposit: {formatDateTime(item.depositConfirmedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/items/${item._id}`}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Inspect
                  </Link>
                  <button
                    type="button"
                    disabled={confirmingId === item._id}
                    onClick={() => handleConfirmReceipt(item._id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
                  >
                    {confirmingId === item._id && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Confirm Physical Receipt
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* All Deposited Items & Statuses */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-bold text-slate-900">
            All Deposited Found Items ({deskItems.length})
          </h3>
        </div>
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Handover Status</th>
              <th className="px-4 py-3">Received</th>
              <th className="px-4 py-3">Approved Claimant</th>
              <th className="px-4 py-3">Collected</th>
              <th className="px-4 py-3 text-right">View</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {deskItems.map((it) => (
              <tr key={it._id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-900">{it.title}</p>
                  <p className="text-xs text-slate-500">
                    Finder: {it.reportedBy?.name || "—"}
                  </p>
                </td>
                <td className="px-4 py-3">
                  <HandoverBadge status={it.handoverStatus} />
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {it.receivedAt ? (
                    <>
                      <div>{formatDateTime(it.receivedAt)}</div>
                      {it.receivedBy?.name && (
                        <div className="text-slate-400">
                          by {it.receivedBy.name}
                        </div>
                      )}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {it.approvedClaimant ? (
                    <>
                      <div className="font-medium text-slate-800">
                        {it.approvedClaimant.name}
                      </div>
                      <div className="text-slate-400">
                        {it.approvedClaimant.email}
                      </div>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {it.collectedAt ? (
                    <>
                      <div>{formatDateTime(it.collectedAt)}</div>
                      {it.collectedByAdmin?.name && (
                        <div className="text-slate-400">
                          by {it.collectedByAdmin.name}
                        </div>
                      )}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    to={`/items/${it._id}`}
                    className="inline-flex rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </td>
              </tr>
            ))}
            {deskItems.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-sm text-slate-500"
                >
                  No found items have been deposited at the desk yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
