#!/usr/bin/env python3
"""노션·구글 시트 동기화 점검 (현재는 설정 확인 단계).

주의: 이 스크립트는 아직 실제 노션/시트 데이터를 가져오지 않습니다.
번들 v6의 스텁을 그대로 '동기화 완료'로 오인하지 않도록, 설정 여부만
점검하고 미설정 항목을 [확인 필요]로 출력합니다.

실제 동기화를 켜려면 다음이 필요합니다.
- GOOGLE_SHEET_ID_2027: 01_Executive_Summary ~ 04_Notion_Weekly_Ops 시트 ID [확인 필요]
- NOTION_TOKEN: 노션 통합 토큰 (GitHub Actions secret)
- NOTION_DATABASE_ID 또는 NOTION_PAGE_ID: 기본값은 config의 notion_ref
- 구글 서비스 계정 자격증명 (시트 읽기 권한) [확인 필요]
"""
import json
import os
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONFIG = ROOT / "dashboard-2027" / "config" / "targets_2027.json"


def main() -> None:
    cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
    sheet_id = os.getenv("GOOGLE_SHEET_ID_2027", "")
    notion_token = os.getenv("NOTION_TOKEN", "")
    notion_target = (
        os.getenv("NOTION_DATABASE_ID")
        or os.getenv("NOTION_PAGE_ID")
        or cfg.get("live_sync", {}).get("notion_ref", "")
    )
    summary = {
        "checked_at_utc": datetime.now(timezone.utc).isoformat(),
        "run_stage": os.getenv("SYNC_STAGE", "manual"),
        "mode": "config_check_only",
        "actual_sync_performed": False,
        "google_sheet_id_configured": bool(sheet_id),
        "notion_token_configured": bool(notion_token),
        "notion_target_id": notion_target,
        "excluded_items": cfg.get("excluded_items", []),
        "todo": "[확인 필요] 시트 ID·노션 토큰·서비스 계정 확정 후 실제 동기화 구현",
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
