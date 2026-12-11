import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Search, Send, UserCheck, X } from "lucide-react";
import { adminApi } from "../api/services";
import { extractApiError } from "../utils/constants";

const MESSAGE_TEMPLATES = [
  {
    label: "Deposit Found Item",
    title: "Deposit Found Item at Campus Security Room",
    message:
      "Please deposit the found item at the designated Campus Security Room.",
  },
  {
    label: "Item Received",
    title: "Item Received at Campus Security Room",
    message: "Your item has been received at the Campus Security Room.",
  },
  {
    label: "Claim Approved — Collect",
    title: "Claim Approved — Ready for Collection",
    message:
      "Your claim has been approved. Please collect your item from the Campus Security Room.",
  },
  {
    label: "Visit for Verification",
    title: "Item Verification Required",
    message: "Please visit the Campus Security Room for item verification.",
  },
];

export const SendNotificationModal = ({
  isOpen,
  onClose,
  initialStudent = null,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(initialStudent);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [confirmStep, setConfirmStep] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setSelectedStudent(initialStudent);
    setConfirmStep(false);
    setError("");
    setSuccessMsg("");
    if (!initialStudent) {
      setSearchQuery("");
    }
  }, [isOpen, initialStudent]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoadingStudents(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await adminApi.getUsers({
          role: "student",
          search: searchQuery.trim(),
          limit: 20,
        });
        if (!cancelled) {
          setStudents(res.users || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(extractApiError(err, "Failed to load students."));
        }
      } finally {
        if (!cancelled) {
          setLoadingStudents(false);
        }
      }
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, searchQuery]);

  if (!isOpen) return null;

  const applyTemplate = (tpl) => {
    setError("");
    setSuccessMsg("");
    if (!title.trim()) {
      setTitle(tpl.title);
    } else {
      setTitle(tpl.title);
    }
    setMessage(tpl.message);
  };

  const handlePrepareSend = (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!selectedStudent?._id) {
      setError("Please select a registered student recipient.");
      return;
    }
    if (title.trim().length < 3) {
      setError("Notification title must be at least 3 characters.");
      return;
    }
    if (message.trim().length < 5) {
      setError("Notification message must be at least 5 characters.");
      return;
    }

    setConfirmStep(true);
  };

  const handleConfirmSend = async () => {
    setSending(true);
    setError("");
    try {
      const res = await adminApi.sendNotification({
        recipientId: selectedStudent._id,
        title: title.trim(),
        message: message.trim(),
      });
      setSuccessMsg(
        res.message || `Notification sent to ${selectedStudent.name}.`
      );
      setConfirmStep(false);
      setTitle("");
      setMessage("");
    } catch (err) {
      setError(extractApiError(err, "Failed to send notification."));
      setConfirmStep(false);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-7 animate-fade-in">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Send Notification to Student
            </h2>
            <p className="text-xs text-slate-500">
              Delivered directly and privately to the selected student&apos;s
              account.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handlePrepareSend} className="mt-5 space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Student Search & Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              1. Search &amp; Select Student *
            </label>

            {selectedStudent && (
              <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-sm">
                <div className="flex items-center gap-2 text-indigo-900">
                  <UserCheck className="h-4 w-4 text-indigo-600" />
                  <span className="font-semibold">{selectedStudent.name}</span>
                  <span className="text-xs text-indigo-700">
                    ({selectedStudent.email})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStudent(null);
                    setConfirmStep(false);
                  }}
                  className="text-xs font-semibold text-indigo-700 hover:underline"
                >
                  Change
                </button>
              </div>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student by name or email..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-4 pl-10 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
              {loadingStudents ? (
                <p className="px-3.5 py-3 text-xs text-slate-500">
                  Searching registered students...
                </p>
              ) : students.length === 0 ? (
                <p className="px-3.5 py-3 text-xs text-slate-500">
                  No registered students matched your search.
                </p>
              ) : (
                students.map((stu) => {
                  const isSelected = selectedStudent?._id === stu._id;
                  return (
                    <button
                      key={stu._id}
                      type="button"
                      onClick={() => {
                        setSelectedStudent(stu);
                        setConfirmStep(false);
                        setError("");
                      }}
                      className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-sm transition ${
                        isSelected
                          ? "bg-indigo-50 text-indigo-900"
                          : "hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <span className="font-medium">{stu.name}</span>
                      <span className="text-xs text-slate-500">
                        {stu.email}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Predefined Templates */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              2. Predefined Templates (Optional — Editable Below)
            </label>
            <div className="flex flex-wrap gap-2">
              {MESSAGE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Title & Message */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              3. Notification Title *
            </label>
            <input
              type="text"
              maxLength={140}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setConfirmStep(false);
              }}
              placeholder="e.g., Claim Approved — Ready for Collection"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              4. Message *
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                setConfirmStep(false);
              }}
              placeholder="Enter or customize the notification message..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              required
            />
          </div>

          {/* Confirmation Step or Initial Submit */}
          {confirmStep ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-semibold text-amber-900">
                Confirm sending this notification?
              </p>
              <p className="mt-1 text-xs text-amber-800">
                Recipient:{" "}
                <strong>
                  {selectedStudent?.name} ({selectedStudent?.email})
                </strong>
                <br />
                Title: <strong>{title.trim()}</strong>
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  disabled={sending}
                  onClick={handleConfirmSend}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {sending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Confirm &amp; Send
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => setConfirmStep(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Edit Message
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <Send className="h-4 w-4" />
                Send Notification
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
