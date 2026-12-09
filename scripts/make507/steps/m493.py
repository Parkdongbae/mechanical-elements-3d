# -*- coding: utf-8 -*-
"""493 루이스(돌 들어 올리는 쐐기) — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n493.py 를 그대로 읽어 쓴다(N.plate_at·N.stone_solid·N.handle_parts).
좌표: x = 가로(구멍 가운데 0), y = 앞뒤(돌 앞면 0 → 뒷면 18.4), z = 높이(돌 밑면 0). 그림은 셋을 넣은 자리(당기기 전).
채움 조각 둘은 같은 출력 부품: 왼쪽 것은 오른쪽 것을 세로 축 둘레로 뒤집은(180° 돌린) 것 — 두께가 고른 판이라 뒤집으면 좌우가 바뀐다."""
from shapely import affinity

import ldraw as L
from ldraw import printed, mesh_of

import n493 as N

NO = 493
VIEW = dict(az=24, el=34)

_YC = N.BZ / 2                    # 구멍 두께 가운데(앞뒤)
PRINTS = {
    'stone': dict(dat='mm507-493-stone.dat', title='MM507 493 Stone Block (printed)', stl='493-stone.stl',
                  label='돌 덩이(곧은 구멍, 벽에 톱니)', icon='lego/print-493-stone.svg', make=lambda: mesh_of(N.stone_solid())),
    'pin': dict(dat='mm507-493-taper-pin.dat', title='MM507 493 Taper Pin (printed)', stl='493-taper-pin.stl',
                label='쐐기 핀(아래가 넓음, 위에 축 구멍)', icon='lego/print-493-taper-pin.svg', make=lambda: mesh_of(N.plate_at(N.pin_plan(0.0)))),
    'packing': dict(dat='mm507-493-packing.dat', title='MM507 493 Packing Piece (printed)', stl='493-packing.stl',
                    label='채움 조각(2개 — 하나는 뒤집어 왼쪽에)', icon='lego/print-493-packing.svg',
                    make=lambda: mesh_of(N.plate_at(N.packing_plan(0.0, 0.0)))),
}

_H = {n: (c, ln) for n, c, ln in N.handle_parts(0.0)}
_AX = _H['4칸 축'][0]

STEPS = [
    dict(text='돌 덩이를 구멍이 위로 오게 책상에 놓아요. 구멍은 앞뒤로 좁고(8.4 mm) 양옆 벽에 가로 톱니가 있어요.',
         add=[printed('stone')]),
    dict(text='쐐기 핀을 넓은 쪽이 아래로, 위 구멍이 앞뒤로 뚫리게 들고 구멍 한가운데에 바닥까지 넣어요. 위 구멍이 돌 위로 나와요.',
         add=[printed('pin')]),
    dict(text='채움 조각 둘을 두꺼운 쪽이 위로, 톱니가 벽 쪽으로 오게 핀 양옆에 넣어요. 왼쪽 것은 같은 조각을 뒤집은 것이에요. 세 조각이 모두 바닥에 닿아요. '
              '(그림은 위에서 구멍 속을 내려다본 모습)',
         add=[printed('packing'), printed('packing', turn_to=('z', 180), about=(0, _YC, 0))],
         view=dict(az=10, el=70, zoom=1.15)),
    dict(text='4칸 축(검정)을 핀 위 구멍에 앞에서 꿰고, 핀 앞뒤에 반 부시(노랑)를 하나씩 끼워 손잡이를 만들어요. '
              '손잡이를 천천히 위로 당기면 핀만 먼저 올라오며 조각을 벽 쪽으로 벌리고, 조각이 벽 톱니에 끼면 돌이 함께 들려요.',
         add=[L.span('axle4', (_AX[0], _AX[1] - 16, _AX[2]), (_AX[0], _AX[1] + 16, _AX[2])),
              L.along('half_bush', _H['반 부시 앞'][0], '+y'), L.along('half_bush', _H['반 부시 뒤'][0], '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
