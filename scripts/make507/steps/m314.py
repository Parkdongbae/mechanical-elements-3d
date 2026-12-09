# -*- coding: utf-8 -*-
"""314 레버 크로노미터 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n314.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
가로 11칸 빔 둘 = 틀 왼변·오른변 7번·11번(앞뒤로 뚫린 구멍), 바퀴 축 = 아래 빔 4번, 레버 축 = 아래 빔 8번, 받침 3칸 핀 = 아래 빔 9번,
밸런스 축 = 위 빔 6번, 진자 축 = 위 빔 9번, 고무줄 핀 = 윗변 3번, 발 핀 = 아랫변 2번·10번(위아래로 뚫린 옆 구멍).
그림 자세: 밸런스가 가운데(ψ ≈ 0)를 지나고 바퀴가 팔레트 A 에 잠겨 있을 때(N.show_pose), 진자는 곧게 아래로."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n314 as N

NO = 314
VIEW = dict(az=28, el=20)
F = N.FRAME
AX, AZ = N.A
WX, WZ = N.W
LX, LZ = N.L
BX, BZ = N.BANK
PXX, PXZ = N.PX
PSI, PHI, LAM = N.show_pose()
STUD = N.STUD
BACK = dict(az=208, el=20)
MESH = [('wheel', 'lever')]         # 팔레트 A 잠금면에 바퀴 이끝이 닿아 잠긴 자세(겹침 0 은 n314 의 입체 검사가 확인)

PRINTS = {
    'wheel': dict(dat='mm507-314-escape-wheel.dat', title='MM507 314 Escape Wheel (printed)', stl='314-escape-wheel.stl',
                  label='탈진 바퀴(이 8)', icon='lego/print-314-escape-wheel.svg', make=lambda: mesh_of(N.wheel_at(PHI))),
    'roller': dict(dat='mm507-314-roller.dat', title='MM507 314 Roller (printed)', stl='314-roller.stl',
                   label='롤러(팔레트 C + 롤러 핀)', icon='lego/print-314-roller.svg', make=lambda: mesh_of(N.roller_at(PSI))),
    'lever': dict(dat='mm507-314-lever.dat', title='MM507 314 Lever (printed)', stl='314-lever.stl',
                  label='레버(포크 + 잠금 팔레트 A·B)', icon='lego/print-314-lever.svg', make=lambda: mesh_of(N.lever_at(LAM))),
    'pulley': dict(dat='mm507-314-901-pulley-big.dat', title='MM507 314 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at(PHI))),
}


def _y(a, b):
    return (a + b) / 2


def _rope():
    """끈(도르래 왼쪽에서 위로) + 노랑 고무줄(매듭 → 윗변 3번 뒤로 나온 핀)"""
    r = 16.0 - 1.7
    yg = _y(*N.Y_PUL)
    knot = (WX - r, yg, 98.0)
    wrap = [(WX + r * math.cos(math.radians(a)), yg, WZ + r * math.sin(math.radians(a))) for a in range(330, 179, -15)]
    s = L.string(wrap + [(WX - r, yg, WZ + 10.0), knot], thick=1.2, color='갈색')
    band = L.band('band_yellow', [(knot, 0.6), (N.HOOK_P[0], yg, N.HOOK_P[2])], normal='y', thick=1.2)
    return [s, band]


LOW = dict(zoom=1.5, dx=0.05, dy=-0.12)     # 아래 빔 둘레를 크게
UP = dict(zoom=1.4, dy=0.12)                # 위 빔 둘레를 크게

STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 왼변·오른변 7번·11번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, s, n, '-y') for n in N.BEAM_ROWS for s in ('왼변', '오른변')]),
    dict(text='11칸 빔(자홍) 두 개를 가로로 대고 양 끝 구멍을 7번·11번 핀에 끼워요. 빔 구멍은 왼쪽부터 1~11번이에요.',
         add=[L.beam('beam11', (0, -4, z), (80, -4, z), hole='y') for z in N.BEAM_Z]),
    dict(text='아래 빔 9번 구멍에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 해요. 레버를 ±10° 안에서만 돌게 막는 받침 핀이에요.',
         add=[L.span('pin3', (BX, N.BANK_Y[0], BZ), (BX, N.BANK_Y[1], BZ))], view=LOW),
    dict(text='4칸 축(검정)에 부시(연회색)를 끼우고, 틀 뒤 빈칸에서 아래 빔 4번 구멍에 앞으로 꽂아요. 부시는 틀 안 빈칸에 들어가고 축이 뒤로 한 칸 남아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (WX, 4, WZ), '+y'), L.span('axle4', (WX, N.AXW_Y[0], WZ), (WX, N.AXW_Y[1], WZ))], view=BACK),
    dict(text='뒤로 남은 축 끝에 901 큰 도르래를 끼워요. (그림은 뒤에서 본 모습)',
         add=[printed('pulley')], view=BACK),
    dict(text='앞으로 나온 축에 탈진 바퀴를 끼워요. 이끝이 시계 방향으로 앞서게(앞에서 볼 때) 끼워요.',
         add=[printed('wheel')]),
    dict(text='4칸 축(검정)을 틀 뒤 빈칸에서 아래 빔 8번 구멍에 앞으로 꽂고, 앞에서 부시(연회색)를 끼워요.',
         add=[L.span('axle4', (LX, N.AXL_Y[0], LZ), (LX, N.AXL_Y[1], LZ)), L.along('bush', (LX, -12, LZ), '+y')], view=LOW),
    dict(text='레버를 팔레트 A·B 가 뒤(바퀴 쪽), 판이 앞으로 오게 들고 둥근 구멍을 축에 끼워요. 꼬리 홈에 받침 핀이 들어가고, 팔레트 A·B 가 바퀴 오른쪽 이 사이로 들어가요. '
              '앞에 부시(연회색)를 끼워 레버가 빠지지 않게 해요.',
         add=[printed('lever'), L.along('bush', (LX, -28, LZ), '+y')], view=LOW),
    dict(text='5칸 축(연회색)을 틀 뒤 빈칸에서 위 빔 6번 구멍에 앞으로 꽂고, 앞에서 롤러를 원판(팔레트 C)이 뒤로 오게 끼워요. '
              '롤러 핀이 앞으로 서서 레버 포크 홈에 들어가고, 팔레트 C 는 바퀴 쪽(왼쪽 아래)을 봐요.',
         add=[L.span('axle5', (AX, N.AXA_Y[0], AZ), (AX, N.AXA_Y[1], AZ)), printed('roller')], view=UP),
    dict(text='부시(연회색) → 12이 기어(검정) → 부시 차례로 끼워요.',
         add=[L.along('bush', (AX, -20, AZ), '+y'), L.along('gear12', (AX, _y(*N.Y_G), AZ), '+y'), L.along('bush', (AX, -36, AZ), '+y')], view=UP),
    dict(text='7칸 축(노랑)을 틀 뒤 빈칸에서 위 빔 9번 구멍에 앞으로 꽂고, 앞에서 부시(연회색) 두 개를 끼워요.',
         add=[L.span('axle7', (PXX, N.AXP_Y[0], PXZ), (PXX, N.AXP_Y[1], PXZ))] + [L.along('bush', (PXX, y, PXZ), '+y') for y in (-12, -20)]),
    dict(text='36이 기어(검정)를 12이 기어와 맞물리게 끼우고, 2칸 빔(하늘색)의 십자 구멍을 끼워 둥근 구멍이 아래로 가게 해요.',
         add=[L.along('gear36', (PXX, _y(*N.Y_G), PXZ), '+y'), L.beam('beam2', (PXX, _y(*N.Y_B2), PXZ), (PXX, _y(*N.Y_B2), PXZ - STUD), hole='y')]),
    dict(text='2칸 빔의 둥근 구멍에 핀(검정)을 꽂아 앞으로 반 나오게 하고, 7칸 빔(하늘색)의 1번 구멍을 축에, 2번 구멍을 그 핀에 끼워 진자로 써요.',
         add=[L.span('pin', (PXX, N.Y_B2[1], PXZ - STUD), (PXX, N.Y_B7[0], PXZ - STUD)),
              L.beam('beam7', (PXX, _y(*N.Y_B7), PXZ), (PXX, _y(*N.Y_B7), PXZ - 6 * STUD), hole='y')]),
    dict(text=f'축 앞 끝에 부시(연회색)를 끼워요. 진자 {N.BOB_HOLE}번 구멍에 50 g 고리 추를 걸어요(그림에는 추를 그리지 않았어요). '
              '진자가 가운데일 때 롤러 핀이 포크 홈 한가운데에 오게 맞춰요.',
         add=[L.along('bush', (PXX, -52, PXZ), '+y')], view=UP),
    dict(text='틀 윗변 3번(앞뒤로 뚫린 구멍)에 핀을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), '
              '끝을 노랑 고무줄에 묶어 그 핀에 걸어요. 진자를 흔들면 롤러 핀이 레버를 젖혀 바퀴가 한 번 오갈 때 이 하나씩 나아가요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '윗변', N.HOOK_N, '+y')] + _rope(), view=BACK),
]

AFTER = [N.GUIDE['steps'][-1]]
