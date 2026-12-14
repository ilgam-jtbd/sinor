# canon-scan (ILGAM-345 2번)

정본 수치 자동 검사. 입력 파일은 읽기만 하고 수정하지 않는다.

```
python3 -I scripts/canon-scan/canon_scan.py <파일|폴더>... [--extra-forbidden 목록.txt] [--format md|json]
```

- 지원: HTML · PPTX · DOCX · MD/TXT · PDF(`pdftotext` 필요)
- 기준: `docs/canon/canon.json` (금지 표기 + 라벨 뒤 숫자 불일치)
- 파일명에 「이전판」이 있으면 건너뜀
- 투자사 이름은 저장소에 두지 않으므로 `--extra-forbidden`(한 줄에 하나)으로 넘김. 결과에는 [가림]으로 표시
- 출력(md 표)은 원장 행의 「바뀐 숫자」·「다음 할 일」 칸에 요약해 붙임

검증(2026-12-13): 이전 판 워드 v9·PPT v10의 알려진 위반(MAU 36,485 · DAU/MAU 5.8%)을 모두 탐지, 가짜 입력의 금지어·재결제율 불일치 탐지, 「SKT 에이닷 연계 항목 제외」 메모는 허용 처리 확인.
한계: 정본 불일치는 `라벨 + 숫자 + 단위` 형태만 본다. 표 셀이 라벨과 숫자로 갈라진 경우는 놓칠 수 있음.
