# -*- coding: utf-8 -*-
"""070 스터드 원판 간헐 회전 — 그림으로 보는 조립 단계. 치수·자리는 items/n070.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽(빔 길이), y 뒤, z 위. 9칸 빔을 책상에 눕힘(밑면 z 0). 1번 구멍 = x 0(A 축), 9번 = x 64(C 축).
위에서 본 모습 = n070 의 2D 그림. C 는 앞판이 위, 테가 아래(A 쪽). 그림 자세는 쉬는 자세(탭핏이 A 반대쪽)."""
import ldraw as L
from ldraw import printed, mesh_of

import n070 as N

NO = 70
VIEW = dict(az=25, el=42)
BX = N.BEAM_X
D = N.D

PRINTS = {
    'A': dict(dat='mm507-070-stud-disc.dat', title='MM507 070 Stud Disc A (printed)', stl='070-stud-disc.stl',
              label='스터드 원판 A(핀 구멍 10개)', icon='lego/print-070-stud-disc.svg', make=lambda: mesh_of(N.A_solid())),
    'C': dict(dat='mm507-070-rim-wheel.dat', title='MM507 070 Rim and Tappet Wheel C (printed)', stl='070-rim-wheel.stl',
              label='테·탭핏 구동 바퀴 C', icon='lego/print-070-rim-wheel.svg', make=lambda: mesh_of(N.C_solid())),
}


def _z(key, z01, x):
    return L.along(key, (x, 0, sum(z01) / 2), '+z')


STEPS = [
    dict(text='9칸 빔(검정)을 바닥에 눕혀요. 빔 구멍은 왼쪽부터 1~9번이에요. 1번 구멍에 3칸 축(노랑), 9번 구멍에 6칸 축(빨강)을 위에서 꽂아 '
              '아래 끝이 빔 밑면과 맞게 해요. 두 축 사이는 64 mm(8칸)예요.',
         add=[L.beam('beam9', (BX[0], 0, N.BEAM_T / 2), (BX[-1], 0, N.BEAM_T / 2), hole='z'),
              L.span('axle3', (0, 0, N.Z_AXLE['A'][0]), (0, 0, N.Z_AXLE['A'][1])),
              L.span('axle6', (D, 0, N.Z_AXLE['C'][0]), (D, 0, N.Z_AXLE['C'][1]))]),
    dict(text='1번 축에 스터드 원판 A 를 끼워 빔 위에 얹고, 축 위 끝에 부시(연회색)를 끼워요.',
         add=[printed('A'), _z('bush', N.Z_BUSH_A, 0)]),
    dict(text='A 의 핀 구멍 10개에 핀(검정)을 위에서 하나씩 끝까지 눌러 꽂아요(밑으로 나오지 않게). 이 핀들이 스터드예요.',
         add=[L.along('pin', (x, y, sum(N.Z_PIN) / 2), '+z') for x, y in N.stud_xy()]),
    dict(text='9번 축에 구동 바퀴 C 를 테가 아래(A 쪽)를 보게 끼워요. 테의 틈이 A 반대쪽(오른쪽)을 볼 때, 스터드 하나가 테 안에 들어가고 '
              '양옆 둘이 테 바깥면에 닿게 A 를 돌려 맞춰요.',
         add=[printed('C')]),
    dict(text='9번 축에 12이 기어(검정)를 끼워 손잡이로 쓰고, 맨 위에 부시(연회색)를 끼워요. 위에서 볼 때 반시계로 돌리면 '
              '틈이 A 쪽으로 올 때 탭핏이 안의 스터드를 밀어 내보내고 A 가 한 칸(36°) 돌아요.',
         add=[_z('gear12', N.Z_G12, D), _z('bush', N.Z_BUSH_C, D)]),
]

AFTER = [N.GUIDE['steps'][-1]]
