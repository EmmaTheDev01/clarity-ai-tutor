import React, { createContext, useContext, useEffect, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { supabase } from "@/lib/supabase";

export type Theme = "light" | "dark" | "system";
export type Scaling = "compact" | "standard" | "comfortable";

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  scaling: Scaling;
  setScaling: (scaling: Scaling) => void;
  lowLight: boolean;
  setLowLight: (enabled: boolean) => void;
  lowLightIntensity: number;
  setLowLightIntensity: (intensity: number) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const DEFAULT_LOW_LIGHT_INTENSITY = 50;

function clampIntensity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_LOW_LIGHT_INTENSITY;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");
  const [scaling, setScalingState] = useState<Scaling>("standard");
  const [lowLight, setLowLightState] = useState<boolean>(false);
  const [lowLightIntensity, setLowLightIntensityState] = useState<number>(DEFAULT_LOW_LIGHT_INTENSITY);
  const pathname = useLocation({ select: (location) => location.pathname });
  const isWorkspaceRoute =
    pathname === "/app" ||
    pathname.startsWith("/app/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/teacher" ||
    pathname.startsWith("/teacher/");

  useEffect(() => {
    const savedTheme = localStorage.getItem("purelearn-theme");
    if (savedTheme === "low-light") {
      // Migrate legacy standalone "low-light" theme to Light + Low Light overlay
      setThemeState("light");
      setLowLightState(true);
      localStorage.setItem("purelearn-theme", "light");
      localStorage.setItem("purelearn-low-light", "true");
    } else if (savedTheme && ["light", "dark", "system"].includes(savedTheme)) {
      setThemeState(savedTheme as Theme);
    }

    const savedLowLight = localStorage.getItem("purelearn-low-light");
    if (savedLowLight !== null) {
      setLowLightState(savedLowLight === "true");
    }

    const savedScaling = localStorage.getItem("purelearn-scaling") as Scaling;
    if (savedScaling && ["compact", "standard", "comfortable"].includes(savedScaling)) {
      setScalingState(savedScaling);
    }

    const savedIntensity = localStorage.getItem("purelearn-low-light-intensity");
    if (savedIntensity !== null) {
      setLowLightIntensityState(clampIntensity(Number(savedIntensity)));
    }

    // Attempt to sync base theme from database
    const syncFromDb = async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user) {
        const { data } = await supabase
          .from("profiles")
          .select("theme_preference")
          .eq("id", userData.user.id)
          .maybeSingle();

        const pref = data?.theme_preference;
        if (pref === "low-light") {
          setThemeState("light");
          setLowLightState(true);
          localStorage.setItem("purelearn-theme", "light");
          localStorage.setItem("purelearn-low-light", "true");
        } else if (pref && ["light", "dark", "system"].includes(pref)) {
          setThemeState(pref as Theme);
          localStorage.setItem("purelearn-theme", pref);
        }
      }
    };
    syncFromDb();
  }, []);

  useEffect(() => {
    const applyThemeClasses = () => {
      const root = window.document.documentElement;
      root.classList.remove("light", "dark", "low-light");

      // Theme preferences are for the authenticated workspace only. Marketing,
      // auth, and legal pages always use the light palette.
      if (!isWorkspaceRoute) {
        root.classList.add("light");
        root.style.removeProperty("--low-light-warmth");
        return;
      }

      const resolvedBase =
        theme === "system"
          ? window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light"
          : theme;

      root.classList.add(resolvedBase);

      if (lowLight) {
        root.classList.add("low-light");
        root.style.setProperty("--low-light-warmth", String(lowLightIntensity / 100));
      } else {
        root.style.removeProperty("--low-light-warmth");
      }
    };

    applyThemeClasses();

    if (isWorkspaceRoute && theme === "system") {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      media.addEventListener("change", applyThemeClasses);
      return () => media.removeEventListener("change", applyThemeClasses);
    }
  }, [isWorkspaceRoute, theme, lowLight, lowLightIntensity]);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove("text-sm", "text-base", "text-lg");
    if (scaling === "compact") {
      root.classList.add("text-sm");
    } else if (scaling === "standard") {
      root.classList.add("text-base");
    } else if (scaling === "comfortable") {
      root.classList.add("text-lg");
    }
  }, [scaling]);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    localStorage.setItem("purelearn-theme", newTheme);
  };

  const setScaling = (newScaling: Scaling) => {
    setScalingState(newScaling);
    localStorage.setItem("purelearn-scaling", newScaling);
  };

  const setLowLight = (enabled: boolean) => {
    setLowLightState(enabled);
    localStorage.setItem("purelearn-low-light", String(enabled));
  };

  const setLowLightIntensity = (intensity: number) => {
    const clamped = clampIntensity(intensity);
    setLowLightIntensityState(clamped);
    localStorage.setItem("purelearn-low-light-intensity", String(clamped));
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        scaling,
        setScaling,
        lowLight,
        setLowLight,
        lowLightIntensity,
        setLowLightIntensity,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
