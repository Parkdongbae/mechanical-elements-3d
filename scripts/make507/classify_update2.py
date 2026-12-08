# 분류표 고침(2026-12-08 둘째): 「더 살 부품」 가운데 3D 프린터로 뽑을 수 있는 것은 「출력할 부품」으로 옮긴다.
# 꼭 사야 하는 것(끈·스프링·체인·고무·금속처럼 출력으로 안 되는 것)만 「더 살 부품」에 남긴다.
# 실행: python scripts/make507/classify_update2.py   (한 번만. 다시 돌려도 결과는 같다)
import csv, re, pathlib, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
CSV = ROOT / 'docs' / 'mm507-lego-classification.csv'

# (찾을 말, 살 것, 뽑을 것) — 위에서부터 맞는 것을 모두 적용
RULES = [
    (r'풀리|도르래', None, '도르래(홈 바퀴)'),
    (r'웜', None, '웜과 웜 기어'),
    (r'내접', None, '내접 고리 기어'),
    (r'유니버설', None, '유니버설 조인트'),
    (r'변속 링|클러치', None, '맞물림 클러치'),
    (r'볼트|너트|나사|리니어 액추에이터|유니언', None, '나사 막대와 너트'),
    (r'(^|[\s·])추($|[\s·둘])|작은 추', '추', None),  # 추는 사서 쓴다(뽑으면 너무 가볍다)
    (r'캠', None, '캠'),
    (r'볼 조인트', None, '볼 조인트 링크'),
    (r'차동', None, '차동 기어 상자'),
    (r'판 ?스프링', None, '판 스프링'),
    (r'체인|사슬', '레고 체인', None),
    (r'끈|실($|[\s·])|줄($|[\s·])|가는 줄|띠|털실', '끈', None),
    (r'(?<!판 )(?<!판)스프링(?!\(고무줄\))', '스프링', None),
    (r'태엽', '태엽 스프링', None),
    (r'금속 팽이', '무거운 금속 원판', None),
    (r'고무 원판|고무 마찰', '고무 판', None),
    (r'종$', '작은 종', None),
    (r'털실', '털실', None),
]
# 「끈 또는 체인」처럼 둘 가운데 하나면 되는 것은 싼 쪽(끈)만 남긴다
PREFER = [('끈', '레고 체인')]


def split(t):
    buy, prt = [], []
    if '판' in t and '스프링' in t:
        return [], ['판 스프링']
    if '태엽' in t:
        return ['태엽 스프링'], []
    for pat, b, p in RULES:
        if re.search(pat, t):
            if b and b not in buy:
                buy.append(b)
            if p and p not in prt:
                prt.append(p)
    return buy, prt


rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
moved = stay = toA = 0
for r in rows:
    if r['분류'] not in ('추가 부품', '출력 필요') or not r['더 살 부품'].strip():
        continue
    buy, prt = [], []
    for tok in [x.strip() for x in r['더 살 부품'].split(',') if x.strip()]:
        b, p = split(tok)
        if not b and not p and not re.search(r'벨트|고무줄', tok):
            b = [tok]  # 모르는 말은 그대로 둔다
        if ' 또는 ' in tok and p:
            b = []     # 둘 가운데 하나면 되는데 한쪽을 뽑을 수 있으면 살 것은 없다
        buy += [x for x in b if x not in buy]
        prt += [x for x in p if x not in prt]
    for keep, drop in PREFER:
        if keep in buy and drop in buy and any(' 또는 ' in t and '체인' in t for t in r['더 살 부품'].split(',')):
            buy.remove(drop)
    old = [x.strip() for x in r['출력할 부품'].split(',') if x.strip()]
    r['더 살 부품'] = ', '.join(buy)
    r['출력할 부품'] = ', '.join(old + [x for x in prt if x not in old])
    if r['분류'] == '추가 부품':
        if prt:
            r['분류'] = '출력 필요'
            r['까닭'] += ' (살 부품 대신 출력한 것으로 바꿈)'
            moved += 1
        elif not buy:
            r['분류'] = '스파이크만'
            r['까닭'] += ' (고무줄은 상자의 것)'
            toA += 1
        else:
            stay += 1

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
    w.writeheader()
    w.writerows(rows)
print('출력 필요로 옮김', moved, '· 추가 부품에 남음', stay, '· 스파이크만으로', toA)
