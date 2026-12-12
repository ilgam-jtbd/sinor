#!/usr/bin/env python3
"""시놀 정본 수치 스캐너 (ILGAM-345 2번).
HTML·PPTX·DOCX·PDF(pdftotext 있을 때) 텍스트에서 금지 표기와 정본 불일치를 찾는다.
읽기 전용: 입력 파일을 수정하지 않는다. 표준 라이브러리만 사용.

사용: python3 -I canon_scan.py <파일 또는 폴더>... [--canon docs/canon/canon.json]
                              [--extra-forbidden 파일.txt] [--format md|json]
--extra-forbidden: 한 줄에 금지어 하나(투자사 이름처럼 저장소에 둘 수 없는 목록용)
"""
import argparse, json, os, re, subprocess, sys, zipfile, html
from pathlib import Path

CTX = 40  # 문맥 판정 범위(글자)

def text_html(b):
    s = b.decode('utf-8', 'replace')
    s = re.sub(r'(?is)<(script|style).*?</\1>', ' ', s)
    s = re.sub(r'(?s)<!--.*?-->', ' ', s)
    s = re.sub(r'(?i)<br\s*/?>|</(p|div|tr|li|h\d|section|table)>', '\n', s)
    s = re.sub(r'<[^>]+>', ' ', s)
    return html.unescape(s)

def text_ooxml(path, kind):
    out = []
    with zipfile.ZipFile(path) as z:
        names = sorted(n for n in z.namelist() if n.endswith('.xml') and (
            (kind == 'docx' and n.startswith('word/') and not n.startswith('word/theme')) or
            (kind == 'pptx' and (n.startswith('ppt/slides/slide') or n.startswith('ppt/notesSlides/')))))
        for n in names:
            x = z.read(n).decode('utf-8', 'replace')
            x = re.sub(r'</a:p>|</w:p>', '\n', x)
            x = re.sub(r'<[^>]+>', '', x)
            label = re.search(r'slide(\d+)', n)
            out.append(('\n[슬라이드 %s]\n' % label.group(1) if label and kind == 'pptx' else '') + html.unescape(x))
    return '\n'.join(out)

def read_text(path):
    ext = path.suffix.lower()
    if ext in ('.html', '.htm'): return text_html(path.read_bytes())
    if ext in ('.docx', '.pptx'): return text_ooxml(path, ext[1:])
    if ext in ('.md', '.txt'): return path.read_text(encoding='utf-8', errors='replace')
    if ext == '.pdf':
        try: return subprocess.run(['pdftotext', '-layout', str(path), '-'], capture_output=True, check=True).stdout.decode('utf-8', 'replace')
        except Exception as e: raise RuntimeError('PDF는 pdftotext가 필요: %s' % e)
    raise RuntimeError('지원하지 않는 형식: ' + ext)

def scan(text, canon, extra):
    res = []
    lines = text.split('\n')
    for ln, line in enumerate(lines, 1):
        l = re.sub(r'\s+', ' ', line).strip()
        if not l: continue
        for f in canon['forbidden']:
            p = f['pattern']
            for m in re.finditer(re.escape(p), l):
                a, b = max(0, m.start() - CTX), m.end() + CTX
                near = l[a:b]
                if any(ok in l for ok in f.get('allow_context', [])): continue
                if f.get('context') and f['context'] not in near: continue
                res.append(dict(kind='금지 표기', term=p, reason=f['reason'], line=ln, text=near))
        for p in extra:
            if p and p in l:
                res.append(dict(kind='금지 표기(별도 목록)', term='(비공개 목록)', reason='투자사명 등', line=ln, text='[가림]'))
        # 정본 불일치: 라벨 바로 뒤 숫자+단위가 정본값과 다르면
        for v in canon['values']:
            for m in re.finditer(re.escape(v['label']) + r'[^0-9\n]{0,12}([0-9][0-9,]*\.?[0-9]*)\s*(억|만|원|명|%|배|개)', l):
                num = float(m.group(1).replace(',', ''))
                if v['unit'].startswith(m.group(2)) and abs(num - v['value']) > 1e-9:
                    res.append(dict(kind='정본 불일치', term=v['label'], reason='정본 %s%s ≠ 문서 %s%s' % (v['value'], v['unit'], m.group(1), m.group(2)), line=ln, text=l[max(0, m.start() - 10):m.end() + 20]))
    return res

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('paths', nargs='+')
    ap.add_argument('--canon', default=str(Path(__file__).resolve().parents[2] / 'docs/canon/canon.json'))
    ap.add_argument('--extra-forbidden')
    ap.add_argument('--format', choices=['md', 'json'], default='md')
    a = ap.parse_args()
    canon = json.load(open(a.canon, encoding='utf-8'))
    extra = [x.strip() for x in open(a.extra_forbidden, encoding='utf-8')] if a.extra_forbidden else []
    files = []
    for p in a.paths:
        P = Path(p)
        files += sorted(x for x in P.rglob('*') if x.is_file()) if P.is_dir() else [P]
    report = {}
    for f in files:
        if '이전판' in f.name: continue
        try: report[str(f)] = scan(read_text(f), canon, extra)
        except Exception as e: report[str(f)] = [dict(kind='읽기 실패', term='', reason=str(e), line=0, text='')]
    if a.format == 'json':
        print(json.dumps(report, ensure_ascii=False, indent=1)); return
    print('| 파일 | 위치 | 구분 | 항목 | 문구 | 사유 |\n|---|---|---|---|---|---|')
    for f, rs in report.items():
        for r in rs:
            print('| %s | %s행 | %s | %s | %s | %s |' % (os.path.basename(f), r['line'], r['kind'], r['term'], r['text'].replace('|', '/'), r['reason']))
        if not rs: print('| %s | - | 통과 | - | - | - |' % os.path.basename(f))

if __name__ == '__main__':
    main()
