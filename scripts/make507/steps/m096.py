# -*- coding: utf-8 -*-
"""096 하트 캠 — 그림으로 보는 조립 단계. 치수·자리는 items/n096.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 7×11 틀 [y 0, 8], 윗변 1번 = 지레 받침 (0, ·, 0), 윗변 7번 = 캠 축 (48, ·, 0).
그림 자세: 지레가 가장 낮을 때와 높을 때의 가운데 캠 각."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n096 as N

NO = 96
VIEW = dict(az=28, el=22)
F = N.FRAME
D_SHOW = N.angle_range()[2]
A_SHOW = N.lever_angle(D_SHOW)
END = N.lever_end(A_SHOW)

PRINTS = {
    'cam': dict(dat='mm507-096-heart-cam.dat', title='MM507 096 Heart Cam (printed)', stl='096-heart-cam.stl',
                label='하트 캠', icon='lego/print-096-heart-cam.svg', make=lambda: mesh_of(N.cam_at(D_SHOW))),
}


def _y(a, b):
    return (a + b) / 2


STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 윗변 7번 구멍(앞뒤로 뚫린 구멍)에 3칸 축(노랑)을 뒤에서 꽂아 앞으로 두 칸 나오게 해요.',
         add=[L.span('axle3', (N.CX, N.AX3_Y[1], N.CZ), (N.CX, N.AX3_Y[0], N.CZ))]),
    dict(text='하트 캠의 십자 구멍을 축에 끼워 틀 앞면까지 밀고, 앞에 부시(연회색)를 끼워 막아요. 캠은 틀 윗변 위로 솟아 돌아요.',
         add=[printed('cam'), L.along('bush', (N.CX, _y(*N.Y_BUSH), N.CZ), '+y')]),
    dict(text='윗변 1번 구멍(왼쪽 모서리, 앞뒤로 뚫린 구멍)에 마찰 없는 핀(연회색)을 뒤에서 꽂아 반이 앞으로 나오게 하고, '
              '9칸 빔(검정)의 1번 구멍을 그 핀에 달아 빔이 캠 위에 얹히게 해요. 캠을 고르게 돌리면 빔 끝이 오르내려요.',
         add=[L.span('pin_free', (0, N.PIN_Y[1], 0), (0, N.PIN_Y[0], 0)),
              L.beam('beam9', (0, _y(*N.Y_LEV), 0), (END[0], _y(*N.Y_LEV), END[1]), hole='y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
