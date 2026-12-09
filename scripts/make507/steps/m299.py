# -*- coding: utf-8 -*-
"""299 옛 시계 탈진기(날개형) — 298 과 같은 장치·같은 조립. 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n299.py 를 그대로 읽어 쓴다(틀 좌표: x 오른쪽, y 뒤, z 위, 세운 11×15 틀 [y 0, 8]).

설계(n299 = n298, 302 와 같은 틀 짜임): 틀 앞 양옆에 세로 11칸 빔 둘(5~15번 높이), 그 앞에 가로 11칸 빔 셋(5·10·15번 높이).
5·15번 높이는 3칸 핀이 가로 빔·세로 빔·틀(왼변·오른변 5·15번)을 꿰고, 10번 높이 가로 빔은 핀으로 세로 빔에, 그 뒤 7칸 빔을 핀 둘로 겹친다.
왕관 축(6칸) = 10번 높이 가로 빔 6번. 버지 받침 둘 = 5·15번 높이 가로 빔 6·7번(같은 층). 아랫변 2번·10번에 발.
그림 자세: 계산한 움직임 가운데쯤(N.show_pose())."""
import numpy as np

import ldraw as L
from ldraw import printed, mesh_of

import n299 as N

NO = 299
VIEW = dict(az=28, el=22)
F = N.FRAME
TH, PHI = N.show_pose()
CX, CZ = N.CC
YC, YR = sum(N.Y_COL) / 2, sum(N.Y_ROW) / 2


def _rz(deg):
    return np.array(N._rz(deg), float)


# 아래 깃발 = 위 깃발 조각을 다른 자세로: 위 = R1·Rz(th)·제 + t1, 아래 = R2·Rz(−th)·제 + t2 → 아래 = R2·Rz(−2th)·R1ᵀ·(위 − t1) + t2
R1, R2 = np.diag([1.0, -1.0, -1.0]), np.diag([-1.0, -1.0, 1.0])
T1 = np.array([CX, N.Y_V, N.Y_FLAG[0] + N.FLAG_L / 2])
T2 = np.array([CX, N.Y_V, N.Y_FLAG[1] - N.FLAG_L / 2])
R_BOT = R2 @ _rz(-2 * TH) @ R1.T

PRINTS = {
    'crown': dict(dat='mm507-299-crown-wheel.dat', title='MM507 299 Crown Wheel (printed)', stl='298-crown-wheel.stl',
                  label='왕관 바퀴(이 15개)', icon='lego/print-298-crown-wheel.svg', make=lambda: mesh_of(N.crown_at(PHI))),
    'flag': dict(dat='mm507-299-verge-flag.dat', title='MM507 299 Verge Flag Pallet (printed)', stl='298-verge-flag.stl',
                 label='깃발 팔레트(같은 것 2개)', icon='lego/print-298-verge-flag.svg', make=lambda: mesh_of(N.flag_top_at(TH))),
    'bracket': dict(dat='mm507-299-verge-bracket.dat', title='MM507 299 Verge Bracket (printed)', stl='298-verge-bracket.stl',
                    label='버지 받침(같은 것 2개)', icon='lego/print-298-verge-bracket.svg', make=lambda: mesh_of(N.bracket_at(0))),
}


def _string():
    """끈: 홈 바퀴에 앞에서 볼 때 시계 방향으로 감기고 왼쪽으로 내려와 책상 밖으로 늘어짐"""
    r = N.STRING_R
    pts = [(CX - r, N.STRING_Y, -40.0)]
    pts += [(CX + r * np.cos(a), N.STRING_Y, CZ + r * np.sin(a)) for a in np.radians(np.arange(180, -151, -15))]
    return L.nofit(L.string(pts, thick=1.2, color='갈색'))


STEPS = [
    dict(text='298 과 똑같이 만들어요(298 을 만들었다면 그대로 써요). 11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변 구멍은 아래부터 1~15번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 가운데(넷째) 구멍을 아래로 나온 두 핀에 끼워 발로 써요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='왼변·오른변의 5번과 15번(앞뒤로 뚫린 구멍)에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 해요.',
         add=[L.pin_at(F, side, n, '-y', key='pin3', depth=8.0) for side in ('왼변', '오른변') for n in (5, 15)]),
    dict(text='11칸 빔(자홍) 두 개를 틀 앞 왼쪽·오른쪽 끝에 세로로 대고, 1번·11번 구멍을 3칸 핀에 끼워요(5~15번 높이). 세로 빔 구멍은 아래부터 1~11번이에요.',
         add=[L.beam('beam11', (x, YC, N.COL_Z[0]), (x, YC, N.COL_Z[1]), hole='y') for x in N.COLS_X]),
    dict(text='다른 11칸 빔 두 개를 5번 높이와 15번 높이에 가로로 대고, 1번·11번 구멍을 앞으로 나온 3칸 핀 끝에 끼워요. 가로 빔 구멍은 왼쪽부터 1~11번이에요.',
         add=[L.beam('beam11', (0.0, YR, z), (80.0, YR, z), hole='y') for z in (N.ROWS_Z[0], N.ROWS_Z[2])]),
    dict(text='두 세로 빔의 6번 구멍(10번 높이)에 핀(검정)을 앞에서 꽂아 반 나오게 하고, 마지막 11칸 빔을 10번 높이에 가로로 대어 끼워요.',
         add=[L.along('pin', (x, -8.0, CZ), '-y') for x in N.COLS_X] + [L.beam('beam11', (0.0, YR, CZ), (80.0, YR, CZ), hole='y')]),
    dict(text='10번 높이 가로 빔 뒤(두 세로 빔 사이)에 7칸 빔(하늘색)을 대고, 가로 빔 3번·9번 구멍으로 핀(검정) 두 개를 앞에서 꽂아 묶어요. 7칸 빔 4번 구멍이 가로 빔 6번 구멍 바로 뒤에 와요. '
              '(그림은 뒤에서 본 모습)',
         add=[L.beam('beam7', (N.B7_X[0], YC, CZ), (N.B7_X[1], YC, CZ), hole='y')] + [L.along('pin', (x, -8.0, CZ), '+y') for x in N.B7_PINS],
         view=dict(az=208, el=22)),
    dict(text='6칸 축(빨강)에 부시(연회색)를 끼워 뒤 끝과 맞추고, 틀 뒤 빈칸에서 7칸 빔 → 가로 빔 6번 구멍으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle6', (CX, N.AX6_Y[0], CZ), (CX, N.AX6_Y[1], CZ)), L.along('bush', (CX, sum(N.Y_BB) / 2, CZ), '+y')],
         view=dict(az=208, el=22)),
    dict(text='앞으로 나온 6칸 축에 홈 바퀴(검정) → 반 부시(노랑)를 끼워요.',
         add=[L.along('disc6', (CX, sum(N.Y_D6) / 2, CZ), '-y'), L.along('half_bush', (CX, sum(N.Y_HB) / 2, CZ), '-y')],
         view=dict(zoom=1.6, dy=0.05)),
    dict(text='부시(연회색)를 하나 더 끼우고, 왕관 바퀴를 이가 앞을 보게 끼워요.',
         add=[L.along('bush', (CX, sum(N.Y_SPB) / 2, CZ), '-y'), printed('crown')]),
    dict(text='5번·15번 높이 가로 빔의 6번·7번 구멍에 핀(검정)을 꽂아 앞으로 반 나오게 하고, 버지 받침 두 개를 세로 구멍이 앞쪽 끝·6번 구멍 쪽에 오게 끼워요.',
         add=[L.along('pin', (x, -16.0, z), '-y') for z in N.BR_Y for x in N.BR_PINS]
             + [printed('bracket'), printed('bracket', shift=(0.0, 0.0, N.BR_Y[1] - N.BR_Y[0]))]),
    dict(text='12칸 축(빨강, 버지)을 위 받침 구멍에 위에서 내려 꽂으면서 위 깃발 → (가운데 빈 곳) → 아래 깃발을 끼우고 아래 받침 구멍까지 꽂아요. '
              '두 깃발은 같은 조각이에요. 아래 깃발은 위아래를 뒤집어 끼워, 위 깃발은 왼쪽 아래, 아래 깃발은 오른쪽 아래를 보게(서로 90°) 해요.',
         add=[L.span('axle12', (CX, N.Y_V, N.AX12_Z[0]), (CX, N.Y_V, N.AX12_Z[1])),
              printed('flag'), printed('flag', turn_to=R_BOT, about=tuple(T1), shift=tuple(T2 - T1))],
         view=dict(az=48, el=18)),
    dict(text='버지 꼭대기에 작은 바퀴(균형 바퀴)를 끼워 위 받침에 얹어요. 홈 바퀴에 끈을 묶어 앞에서 볼 때 시계 방향으로 감고(끈이 왼쪽으로 내려오게) 50 g 추를 걸어요. '
              '앞 발을 책상 모서리 밖으로 내밀어 끈이 책상 밖으로 늘어지게 하고 발 뒤쪽을 책으로 눌러 둬요. 균형 바퀴(날개)를 살짝 돌려 주고 위에서 내려다보면, 한 깃발이 위쪽 이 사이로 들어갈 때 다른 깃발은 아래쪽 이에서 빠져나와요.',
         add=[L.along('wheel_small', (CX, N.Y_V, N.WHEEL_Z), '+z'), _string()]),
]

AFTER = [N.GUIDE['steps'][-1]]
