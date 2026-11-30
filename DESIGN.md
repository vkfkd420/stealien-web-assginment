# 앱 보안 이벤트 관리 시스템 — 설계 및 구현 문서

## 1. 개요

| 항목 | 내용 |
| --- | --- |
| 주력 분야 | **FE** |
| 구현 범위 | FE 전체 화면 + 검증용 mock 환경, BE 주요 API 실제 구현, FE·BE 실제 연동, docker-compose |
| FE 스택 | React 19, TypeScript, Vite 8, react-router 8, Ant Design 6, dayjs, Vitest |
| BE 스택 | JDK 17, Spring Boot 3.5.16, Spring Data JPA, H2(file), Spring Security(세션), Bean Validation |
| 실행 | `docker compose up --build` → http://localhost:8080 |

### 1.1 구현한 기능

| 평가 영역 | 기능 |
| --- | --- |
| 사용자·그룹 관리 | 로그인/로그아웃, 역할별 메뉴·라우트 가드, 그룹 생성·이름 변경·삭제, 그룹 라이선스 설정, 사용자 생성·수정·비활성화, 개인 라이선스 설정 |
| 앱 관리 | 앱 등록·수정·비활성화, 이벤트 JSONL 에서 앱 일괄 등록 |
| 대시보드 | 이벤트 JSONL 수집(멱등), 다중 조건 검색, 서버 페이징·정렬, 요약 집계(탐지 유형·앱·일자), 조회 조건 URL 동기화와 링크 복사, 조회 조건 저장·그룹 공유 |
| 실행·설계 | docker-compose 단일 컨테이너 실행, 초기화 코드(시드), BE 통합 테스트 14개, FE 단위 테스트 16개 |

## 2. 시스템 구조

```
[Browser] React SPA
   ├ pages / components / layouts / routes
   ├ api/client.ts : ApiClient 인터페이스 (화면은 이것에만 의존)
   │    ├ real/realApi.ts → fetch('/api/...') ─→ [Spring Boot :8080] ─→ [H2 file DB (/app/data)]
   │    └ mock/mockApi.ts → 메모리 DB (dataset/events.jsonl + 시드) + localStorage 보존
   └ VITE_API_MODE=mock | (기본) real
```

- **배포**: 제공 Dockerfile 구조를 그대로 따라 FE 빌드 결과를 Spring Boot `static` 에 넣고 **단일 컨테이너, 단일 오리진**으로 서비스합니다. CORS 가 필요 없고 세션 쿠키를 `SameSite=Strict` 로 둘 수 있습니다.
- **SPA 라우팅**: `/dashboard` 같은 클라이언트 경로를 새로고침해도 `index.html` 을 돌려주도록 `SpaWebConfig` 에서 처리했습니다. `/api/**` 는 SPA 로 넘기지 않아 없는 API 는 404 가 됩니다.

### 2.1 FE 구조

```
frontend/src/
  api/
    types.ts            # API 요청·응답 타입 (BE *Dto 레코드와 1:1)
    client.ts           # ApiClient 인터페이스, ApiError, 모드별 구현체 로딩
    real/realApi.ts     # fetch 래퍼 (getApi/postApi/putApi/deleteApi)
    mock/mockDb.ts      # mock 저장 구조
    mock/rules.ts       # 업무 규칙 순수 함수 (권한 범위, 조건 매칭, 집계, JSONL 검증)
    mock/seed.ts        # BE 시드와 같은 계정·그룹·라이선스
    mock/mockApi.ts     # ApiClient mock 구현
  auth/AuthContext.tsx  # 로그인 사용자(me), login/logout/refresh
  routes/guards.tsx     # RequireAuth, RequireRole
  layouts/DefaultLayout.tsx  # 넓은 화면: 사이드바+본문 패널 / 좁은 화면(lg 미만): 상단 앱바+하단 탭바, Ctrl/⌘+K 빠른 이동
  pages/{dashboard,apps,collect,groups,users}/ , pages/LoginPage.tsx
  components/{dashboard,common}/
  hooks/useApiError.ts  # 401 → 로그인 화면, 그 외 서버 메시지 표시
  utils/{conditions,format}.ts
```

### 2.2 BE 구조

기능 단위 패키지(`app`, `group`, `user`, `event`, `query`, `security`, `seed`, `common`)로 나누고, 각 패키지는 Entity / Repository / Service / Controller / Dto 로 구성했습니다.

## 3. 주요 설계 판단

| 판단 | 이유 |
| --- | --- |
| **화면은 `ApiClient` 인터페이스에만 의존** | real·mock 을 환경변수 하나로 바꿀 수 있고, 화면 코드는 연동 대상이 바뀌어도 그대로입니다. |
| **자체 mock 레이어** (MSW 미사용) | 의존성을 늘리지 않고 구조를 단순하게 유지했습니다. HTTP 레벨 검증을 못 하는 한계는 BE 를 실제로 구현해 연동하는 것으로 보완했습니다. |
| **mock 도 BE 와 같은 업무 규칙** | 같은 시나리오 테스트를 BE(`ApiIntegrationTest`)와 mock(`mockApi.test.ts`)에서 각각 돌려, 두 구현의 규칙이 같다는 근거로 삼았습니다. |
| **real 빌드에서 mock 제외** | `VITE_API_MODE` 가 빌드 시 치환되어 mock 코드와 데이터셋이 운영 번들에 들어가지 않습니다(빌드 결과물에서 확인). |
| **조회 조건의 단일 기준은 URL** | 필터 조회, 저장된 조건 적용, 링크 공유가 모두 URL 을 바꾸고 데이터는 URL 변화에 따라 다시 읽습니다. 새로고침·뒤로 가기·링크 공유가 같은 동작이 됩니다. |
| **권한 검사는 BE 서비스 계층** | 필터에서는 로그인 여부만 확인하고, 역할·그룹·라이선스 규칙은 서비스에서 검사합니다. FE 메뉴 숨김·라우트 가드는 사용성을 위한 것이며 보안 수단이 아닙니다. |
| **요청마다 사용자를 DB 에서 다시 읽음** | 세션에는 사용자 id 만 의미가 있습니다. 관리자가 역할·라이선스를 바꾸거나 비활성화하면 다음 요청부터 바로 반영·차단됩니다. |
| **세션 쿠키 + SameSite=Strict, CSRF 토큰 미사용** | 같은 오리진 SPA 라서 Strict 쿠키로 교차 사이트 요청에 쿠키가 실리지 않습니다. 로그인 시 세션을 새로 발급해 세션 고정을 막습니다. |
| **검색은 JPA Specification** | 선택적 조건이 많은 검색을 조건별 Predicate 조합으로 표현했습니다. 발생 시각·앱에 인덱스를 두었습니다. |
| **집계는 메모리에서** | 데이터가 100건이라 조건에 맞는 이벤트를 읽어 Java 에서 집계했습니다. 데이터가 커지면 DB group by 나 사전 집계 테이블로 바꾸는 것이 맞습니다(코드 주석에 명시). |
| **detect_code 는 문자열** | 앞자리 0 보존. JSON 숫자로 들어오면 이미 손실됐을 수 있어 수집 단계에서 거부합니다. |
| **시간은 시간대 포함 저장, KST 표시** | `occurred_at` 을 `OffsetDateTime` 으로 저장하고, 화면 표시와 일자별 집계는 데이터셋과 같은 +09:00 기준입니다. 기간 조건은 `[from, to)` 입니다. |

## 4. 업무 규칙 (시나리오에 없는 규칙은 직접 정함)

### 4.1 역할과 권한

| 기능 | ADMIN | GROUP_ADMIN | USER |
| --- | --- | --- | --- |
| 그룹 생성·이름 변경·삭제 | O | X | X |
| 그룹 라이선스 설정 | O | X | X |
| 그룹 목록 | 전체 | 자기 그룹 | X |
| 사용자 목록 | 전체 | 자기 그룹 | X |
| 사용자 생성 | GROUP_ADMIN·USER, 모든 그룹 | USER, 자기 그룹 | X |
| 사용자 수정 | 이름·비밀번호·역할·그룹·활성 | 자기 그룹 USER 의 이름·비밀번호·활성 | X |
| 개인 라이선스 설정 | O (그룹 라이선스 안에서) | 자기 그룹 USER (그룹 라이선스 안에서) | X |
| 앱 등록·수정·비활성화·가져오기 | O | X | X |
| 앱 목록 | 전체(비활성 포함) | 조회 가능 앱 | 조회 가능 앱 |
| 이벤트 수집 | O | X | X |
| **이벤트 조회 범위** | **전체 앱** | **그룹 라이선스 앱 전체** | **그룹 라이선스 ∩ 개인 라이선스** |
| 조회 조건 저장·공유 | O | O | O |

정한 규칙과 이유:

1. **ADMIN 은 그룹에 소속되지 않고 모든 앱 이벤트를 조회합니다.** 앱 등록과 이벤트 수집을 담당하므로 수집 결과를 확인할 수 있어야 합니다.
2. **GROUP_ADMIN 은 그룹 라이선스 앱 전체를 조회합니다.** 사용자에게 라이선스를 나눠주는 사람이 해당 앱 데이터를 볼 수 있어야 관리 판단을 할 수 있습니다. 그래서 개인 라이선스는 USER 에게만 부여합니다.
3. **USER 는 (그룹 라이선스 ∩ 개인 라이선스) 앱만 조회합니다.** 시나리오 문장을 그대로 따랐습니다.
4. **개인 라이선스는 항상 그룹 라이선스의 부분집합입니다.** 그룹 라이선스를 회수하면 그 그룹 사용자들의 해당 앱 라이선스도 함께 회수합니다.
5. **ADMIN 이 사용자의 그룹이나 역할을 바꾸면 개인 라이선스를 초기화합니다.** 그룹마다 보유 라이선스가 다르고, GROUP_ADMIN 은 개인 라이선스를 쓰지 않기 때문입니다.
6. **사용자는 삭제하지 않고 비활성화합니다.** 저장한 조회 조건과 이력을 보존하기 위해서입니다. 비활성 사용자는 로그인할 수 없고, 로그인 중인 세션도 다음 요청에서 401 로 차단됩니다. 자기 자신은 비활성화할 수 없습니다.
7. **ADMIN 계정은 API 로 생성·수정하지 않습니다.** 최상위 권한 계정은 초기화 코드로만 만들게 해 권한 상승 경로를 줄였습니다.
8. **소속 사용자(비활성 포함)가 있는 그룹은 삭제할 수 없습니다.** 사용자를 먼저 다른 그룹으로 옮겨야 합니다.
9. 아이디는 영문 소문자·숫자·`._-` 3~50자, 비밀번호는 8자 이상입니다.

### 4.2 앱 관리

- 앱 식별자는 `package_name` 이며 등록 후 변경할 수 없습니다(이벤트가 이 값으로 앱에 연결됨). OS 도 변경할 수 없습니다.
- **JSON 가져오기**: 이벤트 JSONL 에서 `package_name`, `app_name`, `osType` 을 추출해 **미등록 앱만** 등록합니다. 같은 package_name 이 여러 줄이면 처음 나온 줄의 값을 쓰고, 이미 등록된 앱은 건너뜁니다. 결과로 등록·건너뜀·줄별 오류를 보여줍니다.
- 앱은 삭제하지 않고 **비활성화**합니다. 비활성 앱은 새 이벤트 수집과 **새** 라이선스 부여가 막히고, 기존 라이선스와 이벤트 조회는 유지됩니다.

### 4.3 이벤트 수집

- `POST /api/events/import` 로 JSONL 파일을 업로드합니다. 한 줄이 잘못돼도 나머지 줄은 처리하고 줄 번호와 사유를 돌려줍니다(오류는 최대 100건까지 표시).
- `event_id` 가 이미 있으면 **중복으로 세고 저장하지 않습니다(멱등)**. 같은 파일을 다시 올려도 안전합니다.
- **거부하는 줄**: 미등록·비활성 앱, 앱의 OS 와 다른 `osType`, 필수 값 누락, 숫자형 `detect_code`, `appVer ≠ app_version`, 시간대가 없는 `occurred_at`, JSON 형식 오류.
- 어떤 앱의 이벤트를 받을지는 관리자가 앱 등록으로 정해야 한다고 판단해, 미등록 앱을 자동 등록하지 않습니다.
- 기동 시 DB 가 비어 있으면 `dataset/events.jsonl` 로 앱 8개와 이벤트 100건을 적재합니다.

### 4.4 대시보드 조회와 조건 공유

- 조건: 발생 기간(KST 날짜, 양 끝 포함), 앱(다중), 탐지 유형(다중), OS, 앱 버전, 기기(부분 일치), 이벤트 ID(부분 일치). 정렬은 발생 시각 오름/내림차순, 서버 페이징(최대 100건)입니다.
- 요약: 총 건수, 탐지 유형별·앱별·일자별(KST) 건수입니다. 필터 선택지(탐지 유형·앱 버전)는 조회 가능한 앱의 이벤트에서만 뽑습니다.
- **링크 공유**: 조회 조건이 URL 에 반영되어 링크만 복사해도 같은 조건이 열립니다.
- **저장된 조회 조건**: 이름을 붙여 저장하고 `공유`를 켜면 **작성자와 같은 그룹 사용자**의 목록에 보입니다. ADMIN 이 공유한 조건은 모든 사용자에게, ADMIN 은 모든 공유 조건을 봅니다.
- **공유받은 조건은 보는 사람의 권한으로 실행합니다.** 조건에 권한이 없는 앱이 있으면 결과에서 빼고 `excludedAppIds` 로 알려주며, 화면에 안내를 띄웁니다. 공유로 권한을 넓힐 수 없게 하기 위해서입니다.
- 저장된 조건의 수정(덮어쓰기·이름·공유 여부)과 삭제는 작성자만 할 수 있습니다.

## 5. API 명세

공통: JSON, 세션 쿠키 인증. 에러 응답은 `{ "code": "FORBIDDEN", "message": "..." }` 형식이고 상태코드는 400(검증)·401(미인증·비활성)·403(권한)·404·409(중복·참조 중)입니다.

| 메서드 | 경로 | 권한 | 설명 |
| --- | --- | --- | --- |
| POST | /api/auth/login | 전체 | 로그인 (`{loginId, password}`) |
| POST | /api/auth/logout | 로그인 | 로그아웃 |
| GET | /api/auth/me | 로그인 | 내 정보 + 조회 가능 앱 |
| GET | /api/groups | ADMIN, GROUP_ADMIN | 그룹 목록 (GROUP_ADMIN 은 자기 그룹) |
| POST | /api/groups | ADMIN | 그룹 생성 |
| PUT / DELETE | /api/groups/{id} | ADMIN | 이름 변경 / 삭제 |
| PUT | /api/groups/{id}/licenses | ADMIN | 그룹 라이선스 교체 (`{appIds}`) |
| GET / POST | /api/users | ADMIN, GROUP_ADMIN | 사용자 목록 / 생성 |
| PUT | /api/users/{id} | ADMIN, GROUP_ADMIN | 사용자 수정 |
| PUT | /api/users/{id}/licenses | ADMIN, GROUP_ADMIN | 개인 라이선스 교체 |
| GET | /api/apps | 로그인 | 앱 목록 (권한 범위) |
| POST | /api/apps | ADMIN | 앱 등록 |
| PUT | /api/apps/{id} | ADMIN | 앱 이름·활성 수정 |
| POST | /api/apps/import | ADMIN | JSONL 에서 앱 일괄 등록 (multipart `file`) |
| POST | /api/events/import | ADMIN | 이벤트 JSONL 수집 (multipart `file`) |
| GET | /api/events | 로그인 | 이벤트 검색. `from,to,appIds,osType,appVersion,detectCodes,device,keyword,page,size,sort` |
| GET | /api/events/summary | 로그인 | 검색과 같은 조건의 집계 |
| GET | /api/events/options | 로그인 | 필터 선택지 |
| GET / POST | /api/saved-queries | 로그인 | 내 조건 + 공유받은 조건 / 저장 |
| PUT / DELETE | /api/saved-queries/{id} | 작성자 | 수정 / 삭제 |

## 6. 실행 방법

### 6.1 Docker (FE·BE 연동, 권장)

```bash
docker compose up --build
```

- http://localhost:8080 접속. FE 와 BE 가 한 컨테이너에서 같은 오리진으로 동작합니다.
- 이미지 빌드 중 BE 테스트(`gradlew build`)가 함께 실행됩니다.
- H2 파일 DB 는 `app-data` 볼륨에 저장됩니다. 초기 데이터로 되돌리려면 `docker compose down -v` 후 다시 실행합니다.

### 6.2 로컬 개발

```bash
# BE (JDK 17) — backend 디렉터리에서
./gradlew bootRun

# FE (Node 24.13.1) — frontend 디렉터리에서
npm ci
npm run dev          # real 모드: http://localhost:5173, /api 는 8080 으로 프록시
npm run dev:mock     # mock 모드: BE 없이 브라우저 메모리 데이터로 실행
```

- mock 모드 데이터는 localStorage 에 보존되며, 상단 `MOCK 모드 · 데이터 초기화` 태그로 초기 상태로 되돌릴 수 있습니다.

## 7. 테스트 데이터

BE 초기화 코드 `backend/.../seed/SeedDataInitializer.java` 와 FE mock `frontend/src/api/mock/seed.ts` 가 같은 데이터를 만듭니다. 로그인 화면의 테스트 계정 표를 누르면 아이디·비밀번호가 입력됩니다.

**비밀번호: 모든 계정 `Passw0rd!`**

| 계정 | 역할 | 그룹 | 그룹 라이선스 | 개인 라이선스 | 조회되는 이벤트 |
| --- | --- | --- | --- | --- | --- |
| admin | ADMIN | - | - | - | 전체 100건 |
| alpha-admin | GROUP_ADMIN | Alpha | Atlas A·i, Beacon A·i | - (그룹 전체) | 39건 |
| alpha-user1 | USER | Alpha | 〃 | Atlas Android, Atlas iOS | 16건 |
| alpha-user2 | USER | Alpha | 〃 | Beacon Android | 9건 |
| bravo-admin | GROUP_ADMIN | Bravo | Cedar A·i, Delta A·i, Atlas iOS | - (그룹 전체) | 72건 |
| bravo-user1 | USER | Bravo | 〃 | Cedar Android, Delta iOS | 36건 |
| bravo-user2 | USER | Bravo | 〃 | 없음 | 0건 (빈 화면 확인용) |

- 두 그룹이 같은 앱(Atlas iOS)을 보유하게 해 그룹 경계와 라이선스 교집합을 확인할 수 있습니다.
- 공유 조회 조건 예시: alpha-admin 이 공유한 "Atlas iOS 유형 A·B" — Alpha 사용자에게만 보입니다.

데이터셋 앱별 이벤트 수: Atlas Android 5, Atlas iOS 11, Beacon Android 9, Beacon iOS 14, Cedar Android 17, Cedar iOS 12, Delta Android 13, Delta iOS 19.

## 8. 테스트 검증

### 8.1 자동 테스트

| 구분 | 위치 | 실행 | 결과 |
| --- | --- | --- | --- |
| BE 통합 테스트 (MockMvc, 시드 데이터 기준) | `backend/src/test/.../ApiIntegrationTest.java` 외 | `./gradlew test` | 14개 통과 |
| FE mock 규칙 테스트 | `frontend/src/api/mock/mockApi.test.ts` | `npm test` | 12개 통과 |
| FE 조회 조건 변환 테스트 | `frontend/src/utils/conditions.test.ts` | `npm test` | 4개 통과 |
| FE 타입 검사·빌드 | - | `npm run build` | 통과 |

BE 와 mock 에서 같은 시나리오를 검증합니다.

- 미인증·잘못된 비밀번호 401
- 역할별 조회 범위 (100 / 39 / 16 / 36 / 0건)
- 권한 밖 앱을 조건에 넣으면 제외되고 `excludedAppIds` 로 반환
- detect_code 앞자리 0 보존
- 일반 사용자의 관리 API 403, 그룹관리자는 자기 그룹 사용자만 조회
- 그룹관리자는 다른 그룹 사용자 라이선스 변경 403, 그룹에 없는 앱 부여 400, GROUP_ADMIN 생성 403
- 그룹 라이선스 회수 시 개인 라이선스 연쇄 회수
- 비활성화한 사용자의 기존 세션 즉시 401
- 이벤트 재업로드 시 중복 100건·저장 0건, 잘못된 줄 거부, 그룹관리자 수집 403
- 공유 조건은 같은 그룹에만 보이고 작성자 외 삭제 403
- 없는 API 404

### 8.2 mock 모드 확인

`npm run dev:mock` 으로 BE 없이 실행해 alpha-user1 로 로그인했습니다. 대시보드에 16건, 앱 2개(Atlas iOS 11 / Atlas Android 5)가 표시되고 메뉴는 대시보드만 보이는 것을 확인했습니다. 콘솔 오류는 없었습니다.

## 9. FE·BE 연동 실행 결과

실행: `docker compose up --build` (Docker 29.9.3, Compose v5.7.1, Windows 11). 이미지 빌드 중 BE 테스트가 통과했고, 컨테이너 기동 로그에서 `Seeded apps(created=8) events(inserted=100)` 를 확인했습니다.

| 확인 항목 | 방법 | 결과 |
| --- | --- | --- |
| 계정별 조회 범위 | 7개 계정으로 로그인 후 `GET /api/events` | admin 100 / alpha-admin 39 / alpha-user1 16 / alpha-user2 9 / bravo-admin 72 / bravo-user1 36 / bravo-user2 0 — 7장 표와 일치 |
| 미인증·권한 | curl | 비로그인 `/api/events` 401, alpha-user1 의 `/api/users` 403, 없는 API 404 |
| 세션 쿠키 | 로그인 응답 헤더 | `JSESSIONID; HttpOnly; SameSite=Strict` |
| SPA 딥링크 | `GET /dashboard` | 200 (index.html) |
| 재수집 멱등 | `dataset/events.jsonl` 을 이벤트·앱 가져오기로 다시 업로드 | 이벤트: 중복 100, 저장 0 / 앱: 건너뜀 8, 등록 0 |
| 그룹관리자 라이선스 부여 (화면) | alpha-admin 으로 사용자 관리 화면에서 alpha-user2 에게 Beacon iOS 부여 | 목록에 즉시 반영, alpha-user2 조회 9 → 23건 |
| 공유 조건과 권한 | alpha-admin 의 공유 조건(Atlas iOS 유형 A·B)을 Alpha 사용자 두 명이 실행 | alpha-user1(Atlas iOS 보유) 1건, alpha-user2(미보유) 0건 + `excludedAppIds` 반환 |
| 공유 링크 (화면) | alpha-user2 로 `/dashboard?app=<Atlas iOS>&code=010001&code=010002` 열기 | "조회 권한이 없는 앱 1개는 결과에서 제외했습니다" 안내와 0건 표시 |

확인 후 `docker compose down -v` 로 데이터를 초기 상태로 되돌렸습니다.

## 10. 미구현 사항과 개선할 점

- 이벤트 수집은 파일 업로드(관리자)만 제공합니다. 앱 SDK 가 직접 보내는 수집 API(API 키 인증)는 구현하지 않았습니다.
- 집계를 메모리에서 하므로 데이터가 커지면 DB 집계로 바꿔야 합니다.
- 감사 로그(누가 라이선스를 바꿨는지)와 비밀번호 정책·로그인 시도 제한은 구현하지 않았습니다.
- FE 번들이 하나의 큰 청크(약 1.3MB, gzip 440KB)입니다. 라우트별 코드 분할로 줄일 수 있습니다.
- FE 화면 단위(컴포넌트) 테스트는 작성하지 않았고, 규칙 테스트와 브라우저 수동 확인으로 대신했습니다.
