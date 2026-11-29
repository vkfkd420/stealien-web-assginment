import datasetText from "../../../../dataset/events.jsonl?raw";
import type { Role } from "../types";
import { emptyDb, nextId, type MockDb } from "./mockDb";
import { importApps, importEvents, parseJsonLines } from "./rules";

/** BE SeedDataInitializer 와 같은 계정·그룹·라이선스 구성 (DESIGN.md "테스트 데이터"). */
export const MOCK_PASSWORD = "Passw0rd!";

export function createSeedDb(dataset: string = datasetText): MockDb {
  const db = emptyDb();
  const lines = parseJsonLines(dataset);
  importApps(db, lines);
  importEvents(db, lines, "2026-10-15T00:00:00+09:00");

  const appIds = (...packageNames: string[]) =>
    packageNames
      .map((name) => db.apps.find((app) => app.packageName === name)?.id)
      .filter((id): id is number => id !== undefined);

  const group = (name: string, ...packageNames: string[]) => {
    const created = { id: nextId(db), name, licenseAppIds: appIds(...packageNames) };
    db.groups.push(created);
    return created;
  };
  const user = (loginId: string, name: string, role: Role, groupId: number | null, ...packageNames: string[]) => {
    const created = {
      id: nextId(db),
      loginId,
      password: MOCK_PASSWORD,
      name,
      role,
      groupId,
      enabled: true,
      licenseAppIds: appIds(...packageNames)
    };
    db.users.push(created);
    return created;
  };

  user("admin", "시스템 관리자", "ADMIN", null);
  const alpha = group("Alpha", "com.example.atlas.android", "com.example.atlas.ios", "com.example.beacon.android", "com.example.beacon.ios");
  const bravo = group(
    "Bravo",
    "com.example.cedar.android",
    "com.example.cedar.ios",
    "com.example.delta.android",
    "com.example.delta.ios",
    "com.example.atlas.ios"
  );
  const alphaAdmin = user("alpha-admin", "Alpha 그룹관리자", "GROUP_ADMIN", alpha.id);
  user("alpha-user1", "Alpha 사용자1", "USER", alpha.id, "com.example.atlas.android", "com.example.atlas.ios");
  user("alpha-user2", "Alpha 사용자2", "USER", alpha.id, "com.example.beacon.android");
  user("bravo-admin", "Bravo 그룹관리자", "GROUP_ADMIN", bravo.id);
  user("bravo-user1", "Bravo 사용자1", "USER", bravo.id, "com.example.cedar.android", "com.example.delta.ios");
  user("bravo-user2", "Bravo 사용자2", "USER", bravo.id);

  const now = "2026-10-15T00:00:00+09:00";
  db.savedQueries.push({
    id: nextId(db),
    name: "Atlas iOS 유형 A·B",
    ownerId: alphaAdmin.id,
    conditions: { appIds: appIds("com.example.atlas.ios"), detectCodes: ["010001", "010002"] },
    shared: true,
    createdAt: now,
    updatedAt: now
  });
  return db;
}
