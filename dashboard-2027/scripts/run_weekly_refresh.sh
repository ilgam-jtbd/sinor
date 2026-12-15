#!/usr/bin/env bash
set -euo pipefail

# 저장소 루트 기준으로 실행 (어느 디렉터리에서 불러도 동작)
cd "$(dirname "$0")/../.."

STAGE="${1:-manual}"
export SYNC_STAGE="$STAGE"

echo "[SINOR 2027] weekly refresh (stage=${STAGE})"
python3 dashboard-2027/scripts/sync_notion_to_sheets.py
python3 dashboard-2027/scripts/build_weekly_kpi.py
