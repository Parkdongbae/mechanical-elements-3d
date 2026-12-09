# -*- coding: utf-8 -*-
"""302 균형 바퀴 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n302.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
세로 11칸 빔 둘(틀 앞 양옆)은 왼변·오른변 5번·15번(앞뒤로 뚫린 구멍)에 3칸 핀, 가로 11칸 빔 셋(5·10·15번 높이)은 그 앞.
고무줄 핀은 아랫변 5번, 발 핀은 아랫변 2번·10번(위아래로 뚫린 옆 구멍).
그림 자세: 균형 바퀴가 가운데(0°)를 지날 때 — 왕관 바퀴 각은 n302 의 계산 그대로(N.show_pose)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n302 as N

NO = 302
VIEW = dict(az=28, el=20)
BACK = dict(az=208, el=20)
F = N.FRAME
STUD = N.STUD
TH, PHI = N.show_pose()
CX, CZ = N.CC
YV = N.Y_V
BX, BZ = N.BAND_PIN
MESH = [('crown', 'flag')]          # V 팔레트 다리가 왕관 이에 닿아 있는 자세(겹침 0 은 n302 의 계산·입체 검사가 확인)

PRINTS = {
    'crown': dict(dat='mm507-302-crown-wheel.dat', title='MM507 302 Crown Wheel 11T (printed)', stl='302-crown-wheel.stl',
                  label='왕관 바퀴(이 11개)', icon='lego/print-302-crown-wheel.svg', make=lambda: mesh_of(N.crown_at(PHI))),
    'flag': dict(dat='mm507-302-v-pallet.dat', title='MM507 302 V Pallet (printed)', stl='302-v-pallet.stl',
                 label='V 팔레트(다리 A·B)', icon='lego/print-302-v-pallet.svg', make=lambda: mesh_of(N.flag_at(TH))),
    'bracket': dict(dat='mm507-302-verge-bracket.dat', title='MM507 302 Verge Bracket (298, printed)', stl='298-verge-bracket.stl',
                    label='축 받침(298 것)', icon='lego/print-298-verge-bracket.svg', make=lambda: mesh_of(N.bracket_at(0))),
}


def _y(a, b):
    return (a + b) / 2


def _rope():
    """끈(홈 바퀴에 감겨 왼쪽으로 내려옴) + 노랑 고무줄(매듭 → 아랫변 5번 앞 핀)"""
    r = 10.5                              # 홈 바퀴 홈 바닥쯤
    yd = _y(*N.Y_D6)
    knot = (CX - r, yd, N.KNOT_Z)
    wrap = [(CX + r * math.cos(math.radians(a)), yd, CZ + r * math.sin(math.radians(a))) for a in range(-60, 181, 15)]
    s = L.string(wrap + [knot], thick=1.2, color='갈색')
    band = L.band('band_yellow', [(knot, 0.6), (BX, -4.0, BZ)], normal='y', thick=1.2)
    return [s, band]


YC, YR = _y(*N.Y_COL), _y(*N.Y_ROW)

STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 맨 뒤 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 균형 바퀴 쪽으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='왼변·오른변 5번과 15번(앞뒤로 뚫린 구멍)에 3칸 핀(파랑) 네 개를 뒤에서 꽂아 앞으로 두 칸 나오게 해요.',
         add=[L.span('pin3', (x, -16.0, z), (x, 8.0, z)) for x in N.COLS_X for z in (N.ROWS_Z[0], N.ROWS_Z[2])]),
    dict(text='11칸 빔(자홍) 두 개를 틀 앞 왼쪽·오른쪽 끝에 세로로 대고, 1번·11번 구멍을 3칸 핀에 끼워요. 세로 빔 구멍은 아래부터 1~11번이에요.',
         add=[L.beam('beam11', (x, YC, N.COL_Z[0]), (x, YC, N.COL_Z[1]), hole='y') for x in N.COLS_X]),
    dict(text='다른 11칸 빔 두 개를 5번·15번 높이에 가로로 대고 1번·11번 구멍을 3칸 핀 앞 끝에 끼워요. 가로 빔·세로 빔·틀이 한 핀으로 묶여요.',
         add=[L.beam('beam11', (0, YR, z), (80, YR, z), hole='y') for z in (N.ROWS_Z[0], N.ROWS_Z[2])]),
    dict(text='세로 빔 6번 구멍(10번 높이) 두 곳에 핀(검정)을 꽂아 반이 앞으로 나오게 해요. 7칸 빔(하늘색)을 두 세로 빔 사이 같은 높이에 대고, 2번·6번 구멍에도 핀을 앞으로 반만 나오게 꽂아요.',
         add=[L.beam('beam7', (N.B7_X[0], YC, CZ), (N.B7_X[1], YC, CZ), hole='y')]
             + [L.span('pin', (x, -16.0, CZ), (x, 0.0, CZ)) for x in N.COLS_X + N.B7_PINS],
         view=dict(zoom=1.3, dy=0.05)),
    dict(text='마지막 11칸 빔을 10번 높이에 가로로 대고 네 핀에 끼워요. 빔 6번 구멍이 왕관 바퀴 축 자리예요(7칸 빔 4번 구멍과 겹침).',
         add=[L.beam('beam11', (0, YR, CZ), (80, YR, CZ), hole='y')]),
    dict(text='6칸 축(빨강)에 부시(연회색)를 끼우고, 틀 뒤 빈칸에서 7칸 빔 4번 → 가로 빔 6번 구멍 차례로 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (CX, _y(*N.Y_BB), CZ), '+y'), L.span('axle6', (CX, N.AX6_Y[0], CZ), (CX, N.AX6_Y[1], CZ))],
         view=BACK),
    dict(text='앞으로 나온 6칸 축에 홈 바퀴(검정) → 반 부시(노랑) → 부시(연회색) 차례로 끼워요.',
         add=[L.along('disc6', (CX, _y(*N.Y_D6), CZ), '+y'), L.along('half_bush', (CX, _y(*N.Y_HB), CZ), '+y'),
              L.along('bush', (CX, _y(*N.Y_SPB), CZ), '+y')],
         view=dict(zoom=1.5, dy=0.05)),
    dict(text='왕관 바퀴를 이가 앞을 보게 축 끝에 끼워요.',
         add=[printed('crown')]),
    dict(text='5번·15번 높이 가로 빔의 6·7번 구멍에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.span('pin', (x, -24.0, z), (x, -8.0, z)) for x in N.BR_PINS for z in N.BR_Y]),
    dict(text='축 받침 두 개(298 것)를 핀 두 개씩에 끼워 달아요. 받침 끝의 세로 구멍이 왕관 바퀴 앞, 6번 구멍 바로 앞에 와요.',
         add=[printed('bracket'), printed('bracket', shift=(0.0, 0.0, N.BR_Y[1] - N.BR_Y[0]))]),
    dict(text='12칸 축(빨강)을 위 받침 구멍에 위에서 내려 꽂으면서 V 팔레트를 위쪽 이 높이에 끼우고, 아래 받침 구멍까지 꽂아요. 두 다리가 뒤(왕관 이 쪽)를 보게 해요.',
         add=[L.span('axle12', (CX, YV, N.AX12_Z[0]), (CX, YV, N.AX12_Z[1])), printed('flag')]),
    dict(text='축 꼭대기에 작은 바퀴(균형 바퀴)를 끼워요. 바퀴가 위 받침에 얹혀요.',
         add=[L.along('wheel_small', (CX, YV, N.WHEEL_Z), '+z')]),
    dict(text='틀 아랫변 5번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요. 홈 바퀴에 끈을 감아(앞에서 볼 때 시계 방향, 끈이 왼쪽으로 내려오게) '
              '끝을 노랑 고무줄에 묶어 그 핀에 걸어요. 고무줄이 늘 왕관 바퀴를 반시계로 돌리려 해요. (그림은 왼쪽 앞에서 본 모습)',
         add=[L.pin_at(F, '아랫변', 5, '-y')] + _rope(), view=dict(az=-30, el=15)),
]

AFTER = [N.GUIDE['steps'][-1]]
