# -*- coding: utf-8 -*-
"""304 핀 바퀴 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n304.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
가로 빔은 왼변·오른변 9번, 닻 축은 윗변 11번, 고무줄 핀은 윗변 3번(모두 앞뒤로 뚫린 구멍), 발 핀은 아랫변 2번·10번(위아래로 뚫린 옆 구멍).
그림 자세: 진자가 가운데(ψ 0)를 지날 때 — 바퀴 각은 n304 의 계산 그대로(N.show_pose)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n304 as N

NO = 304
VIEW = dict(az=28, el=20)
BACK = dict(az=208, el=20)
F = N.FRAME
STUD = N.STUD
PSI, PHI = N.show_pose()
FX, FZ = N.FXY
WX, WZ = N.WXZ
BX, BZ = N.BAND_PIN
MESH = [('wheel', 'anchor'), ('anchor', 'pin')]     # 팔레트가 핀(B 반쪽 핀·A 레고 핀)에 닿아 있는 자세(겹침 0 은 n304 의 입체 검사가 확인)

PRINTS = {
    'wheel': dict(dat='mm507-304-pin-wheel.dat', title='MM507 304 Pin Wheel (printed)', stl='304-pin-wheel.stl',
                  label='핀 바퀴(B 반쪽 핀 6 + A 핀 구멍 6)', icon='lego/print-304-pin-wheel.svg', make=lambda: mesh_of(N.wheel_at(PHI))),
    'anchor': dict(dat='mm507-304-anchor.dat', title='MM507 304 Anchor (printed)', stl='304-anchor.stl',
                   label='닻(위 팔레트 U·아래 팔레트 L)', icon='lego/print-304-anchor.svg', make=lambda: mesh_of(N.anchor_at(PSI))),
    'pulley': dict(dat='mm507-304-901-pulley-big.dat', title='MM507 304 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at(PHI))),
}


def _y(a, b):
    return (a + b) / 2


def _rope():
    """끈(도르래 왼쪽에서 위로, 틀 안 빈칸을 지나 고무줄 매듭까지) + 노랑 고무줄(매듭 → 윗변 3번 뒤 핀)"""
    r = 16.0 - 1.7                       # 도르래 홈 바닥 반지름
    yg = _y(*N.Y_PUL)                    # 홈 가운데 y
    knot = (WX - r, 10.0, 90.0)
    wrap = [(WX + r * math.cos(math.radians(a)), yg, WZ + r * math.sin(math.radians(a))) for a in range(330, 179, -15)]
    s = L.string(wrap + [(WX - r, yg, WZ + 10.0), knot], thick=1.2, color='갈색')
    band = L.band('band_yellow', [(knot, 0.6), (BX, 12.0, BZ)], normal='y', thick=1.2)
    return [s, band]


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. '
              '홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 맨 뒤 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 진자 쪽으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='왼변·오른변 9번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 하고, 11칸 빔(자홍)의 1번·11번 구멍을 두 핀에 끼워 가로로 대요. 빔 6번이 바퀴 축 자리예요.',
         add=[L.pin_at(F, '왼변', 9, '-y'), L.pin_at(F, '오른변', 9, '-y'),
              L.beam('beam11', (0, _y(*N.Y_BM), N.BEAM_Z), (80, _y(*N.Y_BM), N.BEAM_Z), hole='y')]),
    dict(text='4칸 축(검정)에 부시(연회색)를 끼우고, 틀 뒤 빈칸에서 901 큰 도르래 → 가로 빔 6번 구멍 차례로 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (WX, _y(*N.Y_BB), WZ), '+y'), printed('pulley'), L.span('axle4', (WX, N.AX4_Y[0], WZ), (WX, N.AX4_Y[1], WZ))],
         view=BACK),
    dict(text='앞으로 나온 4칸 축에 핀 바퀴를 끼워요. B 반쪽 핀(주황)이 앞을 보고, 반쪽 핀의 평평한 면이 반시계 쪽을 보게 해요.',
         add=[printed('wheel')]),
    dict(text='핀 바퀴의 구멍 6개에 핀(검정)을 앞으로 반만 나오게 꽂아요(A 둥근 핀). 망가지면 이 핀만 갈아 끼우면 돼요.',
         add=[L.tag(L.along('pin', (x, N.Y_DISC[1] - STUD, z), '+y'), 'pin') for x, z in N.a_pins_at(PHI)],
         view=dict(zoom=1.4, dx=-0.15, dy=0.1)),
    dict(text='8칸 축(검정)을 뒤에서 틀 윗변 11번(오른쪽 위 모서리) 구멍으로 앞으로 꽂고, 앞으로 나온 쪽에 부시 3개 → 반 부시(노랑)를 차례로 끼워요.',
         add=[L.span('axle8', (FX, N.AX8_Y[0], FZ), (FX, N.AX8_Y[1], FZ))]
             + [L.along('bush', (FX, _y(N.Y_SP[j], N.Y_SP[j + 1]), FZ), '+y') for j in range(3)]
             + [L.along('half_bush', (FX, _y(N.Y_SP[3], N.Y_SP[4]), FZ), '+y')],
         view=dict(zoom=1.4, dx=0.25, dy=0.3)),
    dict(text='닻을 팔 층이 앞, 두 팔레트가 뒤(바퀴 쪽)를 보게 8칸 축에 끼워요. 위 팔레트 U 는 핀 길 오른쪽에서, 아래 팔레트 L 은 왼쪽에서 핀 사이로 들어가요.',
         add=[printed('anchor')]),
    dict(text='9칸 빔(검정)의 1번 구멍을 닻 축에 끼워 아래로 늘어뜨리고, 2번 구멍에 핀(검정)을 앞에서 꽂아 닻의 둥근 구멍까지 묶어 진자로 해요. 축 앞 끝에 부시를 끼워요.',
         add=[L.beam('beam9', (FX, _y(*N.Y_B9), FZ), (FX, _y(*N.Y_B9), FZ - 8 * STUD), hole='y'),
              L.span('pin', (FX, N.Y_B9[0], FZ - STUD), (FX, N.Y_ARM[1], FZ - STUD)),
              L.along('bush', (FX, _y(*N.Y_BF), FZ), '+y')]),
    dict(text='틀 윗변 3번(앞뒤로 뚫린 구멍)에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈 한쪽을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), '
              '다른 끝을 노랑 고무줄에 묶어 그 핀에 걸어요. 고무줄이 늘 바퀴를 시계 방향으로 돌리려 해요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '윗변', 3, '+y')] + _rope(), view=BACK),
]

AFTER = ['9칸 빔 9번 구멍(맨 아래)에 50 g 추를 걸어요. ' + N.GUIDE['steps'][-1]]
