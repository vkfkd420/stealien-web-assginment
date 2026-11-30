import { theme as antdTheme, type ThemeConfig } from "antd";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_MODE_LABEL: Record<ThemeMode, string> = { light: "라이트", dark: "다크", system: "시스템 설정" };

/** index.html 의 인라인 스크립트와 같은 키를 쓴다(첫 화면 깜빡임 방지). */
const STORAGE_KEY = "theme-mode";

function readStoredMode(): ThemeMode {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" || value === "system" ? value : "system";
  } catch {
    // 사생활 보호 모드 등에서 저장소를 못 쓰면 시스템 설정을 따른다.
    return "system";
  }
}

function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches === true;
}

/**
 * antd 테마. 라이트는 뉴트럴(zinc) + 검정 주 버튼, 다크는 같은 톤의 어두운 면 + 바이올렛 주 버튼.
 * styles.css 의 :root / [data-theme="dark"] 변수와 값을 맞춘다.
 */
export function buildTheme(resolved: ResolvedTheme): ThemeConfig {
  const dark = resolved === "dark";
  const font = '-apple-system, BlinkMacSystemFont, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  return {
    algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: dark ? "#7c6cff" : "#18181b",
      colorInfo: dark ? "#8b7dff" : "#6d5dfc",
      colorLink: dark ? "#a397ff" : "#6d5dfc",
      colorBgLayout: dark ? "#09090b" : "#fafafa",
      colorBgContainer: dark ? "#111113" : "#ffffff",
      colorBgElevated: dark ? "#18181b" : "#ffffff",
      colorText: dark ? "#fafafa" : "#09090b",
      colorTextSecondary: dark ? "#a1a1aa" : "#71717a",
      colorTextTertiary: dark ? "#71717a" : "#a1a1aa",
      colorBorder: dark ? "#2e2e33" : "#e4e4e7",
      colorBorderSecondary: dark ? "#232326" : "#ececf0",
      borderRadius: 8,
      borderRadiusLG: 14,
      controlHeight: 36,
      fontFamily: font,
      boxShadowSecondary: dark
        ? "0 12px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.06)"
        : "0 8px 30px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0, 0, 0, 0.04)"
    },
    components: {
      Layout: { siderBg: dark ? "#09090b" : "#fafafa", bodyBg: dark ? "#09090b" : "#fafafa" },
      Menu: {
        itemBg: "transparent",
        itemColor: dark ? "#a1a1aa" : "#52525b",
        itemHoverBg: dark ? "#18181b" : "#f0f0f2",
        itemHoverColor: dark ? "#fafafa" : "#09090b",
        itemSelectedBg: dark ? "#202023" : "#ececef",
        itemSelectedColor: dark ? "#fafafa" : "#09090b",
        itemActiveBg: dark ? "#27272a" : "#e8e8eb",
        itemHeight: 36,
        itemMarginInline: 10,
        itemMarginBlock: 2,
        itemBorderRadius: 8,
        activeBarBorderWidth: 0
      },
      Card: { headerFontSize: 14, headerHeightSM: 44 },
      Table: {
        headerBg: dark ? "#151517" : "#fafafa",
        headerColor: dark ? "#a1a1aa" : "#71717a",
        headerSplitColor: "transparent",
        rowHoverBg: dark ? "#161618" : "#fafafa",
        borderColor: dark ? "#232326" : "#f0f0f2"
      },
      Button: { primaryShadow: "none", defaultShadow: "none", dangerShadow: "none", fontWeight: 500 },
      Tag: { defaultBg: dark ? "#1c1c1f" : "#f4f4f5" },
      Segmented: { itemSelectedBg: dark ? "#27272a" : "#ffffff", trackBg: dark ? "#18181b" : "#f4f4f5" },
      Modal: { titleFontSize: 16 }
    }
  };
}

interface ThemeModeState {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  setMode(mode: ThemeMode): void;
}

const ThemeModeContext = createContext<ThemeModeState | null>(null);

export function ThemeModeProvider({ children }: { children(resolved: ResolvedTheme): ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(readStoredMode);
  const [systemDark, setSystemDark] = useState(systemPrefersDark);

  // 시스템 설정을 따를 때 OS 테마가 바뀌면 바로 반영한다.
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return;
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const resolved: ResolvedTheme = mode === "system" ? (systemDark ? "dark" : "light") : mode;

  // CSS 변수(styles.css)는 html 의 data-theme 로 바꾼다.
  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;
  }, [resolved]);

  const value = useMemo<ThemeModeState>(
    () => ({
      mode,
      resolved,
      setMode: (next) => {
        setModeState(next);
        try {
          window.localStorage.setItem(STORAGE_KEY, next);
        } catch {
          // 저장하지 못해도 이번 화면에는 적용한다.
        }
      }
    }),
    [mode, resolved]
  );

  return <ThemeModeContext.Provider value={value}>{children(resolved)}</ThemeModeContext.Provider>;
}

export function useThemeMode(): ThemeModeState {
  const value = useContext(ThemeModeContext);
  if (!value) throw new Error("useThemeMode 는 ThemeModeProvider 안에서만 쓸 수 있습니다.");
  return value;
}
