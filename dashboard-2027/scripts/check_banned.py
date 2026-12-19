#!/usr/bin/env python3
"""시놀 직원 사이트 금지 표기 검사 (ILGAM-350 ③).

화면 텍스트와 HTML 소스·스크립트 데이터·JSON을 모두 문자열로 검사한다.
1건이라도 나오면 종료 코드 1.

- 기본 목록: 시놀 기준 금지 표기(아래 BANNED).
- 타 브랜드 목록은 저장소 밖 비공개 파일로 관리한다:
  환경 변수 SINOR_EXTRA_BANNED=/경로/목록.txt (한 줄에 하나).
- --public: 공개판 전용 금지 표기(PUBLIC_ONLY)까지 검사.

사용: python3 dashboard-2027/scripts/check_banned.py site [--public]
"""
import os, re, sys, pathlib

BANNED = [
    "MAU 36,485", "36,485", "3.6만", "큐네스트", "老맨스", "老 맨스", "노(老)맨스",
    "4.98억", "0.17억", "10.605억", "11만 인증회원", "2만 커플", "MAU 4만", "재방문율 52%",
    "DAU/MAU 5.8%", "에이닷", "서울창업허브", "n8n",
]
# 단어 경계가 필요한 항목(이미지 주소 숫자 등 오탐 방지)
BANNED_RE = [r"(?<![A-Za-z0-9])SKT(?![A-Za-z0-9])", r"(?<![0-9-])1522-\d{4}",
             r"hooks\.slack\.com/services/T[A-Z0-9]+/B[A-Z0-9]+/[A-Za-z0-9]{8,}"]
PUBLIC_ONLY = ["TIPS", "김민지", "김연재", "우종선", "작업 원장", "지시서"]
EXT = {".html", ".htm", ".js", ".json", ".css", ".md", ".txt"}

def load_extra():
    p = os.environ.get("SINOR_EXTRA_BANNED")
    if not p:
        print("주의: SINOR_EXTRA_BANNED 미지정 — 타 브랜드 목록 검사 생략", file=sys.stderr)
        return []
    return [l.strip() for l in open(p, encoding="utf-8") if l.strip() and not l.startswith("#")]

def main(argv):
    root = pathlib.Path(argv[1] if len(argv) > 1 else "site")
    words = BANNED + load_extra() + (PUBLIC_ONLY if "--public" in argv else [])
    regs = [re.compile(r) for r in BANNED_RE]
    hits = 0
    for f in sorted(root.rglob("*")):
        if not f.is_file() or f.suffix.lower() not in EXT:
            continue
        text = f.read_text(encoding="utf-8", errors="ignore")
        if f.suffix.lower() == ".json":
            # 금지 수치 목록 자체(forbidden_figures)는 검사에서 뺀다
            try:
                import json
                d = json.loads(text)
                if isinstance(d, dict):
                    d.pop("forbidden_figures", None)
                text = json.dumps(d, ensure_ascii=False)
            except ValueError:
                pass
        for w in words:
            n = text.count(w)
            if n:
                hits += n; print(f"{f}: '{w}' {n}건")
        for r in regs:
            n = len(r.findall(text))
            if n:
                hits += n; print(f"{f}: /{r.pattern}/ {n}건")
    print(f"금지 표기 합계 {hits}건")
    return 1 if hits else 0

if __name__ == "__main__":
    sys.exit(main(sys.argv))
