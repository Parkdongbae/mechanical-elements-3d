# -*- coding: utf-8 -*-
"""265 원뿔 마찰 변속 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n265.py 를 그대로 읽어 쓴다.
좌표: n265 의 조립 좌표 mm (x = 틀 가로(왼변 −24, 오른변 24), y = 축 방향(앞 틀 안쪽 면 0, 손잡이 쪽 = 앞 = −y), z = 위(틀 아랫변 구멍 0)).
n265 의 계산은 틀 앞에서 본 좌표(가로, 위, 축 방향)로 하고 N.world() 로 바꾼다.

설계(n265): 7×11 틀 두 개를 짧은 변이 아래로 가게 세움(73 mm). 원뿔 축(12칸) = 왼변 5번, 팔 받침 축(12칸) = 오른변 7번, 고무줄 핀 = 오른변 3번.
흔들 팔(7칸 빔 둘)의 7번 구멍에 롤러 축(9칸), 롤러 = 작은 바퀴. 그림은 롤러가 원뿔 굵은 쪽(앞)에 있을 때."""
import ldraw as L
from ldraw import printed, mesh_of

import n265 as N

NO = 265
VIEW = dict(az=-38, el=24)     # 앞(손잡이 쪽) 왼쪽 위에서
MESH = [('tire_small', 'cone')]   # 고무 타이어가 원뿔 겉면에 눌려 구르는 닿음(타이어 바깥 지름이 24 보다 조금 커 5 mm³ 쯤 눌림으로 보임)

FA, FB = N.FRAMES["앞"], N.FRAMES["뒤"]
W = N.world
ZT = N.tire_range()[0]                     # 롤러 앞 가장자리 z(굵은 쪽)
ZC, RC, RXY = N.roller_axle(ZT)            # 롤러 축 자리
BP = N.band_point(*RXY)                    # 팔 3번 구멍


def _rev_edge(a, b):
    """원뿔: 끝면 두 곳(y = CZ0, CZ1)의 테두리만 선으로"""
    return any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in (N.CZ0, N.CZ1))


PRINTS = {
    'cone': dict(dat='mm507-265-cone-drum.dat', title='MM507 265 Cone Drum (printed)', stl='265-cone-drum.stl',
                 label='원뿔 드럼', icon='lego/print-265-cone-drum.svg', make=lambda: mesh_of(N.cone_at()), edge=_rev_edge),
}


def _on(key, xy, a, b):
    """축 방향(조립 y) 축 위 부품: 축 방향 구간 a~b"""
    return L.along(key, W((*xy, (a + b) / 2)), '+y')


def _axle(key, xy, a, b):
    return L.span(key, W((*xy, a)), W((*xy, b)))


def _arm(a, b):
    zm = (a + b) / 2
    return L.beam('beam7', W((*N.PIV, zm)), W((*RXY, zm)), hole='y')


Y_BAND = [(N.ARM_Z[0][1] + N.ANCHOR_PIN[0][1]) / 2, (N.ARM_Z[1][0] + N.ANCHOR_PIN[1][0]) / 2]   # 고무줄 높이(축 방향): 틀 핀 끝 ~ 팔 면 사이

STEPS = [
    dict(text='7×11 틀(자홍) 두 개를 짧은 변이 아래로 가게 세워 73 mm 떨어지게 마주 놓아요. 왼변·오른변 구멍은 아래부터 1~11번이고, '
              '홀수 번만 틀 면을 앞뒤로 꿰뚫는 구멍이에요. 손잡이 쪽(그림 앞)이 앞 틀이에요.',
         add=[L.frame(FA), L.frame(FB)]),
    dict(text='12칸 축(빨강)을 앞 틀 왼변 5번 → 부시(연회색) → 원뿔 드럼(넓은 끝이 앞) → 부시 → 뒤 틀 왼변 5번으로 꿰어요.',
         add=[_axle('axle12', N.CONE, *N.CONE_AX), printed('cone')] + [_on('bush', N.CONE, a, b) for a, b in N.CONE_BUSH]),
    dict(text='앞 틀 밖으로 나온 12칸 축 끝에 20이 기어(황갈색)를 끼워 손잡이로 써요.',
         add=[_on('gear20', N.CONE, *N.HANDLE_Z)]),
    dict(text='다른 12칸 축(빨강)을 앞 틀 오른변 7번 → 7칸 빔(하늘색, 흔들 팔) 1번 구멍 → 부시 → (빈칸) → 부시 → 다른 팔 1번 구멍 → 뒤 틀 오른변 7번으로 꿰어요. '
              '두 팔은 틀 안쪽 면에 붙고, 부시가 팔 안쪽을 받쳐요.',
         add=[_axle('axle12', N.PIV, *N.PIV_AX)] + [_arm(a, b) for a, b in N.ARM_Z] + [_on('bush', N.PIV, a, b) for a, b in N.PIV_BUSH]),
    dict(text='9칸 축(연회색)에 작은 바퀴(타이어 + 흰 테)와 12이 기어(검정, 뒤쪽)를 끼우고, 축 양 끝을 두 팔의 7번 구멍에 꽂아요. 바퀴가 원뿔 위에 얹혀요.',
         add=[_axle('axle9', RXY, *N.ROLLER_AX), _on('tire_small', RXY, ZT, ZT + N.WT), _on('gear12', RXY, *N.GEAR_Z)]),
    dict(text='팔마다 3번 구멍에 핀(검정)을 안쪽으로 꽂고, 틀 오른변 3번 구멍에도 핀을 안쪽으로 꽂아 흰 고무줄로 이어요(앞뒤 두 곳). '
              '손잡이를 돌리면서 바퀴를 손가락으로 앞뒤로 밀면, 원뿔 굵은 쪽에서는 12이 기어가 빨리, 가는 쪽에서는 천천히 돌아요.',
         add=[_axle('pin', BP, *z) for z in N.ARM_PIN] + [_axle('pin', N.ANCHOR, *z) for z in N.ANCHOR_PIN] +
             [L.band('band_white', [W((*BP, y)), W((*N.ANCHOR, y))], normal='y', thick=2.2) for y in Y_BAND]),
]

AFTER = [N.GUIDE['steps'][-1]]
