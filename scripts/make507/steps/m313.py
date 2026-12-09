# -*- coding: utf-8 -*-
"""313 크로노미터 탈진기(현대식) — 그림으로 보는 조립 단계. 치수·자리는 items/n313.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
가로 11칸 빔 둘 = 틀 왼변·오른변 7번·11번(앞뒤로 뚫린 구멍), 멈치 축 = 틀 오른변 1번·3번에 단 3칸 빔 가운데 구멍,
받침 3칸 핀 = 오른변 1번, 고무줄 핀 = 윗변 3번, 발 핀 = 아랫변 2번·10번(위아래로 뚫린 옆 구멍).
그림 자세: 밸런스가 가운데(ψ ≈ 0)로 돌아오는 길, 멈치가 이를 막고 쉼(N.show_pose), 진자는 곧게 아래로."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n313 as N

NO = 313
VIEW = dict(az=28, el=20)
F = N.FRAME
AX, AZ = N.A
WX, WZ = N.W
DX, DZ = N.PD
PXX, PXZ = N.PX
PSI, PHI = N.show_pose()
STUD = N.STUD
BACK = dict(az=208, el=20)
MESH = [('wheel', 'detent')]        # 잠금 돌에 바퀴 이끝이 닿아 막힌 자세(겹침 0 은 n313 의 입체 검사가 확인)
HOOK = [('detent', 'pin3')]         # 멈치 꼬리가 받침 3칸 핀에 기대 쉼(닿음)

PRINTS = {
    'wheel': dict(dat='mm507-313-escape-wheel.dat', title='MM507 313 Escape Wheel (printed)', stl='313-escape-wheel.stl',
                  label='탈진 바퀴(이 10)', icon='lego/print-313-escape-wheel.svg', make=lambda: mesh_of(N.wheel_at(PHI))),
    'impulse': dict(dat='mm507-313-impulse-roller.dat', title='MM507 313 Impulse Roller (printed)', stl='313-impulse-roller.stl',
                    label='충격 롤러(팔레트 P)', icon='lego/print-313-impulse-roller.svg', make=lambda: mesh_of(N.impulse_at(PSI))),
    'discharge': dict(dat='mm507-313-discharge-roller.dat', title='MM507 313 Discharge Roller (printed)', stl='313-discharge-roller.stl',
                      label='방출 롤러(이 V)', icon='lego/print-313-discharge-roller.svg', make=lambda: mesh_of(N.discharge_at(PSI))),
    'detent': dict(dat='mm507-313-detent.dat', title='MM507 313 Detent (printed)', stl='313-detent.stl',
                   label='멈치(잠금 돌 + 뿔)', icon='lego/print-313-detent.svg', make=lambda: mesh_of(N.detent_at())),
    'leaf': dict(dat='mm507-313-908-leaf-spring.dat', title='MM507 313 908 Leaf Spring (printed, common)', stl='908-leaf-spring.stl',
                 label='908 판 스프링(공용)', icon='lego/print-908-leaf-spring.svg', make=lambda: mesh_of(N.spring_at())),
    'pulley': dict(dat='mm507-313-901-pulley-big.dat', title='MM507 313 901 Big Pulley (printed)', stl='901-pulley-big.stl',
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


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 왼변·오른변 7번·11번과 오른변 3번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요. '
              '오른변 1번(오른쪽 아래 모서리)에는 3칸 핀(파랑)을 꽂아 두 칸이 앞으로 나오게 해요.',
         add=[L.pin_at(F, s, n, '-y') for n in N.BEAM_ROWS for s in ('왼변', '오른변')] + [L.pin_at(F, '오른변', N.DB_ROWS[1], '-y'),
              L.pin_at(F, '오른변', N.DB_ROWS[0], '-y', key='pin3', depth=8.0)]),
    dict(text='11칸 빔(자홍) 두 개를 가로로 대고 양 끝 구멍을 7번·11번 핀에 끼워요(빔 구멍은 왼쪽부터 1~11번). '
              '3칸 빔(노랑)을 오른쪽 아래에 세워 1번·3번 구멍을 3칸 핀과 오른변 3번 핀에 끼워요. 3칸 핀은 빔 앞으로 한 칸 나와 멈치 받침이 돼요.',
         add=[L.beam('beam11', (0, -4, z), (80, -4, z), hole='y') for z in N.BEAM_Z] +
             [L.beam('beam3_yellow', (80, -4, N.DB_Z[0]), (80, -4, N.DB_Z[1]), hole='y')]),
    dict(text='4칸 축(검정)에 부시(연회색)를 끼우고, 틀 뒤 빈칸에서 아래 빔 4번 구멍에 앞으로 꽂아요. 부시는 틀 안 빈칸에 들어가고 축이 뒤로 한 칸 남아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (WX, 4, WZ), '+y'), L.span('axle4', (WX, N.AXW_Y[0], WZ), (WX, N.AXW_Y[1], WZ))], view=BACK),
    dict(text='뒤로 남은 축 끝에 901 큰 도르래를 끼워요. (그림은 뒤에서 본 모습)',
         add=[printed('pulley')], view=BACK),
    dict(text='앞으로 나온 축에 탈진 바퀴를 끼워요. 이끝이 시계 방향으로 앞서게(앞에서 볼 때) 끼워요.',
         add=[printed('wheel')]),
    dict(text='3칸 축(노랑)을 3칸 빔 가운데 구멍에 앞에서 끝까지 꽂아요. 뒤 끝은 틀에 닿아 멈춰요(틀의 그 자리는 위아래로 뚫린 옆 구멍이라 축이 들어가지 않아요).',
         add=[L.span('axle3', (DX, N.AXD_Y[0], DZ), (DX, N.AXD_Y[1], DZ))], view=dict(zoom=1.6, dx=0.15, dy=-0.18)),
    dict(text='공용 908 판 스프링의 뿌리 두 구멍을 멈치의 두 구멍에 겹쳐 핀(검정) 두 개로 붙여요(스프링이 앞, 띠가 뿔의 왼쪽을 지나게). '
              '멈치의 둥근 구멍을 3칸 축에 끼우면 멈치가 제 무게로 왼쪽으로 기울어 꼬리가 받침 핀에 닿고, 잠금 돌이 바퀴 이를 막아요.',
         add=[printed('detent'), printed('leaf')] +
             [L.span('pin', (x, N.Y2[0], z), (x, N.Y3[1], z)) for x, z in (N.along(N.S_ROOT), N.along(N.S_ROOT + STUD))]),
    dict(text='3칸 축 앞 끝에 부시(연회색)를 끼워 멈치가 빠지지 않게 해요.',
         add=[L.along('bush', (DX, -20, DZ), '+y')], view=dict(zoom=1.6, dx=0.15, dy=-0.18)),
    dict(text='5칸 축(연회색)을 틀 뒤 빈칸에서 위 빔 6번 구멍에 앞으로 꽂고, 앞에서 충격 롤러를 끼워요. 팔레트 P 가 바퀴 쪽(왼쪽 아래)을 봐요.',
         add=[L.span('axle5', (AX, N.AXA_Y[0], AZ), (AX, N.AXA_Y[1], AZ)), printed('impulse')], view=dict(zoom=1.4, dy=0.12)),
    dict(text='방출 롤러를 끼워요. 이 V 가 오른쪽 아래(908 띠 끝 쪽)를 봐요.',
         add=[printed('discharge')], view=dict(zoom=1.4, dy=0.12)),
    dict(text='12이 기어(검정) → 부시(연회색) 차례로 끼워요.',
         add=[L.along('gear12', (AX, _y(*N.Y_G), AZ), '+y'), L.along('bush', (AX, -36, AZ), '+y')], view=dict(zoom=1.4, dy=0.12)),
    dict(text='7칸 축(노랑)을 틀 뒤 빈칸에서 위 빔 9번 구멍에 앞으로 꽂고, 앞에서 부시(연회색) 두 개를 끼워요.',
         add=[L.span('axle7', (PXX, N.AXP_Y[0], PXZ), (PXX, N.AXP_Y[1], PXZ))] + [L.along('bush', (PXX, y, PXZ), '+y') for y in (-12, -20)]),
    dict(text='36이 기어(검정)를 12이 기어와 맞물리게 끼우고, 2칸 빔(하늘색)의 십자 구멍을 끼워 둥근 구멍이 아래로 가게 해요.',
         add=[L.along('gear36', (PXX, _y(*N.Y_G), PXZ), '+y'), L.beam('beam2', (PXX, _y(*N.Y_B2), PXZ), (PXX, _y(*N.Y_B2), PXZ - STUD), hole='y')]),
    dict(text='2칸 빔의 둥근 구멍에 핀(검정)을 꽂아 앞으로 반 나오게 하고, 7칸 빔(하늘색)의 1번 구멍을 축에, 2번 구멍을 그 핀에 끼워 진자로 써요.',
         add=[L.span('pin', (PXX, N.Y_B2[1], PXZ - STUD), (PXX, N.Y_B7[0], PXZ - STUD)),
              L.beam('beam7', (PXX, _y(*N.Y_B7), PXZ), (PXX, _y(*N.Y_B7), PXZ - 6 * STUD), hole='y')]),
    dict(text=f'축 앞 끝에 부시(연회색)를 끼워요. 진자 {N.BOB_HOLE}번 구멍에 50 g 고리 추를 걸어요(그림에는 추를 그리지 않았어요).',
         add=[L.along('bush', (PXX, -52, PXZ), '+y')], view=dict(zoom=1.4, dy=0.12)),
    dict(text='틀 윗변 3번(앞뒤로 뚫린 구멍)에 핀을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), '
              '끝을 노랑 고무줄에 묶어 그 핀에 걸어요. 고무줄이 늘 바퀴를 시계 방향으로 돌리려 해요. 진자를 흔들면 바퀴가 한 번 오갈 때 이 하나씩 나아가요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '윗변', N.HOOK_N, '+y')] + _rope(), view=BACK),
]

AFTER = [N.GUIDE['steps'][-1]]
