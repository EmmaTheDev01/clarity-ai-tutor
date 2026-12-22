import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Cookie, SlidersHorizontal, X } from "lucide-react";

export interface CookiePreferences {
  essential: true;
  preferences: boolean;
  analytics: boolean;
  updatedAt: string;
}

export const COOKIE_CONSENT_KEY = "purelearn_cookie_consent_v1";

export function getSavedCookieConsent(): CookiePreferences | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.essential === true) {
      return parsed as CookiePreferences;
    }
  } catch {
    // ignore invalid JSON
  }
  return null;
}

export function resetCookieConsent() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(COOKIE_CONSENT_KEY);
    window.dispatchEvent(new CustomEvent("purelearn:cookie-consent-reset"));
  } catch {
    // ignore
  }
}

export function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [preferencesOn, setPreferencesOn] = useState(true);
  const [analyticsOn, setAnalyticsOn] = useState(true);

  useEffect(() => {
    const existing = getSavedCookieConsent();
    if (!existing) {
      const timer = window.setTimeout(() => setVisible(true), 450);
      return () => window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    const handleReset = () => {
      setPreferencesOn(true);
      setAnalyticsOn(true);
      setShowCustomize(false);
      setVisible(true);
    };
    window.addEventListener("purelearn:cookie-consent-reset", handleReset);
    return () => window.removeEventListener("purelearn:cookie-consent-reset", handleReset);
  }, []);

  const persistChoice = (prefs: boolean, analytics: boolean) => {
    const payload: CookiePreferences = {
      essential: true,
      preferences: prefs,
      analytics,
      updatedAt: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 z-50 sm:max-w-md animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="rounded-2xl border border-border bg-card/95 backdrop-blur-md p-5 shadow-xl text-foreground">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-elevated text-foreground">
              <Cookie className="h-3.5 w-3.5" />
            </div>
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Cookie preferences
            </h2>
          </div>
          <button
            type="button"
            onClick={() => persistChoice(false, false)}
            aria-label="Dismiss with essential cookies only"
            className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="mt-2.5 text-xs text-muted-foreground leading-relaxed">
          Purelearn.ai (operated by Vigilance Ltd) uses essential cookies to keep you signed in and optional storage for your theme, cognitive mode, and local currency. Read our{" "}
          <Link to="/cookies" className="font-medium text-foreground underline underline-offset-2 hover:opacity-80">
            Cookie Policy
          </Link>
          .
        </p>

        {showCustomize && (
          <div className="mt-4 divide-y divide-border/50 rounded-xl border border-border bg-elevated/50 px-3.5 text-xs">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <div>
                <div className="font-medium text-foreground">Essential</div>
                <div className="text-[11px] text-muted-foreground">Authentication &amp; security</div>
              </div>
              <span className="text-[11px] font-medium text-muted-foreground">Always on</span>
            </div>

            <label className="flex items-center justify-between gap-3 py-2.5 cursor-pointer">
              <div>
                <div className="font-medium text-foreground">Preferences</div>
                <div className="text-[11px] text-muted-foreground">Theme, reading mode &amp; local currency</div>
              </div>
              <input
                type="checkbox"
                checked={preferencesOn}
                onChange={(e) => setPreferencesOn(e.target.checked)}
                className="h-4 w-4 accent-primary cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 py-2.5 cursor-pointer">
              <div>
                <div className="font-medium text-foreground">Performance</div>
                <div className="text-[11px] text-muted-foreground">Anonymous latency &amp; reliability metrics</div>
              </div>
              <input
                type="checkbox"
                checked={analyticsOn}
                onChange={(e) => setAnalyticsOn(e.target.checked)}
                className="h-4 w-4 accent-primary cursor-pointer"
              />
            </label>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setShowCustomize((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer mr-auto"
          >
            <SlidersHorizontal className="h-3 w-3" />
            {showCustomize ? "Hide" : "Customize"}
          </button>

          {showCustomize ? (
            <button
              type="button"
              onClick={() => persistChoice(preferencesOn, analyticsOn)}
              className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer"
            >
              Save choices
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => persistChoice(false, false)}
                className="rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                Essential only
              </button>
              <button
                type="button"
                onClick={() => persistChoice(true, true)}
                className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer"
              >
                Accept all
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
