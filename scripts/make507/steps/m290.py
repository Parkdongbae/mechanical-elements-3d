# -*- coding: utf-8 -*-
"""290 또 다른 추 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n290.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
기둥(15칸 빔)은 틀 오른변 9번·11번(앞뒤로 뚫린 구멍)에 핀, 바퀴 축은 오른변 13번, 고무줄 핀은 오른변 1번,
발 핀은 아랫변 2번·6번·8번·10번(위아래로 뚫린 옆 구멍). 그림 자세: 진자가 가운데(ψ 0)를 지날 때(N.show_pose)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n290 as N

NO = 290
VIEW = dict(az=28, el=20)
F = N.FRAME
CX, CZ = N.CXY
DZ = N.DZ
PSI, PHI = N.show_pose()
STUD = N.STUD
BACK = dict(az=208, el=20)
MESH = [('wheel', 'ring')]          # 팔레트가 바퀴 이끝에 닿아 있는 자세(겹침 0 은 n290 의 입체 검사가 확인)

PRINTS = {
    'wheel': dict(dat='mm507-290-hook-wheel.dat', title='MM507 290 Hook Wheel (printed)', stl='290-hook-wheel.stl',
                  label='갈고리 이 바퀴(이 7)', icon='lego/print-290-hook-wheel.svg', make=lambda: mesh_of(N.wheel_at(PHI))),
    'ring': dict(dat='mm507-290-ring-frame.dat', title='MM507 290 Ring Frame (printed)', stl='290-ring-frame.stl',
                 label='고리 틀(팔레트 A·B)', icon='lego/print-290-ring-frame.svg', make=lambda: mesh_of(N.ring_at(PSI))),
    'pulley': dict(dat='mm507-290-901-pulley-big.dat', title='MM507 290 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at(PHI))),
}


def _y(a, b):
    return (a + b) / 2


def _rope():
    """끈(도르래 오른쪽에서 아래로) + 노랑 고무줄(매듭 → 오른변 1번 뒤 핀)"""
    r = 16.0 - 1.7
    yg = _y(*N.Y_PUL)
    knot = (CX + r, yg, 30.0)
    wrap = [(CX + r * math.cos(math.radians(a)), yg, DZ + r * math.sin(math.radians(a))) for a in range(150, -1, -15)]
    s = L.string(wrap + [(CX + r, yg, DZ - 10.0), knot], thick=1.2, color='갈색')
    band = L.band('band_yellow', [(knot, 0.6), (CX, yg, 0.0)], normal='y', thick=1.2)
    return [s, band]


def _ring_pin(yy):
    d = CZ - (DZ + yy)
    return L.span('pin', (CX, N.Y_PR[0], CZ - d), (CX, N.Y_B5[1], CZ - d))


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변 구멍은 왼쪽부터 1~11번, 오른변 구멍은 아래부터 1~15번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. '
              '아랫변 2번·6번·8번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N + N.SIDE_N]),
    dict(text='7칸 빔(하늘색) 두 개를 2번·6번 핀에 앞뒤로 눕혀(앞에서 여섯째 구멍) 끼우고, 하나는 8번·10번 핀에 좌우로 눕혀 1번·3번 구멍을 끼워요. '
              '좌우 빔은 틀 오른쪽 밖으로 3칸 나와, 무거운 추가 매달린 오른쪽으로 넘어지지 않게 해요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X] +
             [L.beam('beam7', (N.SIDE_XS[0], N.FOOT_YC, N.FOOT_Z), (N.SIDE_XS[1], N.FOOT_YC, N.FOOT_Z), hole='z')]),
    dict(text='틀 오른변 9번·11번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '오른변', n, '-y') for n in (9, 11)], view=dict(zoom=1.6, dx=-0.3)),
    dict(text='15칸 빔(검정)을 오른변 앞에 세로로 대고 빔 2번·4번 구멍(아래부터 센 번호)을 두 핀에 끼워요. 빔이 틀 위로 7칸 솟고, 빔 6번이 틀 오른변 13번과 겹쳐요.',
         add=[L.beam('beam15', (CX, -4, N.beam_z(1)), (CX, -4, N.beam_z(15)), hole='y')]),
    dict(text='5칸 축(연회색)에 부시(연회색) → 901 큰 도르래를 끼우고, 틀 뒤에서 오른변 13번 → 빔 6번 차례로 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (CX, _y(*N.Y_BB), DZ), '+y'), printed('pulley'), L.span('axle5', (CX, N.AX5W_Y[0], DZ), (CX, N.AX5W_Y[1], DZ))],
         view=BACK),
    dict(text='앞으로 나온 축에 갈고리 이 바퀴를 끼워요. 이끝이 시계 방향으로 앞서게(앞에서 볼 때) 끼워요.',
         add=[printed('wheel')]),
    dict(text='다른 5칸 축에 부시를 끼워 빔 15번에 뒤에서 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (CX, _y(*N.Y_CB[0]), CZ), '+y'), L.span('axle5', (CX, N.AX5C_Y[0], CZ), (CX, N.AX5C_Y[1], CZ))], view=BACK),
    dict(text='앞으로 나온 축에 부시를 하나 끼워 빔 15번 앞면에 붙여요.',
         add=[L.along('bush', (CX, _y(*N.Y_CB[1]), CZ), '+y')], view=dict(zoom=1.6, dy=0.3)),
    dict(text='고리 틀을 바퀴를 둘러싸게 대고, 5칸 빔(자홍)을 1번 구멍이 축에 오게 고리 틀 앞에 끼워요. 5칸 빔 4번·5번 구멍과 고리 틀 위 귀 두 구멍을 핀(검정)으로 이어요.',
         add=[printed('ring'), L.beam('beam5', (CX, _y(*N.Y_B5), CZ), (CX, _y(*N.Y_B5), CZ - 4 * STUD), hole='y')] +
             [_ring_pin(yy) for yy in N.TOP_HOLES]),
    dict(text='축 앞 끝에 부시를 끼워 5칸 빔이 빠지지 않게 해요. 고리 틀은 이 축 둘레로 흔들려요.',
         add=[L.along('bush', (CX, _y(*N.Y_CB[2]), CZ), '+y')], view=dict(zoom=1.6, dy=0.3)),
    dict(text='틀 오른변 1번(앞뒤로 뚫린 구멍)에 핀을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈을 도르래에 묶어 앞에서 볼 때 시계 방향으로 3바퀴 감고(끈이 도르래 오른쪽에서 아래로), '
              '끝을 노랑 고무줄에 묶어 그 핀에 걸어요. 고무줄이 늘 바퀴를 시계 방향으로 돌리려 해요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '오른변', 1, '+y')] + _rope(), view=BACK),
]

AFTER = ['고리 틀 아래 귀 구멍에 50 g 추를 걸어요. ' + N.GUIDE['steps'][-1]]
