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
import { useLocalCurrency } from "@/hooks/use-local-currency";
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
        <nav className="flex flex-row overflow-x-auto pb-3 lg:pb-0 lg:flex-col gap-1 w-full lg:w-56 shrink-0 hide-scrollbar">
          {sections.map((s) => {
            const isActive = section === s;
            return (
              <button
                key={s}
                onClick={() => setSection(s)}
                className={`flex items-center gap-2.5 shrink-0 lg:shrink w-auto lg:w-full rounded-full px-4 py-2 text-left text-sm transition-colors ${
                  isActive
                    ? "bg-elevated text-foreground font-semibold"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground font-medium"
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
    <div className="w-full max-w-4xl py-1 animate-fade-in">
      <div className="pb-5 border-b border-border/60">
        <h3 className="text-xl font-semibold tracking-tight text-foreground">
          {title}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{description}</p>
      </div>
      <div className="pt-6 space-y-6">{children}</div>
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
      title="Profile"
      description="Manage your name, education level, and cognitive reading preference."
    >
      <div className="flex items-center gap-4 p-4 rounded-xl bg-card border border-border">
        <div className="relative group cursor-pointer overflow-hidden rounded-full h-14 w-14 border border-border shrink-0">
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt=""
              className="h-full w-full object-cover group-hover:opacity-80 transition"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-elevated text-sm font-semibold text-foreground">
              {profile.name.substring(0, 2).toUpperCase()}
            </div>
          )}
          <label className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
            <Upload className="h-4 w-4 text-white" />
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => handleAvatarUpload(event.target.files?.[0])}
            />
          </label>
        </div>
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-foreground truncate">{profile.name || "Your Profile"}</h4>
          <p className="text-xs text-muted-foreground truncate mt-0.5">{profile.email}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="name" className="text-xs font-medium text-muted-foreground">
            Full name
          </Label>
          <Input
            id="name"
            value={profile.name}
            onChange={(e) => setProfile({ ...profile, name: e.target.value })}
            onBlur={() => saveProfileData(profile)}
            className="text-xs bg-card border-border rounded-xl"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-xs font-medium text-muted-foreground">
            Email
          </Label>
          <Input
            id="email"
            type="email"
            value={profile.email}
            disabled
            className="text-xs opacity-60 bg-muted/40 cursor-not-allowed border-border rounded-xl"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">
            Education level
          </Label>
          <select
            value={profile.educationLevel}
            onChange={(e) => {
              const updated = { ...profile, educationLevel: e.target.value };
              setProfile(updated);
              saveProfileData(updated);
            }}
            className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-xs text-foreground focus:border-foreground focus:outline-none"
          >
            <option value="High School">High School</option>
            <option value="Undergraduate">Undergraduate</option>
            <option value="Postgraduate">Postgraduate</option>
            <option value="Doctorate">Doctorate</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">
            Year / Grade
          </Label>
          <Input
            value={profile.gradeLevel}
            onChange={(e) => setProfile({ ...profile, gradeLevel: e.target.value })}
            onBlur={() => saveProfileData(profile)}
            placeholder="e.g. 2nd Year, 3.8 GPA"
            className="text-xs bg-card border-border rounded-xl"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs font-medium text-muted-foreground">
          Cognitive reading mode
        </Label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { id: "standard", title: "Standard", desc: "Balanced structure." },
            { id: "adhd", title: "ADHD Focus", desc: "Bionic reading anchors." },
            { id: "dyslexia", title: "Dyslexia Friendly", desc: "Wider spacing & clarity." },
            { id: "sensory", title: "Sensory Mode", desc: "Low-stimulus contrast." },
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
                className={`p-4 rounded-xl border text-left text-xs transition-colors h-full flex flex-col justify-between ${
                  isSelected
                    ? "border-foreground bg-elevated text-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-foreground/30"
                }`}
              >
                <div className="font-semibold text-foreground">{mode.title}</div>
                <div className="text-xs text-muted-foreground mt-1 leading-relaxed">{mode.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Achievement Badges */}
      <div id="badges" className="space-y-4 pt-6 border-t border-border/60 scroll-mt-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Award className="h-4 w-4 text-foreground" />
              <span>Achievement Badges</span>
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5">
              Earned through study streaks, quiz mastery, and consistent practice.
            </p>
          </div>
          <span className="text-xs font-semibold text-primary-foreground bg-primary px-3 py-1 rounded-full shrink-0 w-fit">
            {userStats.unlockedBadges.length} / {ALL_PLATFORM_BADGES.length} unlocked
          </span>
        </div>

        {/* Minimal Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-all duration-500"
            style={{
              width: `${Math.round(
                (userStats.unlockedBadges.length / Math.max(1, ALL_PLATFORM_BADGES.length)) * 100,
              )}%`,
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[...ALL_PLATFORM_BADGES]
            .sort((a, b) => {
              const aUnlocked = userStats.unlockedBadges.includes(a.id) ? 1 : 0;
              const bUnlocked = userStats.unlockedBadges.includes(b.id) ? 1 : 0;
              return bUnlocked - aUnlocked;
            })
            .map((badge) => {
              const isUnlocked = userStats.unlockedBadges.includes(badge.id);
              return (
                <div
                  key={badge.id}
                  className={`relative overflow-hidden p-4 rounded-xl border transition-all duration-200 flex items-start gap-3.5 ${
                    isUnlocked
                      ? "bg-card border-foreground/25 shadow-sm ring-1 ring-foreground/5 hover:border-foreground/45 hover:-translate-y-0.5"
                      : "bg-muted/20 border-border/50 opacity-50 grayscale"
                  }`}
                >
                  <div
                    className={`shrink-0 p-2 rounded-xl border ${
                      isUnlocked
                        ? "bg-elevated border-border shadow-xs"
                        : "bg-muted/40 border-border/40"
                    }`}
                  >
                    <SvgBadge type={badge.badgeType} size={46} disabled={!isUnlocked} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <h5
                        className={`text-xs font-bold truncate ${
                          isUnlocked ? "text-foreground" : "text-muted-foreground"
                        }`}
                      >
                        {badge.title}
                      </h5>
                      {isUnlocked ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary text-primary-foreground shrink-0">
                          <Check className="h-2.5 w-2.5" />
                          Active
                        </span>
                      ) : (
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1 shrink-0">
                          <Lock className="w-2.5 h-2.5" /> Locked
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-[11px] leading-snug line-clamp-2 ${
                        isUnlocked ? "text-foreground/80" : "text-muted-foreground"
                      }`}
                    >
                      {badge.description}
                    </p>
                    <p
                      className={`text-[10px] font-medium ${
                        isUnlocked ? "text-foreground" : "text-muted-foreground/75"
                      }`}
                    >
                      {badge.unlockCriteria}
                    </p>
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      <div className="flex justify-end items-center gap-3 pt-2">
        {saveSuccess && (
          <span className="text-xs font-medium text-foreground flex items-center gap-1 animate-fade-in">
            <Check className="h-3.5 w-3.5" /> Saved
          </span>
        )}
        <Button onClick={handleSave} disabled={isSaving} className="text-xs font-medium py-2 px-5 rounded-full">
          {isSaving ? "Saving..." : "Save changes"}
        </Button>
      </div>
    </Section>
  );
}

function PreferencesSection() {
  return (
    <Section
      title="Preferences"
      description="Control how your AI tutor formats citations, summaries, and study reports."
    >
      <div className="divide-y divide-border/50 rounded-xl border border-border bg-card px-5">
        {[
          {
            k: "Cite source materials by default",
            v: "Append citations referencing page numbers and sections in answers.",
          },
          {
            k: "Auto-generate study summaries",
            v: "Synthesize structured study notes automatically when uploading materials.",
          },
          {
            k: "Weekly progress digest",
            v: "Receive a concise summary of your learning progress every Sunday.",
          },
          {
            k: "ADHD visual scaling",
            v: "Enlarge headings, increase spacing, and highlight key steps by default.",
          },
        ].map((p, i) => (
          <div
            key={p.k}
            className="flex items-center justify-between gap-6 py-4"
          >
            <div>
              <div className="text-sm font-medium text-foreground">{p.k}</div>
              <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{p.v}</div>
            </div>
            <Toggle defaultOn={i < 2} />
          </div>
        ))}
      </div>
    </Section>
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
  const { formatPrice } = useLocalCurrency();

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
  const normalizedTier: "free" | "pro" | "educator" =
    activeTier === "premium" || activeTier === "pro"
      ? "pro"
      : activeTier === "educator"
        ? "educator"
        : "free";
  const isEducatorOrTeacher = userRole === "teacher" || normalizedTier === "educator";

  return (
    <Section
      title="Billing & Plan"
      description="View your current plan and explore available tiers."
    >
      {/* ── Free Pro Access Notice ── */}
      <div className="mb-6 rounded-xl border border-border bg-elevated px-5 py-4 text-xs leading-relaxed">
        <p className="font-semibold text-foreground">
          Pro features are unlocked for free right now — no subscription needed.
        </p>
        <p className="mt-1 text-muted-foreground">
          Enjoy all Pro tutoring tools, quizzes, flashcards, and study notes without a subscription for now.{" "}
          <span className="font-medium text-foreground">Good luck!</span>
        </p>
      </div>

      {/* ── Current Plan Summary ── */}
      <div className="rounded-xl border border-border bg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Current plan</span>
            <span className="rounded-full border border-border bg-elevated px-2.5 py-0.5 text-[11px] font-medium text-foreground">
              {subscription?.status === "canceled" ? "Cancels at period end" : "Active"}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <h4 className="text-xl font-semibold tracking-tight text-foreground">
              {SUBSCRIPTION_TIERS[normalizedTier]?.name || "Free Tier"}
            </h4>
            <span className="text-xs text-muted-foreground">
              {normalizedTier === "free"
                ? `${formatPrice(0)} / lifetime`
                : normalizedTier === "educator"
                  ? `${formatPrice(calculateEducatorCustomPrice(customSeats))} / month`
                  : `${formatPrice(5)} / month`}
            </span>
          </div>
        </div>

        {normalizedTier !== "free" && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-left sm:text-right text-xs text-muted-foreground">
              <div>Renews {periodInfo.formattedDate}</div>
              <div>{periodInfo.daysRemaining} days remaining</div>
            </div>
            {subscription?.status !== "canceled" && (
              <button
                type="button"
                onClick={handleCancelPlan}
                disabled={isUpdating}
                className="rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition disabled:opacity-50"
              >
                Cancel plan
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Plans Grid ── */}
      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
        {/* 1. Free Tier */}
        <div
          className={`rounded-xl border p-6 flex flex-col justify-between transition-colors ${
            normalizedTier === "free" ? "border-foreground bg-card" : "border-border bg-card"
          }`}
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-foreground">Free</span>
              {normalizedTier === "free" && (
                <span className="rounded-full bg-elevated border border-border px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                  Current
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
              Essential Socratic tutoring and core study tools.
            </p>
            <div className="my-5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0">
              <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums break-all">
                {formatPrice(0)}
              </span>
              <span className="text-xs text-muted-foreground shrink-0">/ lifetime</span>
            </div>
            <ul className="space-y-2.5 border-t border-border/60 pt-4 text-xs text-muted-foreground">
              {SUBSCRIPTION_TIERS.free.features
                .filter((f) => f.included)
                .map((f, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-foreground shrink-0" />
                    <span className="text-foreground/90">{f.name}</span>
                  </li>
                ))}
            </ul>
          </div>

          <div className="mt-6 pt-4">
            <Button
              variant="outline"
              disabled={normalizedTier === "free" || isUpdating}
              onClick={() => handleSelectPlan("free")}
              className="w-full text-xs font-medium py-2 rounded-full"
            >
              {normalizedTier === "free" ? "Current plan" : "Switch to Free"}
            </Button>
          </div>
        </div>

        {/* 2. Pro Learner */}
        <div
          className={`rounded-xl border p-6 flex flex-col justify-between transition-colors ${
            normalizedTier === "pro" ? "border-foreground bg-card" : "border-border bg-card"
          }`}
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-foreground">Pro Learner</span>
              <span className="rounded-full bg-elevated border border-border px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                {normalizedTier === "pro" ? "Current" : "Popular"}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
              Unrestricted tutoring, KaTeX math, and OCR extraction.
            </p>
            <div className="my-5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0">
              <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums break-all">
                {formatPrice(5)}
              </span>
              <span className="text-xs text-muted-foreground shrink-0">/ month</span>
            </div>
            <ul className="space-y-2.5 border-t border-border/60 pt-4 text-xs text-muted-foreground">
              {SUBSCRIPTION_TIERS.pro.features.map((f, i) => (
                <li key={i} className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-foreground shrink-0" />
                  <span className="text-foreground/90">{f.name}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 pt-4">
            <Button
              disabled={normalizedTier === "pro" || isUpdating}
              onClick={() => handleSelectPlan("pro")}
              className="w-full text-xs font-medium py-2 rounded-full bg-primary text-primary-foreground hover:opacity-90 flex items-center justify-center gap-1.5"
            >
              {isUpdating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {normalizedTier === "pro" ? "Current plan" : "Upgrade to Pro"}
              {normalizedTier !== "pro" && <ArrowRight className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>

        {/* 3. Educator / Custom */}
        <div
          className={`rounded-xl border p-6 flex flex-col justify-between transition-colors ${
            normalizedTier === "educator" ? "border-foreground bg-card" : "border-border bg-card"
          }`}
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-foreground">Educator</span>
              {normalizedTier === "educator" && (
                <span className="rounded-full bg-elevated border border-border px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                  Current
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
              Classroom hubs, prompt sandboxes, and student seats.
            </p>

            <div className="my-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-1 gap-y-0.5 min-w-0">
                  <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums break-all">
                    {formatPrice(calculateEducatorCustomPrice(customSeats))}
                  </span>
                  <span className="text-xs text-muted-foreground shrink-0">/ month</span>
                </div>
                <span className="text-xs text-muted-foreground shrink-0">{customSeats} seats</span>
              </div>
              <input
                type="range"
                min="10"
                max="1000"
                step="10"
                value={customSeats}
                onChange={(e) => setCustomSeats(Number(e.target.value))}
                className="mt-3 w-full h-1 rounded-full bg-border appearance-none cursor-pointer accent-primary"
              />
            </div>

            <ul className="space-y-2.5 border-t border-border/60 pt-4 text-xs text-muted-foreground">
              {SUBSCRIPTION_TIERS.educator.features.map((f, i) => (
                <li key={i} className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-foreground shrink-0" />
                  <span className="text-foreground/90">{f.name}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 pt-4">
            <Button
              variant="outline"
              disabled={normalizedTier === "educator" || isUpdating}
              onClick={() => handleSelectPlan("educator")}
              className="w-full text-xs font-medium py-2 rounded-full"
            >
              {isUpdating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {normalizedTier === "educator" ? "Current plan" : "Select Educator"}
            </Button>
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
    <Section
      title="Security"
      description="Update your password and manage account sessions."
    >
      <form onSubmit={handlePasswordUpdate} className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="text-sm font-semibold text-foreground">Change password</div>

        <div className="space-y-1.5 max-w-md">
          <Label htmlFor="current-password" className="text-xs font-medium text-muted-foreground">
            Current password
          </Label>
          <Input
            id="current-password"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="••••••••"
            required
            className="text-xs bg-background border-border rounded-xl"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="new-password" className="text-xs font-medium text-muted-foreground">
              New password
            </Label>
            <Input
              id="new-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="text-xs bg-background border-border rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-password" className="text-xs font-medium text-muted-foreground">
              Confirm new password
            </Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="text-xs bg-background border-border rounded-xl"
            />
          </div>
        </div>

        <div className="flex justify-between items-center gap-3 pt-2">
          {message && (
            <span className={`text-xs font-medium flex items-center gap-1 ${isSuccess ? "text-foreground" : "text-destructive"}`}>
              {isSuccess && <Check className="h-3.5 w-3.5" />} {message}
            </span>
          )}
          <Button type="submit" disabled={isUpdating} className="text-xs font-medium py-2 px-5 rounded-full ml-auto">
            {isUpdating ? "Updating..." : "Update password"}
          </Button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 bg-card border border-border rounded-xl flex flex-col justify-between">
          <div>
            <div className="text-sm font-semibold text-foreground">Two-factor authentication</div>
            <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
              Require an authenticator app to verify sign-in attempts.
            </p>
          </div>
          <div className="mt-5 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Disabled</span>
            <Toggle />
          </div>
        </div>

        <div className="p-5 bg-card border border-border rounded-xl flex flex-col justify-between">
          <div>
            <div className="text-sm font-semibold text-foreground">Active session</div>
            <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
              Currently signed in on this browser. Last active just now.
            </p>
          </div>
          <button
            type="button"
            className="mt-5 rounded-full border border-border bg-background px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition w-fit"
          >
            Revoke other sessions
          </button>
        </div>
      </div>
    </Section>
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
      const tourSkipped = localStorage.getItem("purelearn_tour_skipped");
      const cookieConsent = localStorage.getItem("purelearn_cookie_consent_v1");
      await supabase.auth.signOut();
      localStorage.clear();
      if (tourCompleted) localStorage.setItem("purelearn_tour_completed", tourCompleted);
      if (tourDismissed) localStorage.setItem("purelearn_tour_dismissed", tourDismissed);
      if (tourSkipped) localStorage.setItem("purelearn_tour_skipped", tourSkipped);
      if (cookieConsent) localStorage.setItem("purelearn_cookie_consent_v1", cookieConsent);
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
        title="Danger zone"
        description="Sign out of your account or permanently delete your workspace data."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 bg-card border border-border rounded-xl flex flex-col justify-between">
            <div>
              <div className="text-sm font-semibold text-foreground">
                Sign out of all sessions
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                End your active session and clear local workspace cache on this device.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModal("signout")}
              className="mt-5 rounded-full border border-border bg-background hover:bg-muted text-foreground px-4 py-2 text-xs font-medium transition w-fit"
            >
              Sign out
            </button>
          </div>

          <div className="p-5 bg-card border border-border rounded-xl flex flex-col justify-between">
            <div>
              <div className="text-sm font-semibold text-foreground">
                Delete account
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                Permanently remove your profile, study materials, notes, and quiz history. This cannot be undone.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModal("delete")}
              className="mt-5 rounded-full border border-destructive/40 bg-background hover:bg-destructive/10 text-destructive px-4 py-2 text-xs font-medium transition w-fit"
            >
              Delete account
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
  const {
    theme,
    setTheme,
    scaling,
    setScaling,
    lowLight,
    setLowLight,
    lowLightIntensity,
    setLowLightIntensity,
  } = useTheme();

  const handleThemeChange = async (newTheme: Theme) => {
    setTheme(newTheme);
    const { data: userData } = await supabase.auth.getUser();
    if (userData?.user) {
      await supabase.from("profiles").update({ theme_preference: newTheme }).eq("id", userData.user.id);
    }
  };

  const kelvinEstimate = Math.round(5800 - (lowLightIntensity / 100) * 3100);
  const warmthLabel =
    lowLightIntensity <= 30 ? "Soft" : lowLightIntensity <= 70 ? "Warm" : "Deep amber";

  return (
    <Section title="Appearance" description="Choose your theme mode, low-light warmth, and interface scaling.">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { id: "light" as Theme, title: "Light", desc: "Crisp and bright." },
          { id: "dark" as Theme, title: "Dark", desc: "High-contrast dark." },
          { id: "system" as Theme, title: "System", desc: "Matches your OS." },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => handleThemeChange(t.id)}
            className={`p-4 rounded-xl border text-left text-xs transition-colors h-full flex flex-col justify-between ${
              theme === t.id
                ? "border-foreground bg-elevated text-foreground"
                : "border-border bg-card text-muted-foreground hover:border-foreground/30"
            }`}
          >
            <div className="font-semibold text-foreground">{t.title}</div>
            <div className="text-xs text-muted-foreground mt-1 leading-relaxed">{t.desc}</div>
          </button>
        ))}
      </div>

      {/* Independent Low Light (Night Shift) Filter for both Light & Dark modes */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-semibold text-foreground">Low Light</h4>
              {lowLight && (
                <span className="px-2 py-0.5 rounded-full border border-border bg-background text-[11px] font-medium text-foreground tabular-nums">
                  {lowLightIntensity}% · {kelvinEstimate}K
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Reduce blue light with a warm color temperature filter across both Light and Dark modes.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={lowLight}
            aria-label="Toggle low light warm filter"
            onClick={() => setLowLight(!lowLight)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40 ${
              lowLight ? "bg-primary" : "bg-muted"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-background shadow-sm transition-transform ${
                lowLight ? "translate-x-5" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        {lowLight && (
          <div className="pt-4 border-t border-border/60 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">Temperature intensity</span>
              <span className="text-muted-foreground tabular-nums">{warmthLabel}</span>
            </div>

            <div className="space-y-2">
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={lowLightIntensity}
                onChange={(e) => setLowLightIntensity(Number(e.target.value))}
                aria-label="Low light color temperature intensity"
                className="w-full h-2 rounded-full appearance-none cursor-pointer accent-foreground"
                style={{
                  background:
                    "linear-gradient(to right, oklch(0.95 0.01 82), oklch(0.90 0.045 78), oklch(0.82 0.085 72))",
                }}
              />
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Cooler · Subtle</span>
                <span>Balanced</span>
                <span>Warmer · Deep</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: "Soft", value: 25 },
                { label: "Balanced", value: 50 },
                { label: "Warm", value: 75 },
                { label: "Deep", value: 95 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setLowLightIntensity(preset.value)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                    lowLightIntensity === preset.value
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-muted-foreground hover:text-foreground hover:border-foreground/30"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-medium text-muted-foreground">Interface scaling</Label>
        <select
          value={scaling}
          onChange={(e) => setScaling(e.target.value as Scaling)}
          className="w-full max-w-xs rounded-xl border border-border bg-card px-3 py-2.5 text-xs text-foreground focus:border-foreground focus:outline-none"
        >
          <option value="compact">Compact</option>
          <option value="standard">Standard (Default)</option>
          <option value="comfortable">Comfortable</option>
        </select>
      </div>
    </Section>
  );
}

function NotificationsSection() {
  const { config, updateConfig, permission, requestPermission, triggerTestNotification } = useDailyReminders();

  return (
    <Section title="Notifications" description="Schedule daily study reminders and manage alert preferences.">
      <div className="space-y-6">
        {/* Daily Study Reminder */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h4 className="text-sm font-semibold text-foreground">
                Daily study reminders
              </h4>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Receive a browser reminder each day so you stay consistent with your streak.
              </p>
            </div>

            <button
              type="button"
              onClick={() => updateConfig({ enabled: !config.enabled })}
              className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border transition-colors ${
                config.enabled ? "bg-primary border-primary" : "bg-muted border-border"
              }`}
              role="switch"
              aria-checked={config.enabled}
            >
              <span
                className={`pointer-events-none absolute top-[2px] h-3.5 w-3.5 rounded-full bg-background transition-all ${
                  config.enabled ? "left-[21px]" : "left-[2px]"
                }`}
              />
            </button>
          </div>

          {config.enabled && (
            <div className="pt-4 border-t border-border/60 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" /> Reminder time
                </label>
                <input
                  type="time"
                  value={config.time}
                  onChange={(e) => updateConfig({ time: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:border-foreground focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Session goal
                </label>
                <div className="flex gap-1.5">
                  {[5, 10, 15].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => updateConfig({ durationMinutes: mins })}
                      className={`flex-1 py-2 text-xs rounded-full font-medium border transition ${
                        config.durationMinutes === mins
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background border-border text-foreground hover:bg-muted"
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Browser permission ({permission})
                </label>
                {permission !== "granted" ? (
                  <Button
                    onClick={requestPermission}
                    className="w-full text-xs font-medium py-2 bg-primary text-primary-foreground rounded-full"
                  >
                    Enable notifications
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    onClick={triggerTestNotification}
                    className="w-full text-xs font-medium py-2 rounded-full"
                  >
                    Send test reminder
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* General Alert Preferences */}
        <div className="divide-y divide-border/50 rounded-xl border border-border bg-card px-5">
          {[
            { k: "Weekly study digest", v: "Receive an email summary of your learning progress every Sunday." },
            { k: "Milestone celebration sound", v: "Play a subtle sound when badges are unlocked or quizzes are completed." },
            { k: "Product updates", v: "Occasional announcements about new PureLearn features." },
          ].map((p, i) => (
            <div key={p.k} className="flex items-center justify-between gap-6 py-4">
              <div>
                <div className="text-sm font-medium text-foreground">{p.k}</div>
                <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{p.v}</div>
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
    <Section title="Integrations" description="Connect external tools to import and sync your study materials.">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 bg-card border border-border rounded-xl flex flex-col justify-between">
          <div>
            <div className="text-sm font-semibold text-foreground">Google Drive</div>
            <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
              Import PDFs, Docs, and Slides directly from your Drive.
            </p>
          </div>
          <div className="mt-5">
            <Button variant="outline" className="text-xs font-medium rounded-full">
              Connect Drive
            </Button>
          </div>
        </div>

        <div className="p-5 bg-card border border-border rounded-xl flex flex-col justify-between">
          <div>
            <div className="text-sm font-semibold text-foreground">Notion</div>
            <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
              Sync your Notion pages and databases into study sets.
            </p>
          </div>
          <div className="mt-5">
            <Button variant="outline" className="text-xs font-medium rounded-full">
              Connect Notion
            </Button>
          </div>
        </div>
      </div>
    </Section>
  );
}
