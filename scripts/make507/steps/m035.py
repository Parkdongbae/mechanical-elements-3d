# -*- coding: utf-8 -*-
"""035 슬롯 막대 달린 타원 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n035.py 를 그대로 읽어 쓴다.
좌표: 홈 막대 2D 좌표 그대로 x 오른쪽, y 뒤(고무줄 걸이 쪽), z 위. 7×11 틀을 책상에 눕힘(밑면 z 0): 아랫변 1~7번 = x −48 ~ 0.
타원 축 = 틀 아랫변 7번(오른쪽 앞 모서리) = 홈 막대 3번, 3칸 핀 = 아랫변 5번 = 막대 1번. 막대는 틀 위에 한 칸 떠 있다(그 틈에 부시·고무줄).
그림 자세: 피니언이 가장 안쪽(타원 짧은 반지름과 맞물림)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n035 as N

NO = 35
VIEW = dict(az=30, el=38)
F = N.FRAME
R, PS = N.pinion_state()
A = math.radians(PS)
BX, BY = R + N.STUD * math.cos(A), N.STUD * math.sin(A)     # 2칸 빔 둥근 구멍(손잡이 핀)
MESH = [('gear12', 'ellipse')]

PRINTS = {
    'ellipse': dict(dat='mm507-035-ellipse-gear.dat', title='MM507 035 Center-Axle Ellipse Gear (printed)', stl='035-ellipse-gear.stl',
                    label='타원 기어(가운데 축)', icon='lego/print-035-ellipse-gear.svg', make=lambda: mesh_of(N.gear_at())),
    'bar': dict(dat='mm507-035-slot-bar.dat', title='MM507 035 Slot Bar (printed)', stl='035-slot-bar.stl',
                label='홈 막대', icon='lego/print-035-slot-bar.svg', make=lambda: mesh_of(N.bar_at())),
}


def _z(key, x, y, z01):
    return L.along(key, (x, y, sum(z01) / 2), '+z')


STEPS = [
    dict(text='7×11 틀(자홍)을 바닥에 눕혀요. 아랫변(앞쪽 짧은 변) 구멍은 왼쪽부터 1~7번이고, 홀수 번은 위아래로 뚫린 구멍이에요. '
              '아랫변 5번에 3칸 핀(파랑)을 위에서 꽂아 두 칸이 위로 나오게 해요.',
         add=[L.frame(F), L.pin_at(F, '아랫변', 5, '+z', key='pin3', depth=N.STUD)]),
    dict(text='5칸 축(연회색)을 아랫변 7번(오른쪽 앞 모서리) 구멍에 위에서 꽂아 아래 끝이 틀 밑면과 맞게 하고, 부시(연회색)를 끼워 틀 위에 얹어요.',
         add=[L.span('axle5', (0, 0, N.AX_E[0]), (0, 0, N.AX_E[1])), _z('bush', 0, 0, N.Z_GAP)]),
    dict(text='홈 막대의 둥근 구멍은 왼쪽부터 1·2·3번이에요. 고무줄 걸이 구멍이 뒤를 보게 해서 1번 구멍을 3칸 핀에, 3번 구멍을 5칸 축에 끼워 부시 위에 얹어요.',
         add=[printed('bar')]),
    dict(text='고무줄 걸이 구멍에 마찰 없는 핀(연회색)을 아래에서 꽂아 반이 막대 밑으로 나오게 해요. (그림은 아래에서 올려다본 모습)',
         add=[_z('pin_free', N.HOOK[0], N.HOOK[1], (N.Z_BAR[1] - 2 * N.STUD, N.Z_BAR[1]))], view=dict(az=240, el=-55, zoom=1.5)),
    dict(text='타원 기어를 가운데 십자 구멍으로 5칸 축에 끼워 막대 위에 얹고, 부시(연회색)로 막아요.',
         add=[printed('ellipse'), _z('bush', 0, 0, N.Z_FBUSH)]),
    dict(text='4칸 축(검정)에 부시(연회색)를 끼우고, 아래에서 홈 막대의 긴 홈에 꽂아요. 부시가 막대 밑에 닿아요.',
         add=[L.span('axle4', (R, 0, N.AX_P[0]), (R, 0, N.AX_P[1])), _z('bush', R, 0, N.Z_GAP)]),
    dict(text='위로 나온 4칸 축에 12이 기어(검정, 피니언)를 끼워 타원 기어와 맞물려요.',
         add=[_z('gear12', R, 0, N.Z_G12)], view=dict(zoom=1.3, dx=-0.1)),
    dict(text='4칸 축 위 끝에 2칸 빔(하늘색)의 십자 구멍을 끼우고, 둥근 구멍에 핀(검정)을 위로 반 나오게 꽂아 손잡이로 써요.',
         add=[L.beam('beam2', (R, 0, sum(N.Z_BEAM2) / 2), (BX, BY, sum(N.Z_BEAM2) / 2), hole='z'),
              _z('pin', BX, BY, (N.Z_BEAM2[0], N.Z_BEAM2[0] + 2 * N.STUD))], view=dict(zoom=1.3, dx=-0.1)),
    dict(text='빨강 고무줄을 걸이 핀과 피니언 축 아래 부시에 걸어요(둘 다 막대 밑). 손잡이로 피니언을 고르게 돌리면 타원 기어가 빨라졌다 느려지고, '
              '고무줄이 당기는 피니언 축이 홈을 따라 오가요. (그림은 아래에서 올려다본 모습)',
         add=[L.band('band_red', [((N.HOOK[0], N.HOOK[1], N.Z_BAND), 2.4), ((R, 0, N.Z_BAND), N.BUSH_R)], normal='z')],
         view=dict(az=240, el=-55, zoom=1.3)),
]

AFTER = [N.GUIDE['steps'][-1]]
