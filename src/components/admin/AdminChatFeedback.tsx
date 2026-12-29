import { useEffect, useMemo, useState } from "react";
import {
  ThumbsUp,
  ThumbsDown,
  Search,
  RefreshCw,
  Download,
  Trash2,
  Loader2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Card } from "@/components/ui-kit";
import { supabase } from "@/lib/supabase";
import {
  fetchAllChatFeedback,
  updateChatFeedbackStatus,
  deleteChatFeedback,
  type ChatFeedbackRecord,
  type FeedbackStatus,
} from "@/lib/chat-feedback";
import { exportToExcel } from "@/lib/excel-export";
import { toast } from "sonner";

type FilterMode = "all" | "down" | "up" | "open" | "reviewed" | "resolved";

export function AdminChatFeedback() {
  const [items, setItems] = useState<ChatFeedbackRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<FilterMode>("all");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadFeedback = async () => {
    setIsLoading(true);
    const rows = await fetchAllChatFeedback();
    setItems(rows);
    setIsLoading(false);
  };

  useEffect(() => {
    void loadFeedback();

    let channel: ReturnType<typeof supabase.channel> | null = null;
    const subTimer = setTimeout(() => {
      channel = supabase
        .channel(`admin-feedback-${Math.random().toString(36).slice(2, 7)}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "ai_response_feedback" },
          () => {
            void loadFeedback();
          },
        )
        .subscribe();
    }, 150);

    return () => {
      clearTimeout(subTimer);
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, []);

  const stats = useMemo(() => {
    const total = items.length;
    const up = items.filter((i) => i.rating === "up").length;
    const down = items.filter((i) => i.rating === "down").length;
    const open = items.filter((i) => i.status === "open").length;
    const positiveRate = total > 0 ? Math.round((up / total) * 100) : 0;
    return { total, up, down, open, positiveRate };
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === "down" && item.rating !== "down") return false;
      if (filter === "up" && item.rating !== "up") return false;
      if (filter === "open" && item.status !== "open") return false;
      if (filter === "reviewed" && item.status !== "reviewed") return false;
      if (filter === "resolved" && item.status !== "resolved") return false;
      if (!q) return true;
      return (
        (item.feedback_text || "").toLowerCase().includes(q) ||
        (item.user_name || "").toLowerCase().includes(q) ||
        (item.user_email || "").toLowerCase().includes(q) ||
        (item.material_title || "").toLowerCase().includes(q) ||
        (item.prompt_text || "").toLowerCase().includes(q) ||
        (item.response_text || "").toLowerCase().includes(q)
      );
    });
  }, [items, filter, search]);

  const handleStatusChange = async (id: string, nextStatus: FeedbackStatus) => {
    setBusyId(id);
    const res = await updateChatFeedbackStatus(id, nextStatus);
    setBusyId(null);
    if (res.ok) {
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, status: nextStatus } : it)));
      toast.success(`Feedback marked as ${nextStatus}.`);
    } else {
      toast.error(res.error || "Could not update status.");
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    const res = await deleteChatFeedback(id);
    setBusyId(null);
    if (res.ok) {
      setItems((prev) => prev.filter((it) => it.id !== id));
      toast.success("Feedback entry deleted.");
    } else {
      toast.error(res.error || "Could not delete entry.");
    }
  };

  const handleExport = async () => {
    if (filtered.length === 0) {
      toast.info("No feedback records to export.");
      return;
    }
    try {
      const fileName = await exportToExcel(
        `purelearn_ai_feedback_${new Date().toISOString().slice(0, 10)}.xlsx`,
        [
          "ID",
          "Rating",
          "Status",
          "User Name",
          "User Email",
          "Material",
          "Feedback Comment",
          "User Prompt",
          "AI Response",
          "Date",
        ],
        filtered.map((f) => [
          f.id,
          f.rating === "up" ? "Thumbs Up" : "Thumbs Down",
          f.status,
          f.user_name || "",
          f.user_email || "",
          f.material_title || "General Chat",
          f.feedback_text || "",
          f.prompt_text || "",
          f.response_text,
          new Date(f.created_at).toLocaleString(),
        ]),
        "AI Feedback",
      );
      toast.success(`Exported ${fileName}!`);
    } catch {
      toast.error("Could not export feedback to Excel.");
    }
  };

  return (
    <div className="space-y-6 w-full">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Total Feedback
          </div>
          <div className="mt-2 text-2xl font-bold text-foreground">{stats.total}</div>
          <p className="mt-1 text-xs text-muted-foreground">All rated chat responses</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Helpful (Thumbs Up)
            </span>
            <ThumbsUp className="h-4 w-4 text-foreground" fill="none" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-2xl font-bold text-foreground">
            {stats.up}{" "}
            <span className="text-xs font-medium text-muted-foreground">
              ({stats.positiveRate}%)
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Positive response ratings</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Flagged (Thumbs Down)
            </span>
            <ThumbsDown className="h-4 w-4 text-foreground" fill="none" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-2xl font-bold text-foreground">{stats.down}</div>
          <p className="mt-1 text-xs text-muted-foreground">Responses needing review</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Open Issues
          </div>
          <div className="mt-2 text-2xl font-bold text-foreground">{stats.open}</div>
          <p className="mt-1 text-xs text-muted-foreground">Awaiting admin review</p>
        </div>
      </div>

      {/* Filters & Actions */}
      <Card className="p-5 border-border bg-card rounded-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "down", label: "Thumbs Down" },
                { id: "up", label: "Thumbs Up" },
                { id: "open", label: "Open" },
                { id: "reviewed", label: "Reviewed" },
                { id: "resolved", label: "Resolved" },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilter(pill.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  filter === pill.id
                    ? "border-foreground bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search feedback, user, material…"
                className="w-full sm:w-64 rounded-full border border-border bg-background pl-9 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export Excel
            </button>

            <button
              type="button"
              onClick={loadFeedback}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* List */}
        {isLoading ? (
          <div className="py-12 flex items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 text-center rounded-xl border border-dashed border-border space-y-1.5">
            <p className="text-sm font-semibold text-foreground">No feedback entries found</p>
            <p className="text-xs text-muted-foreground">
              User thumbs-up and thumbs-down ratings from chat responses will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {filtered.map((entry) => {
              const isExpanded = expandedId === entry.id;
              return (
                <div key={entry.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-elevated text-foreground">
                        {entry.rating === "up" ? (
                          <ThumbsUp className="h-3.5 w-3.5" fill="none" strokeWidth={1.75} />
                        ) : (
                          <ThumbsDown className="h-3.5 w-3.5" fill="none" strokeWidth={1.75} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-foreground">
                            {entry.user_name || "Student"}
                          </span>
                          {entry.user_email && (
                            <span className="text-muted-foreground">({entry.user_email})</span>
                          )}
                          <span className="rounded-full border border-border bg-elevated px-2 py-0.5 text-[10px] font-medium text-foreground">
                            {entry.material_title || "General Chat"}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {new Date(entry.created_at).toLocaleString()}
                          </span>
                        </div>

                        {entry.feedback_text ? (
                          <p className="mt-1.5 text-sm text-foreground leading-relaxed">
                            {entry.feedback_text}
                          </p>
                        ) : (
                          <p className="mt-1 text-xs text-muted-foreground italic">
                            {entry.rating === "up"
                              ? "Marked response as helpful."
                              : "Thumbs down (no comment entered)."}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label="Feedback status"
                        value={entry.status}
                        disabled={busyId === entry.id}
                        onChange={(e) => handleStatusChange(entry.id, e.target.value as FeedbackStatus)}
                        className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground focus:border-foreground focus:outline-none cursor-pointer"
                      >
                        <option value="open">Open</option>
                        <option value="reviewed">Reviewed</option>
                        <option value="resolved">Resolved</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
                      >
                        {isExpanded ? (
                          <>
                            Hide context <ChevronUp className="h-3.5 w-3.5" />
                          </>
                        ) : (
                          <>
                            View response <ChevronDown className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(entry.id)}
                        disabled={busyId === entry.id}
                        aria-label="Delete feedback"
                        title="Delete feedback"
                        className="rounded-full p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="ml-11 grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      {entry.prompt_text && (
                        <div className="rounded-xl border border-border bg-elevated/50 p-3 text-xs">
                          <div className="font-semibold text-foreground mb-1">User Prompt</div>
                          <p className="text-muted-foreground whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
                            {entry.prompt_text}
                          </p>
                        </div>
                      )}
                      <div className="rounded-xl border border-border bg-elevated/50 p-3 text-xs">
                        <div className="font-semibold text-foreground mb-1">AI Response</div>
                        <p className="text-muted-foreground whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
                          {entry.response_text}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
