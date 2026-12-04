# 앱 보안 이벤트 관리 시스템

스틸리언 Web Software Engineer 과제 제출물입니다. 주력 분야는 **FE** 이며, BE API 도 실제로 구현해 FE·BE 를 연동했습니다.

설계 판단, 업무 규칙, API 명세, 테스트 검증 내용은 **[DESIGN.md](DESIGN.md)** 에 정리했습니다.

## 실행

```bash
docker compose up --build
```

- http://localhost:8080 에 접속합니다. FE 와 BE 가 한 컨테이너에서 같은 오리진으로 동작합니다.
- 이미지 빌드 중 BE 테스트가 함께 실행됩니다.
- 초기 데이터로 되돌리려면 `docker compose down -v` 후 다시 실행합니다.

로컬 개발 실행 방법은 DESIGN.md 6장을 참고해 주세요.

## 테스트 계정

비밀번호는 모든 계정 `Passw0rd!` 입니다. 로그인 화면의 테스트 계정 표를 누르면 바로 입력됩니다.

| 계정 | 역할 | 조회되는 이벤트 |
| --- | --- | --- |
| admin | ADMIN | 전체 100건 |
| alpha-admin | GROUP_ADMIN (Alpha) | 39건 |
| alpha-user1 | USER (Alpha) | 16건 |
| alpha-user2 | USER (Alpha) | 9건 |
| bravo-admin | GROUP_ADMIN (Bravo) | 72건 |
| bravo-user1 | USER (Bravo) | 36건 |
| bravo-user2 | USER (Bravo) | 0건 (빈 화면 확인용) |

## 기술 스택

- FE: React 19, TypeScript, Vite 8, react-router 8, Ant Design 6, Vitest
- BE: JDK 17, Spring Boot 3.5, Spring Data JPA, H2(file), Spring Security(세션)

## 폴더 구조

```
frontend/            React 앱 (화면, API 클라이언트, mock API)
backend/             Spring Boot 앱 (API, 권한, 이벤트 수집, 초기 데이터)
dataset/             과제 제공 이벤트 데이터 (events.jsonl)
Dockerfile           FE 빌드 → BE 빌드(테스트 포함) → 실행 이미지
docker-compose.yml   단일 컨테이너 실행
DESIGN.md            설계 및 구현 문서
```

## 테스트

```bash
# BE — backend 디렉터리에서
./gradlew test

# FE — frontend 디렉터리에서
npm ci
npm test
```

BE 26개, FE 26개이며 오류 케이스를 포함합니다. 자세한 목록은 DESIGN.md 8장에 있습니다.
