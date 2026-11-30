import { DesktopOutlined, MoonOutlined, SunOutlined } from "@ant-design/icons";
import { Segmented, Tooltip } from "antd";
import type { ReactNode } from "react";
import { THEME_MODE_LABEL, useThemeMode, type ThemeMode } from "../../theme/ThemeMode";

export const THEME_MODE_ICON: Record<ThemeMode, ReactNode> = {
  light: <SunOutlined />,
  dark: <MoonOutlined />,
  system: <DesktopOutlined />
};

/** 라이트 / 다크 / 시스템 설정 전환 */
export default function ThemeToggle() {
  const { mode, setMode } = useThemeMode();
  return (
    <Segmented
      size="small"
      className="theme-toggle"
      value={mode}
      onChange={(value) => setMode(value as ThemeMode)}
      options={(["light", "dark", "system"] as ThemeMode[]).map((value) => ({
        value,
        label: (
          <Tooltip title={THEME_MODE_LABEL[value]}>
            <span aria-label={THEME_MODE_LABEL[value]}>{THEME_MODE_ICON[value]}</span>
          </Tooltip>
        )
      }))}
    />
  );
}
