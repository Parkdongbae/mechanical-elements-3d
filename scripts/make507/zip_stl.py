"""public/mm507/make/stl/*.stl 전체 → public/mm507/make/mm507-stl-all.zip

압축 안에는 STL 파일과 함께 '목록.csv'(번호·이름·부품·개수·파일)를 넣는다.
data.json·common.json 을 읽으므로, build.py / build_data.py 를 다시 돌린 뒤에 실행한다.
실행: python scripts/make507/zip_stl.py
"""
import csv
import io
import json
import zipfile
from pathlib import Path

MAKE = Path(__file__).resolve().parents[2] / 'public' / 'mm507' / 'make'
OUT = MAKE / 'mm507-stl-all.zip'


def rows():
    d = json.loads((MAKE / 'data.json').read_text(encoding='utf-8'))
    common = json.loads((MAKE / 'common.json').read_text(encoding='utf-8'))
    yield ['000', '공차 시험 조각', '시험 조각', '1', d['start']['test_stl']]
    for c in common:
        for f in c.get('files', []):
            yield [str(c['id']), c['name'], f.get('label', ''), str(f.get('count', '')), f['stl'].removeprefix('stl/')]
    for g in sorted(d['guides'], key=lambda g: g['no']):
        files = g.get('files') or [{'stl': s, 'label': s, 'count': ''} for s in g.get('stl', [])]
        for f in files:
            yield [f"{g['no']:03d}", g['title'], f.get('label', ''), str(f.get('count', '')), f['stl']]
        for c in g.get('common') or []:
            yield [f"{g['no']:03d}", g['title'], f'공용 {c} 부품 사용', '', '']


def main():
    stls = sorted((MAKE / 'stl').glob('*.stl'))
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(['번호', '이름', '부품', '개수', '파일'])
    w.writerows(rows())
    tmp = OUT.with_suffix('.zip.tmp')
    with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        # 엑셀에서 한글이 깨지지 않게 BOM 을 붙인다
        z.writestr('mm507-stl/목록.csv', '﻿' + buf.getvalue())
        for p in stls:
            z.write(p, f'mm507-stl/{p.name}')
    tmp.replace(OUT)
    print(f'{OUT} — STL {len(stls)}개, {OUT.stat().st_size / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
