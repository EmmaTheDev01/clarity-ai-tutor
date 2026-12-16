-- =============================================================================
-- PureLearn AI — High-Concurrency Database Indexes (100,000+ Concurrent Users)
-- Eliminates sequential table scans on hot read/write paths in PostgreSQL
-- =============================================================================

-- 1. Materials library & recent workspace lookups per user
CREATE INDEX IF NOT EXISTS idx_materials_uploaded_by_updated
  ON public.materials (uploaded_by, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_materials_quiz_id
  ON public.materials (quiz_id)
  WHERE quiz_id IS NOT NULL;

-- 2. Quizzes linked to materials (latest quiz lookup)
CREATE INDEX IF NOT EXISTS idx_quizzes_material_created
  ON public.quizzes (material_id, created_at DESC)
  WHERE material_id IS NOT NULL;

-- 3. Quiz attempts per student (mastery counts, analytics, streak validation)
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_student_created
  ON public.quiz_attempts (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_student_score
  ON public.quiz_attempts (student_id, score)
  WHERE score >= 80;

-- 4. Chat sessions & messages (hot path for every tutor prompt)
CREATE INDEX IF NOT EXISTS idx_chat_sessions_student_material
  ON public.chat_sessions (student_id, active_material_id);

CREATE INDEX IF NOT EXISTS idx_messages_session_created
  ON public.messages (session_id, created_at ASC);

-- 5. User activity & audit logs (analytics & admin telemetry)
CREATE INDEX IF NOT EXISTS idx_user_logs_user_created
  ON public.user_logs (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_logs_action_created
  ON public.user_logs (action_type, created_at DESC);

-- 6. Student profiles lookup for XP / streak / token updates
CREATE INDEX IF NOT EXISTS idx_student_profiles_student_id
  ON public.student_profiles (student_id);
