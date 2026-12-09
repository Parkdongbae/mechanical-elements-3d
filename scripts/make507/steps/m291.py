# -*- coding: utf-8 -*-
"""291 아널드 크로노미터(자유) 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n291.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
세로 15칸 빔 둘 = 틀 아랫변·윗변 3번·9번(앞뒤로 뚫린 구멍), 롤러 축 A = 왼변 13번, 멈치 축 b = 오른변 13번, 고무줄 핀 = 윗변 1번,
발 핀 = 아랫변 2번·10번(위아래로 뚫린 옆 구멍). 그림 자세: 멈치·스프링이 쉬는 자세(N.show_pose)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n291 as N

NO = 291
VIEW = dict(az=28, el=20)
F = N.FRAME
AX, AZ = N.A
WX, WZ = N.W
BX, BZ = N.PB
PSI, PHI = N.show_pose()
STUD = N.STUD
BACK = dict(az=208, el=20)
MESH = [('wheel', 'detent')]        # 멈치 d 에 바퀴 이끝이 걸려 있는 자세(겹침 0 은 n291 의 입체 검사가 확인)
HOOK = [('detent', 'pin3')]         # 멈치 받침 혀가 받침 3칸 핀 위에 얹혀 쉼(닿음)

PRINTS = {
    'wheel': dict(dat='mm507-291-escape-wheel.dat', title='MM507 291 Escape Wheel (printed)', stl='291-escape-wheel.stl',
                  label='탈진 바퀴 B(이 12)', icon='lego/print-291-escape-wheel.svg', make=lambda: mesh_of(N.wheel_at(PHI))),
    'roller': dict(dat='mm507-291-roller.dat', title='MM507 291 Impulse Roller (printed)', stl='291-roller.stl',
                   label='충격 롤러(홈 g)', icon='lego/print-291-roller.svg', make=lambda: mesh_of(N.roller_at(PSI))),
    'arm': dict(dat='mm507-291-pin-arm.dat', title='MM507 291 Pin Arm (printed)', stl='291-pin-arm.stl',
                label='핀 a 팔', icon='lego/print-291-pin-arm.svg', make=lambda: mesh_of(N.pin_arm_at(PSI))),
    'detent': dict(dat='mm507-291-detent.dat', title='MM507 291 Detent Lever (printed)', stl='291-detent.stl',
                   label='멈치 A(멈치 d·갈고리 k)', icon='lego/print-291-detent.svg', make=lambda: mesh_of(N.detent_at())),
    'leaf': dict(dat='mm507-291-908-leaf-spring.dat', title='MM507 291 908 Leaf Spring (printed, common)', stl='908-leaf-spring.stl',
                 label='908 판 스프링(공용)', icon='lego/print-908-leaf-spring.svg', make=lambda: mesh_of(N.spring_at())),
    'pulley': dict(dat='mm507-291-901-pulley-big.dat', title='MM507 291 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at(PHI))),
}


def _y(a, b):
    return (a + b) / 2


def _rope():
    """끈(도르래 오른쪽에서 아래로) + 흰 고무줄(매듭 → 아랫변 5번 뒤 핀)"""
    r = 16.0 - 1.7
    yg = _y(*N.Y_PUL)
    knot = (WX + r, yg, 30.0)
    wrap = [(WX + r * math.cos(math.radians(a)), yg, WZ + r * math.sin(math.radians(a))) for a in range(150, -1, -15)]
    s = L.string(wrap + [(WX + r, yg, WZ - 10.0), knot], thick=1.2, color='갈색')
    band = L.band('band_white', [(knot, 0.6), (N.BAND_PIN[0], yg, 0.0)], normal='y', thick=2.0)
    return [s, band]


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 아랫변 3번·9번과 윗변 3번·9번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, side, n, '-y') for side in ('아랫변', '윗변') for n in N.COLS]),
    dict(text='15칸 빔(검정) 두 개를 세로로 세워 1번·15번 구멍을 위아래 핀에 끼워요. 빔 구멍은 아래부터 1~15번이에요.',
         add=[L.beam('beam15', (x, -4, 0), (x, -4, 112), hole='y') for x in N.COL_X]),
    dict(text='오른쪽 빔 12번 구멍에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 해요. 멈치가 얹혀 쉬는 받침이에요.',
         add=[L.span('pin3', (N.BANK[0], 0, N.BANK[1]), (N.BANK[0], -24, N.BANK[1]))], view=dict(zoom=1.6, dx=-0.2, dy=0.15)),
    dict(text='5칸 축(연회색)에 부시(연회색) → 901 큰 도르래를 끼우고, 틀 뒤 빈칸에서 왼쪽 빔 9번 구멍에 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (WX, 20, WZ), '+y'), printed('pulley'), L.span('axle5', (WX, N.AXW_Y[0], WZ), (WX, N.AXW_Y[1], WZ))], view=BACK),
    dict(text='앞으로 나온 축에 탈진 바퀴를 끼워요. 이끝이 시계 방향으로 앞서게(앞에서 볼 때) 끼워요.',
         add=[printed('wheel')]),
    dict(text='4칸 축(검정)을 틀 오른변 13번에 뒤에서 꽂고, 앞으로 나온 축에 부시를 하나 끼워요.',
         add=[L.span('axle4', (BX, N.AXB_Y[0], BZ), (BX, N.AXB_Y[1], BZ)), L.along('bush', (BX, -4, BZ), '+y')],
         view=dict(zoom=1.6, dx=-0.25, dy=0.2)),
    dict(text='908 판 스프링의 뿌리 두 구멍을 멈치의 두 구멍에 겹쳐 핀(검정) 둘로 붙이고(띠가 왼쪽으로, 갈고리 k 입술 밑을 지나게), 멈치 둥근 구멍을 4칸 축에 끼워요. '
              '멈치 받침 혀가 3칸 핀 위에 얹히고, 멈치 d 가 바퀴 맨 위 오른쪽 이를 막아요.',
         add=[printed('detent'), printed('leaf')] + [L.span('pin', (x, N.Y2[0], N.BAND_Y), (x, N.Y3[1], N.BAND_Y)) for x in (N.H0, N.H0 - STUD)]),
    dict(text='4칸 축 앞 끝에 부시를 끼워 멈치가 빠지지 않게 해요. 멈치는 이 축 둘레로 들렸다 내려앉아요.',
         add=[L.along('bush', (BX, -20, BZ), '+y')], view=dict(zoom=1.6, dx=-0.25, dy=0.2)),
    dict(text='8칸 축(검정)에 부시를 끼우고, 틀 뒤에서 왼변 13번에 앞으로 꽂아요. 뒤로 한 칸 나온 축 끝은 그대로 둬요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (AX, 12, AZ), '+y'), L.span('axle8', (AX, N.AXA_Y[0], AZ), (AX, N.AXA_Y[1], AZ))], view=BACK),
    dict(text='뒤로 나온 축 끝에 작은 바퀴(밸런스)를 끼워요. 밸런스 바퀴는 도르래보다 한 층 뒤에서 돌아요. (그림은 뒤에서 본 모습)',
         add=[L.along('wheel_small', (AX, _y(*N.Y_BAL), AZ), '+y')], view=BACK),
    dict(text='앞으로 나온 8칸 축에 부시를 끼워 틀 앞면에 붙여요.',
         add=[L.along('bush', (AX, -4, AZ), '+y')], view=dict(zoom=1.6, dx=0.25, dy=0.2)),
    dict(text='이어서 롤러를 끼워요. 롤러 홈 g 가 바퀴 쪽 아래를 보게 해요.',
         add=[printed('roller')], view=dict(zoom=1.5, dx=0.2, dy=0.2)),
    dict(text='핀 a 팔을 핀이 뒤로 가게 축에 끼우고(롤러와 팔 사이는 한 칸 빔), 앞에 부시를 끼워요. 핀 a 가 판 스프링 끝 가까이에서 돌아요.',
         add=[printed('arm'), L.along('bush', (AX, -36, AZ), '+y')], view=dict(zoom=1.5, dx=0.2, dy=0.2)),
    dict(text='틀 아랫변 5번(앞뒤로 뚫린 구멍)에 핀을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈을 도르래에 묶어 앞에서 볼 때 시계 방향으로 3바퀴 감고(끈이 도르래 오른쪽에서 아래로), '
              '끝을 흰 고무줄에 묶어 그 핀에 걸어요. 고무줄이 늘 바퀴를 시계 방향으로 돌리려 해요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '아랫변', N.BAND_N, '+y')] + _rope(), view=BACK),
]

AFTER = [N.GUIDE['steps'][-1]]
