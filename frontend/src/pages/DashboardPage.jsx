import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Cpu,
  Package,
  PackageMinus,
  PackagePlus,
  Search,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { healthApi, itemsApi, notificationsApi } from "../api/services";
import { ItemCard } from "../components/ItemCard";
import {
  EmptyState,
  ErrorAlert,
  LoadingSpinner,
} from "../components/LoadingSpinner";
import { extractApiError } from "../utils/constants";

export const DashboardPage = () => {
  const { user, setUnreadCount } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recentItems, setRecentItems] = useState([]);
  const [myItems, setMyItems] = useState([]);
  const [aiOnline, setAiOnline] = useState(null);
  const [stats, setStats] = useState({
    totalLost: 0,
    totalFound: 0,
    openItems: 0,
    myReports: 0,
    unreadNotifications: 0,
  });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const userId = user?.id || user?._id;
      const [
        recentRes,
        lostRes,
        foundRes,
        openRes,
        myRes,
        notifRes,
        aiHealthRes,
      ] = await Promise.all([
        itemsApi.list({ page: 1, limit: 6 }),
        itemsApi.list({ page: 1, limit: 1, type: "lost" }),
        itemsApi.list({ page: 1, limit: 1, type: "found" }),
        itemsApi.list({ page: 1, limit: 1, status: "open" }),
        userId
          ? itemsApi.list({ page: 1, limit: 5, reportedBy: userId })
          : Promise.resolve({ items: [], pagination: { total: 0 } }),
        notificationsApi.list({ limit: 5 }),
        healthApi.getAiHealth().catch(() => null),
      ]);

      setRecentItems(recentRes.items || []);
      setMyItems(myRes.items || []);
      setAiOnline(aiHealthRes?.aiService?.modelsLoaded === true);

      const unread = notifRes?.unreadCount || 0;
      setUnreadCount(unread);

      setStats({
        totalLost: lostRes.pagination?.total || 0,
        totalFound: foundRes.pagination?.total || 0,
        openItems: openRes.pagination?.total || 0,
        myReports: myRes.pagination?.total || 0,
        unreadNotifications: unread,
      });
    } catch (err) {
      setError(extractApiError(err, "Failed to load dashboard data."));
    } finally {
      setLoading(false);
    }
  }, [user, setUnreadCount]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return <LoadingSpinner label="Loading campus dashboard..." />;
  }

  const statCards = [
    {
      label: "Lost Reports",
      value: stats.totalLost,
      icon: PackageMinus,
      tone: "bg-rose-50 text-rose-600",
    },
    {
      label: "Found Reports",
      value: stats.totalFound,
      icon: PackagePlus,
      tone: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Open Cases",
      value: stats.openItems,
      icon: CheckCircle2,
      tone: "bg-sky-50 text-sky-600",
    },
    {
      label: "My Reports",
      value: stats.myReports,
      icon: Package,
      tone: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Unread Alerts",
      value: stats.unreadNotifications,
      icon: Bell,
      tone: "bg-amber-50 text-amber-600",
    },
  ];

  return (
    <div className="space-y-8">
      <ErrorAlert message={error} onRetry={loadDashboard} />

      {/* Welcome Banner */}
      <section className="rounded-3xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-slate-900 p-6 text-white shadow-md sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-xs">
              <Cpu className="h-3.5 w-3.5" />
              <span>
                AI Matcher:{" "}
                {aiOnline === true
                  ? "CLIP + Sentence Transformers Online"
                  : "Standby / Offline"}
              </span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Hello, {user?.name}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-indigo-100">
              Report lost or found belongings with photos and let ReFind AI
              compare visual and text descriptions across campus.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {user?.role === "student" && (
              <>
                <Link
                  to="/report-lost"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"
                >
                  <PackageMinus className="h-4 w-4" />
                  Report Lost
                </Link>
                <Link
                  to="/report-found"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600"
                >
                  <PackagePlus className="h-4 w-4" />
                  Report Found
                </Link>
              </>
            )}
            <Link
              to="/matches"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              <Sparkles className="h-4 w-4" />
              AI Match Finder
            </Link>
          </div>
        </div>
      </section>

      {/* Statistics Cards */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {statCards.map(({ label, value, icon: Icon, tone }) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                {label}
              </span>
              <span className={`rounded-xl p-2 ${tone}`}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
          </div>
        ))}
      </section>

      {/* My Recent Reports */}
      {myItems.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900">
              My Recent Reports
            </h3>
            <Link
              to="/matches"
              className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Check AI Matches
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {myItems.slice(0, 3).map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* Latest Campus Reports */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">
            Recent Campus Reports
          </h3>
          <Link
            to="/items"
            className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Browse All
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {recentItems.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No campus items reported yet"
            description="Once students report lost or found belongings, they will appear here."
            action={
              user?.role === "student" ? (
                <Link
                  to="/report-lost"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Report First Item
                </Link>
              ) : null
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recentItems.map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
