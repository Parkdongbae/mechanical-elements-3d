# -*- coding: utf-8 -*-
"""167 끝없는 나선 홈 원통 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n167.py 를 그대로 읽어 쓴다(n167 의 입체 좌표가 단계 좌표와 같다:
x = 축 방향(플라이휠 쪽 +), y = 틀 가로(앞 −), z = 위. 세운 5×7 틀 둘, 왼쪽 아래 구멍이 (y −16, z 0)).

설계(n167): 원통 축 = 오른변(뒤쪽 긴 변) 5번, 피스톤 막대 = 왼변 7번, 안내 축 = 왼변 3번.
32칸 축 두 개가 모델보다 훨씬 길어서 그림 배율에서는 뺀다(FIT_SKIP — 끝이 그림 밖으로 잘림)."""
import ldraw as L
from ldraw import printed, mesh_of

import n167 as N

NO = 167
VIEW = dict(az=40, el=28)
FIT_SKIP = ['axle_long']          # 32칸 축 둘(원통 축·피스톤 막대)은 배율을 정할 때 뺀다

F1, F2 = N.FRAMES                 # 왼쪽 틀(−x), 오른쪽 틀(+x, 플라이휠 쪽)
XI, XO, HB = N.XI, N.XO, N.HB
DY, DZ = N.DRUM_AT                # 원통 축 (y 16, z 32) = 오른변 5번
PY, PZ = N.ROD_P_AT               # 피스톤 막대 (y −16, z 48) = 왼변 7번
GY, GZ = N.ROD_G_AT               # 안내 축 (y −16, z 16) = 왼변 3번
XB = N.block_z(0.0)               # 토막 가운데 x(원통 돌림 0)
PC = N.pin_center(0.0)

PRINTS = {
    'drum_a': dict(dat='mm507-167-drum-a.dat', title='MM507 167 Endless Helix Drum A (printed)', stl='167-drum-a.stl',
                   label='나선 홈 원통 아래 조각(심 달림)', icon='lego/print-167-drum-a.svg',
                   make=lambda: mesh_of(N.drum_a_at(0.0).simplify(0.02))),
    'drum_b': dict(dat='mm507-167-drum-b.dat', title='MM507 167 Endless Helix Drum B (printed)', stl='167-drum-b.stl',
                   label='나선 홈 원통 위 조각(뚜껑)', icon='lego/print-167-drum-b.svg',
                   make=lambda: mesh_of(N.drum_b_at(0.0).simplify(0.02))),
    'block': dict(dat='mm507-167-piston-block.dat', title='MM507 167 Piston Block (printed)', stl='167-piston-block.stl',
                  label='피스톤 토막(십자 구멍·물방울 구멍)', icon='lego/print-167-piston-block.svg',
                  make=lambda: mesh_of(N.block_at(0.0))),
}


def _drum(key, x0, x1):
    """원통 축(x 방향) 위 부시·반 부시·바퀴: x 구간 x0~x1"""
    return L.along(key, ((x0 + x1) / 2, DY, DZ), '+x')


STEPS = [
    dict(text='5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 9칸(72 mm) 떨어지게 마주 놓아요. 긴 변 구멍은 아래에서부터 1~7번이에요. '
              '틀 면을 좌우로 뚫고 지나는 구멍은 긴 변 1·3·5·7번뿐이에요(짧은 변 2·3·4번은 위아래로 뚫린 옆 구멍). 앞쪽 긴 변이 왼변, 뒤쪽 긴 변이 오른변이에요.',
         add=[L.frame(F1), L.frame(F2)]),
    dict(text='피스톤 토막의 뒷면 핀 구멍에 핀(검정)을 반만 꽂아요. 나머지 반이 뒤로 나와 원통 홈에 들어가요. 토막을 두 틀 사이 앞쪽에 들어요. (그림은 뒤에서 본 모습)',
         add=[printed('block'), L.along('pin', PC, '+y')], view=dict(az=150, el=28)),
    dict(text='32칸 축(검정) 하나를 피스톤 막대로 써요. 왼쪽 틀 왼변 7번 → 토막의 십자 구멍 → 오른쪽 틀 왼변 7번으로 꿰어요. 막대는 틀 밖으로 길게 나와요.',
         add=[L.span('axle_long', (XB - 128, PY, PZ), (XB + 128, PY, PZ))]),
    dict(text='12칸 축(빨강)을 왼쪽 틀 왼변 3번 → 토막의 물방울 구멍 → 오른쪽 틀 왼변 3번으로 꿰고, 양 끝에 반 부시(노랑)를 끼워요.',
         add=[L.span('axle12', (N.AX_GUIDE[0], GY, GZ), (N.AX_GUIDE[1], GY, GZ)),
              L.along('half_bush', (-XO - HB / 2, GY, GZ), '+x'), L.along('half_bush', (XO + HB / 2, GY, GZ), '+x')]),
    dict(text='원통 두 조각을 아래 조각의 작은 돌기가 위 조각의 작은 구멍에 들어가게 맞대요. 두 조각 사이 틈이 나선 홈이에요. 원통을 두 틀 사이 뒤쪽에 들어요.',
         add=[printed('drum_a'), printed('drum_b')]),
    dict(text='다른 32칸 축(검정)을 왼쪽 틀 오른변 5번 → 반 부시(노랑) → 원통 → 반 부시 → 오른쪽 틀 오른변 5번으로 꿰면서, 토막의 핀을 원통 앞쪽 홈에 넣어요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle_long', (N.AX_DRUM[0], DY, DZ), (N.AX_DRUM[1], DY, DZ)),
              _drum('half_bush', -XI, -XI + HB), _drum('half_bush', XI - HB, XI)], view=dict(az=145, el=32)),
    dict(text='원통 축의 왼쪽 끝(왼쪽 틀 바깥)에 부시(연회색)를 끼워요. (그림은 왼쪽 앞에서 본 모습)',
         add=[_drum('bush', -XO - 8, -XO)], view=dict(az=-50, el=25)),
    dict(text='오른쪽 틀 바깥에 작은 바퀴(플라이휠)와 부시(연회색)를 끼워요. 피스톤 막대를 밀고 당기면 핀이 홈 벽을 비스듬히 밀어 원통이 한쪽으로 계속 돌고, '
              '끝(사점)에서는 플라이휠이 넘겨 줘요.',
         add=[_drum('wheel_small', *N.WHEEL_X), _drum('bush', N.WHEEL_X[1], N.WHEEL_X[1] + 8)]),
]

AFTER = [N.GUIDE['steps'][-1]]
