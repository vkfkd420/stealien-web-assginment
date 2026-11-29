import type {
  AppImportResult,
  EventImportResult,
  EventSummary,
  SearchCondition
} from "../types";
import { nextId, type MockDb, type MockEvent, type MockUser } from "./mockDb";

// BE 서비스 계층과 같은 업무 규칙. 화면 없이 단위 테스트할 수 있도록 순수 함수로 둔다.

const OS_TYPES = new Set(["aos", "ios"]);
const DETECT_CODE = /^\d{1,20}$/;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

export interface ParsedLine {
  line: number;
  value: Record<string, unknown> | null;
  error: string | null;
}

export function parseJsonLines(text: string): ParsedLine[] {
  const result: ParsedLine[] = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    if (!raw.trim()) return;
    const line = index + 1;
    try {
      const value: unknown = JSON.parse(raw);
      if (value === null || typeof value !== "object" || Array.isArray(value)) {
        result.push({ line, value: null, error: "JSON 객체가 아닙니다." });
      } else {
        result.push({ line, value: value as Record<string, unknown>, error: null });
      }
    } catch {
      result.push({ line, value: null, error: "JSON 형식이 올바르지 않습니다." });
    }
  });
  return result;
}

/** 문자열 필드만 허용 (숫자로 들어온 detect_code 등은 이미 앞자리 0이 손실됐을 수 있다). */
function text(value: Record<string, unknown>, field: string): string | null {
  const raw = value[field];
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

/** ADMIN: 전체(null) / GROUP_ADMIN: 그룹 라이선스 / USER: 그룹 라이선스 ∩ 개인 라이선스 */
export function accessibleAppIds(db: MockDb, user: MockUser): Set<number> | null {
  if (user.role === "ADMIN") return null;
  const group = db.groups.find((g) => g.id === user.groupId);
  const groupIds = new Set(group?.licenseAppIds ?? []);
  if (user.role === "GROUP_ADMIN") return groupIds;
  return new Set(user.licenseAppIds.filter((id) => groupIds.has(id)));
}

/** 요청한 앱 조건과 권한을 합친다. 권한 밖의 앱은 빼고 excluded 로 알려준다. */
export function resolveScope(db: MockDb, user: MockUser, condition: SearchCondition) {
  const scope = accessibleAppIds(db, user);
  const requested = [...new Set(condition.appIds ?? [])];
  if (scope === null) {
    return { appIds: requested.length ? new Set(requested) : null, excludedAppIds: [] as number[] };
  }
  if (!requested.length) {
    return { appIds: scope, excludedAppIds: [] as number[] };
  }
  return {
    appIds: new Set(requested.filter((id) => scope.has(id))),
    excludedAppIds: requested.filter((id) => !scope.has(id))
  };
}

export function matchesCondition(event: MockEvent, condition: SearchCondition, appIds: Set<number> | null): boolean {
  if (appIds && !appIds.has(event.appId)) return false;
  const occurred = Date.parse(event.occurredAt);
  if (condition.from && occurred < Date.parse(condition.from)) return false;
  if (condition.to && occurred >= Date.parse(condition.to)) return false;
  if (condition.osType && event.osType !== condition.osType) return false;
  if (condition.appVersion && event.appVersion !== condition.appVersion) return false;
  if (condition.detectCodes?.length && !condition.detectCodes.includes(event.detectCode)) return false;
  if (condition.device?.trim() && !event.device.toLowerCase().includes(condition.device.trim().toLowerCase())) return false;
  if (condition.keyword?.trim() && !event.eventId.toLowerCase().includes(condition.keyword.trim().toLowerCase())) return false;
  return true;
}

export function kstDate(iso: string): string {
  return new Date(Date.parse(iso) + KST_OFFSET_MS).toISOString().slice(0, 10);
}

export function summarize(db: MockDb, events: MockEvent[], excludedAppIds: number[]): EventSummary {
  const byCode = new Map<string, number>();
  const byApp = new Map<number, number>();
  const byDate = new Map<string, number>();
  for (const event of events) {
    byCode.set(event.detectCode, (byCode.get(event.detectCode) ?? 0) + 1);
    byApp.set(event.appId, (byApp.get(event.appId) ?? 0) + 1);
    const date = kstDate(event.occurredAt);
    byDate.set(date, (byDate.get(date) ?? 0) + 1);
  }
  const sorted = (map: Map<string, number>) =>
    [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, count]) => ({ key, count }));
  return {
    total: events.length,
    byDetectCode: sorted(byCode),
    byApp: [...byApp.entries()]
      .map(([appId, count]) => {
        const app = db.apps.find((a) => a.id === appId)!;
        return { appId, packageName: app.packageName, appName: app.appName, count };
      })
      .sort((a, b) => b.count - a.count || a.packageName.localeCompare(b.packageName)),
    byDate: sorted(byDate),
    excludedAppIds
  };
}

/** 이벤트 JSONL 에서 미등록 앱만 등록한다. 같은 package_name 은 처음 나온 줄을 쓴다. */
export function importApps(db: MockDb, lines: ParsedLine[]): AppImportResult {
  const result: AppImportResult = { created: 0, skipped: 0, errors: [] };
  const seen = new Set<string>();
  for (const { line, value, error } of lines) {
    if (!value) {
      result.errors.push({ line, message: error! });
      continue;
    }
    const packageName = text(value, "package_name");
    const appName = text(value, "app_name");
    const osType = text(value, "osType");
    if (!packageName || !appName || !osType || !OS_TYPES.has(osType)) {
      result.errors.push({ line, message: "package_name, app_name, osType(aos|ios) 값이 필요합니다." });
      continue;
    }
    if (seen.has(packageName)) continue;
    seen.add(packageName);
    if (db.apps.some((app) => app.packageName === packageName)) {
      result.skipped += 1;
      continue;
    }
    db.apps.push({ id: nextId(db), packageName, appName, osType: osType as "aos" | "ios", enabled: true });
    result.created += 1;
  }
  return result;
}

/** BE EventService.importLines 와 같은 검증·멱등 규칙. */
export function importEvents(db: MockDb, lines: ParsedLine[], now = new Date().toISOString()): EventImportResult {
  const result: EventImportResult = { total: lines.length, inserted: 0, duplicated: 0, rejected: 0, errors: [] };
  const existing = new Set(db.events.map((event) => event.eventId));

  for (const { line, value, error } of lines) {
    if (!value) {
      result.errors.push({ line, eventId: null, message: error! });
      continue;
    }
    const eventId = text(value, "event_id");
    try {
      if (!eventId) throw new Error("event_id 가 없습니다.");
      const required = (field: string) => {
        const v = text(value, field);
        if (!v) throw new Error(`${field} 값이 없거나 문자열이 아닙니다.`);
        return v;
      };
      const packageName = required("package_name");
      const appVersion = required("app_version");
      const osType = required("osType");
      const device = required("device");
      const occurredAt = required("occurred_at");
      if ("detect_code" in value && typeof value.detect_code !== "string") {
        throw new Error("detect_code 는 문자열이어야 합니다(앞자리 0 보존).");
      }
      const detectCode = required("detect_code");
      if (!DETECT_CODE.test(detectCode)) throw new Error("detect_code 는 숫자 문자열이어야 합니다.");
      const appVer = text(value, "appVer");
      if (appVer && appVer !== appVersion) throw new Error("appVer 와 app_version 이 다릅니다.");
      if (!/[+-]\d{2}:\d{2}$|Z$/.test(occurredAt) || Number.isNaN(Date.parse(occurredAt))) {
        throw new Error("occurred_at 은 시간대를 포함한 ISO 8601 형식이어야 합니다.");
      }
      const app = db.apps.find((a) => a.packageName === packageName);
      if (!app) throw new Error(`등록되지 않은 앱입니다: ${packageName}`);
      if (!app.enabled) throw new Error(`비활성화된 앱입니다: ${packageName}`);
      if (app.osType !== osType) throw new Error(`앱의 OS(${app.osType})와 osType(${osType})이 다릅니다.`);

      if (existing.has(eventId)) {
        result.duplicated += 1;
        continue;
      }
      existing.add(eventId);
      db.events.push({
        id: nextId(db),
        eventId,
        appId: app.id,
        appVersion,
        osType: app.osType,
        device,
        detectCode,
        occurredAt,
        collectedAt: now
      });
      result.inserted += 1;
    } catch (e) {
      result.errors.push({ line, eventId, message: (e as Error).message });
    }
  }
  result.rejected = result.errors.length;
  result.errors = result.errors.slice(0, 100);
  return result;
}
