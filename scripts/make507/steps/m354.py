# -*- coding: utf-8 -*-
"""354 끝없는 홈 십자머리 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n354.py 를 그대로 읽어 쓴다(세상 좌표 x 오른쪽, y 뒤, z 위 — n354 의 FRAME·Z0·disc_at·head_at3).

설계(n354): 눕힌 7×11 틀(긴 변이 좌우) 윗변 4·8번 옆 구멍(앞뒤로 뚫림)에 핀으로 7칸 빔 다리 둘을 세우고, 다리 맨 위 구멍에 9칸 빔 3·7번을 핀으로.
9칸 빔 5번 = 원판 축(3칸 축, 뒤에 12이 기어 손잡이), 1·9번 = 안내 축(4칸 축). 그림은 원판 45°(오르는 중)."""
import ldraw as L
from ldraw import printed, mesh_of

import n354 as N

NO = 354
VIEW = dict(az=32, el=22)
F = N.FRAME
Z0 = N.Z0
DEG = 45.0

PRINTS = {
    'disc': dict(dat='mm507-354-crank-disc.dat', title='MM507 354 Crank Disc (printed)', stl='354-crank-disc.stl',
                 label='크랭크 원판', icon='lego/print-354-crank-disc.svg', make=lambda: mesh_of(N.disc_at(DEG))),
    'head': dict(dat='mm507-354-endless-groove-crosshead.dat', title='MM507 354 Endless Groove Crosshead (printed)',
                 stl='354-endless-groove-crosshead.stl', label='끝없는 홈 십자머리', icon='lego/print-354-endless-groove-crosshead.svg',
                 make=lambda: mesh_of(N.head_at3(DEG))),
}

GX = N.GX

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 좌우로 가게 탁자에 눕혀요. 긴 변 구멍은 왼쪽부터 1~11번이고, 짝수 번은 앞뒤로 뚫린 옆 구멍이에요.',
         add=[L.frame(F)]),
    dict(text='뒤 긴 변(윗변) 4번·8번 옆 구멍에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 하고, 7칸 빔(하늘색) 두 개를 세워 맨 아래 구멍을 끼워 다리로 써요.',
         add=[L.pin_at(F, '윗변', n, '+y') for n in N.LEG_N] +
             [L.beam('beam7', (x, 12, -N.FT / 2), (x, 12, Z0), hole='y') for x in N.LEG_X]),
    dict(text='두 다리 맨 위 구멍에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 하고, 9칸 빔(검정)을 가로로 대어 3번·7번 구멍(왼쪽부터 센 번호)을 끼워요.',
         add=[L.along('pin', (x, N.FT, Z0), '+y') for x in N.LEG_X] + [L.beam('beam9', (-GX, 4, Z0), (GX, 4, Z0), hole='y')]),
    dict(text='3칸 축(노랑)에 12이 기어(검정, 손잡이)를 끼우고, 뒤에서 9칸 빔 5번 구멍에 꽂아 앞으로 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle3', (0, N.AX3_Y[0], Z0), (0, N.AX3_Y[1], Z0)), L.along('gear12', (0, 1.5 * N.FT, Z0), '+y')],
         view=dict(az=212, el=22)),
    dict(text='앞으로 나온 3칸 축에 크랭크 원판을 끼워 빔에 붙이고, 원판의 둥근 구멍에 핀(검정)을 꽂아 반이 앞으로 나오게 해요. 축 끝이 원판 앞면과 맞아요.',
         add=[printed('disc'), L.along('pin', N.crank_pin_c(DEG), '+y')]),
    dict(text='4칸 축(검정) 두 개를 9칸 빔 1번·9번 구멍에 뒤에서 꽂고, 앞으로 나온 축에 부시(연회색)를 하나씩 끼워요.',
         add=[L.span('axle4', (x, N.AX4_Y[0], Z0), (x, N.AX4_Y[1], Z0)) for x in (-GX, GX)] +
             [L.along('bush', (x, -N.FT / 2, Z0), '+y') for x in (-GX, GX)]),
    dict(text='십자머리를 홈이 뒤(원판 쪽)를 보게 들고, 양옆 긴 구멍을 두 안내 축에 끼우면서 원판의 핀을 홈에 넣어요. 안내 축 앞 끝을 반 부시(노랑)로 막아요. '
              '손잡이를 돌리면 핀이 끝없는 홈을 돌며 십자머리를 같은 빠르기로 오르내리게 해요.',
         add=[printed('head')] + [L.along('half_bush', (x, sum(N.HB_Y) / 2, Z0), '+y') for x in (-GX, GX)]),
]

AFTER = [N.GUIDE['steps'][-1]]
