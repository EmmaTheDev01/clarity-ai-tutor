import { createFileRoute, Link } from "@tanstack/react-router";
import { Card } from "@/components/ui-kit";
import { resetCookieConsent } from "@/components/CookieConsent";
import { toast } from "sonner";

export const Route = createFileRoute("/cookies")({
  head: () => ({
    meta: [
      { title: "Cookie Policy — purelearn.ai" },
      {
        name: "description",
        content:
          "Learn how purelearn.ai (operated by Vigilance Ltd) uses essential cookies, local storage, and preference tokens to power your learning workspace.",
      },
    ],
  }),
  component: CookiesPage,
});

function CookiesPage() {
  const sections = [
    {
      title: "1. What Are Cookies & Local Storage?",
      paragraphs: [
        "Cookies are small text files placed on your device by websites you visit. Alongside standard browser cookies, purelearn.ai (owned and operated by Vigilance Ltd) uses browser localStorage and sessionStorage to keep your study workspace fast, responsive, and available offline.",
        "This Cookie Policy explains what categories of cookies and local storage we use, why we use them, and how you can control or clear them at any time."
      ]
    },
    {
      title: "2. Strictly Necessary (Essential) Cookies",
      importantNote:
        "IMPORTANT ESSENTIAL STORAGE NOTICE: STRICTLY NECESSARY COOKIES AND AUTHENTICATION TOKENS ARE REQUIRED FOR PURELEARN.AI TO OPERATE SECURELY AND CANNOT BE DISABLED WHILE SIGNED IN.",
      paragraphs: [
        "These cookies and storage entries are required to authenticate your account via Supabase Auth, protect your session against unauthorized access and cross-site request forgery, remember your cookie consent choice, and deliver core workspace functionality.",
        "Without essential storage, core features such as signing in, opening your study materials, saving notes, and submitting quizzes cannot function."
      ]
    },
    {
      title: "3. Preference & Accessibility Cookies",
      paragraphs: [
        "Preference storage remembers choices you make so you do not have to reconfigure PureLearn on every visit. This includes your visual theme (Light, Dark, or Low-Light), Cognitive Diversity reading profile (Standard, ADHD Bionic Reading, or Dyslexia Support), interface scaling, and locally detected currency/exchange-rate cache.",
        "These values remain strictly on your device and are never shared with advertising networks."
      ]
    },
    {
      title: "4. Offline Cache & Performance Storage",
      paragraphs: [
        "To keep your workspace fast and enable offline reading when your internet connection drops, purelearn.ai caches recently opened study materials, flashcards, and non-sensitive UI metadata in your browser's localStorage with short automatic expiration times.",
        "Signing out from your profile menu or Settings → Danger Zone clears your active authentication session and local workspace caches."
      ]
    },
    {
      title: "5. No Advertising or Cross-Site Tracking Cookies",
      importantNote:
        "IMPORTANT TRACKING NOTICE: PURELEARN.AI DOES NOT DEPLOY THIRD-PARTY ADVERTISING COOKIES, RETARGETING PIXELS, OR CROSS-SITE BEHAVIORAL TRACKERS.",
      paragraphs: [
        "We do not monetize student or educator attention through ad networks. Any operational telemetry we record is limited to platform reliability, API latency monitoring, and error diagnostics."
      ]
    },
    {
      title: "6. Managing or Revoking Your Cookie Choices",
      paragraphs: [
        "You can update your cookie preferences at any time by clicking the 'Manage Cookie Preferences' button below to reopen the consent prompt, or by clearing cookies and site data directly through your browser settings (Chrome, Safari, Firefox, or Edge).",
        "Please note that blocking strictly necessary storage in your browser may prevent you from staying signed into your purelearn.ai workspace."
      ]
    },
    {
      title: "7. Data Controller & Legal Compliance",
      importantNote:
        "IMPORTANT COMPLIANCE NOTICE: PURELEARN.AI IS OPERATED BY VIGILANCE LTD, AN AUTHORIZED DATA CONTROLLER REGULATED BY THE DATA PROTECTION OFFICE (DPO / NCSA) UNDER LAW NO. 058/2021 OF 13/10/2021 RELATING TO THE PROTECTION OF PERSONAL DATA AND PRIVACY, AS WELL AS THE EU GDPR AND EPRIVACY DIRECTIVE WHERE APPLICABLE.",
      paragraphs: [
        "For questions about our use of cookies or to exercise your data protection rights, please review our Privacy Policy and GDPR Compliance page or contact our Data Protection Officer at privacy@purelearn.ai."
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Header */}
      <header className="bg-background/85 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Link to="/" className="text-xl font-bold tracking-wider text-foreground flex items-center gap-2 font-serif">
            <img src="/logo.png" alt="purelearn.ai Logo" className="h-9 w-auto sm:h-11" />
          </Link>
          <Link to="/auth/sign-in" className="text-sm font-semibold px-4 py-2 rounded-full border border-border hover:bg-muted transition">
            Sign In
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h1 className="text-4xl font-black tracking-tight sm:text-5xl bg-gradient-to-r from-foreground via-foreground/90 to-primary bg-clip-text text-transparent">
            Cookie Policy
          </h1>
          <p className="mt-4 text-sm text-muted-foreground leading-relaxed">
            How purelearn.ai uses cookies and browser storage to keep your workspace secure and personalized.
          </p>
        </div>

        <p className="mb-10 text-xs font-semibold tracking-wide text-foreground leading-relaxed uppercase">
          IMPORTANT COOKIE NOTICE: PURELEARN.AI (OPERATED BY VIGILANCE LTD) USES STRICTLY NECESSARY COOKIES FOR AUTHENTICATION AND SECURITY, PLUS OPTIONAL PREFERENCE STORAGE FOR ACCESSIBILITY MODES AND LOCAL CURRENCY. WE NEVER USE THIRD-PARTY ADVERTISING OR CROSS-SITE TRACKING COOKIES.
        </p>

        <div className="space-y-8">
          {sections.map((sec, idx) => (
            <Card key={idx} className="p-8 bg-elevated/10 border border-border/50 rounded-2xl space-y-4">
              <h3 className="text-base font-bold text-foreground">{sec.title}</h3>
              {"importantNote" in sec && sec.importantNote && (
                <p className="text-xs font-semibold tracking-wide text-foreground leading-relaxed uppercase">
                  {sec.importantNote}
                </p>
              )}
              {sec.paragraphs.map((p, pIdx) => (
                <p key={pIdx} className="text-sm text-muted-foreground leading-relaxed">
                  {p}
                </p>
              ))}
            </Card>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              resetCookieConsent();
              toast.info("Cookie preference dialog reopened.");
            }}
            className="rounded-full bg-primary px-6 py-2.5 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer"
          >
            Manage Cookie Preferences
          </button>
          <Link
            to="/privacy"
            className="rounded-full border border-border bg-background px-5 py-2.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
          >
            Read Privacy Policy
          </Link>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/80 bg-background/50">
        <div className="mx-auto max-w-3xl px-6 py-8 flex flex-col items-center justify-center gap-4 text-center text-sm text-muted-foreground">
          <img src="/logo.png" alt="purelearn.ai Logo" className="h-10 w-auto sm:h-12 opacity-70 hover:opacity-100 transition-opacity" />
          <p>© {new Date().getFullYear()} purelearn.ai · Vigilance Ltd. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
