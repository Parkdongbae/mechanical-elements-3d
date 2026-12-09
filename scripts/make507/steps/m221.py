# -*- coding: utf-8 -*-
"""221 타원 기어 구동 — 그림으로 보는 조립 단계. 치수·자리는 items/n221.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위(그림의 (x, y) = 3D 의 (x, z)), 축 D = 원점 = 세운 11×15 틀 오른변 7번, 축 A = 윗변 11번(−32, 32).
층(뒤 → 앞): 손잡이(2칸 빔 + 3칸 핀) → 틀 → 홈 판·A 축 부시 → C·12이 기어 → 흔들 팔 → 28이·36이 기어.
그림 자세: 12이 기어가 C 의 가까운 끝과 물림."""
import ldraw as L
from ldraw import printed, mesh_of

import n221 as N

NO = 221
VIEW = dict(az=28, el=22)
F = N.FRAME
I = N.show_i()
MO = N.motion()
PX, PZ = float(MO["px"][I]), float(MO["py"][I])
AX, AZ = N.AA
CX, CZ = N.crank_xz()

PRINTS = {
    'plate': dict(dat='mm507-221-ellipse-gear-plate.dat', title='MM507 221 Ellipse Gear C + Groove Plate (printed)',
                  stl='221-ellipse-gear-plate.stl', label='타원 기어 C + 홈 판', icon='lego/print-221-ellipse-gear-plate.svg',
                  make=lambda: mesh_of(N.plate_at(I))),
}
MESH = [('gear12', 'plate'), ('gear28', 'gear36')]
HOOK = [('피니언 축', 'plate')]     # 피니언 축 끝이 홈 속을 따라감

STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~15번, 오른변은 아래부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·14번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 다리로 써요. 다리가 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='4칸 축(검정)을 뒤에서 2칸 빔(하늘색)의 십자 구멍 → 틀 오른변 7번 구멍(축 D) 순으로 꽂아요. 2칸 빔의 둥근 구멍이 아래로 가요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle4', (0, N.AX4D_Y[1], 0), (0, N.AX4D_Y[0], 0)),
              L.beam('beam2', (0, sum(N.Y_CRANK) / 2, 0), (CX, sum(N.Y_CRANK) / 2, CZ), hole='y')],
         view=dict(az=208, el=22)),
    dict(text='2칸 빔의 둥근 구멍에 3칸 핀(파랑)을 앞에서 꽂아 뒤로 길게 나오게 해요. 이 핀을 잡고 돌리는 손잡이예요. (그림은 뒤에서 본 모습)',
         add=[L.span('pin3', (CX, N.Y_CRANK[0], CZ), (CX, N.Y_CRANK[0] + 24.0, CZ))],
         view=dict(az=208, el=22, zoom=1.3, dx=-0.2)),
    dict(text='앞으로 나온 4칸 축에 「타원 기어 C + 홈 판」을 홈이 앞을 보게(판이 틀 쪽) 끼워요. 축 끝이 C 속까지 들어가요.',
         add=[printed('plate')]),
    dict(text='5칸 축(연회색)을 뒤에서 윗변 11번 구멍(축 A)에 꽂고, 앞으로 나온 축에 부시(연회색) 2개를 끼워요.',
         add=[L.span('axle5', (AX, N.AX5_Y[1], AZ), (AX, N.AX5_Y[0], AZ))]
             + [L.along('bush', (AX, (a + b) / 2, AZ), '+y') for a, b in N.Y_BUSH]),
    dict(text='5칸 빔(자홍, 흔들 팔)의 1번 구멍을 A 축에 끼우고, 5번 구멍이 홈 판의 홈 위에 오게 내려요.',
         add=[L.beam('beam5', (AX, sum(N.Y_ARM) / 2, AZ), (PX, sum(N.Y_ARM) / 2, PZ), hole='y')]),
    dict(text='12이 기어(검정)를 팔 5번 구멍 뒤에서 C 와 물리게 대고, 4칸 축(검정)을 앞에서 팔 5번 → 12이 기어 순으로 꽂아 축 끝을 홈 판의 홈에 넣어요.',
         add=[L.along('gear12', (PX, sum(N.Y_G12) / 2, PZ), '+y'),
              L.tag(L.span('axle4', (PX, N.AX4P_Y[0], PZ), (PX, N.AX4P_Y[1], PZ)), '피니언 축')],
         view=dict(zoom=1.3, dx=0.15, dy=0.05)),
    dict(text='피니언 축 앞 끝에 28이 기어(연회색), A 축 앞 끝에 36이 기어(검정, 바퀴 A)를 끼워 서로 물려요. 뒤의 손잡이를 고르게 돌리면 '
              '팔이 오르내리고 바퀴 A 가 빨라졌다 느려졌다 해요.',
         add=[L.along('gear28', (PX, sum(N.Y_G28) / 2, PZ), '+y'), L.along('gear36', (AX, sum(N.Y_G28) / 2, AZ), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
