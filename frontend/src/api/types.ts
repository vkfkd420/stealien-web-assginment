// FE·BE 공통 API 계약. BE 의 *Dto 레코드와 1:1 로 맞춘다.

export type Role = "ADMIN" | "GROUP_ADMIN" | "USER";
export type OsType = "aos" | "ios";

export interface App {
  id: number;
  packageName: string;
  appName: string;
  osType: OsType;
  enabled: boolean;
}

export interface User {
  id: number;
  loginId: string;
  name: string;
  role: Role;
  groupId: number | null;
  groupName: string | null;
  enabled: boolean;
  licenseAppIds: number[];
}

export interface Me {
  user: User;
  /** 조회 권한이 있는 앱. ADMIN 은 비활성 앱 포함 전체. */
  accessibleApps: App[];
}

export interface Group {
  id: number;
  name: string;
  licenseAppIds: number[];
  memberCount: number;
}

export interface SecurityEvent {
  id: number;
  eventId: string;
  appId: number;
  packageName: string;
  appName: string;
  appVersion: string;
  osType: OsType;
  device: string;
  detectCode: string;
  occurredAt: string;
  collectedAt: string;
}

/** 이벤트 조회 조건. 저장된 조회 조건의 내용이기도 하다. from 이상, to 미만(ISO 8601, 시간대 포함). */
export interface SearchCondition {
  from?: string | null;
  to?: string | null;
  appIds?: number[] | null;
  osType?: string | null;
  appVersion?: string | null;
  detectCodes?: string[] | null;
  device?: string | null;
  keyword?: string | null;
}

export type SortDirection = "asc" | "desc";

export interface EventPage {
  content: SecurityEvent[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  /** 조건에 있었지만 조회 권한이 없어 제외된 앱 */
  excludedAppIds: number[];
}

export interface CountItem {
  key: string;
  count: number;
}

export interface AppCount {
  appId: number;
  packageName: string;
  appName: string;
  count: number;
}

export interface EventSummary {
  total: number;
  byDetectCode: CountItem[];
  byApp: AppCount[];
  byDate: CountItem[];
  excludedAppIds: number[];
}

export interface EventOptions {
  detectCodes: string[];
  appVersions: string[];
}

export interface EventImportResult {
  total: number;
  inserted: number;
  duplicated: number;
  rejected: number;
  errors: { line: number; eventId: string | null; message: string }[];
}

export interface AppImportResult {
  created: number;
  skipped: number;
  errors: { line: number; message: string }[];
}

export interface SavedQuery {
  id: number;
  name: string;
  conditions: SearchCondition;
  shared: boolean;
  ownerId: number;
  ownerName: string;
  mine: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AppCreateRequest {
  packageName: string;
  appName: string;
  osType: OsType;
}

export interface AppUpdateRequest {
  appName: string;
  enabled: boolean;
}

export interface UserCreateRequest {
  loginId: string;
  password: string;
  name: string;
  role: Role;
  groupId: number | null;
}

export interface UserUpdateRequest {
  name: string;
  /** 비우면 변경하지 않음 */
  password?: string | null;
  role: Role;
  groupId: number | null;
  enabled: boolean;
}

export interface SavedQueryRequest {
  name: string;
  conditions: SearchCondition;
  shared: boolean;
}

export interface ApiErrorBody {
  code: string;
  message: string;
}
