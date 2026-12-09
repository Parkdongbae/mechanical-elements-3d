# -*- coding: utf-8 -*-
"""060 벨트 두 단 속도 — 그림으로 보는 조립 단계. 치수·자리는 items/n060.py 를 그대로 읽는다.

좌표: x 오른쪽, y 뒤(앞 틀 안쪽 면 0), z 위(아랫변 구멍 줄 0). 두 11×15 틀은 짧은 변이 아래로 서고(구멍 축 y),
아래 축 = 왼변 5번(z 32), 위 축 = 왼변 11번(z 80). 그림은 「느림」 상태(왼 벨트 큰 통 ↔ LL, 오른 벨트 작은 통 ↔ FR)."""
import ldraw as L
from ldraw import printed, mesh_of

import common as CM
import n060 as N

NO = 60
VIEW = dict(az=35, el=24)

F, FB = N.FRAME, N.FRAME_B
ZL, ZU = N.LOW[1], N.UP[1]
HB, FT, GAP = N.HB, N.FT, N.GAP


def _edge(a, b):
    """도르래는 윗면·아랫면·홈 테두리 원만(둥글게 돌린 면의 잔 모서리는 빼고) — 축이 y 라 y 가 같은 모서리"""
    return abs(a[1] - b[1]) < 1e-3


PRINTS = {
    'loose': dict(dat='mm507-060-pulley-loose.dat', title='MM507 060 Loose Big Pulley (printed)', stl='060-pulley-loose.stl',
                  label='헐거운 큰 풀리(둥근 구멍)', icon='lego/print-060-pulley-loose.svg',
                  make=lambda: mesh_of(N.pulley_at('loose', 0, ZL)), edge=_edge),
    'big': dict(dat='mm507-060-901-pulley-big.dat', title='MM507 060 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                label='901 큰 도르래', icon='lego/print-901-pulley-big.svg',
                make=lambda: mesh_of(N.pulley_at('big', 0, ZU)), edge=_edge),
    'small': dict(dat='mm507-060-901-pulley-small.dat', title='MM507 060 901 Small Pulley (printed)', stl='901-pulley-small.stl',
                  label='901 작은 도르래', icon='lego/print-901-pulley-small.svg',
                  make=lambda: mesh_of(N.pulley_at('small', 2, ZU)), edge=_edge),
}


def _dy(k):
    """칸 0 에서 칸 k 로 옮기는 거리"""
    return N.Y_SLOT[k][0] - N.Y_SLOT[0][0]


def _on(key, z, yy):
    return L.along(key, (0.0, sum(yy) / 2, z), '+y')


def _axle(z):
    return L.span('axle9', (0.0, N.Y_AX[0], z), (0.0, N.Y_AX[1], z))


def _arm(z):
    return L.beam('beam2', (0.0, sum(N.Y_ARM) / 2, z), (N.STUD, sum(N.Y_ARM) / 2, z), hole='y')


def _band(slot, ru):
    """벨트(노랑 고무줄): 위 통 홈 ↔ 아래 풀리 홈(같은 칸 k), 홈 바닥 반지름으로 감음"""
    y = N.SLOT[slot]
    rl = CM.PUL_R['big'] - CM.PUL_DEPTH
    return L.band('band_yellow', [((0.0, y, ZU), ru - CM.PUL_DEPTH), ((0.0, y, ZL), rl)], normal='y')


STEPS = [
    dict(text='11×15 틀(하늘색) 하나를 짧은 변이 아래로 가게 세워요(앞 틀). 아랫변 구멍은 왼쪽부터 1~11번, 왼변 구멍은 아래부터 1~15번이고, '
              '홀수 번만 앞뒤로 뚫려 있어요. 9칸 축(연회색) 두 개에 부시(연회색)를 끼워 아랫변 1번·11번에 앞에서 꽂아요.',
         add=[L.frame(F)] + [L.along('bush', (x, -1.5 * FT, 0.0), '+y') for x in N.FOOT_X]
             + [L.span('axle9', (x, N.Y_FOOT_AX[0], 0.0), (x, N.Y_FOOT_AX[1], 0.0)) for x in N.FOOT_X]),
    dict(text='다른 11×15 틀(뒤 틀)을 두 축 끝에 끼워 앞 틀과 40 mm(5칸) 떨어지게 하고, 바깥에 부시를 끼워요. 두 틀이 이어져 넘어지지 않아요.',
         add=[L.frame(FB)] + [L.along('bush', (x, GAP + 1.5 * FT, 0.0), '+y') for x in N.FOOT_X]),
    dict(text='아래 축: 9칸 축에 반 부시(노랑) → 2칸 빔(하늘색, 십자 구멍)을 끼우고, 앞 틀 왼변 5번에 앞에서 꽂아 안쪽에 반 부시를 끼워요.',
         add=[_axle(ZL), _on('half_bush', ZL, N.Y_HBO_F), _arm(ZL), _on('half_bush', ZL, N.Y_HBI_F)]),
    dict(text='아래 축에 앞에서부터 헐거운 큰 풀리 LL(출력) → 901 큰 도르래 FL → 901 큰 도르래 FR → 헐거운 큰 풀리 LR 차례로 끼워요. '
              '바깥 둘(헐거운 풀리)은 둥근 구멍이라 축 위에서 헛돌고, 안쪽 둘은 십자 구멍이라 축과 함께 돌아요.',
         add=[printed('loose'), printed('big', shift=(0, _dy(1), ZL - ZU)), printed('big', shift=(0, _dy(2), ZL - ZU)),
              printed('loose', shift=(0, _dy(3), 0))]),
    dict(text='반 부시를 끼우고 축 끝을 뒤 틀 왼변 5번에 꽂아, 뒤 틀 바깥에 반 부시를 끼워요.',
         add=[_on('half_bush', ZL, N.Y_HBI_B), _on('half_bush', ZL, N.Y_HBO_B)]),
    dict(text='위 축: 다른 9칸 축에 반 부시 → 2칸 빔을 끼우고, 앞 틀 왼변 11번(아래 축보다 6칸 위)에 꽂아 안쪽에 반 부시를 끼워요.',
         add=[_axle(ZU), _on('half_bush', ZU, N.Y_HBO_F), _arm(ZU), _on('half_bush', ZU, N.Y_HBI_F)]),
    dict(text='위 축에 901 큰 도르래 둘 → 901 작은 도르래 둘을 끼워요. 큰 둘이 「큰 통」, 작은 둘이 「작은 통」이에요. (그림은 오른쪽에서 본 모습)',
         add=[printed('big'), printed('big', shift=(0, _dy(1), 0)), printed('small'), printed('small', shift=(0, _dy(3) - _dy(2), 0))],
         view=dict(az=75, el=18)),
    dict(text='반 부시를 끼우고 축 끝을 뒤 틀 왼변 11번에 꽂아, 뒤 틀 바깥에 반 부시를 끼워요.',
         add=[_on('half_bush', ZU, N.Y_HBI_B), _on('half_bush', ZU, N.Y_HBO_B)]),
    dict(text='두 2칸 빔의 둥근 구멍에 3칸 핀(파랑)을 앞으로 꽂아요. 위는 손잡이, 아래는 표시예요.',
         add=[L.span('pin3', (N.STUD, N.Y_ARM[0] - 2 * N.STUD, z), (N.STUD, N.Y_ARM[1], z)) for z in (ZU, ZL)],
         view=dict(zoom=1.3, dx=-0.1)),
    dict(text='느림: 노랑 고무줄 하나를 큰 통 앞 홈 ↔ LL(헐거움)에, 다른 하나를 작은 통 앞 홈 ↔ FR(고정)에 걸어요. '
              '손잡이를 돌리면 작은 통 벨트만 아래 축을 돌려 표시가 느리게(약 0.47 배) 돌아요. 두 고무줄을 함께 뒤로 한 칸 옮기면 같은 빠르기(1 배)가 돼요.',
         add=[_band(0, CM.PUL_R['big']), _band(2, CM.PUL_R['small'])]),
]

AFTER = [N.GUIDE['steps'][-1]]
