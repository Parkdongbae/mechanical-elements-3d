# -*- coding: utf-8 -*-
"""303 정지(데드비트) 추 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n303.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
기둥(15칸 빔)은 틀 아랫변·윗변 7번(앞뒤로 뚫린 구멍) 줄, 고무줄 핀은 윗변 3번, 발 핀은 아랫변 2번·10번(위아래로 뚫린 옆 구멍).
그림 자세: 진자가 가운데(ψ 0)를 지날 때 — 바퀴 각은 n303 의 계산 그대로(N.show_pose)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n303 as N

NO = 303
VIEW = dict(az=28, el=20)
F = N.FRAME
CX, AZ, WZ = N.COL_X, N.AXY[1], N.WZ
PSI, PHI = N.show_pose()
BX, BZ = N.BAND_PIN
STUD = N.STUD
BACK = dict(az=208, el=20)
MESH = [('wheel', 'anchor')]        # 닻 팔레트가 바퀴 이끝에 닿아 있는 자세(겹침 0 은 n303 의 입체 검사가 확인)

PRINTS = {
    'wheel': dict(dat='mm507-303-escape-wheel.dat', title='MM507 303 Escape Wheel (printed)', stl='303-escape-wheel.stl',
                  label='탈진 바퀴(이 18, 시계 방향)', icon='lego/print-303-escape-wheel.svg', make=lambda: mesh_of(N.wheel_at(PHI))),
    'anchor': dict(dat='mm507-303-anchor.dat', title='MM507 303 Deadbeat Anchor (printed)', stl='303-anchor.stl',
                   label='닻(팔레트 D·E)', icon='lego/print-303-anchor.svg', make=lambda: mesh_of(N.anchor_at(PSI))),
    'crutch': dict(dat='mm507-303-crutch.dat', title='MM507 303 Crutch with Fork (printed)', stl='303-crutch.stl',
                   label='목발(끝에 포크)', icon='lego/print-303-crutch.svg', make=lambda: mesh_of(N.crutch_at(PSI))),
    'pulley': dict(dat='mm507-303-901-pulley-big.dat', title='MM507 303 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at(PHI))),
}


def _y(a, b):
    return (a + b) / 2


def _rope():
    """끈(도르래 왼쪽에서 위로, 틀 안 빈칸을 지나 고무줄 매듭까지) + 노랑 고무줄(매듭 → 윗변 3번 뒤 핀)"""
    r = 16.0 - 1.7                       # 도르래 홈 바닥 반지름
    yg = _y(*N.Y_PUL)                    # 홈 가운데 y
    knot = (CX - r, 12.0, 86.0)
    wrap = [(CX + r * math.cos(math.radians(a)), yg, WZ + r * math.sin(math.radians(a))) for a in range(330, 179, -15)]
    s = L.string(wrap + [(CX - r, yg, WZ + 10.0), knot], thick=1.2, color='갈색')
    band = L.band('band_yellow', [(knot, 0.6), (BX, 12.0, BZ)], normal='y', thick=1.2)
    return [s, band]


def _pend(key, n, y):
    return L.beam(key, (CX, y, AZ), (CX, y, AZ - (n - 1) * STUD), hole='y')


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 진자 쪽으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 아랫변 7번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '아랫변', 7, '-y')], view=dict(zoom=1.6, dy=-0.3)),
    dict(text='15칸 빔(검정)의 1번 구멍을 그 핀에 끼워 세로로 세워요. 빔 구멍은 아래부터 1~15번이고, 빔 15번이 틀 윗변 7번과 겹쳐요.',
         add=[L.beam('beam15', (CX, -4, 0), (CX, -4, 112), hole='y')]),
    dict(text='4칸 축(검정)에 부시(연회색)를 끼우고, 틀 뒤 빈칸에서 901 큰 도르래 → 기둥 7번 구멍 차례로 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (CX, _y(*N.Y_BB), WZ), '+y'), printed('pulley'), L.span('axle4', (CX, N.AX4_Y[0], WZ), (CX, N.AX4_Y[1], WZ))],
         view=BACK),
    dict(text='앞으로 나온 4칸 축에 탈진 바퀴를 끼워요. 이끝이 앞장서는 쪽이 시계 방향(앞에서 볼 때)이 되게 끼우고, 축 끝이 바퀴 앞면과 맞게 해요.',
         add=[printed('wheel')]),
    dict(text='7칸 축(노랑)을 뒤에서 틀 윗변 7번 → 기둥 15번 차례로 앞으로 꽂고, 앞으로 나온 축에 닻(십자 구멍)을 끼워요. 두 팔레트가 바퀴 위쪽 이 사이로 들어가요.',
         add=[L.span('axle7', (CX, N.AX7_Y[0], AZ), (CX, N.AX7_Y[1], AZ)), printed('anchor')]),
    dict(text='3칸 빔(노랑)의 1번 구멍을 닻 축에 끼워 아래로 늘어뜨리고, 그 앞에 목발(십자 구멍, 포크가 아래)을 끼워요.',
         add=[_pend('beam3_yellow', 3, _y(*N.Y_B3)), printed('crutch')]),
    dict(text='목발의 둥근 구멍에 3칸 핀(파랑)을 앞에서 꽂아 3칸 빔 2번 구멍과 닻의 둥근 구멍까지 꿰어요. 닻·3칸 빔·목발이 한 몸으로 흔들려요.',
         add=[L.span('pin3', (CX, N.Y_PR[0], AZ - STUD), (CX, N.Y_CR[1] - 0.2, AZ - STUD))],
         view=dict(zoom=1.5, dy=0.3)),
    dict(text='9칸 빔(검정) 7번 구멍에 핀(검정)을 뒤로 반만 나오게 꽂아요. 9칸 빔 1번 구멍을 7칸 축에 끼우면서 그 핀을 목발 포크 홈에 넣고, 축 앞 끝에 부시를 끼워요. '
              '9칸 빔은 축에 헐겁게 걸려 있어서 포크만이 진자와 닻을 이어요.',
         add=[_pend('beam9', 9, _y(*N.Y_B9)), L.span('pin', (CX, N.Y_B9[1], AZ + N.FORK_Y), (CX, N.Y_B9[0] + STUD, AZ + N.FORK_Y)),
              L.along('bush', (CX, _y(*N.Y_BF), AZ), '+y')]),
    dict(text='틀 윗변 3번(앞뒤로 뚫린 구멍)에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈 한쪽을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), '
              '다른 끝을 노랑 고무줄에 묶어 그 핀에 걸어요. 고무줄이 늘 바퀴를 시계 방향으로 돌리려 해요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '윗변', 3, '+y')] + _rope(), view=BACK),
]

AFTER = ['9칸 빔 9번 구멍(맨 아래)에 50 g 추를 걸어요. ' + N.GUIDE['steps'][-1]]
