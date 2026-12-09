# -*- coding: utf-8 -*-
"""296 레버 탈진기 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n296.py 를 그대로 읽어 쓴다(틀 좌표: x 오른쪽, y 뒤, z 위, 세운 11×15 틀 앞면 y 0, 앞모습 (x, y, 앞 z) → N.W).

설계(n296): 세운 11×15 틀(긴 변이 세로)의 앞·뒤에 15칸 빔을 세로로 댄다. 아래 끝 = 아랫변 7번 3칸 핀, 위 끝 = 윗변 7번을 지나는 균형 바퀴 축(7칸).
바퀴 축(6칸) = 세로 빔 6번, 레버 축(5칸) = 11번, 균형 바퀴 축 = 15번. 멈춤 핀 = 앞 빔 12번(레버 줄기의 창 속).
아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 둘을 발로 눕힌다.
그림 자세: 균형 바퀴가 왼쪽 끝 쪽 — 레버가 멈춤 핀에 기대 있고 바퀴가 잠긴 때(N.pose())."""
import numpy as np

import ldraw as L
from ldraw import printed, mesh_of

import n296 as N

NO = 296
VIEW = dict(az=28, el=22)
F = N.FRAME
W = N.W
BX = N.BEAM_X
BETA, PHI = N.pose()

PRINTS = {
    'wheel': dict(dat='mm507-296-escape-wheel.dat', title='MM507 296 Escape Wheel (printed)', stl='296-escape-wheel.stl',
                  label='탈진 바퀴(이 15개 + 끈 감는 북)', icon='lego/print-296-escape-wheel.svg', make=lambda: mesh_of(N.wheel_world(PHI))),
    'lever': dict(dat='mm507-296-pallet-lever.dat', title='MM507 296 Pallet Lever (printed)', stl='296-pallet-lever.stl',
                  label='팔레트 레버(닻 + 갈래 홈 + 멈춤 핀 창)', icon='lego/print-296-pallet-lever.svg', make=lambda: mesh_of(N.lever_world(BETA))),
}


def _string():
    """끈: 북(반지름 6)에 앞에서 볼 때 반시계로 감기고 오른쪽으로 내려와 책상 밖으로 늘어짐"""
    r = N.DRUM_R + 0.6
    cx, cy = N.WC
    pts = [W(cx + r, -40.0, N.STRING_Z)]
    pts += [W(cx + r * np.cos(a), cy + r * np.sin(a), N.STRING_Z) for a in np.radians(np.arange(0, 331, 15))]
    return L.nofit(L.string(pts, thick=1.2, color='갈색'))


def _weight():
    """끈 끝(책상 밖으로 늘어진 곳)에 건 50 g 고리 추(산 것, 준비물 개수에 안 셈)"""
    return L.nofit(L.weight(W(N.WC[0] + N.DRUM_R + 0.6, -40.0, N.STRING_Z)))


def _mid(z):
    return (z[1] + z[2]) / 2


IMP = N.imp_center(BETA)

STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. '
              '아랫변 2번·10번에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 가운데(넷째) 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞뒤로 세 칸씩 나와 틀이 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='아랫변 7번(앞뒤로 뚫린 구멍)에 3칸 핀(파랑)을 꽂아 앞뒤로 한 칸씩 나오게 해요.',
         add=[L.pin_at(F, '아랫변', N.BEAM_N, '-y', key='pin3', depth=0.0)]),
    dict(text='15칸 빔(검정)을 틀 뒤에 세로로 대고 1번 구멍을 뒤로 나온 핀 끝에 끼워요. 15번 구멍이 윗변 7번 뒤에 와요. 세로 빔 구멍은 아래부터 1~15번이에요. (그림은 뒤에서 본 모습)',
         add=[L.beam('beam15', (BX, sum(N.BEAM_BACK) / 2, N.BEAM_Z[0]), (BX, sum(N.BEAM_BACK) / 2, N.BEAM_Z[1]), hole='y')],
         view=dict(az=208, el=22)),
    dict(text='다른 15칸 빔(검정)을 틀 앞에 세로로 대고 1번 구멍을 앞으로 나온 핀 끝에 끼워요.',
         add=[L.beam('beam15', (BX, sum(N.BEAM_FRONT) / 2, N.BEAM_Z[0]), (BX, sum(N.BEAM_FRONT) / 2, N.BEAM_Z[1]), hole='y')]),
    dict(text='7칸 축(검정, 균형 바퀴 축)을 뒤에서 뒤 빔 15번 → 윗변 7번 → 앞 빔 15번으로 꽂아 앞으로 다섯 칸 나오게 해요. 이 축이 세로 빔 위 끝도 잡아 줘요.',
         add=[L.span('axle7', W(*N.DV, N.AX_DV[1]), W(*N.DV, N.AX_DV[2]))]),
    dict(text='앞 빔 12번 구멍에 핀(검정)을 꽂아 앞으로 반 나오게 해요. 레버가 기대는 멈춤 핀이에요.',
         add=[L.along('pin', W(BX, N.BANK_Y, sum(N.Z_BANK) / 2), '-y')], view=dict(zoom=1.6, dy=0.1)),
    dict(text='6칸 축(빨강, 바퀴 축)에 부시(연회색)를 끼워 뒤 끝과 맞추고, 뒤에서 뒤 빔 → (틀 빈칸) → 앞 빔의 6번 구멍으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle6', W(*N.WC, N.AX_WC[1]), W(*N.WC, N.AX_WC[2])), L.along('bush', W(*N.WC, _mid(N.WC_BACK)), '+y')],
         view=dict(az=208, el=22)),
    dict(text='앞으로 나온 6칸 축에 탈진 바퀴를 북이 앞을 보게 끼워요.',
         add=[printed('wheel')]),
    dict(text='5칸 축(연회색, 레버 축)을 뒤에서 뒤 빔 → (틀 빈칸) → 앞 빔의 11번 구멍으로 꽂아 앞으로 세 칸 나오게 해요.',
         add=[L.span('axle5', W(*N.BV, N.AX_BV[1]), W(*N.BV, N.AX_BV[2]))]),
    dict(text='팔레트 레버를 줄기의 창에 멈춤 핀이 들어가게 5칸 축에 끼우고, 앞에 부시(연회색)를 끼워 막아요. 레버를 좌우로 밀면 창 끝이 멈춤 핀에 닿아 멈춰요. '
              '팔레트 하나가 바퀴 이 사이에 들어가 있어요.',
         add=[printed('lever'), L.along('bush', W(*N.BV, _mid(N.BV_BUSH)), '+y')], view=dict(zoom=1.4, dy=0.05)),
    dict(text='앞으로 나온 7칸 축에 부시(연회색) → 2칸 빔(하늘색, 십자 구멍이 축에)을 끼워요.',
         add=[L.along('bush', W(*N.DV, _mid(N.DV_BUSH)), '+y'),
              L.beam('beam2', W(*N.DV, sum(N.Z_B2) / 2), W(*IMP, sum(N.Z_B2) / 2), hole='y')], view=dict(zoom=1.6, dy=0.18)),
    dict(text='2칸 빔의 둥근 구멍에 핀(검정)을 앞에서 꽂아 뒤로 한 칸 나오게 해요. 이 충격 핀이 레버 끝 갈래 홈 높이에 와요.',
         add=[L.along('pin', W(*IMP, sum(N.Z_IMP) / 2), '+y')], view=dict(zoom=1.6, dy=0.18)),
    dict(text='큰 바퀴(균형 바퀴)를 7칸 축 끝에 끼워요. 북에 끈을 묶어 앞에서 볼 때 반시계로 감고, 끈이 북 오른쪽으로 내려오게 해 50 g 추를 걸어요. '
              '앞 발을 책상 모서리 밖으로 2 cm 쯤 내밀어 끈이 책상 밖으로 늘어지게 하고, 발 뒤쪽을 책으로 눌러 둬요. '
              '균형 바퀴를 좌우로 반 바퀴쯤씩 흔들면 충격 핀이 가운데에서 레버를 툭 젖히고, 바퀴가 반 칸(12°)씩 가요.',
         add=[L.along('wheel_big', W(*N.DV, sum(N.Z_BIG) / 2), '-y'), _string(), _weight()]),
]

AFTER = [N.GUIDE['steps'][-1]]
