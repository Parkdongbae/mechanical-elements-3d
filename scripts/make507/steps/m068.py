# -*- coding: utf-8 -*-
"""068 한 톱니 간헐 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n068.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽(빔 길이), y 뒤, z 위. 9칸 빔을 책상에 눕힘(밑면 z 0). 3번 구멍 = x 0(구동 바퀴), 7번 = x 32(홈 바퀴).
그림 자세는 잠긴 자세(핀이 홈 바퀴 반대쪽, 잠금 원판이 홈 바퀴의 오목한 곳에 들어감)."""
import ldraw as L
from ldraw import printed, mesh_of

import n068 as N

NO = 68
VIEW = dict(az=25, el=42)
BX = N.BEAM_X
AX = N.AX_X

PRINTS = {
    'driver': dict(dat='mm507-068-driver.dat', title='MM507 068 One-Tooth Driver (printed)', stl='068-driver.stl',
                   label='한 톱니 구동 바퀴', icon='lego/print-068-driver.svg', make=lambda: mesh_of(N.driver_at())),
    'wheel': dict(dat='mm507-068-wheel.dat', title='MM507 068 Ten-Slot Wheel (printed)', stl='068-wheel.stl',
                  label='10홈 바퀴', icon='lego/print-068-wheel.svg', make=lambda: mesh_of(N.wheel_at())),
}


def _z(key, z01, x):
    return L.along(key, (x, 0, sum(z01) / 2), '+z')


STEPS = [
    dict(text='9칸 빔(검정)을 바닥에 눕혀요. 빔 구멍은 왼쪽부터 1~9번이에요. 3번 구멍과 7번 구멍에 3칸 축(노랑)을 위에서 꽂아 아래 끝이 빔 밑면과 맞게 해요. '
              '두 축 사이가 32 mm(4칸)예요.',
         add=[L.beam('beam9', (BX[0], 0, N.BEAM_T / 2), (BX[-1], 0, N.BEAM_T / 2), hole='z')] +
             [L.span('axle3', (x, 0, N.Z_AXLE[0]), (x, 0, N.Z_AXLE[1])) for x in AX]),
    dict(text='3번 축에 한 톱니 구동 바퀴를 넓고 얇은 바닥판이 아래(빔 쪽)로 가게 끼워요. 핀이 홈 바퀴 자리 반대쪽(왼쪽)을 보게 돌려 둬요.',
         add=[printed('driver')]),
    dict(text='7번 축에 10홈 바퀴를 볼록한 가운데가 아래(빔 쪽)로 가게 끼워요. 잠금 원판이 홈 바퀴의 오목한 곳에 들어가게 맞춰요.',
         add=[printed('wheel')]),
    dict(text='두 축 위 끝에 부시(연회색)를 끼워 바퀴가 빠지지 않게 해요. 구동 바퀴를 천천히 돌리면 핀이 홈에 들어가 홈 바퀴를 한 칸 밀고 나와요.',
         add=[_z('bush', N.Z_BUSH, x) for x in AX]),
]

AFTER = [N.GUIDE['steps'][-1]]
