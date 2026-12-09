# -*- coding: utf-8 -*-
"""402 거니의 쌍균형 바퀴 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n402.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽(= 그림 x), y 뒤(앞 = −y), z 위(= 그림 y). 세운 11×15 틀 y 0~8(왼쪽 아래 구멍 (−8, 0, 0)),
기둥 y −8~0, 탈진 바퀴·닻 −15.8~−8, 레버 B·피니언 −23.6~−15.8, 균형 바퀴 테·진자 그 앞.
닻 축 = 윗변 7번, 안쪽 피니언 축 = 윗변 11번, 바깥 피니언 축 = 윗변 1번, 기둥 아래 핀 = 아랫변 7번, 고무줄 걸이 핀 = 윗변 9번(모두 앞뒤로 뚫린 구멍),
발 핀 = 아랫변 2번·10번(위아래로 뚫린 옆 구멍). 그림 자세: 진자가 가운데를 지나는 때(N.pose3)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n402 as N

NO = 402
VIEW = dict(az=28, el=22)
F = N.FRAME
AX, AZ = N.AXY
WX, WZ = AX, AZ - N.D
PSI, PHI = N.pose3()
PI_X = AX + N.PIN_IN[0]
PO_X = AX + N.PIN_OUT[0]
yc = lambda r: (r[0] + r[1]) / 2

PRINTS = {
    'wheel': dict(dat='mm507-402-escape-wheel.dat', title='MM507 402 Escape Wheel (printed)', stl='402-escape-wheel.stl',
                  label='탈진 바퀴(이 18)', icon='lego/print-402-escape-wheel.svg', make=lambda: mesh_of(N.wheel_at(PHI))),
    'anchor': dict(dat='mm507-402-anchor.dat', title='MM507 402 Anchor (printed)', stl='402-anchor.stl',
                   label='닻 A(팔레트 둘)', icon='lego/print-402-anchor.svg', make=lambda: mesh_of(N.anchor_at(PSI))),
    'lever': dict(dat='mm507-402-lever-b.dat', title='MM507 402 Lever B (printed)', stl='402-lever-b.stl',
                  label='레버 B(안쪽·바깥 톱니 부채꼴)', icon='lego/print-402-lever-b.svg', make=lambda: mesh_of(N.lever_at(PSI))),
    'bal': dict(dat='mm507-402-balance-pinion.dat', title='MM507 402 Balance Wheel + Pinion (printed)', stl='402-balance-pinion.stl',
                label='균형 바퀴 + 피니언(이 16)', icon='lego/print-402-balance-pinion.svg', make=lambda: mesh_of(N.pinion_at('in', PSI))),
    'pulley': dict(dat='mm507-402-901-pulley-big.dat', title='MM507 402 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at())),
}

# 바깥 균형 바퀴: 같은 출력 부품을 안쪽 자리에서 앞에서 본 각만큼 돌리고(앞에서 본 반시계 φ = y 축 둘레 −φ) 왼쪽으로 옮김
_D_OUT = N.pinion_angle('out', PSI) - N.pinion_angle('in', PSI)
BAL_OUT = printed('bal', turn_to=('y', -_D_OUT), about=(PI_X, 0.0, AZ), shift=(PO_X - PI_X, 0.0, 0.0))

MESH = [('wheel', 'anchor'), ('lever', 'bal')]     # 탈진 바퀴 ↔ 닻(이끝에 닿음), 레버 B 의 톱니 ↔ 피니언(이 물림) — n402 가 2D 로 따로 검사

pp = (AX + N.STUD * math.sin(math.radians(PSI)), AZ - N.STUD * math.cos(math.radians(PSI)))     # 진자 빔 2번 구멍
pe = (AX + 48 * math.sin(math.radians(PSI)), AZ - 48 * math.cos(math.radians(PSI)))             # 진자 빔 7번 구멍
GR = 16.0 - 1.7                                                                                   # 도르래 홈 바닥 반지름
YP = yc(N.Y_PUL)

STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있고 짝수 번은 옆으로 뚫린 구멍이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='아랫변 7번(앞뒤로 뚫린 구멍)에 핀(검정)을 앞에서 꽂고, 15칸 빔(검정, 기둥)을 세로로 대어 1번 구멍(아래 끝)을 그 핀에 끼워요. 빔 구멍은 아래부터 1~15번이고 15번이 윗변 7번 앞에 와요.',
         add=[L.pin_at(F, '아랫변', 7, '-y'), L.beam('beam15', (AX, yc(N.Y_COL), 0.0), (AX, yc(N.Y_COL), AZ), hole='y')]),
    dict(text='4칸 축(검정)에 부시(연회색)를 끼우고, 틀 뒤에서 901 큰 도르래 → 기둥 7번 구멍 차례로 앞으로 꽂아요. 도르래는 틀 안 빈 곳에서 돌아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle4', (WX, N.AX_W[1], WZ), (WX, N.AX_W[0], WZ)), L.along('bush', (WX, yc(N.Y_WB), WZ), '+y'), printed('pulley')],
         view=dict(az=208, el=22)),
    dict(text='앞으로 나온 4칸 축 끝에 탈진 바퀴를 끼워요. 이끝이 반시계 쪽으로 앞서게 해요.',
         add=[printed('wheel')]),
    dict(text='7칸 축(노랑)에 반 부시(노랑)를 끼워 틀 뒤에서 윗변 7번 → 기둥 15번 구멍으로 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle7', (AX, N.AX_A[1], AZ), (AX, N.AX_A[0], AZ)), L.along('half_bush', (AX, yc(N.Y_HB), AZ), '+y')],
         view=dict(az=208, el=22)),
    dict(text='닻 A 를 7칸 축에 끼워 두 팔레트가 탈진 바퀴 이 사이에 걸치게 해요. 둥근 구멍이 축 아래에 와요.',
         add=[printed('anchor')]),
    dict(text='레버 B 를 안쪽 이 토막(이가 안쪽에 난 것)이 오른쪽, 바깥 이 토막이 왼쪽에 오게 7칸 축에 끼워요. 둥근 구멍을 닻의 둥근 구멍에 맞춰요.',
         add=[printed('lever')]),
    dict(text='7칸 빔(하늘색, 진자)의 1번 구멍을 7칸 축에 끼우고 부시(연회색)로 막아요. 3칸 핀(파랑)을 진자 2번 구멍 → 레버 B → 닻의 둥근 구멍까지 꿰어 셋을 한 몸으로 묶어요.',
         add=[L.beam('beam7', (AX, yc(N.Y_PEND), AZ), (pe[0], yc(N.Y_PEND), pe[1]), hole='y'), L.along('bush', (AX, yc(N.Y_ABUSH), AZ), '+y'),
              L.span('pin3', (pp[0], N.PIN3_Y[0], pp[1]), (pp[0], N.PIN3_Y[1], pp[1]))]),
    dict(text='6칸 축(빨강) 두 개에 반 부시(노랑)를 끼워 틀 뒤에서 윗변 11번과 윗변 1번(양쪽 위 모서리, 앞뒤로 뚫린 구멍)으로 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[x for px in (PI_X, PO_X) for x in (L.span('axle6', (px, N.AX_P[1], AZ), (px, N.AX_P[0], AZ)), L.along('half_bush', (px, yc(N.Y_HB), AZ), '+y'))],
         view=dict(az=208, el=22)),
    dict(text='앞으로 나온 두 6칸 축에 부시(연회색)를 두 개씩 끼워요. 피니언이 레버 B 와 같은 높이에 오게 하는 받침이에요.',
         add=[L.along('bush', (px, yc(r), AZ), '+y') for px in (PI_X, PO_X) for r in N.Y_PB]),
    dict(text='균형 바퀴를 피니언이 뒤, 테가 앞을 보게 두 축에 끼워요. 오른쪽 피니언은 안쪽 이 토막과, 왼쪽 피니언은 바깥 이 토막과 맞물려요. '
              '진자가 가운데일 때 두 바퀴의 둥근 혹(표시)이 위를 보게 맞추고 앞에 부시(연회색)로 막아요.',
         add=[printed('bal'), BAL_OUT] + [L.along('bush', (px, yc(N.Y_PFB), AZ), '+y') for px in (PI_X, PO_X)]),
    dict(text='윗변 9번(앞뒤로 뚫린 구멍)에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈(갈색)을 도르래에 묶어 시계 방향으로 감아 오른쪽에서 위로 올리고, '
              '끈 끝과 그 핀에 노랑 고무줄을 걸어요. 7칸 빔 7번 구멍에 50 g 추를 걸고 진자를 흔들면, 고무줄에 당겨진 바퀴가 이 하나씩 나아가며 진자를 밀어 주고, '
              '두 균형 바퀴는 늘 서로 반대로 돌아요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '윗변', 9, '+y'),
              L.string(L.arc((WX, YP, WZ), GR + 0.6, '+y', 270 - 540, 270, n=40) + [(WX + GR + 0.6, YP, 62.0), (WX + GR, 12.0, 84.0)],
                       color='갈색'),
              L.band('band_yellow', [(WX + GR, 12.0, 84.0), (N.BAND_PIN[0], 12.0, N.BAND_PIN[1])], normal='y')],
         view=dict(az=208, el=22)),
]

AFTER = [N.GUIDE['steps'][-1]]
