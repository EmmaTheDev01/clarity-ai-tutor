import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";

export interface CoverflowItem {
  id: string;
  category: string;
  title: string;
  description: string;
  badge: string;
  accentColor: string;
  gradientBg: string;
  iconBg: string;
  sealIcon?: React.ReactNode;
  renderIllustration: () => React.ReactNode;
  linkTo?: string;
  linkText?: string;
}

interface CoverflowCarouselProps {
  items: CoverflowItem[];
  title?: string;
  subtitle?: string;
  tagline?: string;
  defaultIndex?: number;
  className?: string;
}

export function CoverflowCarousel({
  items,
  title,
  subtitle,
  className = "",
}: CoverflowCarouselProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const updateScrollBounds = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateScrollBounds();
    window.addEventListener("resize", updateScrollBounds);
    return () => window.removeEventListener("resize", updateScrollBounds);
  }, [items.length]);

  const scrollByStep = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 322, behavior: "smooth" });
  };

  if (items.length === 0) return null;

  return (
    <div className={`mx-auto max-w-6xl px-2 sm:px-4 py-12 md:py-16 ${className}`}>
      <div className="mb-12 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div className="max-w-xl">
          {title && (
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-foreground">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="mt-3 text-sm sm:text-base text-muted-foreground leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-end">
          <button
            type="button"
            onClick={() => scrollByStep(-1)}
            disabled={!canPrev}
            aria-label="Previous"
            className="h-9 w-9 rounded-full border border-border bg-background text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByStep(1)}
            disabled={!canNext}
            aria-label="Next"
            className="h-9 w-9 rounded-full border border-border bg-background text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={updateScrollBounds}
        className="flex gap-8 overflow-x-auto pb-4 snap-x snap-mandatory hide-scrollbar"
      >
        {items.map((item) => {
          const inner = (
            <div className="group flex h-full w-[260px] sm:w-[290px] shrink-0 snap-start flex-col justify-between border-t border-border pt-5 transition-colors hover:border-foreground/50">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-medium tracking-tight text-foreground">
                    {item.title}
                  </h3>
                  {item.linkTo && (
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5 transition-all group-hover:text-foreground group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  )}
                </div>
                <p className="mt-2.5 text-sm text-muted-foreground leading-relaxed">
                  {item.description}
                </p>
              </div>
            </div>
          );

          return item.linkTo ? (
            <Link key={item.id} to={item.linkTo as any} className="block shrink-0">
              {inner}
            </Link>
          ) : (
            <div key={item.id} className="shrink-0">
              {inner}
            </div>
          );
        })}
      </div>
    </div>
  );
}
