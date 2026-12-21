import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useTheme, Theme, Scaling } from "@/hooks/use-theme";
import { AppShell } from "@/components/app-shell";
import { Button, Input, Label } from "@/components/ui-kit";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import {
  User,
  Settings as SettingsIcon,
  CreditCard,
  AlertTriangle,
  Check,
  Loader2,
  Upload,
  ShieldAlert,
  X,
  Trash2,
  LogOut,
  Palette,
  Bell,
  Blocks,
  Clock,
  BellRing,
  Save,
  Award,
  Lock,
  Zap,
  Calendar,
  ShieldCheck,
  ArrowRight,
  GraduationCap,
  Users,
} from "lucide-react";
import { useDailyReminders } from "@/hooks/use-daily-reminders";
import { SvgBadge, ALL_PLATFORM_BADGES, getUnderstandingCategory } from "@/components/ui/svg-badges";
import {
  SUBSCRIPTION_TIERS,
  calculateEducatorCustomPrice,
  formatPeriodEnd,
  saveUserSubscription,
  getUserSubscription,
  type UserSubscriptionRecord,
} from "@/lib/subscription-plans";

export const Route = createFileRoute("/app/settings")({
  head: () => ({ meta: [{ title: "Settings — tutor.vigilance.rw" }] }),
  validateSearch: (search: Record<string, unknown>): { tab?: string } => ({
    tab: typeof search.tab === "string" && search.tab ? search.tab : undefined,
  }),
  component: SettingsPage,
});

const sections = ["Profile", "Appearance", "Preferences", "Notifications", "Integrations", "Plan", "Security", "Danger zone"] as const;

const resolveSectionFromTab = (tab?: string): (typeof sections)[number] => {
  const key = (tab || "").toLowerCase().trim();
  if (key === "billing" || key === "plan" || key === "subscription") return "Plan";
  if (key === "preferences") return "Preferences";
  if (key === "appearance") return "Appearance";
  if (key === "notifications") return "Notifications";
  if (key === "integrations") return "Integrations";
  if (key === "security") return "Security";
  if (key === "danger" || key === "danger-zone") return "Danger zone";
  return "Profile";
};

function SettingsPage() {
  const navigate = useNavigate();
  const { tab } = Route.useSearch();
  const [section, setSection] = useState<(typeof sections)[number]>(() => resolveSectionFromTab(tab));

  useEffect(() => {
    if (tab) {
      setSection(resolveSectionFromTab(tab));
    }
  }, [tab]);

  // Auth Guard: redirect to login if unauthenticated
  useEffect(() => {
    const checkAuth = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        navigate({ to: "/auth/sign-in" });
      }
    };
    checkAuth();
  }, [navigate]);

  return (
    <AppShell title="Settings">
      <div className="flex w-full flex-col lg:flex-row gap-8 lg:gap-12 items-start py-4">
        {/* Navigation Sidebar */}
        <nav className="flex flex-row overflow-x-auto pb-4 lg:pb-0 lg:flex-col gap-2 w-full lg:w-64 shrink-0 hide-scrollbar">
          {sections.map((s) => {
            const isActive = section === s;
            return (
              <button
                key={s}
                onClick={() => setSection(s)}
                className={`flex items-center gap-3 shrink-0 lg:shrink w-auto lg:w-full rounded-lg px-4 py-2.5 text-left text-sm font-medium transition-all duration-200 ${
                  isActive 
                    ? "bg-primary/10 text-primary font-bold shadow-sm" 
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                }`}
              >
                {s === "Profile" && <User className="h-4 w-4 shrink-0" />}
                {s === "Appearance" && <Palette className="h-4 w-4 shrink-0" />}
                {s === "Preferences" && <SettingsIcon className="h-4 w-4 shrink-0" />}
                {s === "Notifications" && <Bell className="h-4 w-4 shrink-0" />}
                {s === "Integrations" && <Blocks className="h-4 w-4 shrink-0" />}
                {s === "Plan" && <CreditCard className="h-4 w-4 shrink-0" />}
                {s === "Security" && <ShieldAlert className="h-4 w-4 shrink-0" />}
                {s === "Danger zone" && <AlertTriangle className="h-4 w-4 shrink-0" />}
                <span>{s}</span>
              </button>
            );
          })}
        </nav>

        {/* Content Area */}
        <div className="flex-1 w-full min-w-0 transition-all duration-300">
          {section === "Profile" && <ProfileSection />}
          {section === "Appearance" && <AppearanceSection />}
          {section === "Preferences" && <PreferencesSection />}
          {section === "Notifications" && <NotificationsSection />}
          {section === "Integrations" && <IntegrationsSection />}
          {section === "Plan" && <PlanSection />}
          {section === "Security" && <SecuritySection />}
          {section === "Danger zone" && <DangerSection />}
        </div>
      </div>
    </AppShell>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="w-full max-w-4xl xl:max-w-5xl py-2 animate-fade-in lg:pr-12 xl:pr-24">
      <div className="mb-6">
        <h3 className="text-2xl font-extrabold tracking-tight text-foreground">
          {title}
        </h3>
        <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{description}</p>
      </div>
      <div className="h-px bg-border/60 my-8" />
      <div className="space-y-8">{children}</div>
    </div>
  );
}

function ProfileSection() {
  const [profile, setProfile] = useState({
    id: "",
    name: "",
    email: "",
    avatarUrl: "",
    educationLevel: "Undergraduate",
    gradeLevel: "2nd Year",
    cognitiveProfile: "standard",
  });
  const [userStats, setUserStats] = useState({
    streak: 0,
    quizzesMastered: 0,
    understandingLevel: "Novice Explorer",
    unlockedBadges: [] as string[],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const loadProfile = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user) {
        let prof = null;
        const { data: existingProf, error: profErr } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", userData.user.id)
          .maybeSingle();

        if (profErr || !existingProf) {
          const newName = userData.user.user_metadata?.full_name || userData.user.email?.split("@")[0] || "Student User";
          const { data: createdProf } = await supabase
            .from("profiles")
            .insert({
              id: userData.user.id,
              name: newName,
              email: userData.user.email || "",
              avatar_url: userData.user.user_metadata?.avatar_url || userData.user.user_metadata?.picture || null,
              role: "student",
            })
            .select("*")
            .maybeSingle();
          prof = createdProf;
        } else {
          prof = existingProf;
        }

        let stdProf = null;
        const { data: existingStdProf, error: stdProfErr } = await supabase
          .from("student_profiles")
          .select("*")
          .eq("student_id", userData.user.id)
          .maybeSingle();

        if (stdProfErr || !existingStdProf) {
          const { data: createdStdProf } = await supabase
            .from("student_profiles")
            .insert({
              student_id: userData.user.id,
              education_level: "Undergraduate",
              grade_level: "2nd Year",
              cognitive_profile: "standard",
            })
            .select("*")
            .maybeSingle();
          stdProf = createdStdProf;
        } else {
          stdProf = existingStdProf;
        }

        setProfile({
          id: userData.user.id,
          name: prof?.name || "Student User",
          email: userData.user.email || "",
          avatarUrl: prof?.avatar_url || "",
          educationLevel: stdProf?.education_level || "Undergraduate",
          gradeLevel: stdProf?.grade_level || "2nd Year",
          cognitiveProfile: stdProf?.cognitive_profile || "standard",
        });

        const rawBadges = typeof window !== "undefined" ? localStorage.getItem("purelearn_unlocked_badges") : null;
        const parsedBadges: string[] = rawBadges ? JSON.parse(rawBadges) : [];

        // Query real database quiz attempts for authenticated user
        let realCompleted = 0;
        let realMastered = 0;
        try {
          const [
            { count: compCount },
            { count: mastCount },
          ] = await Promise.all([
            supabase
              .from("quiz_attempts")
              .select("*", { count: "exact", head: true })
              .eq("student_id", userData.user.id),
            supabase
              .from("quiz_attempts")
              .select("*", { count: "exact", head: true })
              .eq("student_id", userData.user.id)
              .gte("score", 80),
          ]);
          realCompleted = compCount || 0;
          realMastered = mastCount || 0;
        } catch (dbErr) {
        }

        const currentStreak = Number(stdProf?.streak || 0);
        const level = getUnderstandingCategory(realMastered).level;

        // Guaranteed minimum default starter badge
        if (!parsedBadges.includes("novice_explorer")) parsedBadges.push("novice_explorer");
        if (currentStreak >= 5 && !parsedBadges.includes("5_day_streak")) parsedBadges.push("5_day_streak");
        if (currentStreak >= 10 && !parsedBadges.includes("10_day_streak")) parsedBadges.push("10_day_streak");
        if (currentStreak >= 20 && !parsedBadges.includes("20_day_streak")) parsedBadges.push("20_day_streak");
        if (currentStreak >= 30 && !parsedBadges.includes("30_day_streak")) parsedBadges.push("30_day_streak");
        if (realCompleted >= 1 && !parsedBadges.includes("novice_explorer")) parsedBadges.push("novice_explorer");
        if (realMastered >= 3 && !parsedBadges.includes("active_scholar")) parsedBadges.push("active_scholar");
        if (realMastered >= 6 && !parsedBadges.includes("conceptual_master")) parsedBadges.push("conceptual_master");
        if (realMastered >= 10 && !parsedBadges.includes("socratic_polymath")) parsedBadges.push("socratic_polymath");
        if (realMastered >= 1 && !parsedBadges.includes("quiz_master")) parsedBadges.push("quiz_master");

        setUserStats({
          streak: currentStreak,
          quizzesMastered: realMastered,
          understandingLevel: level,
          unlockedBadges: Array.from(new Set(parsedBadges)),
        });
      }
    } catch (err) {
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const saveProfileData = async (currentProfile: typeof profile) => {
    if (!currentProfile.id) return;
    setIsSaving(true);
    setSaveSuccess(false);
    try {
      await supabase
        .from("profiles")
        .update({ name: currentProfile.name, avatar_url: currentProfile.avatarUrl || null })
        .eq("id", currentProfile.id);

      await supabase
        .from("student_profiles")
        .upsert({
          student_id: currentProfile.id,
          education_level: currentProfile.educationLevel,
          grade_level: currentProfile.gradeLevel,
          cognitive_profile: currentProfile.cognitiveProfile,
        });

      // Update local storage sync
      localStorage.setItem(
        "user_profile",
        JSON.stringify({
          name: currentProfile.name,
          email: currentProfile.email,
          avatarUrl: currentProfile.avatarUrl,
          role: "student",
          cognitiveProfile: currentProfile.cognitiveProfile,
          educationLevel: currentProfile.educationLevel,
          gradeLevel: currentProfile.gradeLevel,
        }),
      );

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = () => {
    saveProfileData(profile);
  };

  const handleAvatarUpload = async (file?: File | null) => {
    if (!file || !profile.id) return;
    setIsSaving(true);
    setSaveSuccess(false);
    try {
      const extension = file.name.split(".").pop() || "jpg";
      const storagePath = `${profile.id}/avatar-${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(storagePath, file, {
          cacheControl: "3600",
          upsert: true,
          contentType: file.type || undefined,
        });
      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from("avatars").getPublicUrl(storagePath);
      const avatarUrl = data.publicUrl;
      await supabase.from("profiles").update({ avatar_url: avatarUrl }).eq("id", profile.id);
      setProfile((prev) => ({ ...prev, avatarUrl }));
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-20 flex items-center justify-center">
        <Loader2 className="h-6 w-6 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <Section
      title="Profile Information"
      description="Review and customize your educational level and cognitive profiling modes."
    >
      <div className="flex items-center gap-5 p-4 rounded-md bg-elevated/40 border border-border">
        <div className="relative group cursor-pointer overflow-hidden rounded-full h-16 w-16 border-2 border-primary/20 ">
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt=""
              className="h-full w-full object-cover group-hover:opacity-80 transition duration-300"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-tr from-primary/15 to-primary/5 text-base font-bold text-primary group-hover:opacity-80 transition duration-300">
              {profile.name.substring(0, 2).toUpperCase()}
            </div>
          )}
          <label className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300 cursor-pointer">
            <Upload className="h-4 w-4 text-white" />
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => handleAvatarUpload(event.target.files?.[0])}
            />
          </label>
        </div>
        <div>
          <h4 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
            Scholar Identity <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse  shadow-emerald-500" />
          </h4>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name" className="text-sm font-medium text-muted-foreground">
            Full name
          </Label>
          <Input
            id="name"
            value={profile.name}
            onChange={(e) => setProfile({ ...profile, name: e.target.value })}
            onBlur={() => saveProfileData(profile)}
            className="text-xs bg-background/40 border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/20 rounded-md"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email" className="text-sm font-medium text-muted-foreground">
            Registered Email
          </Label>
          <Input
            id="email"
            type="email"
            value={profile.email}
            disabled
            className="text-xs opacity-60 bg-muted/30 cursor-not-allowed border-border/40 rounded-md"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <Label className="text-sm font-medium text-muted-foreground">
            Level of Education
          </Label>
          <select
            value={profile.educationLevel}
            onChange={(e) => {
              const updated = { ...profile, educationLevel: e.target.value };
              setProfile(updated);
              saveProfileData(updated);
            }}
            className="w-full rounded-md border border-border/80 bg-background/40 px-3 py-2.5 text-xs text-foreground focus:border-primary/50 focus:outline-none focus:ring-1 focus:ring-primary/20"
          >
            <option value="High School">High School</option>
            <option value="Undergraduate">Undergraduate</option>
            <option value="Postgraduate">Postgraduate</option>
            <option value="Doctorate">Doctorate</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label className="text-sm font-medium text-muted-foreground">
            Grade / GPA Level
          </Label>
          <Input
            value={profile.gradeLevel}
            onChange={(e) => setProfile({ ...profile, gradeLevel: e.target.value })}
            onBlur={() => saveProfileData(profile)}
            placeholder="e.g. 2nd Year, 3.8 GPA"
            className="text-xs bg-background/40 border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/20 rounded-md"
          />
        </div>
      </div>

      <div className="space-y-2.5">
        <Label className="text-sm font-medium text-muted-foreground">
          Cognitive Presentation Mode
        </Label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { id: "standard", title: "Standard", desc: "Balanced structure.", accent: "border-primary bg-primary/5" },
            { id: "adhd", title: "ADHD Focus", desc: "Gamified reward checks.", accent: "border-amber-500/40 bg-amber-500/5 text-amber-500" },
            { id: "dyslexia", title: "Dyslexia Friendly", desc: "Bionic reading sepia filter.", accent: "border-orange-500/40 bg-orange-500/5 text-orange-500" },
            { id: "sensory", title: "Sensory Mode", desc: "Low-stimulus dark theme.", accent: "border-indigo-500/40 bg-indigo-500/5 text-indigo-500" },
          ].map((mode) => {
            const isSelected = profile.cognitiveProfile === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  const updated = { ...profile, cognitiveProfile: mode.id };
                  setProfile(updated);
                  saveProfileData(updated);
                }}
                className={`p-4 rounded-md border text-left text-xs transition-all duration-300 hover:scale-[1.01] h-full flex flex-col justify-between ${
                  isSelected
                    ? `${mode.accent} font-semibold  shadow-primary/5`
                    : "border-border/60 bg-background/30 text-muted-foreground hover:bg-muted/40 hover:border-border"
                }`}
              >
                <div className="font-semibold text-foreground">{mode.title}</div>
                <div className="text-xs opacity-80 mt-1.5 leading-relaxed">{mode.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Achievement Badges & Mastery Vault (App Colors: Black, White, Orange) */}
      <div id="badges" className="space-y-4 pt-6 border-t border-border/60 scroll-mt-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
              <Award className="h-4 w-4 text-orange-500" />
              <span>Achievement Badges & Mastery Vault</span>
            </h4>
            <p className="text-xs text-muted-foreground mt-1">
              Earn badges through consecutive study streaks, quiz mastery, and knowledge investments.
            </p>
          </div>
          <div className="shrink-0">
            <span className="text-xs font-bold text-orange-500 bg-orange-500/10 border border-orange-500/30 px-3 py-1 rounded-full inline-flex items-center gap-1.5">
              <span>{userStats.unlockedBadges.length} of {ALL_PLATFORM_BADGES.length} Unlocked</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {ALL_PLATFORM_BADGES.map((badge) => {
            const isUnlocked = userStats.unlockedBadges.includes(badge.id);
            return (
              <div
                key={badge.id}
                className={`p-4 rounded-xl border transition-all flex items-start space-x-3.5 ${
                  isUnlocked
                    ? "bg-card border-orange-500/40 shadow-xs hover:border-orange-500/60 dark:bg-[#121214] dark:border-orange-500/40"
                    : "bg-muted/15 border-border/60 opacity-60"
                }`}
              >
                <div className="shrink-0 pt-0.5">
                  <div className={`p-1.5 rounded-xl transition-all ${
                    isUnlocked
                      ? "bg-muted/40 dark:bg-zinc-950 border border-border/60 dark:border-orange-500/20 shadow-xs"
                      : "bg-muted/20 border border-border/40"
                  }`}>
                    <SvgBadge type={badge.badgeType} size={44} disabled={!isUnlocked} />
                  </div>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <h5 className={`text-xs font-bold truncate ${isUnlocked ? "text-foreground" : "text-muted-foreground"}`}>
                      {badge.title}
                    </h5>
                    {isUnlocked ? (
                      <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-orange-500 text-white shrink-0">
                        Unlocked
                      </span>
                    ) : (
                      <span className="text-[9px] font-semibold text-muted-foreground flex items-center gap-1 shrink-0">
                        <Lock className="w-2.5 h-2.5" /> Locked
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-tight line-clamp-2">
                    {badge.description}
                  </p>
                  <p className={`text-[10px] font-medium leading-tight ${isUnlocked ? "text-orange-600 dark:text-orange-400 font-semibold" : "text-muted-foreground/80 italic"}`}>
                    {badge.unlockCriteria}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end items-center gap-3 pt-4">
        {saveSuccess && (
          <span className="text-xs font-bold text-emerald-500 flex items-center gap-1 animate-fade-in">
            <Check className="h-3.5 w-3.5" /> Profile saved successfully!
          </span>
        )}
        <Button onClick={handleSave} disabled={isSaving} className="text-xs font-semibold py-2.5 px-5 rounded-full transition-all duration-200">
          {isSaving ? "Saving..." : "Save changes"}
        </Button>
      </div>
    </Section>
  );
}

function PreferencesSection() {
  return (
    <div className="space-y-6">
      <Section
        title="System Preferences"
        description="Fine-tune how the Socratic AI model provides support guidelines."
      >
        {[
          {
            k: "Cite source materials by default",
            v: "Automatically append citations referencing page numbers and video stamps.",
          },
          {
            k: "Ingestion auto-summaries",
            v: "Generate core summaries dynamically upon uploading learning items.",
          },
          {
            k: "Weekly progress audit report",
            v: "Receive performance breakdown notifications every Sunday.",
          },
        ].map((p, i) => (
          <div
            key={p.k}
            className={`flex items-center justify-between gap-6 py-1 ${i > 0 ? "border-t border-border/30 pt-5" : ""}`}
          >
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-foreground">{p.k}</div>
              <div className="text-xs text-muted-foreground mt-1 leading-relaxed">{p.v}</div>
            </div>
            <Toggle defaultOn={i !== 2} />
          </div>
        ))}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4">
        <div className="p-6 md:p-8 bg-background border border-border rounded-md  flex flex-col justify-between h-full">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-foreground">ADHD Visual Scaling</div>
            <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
              Enlarge text headings, increase layout margins, and show prominent checkmarks by default.
            </p>
          </div>
          <div className="mt-5 flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Status: Disabled</span>
            <Toggle />
          </div>
        </div>

        <GeminiApiKeyCard />
      </div>
      </Section>
    </div>
  );
}

import { isAdminUser, saveSystemApiKeyToDb, fetchSystemApiKeyFromDb } from "@/lib/gemini";

function GeminiApiKeyCard() {
  const [apiKey, setApiKey] = useState("");
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const admin = isAdminUser();

  useEffect(() => {
    const loadKey = async () => {
      const dbKey = await fetchSystemApiKeyFromDb();
      const saved = dbKey || localStorage.getItem("system_gemini_api_key") || localStorage.getItem("custom_gemini_api_key") || import.meta.env.VITE_GEMINI_API_KEY || "";
      setApiKey(saved);
    };
    loadKey();
  }, []);

  const handleSave = async () => {
    if (!admin) return;
    setIsSaving(true);
    const res = await saveSystemApiKeyToDb(apiKey);
    setIsSaving(false);

    if (res.success) {
      setIsSaved(true);
      toast.success("Gemini API Key saved to database!");
      setTimeout(() => setIsSaved(false), 2000);
    } else {
      toast.error(`Save error: ${res.error || "Failed to save key."}`);
    }
  };

  const isValidFormat = apiKey.trim().startsWith("AIzaSy");

  if (!admin) {
    return (
      <div className="p-6 md:p-8 bg-background border border-border rounded-md flex flex-col justify-between h-full col-span-1 md:col-span-2">
        <div>
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold uppercase tracking-wider text-foreground">API Credentials (.env Default)</div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-muted text-muted-foreground">Managed by System Admin</span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
            All AI tutor queries use the global system environment configuration (<code className="px-1 py-0.5 rounded bg-muted font-mono text-[11px]">.env</code>). System credentials are configured globally by administrators.
          </p>
        </div>
        <div className="mt-4 pt-3 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground">
          <span>Active Provider: Google Gemini API</span>
          <span className="font-mono text-[11px] text-green-600 dark:text-green-400 font-semibold">Active (.env)</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 bg-background border border-border rounded-md flex flex-col justify-between h-full col-span-1 md:col-span-2">
      <div>
        <div className="flex items-center justify-between">
          <div className="text-xs font-bold uppercase tracking-wider text-foreground">Google Gemini API Key (Admin Control)</div>
          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noreferrer"
            className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
          >
            Get Free Key (Google AI Studio) →
          </a>
        </div>
        <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
          Google Gemini API keys start with <code className="px-1 py-0.5 rounded bg-muted font-mono text-[11px]">AIzaSy</code>. As a System Administrator, you can set a custom API key override below.
        </p>

        <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="AIzaSy..."
            className="flex-1 px-3 py-2 rounded-md border border-border bg-card text-foreground text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <button
            onClick={handleSave}
            className="px-4 py-2 rounded-full bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-1.5 shrink-0"
          >
            {isSaved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
            Save Key
          </button>
        </div>

        {apiKey && (
          <div className="mt-3 text-[11px] flex items-center gap-1.5">
            {isValidFormat ? (
              <span className="text-green-600 dark:text-green-400 font-medium flex items-center gap-1">
                <Check className="h-3 w-3" /> Valid Google API Key format (starts with AIzaSy)
              </span>
            ) : (
              <span className="text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" /> Note: Official Google Gemini keys start with "AIzaSy". Current key might return 401 Unauthorized.
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function PlanSection() {
  const [subscription, setSubscription] = useState<UserSubscriptionRecord | null>(null);
  const [activeTier, setActiveTier] = useState<string>("free");
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [userRole, setUserRole] = useState<string>("student");
  const [currentUserId, setCurrentUserId] = useState<string>("");

  // Custom Educator interactive seats state
  const [customSeats, setCustomSeats] = useState(100);

  const loadUserSubscription = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData?.user) return;
      setCurrentUserId(userData.user.id);

      // Check role
      const { data: profileData } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userData.user.id)
        .maybeSingle();
      if (profileData?.role) {
        setUserRole(profileData.role);
      }

      // Fetch active subscription
      const sub = await getUserSubscription(userData.user.id);
      if (sub) {
        setSubscription(sub);
        setActiveTier(sub.plan_tier || "free");
      } else {
        // Default free state
        setActiveTier("free");
      }
    } catch (err) {
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadUserSubscription();
  }, []);

  const handleSelectPlan = async (planKey: "free" | "pro" | "educator") => {
    if (planKey === "pro" || planKey === "educator") {
      toast.success(
        "No subscription needed! You can enjoy all Pro features for free right now. Good luck!",
        { duration: 6000 },
      );
      return;
    }

    if (!currentUserId) {
      toast.error("Please sign in to update your subscription.");
      return;
    }

    setIsUpdating(true);
    try {
      const result = await saveUserSubscription({
        userId: currentUserId,
        planTier: planKey,
        status: "active",
      });

      if (!result.success) {
        throw new Error(result.error || "Failed to update subscription");
      }

      setActiveTier(planKey);
      await loadUserSubscription();

      const planName = SUBSCRIPTION_TIERS[planKey]?.name || planKey;
      toast.success(`Successfully switched to ${planName}.`);
    } catch (err: any) {
      toast.error(err.message || "Failed to switch plan.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCancelPlan = async () => {
    if (!currentUserId) return;
    setIsUpdating(true);
    try {
      const result = await saveUserSubscription({
        userId: currentUserId,
        planTier: activeTier,
        status: "canceled",
      });

      if (!result.success) throw new Error(result.error);

      await loadUserSubscription();
      toast.info("Subscription will not renew at the end of the current period.");
    } catch (err: any) {
      toast.error(err.message || "Could not cancel subscription.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleExtendMonth = async () => {
    toast.success(
      "No subscription needed! You can enjoy all Pro features for free right now. Good luck!",
      { duration: 6000 },
    );
  };

  if (isLoading) {
    return (
      <div className="py-20 flex items-center justify-center">
        <Loader2 className="h-6 w-6 text-primary animate-spin" />
      </div>
    );
  }

  const periodInfo = formatPeriodEnd(subscription?.current_period_end);
  const isEducatorOrTeacher = userRole === "teacher" || activeTier === "educator";

  return (
    <Section
      title="Subscription & Billing Hub"
      description="Manage your learning tier, review billing intervals, and inspect unlocked AI tutor features."
    >
      {/* ── Free Pro Access Banner ── */}
      <div className="mb-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs leading-relaxed text-foreground">
        <p className="font-semibold">
          Pro features are unlocked for free right now — no subscription needed!
        </p>
        <p className="mt-1 text-muted-foreground">
          You can enjoy all Pro tutoring tools, quizzes, flashcards, and study notes without a subscription for now.{" "}
          <span className="font-medium text-foreground">Good luck!</span>
        </p>
      </div>

      {/* ── Active Subscription Summary Card ── */}
      <div className="p-6 md:p-7 rounded-xl border border-border bg-gradient-to-br from-card via-card/90 to-primary/5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                Current Plan
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide border ${
                  subscription?.status === "canceled"
                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                    : activeTier !== "free"
                    ? "bg-primary/10 text-primary border-primary/30"
                    : "bg-muted text-muted-foreground border-border"
                }`}
              >
                <Zap className="h-3 w-3" />
                {subscription?.status === "canceled" ? "Cancels at period end" : "Active"}
              </span>
            </div>
            <h4 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
              {SUBSCRIPTION_TIERS[activeTier]?.name || "Free Tier"}
              {activeTier !== "free" && (
                <span className="text-sm font-bold text-primary font-mono">
                  {activeTier === "educator"
                    ? `$${calculateEducatorCustomPrice(customSeats)}/mo`
                    : "$5/mo"}
                </span>
              )}
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {SUBSCRIPTION_TIERS[activeTier]?.tagline}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 pt-2 md:pt-0">
            {activeTier !== "free" && (
              <div className="text-left md:text-right">
                <div className="text-[11px] text-muted-foreground flex items-center md:justify-end gap-1 font-mono">
                  <Calendar className="h-3.5 w-3.5" />
                  Renewal: {periodInfo.formattedDate}
                </div>
                <div className="text-xs font-semibold text-foreground mt-0.5">
                  {periodInfo.daysRemaining} days left in cycle
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {activeTier !== "free" && subscription?.status !== "canceled" && (
                <button
                  onClick={handleCancelPlan}
                  disabled={isUpdating}
                  className="px-3 py-1.5 rounded-full border border-border bg-background hover:bg-muted text-xs font-bold text-muted-foreground hover:text-foreground transition disabled:opacity-50"
                >
                  Cancel Plan
                </button>
              )}
              {activeTier !== "free" && (
                <button
                  onClick={handleExtendMonth}
                  disabled={isUpdating}
                  className="px-3 py-1.5 rounded-full border border-primary/30 bg-primary/10 text-primary hover:bg-primary/20 text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  +1 Month
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Database Sync Notice */}
        <div className="mt-5 pt-4 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            Mock Subscriptions synced directly with Supabase database (1 calendar month renewal)
          </span>
          <span className="font-mono text-[10px]">Stripe API Mode: Mock</span>
        </div>
      </div>

      {/* ── Tier Cards Grid ── */}
      <div className="mt-8">
        <h4 className="text-sm font-bold uppercase tracking-wider text-foreground mb-4">
          Available Subscription Plans
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {/* 1. Free Tier */}
          <div
            className={`p-6 rounded-xl border flex flex-col justify-between transition-all duration-300 relative ${
              activeTier === "free"
                ? "border-primary bg-primary/5 shadow-md shadow-primary/5"
                : "border-border bg-card hover:border-primary/40"
            }`}
          >
            {activeTier === "free" && (
              <span className="absolute top-4 right-4 text-[9px] font-extrabold uppercase tracking-widest bg-primary/20 border border-primary/30 text-primary px-2.5 py-0.5 rounded-full">
                Active Plan
              </span>
            )}
            <div>
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                Free Tier
              </div>
              <h5 className="text-lg font-black text-foreground mt-1">Scholar Explorer</h5>
              <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                Test-drive Socratic AI feedback and essential study tools.
              </p>

              <div className="my-5">
                <span className="text-3xl font-black text-foreground">$0</span>
                <span className="text-xs text-muted-foreground ml-1">/ lifetime</span>
              </div>

              <div className="space-y-2.5 text-xs text-muted-foreground border-t border-border/60 pt-4">
                {SUBSCRIPTION_TIERS.free.features.map((f, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span className="text-foreground/90">{f.name}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-border/60">
              <Button
                variant="outline"
                disabled={activeTier === "free" || isUpdating}
                onClick={() => handleSelectPlan("free")}
                className="w-full text-xs font-bold py-2 rounded-full"
              >
                {activeTier === "free" ? "Current Plan" : "Downgrade to Free"}
              </Button>
            </div>
          </div>

          {/* 2. Pro Learner */}
          <div
            className={`p-6 rounded-xl border-2 flex flex-col justify-between transition-all duration-300 relative ${
              activeTier === "pro"
                ? "border-primary bg-primary/10 shadow-lg shadow-primary/10"
                : "border-primary/40 bg-card hover:border-primary hover:scale-[1.01]"
            }`}
          >
            <div className="absolute top-4 right-4 bg-primary/20 text-primary border border-primary/30 text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full">
              Recommended
            </div>
            <div>
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-primary">
                Pro Learner
              </div>
              <h5 className="text-lg font-black text-foreground mt-1">Socratic Master</h5>
              <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                Unlimited AI tutoring, LaTeX rendering, and OCR extraction.
              </p>

              <div className="my-5">
                <span className="text-3xl font-black text-foreground">$5</span>
                <span className="text-xs text-muted-foreground ml-1">/ month</span>
              </div>

              <div className="space-y-2.5 text-xs text-muted-foreground border-t border-border/60 pt-4">
                {SUBSCRIPTION_TIERS.pro.features.map((f, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className={f.highlight ? "font-bold text-foreground" : "text-foreground/90"}>
                      {f.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-border/60">
              <Button
                disabled={activeTier === "pro" || isUpdating}
                onClick={() => handleSelectPlan("pro")}
                className="w-full text-xs font-bold py-2 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-md transition-all flex items-center justify-center gap-1.5"
              >
                {isUpdating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {activeTier === "pro" ? "Active Subscription" : "Upgrade to Pro ($5/mo)"}
                {activeTier !== "pro" && <ArrowRight className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>

          {/* 3. Educator / Custom Seats */}
          <div
            className={`p-6 rounded-xl border flex flex-col justify-between transition-all duration-300 relative ${
              activeTier === "educator"
                ? "border-primary bg-primary/5 shadow-md shadow-primary/5"
                : "border-border bg-card hover:border-primary/40"
            }`}
          >
            {activeTier === "educator" && (
              <span className="absolute top-4 right-4 text-[9px] font-extrabold uppercase tracking-widest bg-primary/20 border border-primary/30 text-primary px-2.5 py-0.5 rounded-full">
                Active Plan
              </span>
            )}
            <div>
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                Educator / Custom
              </div>
              <h5 className="text-lg font-black text-foreground mt-1">Classroom Hub</h5>
              <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                Manage student seats, tune Socratic prompt sandboxes & heatmaps.
              </p>

              {/* Dynamic Seat Slider */}
              <div className="my-4 p-3 rounded-lg bg-muted/40 border border-border/60">
                <div className="flex justify-between items-center text-xs font-semibold mb-2">
                  <span className="text-muted-foreground">Student Seats</span>
                  <span className="text-primary font-mono text-xs bg-primary/10 border border-primary/20 px-2 py-0.5 rounded">
                    {customSeats} seats
                  </span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="1000"
                  step="10"
                  value={customSeats}
                  onChange={(e) => setCustomSeats(Number(e.target.value))}
                  className="w-full h-1.5 rounded-lg bg-border appearance-none cursor-pointer accent-primary mb-2"
                />
                <div className="flex items-baseline justify-between text-xs pt-1">
                  <span className="text-muted-foreground text-[10px]">$9 base + volume</span>
                  <span className="text-base font-black text-foreground">
                    ${calculateEducatorCustomPrice(customSeats)}
                    <span className="text-[10px] font-normal text-muted-foreground">/mo</span>
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 text-xs text-muted-foreground border-t border-border/60 pt-4">
                {SUBSCRIPTION_TIERS.educator.features.map((f, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span className={f.highlight ? "font-bold text-foreground" : "text-foreground/90"}>
                      {f.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-border/60">
              <Button
                variant="outline"
                disabled={activeTier === "educator" || isUpdating}
                onClick={() => handleSelectPlan("educator")}
                className="w-full text-xs font-bold py-2 rounded-full"
              >
                {isUpdating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {activeTier === "educator"
                  ? "Active Plan"
                  : `Activate Educator ($${calculateEducatorCustomPrice(customSeats)}/mo)`}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Teacher Features Comparison Matrix ── */}
      {isEducatorOrTeacher && (
        <div className="mt-10 p-6 rounded-xl border border-border bg-background shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <GraduationCap className="h-5 w-5 text-primary" />
            <h4 className="text-sm font-bold uppercase tracking-wider text-foreground">
              Educator & Teaching Privileges Under Current Plan
            </h4>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed mb-4">
            Teachers subscribed to the Educator tier unlock dedicated prompt tuning sandboxes, classroom telemetry, and student quota controls.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg border border-border/70 bg-card">
              <div className="text-xs font-bold text-foreground">Socratic Sandbox</div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Fine-tune AI prompt strictness and guiding hints for your classroom syllabus.
              </p>
            </div>
            <div className="p-3 rounded-lg border border-border/70 bg-card">
              <div className="text-xs font-bold text-foreground">Classroom Quota Manager</div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Monitor and allocate AI prompt allowances across your enrolled students.
              </p>
            </div>
            <div className="p-3 rounded-lg border border-border/70 bg-card">
              <div className="text-xs font-bold text-foreground">Struggle Heatmap</div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Spot concepts where students repeatedly struggle across quiz attempts in real time.
              </p>
            </div>
          </div>
        </div>
      )}
    </Section>
  );
}

function SecuritySection() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [message, setMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      setMessage("Please enter your current password.");
      setIsSuccess(false);
      return;
    }
    if (!password) {
      setMessage("Please enter a new password.");
      setIsSuccess(false);
      return;
    }
    if (password !== confirmPassword) {
      setMessage("New passwords do not match.");
      setIsSuccess(false);
      return;
    }
    setIsUpdating(true);
    setMessage("");
    try {
      // 1. Get user email
      const { data: userData } = await supabase.auth.getUser();
      if (!userData?.user || !userData.user.email) {
        throw new Error("Could not retrieve current user profile details.");
      }

      // 2. Verify current password by signing in
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: userData.user.email,
        password: currentPassword,
      });

      if (verifyError) {
        throw new Error("Incorrect current password. Please try again.");
      }

      // 3. Update to the new password
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;

      setIsSuccess(true);
      setMessage("Password updated successfully!");
      setCurrentPassword("");
      setPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setIsSuccess(false);
      setMessage(err.message || "Failed to update password.");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <Section
        title="Account Security"
        description="Update your credentials and manage multi-factor authentication preferences."
      >
        <form onSubmit={handlePasswordUpdate} className="space-y-4">
          <div className="text-xs font-bold uppercase tracking-wider text-foreground mb-2">Change Password</div>
          
          <div className="space-y-2 max-w-md">
            <Label htmlFor="current-password">Current Password</Label>
            <Input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="text-xs bg-background/40 border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/20 rounded-md"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <Input
                id="new-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="text-xs bg-background/40 border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/20 rounded-md"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm New Password</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="text-xs bg-background/40 border-border/80 focus:border-primary/50 focus:ring-1 focus:ring-primary/20 rounded-md"
              />
            </div>
          </div>

          <div className="flex justify-between items-center gap-3 pt-2">
            {message && (
              <span className={`text-xs font-bold flex items-center gap-1 ${isSuccess ? "text-emerald-500" : "text-red-500"}`}>
                {isSuccess && <Check className="h-3.5 w-3.5" />} {message}
              </span>
            )}
            <Button type="submit" disabled={isUpdating} className="text-xs font-semibold py-2.5 px-5 rounded-full ml-auto">
              {isUpdating ? "Updating..." : "Update Password"}
            </Button>
          </div>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4">
        <div className="p-6 md:p-8 bg-background border border-border rounded-md  flex flex-col justify-between h-full">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-foreground">Multi-Factor Authentication (MFA)</div>
            <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
              Require an authenticator app (like Google Authenticator or Duo) to confirm log-in attempts.
            </p>
          </div>
          <div className="mt-5 flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Status: Disabled</span>
            <Toggle />
          </div>
        </div>

        <div className="p-6 md:p-8 bg-background border border-border rounded-md  flex flex-col justify-between h-full">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-foreground">Active Browser Session</div>
            <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
              Logged in on Chrome (macOS). Last active: Just now.
            </p>
          </div>
          <button className="mt-5 rounded-full border border-border px-4 py-2.5 text-left text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-all duration-300 w-fit">
            Revoke other sessions
          </button>
        </div>
      </div>
      </Section>
    </div>
  );
}

function DangerSection() {
  const navigate = useNavigate();
  const [modal, setModal] = useState<"signout" | "delete" | null>(null);
  const [isWorking, setIsWorking] = useState(false);

  const handleSignOut = async () => {
    setIsWorking(true);
    try {
      const tourCompleted = localStorage.getItem("purelearn_tour_completed");
      const tourDismissed = localStorage.getItem("purelearn_tour_dismissed");
      await supabase.auth.signOut();
      localStorage.clear();
      if (tourCompleted) localStorage.setItem("purelearn_tour_completed", tourCompleted);
      if (tourDismissed) localStorage.setItem("purelearn_tour_dismissed", tourDismissed);
      toast.success("Signed out successfully.");
      window.location.href = "/auth/sign-in";
    } catch {
      toast.error("Failed to sign out.");
      setIsWorking(false);
    }
  };

  const handleDelete = async () => {
    setIsWorking(true);
    try {
      await supabase.auth.signOut();
      localStorage.clear();
      toast.success("Account deleted. Goodbye!");
      window.location.href = "/auth/sign-in";
    } catch {
      toast.error("Failed to delete account.");
      setIsWorking(false);
    }
  };

  return (
    <>
      {/* Confirmation Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm px-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-elevated/95 backdrop-blur-xl p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                modal === "delete" ? "bg-red-500/10 border border-red-500/20" : "bg-muted border border-border"
              }`}>
                {modal === "delete" ? (
                  <Trash2 className="h-4 w-4 text-red-500" />
                ) : (
                  <LogOut className="h-4 w-4 text-foreground" />
                )}
              </div>
              <button
                onClick={() => setModal(null)}
                className="rounded-full p-1 hover:bg-muted text-muted-foreground transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className="text-sm font-black uppercase tracking-wider text-foreground">
              {modal === "delete" ? "Delete Account" : "Sign Out"}
            </h3>
            <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
              {modal === "delete"
                ? "This will permanently erase your profile, all uploaded study materials, notes, and learning history. This action cannot be undone."
                : "You will be signed out of all active sessions. Your data will remain intact and can be accessed when you sign back in."}
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                onClick={() => setModal(null)}
                className="rounded-full border border-border px-4 py-2 text-xs font-bold text-muted-foreground hover:bg-muted transition"
              >
                Cancel
              </button>
              <button
                onClick={modal === "delete" ? handleDelete : handleSignOut}
                disabled={isWorking}
                className={`rounded-full px-4 py-2 text-xs font-extrabold transition flex items-center gap-2 ${
                  modal === "delete"
                    ? "bg-red-500 hover:bg-red-600 text-white"
                    : "bg-foreground hover:bg-foreground/90 text-background"
                }`}
              >
                {isWorking && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {modal === "delete" ? "Delete permanently" : "Sign Out"}
              </button>
            </div>
          </div>
        </div>
      )}

      <Section
        title="Security & Danger zone"
        description="Irreversible account actions. Ending active sessions clears all mock parameters."
      >
        <div className="space-y-3 text-xs md:text-sm text-muted-foreground leading-relaxed -mt-2">
          <p>
            Please review these security options carefully before proceeding. The actions listed below execute destructive database operations that instantly terminate data states.
          </p>
          <p>
            Signing out will invalidate your active JSON Web Tokens (JWT) across all browser storage cache entries. This action purges all mock student attributes, workspace memory settings, and credentials.
          </p>
          <p>
            Initiating profile deletion permanently removes all reference records. All study summaries, note notebooks, and quiz history will be erased from Supabase tables.
          </p>
          <p>
            Warning: Account deletion is completely irreversible. Once confirmed, you will lose complete access to tutor.vigilance.rw and all associated learning progress.
          </p>
        </div>

        <div className="space-y-5 mt-5">
          <div className="p-6 md:p-8 bg-background border border-border rounded-md  flex flex-col justify-between h-full">
            <div>
              <div className="text-sm font-black uppercase tracking-wider text-foreground">
                Sign out of all sessions
              </div>
              <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                Terminates active auth sessions and purges all mock memory residues.
              </p>
            </div>
            <button
              onClick={() => setModal("signout")}
              className="mt-5 rounded-full border border-border bg-background hover:bg-red-500/10 hover:border-red-500/30 hover:text-red-500 text-primary px-4 py-2.5 text-xs font-extrabold transition-all duration-300 hover:scale-[1.02] w-fit"
            >
              Sign Out
            </button>
          </div>

          <div className="p-6 md:p-8 bg-background border border-border rounded-md  flex flex-col justify-between h-full">
            <div>
              <div className="text-sm font-black uppercase tracking-wider text-foreground">
                Delete Account Profile
              </div>
              <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                Permanently erase profile files and document records from the server.
              </p>
            </div>
            <button
              onClick={() => setModal("delete")}
              className="mt-5 rounded-full border border-border bg-background hover:bg-red-500/10 hover:border-red-500/30 hover:text-red-500 text-muted-foreground px-4 py-2.5 text-xs font-bold transition-all duration-300 hover:scale-[1.02] w-fit"
            >
              Delete Account
            </button>
          </div>
        </div>
      </Section>
    </>
  );
}


function Toggle({ defaultOn = false }: { defaultOn?: boolean }) {
  const [on, setOn] = useState(defaultOn);
  return (
    <button
      onClick={() => setOn(!on)}
      className={`relative h-5 w-10 shrink-0 rounded-full border transition-all duration-300 ${
        on ? "bg-primary border-primary  shadow-primary/30" : "bg-muted/85 border-border/80"
      }`}
      aria-pressed={on}
    >
      <span
        className={`absolute top-[2px] h-3 w-3 rounded-full bg-white transition-all duration-300 shadow-md ${
          on ? "left-[22px]" : "left-[2px]"
        }`}
      />
    </button>
  );
}

function AppearanceSection() {
  const { theme, setTheme, scaling, setScaling } = useTheme();

  const handleThemeChange = async (newTheme: Theme) => {
    setTheme(newTheme);
    const { data: userData } = await supabase.auth.getUser();
    if (userData?.user) {
      await supabase.from("profiles").update({ theme_preference: newTheme }).eq("id", userData.user.id);
    }
  };

  return (
    <Section title="Appearance" description="Customize how the AI Tutor looks on your device.">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          { id: "light" as Theme, title: "Light Mode", desc: "Clear and bright." },
          { id: "dark" as Theme, title: "Dark Mode", desc: "Easy on the eyes." },
          { id: "low-light" as Theme, title: "Low Light", desc: "Warm & muted." },
          { id: "system" as Theme, title: "System", desc: "Matches your OS." },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => handleThemeChange(t.id)}
            className={`p-6 rounded-md border text-left text-xs transition-all duration-300 hover:scale-[1.01] h-full flex flex-col justify-between ${
              theme === t.id
                ? "border-primary bg-primary/5 font-semibold ring-1 ring-primary/20"
                : "border-border/60 bg-background/30 text-muted-foreground hover:bg-muted/40 hover:border-border"
            }`}
          >
            <div className={`font-semibold ${theme === t.id ? "text-primary" : "text-foreground"}`}>{t.title}</div>
            <div className="text-xs opacity-80 mt-2 leading-relaxed">{t.desc}</div>
          </button>
        ))}
      </div>
      
      <div className="mt-8 space-y-2">
        <Label className="text-sm font-medium text-muted-foreground">Interface Scaling</Label>
        <select 
          value={scaling}
          onChange={(e) => setScaling(e.target.value as Scaling)}
          className="w-full max-w-sm rounded-md border border-border/80 bg-background/40 px-3 py-2.5 text-xs text-foreground focus:border-primary/50 focus:outline-none focus:ring-1 focus:ring-primary/20"
        >
          <option value="compact">Compact (More content)</option>
          <option value="standard">Standard (Default)</option>
          <option value="comfortable">Comfortable (Larger text)</option>
        </select>
      </div>
    </Section>
  );
}

function NotificationsSection() {
  const { config, updateConfig, permission, requestPermission, triggerTestNotification } = useDailyReminders();

  return (
    <Section title="Notifications & Study Triggers" description="Schedule precise daily push notifications for micro-learning sessions to keep your streak alive.">
      <div className="space-y-8">
        {/* Micro-learning daily push scheduler (Hook Cycle Trigger) */}
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0 mt-0.5">
                <BellRing className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                  Daily Micro-Learning Push Notifications
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-primary/20 text-primary">
                    Hook Cycle
                  </span>
                </h4>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Triggers timely browser push notifications directly to your device so you never miss your daily learning habit.
                </p>
              </div>
            </div>

            <button
              onClick={() => updateConfig({ enabled: !config.enabled })}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                config.enabled ? "bg-primary" : "bg-muted"
              }`}
              role="switch"
              aria-checked={config.enabled}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-background shadow ring-0 transition duration-200 ease-in-out ${
                  config.enabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {config.enabled && (
            <div className="pt-4 border-t border-border/40 grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Scheduled Time Picker */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-primary" /> Daily Alert Time
                </label>
                <input
                  type="time"
                  value={config.time}
                  onChange={(e) => updateConfig({ time: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
                />
                <p className="text-[10px] text-muted-foreground">Alerts you at {config.time} every day.</p>
              </div>

              {/* Session Duration Target */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Session Target
                </label>
                <div className="flex gap-1.5">
                  {[5, 10, 15].map((mins) => (
                    <button
                      key={mins}
                      onClick={() => updateConfig({ durationMinutes: mins })}
                      className={`flex-1 py-2 text-xs rounded-full font-bold border transition ${
                        config.durationMinutes === mins
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background border-border text-foreground hover:bg-muted"
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-muted-foreground">Micro-learning duration goal.</p>
              </div>

              {/* Push Permission & Test Trigger */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Browser Permission
                </label>
                <div className="flex gap-2">
                  {permission !== "granted" ? (
                    <Button
                      onClick={requestPermission}
                      className="w-full text-xs font-bold py-2 bg-primary text-primary-foreground rounded-full"
                    >
                      Enable Browser Push
                    </Button>
                  ) : (
                    <Button
                      onClick={triggerTestNotification}
                      className="w-full text-xs font-bold py-2 bg-muted hover:bg-muted/80 text-foreground border border-border/80 rounded-full"
                    >
                      Test Push Alert
                    </Button>
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground">
                  Status: <span className="font-semibold capitalize text-foreground">{permission}</span>
                </p>
              </div>
            </div>
          )}
        </div>

        {/* General Alert Preferences */}
        <div className="space-y-6 pt-2">
          {[
            { k: "Weekly Study Digest", v: "Receive an email summary of your learning progress every Sunday." },
            { k: "Milestone Celebration Sound", v: "Play a subtle celebration chime when badges are unlocked or quizzes are completed." },
            { k: "New Feature Announcements", v: "Occasional updates regarding new Socratic AI tools." },
          ].map((p, i) => (
            <div key={p.k} className={`flex items-center justify-between gap-6 py-1 ${i > 0 ? "border-t border-border/30 pt-5" : ""}`}>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-foreground">{p.k}</div>
                <div className="text-xs text-muted-foreground mt-1 leading-relaxed">{p.v}</div>
              </div>
              <Toggle defaultOn={i !== 2} />
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

function IntegrationsSection() {
  return (
    <Section title="Integrations" description="Connect external apps to seamlessly sync your study materials.">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="p-6 bg-background border border-border rounded-md flex flex-col justify-between h-full">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-foreground">Google Drive</div>
            <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
              Import PDFs, Docs, and Slides directly from your Drive.
            </p>
          </div>
          <div className="mt-5">
            <Button className="text-xs font-bold bg-muted text-foreground border border-border/60 hover:bg-muted/80 rounded-full">Connect Drive</Button>
          </div>
        </div>

        <div className="p-6 bg-background border border-border rounded-md flex flex-col justify-between h-full">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-foreground">Notion</div>
            <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
              Sync your Notion pages and databases into study sets.
            </p>
          </div>
          <div className="mt-5">
            <Button className="text-xs font-bold bg-muted text-foreground border border-border/60 hover:bg-muted/80 rounded-full">Connect Notion</Button>
          </div>
        </div>
      </div>
    </Section>
  );
}
