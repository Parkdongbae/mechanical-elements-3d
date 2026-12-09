# -*- coding: utf-8 -*-
"""249 관용 볼 앤드 소켓 이음 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n249.py 를 그대로 읽어 쓴다(n249.placed: 부품 좌표 → 틀 좌표 조립 자리).
좌표: 틀 좌표 mm (x 오른쪽, y 뒤, z 위, 눕힌 5×7 틀 윗면 z 0, 왼쪽 아래 구멍 (0,0)).

설계(n249): 이음 가운데 축 = 왼변 3번 (0, 16)(위아래로 뚫린 구멍 — 끈이 지나감). 받침판 핀 = 왼변 1·5번, 귀 핀 둘은 y −8·40 에서 위아래로.
그림은 위 관이 곧게 선 자세."""
import ldraw as L
from ldraw import printed, mesh_of

import n249 as N

NO = 249
VIEW = dict(az=35, el=24)
F = N.FRAME
CX, CY = N.CEN
BZ = N.BALL_Z

PRINTS = {
    'lower': dict(dat='mm507-249-socket-bottom.dat', title='MM507 249 Socket Bottom + Lower Pipe (printed)', stl='249-socket-bottom.stl',
                  label='소켓 아래쪽 + 아래 관 + 받침판', icon='lego/print-249-socket-bottom.svg', make=lambda: mesh_of(N.placed(N.lower()))),
    'ball': dict(dat='mm507-249-ball-pipe.dat', title='MM507 249 Hollow Ball + Upper Pipe (printed)', stl='249-ball-pipe.stl',
                 label='속 빈 공 + 위 관', icon='lego/print-249-ball-pipe.svg', make=lambda: mesh_of(N.placed(N.ball_at(0.0)))),
    'upper': dict(dat='mm507-249-socket-top.dat', title='MM507 249 Socket Top (printed)', stl='249-socket-top.stl',
                  label='소켓 위쪽(귀 2개)', icon='lego/print-249-socket-top.svg', make=lambda: mesh_of(N.placed(N.upper()))),
}


def _ear_pins():
    out = []
    for x in (-N.EAR_X, N.EAR_X):
        px, py = N.world_xy(x)
        out.append(L.along('pin', (px, py, BZ), '+z'))
    return out


STEPS = [
    dict(text='5×7 틀(검정)을 탁자에 눕혀요. 긴 변(왼변) 구멍은 앞쪽부터 1~7번이에요. 왼변 1번과 5번(위아래로 뚫린 구멍)에 핀(검정)을 아래에서 꽂아 반이 위로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '왼변', n, '+z') for n in (1, 5)]),
    dict(text='소켓 아래쪽(아래 관과 받침판이 붙은 것)의 받침판 구멍 두 개를 그 핀에 끼워 눌러요. 아래 관 구멍이 왼변 3번 구멍 바로 위에 와요.',
         add=[printed('lower')]),
    dict(text='공 + 위 관을 소켓 아래쪽 그릇에 얹어요. 공 아래의 넓은 구멍이 아래 관 구멍 위에 와요.',
         add=[printed('ball')]),
    dict(text='소켓 위쪽을 위 관에 꿰어 내려 공을 덮고, 위·아래 귀 구멍을 맞춰요.',
         add=[printed('upper')]),
    dict(text='핀(검정) 두 개를 위에서 귀 구멍에 끝까지 꽂아 두 쪽을 죄어요(책의 볼트 노릇). 끈을 위 관 끝에서 넣어 틀 아래 왼변 3번 구멍으로 빼 봐요.',
         add=_ear_pins() + [L.string([(CX, CY, BZ + N.Y_TOP + 10), (CX, CY, -18)], color='갈색')]),
]

AFTER = [N.GUIDE['steps'][-1]]
