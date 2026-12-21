import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { FestiveLogo } from "@/components/FestiveLogo";
import { ScrollReveal } from "@/components/ScrollReveal";
import { FEATURE_DETAILS, FEATURE_DETAIL_LIST } from "@/data/feature-details";
import { PURELEARN_COVERFLOW_FEATURES } from "@/data/coverflow-features";

export const Route = createFileRoute("/features/$slug")({
  head: ({ params }) => {
    const feature = FEATURE_DETAILS[params.slug];
    const title = feature ? `${feature.title} — Purelearn.ai` : "Feature — Purelearn.ai";
    const description =
      feature?.summary ||
      "Explore Purelearn.ai capabilities designed for deep conceptual mastery.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
      ],
    };
  },
  component: FeatureDetailPage,
});

function FeatureDetailPage() {
  const { slug } = Route.useParams();
  const feature = FEATURE_DETAILS[slug];
  const card = PURELEARN_COVERFLOW_FEATURES.find((item) => item.id === slug);

  if (!feature) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col">
        <header className="sticky top-0 z-40 bg-background/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
            <Link to="/" className="flex items-center">
              <FestiveLogo alt="Purelearn.ai" className="h-9 w-auto sm:h-10" />
            </Link>
            <Link
              to="/features"
              className="rounded-full border border-border bg-background px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
            >
              All Features
            </Link>
          </div>
        </header>
        <main className="flex-1 flex flex-col items-center justify-center px-6 py-24 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Feature Not Found
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight">
            We couldn&apos;t find that feature page.
          </h1>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">
            Browse all Purelearn.ai capabilities to explore Socratic audio, Tablet Scratchpad,
            in-chat commands, and more.
          </p>
          <Link
            to="/features"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to all features
          </Link>
        </main>
      </div>
    );
  }

  const currentIdx = FEATURE_DETAIL_LIST.findIndex((f) => f.slug === feature.slug);
  const prevFeature =
    FEATURE_DETAIL_LIST[(currentIdx - 1 + FEATURE_DETAIL_LIST.length) % FEATURE_DETAIL_LIST.length];
  const nextFeature =
    FEATURE_DETAIL_LIST[(currentIdx + 1) % FEATURE_DETAIL_LIST.length];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col antialiased">
      {/* Minimal Borderless Header */}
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
        {/* Hero */}
        <section className="mx-auto max-w-5xl px-6 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <Link
            to="/features"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors mb-8"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All features
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <ScrollReveal animation="fade-up">
                <div className="inline-flex items-center gap-2 rounded-full border border-border bg-elevated px-3 py-1 text-xs font-medium text-muted-foreground">
                  <span>{feature.badge}</span>
                  <span>•</span>
                  <span>{feature.category}</span>
                </div>
                <h1 className="mt-5 text-4xl sm:text-5xl font-bold tracking-tight text-foreground leading-[1.1]">
                  {feature.title}
                </h1>
                <p className="mt-4 text-lg font-medium text-foreground/90 leading-snug">
                  {feature.headline}
                </p>
                <p className="mt-4 text-sm sm:text-base text-muted-foreground leading-relaxed">
                  {feature.summary}
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    to={feature.appRoute as any}
                    className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity"
                  >
                    {feature.ctaLabel}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/request-demo"
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-6 py-2.5 text-sm font-medium text-foreground hover:bg-muted transition-colors"
                  >
                    Book a Demo
                  </Link>
                </div>
              </ScrollReveal>
            </div>

            {card && (
              <div className="lg:col-span-5">
                <ScrollReveal animation="fade-up" delay={100}>
                  <div className="rounded-2xl border border-border bg-card p-8 flex flex-col items-center justify-center min-h-[260px]">
                    {card.renderIllustration()}
                  </div>
                </ScrollReveal>
              </div>
            )}
          </div>
        </section>

        {/* Key Specs Strip */}
        <section className="mx-auto max-w-5xl px-6 pb-16">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {feature.specs.map((spec) => (
              <div
                key={spec.label}
                className="rounded-xl border border-border bg-card p-4"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {spec.label}
                </div>
                <div className="mt-1.5 text-sm font-semibold text-foreground">
                  {spec.value}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Capabilities Grid */}
        <section className="mx-auto max-w-5xl px-6 py-12">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            What makes it work
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Designed to remove friction and deepen real conceptual mastery.
          </p>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5">
            {feature.highlights.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-border bg-card p-6 space-y-2"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                  <span>{item.title}</span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section className="mx-auto max-w-5xl px-6 py-12">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            How it works
          </h2>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
            {feature.workflow.map((step) => (
              <div
                key={step.step}
                className="rounded-2xl border border-border bg-elevated/40 p-6"
              >
                <div className="text-xs font-mono font-bold text-muted-foreground">
                  {step.step}
                </div>
                <h3 className="mt-3 text-base font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Real-World Study Scenario */}
        <section className="mx-auto max-w-5xl px-6 py-12">
          <div className="rounded-2xl border border-border bg-card p-8 sm:p-10">
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {feature.scenario.label}
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-foreground">
              {feature.scenario.title}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-muted-foreground leading-relaxed max-w-3xl">
              {feature.scenario.description}
            </p>
            <div className="mt-6 rounded-xl border border-border bg-elevated px-4 py-3 text-sm font-medium text-foreground">
              Outcome: <span className="text-muted-foreground font-normal">{feature.scenario.outcome}</span>
            </div>
          </div>
        </section>

        {/* Prev / Next Feature Navigation */}
        <section className="mx-auto max-w-5xl px-6 pt-8 pb-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              to="/features/$slug"
              params={{ slug: prevFeature.slug }}
              className="group rounded-2xl border border-border bg-card p-5 hover:border-foreground/30 transition-colors"
            >
              <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <ArrowLeft className="h-3.5 w-3.5" />
                Previous feature
              </div>
              <div className="mt-1.5 text-base font-semibold text-foreground group-hover:underline">
                {prevFeature.title}
              </div>
            </Link>

            <Link
              to="/features/$slug"
              params={{ slug: nextFeature.slug }}
              className="group rounded-2xl border border-border bg-card p-5 text-left sm:text-right hover:border-foreground/30 transition-colors"
            >
              <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground sm:justify-end">
                Next feature
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
              <div className="mt-1.5 text-base font-semibold text-foreground group-hover:underline">
                {nextFeature.title}
              </div>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
