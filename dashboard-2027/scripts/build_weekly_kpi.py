#!/usr/bin/env python3
"""2027 주간 KPI 스냅샷 생성.

단일 원천 원칙:
- 확정 수치는 기존 site/kpi/sinor-current-data.json 을 우선 읽는다.
- 번들 v6에만 있는 목표(NSM·재결제율 등)는 config/targets_2027.json 에서 읽되
  verification 필드로 [확인 필요]를 함께 싣는다.
- 출력은 site/kpi/kpi_2027.json, site/kpi/weekly_rr_2027.json 두 파일뿐이며
  /kpi/, /kpi/#weekly-rr, /marketing/#plan 이 같은 스냅샷을 읽는다.
"""
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]  # 저장소 루트
CONFIG = ROOT / "dashboard-2027" / "config" / "targets_2027.json"
CURRENT = ROOT / "site" / "kpi" / "sinor-current-data.json"
OUT_KPI = ROOT / "site" / "kpi" / "kpi_2027.json"
OUT_RR = ROOT / "site" / "kpi" / "weekly_rr_2027.json"


def load_json(path):
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return {}


def build() -> None:
    targets = load_json(CONFIG)
    current = load_json(CURRENT)
    now_utc = datetime.now(timezone.utc).isoformat()

    # 확정 수치는 sinor-current-data.json 우선, 없으면 config 값
    annual = current.get("revenue_2027_krw") or targets["annual_revenue_target_krw"]

    kpi = {
        "year": targets["year"],
        "updated_at_utc": now_utc,
        "source_note": "확정 수치는 site/kpi/sinor-current-data.json, 번들 목표는 dashboard-2027/config/targets_2027.json 기준",
        "current_data_as_of": current.get("as_of", "[확인 필요]"),
        "annual_revenue_target_krw": annual,
        "default_weekly_target_krw": round(annual / 52),
        "monthly_signups_target": current.get("monthly_signups_target"),
        "genuine_members_target": current.get("genuine_members_target"),
        "genuine_members_definition": current.get("genuine_members_definition", "[확인 필요]"),
        "marketing_monthly_krw": current.get("marketing_monthly_krw"),
        "marketing_monthly_status": current.get("marketing_monthly_status", "[확인 필요]"),
        "north_star_metric": targets["north_star_metric"],
        "retention_target": targets["retention_target"],
        "first_meeting_success_target": targets["first_meeting_success_target"],
        "qr_7d_activity_kill_threshold": targets["qr_7d_activity_kill_threshold"],
        "targets_verification": targets.get("targets_verification", "[확인 필요]"),
        "excluded_items": targets["excluded_items"],
        "routes": targets["routes"],
        "shared_drive_folder_url": targets["shared_drive"]["folder_url"],
        "plan_sync": {
            "source_anchor": "/marketing/#plan",
            "target_route": "/kpi/",
            "mode": "shared_snapshot",
            "snapshot_url": "/kpi/kpi_2027.json",
            "rr_snapshot_url": "/kpi/weekly_rr_2027.json",
        },
    }

    rr = {
        "year": targets["year"],
        "updated_at_utc": now_utc,
        "meeting_cadence": {
            "monday_sync": "매주 월요일 08:00 KST 정기 갱신",
            "tuesday_pre_meeting_sync": "매주 화요일 08:30 KST 주간 미팅 직전 재갱신",
        },
        "rr_items": [
            {
                "area": "주간회의·총괄/R&R",
                "owner": "김연재 부사장",
                "due": "매주 월·화",
                "deliverable": "주간회의 안건·결정사항, 담당/기한 확정",
                "status": "진행중",
            },
            {
                "area": "프로덕트·개발",
                "owner": "우종선 개발 리드",
                "due": "주간 스프린트",
                "deliverable": "GA4 전환 태그·UTM 복구, /kpi/·/marketing/#plan 스냅샷 연동 유지",
                "status": "진행중",
            },
            {
                "area": "마케팅·그로스",
                "owner": "[확인 필요]",
                "due": "주간 단위",
                "deliverable": "채널별 가입·전환 점검, 시트(01~04) 목표·실적 업데이트",
                "status": "[확인 필요]",
            },
            {
                "area": "시트·노션 동기화",
                "owner": "[확인 필요]",
                "due": "월 08:00 / 화 08:30 KST",
                "deliverable": "GOOGLE_SHEET_ID_2027·NOTION_TOKEN 설정 후 실제 동기화 구현",
                "status": "[확인 필요]",
            },
        ],
        "note": "R&R 담당·상태는 확정 문서 대조 전 [확인 필요] 항목을 포함합니다. 노션/시트 동기화 후 이 파일이 갱신됩니다.",
    }

    OUT_KPI.parent.mkdir(parents=True, exist_ok=True)
    OUT_KPI.write_text(json.dumps(kpi, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    OUT_RR.write_text(json.dumps(rr, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_KPI.relative_to(ROOT)} and {OUT_RR.relative_to(ROOT)}")


if __name__ == "__main__":
    build()
