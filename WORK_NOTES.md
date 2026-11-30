# 작업 노트 (진행 상황 · 환경 세팅)

> 개인 작업 기록용 메모입니다. 제출용 설계 문서는 [DESIGN.md](DESIGN.md)입니다.
> 마지막 갱신: 2026-11-30

## 1. 어디까지 했나

### 완료
- [x] 과제 분석 후 설계 확정: FE 주력, BE는 주요 API를 실제로 구현해 연동, mock은 자체 레이어, UI는 Ant Design
- [x] BE (Spring Boot 3.5.16 + JPA + H2 + Spring Security 세션 로그인)
  - 인증: 로그인, 로그아웃, 내 정보(`/api/auth/*`)
  - 관리: 앱, 그룹(라이선스), 사용자(개인 라이선스)
  - 이벤트: JSONL 수집(멱등, 줄 단위 검증), 검색·요약·옵션
  - 조회 조건: 저장, 공유, 수정·삭제(작성자만)
  - 시드 데이터: 앱 8개, 이벤트 100건, 계정 7개, 공유 조건 1개
- [x] FE (React 19 + Vite 8 + antd 6 + react-router)
  - 화면: 로그인, 대시보드, 이벤트 수집, 앱 관리, 그룹 관리, 사용자 관리
  - 역할별 메뉴와 라우트 가드
  - 조회 조건을 URL에 담아 링크로 공유
  - 실제 API와 mock 전환(`VITE_API_MODE`). 실제 빌드에는 mock 코드가 들어가지 않음
- [x] 테스트: BE 14개 통과(`./gradlew test`), FE 16개 통과(`npm test`)
- [x] Docker: 단일 컨테이너(FE 정적 파일을 Spring이 서빙), `docker-compose.yml`
- [x] 연동 확인: 계정별 조회 건수, 라이선스 부여 후 조회 범위 변화, 권한 밖 앱이 든 공유 조건 처리
- [x] 설계·구현 문서 [DESIGN.md](DESIGN.md) 작성
- [x] 첫 커밋 `23268cd` `[강현민] 앱 보안 이벤트 관리 시스템 FE·BE·docker-compose 구현`
- [x] 원격 저장소 연결 후 push: https://github.com/vkfkd420/stealien-web-assginment (`master`)

- [x] 화면 점검 1차 (2026-11-30, mock 모드, 관리자·그룹관리자·일반 사용자·권한 없는 사용자)
  - 수정: 로그아웃 후 다른 계정으로 로그인하면 이전 사용자가 보던 화면(예: 사용자 관리)으로 이동해 403이 뜨던 문제
    - 원인: 로그아웃하는 순간 RequireAuth가 현재 주소를 `from`으로 저장했다.
    - 조치: 로그아웃 상태(`signedOut`)에서는 `from`을 저장하지 않는다.
  - 수정: 요약 패널의 탐지 유형 이름이 잘리던 문제(막대 목록의 라벨 칸 너비 조정)
  - 수정: 공유 조건에 내 조회 범위에 없는 탐지 유형이 있으면 이름 없이 코드만 보이던 문제
  - 이상 없음: 앱·그룹·사용자 관리, 라이선스 모달, 공유 조건 적용, 권한 없음 안내
- [x] 화면 점검 2차 (2026-11-30)
  - 이벤트 수집 결과 화면: mock과 실제 BE 모두 이상 없음(수집·중복·거부 건수와 사유)
  - 수정: 태블릿 폭(lg 미만)에서 생기던 문제
    - 접힌 사이드바의 로고와 아이콘이 본문 위로 넘치던 문제
    - 메뉴 열기 버튼이 페이지 제목을 가리던 문제(버튼을 헤더 안쪽으로 옮김)
  - 수정: 모바일 폭에서 생기던 문제
    - 메뉴를 열면 본문이 밀려 가로 스크롤이 생기던 문제: 메뉴가 본문 위에 겹쳐 열리고, 메뉴를 고르면 닫힌다.
    - 헤더가 화면 밖으로 넘치던 문제: 이름·그룹을 숨기고 로그아웃은 아이콘만 남겼다.
    - 앱 관리 표에 가로 스크롤 추가
  - 실제 BE 연동 모드(Docker 대신 `./gradlew bootRun` + `npm run dev`)에서 다시 확인한 흐름은 모두 정상
    - 계정별 조회 건수, 로그아웃 후 이동
    - 비로그인 상태에서 링크를 열면 로그인 후 그 화면으로 이동
    - 공유 조건, 수집 결과
- [x] Docker로 처음부터 다시 검증 (2026-11-30)
  - 순서: `docker compose down -v` → `docker compose build --no-cache` → `up -d`
  - 이미지 빌드 중 BE 테스트 14개 통과, 시드 데이터(앱 8개, 이벤트 100건) 생성
  - 계정별 조회 건수 100 / 39 / 16 / 9 / 72 / 36 / 0
  - 그 밖에 확인한 것
    - 상태 코드: 비로그인 401, 비밀번호 오류 401, 없는 API 404, 권한 없는 관리 API 403
    - 세션 쿠키 `HttpOnly; SameSite=Strict`, 화면 주소로 직접 접속 시 200, 같은 파일 재수집 시 100건 모두 중복 처리
  - 화면: 그룹관리자가 라이선스를 부여하면 alpha-user2 조회 건수가 9건에서 23건으로 바뀜. 모바일 폭 레이아웃 정상
  - 수정: 이벤트 수집 API를 파일 없이 호출하면 500이 나던 문제
    - `MultipartException`을 400으로 처리한다.
    - `ApiIntegrationTest`에 검증을 추가했다.
  - 검증 후 `down -v` → `up -d`로 데이터를 초기 상태로 되돌려 두었다.
- [x] UI 개편 "앱스럽게" (2026-11-30, 데스크톱은 SaaS 대시보드 스타일, 모바일은 앱 형태)
  - 테마: `App.tsx`의 `THEME`
    - 인디고(#4f46e5) 주색, 둥근 모서리(10/16)
    - 남색 사이드바, 그림자 카드
  - 레이아웃: `DefaultLayout.tsx`
    - 넓은 화면(lg, 992px 이상): 브랜드 로고 사이드바, 경로 표시 헤더, 아바타 드롭다운(내 정보·mock 초기화·로그아웃)
    - 좁은 화면: 상단 앱바(화면 이름)와 하단 탭바. 본문 제목은 앱바와 겹쳐서 숨긴다.
  - 대시보드
    - KPI 카드 4개: 이벤트 수, 탐지된 앱, 탐지 유형, 최근 발생일
    - 막대 그래프 디자인 정리
    - 모바일
      - 조회 조건은 접기·펼치기로 바꾸고, 적용 중인 조건 개수를 배지로 표시
      - 이벤트 로그는 카드 목록과 최신순·오래된순 전환
  - 로그인
    - 왼쪽 브랜드 영역과 오른쪽 폼으로 나눈 화면
    - 테스트 계정은 누르면 입력되는 목록
  - 관리 화면(앱·그룹·사용자)은 표를 그대로 쓴다. 모바일에서는 가로 스크롤로 본다.
  - 이전에 넣은 사이드바 접힘 보정 CSS(zero-width trigger 등)는 새 레이아웃으로 대체돼 지웠다.
- [x] UI 2차 개편 "최신 스타일" (2026-11-30, Linear·Vercel·shadcn 계열의 뉴트럴 스타일)
  - 디자인 토큰
    - `styles.css`의 `:root`에 CSS 변수를 두고, `App.tsx`의 `THEME`과 값을 맞췄다.
    - 주 버튼은 검정(#18181b), 강조색(바이올렛 #6d5dfc)은 차트와 선택 표시에만 쓴다.
  - 데스크톱
    - 밝은 사이드바와 테두리 있는 본문 패널(inset). 사이드바 아래에는 사용자 카드와 드롭다운을 둔다.
    - 빠른 이동 메뉴: `components/common/CommandPalette.tsx`, Ctrl/⌘+K로 연다.
  - 대시보드
    - 통계 4칸을 하나의 테두리로 묶고, 이벤트 수 칸에 스파크라인을 넣었다.
    - 벤토 그리드: 큰 일자별 추이 차트, 옆에 탐지 유형별·앱별
    - 차트 `TrendChart.tsx`
      - 외부 라이브러리 없이 SVG로 그린다.
      - 단조 3차 보간 곡선이라 값보다 넘치게 튀지 않는다. 마우스를 올리면 툴팁이 뜬다.
  - 모바일: 떠 있는 둥근 하단 탭바, 선택된 탭은 강조색 배경
  - 로그인: 가운데 정렬 카드, 점 격자 배경, 테스트 계정 목록
- [x] 다크 모드 (2026-11-30)
  - 선택지: 라이트·다크·시스템 설정 3가지. 기본값은 시스템 설정이다.
  - 저장: 브라우저 `localStorage`의 `theme-mode` 키에 둔다. 저장소를 못 쓰면 시스템 설정을 따른다.
  - `src/theme/ThemeMode.tsx`
    - `ThemeModeProvider`, `useThemeMode`를 둔다.
    - `buildTheme(resolved)`로 antd 테마를 바꾼다. 다크 모드의 주 버튼은 바이올렛이다.
  - `styles.css`
    - `:root[data-theme="dark"]`에서 CSS 변수를 바꾼다.
    - 하드코딩된 색은 변수로 옮겼다.
  - 전환 위치
    - 데스크톱 헤더 오른쪽의 아이콘 토글
    - 모바일 계정 메뉴의 "테마" 하위 메뉴
    - Ctrl/⌘+K 빠른 이동 메뉴
    - 로그인 화면 오른쪽 위
  - 첫 화면 깜빡임 방지: `index.html`의 인라인 스크립트가 React보다 먼저 `data-theme`을 붙인다.
- [x] 관리 화면 모바일 카드 목록 (2026-11-30)
  - 앞의 "관리 화면은 표 그대로" 항목을 대체한다.
  - 공통 컴포넌트 `components/common/MobileList.tsx`
  - 적용 범위
    - 앱·그룹·사용자 관리 화면은 md(768px) 미만에서 표 대신 카드로 보여준다.
    - 카드에는 제목, 보조 정보, 상태, 태그, 동작 버튼을 담는다.
  - 표와 카드가 같은 렌더 함수를 쓴다.
    - 상태 태그, 라이선스 태그, 행 동작 버튼
    - 그래서 권한별 버튼 노출이 표와 같다(예: 그룹관리자 본인 카드에는 버튼 없음).
  - 표의 빈 값 문구를 더 구체적으로 바꿨다.
    - 그룹: "없음" → "라이선스 없음"
    - 사용자: "전체" → "전체 앱 조회", "없음" → "조회 가능 앱 없음"
  - 모바일 사용자 목록은 페이지를 나누지 않고 전부 보여준다(데스크톱 표는 20명 단위).

> 작업 단위가 끝날 때마다 이 노트를 갱신한다. commit·push 는 사용자에게 먼저 묻고 승인받은 뒤에 한다(다른 PC에서 이어서 작업하려면 push 가 필요하다).

### 남은 일 / 다음에 할 만한 것
- [ ] (선택) 미구현 항목. 자세한 내용은 DESIGN.md 10장
  - SDK용 수집 API(API 키 인증)
  - 요약 집계를 DB 쿼리로 처리(지금은 메모리에서 집계)
  - 감사 로그, 로그인 시도 제한
  - FE 번들 분할(현재 약 1.3MB)
  - 화면(컴포넌트) 단위 테스트
- [ ] 저장소 이름 오타(`assginment`) 수정 여부 결정. GitHub에서 바꾸면 `git remote set-url origin <새 주소>`로 맞춘다.

## 2. 개발 환경 (이 PC 기준)

| 항목 | 버전 | 비고 |
|---|---|---|
| OS | Windows 11 Home | |
| Node.js | **24.13.1** | MSI로 설치(`C:\Program Files\nodejs`) |
| npm | Node 24.13.1에 포함된 버전 | |
| JDK | Temurin 17.0.20.1 | BE 빌드와 테스트에 사용 |
| Gradle | 8.14.3 (wrapper) | 따로 설치할 필요 없음 |
| Docker | Docker Desktop (Engine 29.9.3, Compose v5.7.1) | WSL2 백엔드 |
| WSL | 2 | Docker Desktop에 필요 |
| BIOS | SVM(가상화) **Enabled** | WSL2와 Docker에 필요. 이미 켜 둠 |

### 주의할 점
- **Node 버전 고정**: `frontend/.nvmrc`는 24.13.1, `.npmrc`는 `engine-strict=true`이고, `scripts/check-node.mjs`가 버전이 다르면 실행을 막는다.
  - winget으로 설치한 Node 22(`...\WinGet\Packages\OpenJS.NodeJS.22...`)도 PATH에 남아 있다.
  - 지금은 `C:\Program Files\nodejs`가 먼저 잡혀서 24.13.1로 실행된다.
  - 다른 버전이 잡히면 먼저 `node -v`로 확인한다. 필요하면 Node 22를 제거하거나 PATH 순서를 바꾼다.
- **Docker Desktop은 직접 실행해야 한다**: 재부팅 후 Docker Desktop이 꺼져 있으면 `docker` 명령이 `failed to connect to the docker API ... dockerDesktopLinuxEngine` 오류를 낸다.
  - Docker Desktop을 실행하고 고래 아이콘이 Running이 될 때까지 기다린 뒤 다시 시도한다.
  - 2026-11-30 확인 시점에는 꺼져 있었다.
- **줄바꿈**: git 설정이 `core.autocrlf=true`다. 저장소에는 LF로 커밋돼 있다.
  - 다시 체크아웃하면 `backend/gradlew`가 CRLF로 바뀔 수 있다.
  - 이 경우 Linux 컨테이너 빌드에서 `gradlew` 실행이 실패할 수 있다.
  - 문제가 생기면 `.gitattributes`에 `gradlew text eol=lf`를 추가한다. 아직 추가하지 않았다.
- **git 사용자**: `강현민`으로 설정돼 있다. 커밋 메시지 형식은 `[강현민] 변경사항 내용`이다.

### 다른 PC에서 이어서 작업하기
1. 다음을 설치한다.
   - Node.js 24.13.1(정확한 버전), JDK 17, Git, Docker Desktop
   - Docker용 WSL2와 BIOS 가상화 설정
2. 저장소를 받는다.
   ```powershell
   git clone https://github.com/vkfkd420/stealien-web-assginment.git
   cd stealien-web-assginment
   git config user.name "강현민"
   ```
3. Windows라면 클론한 뒤 `backend/gradlew`의 줄바꿈이 CRLF로 바뀌지 않았는지 확인한다.
   - Docker 빌드가 `gradlew` 실행 단계에서 실패하면 이게 원인이다.
   - `git config --global core.autocrlf input`으로 받거나, `.gitattributes`를 추가한다.
4. FE를 처음 실행할 때 `frontend` 폴더에서 `npm ci`를 실행한다. `node_modules`는 커밋하지 않는다.
5. 이 노트의 "남은 일"부터 이어서 작업한다. 작업을 마치면 노트를 갱신하고, commit·push 는 확인을 받은 뒤에 한다.
   - 다른 PC에서 작업을 시작하기 전에는 먼저 `git pull`을 실행한다.

## 3. 실행 방법 요약

### Docker (FE·BE 연동, 제출 기준)
```powershell
docker compose up --build        # 처음 또는 코드 변경 후 (이미지 빌드 중에 BE 테스트도 실행)
docker compose up -d             # 이미 빌드했으면 백그라운드로 실행
docker compose down              # 중지 (데이터 유지)
docker compose down -v           # 중지 + H2 데이터 삭제 → 다음 실행 때 시드 데이터로 초기화
```
- 접속 주소: http://localhost:8080
- H2 DB는 볼륨 `app-data`의 `/app/data`에 저장된다. 화면에서 데이터를 바꿨다면 `down -v`로 초기화한다.

### 로컬 개발
```powershell
# BE (backend 폴더에서, 8080 포트)
./gradlew bootRun
./gradlew test

# FE (frontend 폴더에서)
npm ci
npm run dev        # http://localhost:5173, /api 는 BE(8080)로 프록시
npm run dev:mock   # BE 없이 mock 모드 (localStorage 저장, 화면 상단에서 초기화)
npm test           # vitest
npm run typecheck
npm run build      # 실제 API 빌드 / build:mock = mock 빌드
```

### Claude 브라우저 미리보기
- `D:\workspace\web-project\.claude\launch.json`에 설정 두 개가 있다(제출 폴더 밖).
  - `fe-mock`: mock 모드
  - `fe-real`: 실제 BE 연동 모드. BE를 8080 포트에 먼저 띄워야 한다.
- Docker Desktop이 꺼져 있으면 `backend`에서 `./gradlew bootRun`으로 BE를 띄워 확인할 수 있다.
  - 이때 데이터는 `backend/data`(git 제외)에 저장된다. 지우면 다음 실행 때 시드 데이터로 초기화된다.

## 4. 테스트 계정

비밀번호는 모두 `Passw0rd!`

| 아이디 | 역할 | 그룹 | 조회 가능 이벤트 수 |
|---|---|---|---|
| admin | 관리자 | - | 100 |
| alpha-admin | 그룹관리자 | Alpha | 39 |
| alpha-user1 | 일반 | Alpha | 16 (Atlas Android·iOS) |
| alpha-user2 | 일반 | Alpha | 9 (Beacon Android) |
| bravo-admin | 그룹관리자 | Bravo | 72 |
| bravo-user1 | 일반 | Bravo | 36 (Cedar Android, Delta iOS) |
| bravo-user2 | 일반 | Bravo | 0 (라이선스 없음) |

## 5. 폴더 구조

```
web-project/
├─ backend/        Spring Boot (com.example.hiring.*: app, event, group, user, query, security, seed, common)
├─ frontend/       React (src/api: real·mock, pages, components, auth, routes, utils)
├─ dataset/        events.jsonl (시드와 mock 공통 원본)
├─ Dockerfile      FE 빌드 → BE 빌드(테스트 포함) → JRE 런타임
├─ docker-compose.yml
├─ DESIGN.md       제출용 설계·구현 문서
└─ WORK_NOTES.md   이 파일
```
