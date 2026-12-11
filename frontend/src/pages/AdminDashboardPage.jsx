import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Cpu,
  ExternalLink,
  Package,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { adminApi, itemsApi } from "../api/services";
import { StatusBadge, TypeBadge } from "../components/StatusBadge";
import { ErrorAlert, LoadingSpinner } from "../components/LoadingSpinner";
import { SendNotificationModal } from "../components/SendNotificationModal";
import { DeskManagementTab } from "../components/DeskManagementTab";
import {
  ITEM_STATUSES,
  extractApiError,
  formatDate,
} from "../utils/constants";

export const AdminDashboardPage = () => {
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState("items");
  const [stats, setStats] = useState(null);
  const [items, setItems] = useState([]);
  const [users, setUsers] = useState([]);
  const [itemSearch, setItemSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notifyModalOpen, setNotifyModalOpen] = useState(false);
  const [notifyTargetStudent, setNotifyTargetStudent] = useState(null);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [statsRes, itemsRes, usersRes] = await Promise.all([
        adminApi.getStats(),
        itemsApi.list({ page: 1, limit: 30, search: itemSearch.trim() }),
        adminApi.getUsers({ page: 1, limit: 30, search: userSearch.trim() }),
      ]);

      setStats(statsRes.stats);
      setItems(itemsRes.items || []);
      setUsers(usersRes.users || []);
    } catch (err) {
      setError(extractApiError(err, "Failed to load admin console."));
    } finally {
      setLoading(false);
    }
  }, [itemSearch, userSearch]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleStatusChange = async (itemId, status) => {
    try {
      const res = await itemsApi.update(itemId, { status });
      setItems((prev) =>
        prev.map((it) => (it._id === itemId ? res.item : it))
      );
      const statsRes = await adminApi.getStats();
      setStats(statsRes.stats);
    } catch (err) {
      setError(extractApiError(err, "Failed to update item status."));
    }
  };

  const handleDeleteItem = async (itemId) => {
    if (!window.confirm("Delete this item permanently?")) return;
    try {
      await itemsApi.remove(itemId);
      setItems((prev) => prev.filter((it) => it._id !== itemId));
      const statsRes = await adminApi.getStats();
      setStats(statsRes.stats);
    } catch (err) {
      setError(extractApiError(err, "Failed to delete item."));
    }
  };

  const handleRoleChange = async (userId, role) => {
    try {
      const res = await adminApi.updateUserRole(userId, role);
      setUsers((prev) =>
        prev.map((u) => (u._id === userId ? res.user : u))
      );
    } catch (err) {
      setError(extractApiError(err, "Failed to update user role."));
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm("Delete this user account?")) return;
    try {
      await adminApi.deleteUser(userId);
      setUsers((prev) => prev.filter((u) => u._id !== userId));
      const statsRes = await adminApi.getStats();
      setStats(statsRes.stats);
    } catch (err) {
      setError(extractApiError(err, "Failed to delete user."));
    }
  };

  const currentUserId = currentUser?.id || currentUser?._id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Campus Administration Console
          </h2>
          <p className="text-xs text-slate-500">
            Manage campus lost/found reports, registered users, and student
            notifications.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setNotifyTargetStudent(null);
            setNotifyModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Send className="h-4 w-4" />
          Send Notification
        </button>
      </div>

      <ErrorAlert message={error} onRetry={loadAdminData} />

      {/* Admin Metrics */}
      {stats && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Items</span>
              <Package className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {stats.items.total}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {stats.items.lost} Lost • {stats.items.found} Found
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Open vs Claimed</span>
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {stats.items.open} Open
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {stats.items.claimed} Claimed • {stats.items.closed} Closed
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Registered Users</span>
              <Users className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {stats.users.total}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {stats.users.students} Students • {stats.users.admins} Admins
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Python AI Engine</span>
              <Cpu className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 text-2xl font-bold capitalize text-slate-900">
              {stats.aiServiceStatus}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              CLIP + Sentence Transformers
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("items")}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === "items"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Manage Items ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("users")}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === "users"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Manage Users ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("desk")}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === "desk"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Lost &amp; Found Desk
        </button>
      </div>

      {activeTab === "desk" ? (
        <DeskManagementTab onDataChanged={loadAdminData} />
      ) : loading ? (
        <LoadingSpinner label="Loading management console..." />
      ) : activeTab === "items" ? (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
              placeholder="Filter items by title or location..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-4 pl-10 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Reporter</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.category} • {item.location}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <TypeBadge type={item.type} />
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {item.reportedBy?.name || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDate(item.date)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={item.status}
                        onChange={(e) =>
                          handleStatusChange(item._id, e.target.value)
                        }
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium capitalize text-slate-800"
                      >
                        {ITEM_STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/items/${item._id}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                          title="Inspect item"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item._id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-sm text-slate-500"
                    >
                      No items found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users by name or email..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-4 pl-10 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = u._id === currentUserId;
                  return (
                    <tr key={u._id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {u.name}{" "}
                        {isSelf && (
                          <span className="ml-1 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] text-indigo-700">
                            You
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{u.email}</td>
                      <td className="px-4 py-3">
                        <select
                          disabled={isSelf}
                          value={u.role}
                          onChange={(e) =>
                            handleRoleChange(u._id, e.target.value)
                          }
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium capitalize text-slate-800 disabled:opacity-50"
                        >
                          <option value="student">Student</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {u.role === "student" && (
                            <button
                              type="button"
                              onClick={() => {
                                setNotifyTargetStudent(u);
                                setNotifyModalOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                              title="Send notification to student"
                            >
                              <Send className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleDeleteUser(u._id)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
                            title={
                              isSelf
                                ? "Cannot delete your own account"
                                : "Delete user"
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <SendNotificationModal
        isOpen={notifyModalOpen}
        onClose={() => setNotifyModalOpen(false)}
        initialStudent={notifyTargetStudent}
      />
    </div>
  );
};
