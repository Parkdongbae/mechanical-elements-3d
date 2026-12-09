# -*- coding: utf-8 -*-
"""379 휴대용 클램프 드릴(맞은편 나사) — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n379.py 의 REAL(레고 실제 두께 8 로 다시 센 높이)을 그대로 읽어 쓴다.
좌표: n379 의 틀 좌표 mm (x 오른쪽, y 뒤, z 위, 틀 아랫면 z 0 · 윗면 z 8, 왼쪽 아래 구멍 (0,0)).
기둥(12칸 축) 둘 = 왼변·오른변 3번(위아래로 뚫린 구멍), 나사·드릴 = 그 가운데 (16, 16) 틀 빈칸 위. 그림은 처음 자리(나사를 돌리기 전)."""
import common as CM
import parts as P
import ldraw as L
from common import T
from ldraw import printed, mesh_of

import n379 as N

NO = 379
VIEW = dict(az=30, el=24)

F = N.FRAME
R = N.REAL
CX, CY = N.AXIS
TURN_ROD = 0.0


def _rod():
    """904 나사 막대(보기용으로 면 수를 줄임)"""
    r = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12) - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    return N.rod_at(rod=r)


def _nut():
    """904 너트(보기용) — 귀가 x 방향, 막대와 높이 차 8(= 2피치)이라 나사산이 맞음"""
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, T + 2 * CM.SC_P, n_sec=48, per_turn=12).translate((0, 0, -CM.SC_P))
    return (CM.prism(CM.nut_plan_outer(), 0, T) - void).translate((CX, CY, R['nut'][0]))


def _ends(z0, z1):
    return lambda a, b: any(abs(a[2] - z) < 1e-3 and abs(b[2] - z) < 1e-3 for z in (z0, z1))


PRINTS = {
    'nut': dict(dat='mm507-379-904-nut.dat', title='MM507 904 Nut (printed)', stl='904-nut.stl',
                label='904 너트', icon='lego/print-904-nut.svg', make=lambda: mesh_of(_nut()), edge=_ends(*R['nut'])),
    'rod': dict(dat='mm507-379-904-screw-rod.dat', title='MM507 904 Screw Rod (printed)', stl='904-screw-rod.stl',
                label='904 나사 막대', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(_rod()), edge=_ends(*R['rod'])),
}


def _mid(z):
    return (z[0] + z[1]) / 2


def _cols(key, z):
    return [L.along(key, (x, y, _mid(z)), '+z') for x, y in N.COLS]


def _beam5(z):
    return L.beam('beam5', (0, CY, _mid(z)), (32, CY, _mid(z)), hole='z')


STEPS = [
    dict(text='5×7 틀(검정)을 탁자에 눕혀요. 짧은 변(앞쪽이 아랫변)은 왼쪽부터, 긴 변(왼변·오른변)은 앞쪽부터 1~7번이에요. 긴 변 1·3·5·7번이 위아래로 뚫린 구멍이에요.',
         add=[L.frame(F)]),
    dict(text='12칸 축(빨강) 두 개를 왼변 3번·오른변 3번 구멍에 위에서 꽂아 아래 끝이 탁자에 닿게 세워요. 이것이 기둥이에요.',
         add=[L.span('axle12', (x, y, R['col'][0]), (x, y, R['col'][1])) for x, y in N.COLS]),
    dict(text='두 기둥에 부시(연회색)를 두 개씩 끼워 틀 위까지 내려요.',
         add=_cols('bush', R['col_bush'][0]) + _cols('bush', R['col_bush'][1])),
    dict(text='공용 904 나사 막대를 공용 904 너트에 아래에서 돌려 넣어 막대 아래 끝이 너트 밑으로 8 mm 나오게 해요. 너트의 두 귀 구멍을 두 기둥에 꿰어 부시 위에 얹어요.',
         add=[printed('nut'), printed('rod')]),
    dict(text='두 기둥에 부시를 하나씩 더 끼워 너트를 위에서 눌러 고정해요. 이제 너트는 돌지도 올라가지도 않아요.',
         add=_cols('bush', R['nut_bush'])),
    dict(text='4칸 축(검정)에 20이 기어(황갈색, 나사 손잡이)를 끼우고, 틀 아래 빈칸으로 올려 막대 아래 끝의 십자 구멍에 꽂아요. 손잡이가 틀 바로 위에 와요.',
         add=[L.span('axle4', (CX, CY, R['ax4'][0]), (CX, CY, R['ax4'][1])), L.along('gear20', (CX, CY, _mid(R['knob'])), '+z')]),
    dict(text='5칸 빔(자홍, 공작물)의 1번·5번 구멍을 두 기둥에 꿰어 내려 나사 막대 꼭대기에 얹어요. 빔 구멍은 왼쪽부터 1~5번이에요.',
         add=[_beam5(R['work'])]),
    dict(text='두 기둥에 반 부시(노랑)를 하나씩 끼워 높이 80 mm(공작물 위 8 mm)에 둬요.',
         add=_cols('half_bush', R['hb_lo'])),
    dict(text='다른 5칸 빔(자홍, 위 팔)을 1번·5번 구멍으로 두 기둥에 꿰어 반 부시 위에 얹어요.',
         add=[_beam5(R['arm'])]),
    dict(text='두 기둥 꼭대기에 반 부시를 하나씩 끼워 위 팔을 눌러요.',
         add=_cols('half_bush', R['hb_top'])),
    dict(text='3칸 축(노랑, 드릴)을 위 팔 3번 구멍에 꿰고, 아래 끝에 반 부시, 위 끝에 20이 기어(크랭크)를 끼워요. '
              '크랭크로 드릴을 돌리면서 나사 손잡이를 위에서 볼 때 반시계로 돌리면, 나사가 올라가 공작물을 밀어 올리고 드릴 끝이 공작물 3번 구멍에 들어가요.',
         add=[L.span('axle3', (CX, CY, R['drill'][0]), (CX, CY, R['drill'][1])),
              L.along('half_bush', (CX, CY, _mid(R['hb_lo'])), '+z'), L.along('gear20', (CX, CY, _mid(R['crank'])), '+z')]),
]

AFTER = []
