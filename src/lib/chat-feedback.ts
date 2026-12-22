import { supabase } from "@/lib/supabase";

export type FeedbackRating = "up" | "down";
export type FeedbackStatus = "open" | "reviewed" | "resolved";

export interface ChatFeedbackRecord {
  id: string;
  user_id: string | null;
  user_email: string | null;
  user_name: string | null;
  material_id: string | null;
  material_title: string | null;
  message_index: number | null;
  prompt_text: string | null;
  response_text: string;
  rating: FeedbackRating;
  feedback_text: string | null;
  status: FeedbackStatus;
  created_at: string;
}

export async function submitChatFeedback(input: {
  rating: FeedbackRating;
  responseText: string;
  promptText?: string;
  materialId?: string | null;
  materialTitle?: string | null;
  messageIndex?: number;
  feedbackText?: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { data: userData } = await supabase.auth.getUser();
    const user = userData?.user;

    let userName: string | null =
      (user?.user_metadata?.full_name as string | undefined) ||
      (user?.user_metadata?.name as string | undefined) ||
      null;

    if (!userName && user?.id) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("name")
        .eq("id", user.id)
        .maybeSingle();
      userName = prof?.name || null;
    }

    const { error } = await supabase.from("ai_response_feedback").insert({
      user_id: user?.id || null,
      user_email: user?.email || null,
      user_name: userName || user?.email?.split("@")[0] || "Student",
      material_id: input.materialId || null,
      material_title: input.materialTitle || null,
      message_index: typeof input.messageIndex === "number" ? input.messageIndex : null,
      prompt_text: input.promptText ? input.promptText.slice(0, 2000) : null,
      response_text: input.responseText.slice(0, 8000),
      rating: input.rating,
      feedback_text: input.feedbackText?.trim() ? input.feedbackText.trim().slice(0, 2000) : null,
      status: input.rating === "up" ? "reviewed" : "open",
    });

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || "Could not submit feedback." };
  }
}

export async function fetchAllChatFeedback(): Promise<ChatFeedbackRecord[]> {
  const { data, error } = await supabase
    .from("ai_response_feedback")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);

  if (error || !data) return [];
  return data as ChatFeedbackRecord[];
}

export async function updateChatFeedbackStatus(
  id: string,
  status: FeedbackStatus,
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from("ai_response_feedback")
    .update({ status })
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function deleteChatFeedback(id: string): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.from("ai_response_feedback").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
