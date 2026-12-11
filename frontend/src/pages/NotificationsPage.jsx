import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  ClipboardCheck,
  Megaphone,
  PackagePlus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { adminApi, notificationsApi } from "../api/services";
import {
  EmptyState,
  ErrorAlert,
  LoadingSpinner,
} from "../components/LoadingSpinner";
import { extractApiError, formatDateTime } from "../utils/constants";

export const NotificationsPage = () => {
  const { user, setUnreadCount } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [resolvingId, setResolvingId] = useState("");

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await notificationsApi.list({ limit: 50 });
      setNotifications(data.notifications || []);
      const count = data.unreadCount || 0;
      setUnread(count);
      setUnreadCount(count);
    } catch (err) {
      setError(extractApiError(err, "Failed to load notifications."));
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      const res = await notificationsApi.markRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      if (typeof res.unreadCount === "number") {
        setUnread(res.unreadCount);
        setUnreadCount(res.unreadCount);
      }
    } catch (err) {
      setError(extractApiError(err, "Failed to mark notification as read."));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await notificationsApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      const next = typeof res.unreadCount === "number" ? res.unreadCount : 0;
      setUnread(next);
      setUnreadCount(next);
    } catch (err) {
      setError(extractApiError(err, "Failed to mark all as read."));
    }
  };

  const handleDelete = async (id, wasUnread) => {
    try {
      const res = await notificationsApi.remove(id);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
      if (typeof res.unreadCount === "number") {
        setUnread(res.unreadCount);
        setUnreadCount(res.unreadCount);
      } else if (wasUnread) {
        setUnread((c) => {
          const next = Math.max(0, c - 1);
          setUnreadCount(next);
          return next;
        });
      }
    } catch (err) {
      setError(extractApiError(err, "Failed to delete notification."));
    }
  };

  const handleClaimDecision = async (notificationId, decision, wasUnread) => {
    setResolvingId(notificationId);
    setError("");
    try {
      await adminApi.resolveClaim(notificationId, decision);
      setNotifications((prev) =>
        prev.map((n) =>
          n._id === notificationId
            ? { ...n, claimStatus: decision, isRead: true }
            : n
        )
      );
      if (wasUnread) {
        setUnread((c) => {
          const next = Math.max(0, c - 1);
          setUnreadCount(next);
          return next;
        });
      }
    } catch (err) {
      setError(extractApiError(err, "Failed to process claim decision."));
    } finally {
      setResolvingId("");
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Activity &amp; AI Match Alerts
          </h2>
          <p className="text-xs text-slate-500">
            {unread} unread notification(s)
          </p>
        </div>

        {unread > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </button>
        )}
      </div>

      <ErrorAlert message={error} onRetry={loadNotifications} />

      {loading ? (
        <LoadingSpinner label="Loading notifications..." />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="You will be alerted here about AI matches, new campus reports, collection requests, or item status updates."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 transition sm:flex-row sm:items-center ${
                n.isRead
                  ? "border-slate-200/80 bg-white"
                  : "border-indigo-200 bg-indigo-50/40 shadow-sm"
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    n.type === "match_found"
                      ? "bg-indigo-100 text-indigo-600"
                      : n.type === "new_report"
                        ? "bg-sky-100 text-sky-600"
                        : n.type === "collection_request"
                          ? "bg-amber-100 text-amber-600"
                          : n.type === "admin_message"
                            ? "bg-emerald-100 text-emerald-600"
                            : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {n.type === "match_found" ? (
                    <Sparkles className="h-4 w-4" />
                  ) : n.type === "new_report" ? (
                    <PackagePlus className="h-4 w-4" />
                  ) : n.type === "collection_request" ? (
                    <ClipboardCheck className="h-4 w-4" />
                  ) : n.type === "admin_message" ? (
                    <Megaphone className="h-4 w-4" />
                  ) : (
                    <Bell className="h-4 w-4" />
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      {n.title}
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        n.isRead
                          ? "bg-slate-100 text-slate-500"
                          : "bg-indigo-100 text-indigo-700"
                      }`}
                    >
                      {n.isRead ? "Read" : "Unread"}
                    </span>
                    {n.type === "collection_request" && n.claimStatus && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          n.claimStatus === "approved"
                            ? "bg-emerald-100 text-emerald-700"
                            : n.claimStatus === "rejected"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {n.claimStatus}
                      </span>
                    )}
                    {!n.isRead && (
                      <span className="h-2 w-2 rounded-full bg-indigo-600" />
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    <span>{formatDateTime(n.createdAt)}</span>
                    {n.relatedItem?._id && (
                      <Link
                        to={`/items/${n.relatedItem._id}`}
                        className="font-semibold text-indigo-600 hover:underline"
                      >
                        View Item
                      </Link>
                    )}
                    {n.matchedItem?._id && (
                      <Link
                        to={`/items/${n.matchedItem._id}`}
                        className="font-semibold text-emerald-600 hover:underline"
                      >
                        Inspect Potential Match
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2 self-end sm:self-center">
                {user?.role === "admin" &&
                  n.type === "collection_request" &&
                  (!n.claimStatus || n.claimStatus === "pending") && (
                    <>
                      <button
                        type="button"
                        disabled={resolvingId === n._id}
                        onClick={() =>
                          handleClaimDecision(n._id, "approved", !n.isRead)
                        }
                        className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        Approve Collection
                      </button>
                      <button
                        type="button"
                        disabled={resolvingId === n._id}
                        onClick={() =>
                          handleClaimDecision(n._id, "rejected", !n.isRead)
                        }
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                      >
                        Reject
                      </button>
                    </>
                  )}
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n._id)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Mark Read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(n._id, !n.isRead)}
                  className="rounded-xl p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Delete notification"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
