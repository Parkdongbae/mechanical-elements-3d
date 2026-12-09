# -*- coding: utf-8 -*-
"""191 소용돌이 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n191.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽(빔 길이), y 뒤, z 위. 15칸 빔을 책상에 눕힘(밑면 z 0). 3번 구멍 = x 0(왼쪽 축), 9번 = x 48(오른쪽 축).
그림 자세는 처음 자세(계단 벽이 맞닿기 직전, 왼쪽은 작은 쪽·오른쪽은 큰 쪽이 가운데)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n191 as N

NO = 191
VIEW = dict(az=25, el=42)
BX = N.BEAM_X
AX = N.AX_X
MESH = [('gear_l', 'gear_r')]

PRINTS = {
    'gear_l': dict(dat='mm507-191-scroll-gear.dat', title='MM507 191 Scroll Gear (printed)', stl='191-scroll-gear.stl',
                   label='소용돌이 기어', icon='lego/print-191-scroll-gear.svg', make=lambda: mesh_of(N.gear_at(0))),
}


def _gear_r():
    """같은 기어 둘째: 왼쪽 자리(각 θ1)에서 θ2 − θ1 만큼 돌려 오른쪽 축으로"""
    th1, th2, _ = N.pose(N.T_SHOW)
    return L.tag(printed('gear_l', shift=(AX[1], 0, 0), turn_to=('z', math.degrees(th2 - th1)), about=(AX[0], 0, 0)), 'gear_r')


def _z(key, z01, x):
    return L.along(key, (x, 0, sum(z01) / 2), '+z')


STEPS = [
    dict(text='15칸 빔(검정)을 바닥에 눕혀요. 빔 구멍은 왼쪽부터 1~15번이에요. 3번 구멍과 9번 구멍에 3칸 축(노랑)을 위에서 꽂아 아래 끝이 빔 밑면과 맞게 해요. '
              '두 축 사이가 48 mm(6칸)예요.',
         add=[L.beam('beam15', (BX[0], 0, N.BEAM_T / 2), (BX[-1], 0, N.BEAM_T / 2), hole='z')] +
             [L.span('axle3', (x, 0, N.Z_AXLE[0]), (x, 0, N.Z_AXLE[1])) for x in AX]),
    dict(text='소용돌이 기어 두 개를 뽑을 때의 윗면이 위를 보게 축에 끼워 빔 위에 얹어요. 왼쪽 기어는 가장 작은 쪽(계단 벽 바로 뒤)이, '
              '오른쪽 기어는 가장 큰 쪽(계단 벽 바로 앞)이 가운데에서 맞물리게 해요. 두 계단 벽이 가운데에서 거의 맞닿은 자세예요.',
         add=[printed('gear_l'), _gear_r()]),
    dict(text='두 축 위 끝에 부시(연회색)를 끼워 기어가 빠지지 않게 해요.',
         add=[_z('bush', N.Z_BUSH, x) for x in AX]),
    dict(text='표시 구멍에 마찰 없는 핀(연회색)을 위로 반 나오게 꽂아요(아래로 나오면 빔에 걸려요). '
              '위에서 볼 때 왼쪽 기어를 시계 방향으로 고르게 돌리면 오른쪽 기어가 처음엔 느리다가 점점 빨라지고, 반대쪽 끝에서 계단 벽이 맞닿으면 멈춰요.',
         add=[L.along('pin_free', (*N.mark_xy(k), N.Z_PIN), '+z') for k in (0, 1)]),
]

AFTER = [N.GUIDE['steps'][-1]]
