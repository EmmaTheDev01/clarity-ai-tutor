-- AI Chat Response Feedback (Thumbs Up / Thumbs Down + Detailed Feedback)
CREATE TABLE IF NOT EXISTS public.ai_response_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  user_email TEXT,
  user_name TEXT,
  material_id TEXT,
  material_title TEXT,
  message_index INTEGER,
  prompt_text TEXT,
  response_text TEXT NOT NULL,
  rating TEXT NOT NULL CHECK (rating IN ('up', 'down')),
  feedback_text TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_response_feedback_created_at
  ON public.ai_response_feedback (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_response_feedback_rating
  ON public.ai_response_feedback (rating);

CREATE INDEX IF NOT EXISTS idx_ai_response_feedback_user_id
  ON public.ai_response_feedback (user_id);

ALTER TABLE public.ai_response_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can insert own chat feedback" ON public.ai_response_feedback;
CREATE POLICY "Users can insert own chat feedback"
  ON public.ai_response_feedback
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

DROP POLICY IF EXISTS "Users can read own chat feedback" ON public.ai_response_feedback;
CREATE POLICY "Users can read own chat feedback"
  ON public.ai_response_feedback
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can update chat feedback" ON public.ai_response_feedback;
CREATE POLICY "Admins can update chat feedback"
  ON public.ai_response_feedback
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can delete chat feedback" ON public.ai_response_feedback;
CREATE POLICY "Admins can delete chat feedback"
  ON public.ai_response_feedback
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );
