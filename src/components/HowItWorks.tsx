import { Link } from "@tanstack/react-router";
import { ScrollReveal } from "@/components/ScrollReveal";
import { ArrowRight } from "lucide-react";

export function HowItWorks() {
  const steps = [
    {
      step: "01",
      title: "Upload or paste anything",
      description:
        "Drop in textbooks, slides, notebooks, or YouTube links. PureLearn structures your material into a grounded study workspace with source citations.",
    },
    {
      step: "02",
      title: "Learn through Socratic guidance",
      description:
        "Instead of passive answers, PureLearn walks you through reasoning step by step—adapting pacing and formatting to your cognitive reading style.",
    },
    {
      step: "03",
      title: "Turn notes into lasting mastery",
      description:
        "Generate technical quizzes, spaced-repetition flashcards, and spoken study podcasts calibrated to your weak spots before exam day.",
    },
  ];

  return (
    <section className="bg-background py-24 sm:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <ScrollReveal animation="fade-up">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-[-0.025em] text-foreground sm:text-4xl">
              How PureLearn works.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground">
              A focused workflow that turns static study materials into lasting understanding.
            </p>
          </div>
        </ScrollReveal>

        {/* Minimal hairline-divided 3-column editorial strip */}
        <div className="mt-14 grid grid-cols-1 divide-y divide-border/70 border-y border-border/70 md:grid-cols-3 md:divide-x md:divide-y-0">
          {steps.map((s, i) => (
            <ScrollReveal
              key={s.step}
              animation="fade-up"
              delay={i * 100}
              className="py-8 md:py-10 md:px-8 first:md:pl-0 last:md:pr-0"
            >
              <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                {s.step}
              </span>
              <h3 className="mt-3 text-lg font-semibold tracking-tight text-foreground">
                {s.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                {s.description}
              </p>
            </ScrollReveal>
          ))}
        </div>

        {/* Minimal Institutional Callout Row */}
        <ScrollReveal animation="fade-up" delay={150} className="mt-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-border/70 bg-card/60 px-6 py-5">
            <div className="space-y-0.5">
              <h4 className="text-sm font-semibold text-foreground">
                Deploying PureLearn for a school or classroom?
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Get institutional gradebooks, student workspaces, and curriculum-aligned quizzes.
              </p>
            </div>
            <Link
              to="/request-demo"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors self-start sm:self-center"
            >
              Request demo
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
