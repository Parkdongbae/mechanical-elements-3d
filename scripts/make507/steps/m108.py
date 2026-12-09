# -*- coding: utf-8 -*-
"""108 역나사 홈 원통 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n108.py 를 그대로 읽어 쓴다.
좌표(입체): x = 축 방향(손잡이 쪽 +), y = 틀 가로(앞 −), z = 위. 세운 5×7 틀 둘(왼쪽·오른쪽), 왼쪽 아래 구멍이 (y −16, z 0).

설계(n108): 세운 틀에서 틀 면을 좌우로 뚫는 구멍은 긴 변 1·3·5·7번뿐 → 원통 축 = 오른변(뒤쪽 긴 변) 5번,
안내 축 = 왼변(앞쪽 긴 변) 3번·7번. 토막은 원통 앞에 서고, 배 모양 따르개가 뒤로(옆으로) 홈에 들어간다."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n108 as N

NO = 108
VIEW = dict(az=38, el=30)

F1, F2 = N.FRAMES                 # 왼쪽 틀, 오른쪽(손잡이 쪽) 틀
XI, XO = N.XI, N.XO
DY, DZ = N.DRUM_AT                # 원통 축: 가로 y 16, 높이 z 32
RODS = N.ROD_AT
PSI = 0.0                         # 그림의 원통 자세(따르개가 왼쪽 끝 가까이)
XB = float(N.path_z(PSI))         # 토막·따르개 x


def _yd(y_design):
    """단면 설계 y(토막 → 원통 쪽) → 입체 y"""
    return N.DRUM_AT[0] + (y_design - N.DRUM_C[1])


def _drum_edge(a, b):
    """원통은 홈 둘레(겉면 테두리)와 두 끝면 테두리만 선으로 — 홈 벽 비탈의 잔 모서리를 다 넣으면 까만 띠가 돼요"""
    def r(p):
        return math.hypot(p[1] - DY, p[2] - DZ)
    end = all(abs(abs(p[0]) - N.H / 2) < 0.05 for p in (a, b))
    return end or min(r(a), r(b)) > N.R - 0.08


PRINTS = {
    'drum': dict(dat='mm507-108-drum.dat', title='MM507 108 Reverse Groove Drum (printed, two halves glued)', stl='108-drum-halves.stl',
                 label='역나사 홈 원통(반쪽 두 조각을 붙인 것)', icon='lego/print-108-drum-halves.svg',
                 make=lambda: mesh_of(N.drum_at(PSI).simplify(0.03)), edge=_drum_edge),
    'boat': dict(dat='mm507-108-boat-follower.dat', title='MM507 108 Boat Follower (printed)', stl='108-boat-follower.stl',
                 label='배 모양 따르개', icon='lego/print-108-boat-follower.svg', make=lambda: mesh_of(N.boat_at(PSI).simplify(0.01))),
    'block': dict(dat='mm507-108-slider-block.dat', title='MM507 108 Slider Block (printed)', stl='108-slider-block.stl',
                  label='미끄럼 토막', icon='lego/print-108-slider-block.svg', make=lambda: mesh_of(N.block_at(PSI))),
}


def _on_drum_axle(key, x0, x1):
    return L.along(key, ((x0 + x1) / 2, DY, DZ), '+x')


def _rod(q):
    return L.span('axle12', (N.AX_ROD[0], *q), (N.AX_ROD[1], *q))


ZB = N.DRUM_AT[1]                 # 토막 가운데 구멍·따르개 축 높이(= 원통 축 높이)

STEPS = [
    dict(text='5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 9칸(72 mm) 떨어지게 마주 놓아요. 긴 변 구멍은 아래에서부터 1~7번이에요. '
              '틀 면을 좌우로 뚫고 지나는 구멍은 긴 변 1·3·5·7번뿐이에요(짧은 변 2·3·4번은 위아래로 뚫린 옆 구멍). 앞쪽 긴 변이 왼변, 뒤쪽 긴 변이 오른변이에요.',
         add=[L.frame(F1), L.frame(F2)]),
    dict(text='12칸 축(빨강) 두 개를 왼쪽 틀 왼변 3번·7번 → 미끄럼 토막의 물방울 구멍 → 오른쪽 틀 왼변 3번·7번으로 꿰어요. 토막 가운데 구멍이 앞뒤로 뚫리게 놓아요.',
         add=[_rod(q) for q in RODS] + [printed('block')]),
    dict(text='두 12칸 축의 양 끝마다 반 부시(노랑)를 끼워 빠지지 않게 해요.',
         add=[L.along('half_bush', (s * (XO + N.HB / 2), *q), '+x') for q in RODS for s in (-1, 1)]),
    dict(text='배 모양 따르개의 허브 십자 구멍에 3칸 축(노랑)을 꽂고, 그 축을 토막 뒷면 가운데 구멍에 끝까지 넣어요. 날이 뒤(원통 자리)를 보고, 축 끝이 토막 앞으로 조금 나와요. (그림은 오른쪽에서 본 모습)',
         add=[L.along('axle3', (XB, _yd((N.AX3[0] + N.AX3[1]) / 2), ZB), '+y'), printed('boat')], view=dict(az=95, el=20)),
    dict(text='토막 앞으로 나온 3칸 축 끝에 반 부시(노랑)를 끼워 막아요. 따르개는 토막 위에서 제자리로 돌 수 있어요.',
         add=[L.along('half_bush', (XB, _yd(N.BLK_Y0 - N.HB / 2), ZB), '+y')]),
    dict(text='원통(반쪽 두 조각을 붙인 것)을 두 틀 사이 오른변 5번 높이에 놓고 따르개 날을 원통 앞쪽 홈에 넣어요. 왼쪽 틀 바깥에서 5칸 축(연회색)을 '
              '부시(연회색) → 왼쪽 틀 오른변 5번 → 반 부시(노랑) → 원통 십자 구멍으로 꽂아요. (그림은 왼쪽 앞에서 본 모습)',
         add=[printed('drum'), L.span('axle5', (N.AX_DRUM_L[0], DY, DZ), (N.AX_DRUM_L[1], DY, DZ)),
              _on_drum_axle('bush', -XO - 8, -XO), _on_drum_axle('half_bush', -XI, -XI + N.HB)], view=dict(az=-50, el=25)),
    dict(text='오른쪽 틀 바깥에서 6칸 축(빨강)을 부시(연회색) → 오른쪽 틀 오른변 5번 → 반 부시(노랑) → 원통 십자 구멍으로 꽂아요. 두 축이 원통 속에서 한 줄로 이어져요.',
         add=[L.span('axle6', (N.AX_DRUM_R[0], DY, DZ), (N.AX_DRUM_R[1], DY, DZ)),
              _on_drum_axle('bush', XO, XO + 8), _on_drum_axle('half_bush', XI - N.HB, XI)]),
    dict(text='6칸 축 오른쪽 끝에 12이 기어(검정) 손잡이를 끼워요. 손잡이를 한쪽으로만 돌려도 따르개가 오른나사 홈을 타고 끝까지 갔다가 '
              '되돌이 홈을 돌아 왼나사 홈으로 돌아와, 토막이 끝에서 끝까지 오가요.',
         add=[_on_drum_axle('gear12', XO + 8, XO + 16)]),
]

AFTER = [N.GUIDE['steps'][-1]]
