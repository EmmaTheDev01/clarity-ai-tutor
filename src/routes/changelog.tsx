import { createFileRoute, Link } from "@tanstack/react-router";
import { FestiveLogo } from "@/components/FestiveLogo";
import { BookmarkCheck } from "lucide-react";
import { Card } from "@/components/ui-kit";

export const Route = createFileRoute("/changelog")({
  head: () => ({ meta: [{ title: "System Changelog — purelearn.ai" }] }),
  component: ChangelogPage,
});

function ChangelogPage() {
  const releases = [
    {
      version: "v2.1.0",
      date: "January 2027",
      title: "The Pure Learn Podcasts, YouTube AI Parsing, Adjustable Low Light & Minimalist Overhaul",
      changes: [
        "Launched 'The Pure Learn' interactive study podcasts with co-hosts Cynthia & Joel, warm conversational humor, fast-start audio playback, persistent audio caching, real-time synced subtitles, custom cover art, keyboard controls (Space / ← / →), and downloadable .wav episodes for all users.",
        "Added clear insufficient-credits messaging when podcast audio limits are reached while keeping playback seamless whenever credits are available.",
        "Added instant, non-blocking background document uploads across the app, secure Jupyter Notebook (.ipynb) parsing, server-side YouTube & web link parsing with full video understanding, and instant link recognition previews in chat.",
        "Upgraded the Library document view with sanitized summary rendering, clean numeric outline badges, a header 'Make Podcast' button covering full document context, and direct Chat tab routing back to the active material.",
        "Redesigned Low Light as an independent warm color-temperature filter that works on both Light and Dark modes, complete with a 0–100% temperature intensity slider (live Kelvin readout) and Soft / Balanced / Warm / Deep presets.",
        "Restyled Brain Teasers (/app/teasers), the Material Chat header, and the entire Admin Dashboard—including unified app-color Recharts analytics, material creators, clickable User Details & Uploaded Documents modals, user XP tracking, detailed System Logs, and a centered minimalist App Settings tab.",
        "Deferred Cookie Consent into a post-load lazy chunk so it never slows initial page load and stays permanently dismissed once accepted or rejected; upgraded the Interactive App Tour to a cleaner 9-step walkthrough with white-on-black sidebar spotlight icons and permanent completion/skip persistence.",
      ],
    },
    {
      version: "v2.0.0",
      date: "December 2026",
      title: "AI Feedback Hub, Local Currency Pricing, Excel Exports, Feature Pages & 90% Faster Loads",
      changes: [
        "Added outline Thumbs Up & Thumbs Down feedback controls on every AI chat response with a thumbs-down feedback popup saved to Supabase (`ai_response_feedback`), plus a live Admin AI Feedback review tab (`/admin?tab=feedback`) with status tracking and Excel export.",
        "Created dedicated feature detail pages (`/features/$slug`) for all 7 core capabilities—including Tablet Scratchpad, Socratic Audio, In-Chat '@' Commands, Cognitive Modes, KaTeX STEM, Streaks, and Flashcards—linked directly from the homepage carousel.",
        "Added automatic location-based local currency pricing with live hourly USD exchange rates across `/pricing` and Settings Billing, alongside updated $5/month Pro Learner pricing and free Pro access messaging.",
        "Upgraded all platform exports (Admin tabs, Email Broadcasts, AI Feedback, Study Documents, Flashcard Decks, and Scratchpad) to styled, formula-injection-safe Excel (.xlsx) workbooks.",
        "Added an XSS-proof, pure-React Markdown formatted preview inside material chat input boxes (`###`, `**bold**`, `*italic*`, inline code, and lists) verified with automated security tests.",
        "Added a minimal Cookie Consent popup with granular preferences, a dedicated `/cookies` Cookie Policy page, and expanded Terms, Privacy, and GDPR legal pages with Vigilance Ltd / DPO / Law No. 058/2021 compliance and uppercase important notices.",
        "Reduced initial JavaScript bundle size by ~90% (2.33 MB → 256 kB) via automatic route-level code splitting, vendor chunk splitting, compressed landing assets, and eliminating the 60fps hero re-render loop.",
        "Fixed material uploads, library filtering/sorting, real document outlines, interactive document flashcards, direct Ask Tutor → original material chat routing, strict per-user notifications, materials-only global search, and monochrome minimalist styling across Settings, Billing, Admin Email, Notes, and Flashcards.",
      ],
    },
    {
      version: "v1.9.0",
      date: "December 2026",
      title: "Dynamic Technical Quizzes, Docker/CI-CD Scaling, Security Hardening & Minimalist Pages",
      changes: [
        "Rebuilt Material Quiz & Document Quiz to generate dynamic, non-essay technical questions (Code Trace, Calculation, Debug / Edge Case, Mechanism, Applied Scenario) across the entire material (up to 80,000 chars + rotating 8-window coverage) with code/KaTeX blocks, wrong-answer misconception diagnostics, step-by-step walkthroughs, verbatim source quotes, and anti-repetition history.",
        "Added production multi-stage Docker containers (unprivileged Nginx), a 3-replica load-balanced Docker Compose stack with Redis, Kubernetes HPA/PDB autoscaling manifests, and PostgreSQL composite scale indexes for 100k-user readiness.",
        "Configured GitHub Actions CI/CD pipelines (typecheck, Vitest coverage, production build, multi-arch GHCR container publishing, Trivy CVE scanning, and k6 load testing).",
        "Added client-side resilience primitives (Circuit Breaker, Token-Bucket Rate Limiter, In-Flight Request Deduplicator, and jittered exponential backoff) integrated into the AI client.",
        "Hardened platform security with a strict DOM-based allowlist HTML sanitizer for the Rich Editor, KaTeX trust/macro-bomb limits, HTML & CR/LF header escaping on API endpoints, Content-Security-Policy headers, and a 41-test Vitest unit & security suite.",
        "Minimalized the Features page into 4 focused sections and streamlined the Request Demo page with date/time availability scheduling, Student-first Role Select UI, direct email dispatch, and Google Calendar / Google Meet integration.",
        "Upgraded Teacher & Trainer registration to use Radix Select dropdowns for Role/Track and Subjects of Expertise with removable chips.",
      ],
    },
    {
      version: "v1.8.0",
      date: "November 2026",
      title: "Contact Portal Modernization, Direct Dispatch & Administrative Analytics",
      changes: [
        "Introduced Voice Prompting & Speech-to-Text Recognition (Web Speech API) for hands-free dictation and voice-driven Socratic tutor interactions across main chat and document study views.",
        "Redesigned the Contact Us portal with a minimalist split-screen layout, refined typography, and fully responsive dark/light theme support.",
        "Fixed logo inversion filter to cleanly render both the PureLearn wordmark and inner .ai badge lettering without artifacting.",
        "Implemented automated inquiry dispatch via Resend routing all incoming inquiries directly to emmanhabumugisha@gmail.com with database audit logs.",
        "Replaced institutional email with direct Phone Support (+250 788 000 000) featuring click-to-call and one-click clipboard copying.",
        "Expanded Admin Analytics with API latency line charts, system-wide token counting, and infrastructure metrics.",
        "Replaced generic mobile download icon with the authentic Google Play brand icon on the landing page.",
        "Refined navigation sidebar with invisible custom scrollbars for a clean native app feel.",
        "Authored comprehensive FLAN-T5 Socratic model guide covering KaTeX mathematical formatting and deployment.",
      ],
    },
    {
      version: "v1.7.0",
      date: "September 2026",
      title: "Resend Email Broadcasts & Transactional Mail System",
      changes: [
        "Integrated Resend API with serverless Edge Functions (send-email & send-transactional-email).",
        "Built comprehensive Admin Email Broadcast Studio with real-time Markdown live preview, segment filters, and dispatch logs.",
        "Automated transactional welcome emails upon new student registrations.",
        "Created email broadcast audit logging tables with administrator Row Level Security policies.",
      ],
    },
    {
      version: "v1.6.0",
      date: "September 2026",
      title: "Socratic Audio Dialogue Assistant & In-Chat Commands",
      changes: [
        "Introduced browser-native speech synthesis with dual-role collaborative dialogue (Lead Explainer & Analytical Deep-Diver).",
        "Added voice ranking heuristics to automatically prioritize natural OS neural voices.",
        "Designed seekable timeline scrubber, live speaker waveform visuals, and non-blocking docked mini-player.",
        "Implemented in-chat @ commands system (@quiz, @flashcards, @audio, @all) with floating autocomplete palette.",
        "Added interactive modern features showcase to the landing page.",
      ],
    },
    {
      version: "v1.5.0",
      date: "September 2026",
      title: "Native iPad/Tablet Scratchpad & Search Engine Optimization",
      changes: [
        "Developed freehand touch & stylus Scratchpad canvas with Apple Pencil pressure sensitivity and palm rejection.",
        "Integrated Socratic AI Drawer for step-by-step mathematical hint generation without revealing answers.",
        "Added Interactive Guided App Tour for seamless new student onboarding.",
        "Configured comprehensive Google Search Console SEO meta tags, OpenGraph, sitemap.xml, and robots.txt.",
      ],
    },
    {
      version: "v1.4.0",
      date: "September 2026",
      title: "Streaks, Gamification Badges & Strict Material Isolation",
      changes: [
        "Implemented persistent timezone-aware daily study streaks and XP multiplier mechanisms.",
        "Applied Hick's Law cognitive simplification with celebration animations and custom SVG achievement badges.",
        "Enforced strict student-level isolation across flashcards and study materials.",
        "Fixed subscription upsert collisions and analytics tooltip calculation edge cases.",
      ],
    },
    {
      version: "v1.3.0",
      date: "July 2026",
      title: "UI/UX Enhancements & Google OAuth Integration",
      changes: [
        "Implemented automatic Google Profile Avatar capture and synchronization for users signing in via Google.",
        "Redesigned the Contact Us page into a high-contrast 2-tone split layout with a stark white minimalist contact form.",
        "Refactored authentication pages to prominently feature the 'Continue with Google' button above email login forms.",
        "Replaced simple text headers in static pages with a sleek implementation of the main application logo.",
        "Standardized logo proportions globally across the homepage, headers, footers, and authentication screens.",
      ],
    },
    {
      version: "v1.2.0",
      date: "July 2026",
      title: "Interactive Classrooms & LaTeX block rendering",
      changes: [
        "Enabled double dollar sign $$ block LaTeX formatting in notes & chat libraries.",
        "Implemented strict Admin verification workflows for Educator profiles.",
        "Added ADHD, Dyslexia, and Sensory Low-Stimulus cognitive adjustment modes.",
        "Created daily study streak XP multiplier scores (+2x XP) and badges.",
        "Implemented context attachments inside escalated study notes.",
      ],
    },
    {
      version: "v1.1.0",
      date: "June 2026",
      title: "Isolated Database & Digital Notes",
      changes: [
        "Created isolated digital note-taking panels with automatic Markdown-to-HTML rendering.",
        "Added student-to-student note sharing invites and secure read-only permission states.",
        "Patched security vulnerabilities including Notes XSS sanitize filters.",
        "Bound Socratic quiz loops directly to target study materials instead of profile histories.",
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Header */}
      <header className="bg-background/85 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Link to="/" className="text-xl font-bold tracking-wider text-foreground flex items-center gap-2 font-serif">
            <FestiveLogo alt="purelearn.ai Logo" className="h-11 w-auto sm:h-12" />
          </Link>
          <Link to="/auth/sign-in" className="text-xs font-semibold px-4 py-2 rounded-full border border-border hover:bg-muted transition">
            Sign In
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-16">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h1 className="text-4xl font-black tracking-tight sm:text-5xl bg-gradient-to-r from-foreground via-foreground/90 to-primary bg-clip-text text-transparent">
            System Changelog
          </h1>
          <p className="mt-4 text-base text-muted-foreground leading-relaxed">
            Stay up to date with updates and security patches deployed to purelearn.ai.
          </p>
        </div>

        {/* Release Timeline */}
        <div className="space-y-12">
          {releases.map((release) => (
            <div key={release.version} className="relative pl-8 border-l border-border/80">
              {/* Timeline dot */}
              <div className="absolute -left-[9px] top-1.5 h-4.5 w-4.5 rounded-full border border-primary/30 bg-background flex items-center justify-center">
                <div className="h-2 w-2 rounded-full bg-primary" />
              </div>

              <div className="flex flex-wrap items-baseline gap-3 mb-3">
                <span className="text-xs font-bold font-mono px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                  {release.version}
                </span>
                <span className="text-[10px] text-muted-foreground font-semibold uppercase">{release.date}</span>
              </div>

              <h3 className="text-lg font-bold text-foreground mb-4">{release.title}</h3>

              <Card className="p-6 bg-elevated/10 border border-border/50 rounded-2xl">
                <ul className="space-y-3.5 text-xs text-muted-foreground">
                  {release.changes.map((change, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <BookmarkCheck className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{change}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/80 bg-background/50">
        <div className="mx-auto max-w-3xl px-6 py-8 text-center text-xs text-muted-foreground">
          <p>© {new Date().getFullYear()} purelearn.ai. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
