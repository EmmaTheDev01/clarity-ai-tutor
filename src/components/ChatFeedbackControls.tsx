import { useState } from "react";
import { ThumbsUp, ThumbsDown, X, Loader2, Check } from "lucide-react";
import { submitChatFeedback, type FeedbackRating } from "@/lib/chat-feedback";
import { toast } from "sonner";

interface ChatFeedbackControlsProps {
  responseText: string;
  promptText?: string;
  materialId?: string | null;
  materialTitle?: string | null;
  messageIndex?: number;
}

const QUICK_REASONS = [
  "Inaccurate info",
  "Too vague",
  "Formatting / math issue",
  "Didn't follow material",
] as const;

export function ChatFeedbackControls({
  responseText,
  promptText,
  materialId,
  materialTitle,
  messageIndex,
}: ChatFeedbackControlsProps) {
  const [selectedRating, setSelectedRating] = useState<FeedbackRating | null>(null);
  const [showDownPopup, setShowDownPopup] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleThumbsUp = async () => {
    if (isSubmitting) return;
    setSelectedRating("up");
    setShowDownPopup(false);
    setIsSubmitting(true);
    const res = await submitChatFeedback({
      rating: "up",
      responseText,
      promptText,
      materialId,
      materialTitle,
      messageIndex,
    });
    setIsSubmitting(false);
    if (res.ok) {
      setSubmitted(true);
      toast.success("Thanks for your feedback!");
    } else {
      toast.error(res.error || "Could not save feedback.");
    }
  };

  const handleThumbsDownClick = () => {
    setSelectedRating("down");
    setShowDownPopup(true);
  };

  const handleDownSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    const res = await submitChatFeedback({
      rating: "down",
      responseText,
      promptText,
      materialId,
      materialTitle,
      messageIndex,
      feedbackText,
    });
    setIsSubmitting(false);
    if (res.ok) {
      setSubmitted(true);
      setShowDownPopup(false);
      setFeedbackText("");
      toast.success("Feedback submitted. Thank you for helping improve PureLearn!");
    } else {
      toast.error(res.error || "Could not save feedback.");
    }
  };

  return (
    <div className="relative inline-flex flex-col items-start">
      <div className="inline-flex items-center gap-1">
        <button
          type="button"
          onClick={handleThumbsUp}
          disabled={isSubmitting}
          aria-label="Helpful response"
          title="Helpful response"
          className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
            selectedRating === "up"
              ? "border-foreground bg-elevated text-foreground"
              : "border-transparent text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground"
          }`}
        >
          <ThumbsUp className="h-3.5 w-3.5" fill="none" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          onClick={handleThumbsDownClick}
          disabled={isSubmitting}
          aria-label="Report issue with response"
          title="Report issue with response"
          className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
            selectedRating === "down"
              ? "border-foreground bg-elevated text-foreground"
              : "border-transparent text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground"
          }`}
        >
          <ThumbsDown className="h-3.5 w-3.5" fill="none" strokeWidth={1.75} />
        </button>

        {submitted && !showDownPopup && (
          <span className="ml-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <Check className="h-3 w-3" />
            Saved
          </span>
        )}
      </div>

      {/* Feedback Input Popup when Thumbs Down is clicked */}
      {showDownPopup && (
        <form
          onSubmit={handleDownSubmit}
          className="mt-2 w-72 sm:w-80 rounded-2xl border border-border bg-card p-3.5 shadow-lg space-y-2.5 z-20 animate-in fade-in slide-in-from-top-1 duration-150"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">
              What went wrong with this response?
            </span>
            <button
              type="button"
              onClick={() => setShowDownPopup(false)}
              aria-label="Close feedback input"
              className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_REASONS.map((reason) => (
              <button
                key={reason}
                type="button"
                onClick={() =>
                  setFeedbackText((prev) =>
                    prev.includes(reason)
                      ? prev
                      : prev.trim()
                        ? `${prev.trim()} · ${reason}`
                        : reason,
                  )
                }
                className="rounded-full border border-border bg-elevated px-2.5 py-0.5 text-[11px] text-muted-foreground hover:border-foreground/40 hover:text-foreground transition cursor-pointer"
              >
                {reason}
              </button>
            ))}
          </div>

          <textarea
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
            placeholder="Share details so we can improve future responses…"
            rows={2}
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/70 focus:border-foreground focus:outline-none resize-none"
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowDownPopup(false)}
              className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90 transition disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting && <Loader2 className="h-3 w-3 animate-spin" />}
              Submit feedback
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
