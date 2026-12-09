# -*- coding: utf-8 -*-
"""107 물결 홈 드럼 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n107.py 를 그대로 읽어 쓴다.
좌표(입체): x = 축 방향(손잡이 쪽 +), y = 틀 가로(앞 −), z = 위. 세운 5×7 틀 둘(왼쪽·오른쪽), 왼쪽 아래 구멍이 (y −16, z 0).

설계(n107): 세운 틀에서 틀 면을 좌우로 뚫는 구멍은 긴 변 1·3·5·7번뿐 → 원통 축 = 오른변(뒤쪽 긴 변) 5번,
안내 축 = 왼변(앞쪽 긴 변) 3번·7번. 토막은 원통 앞에 서서 핀을 뒤로(옆으로) 홈에 넣는다."""
import ldraw as L
from ldraw import printed, mesh_of

import n107 as N

NO = 107
VIEW = dict(az=38, el=30)

F1, F2 = N.FRAMES                 # 왼쪽 틀(손잡이 반대쪽), 오른쪽 틀
XI, XO = N.GAP / 2, N.GAP / 2 + N.FR_T      # 틀 안쪽 면, 바깥 면
DZ, DY = N.DRUM_AT[1], N.DRUM_AT[0]         # 원통 축 높이 z 32, 가로 y 16
RODS = N.ROD_AT                   # 안내 축 자리(틀 좌표 (가로, 높이)) = 왼변 7번·3번


PRINTS = {
    'drum_a': dict(dat='mm507-107-drum-a.dat', title='MM507 107 Groove Drum A (printed)', stl='107-drum-a.stl',
                   label='홈 원통 아래 조각(심 달림)', icon='lego/print-107-drum-a.svg',
                   make=lambda: mesh_of(N.drum_a_at(0.0).simplify(0.02))),
    'drum_b': dict(dat='mm507-107-drum-b.dat', title='MM507 107 Groove Drum B (printed)', stl='107-drum-b.stl',
                   label='홈 원통 위 조각(뚜껑)', icon='lego/print-107-drum-b.svg',
                   make=lambda: mesh_of(N.drum_b_at(0.0).simplify(0.02))),
    'block': dict(dat='mm507-107-slider-block.dat', title='MM507 107 Slider Block (printed)', stl='107-slider-block.stl',
                  label='미끄럼 토막', icon='lego/print-107-slider-block.svg', make=lambda: mesh_of(N.block_at(0.0))),
}


def _on_drum_axle(key, x0, x1):
    return L.along(key, ((x0 + x1) / 2, DY, DZ), '+x')


def _rod(q):
    return L.span('axle8', (N.AX_ROD[0], *q), (N.AX_ROD[1], *q))


PC = N.pin_center(0.0)

STEPS = [
    dict(text='5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 4칸(32 mm) 떨어지게 마주 놓아요. 긴 변 구멍은 아래에서부터 1~7번이에요. '
              '틀 면을 좌우로 뚫고 지나는 구멍은 긴 변 1·3·5·7번뿐이에요(짧은 변 2·3·4번은 위아래로 뚫린 옆 구멍). 앞쪽 긴 변이 왼변, 뒤쪽 긴 변이 오른변이에요.',
         add=[L.frame(F1), L.frame(F2)]),
    dict(text='8칸 축(검정) 두 개를 왼쪽 틀 왼변 3번·7번 → 미끄럼 토막의 물방울 구멍 → 오른쪽 틀 왼변 3번·7번으로 꿰어요. 토막의 핀 구멍이 뒤(원통 자리)를 보게 해요.',
         add=[_rod(q) for q in RODS] + [printed('block')]),
    dict(text='두 8칸 축의 바깥 끝마다 부시(연회색)를 끼워 빠지지 않게 해요.',
         add=[L.along('bush', (s * (XO + 4), *q), '+x') for q in RODS for s in (-1, 1)]),
    dict(text='토막 뒷면 구멍에 핀(검정)을 반만 꽂아요. 나머지 반이 뒤로 나와 원통 홈에 들어가요. (그림은 뒤에서 본 모습)',
         add=[L.along('pin', PC, '+y')], view=dict(az=150, el=30)),
    dict(text='원통 두 조각을 작은 돌기와 작은 구멍이 맞게 맞대요. 9칸 축(연회색)을 왼쪽 틀 오른변 5번 → 반 부시(노랑) → 원통 두 조각 → 반 부시 → '
              '오른쪽 틀 오른변 5번으로 꿰면서, 토막의 핀을 원통 앞쪽 홈에 넣어요.',
         add=[L.span('axle9', (N.AX_DRUM[0], DY, DZ), (N.AX_DRUM[1], DY, DZ)),
              _on_drum_axle('half_bush', -XI, -XI + N.HB), printed('drum_a'), printed('drum_b'), _on_drum_axle('half_bush', XI - N.HB, XI)]),
    dict(text='9칸 축 왼쪽 끝(왼쪽 틀 바깥)에 부시(연회색)를 끼워요. (그림은 왼쪽 앞에서 본 모습)',
         add=[_on_drum_axle('bush', -XO - 8, -XO)], view=dict(az=-50, el=25)),
    dict(text='9칸 축 오른쪽 끝에 부시(연회색)와 12이 기어(검정) 손잡이를 끼워요. 손잡이를 돌리면 원통이 돌고, 홈이 핀을 밀어 토막이 안내 축을 따라 '
              '왼쪽·오른쪽으로 오가요. 한 바퀴에 물결 6개를 넘으니 6번 오가요.',
         add=[_on_drum_axle('bush', XO, XO + 8), _on_drum_axle('gear12', XO + 8, XO + 16)]),
]

AFTER = [N.GUIDE['steps'][-1]]
