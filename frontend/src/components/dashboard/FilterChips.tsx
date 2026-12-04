import { CloseOutlined } from "@ant-design/icons";
import type { App } from "../../api/types";
import type { DashboardFilters } from "../../utils/conditions";
import { detectCodeLabel, OS_LABEL } from "../../utils/format";

interface Props {
  filters: DashboardFilters;
  apps: App[];
  onChange(filters: DashboardFilters): void;
}

interface Chip {
  key: string;
  label: string;
  value: string;
  remove(): DashboardFilters;
}

/**
 * 적용 중인 조회 조건을 칩으로 보여주고, × 로 그 조건만 뺀다(Cloudflare Security Events 의 필터 칩).
 * 조건은 URL 이 기준이므로 칩을 빼면 URL 이 바뀌고 결과를 다시 읽는다.
 */
export default function FilterChips({ filters, apps, onChange }: Props) {
  const appName = (id: number) => apps.find((app) => app.id === id)?.appName ?? `앱 #${id}`;
  const chips: Chip[] = [];

  if (filters.dateFrom || filters.dateTo) {
    chips.push({
      key: "range",
      label: "기간",
      value: `${filters.dateFrom ?? "처음"} ~ ${filters.dateTo ?? "최근"}`,
      remove: () => ({ ...filters, dateFrom: undefined, dateTo: undefined })
    });
  }
  filters.appIds.forEach((id) =>
    chips.push({ key: `app-${id}`, label: "앱", value: appName(id), remove: () => ({ ...filters, appIds: filters.appIds.filter((v) => v !== id) }) })
  );
  filters.detectCodes.forEach((code) =>
    chips.push({
      key: `code-${code}`,
      label: "탐지 유형",
      value: detectCodeLabel(code),
      remove: () => ({ ...filters, detectCodes: filters.detectCodes.filter((v) => v !== code) })
    })
  );
  if (filters.osType) {
    chips.push({ key: "os", label: "OS", value: OS_LABEL[filters.osType] ?? filters.osType, remove: () => ({ ...filters, osType: undefined }) });
  }
  if (filters.appVersion) {
    chips.push({ key: "version", label: "버전", value: filters.appVersion, remove: () => ({ ...filters, appVersion: undefined }) });
  }
  if (filters.device) {
    chips.push({ key: "device", label: "기기", value: filters.device, remove: () => ({ ...filters, device: undefined }) });
  }
  if (filters.keyword) {
    chips.push({ key: "keyword", label: "이벤트 ID", value: filters.keyword, remove: () => ({ ...filters, keyword: undefined }) });
  }

  if (!chips.length) return null;

  return (
    <div className="filter-chips" aria-label="적용된 조회 조건">
      <span className="filter-chips-title">적용된 조건</span>
      {chips.map((chip) => (
        <span key={chip.key} className="filter-chip">
          <span className="filter-chip-label">{chip.label}</span>
          <span className="filter-chip-value">{chip.value}</span>
          <button type="button" aria-label={`${chip.label} 조건 빼기`} onClick={() => onChange(chip.remove())}>
            <CloseOutlined />
          </button>
        </span>
      ))}
      <button type="button" className="filter-chips-clear" onClick={() => onChange({ appIds: [], detectCodes: [] })}>
        모두 지우기
      </button>
    </div>
  );
}
