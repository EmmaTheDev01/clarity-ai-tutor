import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Calendar, Check, Loader2, Video } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

export const Route = createFileRoute("/request-demo")({
  head: () => ({ meta: [{ title: "Request a Demo — Purelearn.ai" }] }),
  component: RequestDemoPage,
});

const HIGHLIGHTS = [
  "Choose your preferred date & time slot (30-min Google Meet)",
  "Walkthrough of Socratic AI tutoring, dynamic quizzes & audio notes",
  "Educator verification, cohort controls, and institutional pricing",
];

const TIME_SLOTS = [
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
];

function getTomorrowDateStr(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function RequestDemoPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [role, setRole] = useState("Student");
  const [studentCount, setStudentCount] = useState("50-200");
  const isStudent = role === "Student";
  const [preferredDate, setPreferredDate] = useState(getTomorrowDateStr);
  const [preferredTime, setPreferredTime] = useState("10:00");
  const [useCase, setUseCase] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [bookingResult, setBookingResult] = useState<{
    meetUrl: string | null;
    addToCalendarUrl: string | null;
  }>({ meetUrl: null, addToCalendarUrl: null });

  const localTimeZone =
    typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !organization.trim()) {
      toast.error("Please fill in your name, email, and organization.");
      return;
    }

    const combinedDateTime = preferredDate
      ? new Date(`${preferredDate}T${preferredTime}:00`)
      : new Date(Date.now() + 24 * 60 * 60 * 1000);
    const startIso = Number.isNaN(combinedDateTime.getTime())
      ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      : combinedDateTime.toISOString();

    setIsSubmitting(true);
    try {
      // 1. Save demo request to Supabase (matches public.demo_requests schema)
      const { error: dbError } = await supabase.from("demo_requests").insert({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        organization: organization.trim(),
        role,
        team_size: isStudent ? "1 (Individual)" : studentCount,
        preferred_date: `${preferredDate} ${preferredTime} (${localTimeZone})`,
        use_case: useCase.trim() || null,
        status: "pending",
      });

      if (dbError) {
        console.error("Supabase demo_requests insert error:", dbError);
        throw new Error(dbError.message || "Could not save demo request to database.");
      }

      // 2. Dispatch email to emmanhabumugisha@gmail.com + optional Google Meet/Calendar event (non-blocking)
      let meetUrl: string | null = null;
      let addToCalendarUrl: string | null = null;
      try {
        const res = await fetch("/api/demo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            organization: organization.trim(),
            role,
            studentCount: isStudent ? "1 (Individual)" : studentCount,
            startIso,
            timeZone: localTimeZone,
            useCase: useCase.trim(),
          }),
        });
        const data = await res.json().catch(() => ({}));
        meetUrl = data?.meetUrl || null;
        addToCalendarUrl = data?.addToCalendarUrl || null;
      } catch (apiErr) {
        console.warn("Non-fatal /api/demo dispatch warning (request already saved in DB):", apiErr);
      }

      setBookingResult({ meetUrl, addToCalendarUrl });
      setIsSubmitted(true);
      toast.success(
        meetUrl
          ? "Demo scheduled with Google Meet & Calendar!"
          : "Demo request saved! We'll confirm your slot shortly.",
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to submit demo request. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col antialiased">
      {/* Minimal Header */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link to="/" className="flex items-center">
            <img src="/logo.png" alt="Purelearn.ai" className="h-9 w-auto sm:h-10" />
          </Link>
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

      {/* Main Content */}
      <main className="flex-1 flex items-center py-14 sm:py-20">
        <div className="mx-auto w-full max-w-5xl px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Left Column: Minimal Context */}
            <div className="lg:col-span-5 lg:pt-4 space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  Live Demo
                </p>
                <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-foreground leading-tight">
                  See PureLearn in action.
                </h1>
                <p className="mt-4 text-sm sm:text-base text-muted-foreground leading-relaxed">
                  Pick a date and time that works for you. We&apos;ll send a Google Calendar invite and Meet link straight to your inbox.
                </p>
              </div>

              <ul className="space-y-3 pt-2">
                {HIGHLIGHTS.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                    <Check className="h-4 w-4 text-foreground shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <p className="text-xs text-muted-foreground pt-2">
                Have a quick question instead?{" "}
                <Link to="/contact" className="text-foreground underline underline-offset-4 hover:opacity-80">
                  Contact us directly
                </Link>
                .
              </p>
            </div>

            {/* Right Column: Minimal Form */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-border/80 bg-card p-6 sm:p-8">
                {isSubmitted ? (
                  <div className="py-8 text-center space-y-4">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <Check className="h-5 w-5" />
                    </div>
                    <h2 className="text-xl font-semibold text-foreground">
                      {bookingResult.meetUrl ? "Demo Scheduled!" : "Request Received"}
                    </h2>
                    <p className="text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
                      Thanks, <span className="font-medium text-foreground">{name}</span>. Your slot for{" "}
                      <span className="font-medium text-foreground">
                        {preferredDate} at {preferredTime}
                      </span>{" "}
                      ({localTimeZone}) has been sent to our team.
                    </p>

                    <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                      {bookingResult.meetUrl && (
                        <a
                          href={bookingResult.meetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                        >
                          <Video className="h-3.5 w-3.5" />
                          Join Google Meet
                        </a>
                      )}
                      {bookingResult.addToCalendarUrl && (
                        <a
                          href={bookingResult.addToCalendarUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
                        >
                          <Calendar className="h-3.5 w-3.5" />
                          Add to Google Calendar
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setIsSubmitted(false);
                          setName("");
                          setEmail("");
                          setOrganization("");
                          setUseCase("");
                          setBookingResult({ meetUrl: null, addToCalendarUrl: null });
                        }}
                        className="rounded-full border border-border px-5 py-2.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                      >
                        Book another
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="demo-name"
                          className="block text-xs font-medium text-muted-foreground"
                        >
                          Full name *
                        </label>
                        <input
                          id="demo-name"
                          type="text"
                          required
                          placeholder="Dr. Sarah Adeyemi"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-foreground focus:outline-none transition-colors"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="demo-email"
                          className="block text-xs font-medium text-muted-foreground"
                        >
                          Work email *
                        </label>
                        <input
                          id="demo-email"
                          type="email"
                          required
                          placeholder="sarah@university.edu"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-foreground focus:outline-none transition-colors"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="demo-org"
                        className="block text-xs font-medium text-muted-foreground"
                      >
                        Institution or organization *
                      </label>
                      <input
                        id="demo-org"
                        type="text"
                        required
                        placeholder="University / School / Organization"
                        value={organization}
                        onChange={(e) => setOrganization(e.target.value)}
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-foreground focus:outline-none transition-colors"
                      />
                    </div>

                    {/* Availability Date & Time Slot */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="demo-date"
                          className="block text-xs font-medium text-muted-foreground"
                        >
                          Preferred date *
                        </label>
                        <input
                          id="demo-date"
                          type="date"
                          required
                          min={getTomorrowDateStr()}
                          value={preferredDate}
                          onChange={(e) => setPreferredDate(e.target.value)}
                          className="w-full h-10 rounded-xl border border-border bg-background px-3.5 text-sm text-foreground focus:border-foreground focus:outline-none transition-colors"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="demo-time"
                          className="block text-xs font-medium text-muted-foreground"
                        >
                          Time slot ({localTimeZone})
                        </label>
                        <Select value={preferredTime} onValueChange={setPreferredTime}>
                          <SelectTrigger id="demo-time" className="h-10 rounded-xl bg-background">
                            <SelectValue placeholder="Choose time" />
                          </SelectTrigger>
                          <SelectContent>
                            {TIME_SLOTS.map((slot) => (
                              <SelectItem key={slot} value={slot}>
                                {slot} (30 min)
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className={`grid grid-cols-1 ${isStudent ? "" : "sm:grid-cols-2"} gap-4`}>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="demo-role"
                          className="block text-xs font-medium text-muted-foreground"
                        >
                          Role
                        </label>
                        <Select value={role} onValueChange={setRole}>
                          <SelectTrigger id="demo-role" className="h-10 rounded-xl bg-background">
                            <SelectValue placeholder="Select role" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Student">Student</SelectItem>
                            <SelectItem value="Higher Ed Faculty">Higher Ed Faculty</SelectItem>
                            <SelectItem value="School Administrator">School Administrator</SelectItem>
                            <SelectItem value="K-12 Educator">K-12 Educator</SelectItem>
                            <SelectItem value="Corporate Trainer">Corporate Trainer</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {!isStudent && (
                        <div className="space-y-1.5">
                          <label
                            htmlFor="demo-size"
                            className="block text-xs font-medium text-muted-foreground"
                          >
                            Learners
                          </label>
                          <Select value={studentCount} onValueChange={setStudentCount}>
                            <SelectTrigger id="demo-size" className="h-10 rounded-xl bg-background">
                              <SelectValue placeholder="Cohort size" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="1-50">1 – 50</SelectItem>
                              <SelectItem value="50-200">50 – 200</SelectItem>
                              <SelectItem value="200-1000">200 – 1,000</SelectItem>
                              <SelectItem value="1000+">1,000+</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="demo-notes"
                        className="block text-xs font-medium text-muted-foreground"
                      >
                        What would you like to see? (optional)
                      </label>
                      <textarea
                        id="demo-notes"
                        rows={3}
                        placeholder="Courses, subjects, or goals..."
                        value={useCase}
                        onChange={(e) => setUseCase(e.target.value)}
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-foreground focus:outline-none transition-colors resize-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Scheduling...</span>
                        </>
                      ) : (
                        <>
                          <span>Schedule Demo</span>
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-border/70 py-8">
        <div className="mx-auto max-w-6xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} Purelearn.ai. All rights reserved.</span>
          <div className="flex items-center gap-6">
            <Link to="/features" className="hover:text-foreground transition-colors">
              Features
            </Link>
            <Link to="/pricing" className="hover:text-foreground transition-colors">
              Pricing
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
