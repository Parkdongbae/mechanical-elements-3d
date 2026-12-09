# -*- coding: utf-8 -*-
"""014 복활차(블록과 태클) — 그림으로 보는 조립 단계. 치수·자리는 items/n014.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위)는 N.W 로 바꾼다(돌림, 거울 아님).
세운 11×15 틀 둘(앞 틀 y −8~0, 뒤 틀 y 40~48). 두 틀을 꿰는 8칸 축은 윗변 1번·7번(앞뒤로 뚫린 구멍)에만 있고,
T1·T3·T4·걸이는 윗 들보(15칸 빔 두 개)에만 꽂은 3칸 축이다. 줄과 도르래 9개는 모두 두 틀 가운데 면(y 20)에 있다.
그림 자세: 아래 블록이 가장 낮을 때(N.Y_B0)."""
import ldraw as L
from ldraw import printed, mesh_of

import n014 as N

NO = 14
VIEW = dict(az=28, el=20)

W = N.W
F, FB = N.FRAME, N.FRAME_B
TH, STUD, GAP, TOP = N.TH, N.STUD, N.GAP, N.TOP
YB = N.Y_B0
XB0 = N.x0_of(YB)
T8X = [N.T_X[k] for k in N.T8]                                 # 8칸 축(T0·T2)
T3X = [N.TIE_X] + [N.T_X[k] for k in range(4) if k not in N.T8] + [N.T4_X]   # 들보에만 3칸 축(걸이·T1·T3·T4)
TOP_PUL = [N.T_X[k] for k in range(4) if k not in N.T8] + [N.T4_X]
BX = [N.blk(XB0, i) for i in N.B_HOLES]
WX = [N.blk(XB0, i) for i in N.W_HOLES]
P0 = (N.T_X[0], TOP)
BACK = dict(az=208, el=22)


def _on(key, x, y, z0, z1):
    return L.along(key, W(x, y, (z0 + z1) / 2), '+y')


def _axle(key, x, y, z0, z1):
    return L.span(key, W(x, y, z0), W(x, y, z1))


def _beam(x0, y, z0):
    zc = z0 + TH / 2
    return L.beam('beam15', W(x0, y, zc), W(x0 + 14 * STUD, y, zc), hole='y')


def _pul(x, y):
    """901 작은 도르래(첫 자리 T0 에서 옮김)"""
    return printed('pul', shift=(x - P0[0], 0.0, y - P0[1]))


def _rope():
    x0, r, hy = N.state(YB)
    pts = list(r['pts'])
    pts[-1] = (pts[-1][0], max(hy, 6.0))
    return L.string([W(x, y, N.ZR) for x, y in pts], thick=1.2, color='갈색')


PRINTS = {
    'pul': dict(dat='mm507-014-901-pulley-small.dat', title='MM507 014 901 Small Pulley (printed)', stl='901-pulley-small.stl',
                label='901 작은 도르래', icon='lego/print-901-pulley-small.svg', make=lambda: mesh_of(N.pulley_at(*P0))),
}

STEPS = [
    dict(text='11×15 틀(하늘색) 하나를 짧은 변이 아래로 가게 세워요(앞 틀). 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번이 앞뒤로 뚫린 구멍이에요. '
              '9칸 축(연회색) 두 개에 부시(연회색)를 하나씩 끼우고 앞에서 아랫변 1번·11번에 꽂아요.',
         add=[L.frame(F)] + [_on('bush', x, 0, -2 * TH, -TH) for x in N.FOOT_X] + [_axle('axle9', x, 0, *N.AX9_Z) for x in N.FOOT_X]),
    dict(text='8칸 축(검정) 두 개에 반 부시(노랑)를 끼우고 앞 틀 윗변 1번·7번(앞뒤로 뚫린 구멍)에 앞에서 꽂아요. 틀 뒤로 나온 축에 부시(연회색)를 하나씩 끼워요.',
         add=[_on('half_bush', x, TOP, -TH - 4, -TH) for x in T8X] + [_axle('axle8', x, TOP, *N.AX8_Z) for x in T8X]
             + [_on('bush', x, TOP, 0, TH) for x in T8X]),
    dict(text='15칸 빔(검정, 앞 들보)의 3번·9번 구멍을 두 8칸 축에 끼워요. 빔 구멍은 왼쪽부터 1~15번이라, 빔 1·2번은 틀 왼쪽 밖으로, 14·15번은 오른쪽 밖으로 나와요.',
         add=[_beam(N.BEAM_X0, TOP, N.GIRDER_Z[0][0])]),
    dict(text='두 8칸 축에 901 작은 도르래(T0·T2)를 하나씩 끼워 들보에 붙여요. (그림은 뒤에서 본 모습)',
         add=[_pul(x, TOP) for x in T8X], view=BACK),
    dict(text='앞 들보 1번·6번·12번·15번 구멍에 3칸 축(노랑)을 뒤에서 꽂고, 6번·12번·15번 축에 901 작은 도르래(T1·T3·T4)를 끼워요. '
              '1번 축은 줄을 묶는 걸이예요. 틀 윗변 4번·10번은 옆 구멍이라 이 축들은 틀에 꽂지 않아요. (그림은 뒤에서 본 모습)',
         add=[_axle('axle3', x, TOP, *N.AX3_Z) for x in T3X] + [_pul(x, TOP) for x in TOP_PUL], view=BACK),
    dict(text='다른 15칸 빔(뒤 들보)을 여섯 축 끝(빔 1·3·6·9·12·15번)에 끼우고, 두 8칸 축에 부시(연회색)를 하나씩 끼워요. (그림은 뒤에서 본 모습)',
         add=[_beam(N.BEAM_X0, TOP, N.GIRDER_Z[1][0])] + [_on('bush', x, TOP, GAP - TH, GAP) for x in T8X], view=BACK),
    dict(text='다른 11×15 틀(뒤 틀)의 윗변 1번·7번을 두 8칸 축에, 아랫변 1번·11번을 두 9칸 축에 끼워요. 8칸 축 끝에는 반 부시(노랑), 9칸 축 끝에는 부시(연회색). '
              '(그림은 뒤에서 본 모습)',
         add=[L.frame(FB)] + [_on('half_bush', x, TOP, GAP + TH, GAP + TH + 4) for x in T8X]
             + [_on('bush', x, 0, GAP + TH, GAP + 2 * TH) for x in N.FOOT_X], view=BACK),
    dict(text='아래 블록: 15칸 빔(검정)의 1·3·6·9·12·14번 구멍에 3칸 축(노랑)을 앞에서 꽂아요. (그림은 줄에 매달렸을 때의 자리)',
         add=[_beam(XB0, YB, N.BLK_Z[1][0])] + [_axle('axle3', x, YB, *N.AX3_Z) for x in BX + WX]),
    dict(text='3·6·9·12번 축에 901 작은 도르래(B0~B3)를 하나씩 끼워요. 1번·14번 축은 추를 거는 곳이에요.',
         add=[_pul(x, YB) for x in BX]),
    dict(text='마지막 15칸 빔을 앞에서 여섯 축 끝에 끼워 도르래를 두 빔 사이에 가둬요.',
         add=[_beam(XB0, YB, N.BLK_Z[0][0])]),
    dict(text='끈 한 끝을 윗 들보 1번 걸이 축에 묶고, 아래 B0 → 위 T0 → B1 → T1 → B2 → T2 → B3 → T3 차례로 왼쪽에서 들어가 감아요(아래 도르래는 밑으로, 위 도르래는 위로). '
              'T3 에서 T4 위를 지나 오른쪽으로 늘어뜨려요. 아래 블록을 받치는 가닥이 8개예요.',
         add=[_rope()]),
]

AFTER = [N.GUIDE['steps'][-1]]
