# 시놀 KPI 대시보드 2027 — 직원 열람용 배포 브랜치

Cloudflare Pages 배포 전용 브랜치입니다. 이 브랜치에는 배포에 필요한 파일만 둡니다.

- 빌드 명령: 없음 · 빌드 출력 디렉터리: `site`
- `/` : Google 로그인(`functions/_middleware.js`). 허용 도메인 계정과 따로 지정한 주소만 들어옵니다. 로그인 유지 12시간, 로그아웃은 `/auth/logout`.
- `/pw/` : 공용 아이디·비밀번호(기본 인증, `functions/pw/_middleware.js`). 내용은 `/`와 같습니다.
- 검색 노출 차단(noindex) · 캐시 저장 안 함.

Pages 설정 > 환경 변수(암호화)에 넣는 값. 코드와 저장소에는 쓰지 않습니다. 하나라도 비면 503으로 닫힙니다.

| 변수 | 내용 |
|---|---|
| `GOOGLE_CLIENT_ID` · `GOOGLE_CLIENT_SECRET` | Google Cloud OAuth 클라이언트(웹 애플리케이션). 리디렉션 주소 `https://<프로젝트>.pages.dev/auth/callback` |
| `ALLOWED_DOMAIN` | 허용 회사 도메인 하나 |
| `ALLOWED_EMAILS` | 따로 허용할 주소(쉼표 구분, 비워도 됨) |
| `SESSION_SECRET` | 32자 이상 임의 문자열 |
| `DASHBOARD_USER` · `DASHBOARD_PASSWORD` | `/pw/` 공용 아이디·비밀번호 |
