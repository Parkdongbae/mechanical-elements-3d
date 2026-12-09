# -*- coding: utf-8 -*-
"""020 도르래 배열 (20) — 그림으로 보는 조립 단계. 치수·자리는 items/n020.py 를 그대로 읽는다.

좌표(n020 의 3D 자리와 같음): x 오른쪽, y 뒤(앞 틀 4~12, 뒤 틀 52~60, 줄·도르래 가운데 면 32), z 위(아래 틀 아랫변 구멍 0).
받침은 022 와 같다: 세운 11×15 틀 두 층 × 앞뒤 두 벌, 바깥 면 왼변·오른변에 7칸 빔과 핀(아래 틀 13·15번, 위 틀 1·3번).
F 축 = 위 틀 윗변 7번(윗 들보 9번), 들보 붙잡는 축 = 윗변 1번(들보 3번). 그림은 추 막대가 가장 낮은 처음 자세(n020.YB0)."""
import ldraw as L
from ldraw import printed, mesh_of

import n020 as N

NO = 20
VIEW = dict(az=32, el=18)

FR = N.FRAMES3
TOP, Y0, Y1 = N.TOP, N.BEAM_Y[0], N.BEAM_Y[1]
(YB, Y2, Y3), RS_, HY = N.state(N.YB0)


def _pul_edge(a, b):
    """도르래는 두 납작한 면(y 가 같은 모서리)과 홈 테두리 원만 선으로"""
    return abs(a[1] - b[1]) < 1e-3


PRINTS = {
    'pb': dict(dat='mm507-020-901-pulley-big.dat', title='MM507 020 901 Big Pulley (printed)', stl='901-pulley-big.stl',
               label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley3d(N.F_X, TOP)), edge=_pul_edge),
}


def pb(x, z):
    return printed('pb', shift=(x - N.F_X, 0.0, z - TOP))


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


M2Y = N.M2_BEAM_Y
M2A = (sum(M2Y) / 2 - 12.0, sum(M2Y) / 2 + 12.0)     # M2 의 3칸 축(두 빔 바깥 면 사이 가운데)
# 겹침 검사에서 뺄 짝: M3 윗 눈 축과 M2 홈 바퀴는 가운데 거리 15.9 mm(바퀴 반지름 12 + 축 2.4 + 틈 1.5, n020 검사 「축이 남의 도르래 테에
# 닿지 않음」) — 둥근 바퀴의 테두리 상자 모서리에만 걸리는 것이라 실제로는 닿지 않는다(공용 겹침 검사는 레고끼리 상자로 봄).
MESH = [('M2 홈 바퀴', 'M3 윗 눈 축')]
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
    dict(text='15칸 빔(검정) 두 개를 두 위 틀 사이 윗변 높이에 넣어요(빔 3번 = 틀 윗변 1번). 빔 9번 구멍 사이에 901 큰 도르래(F)를 끼워 받쳐 둬요.',
         add=[L.beam('beam15', (N.BEAM_X0, y, TOP), (N.BEAM_X0 + 14 * N.STUD, y, TOP), hole='y') for y in (Y0, Y1)] + [pb(N.F_X, TOP)],
         view=TOPV),
    dict(text='8칸 축(검정)을 위 틀 윗변 7번(들보 9번, F)과 1번(들보 3번, 들보 붙잡기)에 꿰어요: 반 부시(노랑) → 앞 틀 → 부시 → 빔 → (도르래) → 빔 → 부시 → 뒤 틀 → 반 부시.',
         add=[y_axle('axle8', x, TOP, 0.0, 64.0) for x, _, _ in N.TOP_AXLES] +
             [on_y('half_bush', x, TOP, y) for x, _, _ in N.TOP_AXLES for y in (2.0, 62.0)] +
             [on_y('bush', x, TOP, y) for x, _, bs in N.TOP_AXLES for y in bs], view=TOPV),
    dict(text='M2: 3칸 빔(노랑) 두 개 사이 3번 구멍에 3칸 축(노랑)을 꿰며 빔 → 홈 바퀴 Ø24(검정) → 반 부시 → 빔 차례로 끼우고, 1번 구멍에 3칸 축(윗 눈)을 꽂아 F 왼쪽 아래에 매달아요.',
         add=[L.beam('beam3_yellow', (N.M2_X, y, Y2 + N.EYE2), (N.M2_X, y, Y2), hole='y') for y in M2Y] +
             [y_axle('axle3', N.M2_X, z, *M2A) for z in (Y2, Y2 + N.EYE2)] +
             [L.tag(on_y('disc6', N.M2_X, Y2, N.Y_MID), 'M2 홈 바퀴'), on_y('half_bush', N.M2_X, Y2, N.M2_HB_Y)],
         view=dict(az=32, el=26, zoom=1.8, dy=0.3)),
    dict(text='M3: 5칸 빔(자홍) 두 개 사이 4번 구멍에 901 큰 도르래를 3칸 축으로, 1번 구멍에 3칸 축(윗 눈)을 끼워 M2 왼쪽 아래에 매달아요.',
         add=[L.beam('beam5', (N.M3_X, y, Y3 + N.EYE3), (N.M3_X, y, Y3 + N.EYE3 - 32), hole='y') for y in (Y0, Y1)] +
             [ax3(N.M3_X, Y3), L.tag(ax3(N.M3_X, Y3 + N.EYE3), 'M3 윗 눈 축'), pb(N.M3_X, Y3)],
         view=dict(az=32, el=26, zoom=1.7, dy=0.2)),
    dict(text='추 막대: 5칸 빔(자홍) 두 개를 앞뒤로 마주 대고 1·2·3·4번 구멍에 3칸 축을 꽂아 틀 아래쪽에 둬요. 3번 축이 추를 거는 곳이에요.',
         add=[L.beam('beam5', (N.H_X - 16, y, YB), (N.H_X + 16, y, YB), hole='y') for y in (Y0, Y1)] +
             [ax3(N.H_X - 16 + 8 * k, YB) for k in range(4)],
         view=dict(az=32, el=26, zoom=1.7, dy=-0.3)),
    dict(text='줄을 매요. 줄 a: 막대 4번 축 → F 를 오른쪽에서 넘어 → M2 윗 눈. 줄 b: 막대 2번 축 → M2 홈 바퀴를 오른쪽에서 넘어 → M3 윗 눈. '
              '줄 c: 막대 1번 축 → M3 를 오른쪽에서 넘어 왼쪽으로 내려요(손). 끝을 당기면 세 줄이 함께 막대를 들어 손 힘의 7배로 추를 올려요.',
         add=[rope3(RS_[0]), rope3(RS_[1]), rope3(RS_[2], end_z=max(HY, 20.0))],
         view=dict(zoom=1.15, dy=0.05)),
]

AFTER = [N.GUIDE['steps'][-1]]
