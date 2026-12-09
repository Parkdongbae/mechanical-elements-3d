# -*- coding: utf-8 -*-
"""260 차동 나사 — 그림으로 보는 조립 단계. 치수·자리는 items/n260.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위 — n260 의 글 좌표 (x, 높이 y, 축 방향 z) = 입체 (x, z, y).
P1 [y 0, 8], 가로대(7칸 빔) [8, 16] = P1 왼변·오른변 5번, P2 [40, 48], E [48.1, 55.9], P3 [56, 64], L 빔 [64, 72] = P3 오른변 3·5번.
나사 축 (16, ·, 32) = 가로대 3번, 손잡이 축 A (40, ·, 32) = 가로대 6번·L 빔 짧은 팔(틀 오른쪽 바깥)."""
import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n260 as N

NO = 260
VIEW = dict(az=-35, el=24)
FT = N.FR_T
AX, AZ = N.A
SX, SZ = N.S

TO_BACK = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]          # 제 z(축) → +y


def _ym(r):
    return (r[0] + r[1]) / 2


def _rod():
    """904 나사 막대 — common.screw_rod 과 같은 방법, 보기용으로 면 수만 줄임(8.4만 → 약 1만)"""
    import parts as P
    rod = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12)
    return rod - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)


def _rod_edge(a, b):
    """나사산은 비틀린 면이라 꺾인 모서리를 다 그리면 까만 띠가 됨 — 두 끝면 테두리만 선으로"""
    return any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in (N.ROD0, N.ROD0 + CM.SC_LEN))


PRINTS = {
    'pe': dict(dat='mm507-260-nut-wheel-e.dat', title='MM507 260 Nut Wheel E 34T (printed)', stl='260-nut-wheel-e.stl',
               label='너트 바퀴 E(34이 + 904 암나사)', icon='lego/print-260-nut-wheel-e.svg',
               make=lambda: mesh_of(N.nut_wheel_E().transform(CM.mat(TO_BACK, (SX, N.E_Z[0], SZ))))),
    'pb': dict(dat='mm507-260-pinion-b.dat', title='MM507 260 Pinion B 14T (printed)', stl='260-pinion-b.stl',
               label='피니언 B(14이, 십자 구멍)', icon='lego/print-260-pinion-b.svg',
               make=lambda: mesh_of(N.pinion_B().transform(CM.mat(TO_BACK, (AX, N.E_Z[0], AZ))))),
    'rod': dict(dat='mm507-260-904-screw-rod.dat', title='MM507 260 904 Screw Rod (printed)', stl='904-screw-rod.stl',
                label='904 나사 막대', icon='lego/print-904-screw-rod.svg',
                make=lambda: mesh_of(_rod().transform(CM.mat(TO_BACK, (SX, N.ROD0, SZ)))), edge=_rod_edge),
}
MESH = [('gear12', 'gear36'), ('pb', 'pe'), ('pe', 'rod')]     # F↔D, B↔E 이 물림, E 암나사 ↔ 막대 나사산


def _a(key, i):
    """A 축 위 i 번째 부품(n260.A_STACK)"""
    k, z0, z1 = N.A_STACK[i]
    assert k == key, (k, key)
    return L.along(key, (AX, (z0 + z1) / 2, AZ), '+y')


STEPS = [
    dict(text='5×7 틀(검정) P1 을 짧은 변이 아래로 가게 세워요. 긴 변(왼변·오른변) 구멍은 아래부터 1~7번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '왼변 5번·오른변 5번에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 해요.',
         add=[L.frame(N.FR1)] + [L.pin_at(N.FR1, s, n, '+y') for s, n in N.CB_PINS]),
    dict(text='7칸 빔(하늘색, 가로대)을 P1 뒤에 가로로 대고 1번·5번 구멍을 두 핀에 끼워요. 가로대 6·7번은 틀 오른쪽 밖으로 나와요.',
         add=[L.beam('beam7', (0, _ym(N.CB), SZ), (48, _ym(N.CB), SZ), hole='y')]),
    dict(text='틀 P2·P3 을 P1 뒤에 세워요(P1 앞면에서 40 mm, 56 mm). 3칸 축(노랑) 두 개를 P2 아랫변 1번·5번 → 부시(연회색) → P3 아랫변 1번·5번으로 꿰어 두 틀을 부시 하나만큼 띄워 잡아요.',
         add=[L.frame(N.FR2), L.frame(N.FR3)]
             + [L.span('axle3', (x, N.P2[0], 0), (x, N.P3[1], 0)) for x in (0.0, 32.0)]
             + [L.along('bush', (x, _ym((N.P2[1], N.P3[0])), 0), '+y') for x in (0.0, 32.0)]),
    dict(text='너트 바퀴 E 를 위에서 P2 와 P3 사이 틈에 내려 끼워요. 가운데 암나사가 틀 빈칸 가운데(높이 32)에 와요.',
         add=[printed('pe')], view=dict(az=-60, el=30, zoom=1.3)),
    dict(text='P3 오른변 3번·5번에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 하고, L 빔 2×4(노랑)를 긴 팔이 오른변을 따라 서게 대어 끼워요. 짧은 팔이 틀 오른쪽 밖으로 나와요. (그림은 뒤에서 본 모습)',
         add=[L.along('pin', (32.0, N.P3[1], z), '+y') for z in (16.0, 32.0)]
             + [L.place('lbeam_yellow', (32.0, _ym(N.LB), 8.0), z_to='+z', y_to='+y')],
         view=dict(az=215, el=24)),
    dict(text='11칸 축(노랑, A)에 20이 기어(황갈색, 손잡이)와 부시를 끼우고, 앞에서 가로대 6번에 꽂아요. 뒤로 나온 축에 12이 기어 F(검정) → 부시 3개를 끼워요. (그림은 오른쪽에서 본 모습)',
         add=[L.span('axle11', (AX, N.AXA[0], AZ), (AX, N.AXA[1], AZ)), _a('gear20', 0), _a('bush', 1), _a('gear12', 3),
              _a('bush', 4), _a('bush', 5), _a('bush', 6)], view=dict(az=75, el=20)),
    dict(text='이어서 피니언 B 를 E 에 물리게 P2·P3 사이에 끼우고, 부시 → L 빔 짧은 팔 → 반 부시(노랑) 차례로 꿰어요. (그림은 오른쪽에서 본 모습)',
         add=[printed('pb'), _a('bush', 8), _a('half_bush', 10)], view=dict(az=75, el=20)),
    dict(text='9칸 축(연회색)에 반 부시(노랑)를 끼워 P1 빈칸 쪽에서 가로대 3번에 꿰고, 36이 기어 D(검정)를 끼워 F 에 물려요.',
         add=[L.span('axle9', (SX, N.AXS[0], SZ), (SX, N.AXS[1], SZ)), L.along('half_bush', (SX, _ym((N.AXS[0], N.CB[0])), SZ), '+y'),
              L.along('gear36', (SX, _ym(N.D_Z), SZ), '+y')]),
    dict(text='904 나사 막대를 9칸 축에 끼워 밀어 E 의 암나사에 돌려 넣어요. 손잡이를 돌리면 D(나사)와 E(너트)가 조금 다른 빠르기로 돌아, 막대가 손잡이 한 바퀴에 0.31 mm 씩만 나아가요.',
         add=[printed('rod')]),
]

AFTER = [N.GUIDE['steps'][-1]]
