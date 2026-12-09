# -*- coding: utf-8 -*-
"""215 멈추개 변형 2 (6홈 별 바퀴) — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n215.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤(앞 = −y), z 위, 구동 축 A = (0, ·, 0), 별 바퀴 축 B = (48, ·, 0)).

설계(n215): 7×11 틀을 긴 변이 아래로 가게 세우고 아랫변 2번·10번에 핀을 아래로 꽂아 7칸 빔 둘을 발로.
A = 윗변 3번(6칸 축: 뒤 부시 → 틀 → 구동 원판 → 부시 → 12이 기어), B = 윗변 9번(5칸 축: 뒤 부시 → 틀 → 띄움 부시 → 별 바퀴 → 부시).
그림은 쉬는 자리(핀이 별 바퀴 반대쪽, 오목 옆면이 잠금 원판을 봄)."""
import ldraw as L
from ldraw import printed, mesh_of

import n215 as N

NO = 215
VIEW = dict(az=28, el=22)
BACK = dict(az=205, el=22)

F = N.FRAME
D = N.D
PX, PZ = N.pin_xy()


def m(a):
    return sum(a) / 2


def _edge(a, b):
    return abs(a[1] - b[1]) < 1e-3


PRINTS = {
    'driver': dict(dat='mm507-215-driver.dat', title='MM507 215 Driver Disc with Locking Disc (printed)', stl='215-driver.stl',
                   label='구동 원판(잠금 원판 붙음)', icon='lego/print-215-driver.svg', make=lambda: mesh_of(N.driver_at()), edge=_edge),
    'star': dict(dat='mm507-215-star-wheel.dat', title='MM507 215 Six-Slot Star Wheel (printed)', stl='215-star-wheel.stl',
                 label='6홈 별 바퀴', icon='lego/print-215-star-wheel.svg', make=lambda: mesh_of(N.star3d()), edge=_edge),
}

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=4.0) for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 다섯째 구멍을 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='6칸 축(빨강)에 부시(연회색)를 끼우고, 뒤에서 윗변 3번 구멍(구동 축 A)에 꽂아 앞으로 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (0, m(N.Y_BB), 0), '+y'), L.span('axle6', (0, N.AX_A[1], 0), (0, N.AX_A[0], 0))], view=BACK),
    dict(text='핀(검정)을 구동 원판의 둥근 구멍에 넓은 원판 쪽에서 꽂아 반이 잠금 원판 쪽으로 나오게 하고, 넓은 원판이 틀 쪽을 보게 A 축에 끼워요.',
         add=[printed('driver'), L.span('pin', (PX, N.PIN_Y[1], PZ), (PX, N.PIN_Y[1] - 16.0, PZ))]),
    dict(text='A 축 앞에 부시(연회색) → 12이 기어(검정, 손잡이) 차례로 끼워요.',
         add=[L.along('bush', (0, m(N.Y_A_BUSH), 0), '+y'), L.along('gear12', (0, m(N.Y_GEAR), 0), '+y')]),
    dict(text='5칸 축(연회색)에 부시(연회색)를 끼우고, 뒤에서 윗변 9번 구멍(별 바퀴 축 B)에 꽂아 앞으로 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (D, m(N.Y_BB), 0), '+y'), L.span('axle5', (D, N.AX_B[1], 0), (D, N.AX_B[0], 0))], view=BACK),
    dict(text='B 축 앞에 부시(연회색, 사이 띄움) → 6홈 별 바퀴 → 부시 차례로 끼워요. 별 바퀴의 오목한 옆면이 잠금 원판에 맞게 돌려 끼워요. '
              '손잡이를 돌리면 한 바퀴마다 핀이 홈 하나를 밀어 별 바퀴가 60° 돌고, 볼록한 옆면이 오면 더 못 돌아요.',
         add=[L.along('bush', (D, m(N.Y_B_SP), 0), '+y'), printed('star'), L.along('bush', (D, m(N.Y_B_BUSH), 0), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
