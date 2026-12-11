import { Loader2 } from "lucide-react";

export const LoadingSpinner = ({ label = "Loading..." }) => (
  <div className="flex flex-col items-center justify-center py-12 text-slate-500">
    <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
    <p className="mt-3 text-sm font-medium">{label}</p>
  </div>
);

export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
    {Icon && (
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
        <Icon className="h-6 w-6" />
      </div>
    )}
    <h3 className="text-base font-semibold text-slate-900">{title}</h3>
    {description && (
      <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
    )}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const ErrorAlert = ({ message, onRetry }) => {
  if (!message) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
      <span>{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800 transition hover:bg-rose-200"
        >
          Retry
        </button>
      )}
    </div>
  );
};
