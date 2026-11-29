import dayjs from "dayjs";
import type { SearchCondition } from "../api/types";
import { KST_OFFSET_MINUTES } from "./format";

/**
 * 화면의 필터 상태. 기간은 KST 날짜(YYYY-MM-DD, 양 끝 포함)로 다루고,
 * API 조건으로 바꿀 때 [from 00:00+09:00, to 다음날 00:00+09:00) 로 변환한다.
 */
export interface DashboardFilters {
  dateFrom?: string;
  dateTo?: string;
  appIds: number[];
  osType?: string;
  appVersion?: string;
  detectCodes: string[];
  device?: string;
  keyword?: string;
}

export const EMPTY_FILTERS: DashboardFilters = { appIds: [], detectCodes: [] };

const KST = "+09:00";

export function toSearchCondition(filters: DashboardFilters): SearchCondition {
  return {
    from: filters.dateFrom ? `${filters.dateFrom}T00:00:00${KST}` : null,
    to: filters.dateTo ? `${dayjs(filters.dateTo).add(1, "day").format("YYYY-MM-DD")}T00:00:00${KST}` : null,
    appIds: filters.appIds.length ? filters.appIds : null,
    osType: filters.osType || null,
    appVersion: filters.appVersion || null,
    detectCodes: filters.detectCodes.length ? filters.detectCodes : null,
    device: filters.device?.trim() || null,
    keyword: filters.keyword?.trim() || null
  };
}

/** 저장된 조회 조건(SearchCondition)을 화면 필터로 되돌린다. */
export function fromSearchCondition(condition: SearchCondition): DashboardFilters {
  const kstDate = (iso: string) => dayjs(iso).utcOffset(KST_OFFSET_MINUTES).format("YYYY-MM-DD");
  return {
    dateFrom: condition.from ? kstDate(condition.from) : undefined,
    dateTo: condition.to ? dayjs(kstDate(condition.to)).subtract(1, "day").format("YYYY-MM-DD") : undefined,
    appIds: condition.appIds ?? [],
    osType: condition.osType ?? undefined,
    appVersion: condition.appVersion ?? undefined,
    detectCodes: condition.detectCodes ?? [],
    device: condition.device ?? undefined,
    keyword: condition.keyword ?? undefined
  };
}

/** URL 쿼리스트링 ↔ 필터. 링크를 복사하면 같은 조건이 열린다. */
export function filtersToParams(filters: DashboardFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.dateFrom) params.set("from", filters.dateFrom);
  if (filters.dateTo) params.set("to", filters.dateTo);
  filters.appIds.forEach((id) => params.append("app", String(id)));
  if (filters.osType) params.set("os", filters.osType);
  if (filters.appVersion) params.set("version", filters.appVersion);
  filters.detectCodes.forEach((code) => params.append("code", code));
  if (filters.device?.trim()) params.set("device", filters.device.trim());
  if (filters.keyword?.trim()) params.set("q", filters.keyword.trim());
  return params;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function paramsToFilters(params: URLSearchParams): DashboardFilters {
  const date = (key: string) => {
    const value = params.get(key);
    return value && DATE.test(value) ? value : undefined;
  };
  return {
    dateFrom: date("from"),
    dateTo: date("to"),
    appIds: params.getAll("app").map(Number).filter((id) => Number.isInteger(id) && id > 0),
    osType: params.get("os") ?? undefined,
    appVersion: params.get("version") ?? undefined,
    detectCodes: params.getAll("code"),
    device: params.get("device") ?? undefined,
    keyword: params.get("q") ?? undefined
  };
}
