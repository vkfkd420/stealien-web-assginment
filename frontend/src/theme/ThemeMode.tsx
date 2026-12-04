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
 * antd 테마. Stripe 대시보드 톤을 참고했다.
 * 라이트: 남색이 살짝 섞인 무채색 글자 + 인디고(#635bff) 주 버튼, 흰 본문 + 옅은 회색 사이드바.
 * 다크: 같은 계열의 어두운 남색 면 + 밝은 인디고.
 * styles.css 의 :root / [data-theme="dark"] 변수와 값을 맞춘다.
 */
export function buildTheme(resolved: ResolvedTheme): ThemeConfig {
  const dark = resolved === "dark";
  const font =
    '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  return {
    algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: dark ? "#7a73ff" : "#635bff",
      colorInfo: dark ? "#7a73ff" : "#635bff",
      colorLink: dark ? "#a29dff" : "#533afd",
      colorBgLayout: dark ? "#0c0e14" : "#f8f9fb",
      colorBgContainer: dark ? "#12151d" : "#ffffff",
      colorBgElevated: dark ? "#181c26" : "#ffffff",
      colorText: dark ? "#f2f4f7" : "#1a1b25",
      colorTextSecondary: dark ? "#9aa3b2" : "#687385",
      colorTextTertiary: dark ? "#6c7586" : "#a3acb9",
      colorBorder: dark ? "#2a3040" : "#d5dbe1",
      colorBorderSecondary: dark ? "#1f2431" : "#ebeef1",
      borderRadius: 8,
      borderRadiusLG: 12,
      controlHeight: 36,
      fontFamily: font,
      boxShadowSecondary: dark
        ? "0 12px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.06)"
        : "0 15px 35px rgba(50, 50, 93, 0.1), 0 5px 15px rgba(0, 0, 0, 0.07)"
    },
    components: {
      Layout: { siderBg: dark ? "#0c0e14" : "#f8f9fb", bodyBg: dark ? "#0c0e14" : "#f8f9fb" },
      Menu: {
        itemBg: "transparent",
        itemColor: dark ? "#b4bcc9" : "#414552",
        itemHoverBg: dark ? "#181c26" : "#eef0f4",
        itemHoverColor: dark ? "#f2f4f7" : "#1a1b25",
        itemSelectedBg: dark ? "rgba(122, 115, 255, 0.14)" : "#eeedff",
        itemSelectedColor: dark ? "#b3aeff" : "#533afd",
        itemActiveBg: dark ? "#1f2431" : "#e6e8ee",
        itemHeight: 34,
        itemMarginInline: 10,
        itemMarginBlock: 1,
        itemBorderRadius: 7,
        activeBarBorderWidth: 0
      },
      Card: { headerFontSize: 15, headerHeightSM: 50 },
      Table: {
        headerBg: dark ? "#12151d" : "#ffffff",
        headerColor: dark ? "#9aa3b2" : "#687385",
        headerSplitColor: "transparent",
        rowHoverBg: dark ? "#161a24" : "#f8f9fb",
        rowExpandedBg: dark ? "#0f1219" : "#fbfbfd",
        bodySortBg: "transparent",
        headerSortActiveBg: dark ? "#161a24" : "#f8f9fb",
        headerSortHoverBg: dark ? "#161a24" : "#f3f4f7",
        borderColor: dark ? "#1f2431" : "#ebeef1"
      },
      Button: { primaryShadow: "none", defaultShadow: "none", dangerShadow: "none", fontWeight: 500 },
      Tag: { defaultBg: dark ? "#1c2130" : "#f3f4f7" },
      Segmented: { itemSelectedBg: dark ? "#262c3a" : "#ffffff", trackBg: dark ? "#181c26" : "#eef0f4" },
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
