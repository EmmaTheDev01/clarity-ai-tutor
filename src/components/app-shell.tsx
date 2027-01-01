import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { CacheManager } from "@/lib/cache";
import {
  LayoutGrid,
  Library,
  Settings,
  Search,
  Bell,
  Menu,
  X,
  Plus,
  FileText,
  Layers,
  BarChart3,
  Gamepad2,
  AlertTriangle,
  User,
  CreditCard,
  Glasses,
  ShieldCheck,
  BookOpen,
  Check,
  Presentation,
  Bot,
  Crown,
  LayoutDashboard,
  Users,
  Activity,
  GraduationCap,
  HelpCircle,
  Folder,
  Sliders,
  Cpu,
  Key,
  Loader2,
  PenTool,
  ArrowRight,
  LogOut,
  Mail,
  WifiOff,
  MessageSquare,
} from "lucide-react";
import { Kbd } from "./ui-kit";
import { toast } from "sonner";
import { useCognitiveMode } from "@/hooks/use-cognitive-mode";
import { useDailyReminders } from "@/hooks/use-daily-reminders";
import { InteractiveAppTour, startAppTour } from "@/components/InteractiveAppTour";
import { FestiveLogo } from "@/components/FestiveLogo";
import { fetchStudentAccessibleMaterials, type LearningMaterial } from "@/lib/learning-materials";

const nav = [
  { to: "/app", label: "Dashboard", icon: LayoutGrid, exact: true },
  { to: "/app/library", label: "Library", icon: Library, exact: false },
  { to: "/app/notes", label: "Notes", icon: FileText, exact: false },
  { to: "/app/notepad", label: "Notepad", icon: PenTool, exact: false },
  { to: "/app/flashcards", label: "Flashcards", icon: Layers, exact: false },
  { to: "/app/teasers", label: "Brain Teasers", icon: Gamepad2, exact: false },
  { to: "/app/analytics", label: "Analytics", icon: BarChart3, exact: false },
  { to: "/app/settings", label: "Settings", icon: Settings, exact: false },
] as const;

const adminNav = [
  { to: "/admin", tab: "overview", label: "Overview", icon: LayoutDashboard },
  { to: "/admin", tab: "demos", label: "Demo Requests", icon: Presentation },
  { to: "/admin", tab: "users", label: "Users", icon: Users },
  { to: "/admin", tab: "subscriptions", label: "Subscriptions & Revenue", icon: CreditCard },
  { to: "/admin", tab: "materials", label: "Materials", icon: FileText },
  { to: "/admin", tab: "flashcards", label: "Flashcards", icon: Layers },
  { to: "/admin", tab: "analytics", label: "Analytics (System)", icon: BarChart3 },
  { to: "/admin", tab: "email", label: "Email Broadcasts", icon: Mail },
  { to: "/admin", tab: "feedback", label: "AI Feedback", icon: MessageSquare },
  { to: "/admin", tab: "logs", label: "System Logs", icon: Activity },
  { to: "/admin", tab: "settings", label: "App Settings", icon: Settings },
] as const;

export function AppShell({
  children,
  title,
  actions,
}: {
  children: ReactNode;
  title: string;
  actions?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Online / Offline Network Status Monitor
  const [isOnline, setIsOnline] = useState<boolean>(() => {
    return typeof navigator !== "undefined" ? navigator.onLine : true;
  });

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      toast.success("Internet reconnected — You're back online!", { id: "network-status", duration: 3000 });
    };
    const handleOffline = () => {
      setIsOnline(false);
      toast.warning("Internet disconnected — Offline reading mode active.", { id: "network-status", duration: 4000 });
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 1024);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const isCollapsed = !isMobile && !isHovered;
  const location = useRouterState({ select: (r) => r.location });
  const pathname = location.pathname;
  const currentAdminTab = (location.search as Record<string, string>)?.tab || "overview";
  const [profile, setProfile] = useState<{ name: string; avatarUrl: string | null } | null>(null);
  const [userRole, setUserRole] = useState<string>("student");

  // Hook Cycle Trigger: Scheduled Daily Push Notifications & Study Alarms
  useDailyReminders();

  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showCognitiveDropdown, setShowCognitiveDropdown] = useState(false);
  const [shortcutModalOpen, setShortcutModalOpen] = useState(false);

  // Dedicated Role-Based Header Search State
  interface SearchResultItem {
    id: string;
    category: string;
    title: string;
    subtitle?: string;
    badge?: string;
    icon: any;
    onSelect: () => void;
  }

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [selectedSearchIndex, setSelectedSearchIndex] = useState(0);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close search dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Materials-only search: suggests study materials the user can open in chat
  const searchMaterialsCacheRef = useRef<{ userId: string; at: number; items: LearningMaterial[] } | null>(null);

  useEffect(() => {
    let isCurrent = true;
    const q = searchQuery.trim();

    if (!q) {
      setSearchResults([]);
      setSelectedSearchIndex(0);
      setIsSearching(false);
      return;
    }

    const executeSearch = async () => {
      setIsSearching(true);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData.session?.user?.id;
        if (!uid) {
          if (isCurrent) setSearchResults([]);
          return;
        }

        const cache = searchMaterialsCacheRef.current;
        let items: LearningMaterial[];
        if (cache && cache.userId === uid && Date.now() - cache.at < 60_000) {
          items = cache.items;
        } else {
          items = await fetchStudentAccessibleMaterials(uid);
          searchMaterialsCacheRef.current = { userId: uid, at: Date.now(), items };
        }

        const needle = q.toLowerCase();
        const scored = items
          .map((m) => {
            const title = (m.title || "").toLowerCase();
            const content = (m.content || "").toLowerCase();
            let score = 0;
            if (title.startsWith(needle)) score = 3;
            else if (title.includes(needle)) score = 2;
            else if (content.includes(needle)) score = 1;
            return { m, score };
          })
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 8);

        if (!isCurrent) return;
        setSearchResults(
          scored.map(({ m }) => ({
            id: `m_${m.id}`,
            category: "Materials",
            title: m.title || "Untitled material",
            subtitle: `${m.type}${m.updated ? ` · Updated ${m.updated}` : ""}`,
            badge: m.type,
            icon: BookOpen,
            onSelect: () => {
              setIsSearchOpen(false);
              setSearchQuery("");
              navigate({ to: "/app", search: { material: m.id } as any });
            },
          })),
        );
        setSelectedSearchIndex(0);
      } catch {
        if (isCurrent) setSearchResults([]);
      } finally {
        if (isCurrent) setIsSearching(false);
      }
    };

    const timer = setTimeout(executeSearch, 150);
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [searchQuery, navigate]);

  // Refresh material search cache when materials change elsewhere in the app
  useEffect(() => {
    const invalidate = () => {
      searchMaterialsCacheRef.current = null;
    };
    window.addEventListener("materials:updated", invalidate);
    return () => window.removeEventListener("materials:updated", invalidate);
  }, []);

  const { mode, setMode } = useCognitiveMode();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMeta = e.metaKey || e.ctrlKey;
      if (isMeta && e.key === "/") {
        e.preventDefault();
        setShortcutModalOpen((prev) => !prev);
      } else if (isMeta && e.key.toLowerCase() === "n") {
        e.preventDefault();
        const btn = document.getElementById("new-chat-button");
        if (btn) {
          btn.click();
        } else {
          toast.info("Start a new chat inside the study workspace");
        }
      } else if (isMeta && e.key.toLowerCase() === "s") {
        e.preventDefault();
        const input = document.getElementById("chat-input");
        if (input) {
          input.focus();
        }
      } else if (isMeta && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 50);
      } else if (e.key === "Escape") {
        setShortcutModalOpen(false);
        setIsSearchOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  interface NotificationItem {
    id: string;
    icon: string;
    title: string;
    message: string;
    time: string;
  }

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tier, setTier] = useState<string>("free");

  useEffect(() => {
    let userId = "";

    const loadProfile = async () => {
      try {
        const { data: userData } = await supabase.auth.getUser();
        if (!userData?.user) {
          setUserRole("student");
          setProfile(null);
          return;
        }
        if (userData?.user) {
          userId = userData.user.id;

          // Check Cache
          const cacheKey = `user_shell_data_${userId}`;
          const cached = CacheManager.get(cacheKey);
          if (cached && typeof cached.role === "string") {
            setProfile(cached.profile);
            setUserRole(cached.role);
            setTier(cached.tier);
            setNotifications(cached.notifications);
            return;
          }

          const { data: prof, error: profErr } = await supabase
            .from("profiles")
            .select("name, avatar_url, role, approval_status")
            .eq("id", userId)
            .maybeSingle();

          if (prof?.approval_status === "banned") {
            await supabase.auth.signOut();
            localStorage.removeItem("user_profile");
            toast.error("Your account has been suspended by an administrator.");
            navigate({ to: "/auth/sign-in" as any });
            return;
          }

          let finalName = "";
          let finalAvatar: string | null = null;
          let finalRole = "student";

          if (profErr || !prof) {
            const newName =
              userData.user.user_metadata?.full_name ||
              userData.user.email?.split("@")[0] ||
              "Student User";
            const newAvatar =
              userData.user.user_metadata?.avatar_url ||
              userData.user.user_metadata?.picture ||
              null;
            const { data: createdProf } = await supabase
              .from("profiles")
              .insert({
                id: userId,
                name: newName,
                email: userData.user.email || "",
                role: "student",
                avatar_url: newAvatar,
              })
              .select("name, avatar_url, role")
              .maybeSingle();

            if (createdProf) {
              finalName = createdProf.name || "Student User";
              finalAvatar = createdProf.avatar_url || null;
              finalRole = createdProf.role || "student";
            }
          } else {
            finalName = prof.name || "Student User";
            finalAvatar = prof.avatar_url || null;
            finalRole = prof.role || "student";

            // Backfill avatar if missing in DB but exists in auth metadata
            const metaAvatar =
              userData.user.user_metadata?.avatar_url || userData.user.user_metadata?.picture;
            if (!finalAvatar && metaAvatar) {
              finalAvatar = metaAvatar;
              await supabase.from("profiles").update({ avatar_url: finalAvatar }).eq("id", userId);
            }
          }
          setUserRole(finalRole);
          setProfile({ name: finalName, avatarUrl: finalAvatar });

          // Fetch subscription tier
          let finalTier = "free";
          try {
            const { data: sub } = await supabase
              .from("subscriptions")
              .select("plan_tier")
              .eq("user_id", userId)
              .maybeSingle();
            if (sub) {
              finalTier = sub.plan_tier || "free";
            }
          } catch (e) {}
          setTier(finalTier);

          // Fetch dynamic notifications strictly tailored to the current user
          const loadedNotifications: NotificationItem[] = [];
          const readAtKey = `purelearn_notifications_read_at_${userId}`;
          const lastReadAtIso =
            typeof window !== "undefined" ? window.localStorage.getItem(readAtKey) : null;
          const lastReadAtMs = lastReadAtIso ? Date.parse(lastReadAtIso) : 0;

          // 1. Fetch this user's own recent activity logs (never other users' logs)
          try {
            let logsQuery = supabase
              .from("user_logs")
              .select("id, action_type, details, created_at, user_id")
              .eq("user_id", userId)
              .order("created_at", { ascending: false })
              .limit(12);

            if (lastReadAtIso && !Number.isNaN(lastReadAtMs)) {
              logsQuery = logsQuery.gt("created_at", lastReadAtIso);
            }

            const { data: dbLogs } = await logsQuery;

            if (dbLogs) {
              dbLogs
                .filter((log: any) => log.user_id === userId)
                .forEach((log: any) => {
                  let icon = "activity";
                  let title = "Platform Activity";
                  let message = log.details || "Activity recorded in your workspace.";

                  switch (log.action_type) {
                    case "ai_tutor_query":
                      icon = "ai_tutor";
                      title = "AI Tutor Session";
                      message = "Completed an adaptive cognitive tutoring session.";
                      break;
                    case "quiz_submission":
                      icon = "quiz";
                      title = "Quiz Completed";
                      message = "Evaluation quiz submitted with confidence rating.";
                      break;
                    case "flashcard_review":
                      icon = "flashcard";
                      title = "Flashcard Session";
                      message = "Completed active recall spaced retrieval review.";
                      break;
                    case "note_created":
                      icon = "note";
                      title = "Note Saved";
                      message = "Recorded new study notes in your digital notebook.";
                      break;
                    case "material_viewed":
                      icon = "material";
                      title = "Study Material Viewed";
                      message = "Accessed your course module and learning materials.";
                      break;
                    case "confidence_logged":
                      icon = "confidence";
                      title = "Confidence Rating Logged";
                      message = "Logged self-rated understanding metric.";
                      break;
                    case "voice_tutor_call":
                      icon = "voice";
                      title = "Voice Tutor Session";
                      message = "Interactive AI voice conversation completed.";
                      break;
                    case "login":
                      icon = "login";
                      title = "Successful Login";
                      message = "Your account session was authenticated.";
                      break;
                    case "student_registered":
                      icon = "user";
                      title = "Account Created";
                      message = "Your profile was registered on PureLearn.";
                      break;
                    default:
                      icon = "activity";
                      title = log.action_type.replace(/_/g, " ");
                      break;
                  }

                  // Relative time formatting
                  const diffMs = Date.now() - new Date(log.created_at).getTime();
                  const diffMins = Math.floor(diffMs / (1000 * 60));
                  const diffHours = Math.floor(diffMins / 60);
                  const diffDays = Math.floor(diffHours / 24);

                  let timeStr = "Just now";
                  if (diffDays > 0) timeStr = `${diffDays}d ago`;
                  else if (diffHours > 0) timeStr = `${diffHours}h ago`;
                  else if (diffMins > 0) timeStr = `${diffMins}m ago`;

                  loadedNotifications.push({
                    id: `log_${log.id}`,
                    icon,
                    title,
                    message,
                    time: timeStr,
                  });
                });
            }
          } catch (e) {}

          // 2. Fetch persistent direct notifications strictly for this user
          try {
            const { data: dbNotifications } = await supabase
              .from("notifications")
              .select("id, user_id, title, message, icon, created_at, type")
              .eq("user_id", userId)
              .eq("is_read", false)
              .order("created_at", { ascending: false })
              .limit(20);

            if (dbNotifications) {
              dbNotifications
                .filter((n: any) => n.user_id === userId)
                .forEach((n: any) => {
                  loadedNotifications.unshift({
                    id: n.id,
                    icon: n.icon || "bell",
                    title: n.title,
                    message: n.message,
                    time: new Date(n.created_at).toLocaleTimeString([], {
                      hour: "numeric",
                      minute: "2-digit",
                    }),
                  });
                });
            }
          } catch (e) {}

          // 3. Fetch note share invitations strictly addressed to this user's email
          if (userData.user.email) {
            try {
              const { data: dbShares } = await supabase
                .from("note_shares")
                .select(
                  `
                  id,
                  shared_with_email,
                  created_at,
                  notes (
                    title
                  )
                `,
                )
                .eq("shared_with_email", userData.user.email)
                .eq("status", "pending");

              if (dbShares) {
                dbShares
                  .filter(
                    (share: any) =>
                      String(share.shared_with_email || "").toLowerCase() ===
                      String(userData.user.email || "").toLowerCase(),
                  )
                  .forEach((share: any) => {
                    loadedNotifications.unshift({
                      id: share.id,
                      icon: "share",
                      title: "Note Share Request",
                      message: `A classmate shared the note "${share.notes?.title || "Untitled"}" with you. Accept it from notes page!`,
                      time: "New Request",
                    });
                  });
              }
            } catch (e) {}
          }

          // 4. Add personal streak/XP notification if not recently dismissed
          if (!lastReadAtIso) {
            try {
              const { data: stdProf } = await supabase
                .from("student_profiles")
                .select("xp")
                .eq("student_id", userId)
                .maybeSingle();

              if (stdProf && Number(stdProf.xp) > 0) {
                loadedNotifications.push({
                  id: "xp_status",
                  icon: "activity",
                  title: `${stdProf.xp} Total XP!`,
                  message: "You are making strong progress across your adaptive learning tracks.",
                  time: "Level Info",
                });
              }
            } catch (e) {}
          }

          // 5. Fallback welcome notification only if user has never cleared notifications
          if (loadedNotifications.length === 0 && !lastReadAtIso) {
            loadedNotifications.push({
              id: "welcome_alert",
              icon: "ai_tutor",
              title: "Welcome to Purelearn!",
              message: "Start learning by uploading a document in the study workspace.",
              time: "Just now",
            });
          }

          setNotifications(loadedNotifications);

          // Save to Cache
          CacheManager.set(
            cacheKey,
            {
              profile: { name: finalName, avatarUrl: finalAvatar },
              role: finalRole,
              tier: finalTier,
              notifications: loadedNotifications,
            },
            30000,
          );
        }
      } catch (err) {}
    };

    loadProfile();

    // Defer Realtime subscription briefly to avoid StrictMode / fast-unmount premature WebSocket close errors
    let channel: ReturnType<typeof supabase.channel> | null = null;
    const subTimer = setTimeout(() => {
      const channelId = `shell-realtime-${Math.random().toString(36).substring(2, 7)}`;
      channel = supabase
        .channel(channelId)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "profiles",
          },
          (payload) => {
            if (userId && payload.new && payload.new.id === userId) {
              setProfile({
                name: payload.new.name || "Student User",
                avatarUrl: payload.new.avatar_url || null,
              });
              if (payload.new.role) {
                setUserRole(payload.new.role);
                CacheManager.invalidate(`user_shell_data_${userId}`);
              }
            }
          },
        )
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "user_logs",
          },
          (payload) => {
            // Only reload if the new activity belongs to this signed-in user
            if (userId && payload.new && payload.new.user_id === userId) {
              CacheManager.invalidate(`user_shell_data_${userId}`);
              void loadProfile();
            }
          },
        )
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
          },
          (payload) => {
            if (userId && payload.new && payload.new.user_id === userId) {
              CacheManager.invalidate(`user_shell_data_${userId}`);
              void loadProfile();
            }
          },
        )
        .subscribe();
    }, 150);

    return () => {
      clearTimeout(subTimer);
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, []);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (showNotifications && !target.closest(".notifications-trigger-container")) {
        setShowNotifications(false);
      }
      if (showUserDropdown && !target.closest(".profile-trigger-container")) {
        setShowUserDropdown(false);
      }
      if (showCognitiveDropdown && !target.closest(".cognitive-trigger-container")) {
        setShowCognitiveDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [showNotifications, showUserDropdown, showCognitiveDropdown]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Sidebar */}
      <aside
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-border bg-background transition-all duration-300 ease-in-out lg:translate-x-0 overflow-x-hidden hide-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          open ? "translate-x-0 w-64" : "-translate-x-full"
        } ${isHovered ? "lg:w-64 lg:shadow-2xl" : "lg:w-16"}`}
      >
        {/* Sidebar Brand Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-border transition-all duration-300 ${
            isCollapsed ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          <Link
            to="/app"
            className="flex items-center justify-center shrink-0 min-w-0"
            title="Purelearn.ai"
          >
            {isCollapsed ? (
              <FestiveLogo
                variant="icon"
                alt="Purelearn.ai Logo"
                className="h-8 w-8 object-contain shrink-0 transition-transform duration-200 hover:scale-105"
              />
            ) : (
              <FestiveLogo
                alt="Purelearn.ai Logo"
                className="h-8 sm:h-9 w-auto max-w-[170px] object-contain shrink-0 transition-opacity duration-200"
              />
            )}
          </Link>
          <button
            className="rounded-full p-1.5 hover:bg-muted lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Upload Material Action Button */}
        <div className={`shrink-0 transition-all ${isCollapsed ? "py-3 px-2 flex justify-center" : "p-3"}`}>
          <Link
            to="/app/library"
            className={`flex items-center justify-center rounded-full bg-primary text-primary-foreground hover:opacity-90 transition-all shadow-sm ${
              isCollapsed
                ? "h-10 w-10 p-0 shrink-0 mx-auto"
                : "w-full gap-2 px-4 py-2.5 text-sm font-medium"
            }`}
            title="Upload material"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className={`truncate ${isCollapsed ? "hidden" : "inline"}`}>
              Upload material
            </span>
          </Link>
        </div>

        {/* Navigation items list */}
        <nav className={`flex-1 overflow-y-auto overflow-x-hidden hide-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${isCollapsed ? "px-2 space-y-1.5 py-2" : "px-3 space-y-3 py-2"}`}>
          {userRole === "admin" && (
            <div>
              {!isCollapsed && (
                <div className="mb-2 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                  Admin Management
                </div>
              )}
              {adminNav.map((item) => {
                const active = pathname.startsWith("/admin") && currentAdminTab === item.tab;
                return (
                  <Link
                    key={item.tab}
                    to={item.to}
                    search={{ tab: item.tab }}
                    onClick={() => setOpen(false)}
                    className={`mb-1 flex items-center rounded-full transition-all duration-150 ${
                      isCollapsed
                        ? "h-10 w-10 mx-auto justify-center p-0 shrink-0"
                        : "w-full gap-3 px-3.5 py-2 text-xs font-semibold justify-start"
                    } ${
                      active
                        ? "bg-primary text-primary-foreground font-bold shadow-xs"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                    title={item.label}
                  >
                    <item.icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2.25 : 1.75} />
                    <span className={`truncate font-medium ${isCollapsed ? "hidden" : "inline"}`}>
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}

          {userRole === "teacher" && !pathname.startsWith("/admin") && (
            <Link
              to="/teacher"
              onClick={() => setOpen(false)}
              className={`mb-2 flex items-center rounded-full border border-border bg-foreground text-background transition-all ${
                isCollapsed
                  ? "h-10 w-10 mx-auto justify-center p-0 shrink-0"
                  : "w-full gap-3 px-3.5 py-2 text-xs font-bold uppercase tracking-wider justify-start"
              }`}
              title="Educator Portal"
            >
              <BookOpen className="h-4 w-4 shrink-0 text-background" />
              <span className={`truncate ${isCollapsed ? "hidden" : "inline"}`}>
                Educator Portal
              </span>
            </Link>
          )}

          <div>
            {(userRole === "admin" || userRole === "teacher") && (
              <div className="border-t border-border/50 my-2 mx-1" />
            )}
            {!isCollapsed && (
              <div className="mb-2 px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                Workspace
              </div>
            )}
            {nav.map((item) => {
              const active = item.exact ? pathname === item.to : pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={`mb-1 flex items-center rounded-full transition-all duration-150 ${
                    isCollapsed
                      ? "h-10 w-10 mx-auto justify-center p-0 shrink-0"
                      : "w-full gap-3 px-3.5 py-2.5 text-sm justify-start"
                  } ${
                    active
                      ? "bg-primary text-primary-foreground font-bold shadow-xs"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                  title={item.label}
                >
                  <item.icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2.25 : 1.75} />
                  <span className={`truncate font-medium ${isCollapsed ? "hidden" : "inline"}`}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Bottom Plan / Upgrade Container */}
        <div className={`mt-auto shrink-0 border-t border-border transition-all ${isCollapsed ? "py-3 px-2 flex justify-center items-center" : "p-3"}`}>
          {/* Desktop Collapsed view */}
          {isCollapsed ? (
            <div className="flex justify-center w-full">
              <Link
                to="/pricing"
                className="flex h-10 w-10 shrink-0 mx-auto items-center justify-center rounded-full border border-border bg-elevated hover:bg-muted text-primary shadow-2xs transition-all"
                title="Upgrade plan"
              >
                <Crown
                  className={`h-4 w-4 shrink-0 ${tier !== "free" ? "text-amber-500 fill-current animate-pulse" : "text-primary"}`}
                />
              </Link>
            </div>
          ) : (
            /* Expanded view */
            <div className="rounded-2xl border border-border bg-elevated p-3 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <Crown
                  className={`h-3.5 w-3.5 ${tier !== "free" ? "text-amber-500 fill-current" : ""}`}
                />
                <span className="capitalize font-bold">{tier} Plan</span>
              </div>
              {tier !== "free" ? (
                <p className="text-xs text-muted-foreground">
                  Unlimited daily queries unlocked.
                </p>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground">20 / 50 daily queries used.</p>
                  <Link
                    to="/pricing"
                    className="inline-flex items-center justify-center w-full py-1.5 rounded-full bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 transition-all shadow-2xs"
                  >
                    Upgrade
                  </Link>
                </>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Overlay */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/30 lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden
        />
      )}

      {/* Main */}
      <div className="transition-all duration-300 lg:pl-16">
        <header className="sticky top-0 z-20 bg-background/85 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-4 px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                className="rounded-full p-1.5 hover:bg-muted lg:hidden"
                onClick={() => setOpen(true)}
                aria-label="Open sidebar"
              >
                <Menu className="h-4 w-4" />
              </button>
              <h1 className="truncate text-base font-semibold text-foreground">{title}</h1>
            </div>
            <div className="flex items-center gap-3">
              {/* Functional Role-Based Search Input & Command Palette */}
              <div ref={searchContainerRef} className="relative">
                <div
                  onClick={() => {
                    setIsSearchOpen(true);
                    searchInputRef.current?.focus();
                  }}
                  className={`hidden items-center gap-2 rounded-xl border border-border bg-background/60 backdrop-blur-md px-3.5 py-2 text-sm text-muted-foreground md:flex md:w-80 lg:w-96 cursor-text transition-all duration-200 ${
                    isSearchOpen
                      ? "ring-2 ring-primary/40 border-primary/60 shadow-lg"
                      : "hover:border-border/80 focus-within:border-primary/50"
                  }`}
                >
                  <Search className="h-4 w-4 text-muted-foreground shrink-0" />
                  <input
                    ref={searchInputRef}
                    id="global-search-input"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (!isSearchOpen) setIsSearchOpen(true);
                    }}
                    onFocus={() => setIsSearchOpen(true)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setSelectedSearchIndex((prev) =>
                          searchResults.length > 0 ? (prev + 1) % searchResults.length : 0,
                        );
                      } else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setSelectedSearchIndex((prev) =>
                          searchResults.length > 0
                            ? (prev - 1 + searchResults.length) % searchResults.length
                            : 0,
                        );
                      } else if (e.key === "Enter") {
                        e.preventDefault();
                        if (searchResults[selectedSearchIndex]) {
                          searchResults[selectedSearchIndex].onSelect();
                        }
                      } else if (e.key === "Escape") {
                        setIsSearchOpen(false);
                      }
                    }}
                    placeholder="Search your materials..."
                    className="bg-transparent border-none outline-none text-xs text-foreground placeholder-muted-foreground/70 flex-1 min-w-0"
                  />
                  {isSearching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground shrink-0" />
                  ) : searchQuery ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSearchQuery("");
                        searchInputRef.current?.focus();
                      }}
                      className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  ) : (
                    <Kbd className="shrink-0 bg-muted/60 text-xs px-1.5 py-0.5 rounded font-mono text-[10px]">
                      cmd + K
                    </Kbd>
                  )}
                </div>

                {/* Search Results Dropdown — only shown when materials match */}
                {isSearchOpen && searchQuery.trim() !== "" && searchResults.length > 0 && (
                  <div className="absolute left-0 mt-2 w-[calc(100vw-2rem)] sm:w-[480px] max-w-lg rounded-2xl border border-border/80 bg-popover text-popover-foreground shadow-[0_20px_50px_rgba(0,0,0,0.3)] dark:shadow-[0_25px_60px_rgba(0,0,0,0.9)] ring-1 ring-border/40 p-2 z-50 animate-fade-in origin-top-left">
                    <div className="px-3 py-2 text-xs font-semibold text-muted-foreground">
                      Open a material in chat
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-border/40">
                      {searchResults.map((item, idx) => {
                        const isSelected = idx === selectedSearchIndex;
                        return (
                          <button
                            type="button"
                            key={item.id}
                            onClick={() => item.onSelect()}
                            onMouseEnter={() => setSelectedSearchIndex(idx)}
                            className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left rounded-xl transition-colors ${
                              isSelected ? "bg-muted" : "hover:bg-muted/60"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-foreground truncate">{item.title}</div>
                              {item.subtitle && (
                                <p className="text-xs text-muted-foreground truncate mt-0.5">{item.subtitle}</p>
                              )}
                            </div>
                            <ArrowRight
                              className={`h-3.5 w-3.5 shrink-0 ${isSelected ? "text-foreground" : "text-muted-foreground/40"}`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Dynamic Notification Bell Dropdown */}
              <div className="relative notifications-trigger-container">
                <button
                  onClick={() => {
                    setShowNotifications(!showNotifications);
                    setShowUserDropdown(false);
                  }}
                  className="relative rounded-xl border border-border p-2 hover:bg-muted bg-elevated/20 transition duration-200"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {notifications.length > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[8px] font-bold text-white shadow-sm">
                      {notifications.length}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setShowNotifications(false)}
                    />
                    <div className="absolute right-0 mt-2.5 w-[calc(100vw-2rem)] sm:w-88 lg:w-96 max-w-sm rounded-2xl border border-border/80 bg-popover text-popover-foreground shadow-[0_20px_50px_rgba(0,0,0,0.3)] dark:shadow-[0_25px_60px_rgba(0,0,0,0.85)] low-light:shadow-[0_20px_50px_rgba(60,40,10,0.18)] ring-1 ring-border/40 overflow-hidden z-40 animate-fade-in origin-top-right">
                      <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5 border-b border-border/40">
                        <span className="text-[13px] font-bold text-foreground">
                          Notifications
                        </span>
                        <span
                          className="text-[13px] font-medium text-primary hover:underline cursor-pointer"
                          onClick={async () => {
                            setNotifications([]);
                            toast.success("All notifications marked as read.");
                            try {
                              const { data: userData } = await supabase.auth.getUser();
                              if (userData?.user) {
                                const uid = userData.user.id;
                                if (typeof window !== "undefined") {
                                  window.localStorage.setItem(
                                    `purelearn_notifications_read_at_${uid}`,
                                    new Date().toISOString(),
                                  );
                                }
                                CacheManager.invalidate(`user_shell_data_${uid}`);
                                await supabase
                                  .from("notifications")
                                  .update({ is_read: true })
                                  .eq("user_id", uid);
                              }
                            } catch {
                              /* ignored */
                            }
                          }}
                        >
                          Mark read
                        </span>
                      </div>
                      <div className="divide-y divide-border/40 max-h-80 overflow-y-auto overflow-x-hidden [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border/80">
                        {notifications.length === 0 ? (
                          <div className="px-4 py-6 text-center">
                            <div className="text-[13px] font-bold text-foreground">
                              All caught up!
                            </div>
                            <p className="text-[13px] text-muted-foreground mt-1 px-2 leading-relaxed">
                              No new study suggestions or note invitations at this time.
                            </p>
                          </div>
                        ) : (
                          notifications.map((notification) => (
                            <div
                              key={notification.id}
                              className="w-full px-4 py-2.5 transition hover:opacity-80 cursor-pointer min-w-0 overflow-hidden"
                            >
                              <div className="flex w-full items-baseline justify-between gap-2 min-w-0">
                                <div
                                  className="flex-1 text-[13px] font-bold text-foreground truncate min-w-0"
                                  title={notification.title}
                                >
                                  {notification.title}
                                </div>
                                <span className="text-xs text-muted-foreground shrink-0">
                                  {notification.time}
                                </span>
                              </div>
                              <p
                                className="w-full text-[13px] text-muted-foreground mt-0.5 truncate"
                                title={notification.message}
                              >
                                {notification.message}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Cognitive Accessibility Dropdown */}
              <div className="relative cognitive-trigger-container hidden sm:block">
                <button
                  onClick={() => {
                    setShowCognitiveDropdown(!showCognitiveDropdown);
                    setShowNotifications(false);
                    setShowUserDropdown(false);
                  }}
                  className={`relative rounded-xl border p-2 transition duration-200 ${mode !== "default" ? "border-primary bg-primary/10 text-primary hover:bg-primary/20" : "border-border bg-elevated/20 hover:bg-muted"}`}
                  aria-label="Cognitive Mode"
                  title="Cognitive Accessibility Options"
                >
                  <Glasses className="h-4 w-4" />
                </button>

                {showCognitiveDropdown && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setShowCognitiveDropdown(false)}
                    />
                    <div className="absolute right-0 mt-2.5 w-[calc(100vw-2rem)] sm:w-72 lg:w-80 max-w-xs rounded-2xl border border-border/80 bg-popover text-popover-foreground shadow-[0_20px_50px_rgba(0,0,0,0.3)] dark:shadow-[0_25px_60px_rgba(0,0,0,0.85)] low-light:shadow-[0_20px_50px_rgba(60,40,10,0.18)] ring-1 ring-border/40 p-5 z-40 animate-fade-in origin-top-right">
                      <div className="pb-3 border-b border-border/40">
                        <span className="text-sm font-semibold text-foreground">
                          Cognitive Profiles
                        </span>
                        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                          Adjust text rendering to match your processing style.
                        </p>
                      </div>

                      <div className="mt-2 divide-y divide-border/40">
                        <button
                          type="button"
                          onClick={() => {
                            setMode("default");
                            setShowCognitiveDropdown(false);
                          }}
                          className={`w-full flex items-center justify-between py-3 first:pt-1.5 last:pb-1.5 text-left text-sm transition hover:opacity-80 ${mode === "default" ? "text-primary font-semibold" : "text-foreground font-medium"}`}
                        >
                          <div>
                            Standard
                            <span className="block text-xs text-muted-foreground font-normal mt-0.5">
                              Default text rendering
                            </span>
                          </div>
                          {mode === "default" && <Check className="h-4 w-4 shrink-0" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMode("adhd");
                            setShowCognitiveDropdown(false);
                          }}
                          className={`w-full flex items-center justify-between py-3 first:pt-1.5 last:pb-1.5 text-left text-sm transition hover:opacity-80 ${mode === "adhd" ? "text-primary font-semibold" : "text-foreground font-medium"}`}
                        >
                          <div>
                            Bionic Reading
                            <span className="block text-xs text-muted-foreground font-normal mt-0.5">
                              Optimized for ADHD (Saccadic focus)
                            </span>
                          </div>
                          {mode === "adhd" && <Check className="h-4 w-4 shrink-0" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMode("dyslexia");
                            setShowCognitiveDropdown(false);
                          }}
                          className={`w-full flex items-center justify-between py-3 first:pt-1.5 last:pb-1.5 text-left text-sm transition hover:opacity-80 ${mode === "dyslexia" ? "text-primary font-semibold" : "text-foreground font-medium"}`}
                        >
                          <div>
                            Dyslexia Support
                            <span className="block text-xs text-muted-foreground font-normal mt-0.5">
                              Wider spacing and tailored fonts
                            </span>
                          </div>
                          {mode === "dyslexia" && <Check className="h-4 w-4 shrink-0" />}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Offline Network Pill Indicator */}
              {!isOnline && (
                <div
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 shadow-2xs select-none animate-fade-in"
                  title="Internet connection is unavailable. Offline reading mode is active."
                >
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                  </span>
                  <WifiOff className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Offline Mode</span>
                </div>
              )}

              {actions}

              {/* User Dropdown Menu */}
              <div className="relative profile-trigger-container">
                <button
                  onClick={() => {
                    setShowUserDropdown(!showUserDropdown);
                    setShowNotifications(false);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-elevated text-xs font-medium overflow-hidden hover:opacity-90 transition duration-200"
                  aria-label="Account"
                >
                  {profile?.avatarUrl ? (
                    <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : profile?.name ? (
                    profile.name.substring(0, 2).toUpperCase()
                  ) : (
                    "ST"
                  )}
                </button>

                {showUserDropdown && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setShowUserDropdown(false)}
                    />
                    <div className="absolute right-0 mt-2.5 w-[calc(100vw-2rem)] sm:w-56 max-w-xs rounded-xl border border-border bg-popover text-popover-foreground shadow-lg ring-1 ring-border/30 p-1.5 z-40 animate-fade-in origin-top-right">
                      {/* User identity header */}
                      <div className="px-3 py-2.5 border-b border-border/50 mb-1">
                        <div className="text-sm font-semibold text-foreground truncate">
                          {profile?.name || "Scholar User"}
                        </div>
                        <div className="text-xs text-muted-foreground truncate mt-0.5">
                          Logged in
                        </div>
                      </div>

                      {/* Nav items */}
                      <div className="space-y-0.5">
                        <Link
                          to="/app/settings"
                          search={{ tab: "profile" }}
                          onClick={() => setShowUserDropdown(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-sm text-foreground hover:bg-muted rounded-lg transition-colors"
                        >
                          <User className="h-4 w-4 text-muted-foreground shrink-0" />
                          My Profile
                        </Link>
                        <Link
                          to="/app/settings"
                          search={{ tab: "preferences" }}
                          onClick={() => setShowUserDropdown(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-sm text-foreground hover:bg-muted rounded-lg transition-colors"
                        >
                          <Settings className="h-4 w-4 text-muted-foreground shrink-0" />
                          Preferences
                        </Link>
                        <Link
                          to="/app/settings"
                          search={{ tab: "billing" }}
                          onClick={() => setShowUserDropdown(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-sm text-foreground hover:bg-muted rounded-lg transition-colors"
                        >
                          <CreditCard className="h-4 w-4 text-muted-foreground shrink-0" />
                          Billing &amp; Plan
                        </Link>
                      </div>

                      {/* Sign Out */}
                      <div className="border-t border-border/50 mt-1 pt-1">
                        <button
                          onClick={async () => {
                            setShowUserDropdown(false);
                            const tourCompleted = localStorage.getItem("purelearn_tour_completed");
                            const tourDismissed = localStorage.getItem("purelearn_tour_dismissed");
                            const tourSkipped = localStorage.getItem("purelearn_tour_skipped");
                            const cookieConsent = localStorage.getItem("purelearn_cookie_consent_v1");
                            await supabase.auth.signOut();
                            CacheManager.invalidate("");
                            localStorage.clear();
                            if (tourCompleted) localStorage.setItem("purelearn_tour_completed", tourCompleted);
                            if (tourDismissed) localStorage.setItem("purelearn_tour_dismissed", tourDismissed);
                            if (tourSkipped) localStorage.setItem("purelearn_tour_skipped", tourSkipped);
                            if (cookieConsent) localStorage.setItem("purelearn_cookie_consent_v1", cookieConsent);
                            window.location.href = "/auth/sign-in";
                          }}
                          className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-destructive hover:bg-destructive/10 rounded-lg transition-colors text-left"
                        >
                          <LogOut className="h-4 w-4 shrink-0" />
                          Sign Out
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Offline Network Warning Banner */}
        {!isOnline && (
          <div className="w-full bg-amber-500/10 border-b border-amber-500/30 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-300 backdrop-blur z-20 animate-fade-in">
            <div className="flex items-center gap-2">
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0">
                <WifiOff className="h-3.5 w-3.5" />
              </div>
              <span className="font-semibold">Internet Unavailable — Offline Reading Mode</span>
              <span className="text-muted-foreground hidden md:inline">
                · You can continue reading your saved materials, study notes, and flashcard decks. Live AI generations will resume once you reconnect.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-500/30 font-medium">
                Offline Cache Active
              </span>
            </div>
          </div>
        )}

        <main className="flex-1 min-h-0 overflow-hidden px-4 sm:px-6 py-6 pb-24 lg:pb-6">
          {children}
        </main>
      </div>

      {/* Fitts's Law: Mobile Bottom Navigation Dock (Natural thumb reach on mobile) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 inset-x-0 z-30 flex lg:hidden items-center justify-around border-t border-border/80 bg-background/95 backdrop-blur-xl px-2 py-1.5 shadow-[0_-4px_25px_rgba(0,0,0,0.12)] pb-[calc(env(safe-area-inset-bottom,0px)+0.375rem)]"
      >
        {[
          { to: "/app", label: "Dashboard", icon: LayoutGrid, exact: true },
          { to: "/app/library", label: "Library", icon: Library, exact: false },
          { to: "/app/notes", label: "Notes", icon: FileText, exact: false },
          { to: "/app/flashcards", label: "Cards", icon: Layers, exact: false },
          { to: "/app/settings", label: "Settings", icon: Settings, exact: false },
        ].map((item) => {
          const active = item.exact ? pathname === item.to : pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] px-2 py-1 rounded-xl transition-all duration-150 ${
                active
                  ? "text-primary font-bold scale-105"
                  : "text-muted-foreground hover:text-foreground active:scale-95"
              }`}
            >
              <item.icon className={`h-5 w-5 ${active ? "stroke-[2.5]" : "stroke-[1.75]"}`} />
              <span className="text-[10px] mt-0.5 tracking-tight font-medium">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {shortcutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 px-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-elevated/95 p-6 shadow-2xl animate-fade-in text-center">
            <h3 className="text-sm font-bold text-foreground mb-4">
              Accessibility Keyboard Shortcuts
            </h3>
            <div className="space-y-3.5 text-xs text-muted-foreground text-left mb-6">
              <div className="flex justify-between items-center">
                <span>Show Shortcuts Help</span>
                <span className="px-1.5 py-0.5 rounded border border-border bg-muted/60 font-mono text-[10px]">
                  Cmd + /
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>Start New Chat Session</span>
                <span className="px-1.5 py-0.5 rounded border border-border bg-muted/60 font-mono text-[10px]">
                  Cmd + N
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>Focus Chat Input</span>
                <span className="px-1.5 py-0.5 rounded border border-border bg-muted/60 font-mono text-[10px]">
                  Cmd + S
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>Close Modals / Help Overlay</span>
                <span className="px-1.5 py-0.5 rounded border border-border bg-muted/60 font-mono text-[10px]">
                  ESC
                </span>
              </div>
            </div>
            <button
              onClick={() => setShortcutModalOpen(false)}
              className="w-full py-2 bg-primary hover:opacity-90 text-primary-foreground text-xs font-bold rounded-full transition"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Interactive Guided App Tour */}
      <InteractiveAppTour />
    </div>
  );
}
