# -*- coding: utf-8 -*-
"""074 간헐 베벨 기어 장치 — 그림으로 보는 조립 단계. 치수·자리는 items/n074.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤, z 위, 책상 z 0. 받침(출력)이 가운데, 귀 둘이 x ±(23.5~31.3). C 축 = z 축, A·B 축 = x 축(높이 H).
그림 자세: C 108°(C 의 이가 A 밑 — A 만 돎)."""
import numpy as np

import ldraw as L
from ldraw import printed, mesh_of

import n074 as N

NO = 74
VIEW = dict(az=30, el=28)
TH = 108.0
SA, SB = N.spins(TH)
H = N.H
S8 = N.STUD


def _rz(a):
    c, s = np.cos(np.radians(a)), np.sin(np.radians(a))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])


# B = (A 를 제 축 둘레로 SB − SA 만큼 더 돌린 것)을 z 축 둘레로 180° — N.place_B 와 같은 자리(AX_B = Rz180 · AX_A)
_AXA = np.array(N.AX_A, float)
_Q = _AXA @ _rz(SB - SA) @ _AXA.T
B_TURN = _rz(180.0) @ _Q
A_AT = (-N.XA, 0.0, H)

PRINTS = {
    'bracket': dict(dat='mm507-074-bracket.dat', title='MM507 074 Bracket (printed)', stl='074-bracket.stl',
                    label='받침(바닥판 + 귀 2개)', icon='lego/print-074-bracket.svg', make=lambda: mesh_of(N._bracket_make())),
    'C': dict(dat='mm507-074-gear-c.dat', title='MM507 074 Partial Bevel Gear C (printed)', stl='074-gear-c.stl',
              label='이가 일부만 난 베벨 기어 C(이 자리 20, 이 9개)', icon='lego/print-074-gear-c.svg',
              make=lambda: mesh_of(N.place_C(N.bevel_solid(N.ZC, N.DC, N.PRESENT), TH))),
    'AB': dict(dat='mm507-074-gear-ab.dat', title='MM507 074 Bevel Gear A/B (printed)', stl='074-gear-ab.stl',
               label='베벨 기어 A·B(이 16개, 같은 것 2개)', icon='lego/print-074-gear-ab.svg',
               make=lambda: mesh_of(N.place_A(N.bevel_solid(N.ZA, N.DA, None), SA))),
}


def _side(sg):
    """sg −1 = 왼쪽(A), +1 = 오른쪽(B)"""
    ax = L.span('axle5', (sg * -N.AXA_X[1], 0, H), (sg * -N.AXA_X[0], 0, H))
    bush = L.along('bush', (sg * sum(N.BUSH_X) / 2, 0, H), '+x')
    flag = L.beam('beam2', (sg * N.FLAG_X, 0, H), (sg * N.FLAG_X, 0, H + S8), hole='x')
    return ax, bush, flag


AXA, BUSHA, FLAGA = _side(-1)
AXB, BUSHB, FLAGB = _side(1)

STEPS = [
    dict(text='받침을 책상에 놓아요(귀 두 개가 위로). 8칸 멈춤 축(진회색)을 바닥판 가운데 구멍에 밑에서 끝까지 꽂아요. 멈춤 턱이 바닥의 오목한 곳에 들어가요. '
              '(그림은 아래에서 올려다본 모습)',
         add=[printed('bracket'), L.span('axle8_stop', (0, 0, N.AX8_Z[1]), (0, 0, N.AX8_Z[0]))], view=dict(az=30, el=-30)),
    dict(text='멈춤 축에 베벨 기어 C 를 이가 위를 보게 끼워 바닥판 가운데 보스 위에 얹어요.',
         add=[printed('C')]),
    dict(text='5칸 축(연회색)을 왼쪽 귀 구멍에 바깥에서 꿰면서, 귀 안쪽에서 베벨 기어 A 를 이가 안쪽(가운데)을 보게 축에 끼워요.',
         add=[AXA, printed('AB')]),
    dict(text='왼쪽 귀 바깥으로 나온 축에 부시(연회색)를 끼워 귀에 대고, 축 끝에 2칸 빔(하늘색)의 십자 구멍을 끼워 깃발로 써요.',
         add=[BUSHA, FLAGA]),
    dict(text='오른쪽 귀에도 같은 방법으로 5칸 축 → 베벨 기어 B → 부시 → 2칸 빔 깃발을 달아요. A·B 의 이가 C 의 이 난 쪽 또는 민 면 위에 오게 살짝 돌려 맞춰요.',
         add=[AXB, printed('AB', shift=(2 * N.XA, 0.0, 0.0), turn_to=B_TURN, about=A_AT), BUSHB, FLAGB]),
    dict(text='C 축 위 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 손잡이를 돌리면 C 의 이가 지나는 쪽 기어만 돌아서, 두 깃발이 번갈아 서로 반대로 돌아요.',
         add=[L.along('gear12', (0, 0, sum(N.KNOB_Z) / 2), '+z')]),
]

AFTER = [N.GUIDE['steps'][-1]]
