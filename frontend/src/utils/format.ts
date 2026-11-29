import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import type { Role } from "../api/types";

dayjs.extend(utc);

/** 데이터셋과 같은 KST(+09:00) 기준으로 표시한다. */
export const KST_OFFSET_MINUTES = 9 * 60;

export function formatKst(iso: string): string {
  return dayjs(iso).utcOffset(KST_OFFSET_MINUTES).format("YYYY-MM-DD HH:mm:ss");
}

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "관리자",
  GROUP_ADMIN: "그룹관리자",
  USER: "일반 사용자"
};

export const ROLE_COLOR: Record<Role, string> = {
  ADMIN: "red",
  GROUP_ADMIN: "blue",
  USER: "default"
};

/** 데이터셋 README 의 탐지 유형. 모르는 코드는 코드 그대로 보여준다. */
const DETECT_CODE_LABEL: Record<string, string> = {
  "010001": "샘플 유형 A",
  "010002": "샘플 유형 B",
  "020001": "샘플 유형 C",
  "020002": "샘플 유형 D",
  "030001": "샘플 유형 E"
};

export function detectCodeLabel(code: string): string {
  const label = DETECT_CODE_LABEL[code];
  return label ? `${code} · ${label}` : code;
}

export const OS_LABEL: Record<string, string> = { aos: "Android", ios: "iOS" };
