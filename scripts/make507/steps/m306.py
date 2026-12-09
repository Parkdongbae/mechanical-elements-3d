# -*- coding: utf-8 -*-
"""306 세 다리 추 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n306.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
T 빔 가로대 = 윗변 5·7번 핀(앞뒤 구멍), 매단 곳 C = T 빔 기둥 가운데 구멍, 바퀴 축 O = 왼변·오른변 5번에 건 11칸 빔의 6번.
고무줄 핀은 윗변 3번, 발 핀은 아랫변 2번·10번(위아래로 뚫린 옆 구멍).
그림 자세: 진자가 가운데(ψ 0)를 지날 때 — 바퀴 각은 n306 의 계산 그대로(N.show_pose)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n306 as N

NO = 306
VIEW = dict(az=28, el=20)
BACK = dict(az=208, el=20)
F = N.FRAME
STUD = N.STUD
OX, OZ = N.OXY
CX, CZ = N.CXY
PSI, PHI = N.show_pose()
MESH = [('wheel', 'plate')]        # 다리 끝이 판 턱에 닿아 있는 자세(겹침 0 은 n306 의 입체 검사가 확인)

PRINTS = {
    'wheel': dict(dat='mm507-306-three-leg-wheel.dat', title='MM507 306 Three Leg Wheel (printed)', stl='306-three-leg-wheel.stl',
                  label='세 다리 바퀴', icon='lego/print-306-three-leg-wheel.svg', make=lambda: mesh_of(N.wheel_at(PHI))),
    'plate': dict(dat='mm507-306-s-plate.dat', title='MM507 306 S Plate Pendulum (printed)', stl='306-s-plate.stl',
                  label='S자 구멍 판(진자)', icon='lego/print-306-s-plate.svg', make=lambda: mesh_of(N.plate_at(PSI))),
    'pulley': dict(dat='mm507-306-901-pulley-big.dat', title='MM507 306 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at(PHI))),
}


def _y(a, b):
    return (a + b) / 2


def _rope():
    """끈(도르래 왼쪽에서 위로, 틀 안 빈칸을 지나 고무줄 매듭까지) + 노랑 고무줄(매듭 → 윗변 3번 뒤로 나온 핀)"""
    r = 16.0 - 1.7                       # 도르래 홈 바닥 반지름
    yg = _y(*N.Y_PUL)
    knot = (OX - r, 12.0, N.KNOT_Z)
    wrap = [(OX + r * math.cos(math.radians(a)), yg, OZ + r * math.sin(math.radians(a))) for a in range(330, 179, -15)]
    s = L.string(wrap + [(OX - r, yg, OZ + 10.0), knot], thick=1.2, color='갈색')
    bx, bz = N.BAND_PIN
    band = L.band('band_yellow', [(knot, 0.6), (bx, 12.0, bz)], normal='y', thick=1.2)
    return [s, band]


def _beam7():
    u = (math.sin(math.radians(PSI)), -math.cos(math.radians(PSI)))
    y = _y(*N.Y_B7)
    return L.beam('beam7', (CX, y, CZ), (CX + 6 * STUD * u[0], y, CZ + 6 * STUD * u[1]), hole='y')


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변 구멍은 아래부터 1~15번이에요. '
              '홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 진자 쪽으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 윗변 5번·7번과 왼변·오른변 5번(모두 앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '윗변', n, '-y') for n in (5, 7)] + [L.pin_at(F, s, 5, '-y') for s in ('왼변', '오른변')]),
    dict(text='T 빔(검정)을 기둥이 아래로 가게 들고 가로대 양 끝 구멍을 윗변 5번·7번 핀에 끼워요. 11칸 빔(자홍)은 1번·11번 구멍을 왼변·오른변 5번 핀에 끼워 가로로 걸어요. '
              'T 빔 기둥 가운데 구멍이 진자를 매다는 곳(C), 11칸 빔 6번 구멍이 바퀴 축(O)이에요.',
         add=[L.place('tbeam_dark', (N.TB_XY[0], _y(*N.Y_BM), N.TB_XY[1] - 2 * STUD), z_to='+z', y_to='+y'),
              L.beam('beam11', (0, _y(*N.Y_BM), OZ), (80, _y(*N.Y_BM), OZ), hole='y')]),
    dict(text='4칸 축(검정)에 부시(연회색)를 끼우고, 틀 뒤 빈칸에서 901 큰 도르래 → 11칸 빔 6번 구멍 차례로 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (OX, _y(*N.Y_BB), OZ), '+y'), printed('pulley'), L.span('axle4', (OX, N.AXW_Y[0], OZ), (OX, N.AXW_Y[1], OZ))],
         view=BACK),
    dict(text='앞으로 나온 4칸 축에 세 다리 바퀴를 끼워요. 앞에서 볼 때 다리 끝이 시계 방향으로 앞서게 끼우고, 축 끝이 바퀴 앞면과 맞게 해요.',
         add=[printed('wheel')], view=dict(zoom=1.4, dy=-0.15)),
    dict(text='다른 4칸 축을 T 빔 기둥 가운데 구멍에 뒤에서 꽂아 앞으로 나오게 하고, 부시를 하나 끼워요.',
         add=[L.span('axle4', (CX, N.AXC_Y[0], CZ), (CX, N.AXC_Y[1], CZ)), L.along('bush', (CX, _y(*N.Y_BC), CZ), '+y')],
         view=dict(zoom=1.5, dy=0.3)),
    dict(text='7칸 빔(하늘색)의 1번 구멍을 그 축에 끼워 아래로 늘어뜨리고, 축 앞 끝에 부시를 끼워 빠지지 않게 해요. 빔은 축 둘레로 흔들려요.',
         add=[_beam7(), L.along('bush', (CX, _y(*N.Y_BF), CZ), '+y')]),
    dict(text='7칸 빔을 옆으로 젖히고 S자 판을 앞에서 바퀴에 씌워요(바퀴가 구멍 한가운데, 판 위 귀가 위). 빔을 내려 6번·5번 구멍에서 판 귀의 두 구멍으로 핀(검정)을 꽂아요. '
              '이제 판·빔이 함께 진자가 되어 C 둘레로 흔들려요.',
         add=[printed('plate')] + [L.along('pin', (x, _y(N.Y_PR[0], N.Y_B7[1]), z), '+y') for x, z in N.ear_xz(PSI)]),
    dict(text='틀 윗변 3번(앞뒤로 뚫린 구멍)에 핀을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈 한쪽을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), '
              '다른 끝을 노랑 고무줄에 묶어 그 핀에 걸어요. 고무줄이 늘 바퀴를 시계 방향으로 돌리려 해요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '윗변', 3, '+y')] + _rope(), view=BACK),
]

AFTER = ['7칸 빔 7번 구멍(맨 아래)에 50 g 추를 걸어요. 판을 옆으로 당겼다 놓아 위 턱·아래 턱이 번갈아 다리 끝을 막고, 진자가 한 번 오갈 때 바퀴가 다리 하나(120°)씩 나아가는 것을 봐요.']
