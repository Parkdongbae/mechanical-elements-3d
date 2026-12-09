# -*- coding: utf-8 -*-
"""295 원통 탈진기(바퀴 일부 확대) — 294 와 같은 장치·같은 조립. 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n295.py 를 그대로 읽어 쓴다(틀 좌표: x 오른쪽, y 뒤, z 위, 세운 11×15 틀 앞면 y 0, 앞모습 (x, y, 앞 z) → N.W).

설계(n295 = n294): 세운 11×15 틀(긴 변이 세로)의 아랫변 7번·윗변 7번(앞뒤로 뚫린 구멍)에 3칸 핀을 꽂아 15칸 빔 둘을 틀 앞·뒤에 세로로 단다.
원통 축(6칸) = 세로 빔 12번, 바퀴 축(8칸) = 세로 빔 7번. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 둘을 발로 눕힌다.
그림 자세: 계산한 움직임의 가운데쯤(N.pose())."""
import numpy as np

import ldraw as L
from ldraw import printed, mesh_of

import n295 as N

NO = 295
VIEW = dict(az=28, el=22)
F = N.FRAME
W = N.W
BX = N.BEAM_X
TH, PHI = N.pose()

PRINTS = {
    'wheel': dict(dat='mm507-295-escape-wheel.dat', title='MM507 295 Wedge Escape Wheel (printed)', stl='294-escape-wheel.stl',
                  label='쐐기 이 탈진 바퀴(이 10개 + 끈 감는 북)', icon='lego/print-294-escape-wheel.svg',
                  make=lambda: mesh_of(N.wheel_world(PHI))),
    'cyl': dict(dat='mm507-295-cylinder.dat', title='MM507 295 Cylinder (printed)', stl='294-cylinder.stl',
                label='원통(껍질 + 뒤 마개)', icon='lego/print-294-cylinder.svg', make=lambda: mesh_of(N.cylinder_world(TH))),
}


def _string():
    """끈: 북(반지름 6)에 앞에서 볼 때 반시계로 감기고 오른쪽으로 내려와 책상 밖으로 늘어짐"""
    r = N.DRUM_R + 0.6
    cx, cy = N.WC
    pts = [W(cx + r, -40.0, N.STRING_Z)]
    pts += [W(cx + r * np.cos(a), cy + r * np.sin(a), N.STRING_Z) for a in np.radians(np.arange(0, 331, 15))]
    return L.nofit(L.string(pts, thick=1.2, color='갈색'))


def _mid(z):
    return (z[1] + z[2]) / 2


STEPS = [
    dict(text='294 와 똑같이 만들어요(294 를 만들었다면 그대로 써요). 11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. '
              '아랫변 2번·10번에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 가운데(넷째) 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞뒤로 세 칸씩 나와 틀이 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='아랫변 7번과 윗변 7번(앞뒤로 뚫린 구멍)에 3칸 핀(파랑)을 꽂아 앞뒤로 한 칸씩 나오게 해요.',
         add=[L.pin_at(F, side, N.BEAM_N, '-y', key='pin3', depth=0.0) for side in ('아랫변', '윗변')]),
    dict(text='15칸 빔(검정)을 틀 뒤에 세로로 대고 1번·15번 구멍을 뒤로 나온 두 핀 끝에 끼워요. 세로 빔 구멍은 아래부터 1~15번이에요. (그림은 뒤에서 본 모습)',
         add=[L.beam('beam15', (BX, sum(N.BEAM_BACK) / 2, N.BEAM_Z[0]), (BX, sum(N.BEAM_BACK) / 2, N.BEAM_Z[1]), hole='y')],
         view=dict(az=208, el=22)),
    dict(text='다른 15칸 빔(검정)을 틀 앞에 세로로 대고 1번·15번 구멍을 앞으로 나온 두 핀 끝에 끼워요.',
         add=[L.beam('beam15', (BX, sum(N.BEAM_FRONT) / 2, N.BEAM_Z[0]), (BX, sum(N.BEAM_FRONT) / 2, N.BEAM_Z[1]), hole='y')]),
    dict(text='6칸 축(빨강, 원통 축)을 뒤에서 뒤 빔 → (틀 빈칸) → 앞 빔의 12번 구멍으로 꽂아 앞으로 3.5칸쯤 나오게 해요.',
         add=[L.span('axle6', W(*N.CC, N.AX_CC[1]), W(*N.CC, N.AX_CC[2]))]),
    dict(text='앞으로 나온 6칸 축에 작은 바퀴(균형 바퀴)를 앞 빔에 닿을락 말락 하게 끼워요.',
         add=[L.along('wheel_small', W(*N.CC, sum(N.Z_BAL) / 2), '-y')]),
    dict(text='원통을 마개가 축 쪽(뒤), 껍질이 앞을 보게 축 끝에 끼워요. 축 끝이 마개 앞면에서 멈춰 원통 속은 비어 있어요.',
         add=[printed('cyl')], view=dict(zoom=1.5, dx=0.05, dy=0.25)),
    dict(text='8칸 축(검정, 바퀴 축)에 부시(연회색)를 끼워 뒤 끝과 맞추고, 뒤에서 뒤 빔 → (틀 빈칸) → 앞 빔의 7번 구멍으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle8', W(*N.WC, N.AX_WC[1]), W(*N.WC, N.AX_WC[2])), L.along('bush', W(*N.WC, _mid(N.Z_WC_BACK)), '+y')],
         view=dict(az=208, el=22)),
    dict(text='앞으로 나온 8칸 축에 부시(연회색) 2개 → 반 부시(노랑)를 차례로 끼워요.',
         add=[L.along(k, W(*N.WC, (z0 + z1) / 2), '+y') for k, z0, z1 in N.Z_WC_SPACE]),
    dict(text='탈진 바퀴를 북이 앞을 보게 끼워요. 쐐기 이가 원통 껍질과 같은 높이에 와요. 북에 끈을 묶어 앞에서 볼 때 반시계로 감고, 끈이 북 오른쪽으로 내려오게 해 50 g 추를 걸어요. '
              '앞 발 끝을 책상 모서리에 맞춰 끈이 책상 밖으로 늘어지게 하고, 발 뒤쪽을 책으로 눌러 둬요. 균형 바퀴를 좌우로 크게 흔들면 바퀴가 이 반 개씩 툭툭 가요.',
         add=[printed('wheel'), _string()]),
]

AFTER = [N.GUIDE['steps'][-1]]
