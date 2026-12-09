# -*- coding: utf-8 -*-
"""098 불규칙 진동 운동(고리 홈 팔) — 그림으로 보는 조립 단계. 치수·자리는 items/n098.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 5×7 틀 [y 0, 8], 윗변 3번 = 원판 축 O (0, 4, 0), 윗변 7번 = 팔 받침 P (32, 4, 0).
그림 자세: 원판 각 90°(핀이 맨 위)."""
import ldraw as L
from ldraw import printed, mesh_of

import n098 as N

NO = 98
VIEW = dict(az=28, el=22)
F = N.FRAME
D = N.D
TH0 = 90.0
PX, PZ = N.pin_world(TH0)

PRINTS = {
    'disc': dict(dat='mm507-098-crank-disc.dat', title='MM507 098 Crank Disc (printed)', stl='098-crank-disc.stl',
                 label='크랭크 원판(핀 구멍 반지름 16)', icon='lego/print-098-crank-disc.svg', make=lambda: mesh_of(N.disc_at(TH0))),
    'arm': dict(dat='mm507-098-loop-groove-arm.dat', title='MM507 098 Loop Groove Arm (printed)', stl='098-loop-groove-arm.stl',
                label='고리 홈 팔', icon='lego/print-098-loop-groove-arm.svg', make=lambda: mesh_of(N.arm3d_at(N.arm_angle(TH0)))),
}


def _y(a, b):
    return (a + b) / 2


STEPS = [
    dict(text='5×7 틀(검정)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이에요. '
              '아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='3칸 축(노랑) 뒤 끝에 12이 기어(검정, 손잡이)를 끼우고, 틀 윗변 3번 구멍(앞뒤로 뚫린 구멍)에 뒤에서 꽂아 앞으로 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle3', (0, N.AX3_Y[1], 0), (0, N.AX3_Y[0], 0)), L.along('gear12', (0, _y(*N.Y_KNOB), 0), '+y')],
         view=dict(az=208, el=22)),
    dict(text='크랭크 원판의 둥근 구멍에 핀(검정)을 앞으로 나오게 꽂고, 원판 가운데 십자 구멍을 3칸 축 앞 끝에 끼워 틀 앞면까지 밀어요.',
         add=[printed('disc'), L.span('pin', (PX, N.PIN_Y[1], PZ), (PX, N.PIN_Y[0], PZ))]),
    dict(text='4칸 축(검정)을 틀 윗변 7번 구멍에 뒤에서 꽂고, 앞으로 나온 축에 부시(연회색)를 끼워 틀 앞면까지 밀어요.',
         add=[L.span('axle4', (D, N.AX4_Y[1], 0), (D, N.AX4_Y[0], 0)), L.along('bush', (D, _y(*N.Y_BUSH), 0), '+y')]),
    dict(text='고리 홈 팔을 홈이 뒤(원판 쪽)를 보게 들고, 받침 구멍을 4칸 축에 끼우면서 원판의 핀을 고리 홈에 넣어요. 앞에 반 부시(노랑)로 막아요. '
              '뒤의 손잡이를 고르게 돌리면 핀이 고리 홈을 한 바퀴 돌며 팔이 흔들려요. 내려갈 때와 올라올 때 빠르기가 달라요.',
         add=[printed('arm'), L.along('half_bush', (D, _y(*N.Y_HB), 0), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
