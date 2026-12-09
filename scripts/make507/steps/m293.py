# -*- coding: utf-8 -*-
"""293 이중(듀플렉스) 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n293.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
세로 15칸 빔 = 틀 아랫변·윗변 5번(7번 구멍 = 바퀴 축 W, 14번 = 밸런스 축 A), L 빔(2×4) = 윗변 9번·11번(짧은 팔 구멍 = 진자 축 P),
고무줄 핀 = 윗변 1번(모두 앞뒤로 뚫린 구멍), 발 핀 = 아랫변 2번·10번(위아래로 뚫린 옆 구멍).
그림 자세: 밸런스가 가운데에 가장 가까울 때(N.show_pose), 진자 각 = −밸런스 각 / 3."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n293 as N

NO = 293
VIEW = dict(az=28, el=20)
F = N.FRAME
AX, AZ = N.AXY
PX, PZ = N.PXY
WX, WZ = N.WX, N.WZ
CX = N.COL_X
PSI, PHI = N.show_pose()
PEND = -PSI / N.GEAR
STUD = N.STUD
BACK = dict(az=208, el=20)
MESH = [('gear12', 'gear36'), ('wheel', 'roller'), ('wheel', 'pallet')]   # 기어 물림, 잠금 이·왕관 이가 롤러·팔레트에 닿는 자세(n293 입체 검사로 겹침 0)

PRINTS = {
    'wheel': dict(dat='mm507-293-duplex-wheel.dat', title='MM507 293 Duplex Wheel (printed)', stl='293-duplex-wheel.stl',
                  label='이중 바퀴(잠금 이 8 + 왕관 이 8)', icon='lego/print-293-duplex-wheel.svg', make=lambda: mesh_of(N.wheel_at(PHI))),
    'roller': dict(dat='mm507-293-roller.dat', title='MM507 293 Roller (printed)', stl='293-roller.stl',
                   label='롤러(홈 하나)', icon='lego/print-293-roller.svg', make=lambda: mesh_of(N.roller_at(PSI))),
    'pallet': dict(dat='mm507-293-pallet-b.dat', title='MM507 293 Impulse Pallet B (printed)', stl='293-pallet-b.stl',
                   label='충격 팔레트 B', icon='lego/print-293-pallet-b.svg', make=lambda: mesh_of(N.pallet_at(PSI))),
    'pulley': dict(dat='mm507-293-901-pulley-big.dat', title='MM507 293 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at(PHI))),
}


def _y(a, b):
    return (a + b) / 2


def _rope():
    """끈(도르래 왼쪽에서 위로, 틀 안 빈칸) + 노랑 고무줄(매듭 → 윗변 1번 뒤 핀)"""
    r = 16.0 - 1.7
    yg = _y(*N.Y_PUL)
    knot = (WX - r, 12.0, 90.0)
    wrap = [(WX + r * math.cos(math.radians(a)), yg, WZ + r * math.sin(math.radians(a))) for a in range(330, 179, -15)]
    s = L.string(wrap + [(WX - r, yg, WZ + 10.0), knot], thick=1.2, color='갈색')
    band = L.band('band_yellow', [(knot, 0.6), (0.0, 12.0, 112.0)], normal='y', thick=1.2)
    return [s, band]


def _hang(key, n, y):
    c, s = math.cos(math.radians(PEND)), math.sin(math.radians(PEND))
    return L.beam(key, (PX, y, PZ), (PX + (n - 1) * STUD * s, y, PZ - (n - 1) * STUD * c), hole='y')


_c, _s = math.cos(math.radians(PEND)), math.sin(math.radians(PEND))
HOLE2 = (PX + STUD * _s, PZ - STUD * _c)       # 2칸 빔·7칸 빔 둘째 구멍

STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞으로 길게 눕혀, 맨 뒤 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 추가 앞에 매달려도 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 아랫변 5번·윗변 5번·윗변 9번·윗변 11번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '아랫변', 5, '-y'), L.pin_at(F, '윗변', 5, '-y')] + [L.pin_at(F, '윗변', n, '-y') for n in N.L_PINS]),
    dict(text='15칸 빔(검정)을 세로로 세워 1번·15번 구멍을 아랫변 5번·윗변 5번 핀에 끼워요(빔 구멍은 아래부터 1~15번). '
              'L 빔(노랑, 2×4)은 긴 팔을 윗변에 대고 끝 구멍과 셋째 구멍을 윗변 11번·9번 핀에 끼워, 짧은 팔이 아래로 오게 해요.',
         add=[L.beam('beam15', (CX, -4, 0), (CX, -4, 112), hole='y'),
              L.place('lbeam_yellow', (N.L_END[0], -4, N.L_END[1]), z_to='-x', y_to='-y', x_to='-z')]),
    dict(text='4칸 축(검정)에 부시(연회색) → 901 큰 도르래를 끼우고, 틀 뒤 빈칸에서 세로 빔 7번 구멍에 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (WX, _y(*N.Y_BW), WZ), '+y'), printed('pulley'), L.span('axle4', (WX, N.AXW_Y[0], WZ), (WX, N.AXW_Y[1], WZ))],
         view=BACK),
    dict(text='앞으로 나온 축에 이중 바퀴를 왕관 이가 앞을 보게 끼워요. 잠금 이 끝이 시계 방향으로 앞서게(앞에서 볼 때) 끼워요.',
         add=[printed('wheel')]),
    dict(text='6칸 축(빨강)에 부시를 끼우고 뒤에서 세로 빔 14번에 꽂아요. 8칸 축(검정)에도 부시를 끼우고 뒤에서 L 빔 짧은 팔 구멍에 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (AX, _y(*N.Y_BACK), AZ), '+y'), L.span('axle6', (AX, N.AXA_Y[0], AZ), (AX, N.AXA_Y[1], AZ)),
              L.along('bush', (PX, _y(*N.Y_BACK), PZ), '+y'), L.span('axle8', (PX, N.AXP_Y[0], PZ), (PX, N.AXP_Y[1], PZ))], view=BACK),
    dict(text='6칸 축에 롤러(홈이 아래)를 끼워요. 잠금 이 끝 하나가 롤러 테에 얹혀요.',
         add=[printed('roller')], view=dict(zoom=1.5, dx=0.1, dy=0.25)),
    dict(text='이어서 팔레트 B 를 왼쪽 아래를 보게 끼우고, 8칸 축에는 부시 2개를 끼워요.',
         add=[printed('pallet')] + [L.along('bush', (PX, _y(*b), PZ), '+y') for b in N.Y_PB], view=dict(zoom=1.5, dx=0.1, dy=0.25)),
    dict(text='6칸 축에 12이 기어(검정), 8칸 축에 36이 기어(검정)를 끼워 서로 맞물리게 하고, 6칸 축 앞 끝에 부시를 끼워요.',
         add=[L.tag(L.along('gear12', (AX, _y(*N.Y_G), AZ), '+y'), 'gear12'), L.tag(L.along('gear36', (PX, _y(*N.Y_G), PZ), '+y'), 'gear36'),
              L.along('bush', (AX, _y(*N.Y_AF), AZ), '+y')], view=dict(zoom=1.5, dx=0.1, dy=0.25)),
    dict(text='8칸 축에 2칸 빔(하늘색)을 십자 구멍이 축에 오게, 이어서 7칸 빔(하늘색)을 1번 구멍이 축에 오게 끼워 아래로 늘어뜨려요.',
         add=[_hang('beam2', 2, _y(*N.Y_B2)), _hang('beam7', 7, _y(*N.Y_B7))]),
    dict(text='2칸 빔과 7칸 빔의 둘째 구멍을 핀(검정)으로 잇고, 8칸 축 앞 끝에 부시를 끼워요. 진자가 흔들리면 36이 기어가 12이 기어를 세 배로 돌려요.',
         add=[L.span('pin', (HOLE2[0], N.Y_B2[0], HOLE2[1]), (HOLE2[0], N.Y_B7[1], HOLE2[1])), L.along('bush', (PX, _y(*N.Y_PF), PZ), '+y')],
         view=dict(zoom=1.5, dx=0.0, dy=0.3)),
    dict(text='틀 윗변 1번(앞뒤로 뚫린 구멍)에 핀을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), '
              '끝을 노랑 고무줄에 묶어 그 핀에 걸어요. 고무줄이 늘 바퀴를 시계 방향으로 돌리려 해요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '윗변', 1, '+y')] + _rope(), view=BACK),
]

AFTER = ['7칸 빔 7번 구멍(맨 아래)에 50 g 추를 걸어요. ' + N.GUIDE['steps'][-1]]
