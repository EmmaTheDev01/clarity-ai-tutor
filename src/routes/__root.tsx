import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CognitiveModeProvider } from "@/hooks/use-cognitive-mode";
import { ThemeProvider } from "@/hooks/use-theme";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { type ReactNode } from "react";

import appCss from "../styles.css?url";

import { NotFoundPage } from "@/components/NotFoundPage";

const SITE_URL = "https://purelearn.vigilance.rw";
const DEFAULT_DESCRIPTION =
  "Purelearn.ai is an AI tutor for personalised, Socratic learning. Turn study materials into guided chats, notes, flashcards, and practice questions.";


function ErrorComponent({ error, reset }: { error: any; reset: () => void }) {
  
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-full border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "purelearn.ai — An AI tutor made exactly for you" },
      {
        name: "description",
        content: DEFAULT_DESCRIPTION,
      },
      { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" },
      { name: "author", content: "Purelearn.ai" },
      { property: "og:title", content: "Purelearn.ai — AI tutor for personalised learning" },
      {
        property: "og:description",
        content: DEFAULT_DESCRIPTION,
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: SITE_URL },
      { property: "og:site_name", content: "Purelearn.ai" },
      { property: "og:image", content: `${SITE_URL}/logo.png` },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Purelearn.ai — AI tutor for personalised learning" },
      { name: "twitter:description", content: DEFAULT_DESCRIPTION },
      { name: "twitter:image", content: `${SITE_URL}/logo.png` },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "manifest", href: "/site.webmanifest" },
      { rel: "canonical", href: SITE_URL },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundPage,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <>
      <HeadContent />
      {children}
      <Scripts />
    </>
  );
}

import { Suspense, lazy, useEffect, useState } from "react";
import { Toaster } from "@/components/ui/sonner";

const COOKIE_CONSENT_STORAGE_KEY = "purelearn_cookie_consent_v1";
const LazyCookieConsent = lazy(() =>
  import("@/components/CookieConsent").then((m) => ({ default: m.CookieConsent })),
);

function hasCookieDecision(): boolean {
  if (typeof window === "undefined") return true;
  try {
    if (window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY)) return true;
  } catch {
    // ignore
  }
  try {
    if (document.cookie.includes(`${COOKIE_CONSENT_STORAGE_KEY}=`)) return true;
  } catch {
    // ignore
  }
  return false;
}

/**
 * Only loads and renders the cookie consent banner AFTER the page has finished loading
 * (and only when no decision has ever been saved in this browser).
 */
function DeferredCookieConsent() {
  const [shouldMount, setShouldMount] = useState(false);

  useEffect(() => {
    const handleReset = () => setShouldMount(true);
    window.addEventListener("purelearn:cookie-consent-reset", handleReset);

    if (hasCookieDecision()) {
      return () => window.removeEventListener("purelearn:cookie-consent-reset", handleReset);
    }

    let cancelled = false;
    let idleId: number | null = null;
    let timeoutId: number | null = null;

    const scheduleMount = () => {
      if (cancelled || hasCookieDecision()) return;
      const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
      if (typeof ric === "function") {
        idleId = ric(() => {
          if (!cancelled && !hasCookieDecision()) setShouldMount(true);
        }, { timeout: 2000 });
      } else {
        timeoutId = window.setTimeout(() => {
          if (!cancelled && !hasCookieDecision()) setShouldMount(true);
        }, 1200);
      }
    };

    if (document.readyState === "complete") {
      scheduleMount();
    } else {
      window.addEventListener("load", scheduleMount, { once: true });
    }

    return () => {
      cancelled = true;
      window.removeEventListener("purelearn:cookie-consent-reset", handleReset);
      window.removeEventListener("load", scheduleMount);
      const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (idleId !== null && typeof cic === "function") cic(idleId);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, []);

  if (!shouldMount) return null;

  return (
    <Suspense fallback={null}>
      <LazyCookieConsent />
    </Suspense>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <ThemeProvider>
      <CognitiveModeProvider>
        <QueryClientProvider client={queryClient}>
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <Outlet />
          <DeferredCookieConsent />
          <Toaster />
        </QueryClientProvider>
      </CognitiveModeProvider>
    </ThemeProvider>
  );
}
