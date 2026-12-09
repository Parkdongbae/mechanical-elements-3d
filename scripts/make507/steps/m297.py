# -*- coding: utf-8 -*-
"""297 랜턴 바퀴 탈진기 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n297.py 를 그대로 읽어 쓴다(틀 좌표: x 오른쪽, y 뒤, z 위, 세운 11×15 틀 앞면 y 0, 앞모습 (x, y, 앞 z) → N.W).

설계(n297): 세운 11×15 틀(긴 변이 세로)의 아랫변 3번·윗변 3번(앞뒤로 뚫린 구멍)에 3칸 핀을 꽂아 15칸 빔 둘을 틀 앞·뒤에 세로로 단다.
바퀴 축(6칸) = 세로 빔 8번. 진자 축(7칸) = 윗변 7번 + 윗변 앞 7칸 빔(윗변 5번·11번에 핀) 3번.
아랫변 4번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 둘을 발로 눕힌다(끈이 바퀴 왼쪽으로 내려와 왼쪽 발을 비켜 둠).
그림 자세: 계산한 움직임 가운데 하나(N.pose())."""
import numpy as np

import ldraw as L
from ldraw import printed, mesh_of
from shapely.geometry import Point
from shapely import affinity

import n297 as N

NO = 297
VIEW = dict(az=28, el=22)
F = N.FRAME
W = N.W
BX = N.BEAM_X
PSI, PHI = N.pose()


def rp(q):
    """진자와 함께 도는 점(앞모습)"""
    return affinity.rotate(Point(*q), PSI, origin=N.PV).coords[0]


BOB = rp((N.PV[0], N.BOB_Y))

PRINTS = {
    'wheel': dict(dat='mm507-297-pin-wheel.dat', title='MM507 297 Pin Wheel Disc (printed)', stl='297-pin-wheel.stl',
                  label='핀 바퀴 원판(핀 구멍 8 + 끈 감는 북)', icon='lego/print-297-pin-wheel.svg', make=lambda: mesh_of(N.wheel_world(PHI))),
    'arm': dict(dat='mm507-297-pallet-arm.dat', title='MM507 297 Pallet Arm (printed)', stl='297-pallet-arm.stl',
                label='팔레트 팔(바깥 B·안쪽 C)', icon='lego/print-297-pallet-arm.svg', make=lambda: mesh_of(N.arm_world(PSI))),
}
HOOK = []


def _string():
    """끈: 북(반지름 6)에 앞에서 볼 때 시계 방향으로 감기고 왼쪽으로 내려와 책상 밖으로 늘어짐"""
    r = N.DRUM_R + 0.6
    cx, cy = N.WC
    pts = [W(cx - r, -40.0, N.STRING_Z)]
    pts += [W(cx + r * np.cos(a), cy + r * np.sin(a), N.STRING_Z) for a in np.radians(np.arange(180, -151, -15))]
    return L.nofit(L.string(pts, thick=1.2, color='갈색'))


def _mid(z):
    return (z[1] + z[2]) / 2


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. '
              '아랫변 4번·10번에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 가운데(넷째) 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞뒤로 세 칸씩 나와 틀이 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='아랫변 3번과 윗변 3번(앞뒤로 뚫린 구멍)에 3칸 핀(파랑)을 꽂아 앞뒤로 한 칸씩 나오게 해요.',
         add=[L.pin_at(F, side, N.BEAM_N, '-y', key='pin3', depth=0.0) for side in ('아랫변', '윗변')]),
    dict(text='15칸 빔(검정)을 틀 뒤에 세로로 대고 1번·15번 구멍을 뒤로 나온 두 핀 끝에 끼워요. 세로 빔 구멍은 아래부터 1~15번이에요. (그림은 뒤에서 본 모습)',
         add=[L.beam('beam15', (BX, sum(N.BEAM_BACK) / 2, N.BEAM_Z[0]), (BX, sum(N.BEAM_BACK) / 2, N.BEAM_Z[1]), hole='y')],
         view=dict(az=208, el=22)),
    dict(text='다른 15칸 빔(검정)을 틀 앞에 세로로 대고 1번·15번 구멍을 앞으로 나온 두 핀 끝에 끼워요.',
         add=[L.beam('beam15', (BX, sum(N.BEAM_FRONT) / 2, N.BEAM_Z[0]), (BX, sum(N.BEAM_FRONT) / 2, N.BEAM_Z[1]), hole='y')]),
    dict(text='윗변 5번·11번(앞뒤로 뚫린 구멍)에 핀(검정)을 꽂아 앞으로 반 나오게 하고, 7칸 빔(하늘색)의 1번·7번 구멍을 끼워 윗변 앞에 대요. 이 빔 3번 구멍이 윗변 7번 바로 앞에 와요.',
         add=[L.pin_at(F, '윗변', n, '-y') for n in (5, 11)]
             + [L.beam('beam7', W(N.TOP_BEAM[0], 112.0, N.FR_T / 2), W(N.TOP_BEAM[1], 112.0, N.FR_T / 2), hole='y')]),
    dict(text='6칸 축(빨강, 바퀴 축)에 부시(연회색)를 끼워 뒤 끝과 맞추고, 뒤에서 뒤 빔 → (틀 빈칸) → 앞 빔의 8번 구멍으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle6', W(*N.WC, N.AX_WC[1]), W(*N.WC, N.AX_WC[2])), L.along('bush', W(*N.WC, _mid(N.WC_BACK)), '+y')],
         view=dict(az=208, el=22)),
    dict(text='핀 바퀴 원판을 북이 빔 쪽(뒤)을 보게 6칸 축에 끼워요.',
         add=[printed('wheel')]),
    dict(text='원판의 둥근 구멍 8개에 핀(검정)을 앞면에서 꽂아 반쯤 앞으로 나오게 해요. 이 핀 8개가 랜턴 바퀴예요.',
         add=[L.along('pin', W(*N.pin_c(PHI + N.PITCH * k), sum(N.Z_WPIN) / 2), '+y') for k in range(N.NPIN)],
         view=dict(zoom=1.5, dx=0.12, dy=0.05)),
    dict(text='7칸 축(노랑, 진자 축)을 뒤에서 윗변 7번 → 윗변 앞 7칸 빔 3번 구멍으로 꽂아 앞으로 다섯 칸 나오게 해요.',
         add=[L.span('axle7', W(*N.PV, N.AX_PV[1]), W(*N.PV, N.AX_PV[2]))]),
    dict(text='앞으로 나온 7칸 축에 부시(연회색) 3개를 끼워요.',
         add=[L.along('bush', W(*N.PV, (z0 + z1) / 2), '+y') for _, z0, z1 in N.PV_BUSH], view=dict(zoom=1.5, dy=0.25)),
    dict(text='팔레트 팔을 팔레트가 뒤(바퀴 쪽)를 보게 7칸 축에 끼워요. 팔레트 B(바깥)와 C(안쪽)가 3시 쪽 핀 사이로 들어가요. (그림은 오른쪽 옆에서 본 모습)',
         add=[printed('arm')], view=dict(az=80, el=18, zoom=1.2, dy=0.12)),
    dict(text='11칸 빔(자홍, 진자)을 팔 앞에 대고 1번 구멍을 7칸 축에 끼운 뒤, 3번·5번 구멍을 팔의 둥근 구멍 둘에 핀(검정)으로 꽂아요.',
         add=[L.beam('beam11', W(*N.PV, sum(N.Z_PEND) / 2), W(*rp((N.PV[0], N.PV[1] - 10 * N.STUD)), sum(N.Z_PEND) / 2), hole='y')]
             + [L.along('pin', W(*rp(q), sum(N.Z_APIN) / 2), '+y') for q in N.ARM_HOLES]),
    dict(text='진자 빔 11번 구멍에 4칸 축(검정)을 꽂고, 앞에 작은 바퀴(추)를 끼워요.',
         add=[L.span('axle4', W(*BOB, N.AX_BOB[1]), W(*BOB, N.AX_BOB[2])), L.along('wheel_small', W(*BOB, sum(N.Z_BOB) / 2), '-y')]),
    dict(text='4칸 축 끝에 부시(연회색)를 끼워 막아요. 북에 끈을 묶어 앞에서 볼 때 시계 방향으로 감아(끈이 북 왼쪽으로 내려오게) 50 g 고리 추를 걸어요. '
              '앞 발을 책상 모서리 밖으로 내밀어 끈과 추가 책상 밖으로 늘어지게 하고 발 뒤쪽을 책으로 눌러 둬요. 진자를 옆으로 조금 당겼다 놓으면 한 번 흔들릴 때마다 바퀴가 핀 반 칸씩 툭툭 가요.',
         add=[L.along('bush', W(*BOB, _mid(N.BOB_BUSH)), '+y'), _string()]),
]

AFTER = [N.GUIDE['steps'][-1]]
