# -*- coding: utf-8 -*-
"""029 원판 나선 기어 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n029.py 를 그대로 읽어 쓴다(눕힌 7×11 틀, 긴 변이 x 0~80, 틀 밑면 z 0, 왼쪽 앞 구멍 (0,0), y 뒤).

설계(n029): 틀 짝수 번은 옆 구멍이라, 왼변 위에 7칸 빔(왼변 1·3·5·7번 핀), 아랫변·윗변 위에 3칸 빔(3번 핀)을 눕혀 단다.
원판 축 = 7칸 빔 4번 구멍(0, 24). 받침 기둥 바닥 판은 3칸 빔 위: 5번 쪽은 3칸 핀이 틀까지, 4번 쪽은 핀이 빔까지.
그림의 원판·평기어는 n029.simulate() 의 처음 자세(능선이 평기어 맨 아래 이 사이에 들어간 자리)."""
import ldraw as L
from ldraw import printed, mesh_of

import n029 as N

NO = 29
VIEW = dict(az=35, el=34)

F = N.FRAME
OX, OY = N.O
GX, GY, ZG = N.GX, N.GY, N.ZG_C
TH0, AL0 = N.simulate()[0][0]          # 처음 자세(원판 0°, 평기어 각)


def _disc_edge(a, b):
    """원판은 판 아래·위 면, 가운데 고리 윗면, 능선 윗면의 테두리만 선으로(능선 층 계단마다 선이 생기지 않게)"""
    zs = (N.Z_FACE - N.T_DISC, N.Z_FACE, N.Z_FACE + N.HUB_H, N.Z_FACE + N.H_R)
    return any(abs(a[2] - z) < 1e-3 and abs(b[2] - z) < 1e-3 for z in zs)


PRINTS = {
    'disc': dict(dat='mm507-029-scroll-disc.dat', title='MM507 029 Scroll Disc (printed)', stl='029-scroll-disc.stl',
                 label='나선 능선 원판(한 바퀴 + 30°)', icon='lego/print-029-scroll-disc.svg', make=lambda: mesh_of(N.disc_world(TH0)),
                 edge=_disc_edge),
    'gear': dict(dat='mm507-029-spur-16.dat', title='MM507 029 Spur Gear 16T m2 (printed)', stl='029-spur-16.stl',
                 label='평기어 16이(모듈 2)', icon='lego/print-029-spur-16.svg', make=lambda: mesh_of(N.gear_at(AL0))),
    'stand': dict(dat='mm507-029-stand.dat', title='MM507 029 Gear Stand (printed)', stl='029-stand.stl',
                  label='평기어 받침 기둥(같은 것 2개)', icon='lego/print-029-stand.svg', make=lambda: mesh_of(N.stand_solid(True))),
}
MESH = [('disc', 'gear')]


def _pin(key, x, y, z0, z1):
    return L.span(key, (x, y, z0), (x, y, z1))


LT = N.LT
STEPS = [
    dict(text='7×11 틀(자홍)을 탁자에 눕혀요. 짧은 변이 왼쪽이에요. 긴 변(아랫변·윗변) 구멍은 왼쪽부터 1~11번, 짧은 변(왼변·오른변) 구멍은 앞쪽부터 1~7번이에요. '
              '네 변 모두 홀수 번만 위아래로 뚫린 구멍이고, 짝수 번은 옆으로 뚫린 구멍이에요.',
         add=[L.frame(F)]),
    dict(text='7칸 빔(하늘색)을 왼변 위에 앞뒤로 눕히고, 핀(검정) 4개를 빔 1·3·5·7번 구멍으로 꽂아 왼변 1·3·5·7번(위아래로 뚫린 구멍)까지 눌러요. '
              '빔 가운데(4번) 구멍이 원판 축 자리예요.',
         add=[L.beam('beam7', (0, 0, LT * 1.5), (0, 48, LT * 1.5), hole='z')] + [_pin('pin', x, y, 0, 2 * LT) for x, y in N.BEAM7_PINS]),
    dict(text='3칸 빔(노랑)을 아랫변 3번~5번 위에 눕히고, 왼쪽 끝 구멍에 핀(검정)을 꽂아 아랫변 3번까지 눌러요. 윗변 3번~5번 위에도 똑같이 달아요.',
         add=[L.beam('beam3_yellow', (16, y, LT * 1.5), (32, y, LT * 1.5), hole='z') for y in N.BEAM3_Y] +
             [_pin('pin', N.B3_PIN_X, y, 0, 2 * LT) for y in N.BEAM3_Y]),
    dict(text='받침 기둥 두 개의 바닥 판을 3칸 빔 위에 얹어요. 바닥 판 두 구멍이 빔의 가운데·오른쪽 구멍에 맞고, 기둥은 틀 바깥쪽(앞·뒤)에 서요.',
         add=[printed('stand'), printed('stand', turn_to=('z', 180), about=(GX, GY, 0.0))]),
    dict(text='바닥 판 오른쪽 구멍(5번 위)에 3칸 핀(파랑)을 꽂아 빔을 지나 틀까지 눌러요. 왼쪽 구멍에는 핀(검정)을 꽂아 빔까지 눌러요. 앞뒤 모두 해요.',
         add=[_pin('pin3', N.ST_PIN3_X, y, 0, 3 * LT) for y in N.BEAM3_Y] + [_pin('pin', N.ST_PIN_X, y, LT, 3 * LT) for y in N.BEAM3_Y]),
    dict(text='5칸 축(연회색)을 위에서 7칸 빔 4번 구멍에 꽂아 틀에 닿게 하고, 부시(연회색) → 반 부시(노랑) 차례로 끼워요.',
         add=[_pin('axle5', OX, OY, *N.AX5_Z), L.along('bush', (OX, OY, sum(N.D_BUSH) / 2), '+z'),
              L.along('half_bush', (OX, OY, sum(N.D_HB) / 2), '+z')],
         view=dict(az=10, el=34)),
    dict(text='원판을 능선이 위로 오게 5칸 축에 끼우고, 위에 12이 기어(검정)를 끼워 손잡이로 써요.',
         add=[printed('disc'), L.along('gear12', (OX, OY, sum(N.D_G12) / 2), '+z')]),
    dict(text='9칸 축(연회색)을 앞 기둥 구멍 → 부시 → 평기어 → 부시 → 뒤 기둥 구멍 순으로 꿰어요. 평기어가 원판 중심을 지나는 줄 위에 와서 맨 아래 이 사이에 능선이 들어가요. '
              '손잡이를 돌리면 능선이 평기어 이를 하나씩 밀어 평기어가 천천히 돌아요.',
         add=[L.span('axle9', (GX, N.AX9_Y[0], ZG), (GX, N.AX9_Y[1], ZG))] +
             [L.along('bush', (GX, (y0 + y1) / 2, ZG), '+y') for y0, y1 in N.COL_BUSH] + [printed('gear')]),
]

AFTER = [N.GUIDE['steps'][-1]]
