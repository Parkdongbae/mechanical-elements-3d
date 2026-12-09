# -*- coding: utf-8 -*-
"""305 외핀 추 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n305.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
기둥(15칸 빔)은 틀 아랫변·윗변 7번(앞뒤로 뚫린 구멍) 줄, 고무줄 핀은 윗변 11번, 발 핀은 아랫변 2번·10번(위아래로 뚫린 옆 구멍).
그림 자세: 진자가 가운데(ψ 0)를 지날 때 — 핀 각은 n305 의 계산 그대로(N.show_pose)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n305 as N

NO = 305
VIEW = dict(az=28, el=20)
BACK = dict(az=208, el=20)
F = N.FRAME
STUD = N.STUD
CX = N.COL_X
SX, SZ = N.SXY
OX, OZ = N.OXY
BX, BZ = N.BAND_PIN
PSI, PHI = N.show_pose()
MESH = [('plate', 'pin')]            # 외핀이 판 덩이 면에 닿아 있는 자세(겹침 0 은 n305 의 입체 검사가 확인)

PRINTS = {
    'plate': dict(dat='mm507-305-window-plate.dat', title='MM507 305 Window Pendulum Plate (printed)', stl='305-window-plate.stl',
                  label='창 뚫린 진자 판(팔레트 UR·LL)', icon='lego/print-305-window-plate.svg', make=lambda: mesh_of(N.plate_at(PSI))),
    'pulley': dict(dat='mm507-305-901-pulley-big.dat', title='MM507 305 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at(PHI))),
}


def _y(a, b):
    return (a + b) / 2


def _rope():
    """끈(도르래 오른쪽에서 위로, 틀 안 빈칸을 지나 고무줄 매듭까지) + 흰 고무줄(매듭 → 윗변 11번 뒤 핀)"""
    r = 16.0 - 1.7                       # 도르래 홈 바닥 반지름
    yg = _y(*N.Y_PUL)                    # 홈 가운데 y
    knot = (OX + r, 12.0, 90.0)
    wrap = [(OX + r * math.cos(math.radians(a)), yg, OZ + r * math.sin(math.radians(a))) for a in range(-150, 1, 15)]
    s = L.string(wrap + [(OX + r, yg, OZ + 10.0), knot], thick=1.2, color='갈색')
    band = L.band('band_white', [(knot, 0.6), (BX, 12.0, BZ)], normal='y', thick=1.2)
    return [s, band]


def _o_arm():
    """2칸 빔: 십자 구멍이 핀 축 O, 둥근 구멍이 외핀 자리"""
    px, pz = N.pin_o_at(PHI)
    y = _y(*N.Y_B2)
    return L.beam('beam2', (OX, y, OZ), (px, y, pz), hole='y')


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 진자 쪽으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 아랫변 7번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '아랫변', 7, '-y')], view=dict(zoom=1.6, dy=-0.3)),
    dict(text='15칸 빔(검정)의 1번 구멍을 그 핀에 끼워 세로로 세워요. 빔 구멍은 아래부터 1~15번이고, 빔 15번이 틀 윗변 7번과 겹쳐요. 빔 10번이 핀 축 O 자리예요.',
         add=[L.beam('beam15', (CX, -4, 0), (CX, -4, 112), hole='y')]),
    dict(text='4칸 축(검정)에 부시(연회색)를 끼우고, 틀 뒤 빈칸에서 901 큰 도르래 → 기둥 10번 구멍 차례로 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (OX, _y(*N.Y_BB), OZ), '+y'), printed('pulley'), L.span('axle4', (OX, N.AX4_Y[0], OZ), (OX, N.AX4_Y[1], OZ))],
         view=BACK),
    dict(text='앞으로 나온 4칸 축에 2칸 빔(하늘색)의 십자 구멍을 끼우고, 둥근 구멍에 핀(검정)을 앞으로 반만 나오게 꽂아요 — 이것이 외핀이에요.',
         add=[_o_arm(), L.tag(L.along('pin', (N.pin_o_at(PHI)[0], _y(*N.PIN_O_Y), N.pin_o_at(PHI)[1]), '+y'), 'pin')],
         view=dict(zoom=1.6, dy=0.1)),
    dict(text='6칸 축(빨강)을 뒤에서 틀 윗변 7번 → 기둥 15번 차례로 앞으로 꽂고, 앞으로 나온 축에 부시를 하나 끼워요.',
         add=[L.span('axle6', (SX, N.AX6_Y[0], SZ), (SX, N.AX6_Y[1], SZ)), L.along('bush', (SX, _y(*N.Y_SB), SZ), '+y')],
         view=dict(zoom=1.5, dy=0.3)),
    dict(text='진자 판을 외핀이 둥근 창 안에 들어가게 2칸 빔 앞에 대요. 판 위 귀가 6칸 축 바로 아래에 와요.',
         add=[printed('plate')]),
    dict(text='3칸 빔(노랑)의 1번 구멍을 6칸 축에 끼우고, 2번·3번 구멍을 판 위 귀의 두 구멍에 맞춰 핀(검정) 두 개를 앞에서 꽂아요. 축 앞 끝에 부시를 끼워 판이 매달리게 해요.',
         add=[L.beam('beam3_yellow', (SX, _y(*N.Y_B3), SZ), (SX, _y(*N.Y_B3), SZ - 2 * STUD), hole='y')]
             + [L.span('pin', (ex, N.PIN_E_Y[0], ez), (ex, N.PIN_E_Y[1], ez)) for ex, ez in N.ear_pins_at(PSI)]
             + [L.along('bush', (SX, _y(*N.Y_BF), SZ), '+y')],
         view=dict(zoom=1.4, dy=0.25)),
    dict(text='틀 윗변 11번(오른쪽 위 모서리, 앞뒤로 뚫린 구멍)에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈 한쪽을 도르래에 묶어 앞에서 볼 때 시계 방향으로 3바퀴 감고'
              '(끈이 도르래 오른쪽에서 위로), 다른 끝을 흰 고무줄에 묶어 그 핀에 걸어요. 고무줄이 늘 외핀을 반시계로 돌리려 해요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '윗변', 11, '+y')] + _rope(), view=BACK),
]

AFTER = ['판 아래 귀 구멍에 50 g 추를 걸어요. ' + N.GUIDE['steps'][-1]]
