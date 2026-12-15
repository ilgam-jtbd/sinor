# SINOR 2027 Dashboard & KPI (`/kpi/`, `/marketing/`, Weekly Dashboard)

2026-12-15 실측 기준으로 작성했습니다. 배포 브랜치는 `sinor-staff-pages`,
Cloudflare Pages 출력 디렉터리는 `site/`입니다.

## 실측 상태 (2026-12-15)

- `sinor-staff-pages` 최신 커밋: `6b073624` (PR #18 머지, 2026-12-15 01:30 KST)
- `site/kpi/index.html`, `site/marketing/index.html` 모두 존재. 상단 메뉴는 이미
  `/kpi/`가 `/marketing/` 앞에 있습니다.
- `site/kpi/sinor-current-data.json` 존재 (기준 2026-12-15 00:10 KST).
  확정 수치(2027 매출 10.6억 원, 월 가입 1만 명, 진성 6,000명, 마케팅 월
  5,050,000원 확정)는 이 파일이 원천입니다.
- `kpi_2027.json` / `weekly_rr_2027.json` 스냅샷, `dashboard-2027/`,
  `.github/workflows/`는 없었습니다. 이 PR에서 새로 추가합니다.
- `https://sinor-kpi.pages.dev/kpi/`와 `/marketing/`은 비로그인 시 로그인
  화면만 보입니다(직원 전용 게이트 정상 동작).
- `/marketing/#plan`은 기존 탭 해시 라우팅으로 동작합니다. `/kpi/#weekly-rr`
  앵커는 없었으므로 이 PR에서 섹션을 추가합니다.

## 단일 원천 (Single Source of Truth)

- 확정 수치: `site/kpi/sinor-current-data.json`
- 번들 목표: `dashboard-2027/config/targets_2027.json`
  (NSM 월 18건, 재결제율 47%, 첫 만남 성사율 95%, QR 임계값 15%는
  현재 기준 데이터에 없어 **[확인 필요]**로 표시합니다)
- 스냅샷: `site/kpi/kpi_2027.json`, `site/kpi/weekly_rr_2027.json`
  — `/kpi/`, `/kpi/#weekly-rr`, `/marketing/#plan`, Weekly Dashboard
  (`web-kpi-2027/index.html` 참조 구현)가 같은 파일을 읽습니다.
- 미결정 결혼정보회사 프랜차이즈는 제외합니다.

## 공유 드라이브·시트 (Sheet-First)

- 통합 폴더: https://drive.google.com/drive/folders/1750ti5S_65iTqsMjRROdq6zIuzZyXha4
- 기존 구글 시트(01_Executive_Summary, 02_Monthly_Plan_2027,
  03_Weekly_W1_W52, 04_Notion_Weekly_Ops)는 복사본이 아닌 바로가기로
  연결합니다. 바로가기 배치 여부는 **[확인 필요]**입니다.
- xlsx 양식(`시놀_2027_사업계획_주간대시보드_양식.xlsx`)은 바이너리라
  GitHub 커넥터(UTF-8 텍스트 전용)로 올릴 수 없어 이 PR에서 제외했습니다.
  통합 폴더에 직접 배치하세요.

## 주간 갱신

- 월요일 08:00 KST 1차, 화요일 08:30 KST 주간 미팅 직전 2차,
  `workflow_dispatch` 수동 실행: `.github/workflows/sinor-2027-weekly-sync.yml`
- **주의:** schedule 트리거는 기본 브랜치의 워크플로에서만 실행됩니다.
  기본 브랜치에도 같은 파일을 올려야 자동 갱신이 동작합니다. **[확인 필요]**
- 노션·시트 실제 동기화는 아직 구현 전입니다.
  `scripts/sync_notion_to_sheets.py`는 설정 여부만 점검합니다.
  `GOOGLE_SHEET_ID_2027`, `NOTION_TOKEN`, 서비스 계정 확정이 필요합니다.
  **[확인 필요]**

## 로컬 실행

```bash
bash dashboard-2027/scripts/run_weekly_refresh.sh manual
```

## 기존 dashboard-2027과의 관계 (중복 아님)

기본 브랜치(`claude/learning-session-b0yeka`)에는 PR #2로 머지된
`dashboard-2027/index.html`(2026-12-13 시안 정적 HTML)과 README가 이미
있습니다. 배포 브랜치 `sinor-staff-pages`에는 없었습니다. 이 폴더는 그
시안과 별개로, 배포 화면(`/kpi/`, `/marketing/`)의 주간 스냅샷 동기화
도구입니다. 두 브랜치를 합칠 때 `dashboard-2027/README.md` 충돌이
생길 수 있으니 그때 이 문서로 통합하세요. [확인 필요]
