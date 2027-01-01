import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { FestiveLogo } from "@/components/FestiveLogo";
import { ScrollReveal } from "@/components/ScrollReveal";
import { FEATURE_DETAILS, FEATURE_DETAIL_LIST } from "@/data/feature-details";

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

  if (!feature) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col">
        <header className="sticky top-0 z-40 bg-background/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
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
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            Feature Not Found
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">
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
      {/* Minimal Header */}
      <header className="sticky top-0 z-40 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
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
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Get Started
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Editorial Hero (No icon box or card container) */}
        <section className="mx-auto max-w-4xl px-6 pt-12 pb-16 sm:pt-20 sm:pb-20">
          <Link
            to="/features"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors mb-10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All features
          </Link>

          <ScrollReveal animation="fade-up">
            <p className="text-xs font-medium text-muted-foreground">
              {feature.badge} · {feature.category}
            </p>
            <h1 className="mt-3 text-4xl sm:text-5xl font-semibold tracking-[-0.03em] text-foreground leading-[1.08]">
              {feature.title}
            </h1>
            <p className="mt-5 text-lg sm:text-xl font-medium text-foreground/85 leading-snug max-w-2xl">
              {feature.headline}
            </p>
            <p className="mt-4 text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
              {feature.summary}
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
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
        </section>

        {/* Key Specs Hairline Strip */}
        <section className="mx-auto max-w-4xl px-6 pb-16">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border/70 border-y border-border/70">
            {feature.specs.map((spec) => (
              <div key={spec.label} className="py-5 sm:px-5 first:sm:pl-0 last:sm:pr-0">
                <div className="text-[11px] font-medium text-muted-foreground">
                  {spec.label}
                </div>
                <div className="mt-1 text-sm font-medium text-foreground">
                  {spec.value}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Capabilities — Pure Typography Grid */}
        <section className="mx-auto max-w-4xl px-6 py-12">
          <h2 className="text-2xl font-semibold tracking-[-0.02em] text-foreground">
            What makes it work
          </h2>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
            {feature.highlights.map((item) => (
              <div
                key={item.title}
                className="border-t border-border/70 pt-5 space-y-2"
              >
                <h3 className="text-sm font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works — Hairline 3-Column Strip */}
        <section className="mx-auto max-w-4xl px-6 py-14">
          <h2 className="text-2xl font-semibold tracking-[-0.02em] text-foreground">
            How it works
          </h2>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border/70 border-y border-border/70">
            {feature.workflow.map((step) => (
              <div
                key={step.step}
                className="py-6 md:py-8 md:px-6 first:md:pl-0 last:md:pr-0"
              >
                <div className="text-xs font-mono text-muted-foreground tabular-nums">
                  {step.step}
                </div>
                <h3 className="mt-2.5 text-base font-medium text-foreground">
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
        <section className="mx-auto max-w-4xl px-6 py-12">
          <div className="border-l-2 border-foreground/80 pl-6 py-1 space-y-3">
            <p className="text-xs font-medium text-muted-foreground">
              {feature.scenario.label}
            </p>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-foreground">
              {feature.scenario.title}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
              {feature.scenario.description}
            </p>
            <p className="pt-2 text-sm text-foreground">
              <span className="font-medium">Outcome: </span>
              <span className="text-muted-foreground">{feature.scenario.outcome}</span>
            </p>
          </div>
        </section>

        {/* Minimal Prev / Next Feature Navigation */}
        <section className="mx-auto max-w-4xl px-6 pt-10 pb-20">
          <div className="border-t border-border/70 pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <Link
              to="/features/$slug"
              params={{ slug: prevFeature.slug }}
              className="group"
            >
              <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <ArrowLeft className="h-3.5 w-3.5" />
                Previous
              </div>
              <div className="mt-1 text-sm font-medium text-foreground group-hover:opacity-70 transition-opacity">
                {prevFeature.title}
              </div>
            </Link>

            <Link
              to="/features/$slug"
              params={{ slug: nextFeature.slug }}
              className="group sm:text-right"
            >
              <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground sm:justify-end">
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
              <div className="mt-1 text-sm font-medium text-foreground group-hover:opacity-70 transition-opacity">
                {nextFeature.title}
              </div>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
