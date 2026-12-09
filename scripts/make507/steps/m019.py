# -*- coding: utf-8 -*-
"""019 도르래 배열 (19) — 그림으로 보는 조립 단계. 치수·자리는 items/n019.py 를 그대로 읽는다.

좌표(n019 의 3D 자리와 같음): x 오른쪽, y 뒤(앞 틀 4~12, 뒤 틀 52~60, 줄·도르래 가운데 면 32), z 위(아래 틀 아랫변 구멍 0).
받침은 022 와 같다: 세운 11×15 틀 두 층 × 앞뒤 두 벌, 바깥 면 왼변·오른변에 7칸 빔과 핀(아래 틀 13·15번, 위 틀 1·3번).
A 축 = 위 틀 윗변 7번, 두 틀 잇는 축 = 윗변 1번. 그림은 짐 막대가 가장 낮은 처음 자세(n019.YD0)."""
import ldraw as L
from ldraw import printed, mesh_of

import n019 as N

NO = 19
VIEW = dict(az=32, el=18)

FR = N.FRAMES3
TOP, Y0, Y1 = N.TOP, N.BEAM_Y[0], N.BEAM_Y[1]
WH, AXL, OWN, FLAT, RS_, HY = N.bodies(N.YD0)
YB, YC = WH["B"][1], WH["C"][1]


def _pul_edge(a, b):
    """도르래는 두 납작한 면(y 가 같은 모서리)과 홈 테두리 원만 선으로"""
    return abs(a[1] - b[1]) < 1e-3


def _pul(k, stl, label, icon):
    return dict(dat=f'mm507-019-pulley-{k.lower()}.dat', title=f'MM507 019 Pulley {k} (printed)', stl=stl, label=label, icon=icon,
                make=lambda: mesh_of(N.pulley3d(k, *WH[k])), edge=_pul_edge)


PRINTS = {
    'A': _pul('A', '019-pulley-a.stl', 'A 도르래 Ø42.4', 'lego/print-019-pulley-a.svg'),
    'B': _pul('B', '019-pulley-b.stl', 'B 도르래 Ø29.6', 'lego/print-019-pulley-b.svg'),
    'C': _pul('C', '019-pulley-c.stl', 'C·D3 도르래 Ø22.4', 'lego/print-019-pulley-c.svg'),
    'D1': _pul('D1', '019-pulley-d1.stl', 'D1 도르래 Ø12.4', 'lego/print-019-pulley-d1.svg'),
    'D2': dict(dat='mm507-019-901-pulley-small.dat', title='MM507 019 901 Small Pulley (printed)', stl='901-pulley-small.stl',
               label='901 작은 도르래', icon='lego/print-901-pulley-small.svg', make=lambda: mesh_of(N.pulley3d('D2', *WH['D2'])), edge=_pul_edge),
    'plate': dict(dat='mm507-019-load-bar.dat', title='MM507 019 Load Bar Plate (printed)', stl='019-load-bar.stl',
                  label='짐 막대 판', icon='lego/print-019-load-bar.svg', make=lambda: mesh_of(N.plate3d(N.YD0, N.PLATE_Y[0]))),
}


def join_pins(side, out):
    """바깥 면 왼변·오른변: 아래 틀 13·15번, 위 틀 1·3번"""
    return [L.pin_at(FR[(side, lv)], e, n, out) for e in ('왼변', '오른변') for lv, ns in ((0, (13, 15)), (1, (1, 3))) for n in ns]


def join_beams(side):
    y = N.JOIN_Y[side]
    return [L.beam('beam7', (x, y, 96.0), (x, y, 144.0), hole='y') for x in N.JOIN_X]


def y_axle(key, x, z, y0, y1):
    return L.span(key, (x, y0, z), (x, y1, z))


def on_y(key, x, z, y):
    return L.along(key, (x, y, z), '+y')


def ax3(x, z):
    return y_axle('axle3', x, z, 20.0, 44.0)


def rope3(r, end_z=None):
    pts = list(r['pts'])
    if end_z is not None:
        pts[-1] = (pts[-1][0], end_z)
    return L.string([(x, N.Y_MID, z) for x, z in pts], color='갈색', thick=1.2)


def hang(key, x, z_top, z_bot):
    return [L.beam(key, (x, y, z_top), (x, y, z_bot), hole='y') for y in (Y0, Y1)]


TOPV = dict(az=32, el=42, zoom=1.8, dy=0.36)

STEPS = [
    dict(text='11×15 틀(하늘색) 두 개를 긴 변이 위아래로 가게 세워 포개요(아래 틀 윗변 위에 위 틀 아랫변). '
              '구멍 번호는 아랫변·윗변은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요.',
         add=[L.frame(FR[('앞', 0)]), L.frame(FR[('앞', 1)])]),
    dict(text='두 틀 앞면의 왼변·오른변에 핀(검정)을 꽂아 반이 앞으로 나오게 해요: 아래 틀 13번·15번, 위 틀 1번·3번(모두 앞뒤로 뚫린 홀수 번 구멍). 한쪽에 4개씩 8개예요.',
         add=join_pins('앞', '-y')),
    dict(text='7칸 빔(하늘색)을 왼변·오른변 핀 네 개에 세로로 끼워 아래 틀과 위 틀을 이어요(빔 1·3·4·6번 구멍에 핀이 들어가요).',
         add=join_beams('앞')),
    dict(text='같은 것을 한 벌 더 만들어 40 mm 뒤에 마주 세워요. 이번에는 핀과 7칸 빔이 바깥(뒤)으로 가게 해요. (그림은 뒤에서 본 모습)',
         add=[L.frame(FR[('뒤', 0)]), L.frame(FR[('뒤', 1)])] + join_pins('뒤', '+y') + join_beams('뒤'),
         view=dict(az=212, el=18)),
    dict(text='9칸 축(연회색)을 앞 틀 → 뒤 틀 아랫변 1번과 11번에 꿰어 두 벌을 잇고, 축 양 끝에 부시(연회색)를 끼워요.',
         add=[y_axle('axle9', x, 0.0, -4.0, 68.0) for x in N.JOIN_X] + [on_y('bush', x, 0.0, y) for x in N.JOIN_X for y in (0.0, 64.0)]),
    dict(text='5칸 빔(자홍) 두 개 사이 1번 구멍에 A 도르래(가장 큰 것)를 끼워, 두 위 틀 사이 윗변 7번 높이에 받쳐 둬요. 빔은 아래로 늘어뜨려요(A 걸이).',
         add=hang('beam5', N.A_X, TOP, TOP - N.EYE_A) + [printed('A')], view=TOPV),
    dict(text='8칸 축(검정)을 윗변 7번에 꿰어요: 반 부시(노랑) → 앞 틀 → 부시 → 5칸 빔 → A 도르래 → 5칸 빔 → 부시 → 뒤 틀 → 반 부시. '
              '윗변 1번에는 반 부시 → 앞 틀 → 부시 5개 → 뒤 틀 → 반 부시로 8칸 축을 꿰어 두 틀 위를 이어요.',
         add=[y_axle('axle8', x, TOP, 0.0, 64.0) for x, _, _ in N.TOP_AXLES] +
             [on_y('half_bush', x, TOP, y) for x, _, _ in N.TOP_AXLES for y in (2.0, 62.0)] +
             [on_y('bush', x, TOP, y) for x, _, bs in N.TOP_AXLES for y in bs], view=TOPV),
    dict(text='두 5칸 빔 아래 끝(5번 구멍)에 3칸 축(노랑)을 꽂아요. A 의 아랫 눈(줄 1 을 매는 곳)이에요.',
         add=[ax3(*AXL['A 눈'])], view=dict(az=32, el=30, zoom=1.8, dy=0.3)),
    dict(text='B: 7칸 빔(하늘색) 두 개 사이 4번 구멍에 B 도르래를 3칸 축으로, 1번·7번 구멍에 3칸 축(윗 눈·아랫 눈)을 끼워 A 왼쪽 아래에 매달아요.',
         add=hang('beam7', N.B_X, YB + N.EYE_B, YB - N.EYE_B) + [ax3(N.B_X, YB), ax3(*AXL['B 윗 눈']), ax3(*AXL['B 아랫 눈']), printed('B')],
         view=dict(az=32, el=26, zoom=1.7, dy=0.25)),
    dict(text='C: 5칸 빔(자홍) 두 개 사이 3번 구멍에 C 도르래를 3칸 축으로, 1번·5번 구멍에 3칸 축을 끼워 B 왼쪽 아래에 매달아요.',
         add=hang('beam5', N.C_X, YC + N.EYE_C, YC - N.EYE_C) + [ax3(N.C_X, YC), ax3(*AXL['C 윗 눈']), ax3(*AXL['C 아랫 눈']), printed('C')],
         view=dict(az=32, el=26, zoom=1.7, dy=0.15)),
    dict(text='짐 막대: 출력 판 두 장 사이 위쪽 세 구멍에 D1(가장 작은 것)·D2(901 작은 것)·D3(C 와 같은 것)을 3칸 축으로 끼우고, 아래 두 구멍에 3칸 축(추 거는 곳)을 꽂아 틀 아래쪽에 둬요.',
         add=[printed('plate'), printed('plate', shift=(0.0, N.PLATE_Y[1] - N.PLATE_Y[0], 0.0)),
              printed('D1'), printed('D2'), printed('C', shift=(WH['D3'][0] - WH['C'][0], 0.0, WH['D3'][1] - WH['C'][1]))] +
             [ax3(*WH[k]) for k in ('D1', 'D2', 'D3')] + [ax3(*AXL['추 축 1']), ax3(*AXL['추 축 2'])],
         view=dict(az=32, el=26, zoom=1.7, dy=-0.3)),
    dict(text='줄을 매요. 줄 1: A 아랫 눈 → D3 밑(왼쪽에서 오른쪽) → A 위를 오른쪽에서 넘어 → B 윗 눈. 줄 2: B 아랫 눈 → D2 밑 → B 위 → C 윗 눈. '
              '줄 3: C 아랫 눈 → D1 밑 → C 위 → 왼쪽으로 늘어진 끝(손). 끝을 당기면 C·B 가 내려오며 짐 막대를 26배 힘으로 들어요.',
         add=[rope3(RS_[0]), rope3(RS_[1]), rope3(RS_[2], end_z=max(HY, 20.0))],
         view=dict(zoom=1.15, dy=0.05)),
]

AFTER = [N.GUIDE['steps'][-1]]
