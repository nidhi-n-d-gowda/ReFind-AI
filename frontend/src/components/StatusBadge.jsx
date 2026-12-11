const TYPE_STYLES = {
  lost: "border-rose-200 bg-rose-50 text-rose-700",
  found: "border-emerald-200 bg-emerald-50 text-emerald-700",
};

const STATUS_STYLES = {
  open: "border-sky-200 bg-sky-50 text-sky-700",
  matched: "border-indigo-200 bg-indigo-50 text-indigo-700",
  claimed: "border-emerald-200 bg-emerald-50 text-emerald-700",
  closed: "border-slate-200 bg-slate-100 text-slate-600",
};

export const TypeBadge = ({ type }) => {
  const key = (type || "").toLowerCase();
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
        TYPE_STYLES[key] || "border-slate-200 bg-slate-100 text-slate-700"
      }`}
    >
      {key || "item"}
    </span>
  );
};

export const StatusBadge = ({ status }) => {
  const key = (status || "").toLowerCase();
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
        STATUS_STYLES[key] || "border-slate-200 bg-slate-100 text-slate-700"
      }`}
    >
      {key || "open"}
    </span>
  );
};

const HANDOVER_STYLES = {
  not_deposited: {
    label: "Not Deposited",
    cls: "border-slate-200 bg-slate-100 text-slate-600",
  },
  awaiting_admin_verification: {
    label: "Awaiting Admin Verification",
    cls: "border-amber-200 bg-amber-50 text-amber-800",
  },
  received_at_desk: {
    label: "Received at Desk",
    cls: "border-sky-200 bg-sky-50 text-sky-700",
  },
  ready_for_pickup: {
    label: "Ready for Pickup",
    cls: "border-indigo-200 bg-indigo-50 text-indigo-700",
  },
  collected: {
    label: "Collected/Returned",
    cls: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
};

export const HandoverBadge = ({ status }) => {
  const key = (status || "not_deposited").toLowerCase();
  const cfg = HANDOVER_STYLES[key] || HANDOVER_STYLES.not_deposited;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
};
