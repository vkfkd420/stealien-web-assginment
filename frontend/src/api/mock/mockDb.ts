import type { OsType, Role, SearchCondition } from "../types";

// mock 환경의 저장 구조. BE 엔티티와 같은 관계를 id 참조로 표현한다.

export interface MockApp {
  id: number;
  packageName: string;
  appName: string;
  osType: OsType;
  enabled: boolean;
}

export interface MockGroup {
  id: number;
  name: string;
  licenseAppIds: number[];
}

export interface MockUser {
  id: number;
  loginId: string;
  /** mock 전용. 실제 BE 는 BCrypt 해시로 저장한다. */
  password: string;
  name: string;
  role: Role;
  groupId: number | null;
  enabled: boolean;
  licenseAppIds: number[];
}

export interface MockEvent {
  id: number;
  eventId: string;
  appId: number;
  appVersion: string;
  osType: OsType;
  device: string;
  detectCode: string;
  occurredAt: string;
  collectedAt: string;
}

export interface MockSavedQuery {
  id: number;
  name: string;
  ownerId: number;
  conditions: SearchCondition;
  shared: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MockDb {
  apps: MockApp[];
  groups: MockGroup[];
  users: MockUser[];
  events: MockEvent[];
  savedQueries: MockSavedQuery[];
  sequence: number;
}

export function emptyDb(): MockDb {
  return { apps: [], groups: [], users: [], events: [], savedQueries: [], sequence: 0 };
}

export function nextId(db: MockDb): number {
  db.sequence += 1;
  return db.sequence;
}
