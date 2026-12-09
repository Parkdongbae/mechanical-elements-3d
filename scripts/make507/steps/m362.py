# -*- coding: utf-8 -*-
"""362 비스듬한 홈으로 왕복 이동 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n362.py 를 그대로 읽어 쓴다(세상 좌표 x 오른쪽, y 뒤, z 위 — n362 의 FRONT·BACK·drum_a_at·arm_at·up_axle_y).

설계(n362): 5×7 틀 두 개를 짧은 변이 아래로 가게 세워 안쪽 면 사이 40 mm(앞 틀 y −28~−20, 뒤 틀 20~28).
원통 축(9칸) = 두 틀 왼변 3번, 위 축(12칸) = 두 틀 왼변 7번(모두 앞뒤로 뚫린 구멍). 그림은 원통 0°(핀이 홈 맨 앞, 위 축이 가장 앞)."""
import ldraw as L
from ldraw import printed, mesh_of

import n362 as N

NO = 362
VIEW = dict(az=40, el=26)
FR, BK = N.FRONT, N.BACK
CZ, UZ = N.CYL_C[1], N.UP_C[1]
PHI = 0.0
ZP = N.pin_z(PHI)
UY0, UY1, ZIN = N.up_axle_y(PHI)

PRINTS = {
    'cyl_a': dict(dat='mm507-362-cyl-a.dat', title='MM507 362 Slant Groove Cylinder A (printed)', stl='362-cyl-a.stl',
                  label='홈 원통 아래 조각(심 달림)', icon='lego/print-362-cyl-a.svg', make=lambda: mesh_of(N.drum_a_at(PHI))),
    'cyl_b': dict(dat='mm507-362-cyl-b.dat', title='MM507 362 Slant Groove Cylinder B (printed)', stl='362-cyl-b.stl',
                  label='홈 원통 위 조각(뚜껑)', icon='lego/print-362-cyl-b.svg', make=lambda: mesh_of(N.drum_b_at(PHI))),
    'arm': dict(dat='mm507-362-pin-arm.dat', title='MM507 362 Pin Arm (printed)', stl='362-pin-arm.stl',
                label='핀 팔', icon='lego/print-362-pin-arm.svg', make=lambda: mesh_of(N.arm_at(PHI))),
}

STEPS = [
    dict(text='5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워, 안쪽 면 사이가 40 mm(5칸) 되게 앞뒤로 마주 놓아요. '
              '왼변(왼쪽 긴 변) 구멍은 아래부터 1~7번이고, 1·3·5·7번이 앞뒤로 뚫린 구멍이에요.',
         add=[L.frame(FR), L.frame(BK)]),
    dict(text='원통 두 조각을 맞대요(아래 조각의 작은 돌기가 위 조각의 작은 구멍에 들어가는 방향). 9칸 축(연회색)을 앞 틀 왼변 3번 → 반 부시(노랑) → 원통 → 반 부시 → '
              '뒤 틀 왼변 3번 차례로 꿰어요. 두 조각 사이 틈이 비스듬한 홈이에요.',
         add=[L.span('axle9', (0, N.AX9_Y[0], CZ), (0, N.AX9_Y[1], CZ)),
              L.along('half_bush', (0, -N.Y_IN + N.HB / 2, CZ), '+y'), L.along('half_bush', (0, N.Y_IN - N.HB / 2, CZ), '+y'),
              printed('cyl_a'), printed('cyl_b')]),
    dict(text='뒤 틀 밖으로 나온 9칸 축에 부시(연회색)와 12이 기어(검정) 손잡이를 끼워요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (0, N.Y_OUT + 4, CZ), '+y'), L.along('gear12', (0, N.Y_OUT + 12, CZ), '+y')],
         view=dict(az=215, el=26)),
    dict(text='핀 팔의 아래 구멍에 핀(검정)을 끝까지 꽂아요. 12칸 축(빨강)을 앞 틀 왼변 7번(위 모서리) → 핀 팔 → 뒤 틀 왼변 7번으로 꿰면서 핀을 원통 꼭대기 홈에 넣어요. '
              '축 앞쪽은 2칸 반쯤 남겨 둬요.',
         add=[L.span('axle12', (0, UY0, UZ), (0, UY1, UZ)), printed('arm'),
              L.along('pin', (0, ZP, N.PIN_TOP - 8.0), '+z')]),
    dict(text='앞 틀 밖으로 나온 12칸 축에 반 부시(노랑) → 홈 바퀴(검정, 드럼) → 반 부시를 끼워 축 끝에 맞춰요. 드럼과 앞 틀 사이가 20 mm 넘게 떠야 해요. '
              '손잡이를 돌리면 원통 꼭대기의 홈 자리가 앞뒤로 오가며 핀을 밀어, 위 축과 드럼이 돌지 않고 앞뒤로만 오가요.',
         add=[L.along('half_bush', (0, ZIN - 2, UZ), '+y'), L.along('disc6', (0, ZIN - 6, UZ), '+y'),
              L.along('half_bush', (0, ZIN - 10, UZ), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
