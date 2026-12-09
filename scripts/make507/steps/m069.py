# -*- coding: utf-8 -*-
"""069 한 톱니 정지 바퀴 — 그림으로 보는 조립 단계. 치수·자리는 items/n069.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽(빔 길이), y 뒤, z 위. 9칸 빔을 책상에 눕힘(밑면 z 0). 2번 구멍 = x 0(A 축), 8번 = x 48(B 축).
위에서 본 모습 = n069 의 2D 그림. 그림 자세는 잠긴 자세(손가락이 A 반대쪽, B 둘레가 A 의 두 이 사이)."""
import ldraw as L
from ldraw import printed, mesh_of

import n069 as N

NO = 69
VIEW = dict(az=25, el=42)
BX = N.BEAM_X
AX = N.AX_X

PRINTS = {
    'A': dict(dat='mm507-069-wheel.dat', title='MM507 069 Star Wheel A 16T (printed)', stl='069-wheel.stl',
              label='큰 톱니바퀴 A(이 16개)', icon='lego/print-069-wheel.svg', make=lambda: mesh_of(N.A_solid())),
    'B': dict(dat='mm507-069-finger.dat', title='MM507 069 One-Tooth Wheel B (printed)', stl='069-finger.stl',
              label='한 톱니 바퀴 B', icon='lego/print-069-finger.svg', make=lambda: mesh_of(N.B_solid())),
}


def _z(key, z01, x):
    return L.along(key, (x, 0, sum(z01) / 2), '+z')


STEPS = [
    dict(text='9칸 빔(검정)을 바닥에 눕혀요. 빔 구멍은 왼쪽부터 1~9번이에요. 2번 구멍에 3칸 축(노랑), 8번 구멍에 4칸 축(검정)을 위에서 꽂아 '
              '아래 끝이 빔 밑면과 맞게 해요. 두 축 사이는 48 mm(6칸)예요.',
         add=[L.beam('beam9', (BX[0], 0, N.BEAM_T / 2), (BX[-1], 0, N.BEAM_T / 2), hole='z'),
              L.span('axle3', (AX[0], 0, N.Z_AXLE['A'][0]), (AX[0], 0, N.Z_AXLE['A'][1])),
              L.span('axle4', (AX[1], 0, N.Z_AXLE['B'][0]), (AX[1], 0, N.Z_AXLE['B'][1]))]),
    dict(text='2번 축에 큰 톱니바퀴 A 를 끼워 빔 위에 얹고, 축 위 끝에 부시(연회색)를 끼워요.',
         add=[printed('A'), _z('bush', N.Z_BUSH_A, AX[0])]),
    dict(text='8번 축에 한 톱니 바퀴 B 를 뽑을 때 바닥에 닿았던 면이 아래로 가게 끼워요. 손가락이 A 반대쪽(오른쪽)을 보게 하면 '
              'B 의 둥근 둘레가 A 의 두 이 사이에 들어가요(A 를 살짝 돌려 맞춰요).',
         add=[printed('B')], view=dict(zoom=1.3, dx=0.15)),
    dict(text='8번 축에 12이 기어(검정)를 끼워 손잡이로 쓰고, 맨 위에 부시(연회색)를 끼워요. 손잡이를 위에서 볼 때 반시계로 돌리면 '
              '손가락이 A 의 이를 한 칸 밀고 나간 뒤 다시 둥근 둘레가 A 를 잠가요.',
         add=[_z('gear12', N.Z_G12, AX[1]), _z('bush', N.Z_BUSH_B, AX[1])]),
]

AFTER = [N.GUIDE['steps'][-1]]
