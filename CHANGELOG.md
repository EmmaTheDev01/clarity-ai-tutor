# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Connected
- **Social Media & Community Links**: Connected footer links to external profiles on Twitter / X ([@CybeReazon](https://x.com/CybeReazon)), GitHub ([@EmmaTheDev01](https://github.com/EmmaTheDev01)), and Discord ([EmmaTheDev](https://discord.com/users/939201208235741184)).
- **Community Discord Integration**: Direct link to the official Discord server from the Community page.

## [2.0.0] - 2026-12-22

### Added
- **AI Chat Response Feedback & Admin Review Hub (`ChatFeedbackControls.tsx`, `AdminChatFeedback.tsx`, `ai_response_feedback`)**:
  - Added outline Thumbs Up and Thumbs Down controls on every AI chat response across `/app` and `/app/documents/$id`, with a thumbs-down feedback input popup and quick-reason chips persisted to `public.ai_response_feedback`.
  - Added a dedicated **AI Feedback** tab (`/admin?tab=feedback`) in the Admin Portal with live Realtime updates, KPI summary strip, status filters (`Open`, `Reviewed`, `Resolved`), expandable prompt/response context, and Excel export.
- **Dedicated Feature Detail Pages (`/features/$slug`, `feature-details.ts`)**:
  - Created individual detail pages for all 7 platform capabilities (Tablet Scratchpad, Socratic Spoken Audio, In-Chat `@` Commands, Cognitive Diversity Modes, KaTeX STEM Formatting, Daily Streaks, and Spaced Repetition Decks) with live illustrations, specs, workflows, and Prev/Next navigation, linked directly from the homepage carousel and `/features`.
- **Location-Based Live Local Currency Pricing (`use-local-currency.ts`)**:
  - Automatically detects user region and converts Pro Learner ($5/mo) and Educator seat pricing into local currency using live hourly USD exchange rates across `/pricing` and `/app/settings?tab=billing`, with overflow-safe multi-digit formatting.
- **Excel (`.xlsx`) Exports Across All Workspaces (`excel-export.ts`)**:
  - Upgraded all exports (Admin tables, Email Broadcasts, AI Feedback, Documents, Flashcards, and Scratchpad) to styled, formula-injection-safe `.xlsx` Excel workbooks.
- **Safe Markdown Preview in Chat Inputs (`SafeChatInputPreview.tsx`)**:
  - Added an XSS-proof pure-React live Markdown preview (`###`, `**bold**`, `*italic*`, `` `code` ``, lists, quotes) inside material chat input boxes, backed by unit & XSS injection tests.
- **Cookie Consent Popup & Legal Compliance Expansion (`CookieConsent.tsx`, `/cookies`, `/terms`, `/privacy`, `/gdpr`)**:
  - Added a minimal, theme-aware Cookie Consent popup with granular preferences and a dedicated `/cookies` Cookie Policy page.
  - Expanded Terms of Service, Privacy Policy, and GDPR Compliance pages with **Vigilance Ltd** Data Controller & **DPO (Law No. 058/2021)** provisions, AI/voice/currency notices, and uncontained uppercase important legal disclaimers.

### Changed & Improved
- **90% Faster Initial Page Load & Route-Level Code Splitting**:
  - Enabled TanStack Router `autoCodeSplitting`, split vendor bundles (`recharts`, `katex`, `@supabase`, `@tanstack`, `@radix-ui`), compressed landing imagery (~90% smaller), and replaced the 60fps hero demo animation loop with a lightweight chapter timer (main entry bundle reduced from `2.33 MB` to `256 kB`).
- **Materials Library, Uploads & Document Workspace**:
  - Made storage uploads non-fatal with background flashcard generation, fixed library search/category filtering & sorting, added real document outlines and interactive flashcards in `/app/documents/$id`, and wired **Ask Tutor** in Notes to jump directly into the source material's chat while stripping legacy placeholder boilerplate.
- **Minimalist UI Polish & Security Fixes**:
  - Restyled Settings, Billing & Plan, Admin Email Broadcasts, Notes, Flashcards, Notifications, and Cognitive Profiles to unified monochrome app styles with borderless headers/footers and responsive mobile favicon headers.
  - Fixed sidebar admin role isolation, strict per-user notification filtering with persistent "Mark read", materials-only global header search (`Cmd+K`), and free Pro access messaging on subscription prompts.
  - Updated FAQ for the iOS/Android mobile app and $5/mo Pro Learner pricing, and expanded Vitest test suite to **47 passing tests**.

## [1.9.0] - 2026-12-17

### Added
- **Dynamic Technical & Teachful Material Quizzes (`MaterialQuizModal.tsx`, `app.documents.$id.tsx`)**:
  - Replaced static cached quiz replay with fresh, dynamic generation drawn from the **entire material** (up to 80,000 chars un-truncated, plus 8-window rotating coverage for ultra-long documents and section-heading distribution).
  - Upgraded questions to technical problem-solving types (`Code Trace`, `Calculation`, `Debug / Edge Case`, `Mechanism`, `Applied Scenario`) with fenced code / KaTeX `codeOrFormula` blocks, crisp non-essay options, targeted wrong-option diagnostics, step-by-step walkthroughs, verbatim `sourceExcerpt` quotes, and per-material anti-repetition history.
- **Docker, Kubernetes Autoscaling & GitHub Actions CI/CD**:
  - Added multi-stage non-root `Dockerfile`, `.dockerignore`, high-concurrency `docker/nginx.conf`, load-balanced 3-replica `docker-compose.yml` + Redis, Kubernetes `Deployment` / `HorizontalPodAutoscaler` / `PodDisruptionBudget` (`deploy/k8s/`), and PostgreSQL composite scale indexes (`supabase/migrations/20261216000000_scale_indexes.sql`).
  - Added `.github/workflows/ci.yml`, `cd.yml` (multi-arch GHCR + Trivy scan), `load-test.yml`, and `tests/load/k6-100k.js`.
- **High-Concurrency Resilience & Security Hardening**:
  - Added `src/lib/resilience.ts` (`CircuitBreaker`, `TokenBucketRateLimiter`, `RequestDeduplicator`, `retryWithBackoff`) integrated into `src/lib/gemini.ts`.
  - Added `src/lib/security.ts` (DOM-based allowlist `sanitizeHtmlStrict`, `sanitizeUrl`, `escapeHtml`, `sanitizeHeaderValue`, `validateContactPayload`), hardened `rich-editor.tsx` paste/render paths, added KaTeX `trust: false` + `maxExpand` limits in `markdown.tsx`, escaped HTML/headers in `api/contact.ts` & `api/demo.ts`, and added `Content-Security-Policy` headers in `docker/nginx.conf` and `vercel.json`.
- **Vitest Unit & Security Testing Suite**:
  - Configured `vitest.config.ts` with 41 passing unit & security tests across 6 test suites (`resilience`, `security`, `cache`, `voice-commands`, `quiz-validation`, `markdown-utils`).
- **Demo Scheduling with Google Calendar / Meet & Email Dispatch (`api/demo.ts`, `request-demo.tsx`)**:
  - Added availability date & time slot picker, Student-first Role `<Select>` (hiding Learners size for students), Resend email dispatch to `emmanhabumugisha@gmail.com` with 1-click Google Calendar link, and automatic Google Calendar + Google Meet event creation when `GOOGLE_REFRESH_TOKEN` is configured.

### Changed
- **Minimalist Features & Demo Pages (`features.tsx`, `request-demo.tsx`)**:
  - Streamlined `/features` into 4 clean sections and minimalized `/request-demo`.
- **Teacher & Trainer Registration (`register.teacher.tsx`)**:
  - Replaced stacked option buttons with Radix `<Select>` dropdowns for Role/Track and Subjects of Expertise (with removable chips).

## [1.8.0] - 2026-11-18

### Added
- **Voice Prompting & Speech-to-Text Recognition (`use-speech-recognition.ts`)**:
  - Integrated browser-native Speech Recognition (Web Speech API) enabling students to dictate prompts and conduct hands-free Socratic learning dialogues.
  - Interactive microphone toggle with active listening indicators across main chat (`/app`) and document study views (`/app/documents/$id`).
  - Real-time continuous speech transcription with speech command detection.
- **Contact Portal Modernization (`/contact`)**:
  - Re-architected into a minimal, theme-compatible split-screen layout.
  - Added inquiry category pills (`General`, `Verification`, `Partnerships`, `Technical`).
  - Integrated automated Resend email dispatch forwarding all inquiries directly to `emmanhabumugisha@gmail.com`.
  - Added direct **Phone Support** (`+250 788 000 000`) with click-to-call (`tel:`) and one-click clipboard copying.
  - Added Supabase audit trail logging in `user_logs` for incoming inquiries.
- **Admin System & AI Analytics Expansion (`admin.index.tsx`)**:
  - Added API latency line charts and latency breakdown metrics.
  - Added system-wide token counting, inference latency trends, and daily query tracking.
- **Official Google Play Brand Icon (`index.tsx`, `icons.tsx`)**:
  - Replaced generic icon with the authentic official Google Play triangular brand icon in the mobile app banner.
- **FLAN-T5 Socratic Model Architectural Guide**:
  - Comprehensive documentation on cognitive scaffolding, formula formatting with KaTeX/LaTeX, and deployment guidelines (`PURELEARN_FLAN_T5_MODEL_GUIDE.md`).

### Fixed & Refined
- **Logo Inversion Filter**: Removed `brightness-0` artifact collision on `/contact`, restoring clean, crisp inversion across both the `purelearn` wordmark and inner `.ai` badge lettering.
- **Sidebar Scrollbar**: Added custom invisible scrollbars to the navigation sidebar for a clean native app look.
- **Training Mock Data Removal**: Cleaned out stale static training mock data in favor of live dynamic inferences.

## [1.7.0] - 2026-09-24

### Added
- **Resend Email Broadcast System**: Integrated Resend API with serverless Edge Functions (`send-email` and `send-transactional-email`) for scalable email dispatch.
- **Admin Email Broadcast Studio (`AdminEmailBroadcasts.tsx`)**: Full administrative suite featuring:
  - Real-time Markdown live editor & HTML preview.
  - Recipient segmentation filters (All Users, Verified Students, Approved Educators, Administrators).
  - Batching and queue management with real-time delivery status feedback.
  - Broadcast history log with recipient count, delivery metrics, and timestamp tracking.
- **Transactional Welcome Emails**: Automated trigger dispatching personalized onboarding emails with student getting-started guides upon registration.
- **Database Migrations for Email Logging**: Created `email_broadcasts` log table with RLS security policies and administrative controls (`20260924170000_email_broadcasts.sql`).

### Fixed
- **System Settings RLS**: Fixed permissions and row-level security on `system_settings` to ensure administrator write access for broadcast configuration (`20260924173500_fix_system_settings_rls.sql`).

## [1.6.0] - 2026-09-23

### Added
- **Socratic Audio Dialogue Assistant (`SocraticAudioModal.tsx`)**:
  - Spoken collaborative breakdown of study materials and chat history using browser-native Speech Synthesis.
  - Dual-role collaborative pedagogy: Lead Explainer (`mentor`) and Analytical Deep-Diver (`analyst`).
  - Voice ranking heuristics with automatic selection of natural and high-clarity OS voices.
  - Dual UI display: Full-screen interactive dialogue modal with live speaker waveform and seekable timeline scrubber.
  - Non-blocking docked mini-player (`SocraticAudioMiniPopup`) positioned above chat input for seamless multitasking.
- **In-Chat Quick Command System (`@`)**:
  - Interactive command shortcuts: `@quiz`, `@flashcards`, `@audio`, and `@all`.
  - Floating autocomplete palette with keyboard navigation (`Tab` and arrow keys) and instant trigger execution in `src/routes/app.index.tsx`.
- **Landing Page Modern Features Showcase**: Dynamic interactive showcase of Audio Notes, Scratchpad, and Command shortcuts on `src/routes/index.tsx`.

## [1.5.0] - 2026-09-22

### Added
- **Tablet & iPad Native Scratchpad (`/app/notepad`)**:
  - Touch- and stylus-optimized freehand digital notepad with Apple Pencil pressure sensitivity and palm rejection.
  - Drawing toolbar (`ScratchpadToolbar.tsx`) with pen, highlighter, eraser, color swatches, grid/blank backgrounds, undo/redo, and canvas image export.
  - **Socratic AI Drawer (`SocraticDrawer.tsx`)**: AI engine that analyzes handwritten math equations and diagrams, providing step-by-step Socratic hints without spoiling answers.
- **Interactive Guided App Tour (`InteractiveAppTour.tsx`)**: Step-by-step interactive onboarding modal introducing students to core platform tools.
- **SEO & Google Search Console Optimization**:
  - Comprehensive metadata, OpenGraph tags, Twitter card tags, and canonical URLs.
  - Generated `sitemap.xml`, `robots.txt`, and web manifest (`site.webmanifest`).

### Changed
- **Homepage Theme Normalization**: Standardized public marketing pages to a consistent clean dark/neutral aesthetic while retaining theme customizability within the authenticated portal.

## [1.4.0] - 2026-09-10

### Added
- **Persistent Daily Study Streaks (`lib/streak.ts`)**:
  - Timezone-aware streak continuity tracking with database synchronization against the secure cloud database.
  - Milestone streak multiplier badges and reward notifications.
- **Hick's Law Cognitive Gamification**:
  - Streamlined study choices to reduce cognitive fatigue for neurodiverse students.
  - Celebratory reward loops with dynamic confetti animations and sound feedback (`lib/celebration.ts`).
  - Full suite of bespoke vector achievement badges (`svg-badges.tsx`).
- **Strict Study Material Isolation**:
  - Flashcard sets and notes isolated strictly to the authenticated student for complete data privacy.
  - Material-bound quiz loops that track mastery percentages per document.

### Fixed
- **Analytics NaN Tooltip**: Resolved division-by-zero calculation causing `NaN` in Subject Focus chart tooltips (`src/routes/app.analytics.tsx`).
- **Subscription Upsert Conflict**: Replaced raw inserts with idempotent upsert queries on the `subscriptions` table to eliminate duplicate key violation errors.
- **Admin Dashboard Layout**: Resolved JSX mapping brace mismatch syntax error in admin metrics.

## [1.3.0] - 2026-07-25

### Added
- **Low Light Mode Theme**: Amber/sepia-tinted dark background designed to alleviate eye strain and reduce harsh blue light contrast.
- **Theme Persistence**: Theme preferences saved directly to the cloud profile (`profiles.theme_preference`), syncing automatically across user devices.
- **Dark Mode Color Tokens**: Extended CSS variable design system with `--elevated`, `--card`, `--popover`, and full dark/low-light palettes.
- **KaTeX Mathematical Formula Rendering**: Full block (`$$`) and inline (`$`) LaTeX formatting with math syntax highlighting.

### Fixed
- **Dropdown Backgrounds**: Unified header dropdown panels (Notifications, Cognitive Mode, User Menu) with `bg-popover`.
- **ADHD Chat Contrast**: Fixed hardcoded contrast styles in ADHD bubble mode with `text-primary-foreground`.
- **Card Styling**: Switched `Card` components to semantic `bg-card` for theme consistency.

## [1.2.0] - 2026-07-16

### Added
- **Google OAuth Authentication**: One-tap sign-in with Google, automatic profile avatar retrieval, and account synchronization.
- **Cognitive Accessibility Profiles**: ADHD bionic reading, Dyslexia-friendly typography, and Sensory Low-Stimulus calm reading modes.
- **Educator Verification System**: Administrative verification workflow and credential verification for educator accounts.

## [1.1.0] - 2026-06-28

### Added
- **Digital Note-Taking Engine**: Isolated note-taking panels with automatic Markdown-to-HTML formatting, live autosave, and export.
- **Peer Note Sharing**: Secure invite links with read-only permission enforcement.
- **XSS Sanitization**: Hardened markdown sanitization filters protecting against injection attacks in custom notes.

## [1.0.0] - 2026-06-10

### Added
- **Initial Platform Launch**:
  - Socratic AI conversational tutor powered by Google Gemini.
  - Document upload and synthesis for PDF, Markdown, and text study materials.
  - Flashcard generation and spaced repetition study engine.
  - TanStack Start SSR routing with secure cloud authentication and Row Level Security.
