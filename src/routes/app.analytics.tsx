import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui-kit";
import {
  FileText,
  MessageSquare,
  FileCheck2,
  Calendar,
  Clock,
  History,
  BookOpen,
  Star,
  TrendingUp,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { LearningMaterial, mapMaterialRow } from "@/lib/learning-materials";
import { useTheme } from "@/hooks/use-theme";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
} from "recharts";

// ─── Helpers ──────────────────────────────────────────────────────────────────
const getStoredItem = (key: string, fallback = "") => {
  if (typeof window === "undefined" || !window.localStorage) return fallback;
  return window.localStorage.getItem(key) ?? fallback;
};

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

const SUBJECT_COLOURS = [
  "var(--primary)",
  "color-mix(in oklab, var(--primary) 72%, var(--background))",
  "color-mix(in oklab, var(--primary) 50%, var(--background))",
  "color-mix(in oklab, var(--primary) 34%, var(--background))",
  "color-mix(in oklab, var(--muted-foreground) 65%, var(--background))",
  "color-mix(in oklab, var(--muted-foreground) 42%, var(--background))",
  "var(--border)",
];

interface AnalyticsStat {
  label: string;
  value: string;
  trend: string;
  icon: typeof FileText;
}

interface WeekDay {
  day: string;
  date: string;
  queries: number;
  hours: number;
}

interface SubjectSlice {
  name: string;
  value: number;
  color: string;
  percent?: number;
}

interface Milestone {
  title: string;
  subtitle: string;
  time: string;
  icon: typeof FileText;
}

export const Route = createFileRoute("/app/analytics")({
  head: () => ({ meta: [{ title: "Analytics — tutor.vigilance.rw" }] }),
  component: AnalyticsPage,
});

// ─── Custom Tooltips ──────────────────────────────────────────────────────────
function StudyTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const itemPayload = item?.payload || {};
  const day = itemPayload.day || "Day";
  const date = itemPayload.date || "";
  const hours = Number(item?.value ?? itemPayload.hours ?? 0);
  const queries = Number(itemPayload.queries ?? 0);

  return (
    <div className="rounded-xl border border-border bg-popover/95 text-popover-foreground backdrop-blur px-3 py-2 shadow-xl text-xs ring-1 ring-border/40 animate-fade-in">
      <p className="font-bold text-foreground">{day}{date ? ` · ${date}` : ""}</p>
      <p className="text-muted-foreground mt-0.5">{isNaN(hours) ? "0.0" : hours.toFixed(1)} hrs studied</p>
      <p className="text-muted-foreground">{queries} interactions logged</p>
    </div>
  );
}

function SubjectTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const slicePayload = item?.payload || {};
  const name = item?.name || slicePayload.name || "Subject";
  const value = Number(item?.value ?? slicePayload.value ?? 0);

  // Safely compute or retrieve percentage
  let pct: number | null = null;
  if (typeof slicePayload.percent === "number" && !isNaN(slicePayload.percent)) {
    pct = slicePayload.percent;
  } else if (typeof item?.percent === "number" && !isNaN(item.percent)) {
    pct = Math.round(item.percent * (item.percent <= 1 ? 100 : 1));
  }

  return (
    <div className="rounded-xl border border-border bg-popover/95 text-popover-foreground backdrop-blur px-3 py-2 shadow-xl text-xs ring-1 ring-border/40 animate-fade-in">
      <p className="font-bold text-foreground">{name}</p>
      <p className="text-muted-foreground mt-0.5">
        {value} item{value !== 1 ? "s" : ""}
        {pct !== null ? ` · ${pct}%` : ""}
      </p>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
function AnalyticsPage() {
  const navigate = useNavigate();
  const sessionStartRef = useRef<string>(new Date().toISOString());

  // Dynamic Theme Integration for Chart Visuals
  const { theme } = useTheme();
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  const [isLowLightTheme, setIsLowLightTheme] = useState(false);

  useEffect(() => {
    const updateThemeState = () => {
      if (typeof document === "undefined") return;
      const root = document.documentElement;
      setIsDarkTheme(root.classList.contains("dark"));
      setIsLowLightTheme(root.classList.contains("low-light"));
    };
    updateThemeState();

    const observer = new MutationObserver(updateThemeState);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [theme]);

  const chartColors = {
    grid: isDarkTheme
      ? isLowLightTheme
        ? "oklch(0.26 0.022 74)"
        : "oklch(0.24 0.01 260)"
      : isLowLightTheme
        ? "oklch(0.85 0.035 78)"
        : "oklch(0.91 0.005 260)",
    axisText: isDarkTheme
      ? isLowLightTheme
        ? "oklch(0.64 0.026 78)"
        : "oklch(0.62 0.01 260)"
      : isLowLightTheme
        ? "oklch(0.45 0.035 65)"
        : "oklch(0.44 0.02 260)",
    cursorFill: isDarkTheme
      ? isLowLightTheme
        ? "rgba(255, 210, 140, 0.07)"
        : "rgba(255, 255, 255, 0.06)"
      : isLowLightTheme
        ? "rgba(120, 85, 40, 0.06)"
        : "rgba(0, 0, 0, 0.04)",
    getBarFill: (hours: number, isPeak: boolean) => {
      if (hours <= 0) {
        return isDarkTheme
          ? isLowLightTheme
            ? "oklch(0.23 0.02 74)"
            : "oklch(0.22 0.01 260)"
          : isLowLightTheme
            ? "oklch(0.89 0.03 78)"
            : "oklch(0.92 0.005 260)";
      }
      if (isPeak) {
        return isDarkTheme
          ? isLowLightTheme
            ? "oklch(0.86 0.05 72)"
            : "oklch(0.93 0 0)"
          : isLowLightTheme
            ? "oklch(0.24 0.035 58)"
            : "oklch(0.21 0.02 260)";
      }
      return isDarkTheme
        ? isLowLightTheme
          ? "oklch(0.58 0.035 74)"
          : "oklch(0.60 0.01 260)"
        : isLowLightTheme
          ? "oklch(0.50 0.04 65)"
          : "oklch(0.50 0.02 260)";
    },
  };

  useEffect(() => {
    const check = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) navigate({ to: "/auth/sign-in" as any });
    };
    check();
  }, []);

  // Log study session start / end
  useEffect(() => {
    const log = async (actionType: string, extra?: object) => {
      try {
        const { data: u } = await supabase.auth.getUser();
        if (u?.user) {
          await supabase.from("user_logs").insert({
            user_id: u.user.id,
            action_type: actionType,
            details: JSON.stringify({ page: "analytics", ...extra }),
          });
        }
      } catch { /* non-critical */ }
    };
    log("study_session_start");
    sessionStartRef.current = new Date().toISOString();
    return () => {
      const ms = Date.now() - new Date(sessionStartRef.current).getTime();
      log("study_session_end", { duration_ms: ms });
    };
  }, []);

  const [stats, setStats] = useState<AnalyticsStat[]>([
    { label: "Materials", value: "0", trend: "No materials uploaded yet", icon: FileText },
    { label: "Chat sessions", value: "0", trend: "No chat activity yet", icon: MessageSquare },
    { label: "Quizzes taken", value: "0", trend: "No quiz attempts yet", icon: FileCheck2 },
    { label: "Accumulated Score", value: "0 XP", trend: "No score data available", icon: Calendar },
  ]);

  const [weeklyData, setWeeklyData] = useState<WeekDay[]>([]);
  const [subjectData, setSubjectData] = useState<SubjectSlice[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [materialsList, setMaterialsList] = useState<LearningMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalHours, setTotalHours] = useState(0);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const { data: userData } = await supabase.auth.getUser();
        if (!userData?.user) return;
        const userId = userData.user.id;

        // ── Core stats
        const [
          { count: materialsCount },
          { count: sessionsCount },
          { count: quizzesCount },
        ] = await Promise.all([
          supabase.from("materials").select("*", { count: "exact", head: true }).eq("uploaded_by", userId),
          supabase.from("chat_sessions").select("*", { count: "exact", head: true }).eq("student_id", userId),
          supabase.from("quiz_attempts").select("*", { count: "exact", head: true }).eq("student_id", userId),
          supabase.from("student_profiles").select("xp, streak").eq("student_id", userId).maybeSingle(),
        ]);

        const stdProfData = (await supabase.from("student_profiles").select("xp, streak").eq("student_id", userId).maybeSingle()).data;
        const dbXp = stdProfData?.xp;
        const loadedXp = typeof dbXp === "number" ? dbXp : Number(getStoredItem("student_xp", "0"));
        const xpValue = Number.isFinite(loadedXp) ? loadedXp : 0;
        const streakDays = Number(stdProfData?.streak || 0);

        setStats([
          {
            label: "Materials",
            value: String(materialsCount || 0),
            trend: materialsCount ? `${materialsCount} materials uploaded` : "No materials uploaded yet",
            icon: FileText,
          },
          {
            label: "Chat sessions",
            value: String(sessionsCount || 0),
            trend: sessionsCount ? `${sessionsCount} sessions recorded` : "No chat activity yet",
            icon: MessageSquare,
          },
          {
            label: "Quizzes taken",
            value: String(quizzesCount || 0),
            trend: quizzesCount ? `${quizzesCount} quiz attempts recorded` : "No quiz attempts yet",
            icon: FileCheck2,
          },
          {
            label: "Accumulated Score",
            value: `${xpValue} XP`,
            trend: xpValue ? `Active streak: ${streakDays} days` : "No score data available",
            icon: Calendar,
          },
        ]);

        // ── Weekly Study Time from user_logs (last 7 days)
        const since = daysAgo(6);
        const { data: logsRaw } = await supabase
          .from("user_logs")
          .select("action_type, created_at")
          .eq("user_id", userId)
          .gte("created_at", since)
          .order("created_at", { ascending: true });

        const buckets: Record<string, number> = {};
        const dayMeta: Record<string, { label: string; date: string }> = {};
        for (let i = 6; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const key = d.toISOString().substring(0, 10);
          buckets[key] = 0;
          dayMeta[key] = {
            label: DAY_LABELS[d.getDay()],
            date: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          };
        }

        const COUNTED_ACTIONS = new Set([
          "chat_query_submitted",
          "study_session_start",
          "note_created",
          "note_starred",
        ]);

        for (const log of logsRaw || []) {
          const day = (log.created_at as string).substring(0, 10);
          if (day in buckets && COUNTED_ACTIONS.has(log.action_type)) {
            buckets[day]++;
          }
        }

        const weekRows: WeekDay[] = Object.entries(buckets).map(([date, count]) => ({
          day: dayMeta[date].label,
          date: dayMeta[date].date,
          queries: count,
          hours: Math.round(count * 0.25 * 10) / 10,
        }));

        const total = weekRows.reduce((s, r) => s + r.hours, 0);
        setTotalHours(Math.round(total * 10) / 10);

        setWeeklyData(weekRows);

        // ── Subject Focus from materials
        const { data: mats } = await supabase
          .from("materials")
          .select("type")
          .eq("uploaded_by", userId);

        const typeMap: Record<string, number> = {};
        for (const m of mats || []) {
          const key = m.type || "Other";
          typeMap[key] = (typeMap[key] || 0) + 1;
        }

        const sorted = Object.entries(typeMap)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 7);

        const totalMaterials = sorted.reduce((sum, [, val]) => sum + val, 0);

        setSubjectData(
          sorted.map(([name, value], i) => ({
            name,
            value,
            percent: totalMaterials > 0 ? Math.round((value / totalMaterials) * 100) : 0,
            color: SUBJECT_COLOURS[i % SUBJECT_COLOURS.length],
          }))
        );

        // ── Recent Milestones from user_logs
        const { data: recentLogs } = await supabase
          .from("user_logs")
          .select("action_type, details, created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(12);

        const milestoneMap: Record<string, { icon: typeof FileText; title: string }> = {
          chat_query_submitted: { icon: MessageSquare, title: "Chat query sent" },
          note_created: { icon: BookOpen, title: "Note created" },
          note_starred: { icon: Star, title: "Note starred" },
          user_login: { icon: TrendingUp, title: "Signed in" },
          study_session_start: { icon: Clock, title: "Study session started" },
          study_session_end: { icon: History, title: "Study session ended" },
        };

        const mapped: Milestone[] = (recentLogs || []).map((log) => {
          const meta = milestoneMap[log.action_type] ?? {
            icon: FileText,
            title: (log.action_type as string).replace(/_/g, " "),
          };
          let rawDetails = "";
          try {
            const p = JSON.parse(log.details as string);
            rawDetails = p?.page ? `Page: ${p.page}` : JSON.stringify(p).substring(0, 60);
          } catch {
            rawDetails = ((log.details as string) || "").substring(0, 60);
          }
          const ts = new Date(log.created_at as string);
          return {
            title: meta.title,
            subtitle: rawDetails,
            time: ts.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
            icon: meta.icon,
          };
        });

        // ── Materials list
        const { data: dbMatsList } = await supabase
          .from("materials")
          .select("*")
          .eq("uploaded_by", userId)
          .order("created_at", { ascending: false });
        if (dbMatsList) {
          setMaterialsList(dbMatsList.map(mapMaterialRow));
        }

        setMilestones(mapped);
      } catch (err) {
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, []);

  const maxHours = Math.max(...weeklyData.map((d) => d.hours), 0.1);

  return (
    <AppShell title="Learning Analytics">
      <div className="space-y-6">

        {/* ── Core Stats ─────────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s) => (
            <Card key={s.label} className="p-5 flex flex-col justify-between border border-border bg-background">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{s.label}</p>
                  <h3 className="mt-1 text-2xl font-bold text-foreground tracking-tight">
                    {loading ? <span className="animate-pulse text-muted-foreground/40">—</span> : s.value}
                  </h3>
                </div>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-elevated/70 text-foreground">
                  <s.icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-[11px] text-muted-foreground border-t border-border/40 pt-2.5">{s.trend}</p>
            </Card>
          ))}
        </div>

        {/* ── Charts Row ─────────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">

          {/* Weekly Study Time — Bar Chart */}
          <Card className="lg:col-span-8 p-6 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Weekly Study Time</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Hours logged studying across all documents</p>
              </div>
              {!loading && totalHours > 0 && (
                <div className="shrink-0 text-right">
                  <p className="text-xl font-bold text-foreground">{totalHours}h</p>
                  <p className="text-[10px] text-muted-foreground">this week</p>
                </div>
              )}
            </div>

            {loading ? (
              <div className="h-52 flex items-center justify-center">
                <div className="h-5 w-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              </div>
            ) : weeklyData.every((d) => d.hours === 0) ? (
              <div className="h-52 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 text-center gap-2 px-4">
                <TrendingUp className="h-6 w-6 text-muted-foreground/35" />
                <p className="text-sm font-medium text-foreground">Weekly study activity will appear once you begin tracking sessions.</p>
                <p className="text-[11px] text-muted-foreground">Chat sessions and material interactions are automatically tracked.</p>
              </div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={weeklyData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }} barCategoryGap="32%">
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartColors.grid} />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 11, fill: chartColors.axisText }}
                      axisLine={{ stroke: chartColors.grid }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: chartColors.axisText }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => `${v}h`}
                      domain={[0, Math.max(2, Math.ceil(maxHours * 1.25))]}
                    />
                    <Tooltip
                      content={<StudyTooltip />}
                      cursor={{ fill: chartColors.cursorFill, radius: 6 }}
                      contentStyle={{ backgroundColor: "transparent", border: "none", padding: 0 }}
                      wrapperStyle={{ outline: "none" }}
                    />
                    <Bar dataKey="hours" radius={[6, 6, 0, 0]} maxBarSize={44}>
                      {weeklyData.map((entry, i) => {
                        const isPeak = maxHours > 0 && entry.hours >= maxHours * 0.85;
                        return (
                          <Cell
                            key={i}
                            className="transition-all duration-200 hover:opacity-80 cursor-pointer"
                            fill={chartColors.getBarFill(entry.hours, isPeak)}
                          />
                        );
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <div className="flex justify-between px-1 -mt-1">
                  {weeklyData.map((d) => (
                    <div key={d.date} className="flex-1 text-center">
                      <p className="text-[9px] text-muted-foreground">{d.date}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>

          {/* Subject Focus — Donut Pie Chart */}
          <Card className="lg:col-span-4 p-6 flex flex-col gap-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Subject Focus</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Distribution of reading and active chat queries</p>
            </div>

            {loading ? (
              <div className="flex-1 flex items-center justify-center h-48">
                <div className="h-5 w-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              </div>
            ) : subjectData.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center h-48 rounded-xl border border-dashed border-border bg-background text-center gap-2 px-4">
                <BookOpen className="h-6 w-6 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">Subject distribution will appear as you upload materials.</p>
              </div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie
                      data={subjectData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={3}
                      dataKey="value"
                      animationBegin={0}
                      animationDuration={700}
                    >
                      {subjectData.map((entry, i) => (
                        <Cell
                          key={i}
                          fill={entry.color}
                          stroke="transparent"
                          className="transition-all duration-200 hover:opacity-80 cursor-pointer"
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      content={<SubjectTooltip />}
                      contentStyle={{ backgroundColor: "transparent", border: "none", padding: 0 }}
                      wrapperStyle={{ outline: "none" }}
                    />
                  </PieChart>
                </ResponsiveContainer>

                <div className="space-y-2">
                  {subjectData.map((s) => {
                    const total = subjectData.reduce((acc, x) => acc + x.value, 0);
                    const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
                    return (
                      <div key={s.name} className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                        <span className="truncate text-[11px] font-medium text-foreground flex-1">{s.name}</span>
                        <span className="shrink-0 text-[11px] font-semibold text-muted-foreground">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </Card>
        </div>

        {/* ── Performance & Confidence Correlation ───────────────────────── */}
        <Card className="p-6">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5 border-b border-border/50 pb-3">
            <TrendingUp className="h-4 w-4 text-foreground" />
            Performance &amp; Confidence Correlation Analysis
          </h3>
          <p className="text-xs text-muted-foreground mt-2 mb-5">
            Correlating quiz scores with your self-rated confidence (Scale 1–5) to identify
            emotional barriers and cognitive blind spots.
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[
              { title: "Insights", detail: "Your analytics appear here as the system collects learning activity from your materials, quizzes, and chat sessions." },
              { title: "Study Time", detail: totalHours > 0 ? `${totalHours} hours logged this week via chat sessions and document interactions.` : "No study time logged this week. Start a chat session to begin tracking." },
              { title: "Subjects", detail: subjectData.length > 0 ? `Top subject: "${subjectData[0].name}" with ${subjectData[0].value} material${subjectData[0].value !== 1 ? "s" : ""}.` : "Upload materials to see subject distribution." },
              { title: "Activity", detail: milestones.length > 0 ? `Last activity: "${milestones[0]?.title}" at ${milestones[0]?.time}.` : "No recent activity logged yet." },
            ].map((card) => (
              <div key={card.title} className="rounded-lg border border-border bg-background p-4">
                <span className="rounded bg-border/60 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{card.title}</span>
                <p className="mt-3 text-sm font-semibold text-foreground">{card.detail}</p>
              </div>
            ))}
          </div>
        </Card>

        {/* ── Recent Learning Milestones ──────────────────────────────────── */}
        <Card className="p-6">
          <div className="flex items-center gap-2 border-b border-border/50 pb-3">
            <History className="h-4 w-4 text-muted-foreground" />
            <div>
              <h3 className="text-sm font-semibold text-foreground">Recent Learning Milestones</h3>
              <p className="text-xs text-muted-foreground">Historical records of your study activity</p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-start gap-4 animate-pulse">
                  <div className="h-8 w-8 shrink-0 rounded-lg bg-border/50" />
                  <div className="flex-1 space-y-1.5 py-1">
                    <div className="h-3 w-1/3 rounded bg-border/50" />
                    <div className="h-2.5 w-2/3 rounded bg-border/30" />
                  </div>
                </div>
              ))
            ) : milestones.length > 0 ? (
              milestones.map((m, i) => (
                <div key={i} className="flex items-start gap-4 group">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-elevated/40 group-hover:bg-elevated transition">
                    <m.icon className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className={`min-w-0 flex-1 pb-3 ${i < milestones.length - 1 ? "border-b border-border/30" : ""}`}>
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-foreground truncate capitalize">{m.title}</h4>
                      <span className="text-[10px] text-muted-foreground shrink-0">{m.time}</span>
                    </div>
                    {m.subtitle && (
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{m.subtitle}</p>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-border bg-background p-6 text-sm text-muted-foreground text-center">
                Recent milestones will show up here once you complete quizzes and study sessions.
              </div>
            )}
          </div>
        </Card>
        {/* ── Your Study Materials ─────────────────────────────────────────── */}
        <Card className="p-6">
          <div className="flex items-center gap-2 border-b border-border/50 pb-3">
            <FileText className="h-4 w-4 text-muted-foreground" />
            <div>
              <h3 className="text-sm font-semibold text-foreground">Your Study Materials</h3>
              <p className="text-xs text-muted-foreground">List of reading materials, links, and documents uploaded to Clarity</p>
            </div>
          </div>

          <div className="mt-5">
            {loading ? (
              <div className="flex items-center justify-center py-6">
                <div className="h-5 w-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              </div>
            ) : materialsList.length > 0 ? (
              <div className="overflow-x-auto hide-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden materials-container">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border/60 text-muted-foreground">
                      <th className="py-2.5 font-semibold">Title</th>
                      <th className="py-2.5 font-semibold">Type</th>
                      <th className="py-2.5 font-semibold">Size / Source</th>
                      <th className="py-2.5 font-semibold text-right">Uploaded</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {materialsList.map((m) => {
                      const Icon = m.icon || FileText;
                      return (
                        <tr key={m.id} className="hover:bg-muted/30 transition-colors">
                          <td className="py-2.5 font-medium text-foreground flex items-center gap-2 max-w-[320px] min-w-0">
                            <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <span className="break-words whitespace-normal leading-snug" title={m.title}>{m.title}</span>
                          </td>
                          <td className="py-2.5 text-muted-foreground">{m.type}</td>
                          <td className="py-2.5 text-muted-foreground max-w-[150px] truncate">{m.size}</td>
                          <td className="py-2.5 text-muted-foreground text-right">{m.updated}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-background p-6 text-sm text-muted-foreground text-center">
                No materials uploaded yet. Upload materials in the library or chat workspace to see them here.
              </div>
            )}
          </div>
        </Card>

      </div>
    </AppShell>
  );
}
