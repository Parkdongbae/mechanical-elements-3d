# -*- coding: utf-8 -*-
"""033 타원 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n033.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽(빔 길이), y 뒤, z 위. 15칸 빔을 책상에 눕힘(밑면 z 0). 3번 구멍 = x 0(왼쪽 축), 8번 = x 40(오른쪽 축).
두 타원 기어는 같은 방향(뾰족한 쪽이 오른쪽)으로 초점(십자 구멍)에 끼운다."""
import ldraw as L
from ldraw import printed, mesh_of

import n033 as N

NO = 33
VIEW = dict(az=25, el=40)
BX = N.BEAM_X
AX = N.AX_X
MESH = [('gear_l', 'gear_r')]

PRINTS = {
    'gear_l': dict(dat='mm507-033-ellipse-gear.dat', title='MM507 033 Ellipse Gear (printed)', stl='033-ellipse-gear.stl',
                   label='타원 기어', icon='lego/print-033-ellipse-gear.svg', make=lambda: mesh_of(N.gear_at(0))),
}


def _z(key, z01, x):
    return L.along(key, (x, 0, sum(z01) / 2), '+z')


STEPS = [
    dict(text='15칸 빔(검정)을 바닥에 눕혀요. 빔 구멍은 왼쪽부터 1~15번이에요. 3번 구멍과 8번 구멍에 3칸 축(노랑)을 위에서 꽂아 아래 끝이 빔 밑면과 맞게 해요. '
              '두 축 사이가 40 mm(5칸)예요.',
         add=[L.beam('beam15', (BX[0], 0, N.BEAM_T / 2), (BX[-1], 0, N.BEAM_T / 2), hole='z')] +
             [L.span('axle3', (x, 0, N.Z_AXLE[0]), (x, 0, N.Z_AXLE[1])) for x in AX]),
    dict(text='타원 기어의 십자 구멍은 한쪽으로 치우쳐 있어요(초점). 구멍에 가까운 끝이 뾰족한 쪽, 먼 끝이 넓은 쪽이에요. '
              '두 기어를 같은 방향으로(뾰족한 쪽이 오른쪽) 축에 끼워 빔 위에 얹으면, 왼쪽의 뾰족한 쪽과 오른쪽의 넓은 쪽이 맞물려요.',
         add=[printed('gear_l'), L.tag(printed('gear_l', shift=(AX[1], 0, 0)), 'gear_r')]),
    dict(text='두 축 위 끝에 부시(연회색)를 끼워 기어가 빠지지 않게 해요. 왼쪽 부시를 손가락으로 고르게 돌리면 오른쪽 기어가 한 바퀴에 한 번 빨라졌다 느려져요.',
         add=[_z('bush', N.Z_BUSH, x) for x in AX]),
]

AFTER = [N.GUIDE['steps'][-1]]
