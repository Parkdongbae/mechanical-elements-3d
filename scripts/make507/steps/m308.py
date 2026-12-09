# -*- coding: utf-8 -*-
"""308 분리형 추 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n308.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 받침 11×15 틀 [y 0, 8] 은 한 칸 오른쪽(구멍 x 8~88), 구멍 (0, 0) = (8, 0).
바퀴 축 W = 받침 틀 윗변 5번, 기둥(15칸 빔) = 옆변 9번·11번에 빔 2번·4번, 가로 빔 = 기둥 10번·15번 줄,
S = 위 가로 빔 5번 = 진자 틀 윗변 5번, QL = 아래 가로 빔 8번, 레버 받침 = 아래 가로 빔 7번, I 팔 = 진자 틀 아래 변 5번·7번.
그림 자세: 레버·걸쇠가 모두 쉬는 때 중 진자가 가운데에 가장 가까운 때(ψ 약 0.9°) — n308 의 계산 그대로(N.show_pose)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n308 as N

NO = 308
VIEW = dict(az=28, el=18)
BACK = dict(az=208, el=18)
F = N.FRAME
STUD = N.STUD
WX, WZ = N.W
SX, SZ = N.S
QX, QZ = N.QL
PSI, LAM, KAP, PHI = N.show_pose()
PF = N.pend_frame(PSI)
MESH = [('wheel', 'lever'), ('wheel', 'arm'),      # 이가 레버 팔레트에 얹힌 자세, I 는 이 옆 0.5 mm(겹침 0 은 n308 의 입체 검사가 확인)
        ('click', 'arm')]                          # 걸쇠 꼬리가 I 팔 받침 기둥에 얹혀 쉼(맞닿음)
HOOK = [('lever', 'stoppin')]                      # 레버 받침 혀가 3칸 핀 위에 얹힘(맞닿음)

PRINTS = {
    'wheel': dict(dat='mm507-308-escape-wheel.dat', title='MM507 308 Escape Wheel (printed)', stl='308-escape-wheel.stl',
                  label='탈진 바퀴(굽은 이 5)', icon='lego/print-308-escape-wheel.svg', make=lambda: mesh_of(N.wheel_at(PHI))),
    'lever': dict(dat='mm507-308-lever.dat', title='MM507 308 Lever Q (printed)', stl='308-lever.stl',
                  label='레버 Q(팔레트·꼬리 핀, 세 층)', icon='lego/print-308-lever.svg', make=lambda: mesh_of(N.lever_at(LAM))),
    'arm': dict(dat='mm507-308-i-arm.dat', title='MM507 308 I Arm (printed)', stl='308-i-arm.stl',
                label='I 팔(팔레트 I·걸쇠 축·받침)', icon='lego/print-308-i-arm.svg', make=lambda: mesh_of(N.arm_at(PSI))),
    'click': dict(dat='mm507-308-click.dat', title='MM507 308 Click C (printed)', stl='308-click.stl',
                  label='걸쇠 C', icon='lego/print-308-click.svg', make=lambda: mesh_of(N.click_at(PSI, KAP))),
    'pulley': dict(dat='mm507-308-901-pulley-big.dat', title='MM507 308 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at(PHI))),
}


def _y(a, b):
    return (a + b) / 2


def _rope():
    """끈(도르래 왼쪽에서 위로) + 노랑 고무줄(매듭 → 왼쪽 기둥 14번 뒤로 나온 핀)"""
    r = 16.0 - 1.7
    yg = _y(*N.Y_PUL)
    bx, bz = N.BAND_PIN
    knot = (WX - r, 8.0, 142.0)
    wrap = [(WX + r * math.cos(math.radians(a)), yg, WZ + r * math.sin(math.radians(a))) for a in range(330, 179, -15)]
    s = L.string(wrap + [(WX - r, yg, WZ + 10.0), knot], thick=1.2, color='갈색')
    band = L.band('band_yellow', [(knot, 0.6), (bx, 8.0, bz)], normal='y', thick=1.2)
    return [s, band]


STEPS = [
    dict(text='받침 11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변 구멍은 아래부터 1~15번이에요. '
              '홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='9칸 빔(검정) 두 개를 앞뒤로 눕혀, 앞에서 여덟째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 앞으로 넘어지지 않아요.',
         add=[L.beam('beam9', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='왼변·오른변 9번과 11번(앞뒤로 뚫린 구멍)에 핀을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, s, n, '-y') for s in ('왼변', '오른변') for n in (9, 11)]),
    dict(text='15칸 빔(검정) 두 개를 기둥으로 세워요. 빔 구멍은 아래부터 1~15번이고, 2번·4번 구멍을 그 핀에 끼우면 빔이 틀 위로 일곱 칸 솟아요.',
         add=[L.beam('beam15', (x, _y(*N.Y_COL), 56), (x, _y(*N.Y_COL), 168), hole='y') for x in N.COL_X]),
    dict(text='두 기둥의 10번·15번 구멍에 핀을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.along('pin', (x, -8.0, z), '+y') for x in N.COL_X for z in (128.0, 168.0)], view=dict(zoom=1.2, dy=0.15)),
    dict(text='11칸 빔(자홍) 두 개를 두 기둥의 10번 구멍끼리(아래 가로 빔), 15번 구멍끼리(위 가로 빔) 가로로 걸어요. 가로 빔 구멍은 왼쪽부터 1~11번이에요.',
         add=[L.beam('beam11', (N.BX0, _y(*N.Y_BM), z), (N.BX0 + 80, _y(*N.Y_BM), z), hole='y') for z in (128.0, 168.0)]),
    dict(text='7칸 축(노랑)에 부시(연회색)를 끼우고, 틀 뒤에서 901 큰 도르래 → 받침 틀 윗변 5번 차례로 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (WX, _y(*N.Y_WB), WZ), '+y'), printed('pulley'), L.span('axle7', (WX, N.AXW_Y[0], WZ), (WX, N.AXW_Y[1], WZ))],
         view=BACK),
    dict(text='앞으로 나온 7칸 축에 부시 3개를 끼우고 탈진 바퀴를 끼워요. 앞에서 볼 때 이끝이 시계 방향으로 앞서게 끼우고, 축 끝이 바퀴 앞면과 맞게 해요.',
         add=[L.along('bush', (WX, N.Y_WBF[0] + STUD * (k + 0.5), WZ), '+y') for k in range(3)] + [printed('wheel')],
         view=dict(zoom=1.3, dy=0.1)),
    dict(text='다른 7칸 축에 부시를 끼우고, 뒤에서 아래 가로 빔 8번 구멍에 꽂아 앞으로 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (QX, _y(*N.Y_SB), QZ), '+y'), L.span('axle7', (QX, N.AXQ_Y[0], QZ), (QX, N.AXQ_Y[1], QZ))],
         view=dict(BACK, zoom=1.3, dy=0.1)),
    dict(text='아래 가로 빔 7번 구멍에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 해요(레버 받침 핀). 8번에서 나온 축에는 한 칸(진자 틀 자리)을 비우고 부시 2개를 끼워요.',
         add=[L.tag(L.along('pin3', (N.STOP_PIN[0], -20.0, N.STOP_PIN[1]), '+y'), 'stoppin')]
         + [L.along('bush', (QX, N.Y_QB[1] + STUD * (k + 0.5), QZ), '+y') for k in range(2)],
         view=dict(zoom=1.4, dy=0.15)),
    dict(text='레버를 몸통이 앞, 팔레트가 뒤로 오게 축에 끼우고 앞 끝에 부시를 끼워요. 레버 머리의 팔레트가 바퀴 맨 위 이 왼쪽에 걸리고, 받침 혀가 3칸 핀 위에 얹혀요.',
         add=[printed('lever'), L.along('bush', (QX, _y(*N.Y_QF), QZ), '+y')], view=dict(zoom=1.4, dy=0.15)),
    dict(text='진자 틀(두 번째 11×15 틀)을 앞에서 대요. 바퀴·레버가 틀 안 빈칸에 들어가고, 진자 틀 윗변 5번이 위 가로 빔 5번 앞에 와요. '
              '4칸 축(검정)에 부시를 끼워 뒤에서 위 가로 빔 5번 → 진자 틀 윗변 5번으로 꽂고, 앞 끝에 부시를 끼워 진자를 매달아요.',
         add=[L.frame(PF), L.along('bush', (SX, _y(*N.Y_SB), SZ), '+y'), L.span('axle4', (SX, N.AXS_Y[0], SZ), (SX, N.AXS_Y[1], SZ)),
              L.along('bush', (SX, _y(*N.Y_SF), SZ), '+y')]),
    dict(text='I 팔을 진자 틀 아래 변 앞에 대고, 5번 구멍은 3칸 핀(파랑)을 앞에서 꽂아 뒤로 한 칸 나오게(추 걸이), 7번 구멍은 마찰 없는 핀(연회색)으로 이어요.',
         add=[printed('arm'),
              L.along('pin3', (*[N.pend_xz(N.ARM_PINS[0], PSI)[0]], -20.0, N.pend_xz(N.ARM_PINS[0], PSI)[1]), '+y'),
              L.along('pin_free', (N.pend_xz(N.ARM_PINS[1], PSI)[0], -24.0, N.pend_xz(N.ARM_PINS[1], PSI)[1]), '+y')],
         view=dict(zoom=1.4, dy=-0.25)),
    dict(text='걸쇠를 I 팔의 걸쇠 축 구멍 앞에 대고 마찰 없는 핀을 앞에서 꽂아요. 걸쇠 꼬리가 I 팔 받침 기둥에 얹혀 쉬고, 손가락이 왼쪽 위를 봐요.',
         add=[printed('click'), L.along('pin_free', (N.pend_xz(N.CP, PSI)[0], -32.0, N.pend_xz(N.CP, PSI)[1]), '+y')],
         view=dict(zoom=1.6, dy=-0.15)),
    dict(text='왼쪽 기둥 14번 구멍에 핀을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈 한쪽을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), '
              '다른 끝을 노랑 고무줄에 묶어 그 핀에 걸어요. 고무줄이 늘 바퀴를 시계 방향으로 돌리려 해요. (그림은 뒤에서 본 모습)',
         add=[L.along('pin', (N.BAND_PIN[0], 0.0, N.BAND_PIN[1]), '+y')] + _rope(), view=BACK),
]

AFTER = ['진자 틀 뒤로 나온 3칸 핀 끝에 50 g 추를 걸어요. 진자를 흔들어 왼쪽으로 갈 때만 걸쇠가 레버를 들어 바퀴가 I 를 밀고, 오른쪽으로 올 때는 걸쇠가 젖혀져 그냥 지나가는 것을 봐요.']
