# -*- coding: utf-8 -*-
"""분류표 CSV + 만들기 카드(items/nNNN.py 의 GUIDE) + 구매 링크 → public/mm507/make/data.json
다시 만들기: python scripts/make507/build_data.py

git 에 올라간(추적되는) items/nNNN.py 와 steps/NNN/steps.json 만 넣는다 — 같은 폴더에서 다른 사람이 만드는 중인 파일이
끼어들지 않게. 올리기 전 것까지 넣어 보려면 --include-untracked.
data.json 은 한 줄로 쓴다(저장소 형식, diff 를 작게)."""
import csv, json, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
CSV = ROOT / 'docs' / 'mm507-lego-classification.csv'
OUT = ROOT / 'public' / 'mm507' / 'make' / 'data.json'

rows = []
with open(CSV, encoding='utf-8-sig', newline='') as f:
    for r in csv.DictReader(f):
        rows.append({
            'no': int(r['번호']),
            'name': r['이름'],
            'cls': r['분류'],
            'buy': r['더 살 부품'],
            'print': r['출력할 부품'],
            'why': r['까닭'],
            'fluid': bool(r['유체'].strip()),
            'conf': r['확신'],
        })
assert len(rows) == 507

base = 'https://bricktogether.co.kr/goods/goods_view.php?goodsNo='
# 상태: buy=꼭 사야 함 / print=출력으로 바꿈 / spare=여분용 / no=분류표가 이제 요구하지 않음
shop_src = [
    ('레고 체인 고리', 'buy', '1000028420', '150원', '60개', '8번에 쓰임'),
    ('끈 150 cm', 'buy', '1000012080', '2,820원', '2개', '80번에 쓰임'),
    ('끈 감개', 'buy', '1000024749', '320원', '2개', ''),
    ('스프링(완충기 6.5칸)', 'buy', '1000027487', '2,640원', '2개', '17번에 쓰임'),
    ('16이 기어(체인 짝)', 'buy', '1000000427', '290원', '4개', '레고 체인과 함께 쓰는 짝'),
    ('24이 기어(체인 짝)', 'buy', '1000000268', '630원', '2개', '레고 체인과 함께 쓰는 짝'),
    ('고무 벨트 작은 것', 'spare', '1000001122', '1,920원', '0~2개', '상자에 이미 있음(여분용)'),
    ('고무 벨트 중간', 'spare', '1000002958', '4,360원', '0~2개', '상자에 이미 있음(여분용)'),
    ('웜 기어', 'print', '1000000430', '440원', '-', '출력으로 바꿈(903)'),
    ('홈 풀리', 'print', '1000031808', '1,010원', '-', '출력으로 바꿈(901)'),
    ('반 부시(작은 도르래 대용)', 'print', '1000000401', '60원', '-', '출력으로 바꿈(901)'),
    ('유니버설 조인트', 'print', '1000000463', '560원', '-', '출력으로 바꿈(907)'),
    ('리니어 액추에이터', 'print', '1000000407', '18,450원', '-', '출력으로 바꿈(904 나사 막대)'),
    ('16이 클러치 기어', 'print', '1000002185', '270원', '-', '출력으로 바꿈(906)'),
    ('구동 고리 연결구', 'print', '1000002186', '240원', '-', '출력으로 바꿈(906)'),
    ('8이 기어', 'no', '1000000519', '220원', '-', '상자의 기어로 충분해요'),
    ('갈고리', 'no', '1000005328', '130원', '-', '뽑거나 상자 부품으로 대신해요'),
    ('차동 기어', 'no', '1000000270', '1,340원', '-', '해당 번호 묶음에서 뽑아요'),
    ('레고 캠', 'no', '1000000241', '670원', '-', '캠은 출력으로 만들어요'),
    ('링크 1×6', 'no', '1000001780', '190원', '-', '상자의 빔으로 대신해요'),
]
shop = [{'name': n, 'st': st, 'url': base + g, 'price': p, 'qty': q, 'use': u} for n, st, g, p, q, u in shop_src]

# ── 만들기 카드: items/nNNN.py 에서 저절로 만든다(GUIDE 가 None 인 번호는 빼고) ──
sys.path.insert(0, str(ROOT / 'scripts' / 'make507'))
import items  # noqa: E402
import lego_colors as LC  # noqa: E402
from draw import lego_shape, icon_names  # noqa: E402

MAKE = ROOT / 'public' / 'mm507' / 'make'
ALL = '--include-untracked' in sys.argv


def _tracked(path):
    """git 이 추적하는 파일 목록(ROOT 기준 / 경로). git 이 없으면 None"""
    try:
        out = subprocess.run(['git', 'ls-files', path], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    except Exception:
        return None
    return set(out.split())


TRACKED_ITEMS = None if ALL else _tracked('scripts/make507/items')
TRACKED_STEPS = None if ALL else _tracked('public/mm507/make/steps')
if not ALL and TRACKED_ITEMS is None:
    print('경고: git 을 못 써서 items 폴더의 모든 번호를 넣어요')


def lego_entry(key, n, memo=''):
    if key not in LC.LEGO:
        raise SystemExit(f'lego_colors.py 에 없는 키: {key}')
    nm, col, _, _, note = LC.LEGO[key]
    num = lego_shape(key)[2]
    photo = MAKE / 'lego' / f'{key}.png'
    return {'key': key, 'n': n, 'memo': memo, 'name': nm, 'color': col, 'label': LC.label(key),
            'unsure': '확인 필요' in note, 'len': num,
            'img': f'lego/{key}.png' if photo.exists() else f'lego/{key}.svg'}


def figs_of(no):
    p = f'{no:03d}'
    names = sorted(x.name for x in (MAKE / 'fig').glob(f'{p}-*.svg'))
    return sorted(names, key=lambda s: (0 if s.endswith('-parts.svg') else 1, s))


def step_imgs(no):
    """그림으로 보는 조립 단계(scripts/make507/steps/build_steps.py 가 만든 steps.json)가 있으면 카드에 넣을 목록"""
    p = f'{no:03d}'
    f = MAKE / 'steps' / p / 'steps.json'
    if not f.exists():
        return None, None, None
    if TRACKED_STEPS is not None and f'public/mm507/make/steps/{p}/steps.json' not in TRACKED_STEPS:
        print(f'  {p}: steps.json 이 아직 git 에 없어 단계 그림을 넣지 않아요')
        return None, None, None
    sj = json.loads(f.read_text(encoding='utf-8'))
    out = []
    for s in sj['steps']:
        parts = []
        for q in s['parts']:
            if 'key' in q:
                parts.append(lego_entry(q['key'], q['n']))
            else:
                parts.append({'print': q['print'], 'label': q['label'], 'n': q['n'],
                              'icon': q['icon'] if (MAKE / q['icon']).exists() else None})
        out.append({'img': f'steps/{p}/{s["img"]}', 'text': s['text'], 'parts': parts, 'view': s.get('view')})
    ldr = sj.get('ldr')                  # 내려받기용 LDraw(압축) — Studio 2.0 에서 열 수 있음
    return out, sj.get('after', []), (f'steps/{p}/{ldr}' if ldr and (MAKE / 'steps' / p / ldr).exists() else None)


guides = []
nos = items.numbers()
if TRACKED_ITEMS is not None:
    skip = [n for n in nos if f'scripts/make507/items/n{n:03d}.py' not in TRACKED_ITEMS]
    if skip:
        print('git 에 없는 번호는 빼요:', ', '.join(f'{n:03d}' for n in skip))
    nos = [n for n in nos if n not in skip]
for mod in items.load_all(nos):
    G = getattr(mod, 'GUIDE', None)
    if not G:
        continue
    files = []
    for part in mod.PARTS:
        icon = 'lego/print-' + part['file'].replace('.stl', '.svg')
        files.append({'stl': part['file'], 'label': part['label'], 'count': part['count'],
                      'icon': icon if (MAKE / icon).exists() else None})
    card = {
        'no': mod.NO, 'title': mod.NAME, 'principle': G['principle'],
        'files': files, 'stl': [f['stl'] for f in files],
        'lego': [lego_entry(k, n, memo[0] if memo else '') for k, n, *memo in G['lego']],
        'buy': [{'name': b[0], 'n': b[1] if len(b) > 1 else ''} for b in G.get('buy', [])],
        'note': G.get('note', ''), 'steps': G['steps'], 'ask': G.get('ask', []),
        'common': G.get('common', []), 'simplify': G.get('simplify', []), 'figs': figs_of(mod.NO),
    }
    si, after, ldr = step_imgs(mod.NO)
    if si:
        card['stepImgs'] = si
        card['stepsAfter'] = after
        if ldr:
            card['stepLdr'] = ldr
    guides.append(card)

start = {
    'test_stl': '000-test-bar.stl',
    'settings': [
        ['재료', '옥수수 전분 플라스틱 (가게 이름표에는 PLA라고 적혀 있어요)'],
        ['층 두께', '0.2 mm'],
        ['채움', '20%'],
        ['받침(서포트)', '쓰지 않고 눕혀서 뽑아요'],
        ['구멍 간격', '8 mm (레고와 같아요)'],
    ],
    'test_steps': [
        '우리 학교 프린터는 십자 구멍 1번(4.9×1.9 mm), 둥근 구멍 6번(5.1 mm)으로 맞췄어요. 내려받는 파일은 모두 이 치수예요.',
        '다른 프린터를 쓰면 공차 시험 조각을 먼저 뽑아서 맞는지 봐요. 막대(길이 50 mm, 폭 10 mm, 두께 7.8 mm)에 구멍 6개가 8 mm 간격으로 있고, 윗변의 작은 홈(1번과 2번 구멍 사이)이 있는 쪽 끝이 1번이에요.',
        '1~3번은 십자 축 구멍이에요. 날개 길이×폭이 1번 4.9×1.9 mm, 2번 5.0×2.0 mm, 3번 5.1×2.1 mm예요. 4~6번은 둥근 핀 구멍이고 지름이 4.9, 5.0, 5.1 mm예요.',
        '레고 축을 1~3번에 꽂아 보고 꼭 끼면서 빠지지 않는 구멍을, 레고 핀을 4~6번에 꽂아 보고 부드럽게 도는 구멍을 골라요. 우리 프린터와 같은 1번·6번이 맞으면 그대로 뽑아요. 다르면 출력 프로그램의 「구멍 크기 보정」으로 0.05 mm씩 맞춰요.',
    ],
    'color_note': '그림에서 레고 부품은 상자 속 실제 색으로 그렸어요. 출력 부품은 주황 빗금으로 그렸어요.',
}

data = {
    'counts': dict(__import__('collections').Counter(r['cls'] for r in rows)),
    'start': start, 'guides': guides, 'shop': shop, 'rows': rows,
}
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')     # 한 줄(끝에 줄바꿈 없음) = 저장소 형식
print('rows', len(rows), 'guides', ', '.join(f"{g['no']:03d}" for g in guides), '->', OUT)
