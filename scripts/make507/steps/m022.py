# -*- coding: utf-8 -*-
"""022 도르래 배열 (22) — 그림으로 보는 조립 단계. 치수·자리는 items/n022.py 를 그대로 읽는다.

좌표(n022 의 3D 자리와 같음): x 오른쪽, y 뒤(앞 틀 4~12, 뒤 틀 52~60, 줄·도르래 가운데 면 32), z 위(아래 틀 아랫변 구멍 0).
받침: 세운 11×15 틀 두 층 × 앞뒤 두 벌. 아래·위 틀은 바깥 면 왼변·오른변에 댄 7칸 빔과 핀(아래 틀 13·15번, 위 틀 1·3번)으로 잇는다.
그림은 m3 가 가장 낮은 처음 자세(n022.state(Y30))."""
import ldraw as L
from ldraw import printed, mesh_of

import n022 as N

NO = 22
VIEW = dict(az=32, el=18)

FR = N.FRAMES3
TOP, Y0, Y1 = N.TOP, N.BEAM_Y[0], N.BEAM_Y[1]
YS, XS, RS_, HY = N.state(N.Y30)


def _pul_edge(a, b):
    """도르래는 두 납작한 면(y 가 같은 모서리)과 홈 테두리 원만 선으로"""
    return abs(a[1] - b[1]) < 1e-3


PRINTS = {
    'pul': dict(dat='mm507-022-901-pulley-small.dat', title='MM507 022 901 Small Pulley (printed)', stl='901-pulley-small.stl',
                label='901 작은 도르래', icon='lego/print-901-pulley-small.svg',
                make=lambda: mesh_of(N.pulley3d('small', N.F_X, TOP)), edge=_pul_edge),
}


def pul(x, z):
    return printed('pul', shift=(x - N.F_X, 0.0, z - TOP))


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


def rope3(r, end_z=None):
    pts = list(r['pts'])
    if end_z is not None:
        pts[-1] = (pts[-1][0], end_z)
    return L.string([(x, N.Y_MID, z) for x, z in pts], color='갈색', thick=1.2)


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
    dict(text='15칸 빔(검정) 두 개를 두 위 틀 사이 윗변 높이에 넣어요(빔 3번 = 틀 윗변 1번). 빔 11번 구멍 사이에 901 작은 도르래(F)를 끼워 받쳐 둬요.',
         add=[L.beam('beam15', (N.BEAM_X0, y, TOP), (N.BEAM_X0 + 14 * N.STUD, y, TOP), hole='y') for y in (Y0, Y1)] + [pul(N.F_X, TOP)],
         view=dict(az=32, el=42, zoom=1.8, dy=0.36)),
    dict(text='8칸 축(검정)을 위 틀 윗변 9번(F)과 5번(걸이3)에 꿰어요: 반 부시(노랑) → 앞 틀 → 부시 → 빔 → (도르래) → 빔 → 부시 → 뒤 틀 → 반 부시.',
         add=[y_axle('axle8', x, TOP, 0.0, 64.0) for x, _ in N.TOP_AXLES] +
             [on_y('half_bush', x, TOP, y) for x, _ in N.TOP_AXLES for y in (2.0, 62.0)] +
             [on_y('bush', x, TOP, y) for x, _ in N.TOP_AXLES for y in (16.0, 48.0)],
         view=dict(az=32, el=42, zoom=1.8, dy=0.36)),
    dict(text='빔 9번(걸이1)·8번(걸이2)에는 3칸 축(노랑)을 두 빔에만 꽂아요. 줄을 묶는 걸이예요.',
         add=[y_axle('axle3', N.H_X[k], TOP, 20.0, 44.0) for k in (0, 1)],
         view=dict(az=32, el=42, zoom=1.8, dy=0.36)),
    dict(text='움직도르래 셋(m1·m2·m3): 3칸 빔(노랑) 두 개 사이 1번 구멍에 3칸 축으로 901 작은 도르래를, 3번 구멍에 3칸 축(아랫 눈)을 끼워요. '
              '세 개를 만들어 m1 이 가장 위, m3 가 가장 아래가 되게 두 틀 사이에 매달아요.',
         add=[L.beam('beam3_yellow', (XS[k], y, YS[k]), (XS[k], y, YS[k] - N.DOWN), hole='y') for k in range(3) for y in (Y0, Y1)] +
             [y_axle('axle3', XS[k], z, 20.0, 44.0) for k in range(3) for z in (YS[k], YS[k] - N.DOWN)] +
             [pul(XS[k], YS[k]) for k in range(3)],
         view=dict(zoom=1.5, dy=-0.12)),
    dict(text='줄을 매요. 줄 3(20 cm): 걸이3 → m3 밑 → m2 아랫 눈. 줄 2(30 cm): 걸이2 → m2 밑 → m1 아랫 눈. '
              '줄 1(50 cm): 걸이1 → m1 밑 → F 위를 왼쪽에서 넘어 오른쪽으로 내려요. 끝을 당기면 m1 → m2 → m3 가 두 배씩 느리게 따라 올라 추를 8배 힘으로 들어요.',
         add=[rope3(RS_[2]), rope3(RS_[1]), rope3(RS_[0], end_z=max(HY, 20.0))],
         view=dict(zoom=1.25, dy=0.08)),
]

AFTER = [N.GUIDE['steps'][-1]]
