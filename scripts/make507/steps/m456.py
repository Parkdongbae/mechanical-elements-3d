# -*- coding: utf-8 -*-
"""456 캐리의 회전 펌프 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n456.py 를 그대로 읽어 쓴다(틀 윗면 z 0, 빔 z 0~8, 몸통 바닥 z 8, 드럼·피스톤 바닥 z 18.6).

설계(n456): 눕힌 11×15 틀(긴 변이 x)의 왼변·오른변 7번(위아래 구멍)에 15칸 빔 1번·15번을 핀으로 꽂고,
몸통 귀를 빔 2번·14번에 핀으로, 6칸 축을 몸통 가운데·빔 8번에 꽂는다. 그림은 드럼 -90° 자세."""
import math

import numpy as np

import ldraw as L
from ldraw import printed, mesh_of

import n456 as N

NO = 456
VIEW = dict(az=30, el=50)

F = N.FRAME
BX = N.BEAM_X
D = -90.0                          # 드럼 각(그림 자세)
A1, A2 = D, D + 180.0            # 두 피스톤 자리(몸통 각)


def _piston2():
    """둘째 피스톤: 첫째 피스톤 메시를 축(0, 0) 둘레로 180° 돌리고, 나온 길이 차이만큼 반지름 방향으로 옮김"""
    p = printed('piston')
    p['m'] = np.diag([-1.0, 1.0, -1.0])           # LDraw 위아래 축(Y) 둘레 180° = 틀 (x, y) → (−x, −y)
    dr = N.rho(A2) - N.rho(A1)
    p['pos'] = (dr * math.cos(math.radians(A2)), dr * math.sin(math.radians(A2)), 0.0)
    return p


PRINTS = {
    'housing': dict(dat='mm507-456-housing.dat', title='MM507 456 Housing (printed)', stl='456-housing.stl',
                    label='몸통(하트 홈 캠 + 방 벽 + E 막이)', icon='lego/print-456-housing.svg', make=lambda: mesh_of(N.housing_at())),
    'drum': dict(dat='mm507-456-drum.dat', title='MM507 456 Drum (printed)', stl='456-drum.stl',
                label='드럼(피스톤 홈 둘)', icon='lego/print-456-drum.svg', make=lambda: mesh_of(N.drum_at(D))),
    'piston': dict(dat='mm507-456-piston.dat', title='MM507 456 Piston (printed)', stl='456-piston.stl',
                   label='피스톤', icon='lego/print-456-piston.svg', make=lambda: mesh_of(N.piston_solid_at(A1))),
}

STEPS = [
    dict(text='11×15 틀(하늘색)을 책상에 눕혀요(긴 변이 가로). 긴 변(아랫변·윗변) 구멍은 왼쪽부터 1~15번, 짧은 변(왼변·오른변) 구멍은 앞쪽부터 1~11번이에요. '
              '네 변 모두 홀수 번은 위아래로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요.',
         add=[L.frame(F)]),
    dict(text='틀 왼변 7번과 오른변 7번 구멍(위아래로 뚫린 구멍)에 핀(검정)을 위에서 꽂아 반이 위로 나오게 해요.',
         add=[L.pin_at(F, '왼변', 7, '+z', depth=4.0), L.pin_at(F, '오른변', 7, '+z', depth=4.0)]),
    dict(text='15칸 빔(검정)을 틀 위에 가로로 얹어, 빔 1번 구멍(왼쪽 끝)과 15번 구멍(오른쪽 끝)을 두 핀에 눌러 끼워요. 빔 구멍은 왼쪽부터 1~15번이에요.',
         add=[L.beam('beam15', (BX[0], 0, 4), (BX[14], 0, 4), hole='z')]),
    dict(text='빔 2번과 14번 구멍에 핀(검정)을 꽂아 반이 위로 나오게 해요.',
         add=[L.along('pin', (-N.EAR_X, 0, N.HZ), '+z'), L.along('pin', (N.EAR_X, 0, N.HZ), '+z')]),
    dict(text='몸통을 홈과 벽이 위로 오게 빔 위에 얹고, 양옆 귀 구멍을 빔 2번·14번의 핀에 눌러 끼워요. E 막이(벽이 안으로 두툼하게 들어온 곳)가 앞(내 쪽)에 오게 해요.',
         add=[printed('housing')]),
    dict(text='6칸 축(빨강)을 몸통 가운데 구멍으로 빔 8번(가운데) 구멍까지 꽂아 아래 끝을 빔 밑면에 맞춰요. 축은 이 두 구멍에서 헛돌아요.',
         add=[L.span('axle6', (0, 0, N.AX6[0]), (0, 0, N.AX6[1]))]),
    dict(text='드럼을 6칸 축에 끼워 몸통 안 홈 판 위에 얹어요. 드럼의 피스톤 홈 둘이 앞뒤로 놓이게 돌려 둬요.',
         add=[printed('drum')]),
    dict(text='피스톤 두 개의 구멍에 핀(검정)을 반만 꽂아 아래로 나오게 해요. 피스톤을 둥근 끝이 바깥을 보게 드럼 홈에 넣으면서, 아래로 나온 핀을 하트 홈에 넣어요. E 앞(앞쪽) 피스톤은 쏙 들어간 자리, 뒤쪽 피스톤은 다 나온 자리예요.',
         add=[printed('piston'), _piston2(), L.along('pin', N.piston_pin_at(A1), '+z'), L.along('pin', N.piston_pin_at(A2), '+z')]),
    dict(text='축 위에 부시(연회색)와 12이 기어(검정)를 끼워 손잡이로 써요. 위에서 볼 때 시계 방향으로 돌리면 하트 홈이 피스톤을 끌어, 피스톤이 E 막이 앞에서 쏙 들어갔다 다시 나와요.',
         add=[L.along('bush', (0, 0, sum(N.Z_BUSH) / 2), '+z'), L.along('gear12', (0, 0, sum(N.Z_G12) / 2), '+z')]),
]

AFTER = [N.GUIDE['steps'][-1]]
