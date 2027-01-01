import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { ScrollReveal } from "@/components/ScrollReveal";
import { CoverflowCarousel } from "@/components/CoverflowCarousel";
import { PURELEARN_COVERFLOW_FEATURES } from "@/data/coverflow-features";
import { supabase } from "@/lib/supabase";
import { useUserCount } from "@/hooks/useUserCount";
import { HowItWorks } from "@/components/HowItWorks";
import { HeroVideoMockup } from "@/components/HeroVideoMockup";
import { FestiveLogo } from "@/components/FestiveLogo";
import founderImg from "@/assets/founder.jpg";
import workspaceLeftImg from "@/assets/workspace-left.jpg";
import communitySessionImg from "@/assets/community-session.jpg";
import {
  Plus,
  Minus,
  ArrowRight,
  Briefcase,
  GraduationCap,
  FolderHeart,
  CheckCircle2,
  Headphones,
  PenTool,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AI Tutor for Personalised, Socratic Learning | Purelearn.ai" },
      {
        name: "description",
        content:
          "Study smarter with an AI tutor that turns your documents into guided Socratic chats, clear notes, flashcards, and practice questions—built for every learning style.",
      },
      { property: "og:title", content: "AI Tutor for Personalised, Socratic Learning | Purelearn.ai" },
      {
        property: "og:description",
        content: "Turn your study materials into guided chats, notes, flashcards, and practice questions with Purelearn.ai.",
      },
      { property: "og:url", content: "https://purelearn.vigilance.rw/" },
    ],
    links: [{ rel: "canonical", href: "https://purelearn.vigilance.rw/" }],
  }),
  component: Landing,
});

const APP = "Purelearn.ai";

function Landing() {
  const navigate = useNavigate();
  const { label: userCountLabel } = useUserCount();

  useEffect(() => {
    const checkSession = async () => {
      const { data } = await supabase.auth.getSession();
      if (data?.session) {
        navigate({ to: "/app" as any });
      }
    };
    checkSession();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Nav />
      <main>
        <Hero userCountLabel={userCountLabel} />
        <Features />
        <HowItWorks />
        <UseCases />
        <AppDownloadCTA />
        <Testimonials />
        <FAQ />
        <FinalCTA userCountLabel={userCountLabel} />
      </main>
      <Footer />
    </div>
  );
}

function Nav() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [scrollPercent, setScrollPercent] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (totalHeight > 0) {
        setScrollPercent((window.scrollY / totalHeight) * 100);
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 border-b-0 transition-all duration-300 ${
        isScrolled
          ? "bg-background/85 backdrop-blur-md"
          : "bg-background"
      }`}
    >
      {/* Noticeable top scroll progress indicator */}
      <div
        className="absolute top-0 left-0 h-[2px] bg-foreground/80 transition-all duration-75 ease-out z-50 pointer-events-none"
        style={{ width: `${scrollPercent}%` }}
      />
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6">
        <Link to="/" className="flex items-center" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
          <FestiveLogo alt="Purelearn.ai Logo" className="h-11 w-auto sm:h-12" />
        </Link>
        <div className="flex items-center gap-2">
          <Link
            to="/auth/sign-in"
            className="hidden rounded-full px-4 py-2 text-sm font-medium text-foreground hover:bg-muted sm:inline-flex"
          >
            Sign in
          </Link>
          <Link
            to="/auth/sign-up"
            className="inline-flex items-center rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            Get the app
          </Link>
        </div>
      </div>
    </header>
  );
}

function Hero({ userCountLabel }: { userCountLabel: string }) {
  const [heroScroll, setHeroScroll] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const progress = Math.min(1, Math.max(0, window.scrollY / 400));
      setHeroScroll(progress);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto flex max-w-5xl flex-col items-center px-6 pt-24 text-center pb-8 sm:pt-32 md:pt-40">
        <span className="inline-flex items-center gap-3 rounded-full border border-border bg-elevated pl-2 pr-4 py-1.5 text-xs font-medium text-foreground">
          <div className="flex -space-x-2">
            <img
              className="inline-block h-6 w-6 rounded-full ring-2 ring-background object-cover"
              src="https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=100&h=100&q=80"
              alt="User face 1"
            />
            <img
              className="inline-block h-6 w-6 rounded-full ring-2 ring-background object-cover"
              src="https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=100&h=100&q=80"
              alt="User face 2"
            />
            <img
              className="inline-block h-6 w-6 rounded-full ring-2 ring-background object-cover"
              src="https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=100&h=100&q=80"
              alt="User face 3"
            />
            <img
              className="inline-block h-6 w-6 rounded-full ring-2 ring-background object-cover"
              src="https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?auto=format&fit=crop&w=100&h=100&q=80"
              alt="User face 4"
            />
          </div>
          <span className="flex items-center gap-1">Loved by {userCountLabel} learners</span>
        </span>
        <ScrollReveal animation="fade-up" duration={800}>
          <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-bold tracking-tight text-foreground sm:text-5xl md:text-7xl">
            An AI tutor <br /> made exactly for you.
          </h1>
        </ScrollReveal>
        <ScrollReveal animation="fade-up" duration={800} delay={100}>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Turn your notes, documents, and reference materials into interactive chats, Socratic audio dialogues,
            handwritten scratchpads, and personalized practice exams instantly.
          </p>
        </ScrollReveal>
        <ScrollReveal animation="fade-up" duration={800} delay={200}>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row w-full max-w-[224px] sm:max-w-none mx-auto">
            <Link
              to="/auth/sign-up"
              className="inline-flex w-full sm:w-56 h-10 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 shadow-sm whitespace-nowrap"
            >
              Start learning
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
            <Link
              to="/request-demo"
              className="inline-flex w-full sm:w-56 h-10 items-center justify-center gap-1.5 rounded-full border border-border bg-background px-4 text-sm font-medium text-foreground transition hover:bg-muted cursor-pointer shadow-sm hover:scale-[1.02] active:scale-[0.98] duration-200 whitespace-nowrap"
            >
              Book Demo
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 sm:gap-6 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <Headphones className="h-3.5 w-3.5 text-foreground" /> Socratic Audio
            </span>
            <span className="hidden sm:inline-block h-1 w-1 rounded-full bg-border" />
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <PenTool className="h-3.5 w-3.5 text-foreground" /> Tablet Scratchpad
            </span>
            <span className="hidden sm:inline-block h-1 w-1 rounded-full bg-border" />
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <CheckCircle2 className="h-3.5 w-3.5 text-foreground" /> Easy @ Commands
            </span>
          </div>
        </ScrollReveal>
      </div>

      {/* Interactive 3D Video Showcase that tilts & expands to almost fill the screen on scroll */}
      <div className="w-full px-2 sm:px-4 md:px-8 pb-20 sm:pb-28 flex justify-center mt-10 sm:mt-14">
        <div
          className="w-full transition-all duration-150 ease-out will-change-transform"
          style={{
            transform: `perspective(1200px) rotateX(${(1 - heroScroll) * 8}deg) scale(${0.92 + heroScroll * 0.08}) translateY(${(1 - heroScroll) * 20}px)`,
            maxWidth: `min(96vw, ${1100 + heroScroll * 500}px)`,
            width: "100%",
          }}
        >
          <HeroVideoMockup />
        </div>
      </div>
    </section>
  );
}


function Features() {
  return (
    <section className="py-12 md:py-20 bg-radial from-primary/5 via-background to-background relative overflow-hidden">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <ScrollReveal animation="fade-up">
          <CoverflowCarousel
            items={PURELEARN_COVERFLOW_FEATURES}
            tagline="Capabilities"
            title="Save hours. Learn smarter."
            subtitle="Engineered for cognitive diversity: from spoken conversational podcasts to stylus scratchpad derivations and neuro-inclusive reading modes."
            defaultIndex={1}
          />
        </ScrollReveal>
      </div>
    </section>
  );
}


function UseCases() {
  return (
    <section className="bg-background py-24">
      <div className="mx-auto max-w-6xl px-6">
        <ScrollReveal animation="fade-up">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Built for the way you work.
            </h2>
          </div>
        </ScrollReveal>

        {/* 3-Column Editorial Bento Grid matching reference layout */}
        <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-3 md:items-stretch">
          {/* Column 1: Soft Warm Card (top) + Full-Bleed Image (bottom) */}
          <ScrollReveal animation="fade-up" duration={700} className="flex flex-col gap-5">
            <div className="flex flex-col justify-between rounded-3xl bg-elevated p-7 min-h-[230px] border border-border">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Upload requirements, meeting notes, and research docs. Ask questions across every
                file, get answers with exact citations to the source paragraph.
              </p>
              <div className="mt-8">
                <h3 className="text-2xl font-semibold tracking-tight text-foreground leading-snug">
                  Manage projects
                </h3>
                <p className="mt-1 text-xs font-medium text-muted-foreground">
                  Turn briefs and specs into a working knowledge base.
                </p>
              </div>
            </div>

            <div className="group relative flex-1 min-h-[270px] overflow-hidden rounded-3xl border border-border">
              <img
                src={workspaceLeftImg}
                alt="PureLearn project workspace session"
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className="pointer-events-none absolute inset-0 bg-white/35 transition-colors duration-500 group-hover:bg-white/20" />
            </div>
          </ScrollReveal>

          {/* Column 2: Tall Full-Height Editorial Photo Card */}
          <ScrollReveal animation="fade-up" duration={700} delay={100} className="flex">
            <div className="group relative flex w-full min-h-[520px] flex-col justify-between overflow-hidden rounded-3xl p-7 text-white border border-border">
              <img
                src={founderImg}
                alt="PureLearn founder studying scientific material"
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
              />
              {/* Black gradient overlay for crisp white text contrast */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/75 via-black/35 to-black/85" />

              <div className="relative z-10">
                <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight text-white">
                  Study scientific material
                </h3>
                <p className="mt-2 text-sm text-white/80 leading-relaxed max-w-xs">
                  Master dense papers without re-reading them five times.
                </p>
              </div>

              <div className="relative z-10">
                <p className="text-sm leading-relaxed text-white/90">
                  Load textbooks, journal articles, and lecture recordings. Generate structured
                  summaries, definitions, and quizzes calibrated to your gaps.
                </p>
              </div>
            </div>
          </ScrollReveal>

          {/* Column 3: Full-Bleed Image (top) + Soft Cool Card (bottom) */}
          <ScrollReveal animation="fade-up" duration={700} delay={200} className="flex flex-col gap-5">
            <div className="group relative flex-1 min-h-[270px] overflow-hidden rounded-3xl border border-border">
              <img
                src={communitySessionImg}
                alt="Learners collaborating with laptops in a live session"
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className="pointer-events-none absolute inset-0 bg-white/35 transition-colors duration-500 group-hover:bg-white/20" />
            </div>

            <div className="flex flex-col justify-between rounded-3xl bg-elevated p-7 min-h-[230px] border border-border">
              <div>
                <h3 className="text-2xl font-semibold tracking-tight text-foreground leading-snug">
                  Organize life content
                </h3>
                <p className="mt-1 text-xs font-medium text-muted-foreground">
                  Make sense of everything you save but never revisit.
                </p>
              </div>
              <p className="mt-8 text-sm leading-relaxed text-muted-foreground">
                Drop in articles, videos, and voice memos. Search by meaning, not keywords, and
                turn scattered notes into a personal library you actually use.
              </p>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}

const AppleIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="h-7 w-7 shrink-0">
    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 4.17c.66-.81 1.11-1.93.99-3.06-1 .04-2.21.67-2.93 1.49-.62.69-1.16 1.84-1.01 2.96 1.12.09 2.27-.57 2.95-1.39z" />
  </svg>
);

const PlayStoreIcon = () => (
  <svg viewBox="0 0 29 32" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 shrink-0">
    <path
      d="M.12 2.66a3.46 3.46 0 0 0-.12.92v24.84a3.66 3.66 0 0 0 .12.92L14 15.64Z"
      fill="#4285F4"
    />
    <path
      d="m13.64 16 6.94-6.85L5.5.51A3.72 3.72 0 0 0 3.63 0 3.64 3.64 0 0 0 .12 2.65Z"
      fill="#34A853"
    />
    <path
      d="M13.54 15.28.12 29.34a3.64 3.64 0 0 0 5.33 2.16l15.1-8.6z"
      fill="#EA4335"
    />
    <path
      d="m27.11 12.89-6.53-3.74-7.35 6.45 7.38 7.28 6.48-3.7a3.55 3.55 0 0 0 0-6.29z"
      fill="#FBBC04"
    />
  </svg>
);

function AppDownloadCTA() {
  return (
    <section className="bg-background py-20 sm:py-24 text-center">
      <div className="mx-auto max-w-3xl px-6">
        <ScrollReveal animation="fade-up" duration={700}>
          <h2 className="text-3xl font-semibold tracking-[-0.025em] sm:text-4xl text-foreground leading-tight">
            Learn on the go. Download PureLearn.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-muted-foreground leading-relaxed max-w-lg mx-auto">
            Available on iOS, Android, macOS, and Windows. Sync your materials, podcasts, and study
            cards across every device.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#"
              className="inline-flex min-w-[200px] items-center justify-center gap-3 rounded-full bg-neutral-950 px-6 py-2.5 text-white transition-opacity hover:opacity-90"
            >
              <AppleIcon />
              <span className="flex flex-col items-start text-left leading-none">
                <span className="text-[10px] font-medium uppercase tracking-wider text-white/70">
                  GET IT ON
                </span>
                <span className="mt-0.5 text-sm font-semibold tracking-tight text-white">
                  App Store
                </span>
              </span>
            </a>
            <a
              href="#"
              className="inline-flex min-w-[200px] items-center justify-center gap-3 rounded-full bg-neutral-950 px-6 py-2.5 text-white transition-opacity hover:opacity-90"
            >
              <PlayStoreIcon />
              <span className="flex flex-col items-start text-left leading-none">
                <span className="text-[10px] font-medium uppercase tracking-wider text-white/70">
                  GET IT ON
                </span>
                <span className="mt-0.5 text-sm font-semibold tracking-tight text-white">
                  Play Store
                </span>
              </span>
            </a>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

const testimonials = [
  {
    quote:
      "This has become an integral part of my daily learning workflow. It completely changes how I process long video lectures.",
    name: "Jackson Dushime",
    title: "Product Engineer",
  },
  {
    quote:
      "I use this tool to offer my students an alternative channel of engagement for highly complex scientific topics.",
    name: "Leon Ntabomvura",
    title: "Professor, UR",
  },
  {
    quote:
      "The citations back to source material are what sold me. I can trust the answers and go verify them in one click.",
    name: "Amelia Okafor",
    title: "PhD Candidate, Molecular Biology",
  },
  {
    quote:
      "I dropped in a semester of readings and had a study guide by dinner. It's the study partner I never had.",
    name: "Joy Ingabire",
    title: "Law Student",
  },
  {
    quote: "Turned a 3-hour keynote into a 10-minute briefing I could actually share with my team.",
    name: "JB Mukeshimana",
    title: "Strategy Lead",
  },
  {
    quote: "The generated quizzes are shockingly good. They target exactly what I don't know yet.",
    name: "Claude Irankunda",
    title: "Health Tech Founder",
  },
];

function Testimonials() {
  return (
    <section className="py-24">
      <div className="mx-auto max-w-6xl px-6">
        <ScrollReveal animation="fade-up">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-[-0.025em] text-foreground sm:text-4xl">
              Trusted by learners everywhere.
            </h2>
          </div>
        </ScrollReveal>
        <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {testimonials.map((t, i) => (
            <ScrollReveal key={t.name} animation="fade-up" delay={(i % 3) * 100} className="flex">
              <figure className="flex flex-col justify-between rounded-2xl border border-border/70 bg-card/50 p-6 sm:p-7 w-full">
                <blockquote className="text-sm sm:text-[15px] leading-relaxed text-foreground/90">
                  &ldquo;{t.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-6">
                  <div className="text-xs font-semibold text-foreground">{t.name}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{t.title}</div>
                </figcaption>
              </figure>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const faqs = [
  {
    q: "What formats are supported?",
    a: "You can upload PDFs, Word documents, slide decks, images, audio, video, Markdown/text files, YouTube links, and web articles. You can also export your study notes, flashcard decks, and scratchpad guides as Excel (.xlsx) workbooks.",
  },
  {
    q: "How does Audio Notes work?",
    a: "PureLearn synthesizes your notes and chat responses into spoken conceptual breakdowns between two knowledgeable co-explainers. It clearly explains underlying mechanisms and definitions so you can revise hands-free anywhere.",
  },
  {
    q: "What is the Tablet Scratchpad?",
    a: "The Scratchpad provides a low-latency vector canvas for iPad, tablets, and desktops with Apple Pencil and stylus support. Write math equations, sketch diagrams, and run AI Vision analysis to turn handwritten steps into structured Socratic study guides and LaTeX formulas.",
  },
  {
    q: "How do in-chat '@' commands and voice prompts work?",
    a: "Type '@' in any chat to trigger @quiz (dynamic technical problem sets drawn from your entire material), @flashcards, @audio, or @all with Tab autocomplete—or use the microphone button to prompt your tutor by voice.",
  },
  {
    q: "Is there a free tier available?",
    a: "Yes — and right now you can enjoy all Pro features completely free without a subscription. Standard Pro Learner pricing is $5/month once subscriptions are enabled, with custom classroom plans for educators.",
  },
  {
    q: "How accurate are the answers?",
    a: "Every answer, quiz question, and flashcard is grounded directly in your uploaded study materials with clear step-by-step walkthroughs and native KaTeX math rendering so you can verify everything immediately.",
  },
  {
    q: "Is my data private?",
    a: "Your uploaded materials, notes, and chat histories are isolated to your workspace. We never train shared AI models on your private documents.",
  },
  {
    q: "Can I use it on my phone?",
    a: "Yes — PureLearn is available as a mobile app on iOS and Android, and everything stays synced with the web and desktop workspace so you can read notes, review flashcards, and chat on the go.",
  },
];

function FAQ() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="">
      <div className="mx-auto max-w-3xl px-6 py-24">
        <ScrollReveal animation="fade-up">
          <div className="text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Frequently asked questions.
            </h2>
          </div>
        </ScrollReveal>
        <ScrollReveal animation="crazy-reveal">
          <div className="mt-12 border-t border-border">
            {faqs.map((f, i) => {
              const isOpen = open === i;
              return (
                <div key={f.q} className="border-b border-border">
                  <button
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="flex w-full items-center justify-between gap-6 py-5 text-left"
                    aria-expanded={isOpen}
                  >
                    <span className="text-base font-medium text-foreground">{f.q}</span>
                    {isOpen ? (
                      <Minus className="h-4 w-4 shrink-0 text-foreground" />
                    ) : (
                      <Plus className="h-4 w-4 shrink-0 text-foreground" />
                    )}
                  </button>
                  <div
                    className={`grid overflow-hidden transition-all duration-300 ${isOpen ? "grid-rows-[1fr] pb-5" : "grid-rows-[0fr]"
                      }`}
                  >
                    <p className="min-h-0 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

function FinalCTA({ userCountLabel }: { userCountLabel: string }) {
  return (
    <section className="">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <ScrollReveal animation="crazy-reveal">
          <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-card px-8 py-20 sm:px-14 sm:py-24 text-center shadow-[0_24px_70px_-32px_rgba(0,0,0,0.14)]">
            {/* Subtle top hairline accent */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-foreground/20 to-transparent"
            />

            {/* Stylish radial-faded dot matrix background */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  "radial-gradient(circle, rgba(15, 23, 42, 0.16) 1.15px, transparent 1.15px)",
                backgroundSize: "20px 20px",
                maskImage:
                  "radial-gradient(ellipse 80% 78% at 50% 50%, black 42%, transparent 100%)",
                WebkitMaskImage:
                  "radial-gradient(ellipse 80% 78% at 50% 50%, black 42%, transparent 100%)",
              }}
            />

            {/* Soft center readability veil so text stays razor-sharp over the dots */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(ellipse 52% 52% at 50% 50%, color-mix(in srgb, var(--card) 92%, transparent) 0%, transparent 100%)",
              }}
            />

            <div className="relative z-10">
              <h2 className="mx-auto max-w-2xl text-4xl font-bold tracking-[-0.03em] text-foreground sm:text-5xl leading-[1.08]">
                Your smarter study session starts now.
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground leading-relaxed">
                Join {userCountLabel} learners turning static material into interactive understanding.
              </p>
              <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row w-full max-w-[230px] sm:max-w-none mx-auto">
                <Link
                  to="/auth/sign-up"
                  className="inline-flex w-full sm:w-52 h-11 items-center justify-center gap-1.5 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition hover:opacity-90 shadow-sm whitespace-nowrap"
                >
                  Start learning
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>
                <Link
                  to="/request-demo"
                  className="inline-flex w-full sm:w-52 h-11 items-center justify-center gap-1.5 rounded-full border border-border bg-background/90 backdrop-blur-xs px-6 text-sm font-medium text-foreground transition hover:bg-muted cursor-pointer shadow-sm whitespace-nowrap"
                >
                  Book Demo
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-gradient-to-b from-background via-background to-elevated/40 relative overflow-hidden">
      <div className="mx-auto max-w-7xl px-6 py-16 relative z-10">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5 items-start">
          <div className="col-span-2 space-y-4">
            <div className="flex items-center">
              <FestiveLogo mobileWordmark alt="Purelearn.ai Logo" className="h-10 w-auto sm:h-12" />
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              An adaptive Socratic learning engine designed for cognitive diversity, visual preference mapping, and conceptual STEM mastery.
            </p>
          </div>
          <FooterCol title="Product" links={["Features", "Pricing", "Request Demo", "Changelog"]} />
          <FooterCol title="Company" links={["Community", "Blog", "Contact us"]} />
          <FooterCol title="Legal" links={["Terms & conditions", "Privacy policy", "Cookie policy", "GDPR"]} />
        </div>

        <div className="mt-16 flex flex-col items-center justify-between gap-4 pt-8 sm:flex-row">
          <div className="flex flex-col gap-1 text-center sm:text-left">
            <p className="text-sm text-muted-foreground">
              © {new Date().getFullYear()} {APP}. All rights reserved.
            </p>
            <p className="text-sm text-muted-foreground/60">
              Adapting education loops, note syntheses, and quizzes dynamically.
            </p>
          </div>
          <div className="flex items-center gap-4 text-sm font-semibold text-muted-foreground">
            <a
              href="https://x.com/CybeReazon"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary transition"
              aria-label="Twitter / X profile"
            >
              Twitter
            </a>
            <span className="text-border">•</span>
            <a
              href="https://github.com/EmmaTheDev01"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary transition"
              aria-label="GitHub profile"
            >
              GitHub
            </a>
            <span className="text-border">•</span>
            <a
              href="https://discord.com/users/939201208235741184"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary transition"
              aria-label="Discord profile"
            >
              Discord
            </a>
          </div>
        </div>
      </div>

      {/* Overflowing bottom background typography displayed directly underneath the bottom texts */}
      <div className="pointer-events-none select-none absolute inset-x-0 bottom-0 flex justify-center overflow-hidden z-0">
        <span className="text-[11.5vw] font-black tracking-tighter leading-none whitespace-nowrap bg-gradient-to-b from-neutral-900/[0.14] via-neutral-900/[0.08] to-neutral-900/[0.02] dark:from-white/[0.14] dark:via-white/[0.08] dark:to-white/[0.02] bg-clip-text text-transparent translate-y-[32%] select-none">
          Purelearn.ai
        </span>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: string[] }) {
  const routeMap: Record<string, string> = {
    "features": "/features",
    "pricing": "/pricing",
    "request demo": "/request-demo",
    "changelog": "/changelog",
    "community": "/community",
    "blog": "/blog",
    "contact us": "/contact",
    "terms & conditions": "/terms",
    "privacy policy": "/privacy",
    "cookie policy": "/cookies",
    "gdpr": "/gdpr",
  };

  return (
    <div>
      <div className="text-sm font-semibold text-foreground">{title}</div>
      <ul className="mt-3 space-y-2">
        {links.map((l) => {
          const path = routeMap[l.toLowerCase()];
          return (
            <li key={l}>
              {path ? (
                <Link to={path as any} className="text-sm text-muted-foreground transition hover:text-foreground">
                  {l}
                </Link>
              ) : (
                <a href="#" className="text-sm text-muted-foreground transition hover:text-foreground">
                  {l}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
