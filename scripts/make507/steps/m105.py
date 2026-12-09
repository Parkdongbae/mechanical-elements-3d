# -*- coding: utf-8 -*-
"""105 나사 찍기 프레스 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n105.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤, z 위, 틀 아랫면 z 0 = 탁자, 찍는 순간 자세).

설계(n105): 눕힌 5×7 틀 왼변·오른변 3번(위아래로 뚫린 구멍)에 8칸 축 기둥 둘. 기둥에 모루(5칸 빔) → 램(5칸 빔) → 부시 → 904 너트 귀 → 부시.
나사 = 두 기둥 가운데 (16, 16): 9칸 축에 904 나사 막대와 큰 바퀴(손바퀴), 축 끝은 램 3번 구멍."""
import ldraw as L
from ldraw import printed, mesh_of

import n105 as N

NO = 105
VIEW = dict(az=32, el=26)

F = N.FRAME
SX, SY = N.SCREW


def _ends(*zs):
    """세운 나사 막대·너트: 정한 높이 면의 테두리만 선으로(나사산 마루가 까맣게 보이지 않게)"""
    return lambda a, b: any(abs(a[2] - z) < 1e-3 and abs(b[2] - z) < 1e-3 for z in zs)


PRINTS = {
    'nut': dict(dat='mm507-105-nut-904.dat', title='MM507 904 Nut (printed, fixed)', stl='904-nut.stl',
                label='904 너트(공용)', icon='lego/print-904-nut.svg', make=lambda: mesh_of(N.nut_at(light=True)),
                edge=_ends(N.NUT_Z[0], N.NUT_Z[1])),
    'rod': dict(dat='mm507-105-screw-rod.dat', title='MM507 904 Screw Rod (printed)', stl='904-screw-rod.stl',
                label='904 나사 막대(공용)', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(N.rod_at(light=True)),
                edge=_ends(N.ROD_Z[0], N.ROD_Z[1])),
}


def _col(key, z0, z1):
    """두 기둥에 같은 부품(부시) 하나씩: 높이 z0~z1"""
    return [L.along(key, (x, y, (z0 + z1) / 2), '+z') for x, y in N.COLS]


STEPS = [
    dict(text='5×7 틀(검정)을 탁자에 눕혀요. 긴 변(왼변·오른변) 구멍은 앞쪽(아랫변 쪽)부터 1~7번이에요. '
              '8칸 축(검정) 두 개를 왼변 3번·오른변 3번 구멍(위아래로 뚫린 구멍)에 아래에서 끝까지 꽂아 세워요. 이것이 기둥이에요.',
         add=[L.frame(F)] + [L.span('axle8', (x, y, N.AX8_Z[0]), (x, y, N.AX8_Z[1])) for x, y in N.COLS]),
    dict(text='5칸 빔(자홍) 하나를 1번·5번 구멍으로 두 기둥에 꿰어 틀 위까지 내려요(모루). 찍을 재료(얇게 접은 종이 등)는 모루 위 가운데 양옆에 놓아요.',
         add=[L.beam('beam5', (0, 16, sum(N.ANVIL_Z) / 2), (32, 16, sum(N.ANVIL_Z) / 2), hole='z')]),
    dict(text='다른 5칸 빔(자홍)도 1번·5번 구멍으로 기둥에 꿰어 재료 위에 얹어요(램). 램은 기둥을 따라 위아래로만 움직여요.',
         add=[L.beam('beam5', (0, 16, sum(N.RAM_Z) / 2), (32, 16, sum(N.RAM_Z) / 2), hole='z')]),
    dict(text='두 기둥에 부시(연회색)를 하나씩 끼워 높이 40~48 mm(틀 아랫면에서)에 둬요.',
         add=_col('bush', *N.NUT_BUSH_LO)),
    dict(text='공용 904 너트의 두 귀 구멍을 기둥에 꿰어 부시 위에 얹고, 다시 부시(연회색)를 하나씩 눌러 끼워 너트를 위아래에서 잡아요.',
         add=[printed('nut')] + _col('bush', *N.NUT_BUSH_HI)),
    dict(text='공용 904 나사 막대를 위에서 너트에 돌려 넣어 아랫면이 램에 닿게 해요.',
         add=[printed('rod')]),
    dict(text='9칸 축(연회색)을 위에서 나사 막대의 십자 구멍에 꽂아 내려 램 3번 구멍(가운데)에 끝을 꿰어요.',
         add=[L.span('axle9', (SX, SY, N.AX9_Z[1]), (SX, SY, N.AX9_Z[0]))]),
    dict(text='축 위 끝에 큰 바퀴(손바퀴)를 끼워 나사 막대 위에 얹어요. 손바퀴를 위에서 볼 때 시계 방향으로 돌리면 나사가 너트 속을 돌며 한 바퀴에 4 mm 내려가 램이 재료를 찍어요.',
         add=[L.along('wheel_big', (SX, SY, sum(N.WHEEL_Z) / 2), '+z')]),
]

AFTER = ['손바퀴를 한 바퀴 돌릴 때 손이 움직인 거리(약 276 mm)와 램이 내려간 거리(4 mm)를 비교해 봐요. 찍은 뒤 손을 놓아도 나사가 저절로 올라가지 않아요. '
         '다시 올릴 때는 손바퀴를 거꾸로 돌리고 램을 손으로 들어 올려요.']
