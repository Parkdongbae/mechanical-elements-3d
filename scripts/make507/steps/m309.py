# -*- coding: utf-8 -*-
"""309 머지 중력 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n309.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
두 팔 축 = 윗변 5번·7번(앞뒤 구멍) — 이 두 축이 T 빔 가로대 양 끝도 꿰어 T 빔을 붙든다(가로대 가운데 = 진자 축, 기둥 가운데 = 쉼 핀).
바퀴 축 = 왼변·오른변 7번에 건 11칸 빔의 6번. 고무줄 핀 = 윗변 3번, 발 핀 = 아랫변 2번·10번(위아래로 뚫린 옆 구멍).
그림 자세: 진자가 가운데(ψ 0)를 지날 때 — 바퀴 각·팔 각은 n309 의 계산 그대로(N.show_pose)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n309 as N

NO = 309
VIEW = dict(az=28, el=20)
BACK = dict(az=208, el=20)
F = N.FRAME
STUD = N.STUD
OX, OZ = N.O
SX, SZ = N.S
PSI, PHI, BET = N.show_pose()
MESH = [('wheel', 'arm_a'), ('wheel', 'arm_b'),     # 팔레트가 이끝에 닿아 있는 자세(겹침 0 은 n309 의 입체 검사가 확인)
        ('fork', 'beam7')]                          # 포크 핀은 진자 옆에 0.3 mm 띄워 둠 — 상자로 보면 빔 폭 8 이라 겹쳐 보임(실제 폭 7.2)

PRINTS = {
    'wheel': dict(dat='mm507-309-escape-wheel.dat', title='MM507 309 Escape Wheel (printed)', stl='309-escape-wheel.stl',
                  label='탈진 바퀴(이 12)', icon='lego/print-309-escape-wheel.svg', make=lambda: mesh_of(N.wheel_at(PHI))),
    'arm_a': dict(dat='mm507-309-arm-a.dat', title='MM507 309 Gravity Arm A (printed)', stl='309-arm-a.stl',
                  label='A 추 팔(갈고리 팔레트)', icon='lego/print-309-arm-a.svg', make=lambda: mesh_of(N.arm_at('A', BET['A']))),
    'arm_b': dict(dat='mm507-309-arm-b.dat', title='MM507 309 Gravity Arm B (printed)', stl='309-arm-b.stl',
                  label='B 추 팔(팔레트)', icon='lego/print-309-arm-b.svg', make=lambda: mesh_of(N.arm_at('B', BET['B']))),
    'pulley': dict(dat='mm507-309-901-pulley-big.dat', title='MM507 309 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at(PHI))),
}


def _y(a, b):
    return (a + b) / 2


def _rope():
    """끈(도르래 왼쪽에서 위로, 틀 안 빈칸을 지나 고무줄 매듭까지) + 노랑 고무줄(매듭 → 윗변 3번 뒤로 나온 핀)"""
    r = 16.0 - 1.7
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
    return L.beam('beam7', (SX, y, SZ), (SX + 6 * STUD * u[0], y, SZ + 6 * STUD * u[1]), hole='y')


def _arm_axle(k):
    cx, cz = N.ARM_C[k]
    return [L.along('bush', (cx, _y(*N.Y_BB), cz), '+y'), L.span('axle5', (cx, N.AXA_Y[0], cz), (cx, N.AXA_Y[1], cz))]


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변 구멍은 아래부터 1~15번이에요. '
              '홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 진자 쪽으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='왼변·오른변 7번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 하고, 11칸 빔(자홍)의 1번·11번 구멍을 끼워 가로로 걸어요. 빔 6번 구멍이 바퀴 축이에요.',
         add=[L.pin_at(F, s, N.BEAM_ROW, '-y') for s in ('왼변', '오른변')] + [L.beam('beam11', (0, _y(*N.Y_BM), OZ), (80, _y(*N.Y_BM), OZ), hole='y')]),
    dict(text='4칸 축(검정)에 부시(연회색)를 끼우고, 틀 뒤 빈칸에서 901 큰 도르래 → 11칸 빔 6번 구멍 차례로 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (OX, _y(*N.Y_BB), OZ), '+y'), printed('pulley'), L.span('axle4', (OX, N.AXW_Y[0], OZ), (OX, N.AXW_Y[1], OZ))],
         view=BACK),
    dict(text='앞으로 나온 4칸 축에 탈진 바퀴를 끼워요. 앞에서 볼 때 이끝이 시계 방향으로 앞서게 끼우고, 축 끝이 바퀴 앞면과 맞게 해요.',
         add=[printed('wheel')]),
    dict(text='T 빔(검정)을 기둥이 아래로 가게 틀 앞 윗변 5·6·7번에 대고 손으로 잡아요. 5칸 축(연회색) 두 개에 부시를 끼우고, 뒤에서 윗변 5번 → T 빔 가로대 왼끝, '
              '윗변 7번 → 가로대 오른끝으로 꽂아요. 두 축이 T 빔을 붙들어요. (그림은 뒤에서 본 모습)',
         add=[L.place('tbeam_dark', (SX, _y(*N.Y_BM), SZ - 2 * STUD), z_to='+z', y_to='+y')] + _arm_axle('A') + _arm_axle('B'),
         view=dict(BACK, zoom=1.5, dy=0.3)),
    dict(text='T 빔 기둥 가운데 구멍에 핀(검정)을 앞에서 꽂아 반이 앞으로 나오게 해요. 이 핀이 두 팔이 쉬는 쉼 핀이에요.',
         add=[L.along('pin', (N.REST[0], -8.0, N.REST[1]), '+y')], view=dict(zoom=1.6, dy=0.35)),
    dict(text='A 추 팔(갈고리 팔레트)을 오른쪽 축(윗변 7번)에, B 추 팔을 왼쪽 축(윗변 5번)에 둥근 구멍으로 끼우고, 축 끝에 부시를 끼워요. 두 팔의 안쪽 받침이 쉼 핀에 얹혀요.',
         add=[printed('arm_a'), printed('arm_b')] + [L.along('bush', (N.ARM_C[k][0], _y(*N.Y_BAF), N.ARM_C[k][1]), '+y') for k in ('A', 'B')],
         view=dict(zoom=1.3, dy=0.2)),
    dict(text='두 팔 다리 아래의 둥근 구멍에 핀(검정)을 앞에서 꽂아 반이 앞으로 나오게 해요(포크 핀 P·Q). 진자가 이 핀을 밀어 팔을 들어요.',
         add=[L.tag(L.along('pin', (N.fork_xz(k, BET[k])[0], N.Y_PR[0] - STUD, N.fork_xz(k, BET[k])[1]), '+y'), 'fork') for k in ('A', 'B')],
         view=dict(zoom=1.5, dy=0.3)),
    dict(text='7칸 빔(하늘색) 1번 구멍에 4칸 축을 꿰어, T 빔 가로대 가운데 구멍에 앞에서 끝까지 꽂아요(빔과 T 빔 사이는 팔 허브 자리로 비워요). '
              '축 앞 끝에 부시를 끼워요. 7칸 빔이 두 포크 핀 사이로 늘어져요.',
         add=[L.span('axle4', (SX, N.AXS_Y[0], SZ), (SX, N.AXS_Y[1], SZ)), _beam7(), L.along('bush', (SX, _y(*N.Y_BF), SZ), '+y')]),
    dict(text='틀 윗변 3번(앞뒤로 뚫린 구멍)에 핀을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈 한쪽을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), '
              '다른 끝을 노랑 고무줄에 묶어 그 핀에 걸어요. 고무줄이 늘 바퀴를 시계 방향으로 돌리려 해요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '윗변', 3, '+y')] + _rope(), view=BACK),
]

AFTER = ['7칸 빔 7번 구멍(맨 아래)에 50 g 추를 걸어요. 진자를 흔들어 바퀴 이가 팔을 들어 올렸다가 걸리고, 들린 팔이 진자에 얹혀 함께 내려가며 진자를 미는 것을 봐요.']
