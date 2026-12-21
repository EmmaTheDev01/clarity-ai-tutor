import { createFileRoute, Link } from "@tanstack/react-router";
import { FestiveLogo } from "@/components/FestiveLogo";
import {
  ArrowRight,
  Headphones,
  PenTool,
  HelpCircle,
  SlidersHorizontal,
  Mic,
  BookOpen,
} from "lucide-react";
import { ScrollReveal } from "@/components/ScrollReveal";

export const Route = createFileRoute("/features/")({
  head: () => ({
    meta: [
      { title: "Features — Purelearn.ai" },
      {
        name: "description",
        content:
          "Socratic AI tutoring, dynamic technical quizzes, spoken audio notes, tablet scratchpad, and cognitive accessibility modes on Purelearn.ai.",
      },
      { property: "og:title", content: "Features — Purelearn.ai" },
      {
        property: "og:description",
        content:
          "Minimal, focused tools built for deep conceptual mastery from your own study materials.",
      },
      { property: "og:url", content: "https://purelearn.vigilance.rw/features" },
      { property: "og:image", content: "https://purelearn.vigilance.rw/logo.png" },
    ],
    links: [{ rel: "canonical", href: "https://purelearn.vigilance.rw/features" }],
  }),
  component: FeaturesPage,
});

const CORE_FEATURES = [
  {
    icon: BookOpen,
    slug: "katex-stem",
    title: "KaTeX STEM & Socratic Tutor",
    description:
      "Upload PDFs, notes, or links and work through concepts step-by-step with native KaTeX formulas and code explanations.",
  },
  {
    icon: HelpCircle,
    slug: "spaced-flashcards",
    title: "Spaced Repetition & Quizzes",
    description:
      "Auto-generated active-recall flashcards and dynamic technical problem sets drawn across your entire material.",
  },
  {
    icon: Headphones,
    slug: "socratic-audio",
    title: "Socratic Spoken Audio",
    description:
      "Turn any document or study session into a natural, two-speaker conversational breakdown you can listen to anywhere.",
  },
  {
    icon: PenTool,
    slug: "tablet-scratchpad",
    title: "Tablet Math Scratchpad",
    description:
      "Sketch equations and diagrams with touch or stylus and receive guided hints on your handwritten steps without spoiling answers.",
  },
  {
    icon: SlidersHorizontal,
    slug: "cognitive-modes",
    title: "Cognitive Diversity Modes",
    description:
      "Adapt typography, spacing, and contrast instantly with Standard, ADHD Focus, Dyslexia-Friendly, and Low-Light themes.",
  },
  {
    icon: Mic,
    slug: "inchat-commands",
    title: "In-Chat '@' Commands & Voice",
    description:
      "Dictate prompts hands-free or type @quiz, @flashcards, and @audio directly in chat for zero-friction study workflows.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Upload your material",
    description: "Add lecture slides, PDFs, notes, or links to create a grounded workspace.",
  },
  {
    step: "02",
    title: "Learn interactively",
    description: "Ask questions by text or voice, sketch derivations, or listen to audio breakdowns.",
  },
  {
    step: "03",
    title: "Verify mastery",
    description: "Test yourself with dynamic technical quizzes and flashcards calibrated to your gaps.",
  },
];

function FeaturesPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col antialiased">
      {/* Minimal Header */}
      <header className="sticky top-0 z-40 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link to="/" className="flex items-center">
            <FestiveLogo alt="Purelearn.ai" className="h-9 w-auto sm:h-10" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm text-muted-foreground">
            <Link to="/features" className="font-medium text-foreground">
              Features
            </Link>
            <Link to="/pricing" className="hover:text-foreground transition-colors">
              Pricing
            </Link>
            <Link to="/request-demo" className="hover:text-foreground transition-colors">
              Demo
            </Link>
            <Link to="/changelog" className="hover:text-foreground transition-colors">
              Changelog
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to="/auth/sign-in"
              className="rounded-full px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/auth/sign-up"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Get Started
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* 1. Minimal Hero */}
        <section className="mx-auto max-w-4xl px-6 pt-20 pb-16 sm:pt-28 sm:pb-20 text-center">
          <ScrollReveal animation="fade-up">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Platform Capabilities
            </p>
            <h1 className="mt-4 text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-foreground leading-[1.1]">
              Focused tools for real understanding.
            </h1>
            <p className="mt-5 mx-auto max-w-xl text-base sm:text-lg text-muted-foreground leading-relaxed">
              Everything you need to turn course materials into guided reasoning, technical practice, and lasting retention—without clutter.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/auth/sign-up"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity"
              >
                Start learning
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/request-demo"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-6 py-2.5 text-sm font-medium text-foreground hover:bg-muted transition-colors"
              >
                Book Demo
              </Link>
            </div>
          </ScrollReveal>
        </section>

        {/* 2. Core Features Grid */}
        <section className="border-t border-border/70">
          <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12">
              {CORE_FEATURES.map((feature, idx) => (
                <ScrollReveal key={feature.title} animation="fade-up" delay={idx * 50}>
                  <Link
                    to="/features/$slug"
                    params={{ slug: feature.slug }}
                    className="group block space-y-3"
                  >
                    <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-elevated text-foreground">
                      <feature.icon className="h-4 w-4" />
                    </div>
                    <h2 className="text-base font-semibold tracking-tight text-foreground group-hover:underline">
                      {feature.title}
                    </h2>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {feature.description}
                    </p>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground">
                      Learn more
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Simple 3-Step Flow */}
        <section className="border-t border-border/70 bg-elevated/30">
          <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
            <div className="mb-12 max-w-lg">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Workflow
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                From raw notes to mastery in three steps.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-border/70 bg-card p-6 space-y-2.5"
                >
                  <span className="text-xs font-mono font-semibold text-muted-foreground">
                    {item.step}
                  </span>
                  <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Minimal CTA */}
        <section className="border-t border-border/70">
          <div className="mx-auto max-w-4xl px-6 py-20 text-center">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Ready to study with clarity?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-muted-foreground">
              Create a free workspace in seconds or schedule a live walkthrough for your institution.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/auth/sign-up"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity"
              >
                Get Started Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/request-demo"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-6 py-2.5 text-sm font-medium text-foreground hover:bg-muted transition-colors"
              >
                Request a Demo
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-border/70 py-8">
        <div className="mx-auto max-w-6xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} Purelearn.ai. All rights reserved.</span>
          <div className="flex items-center gap-6">
            <Link to="/pricing" className="hover:text-foreground transition-colors">
              Pricing
            </Link>
            <Link to="/contact" className="hover:text-foreground transition-colors">
              Contact
            </Link>
            <Link to="/privacy" className="hover:text-foreground transition-colors">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-foreground transition-colors">
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
