# -*- coding: utf-8 -*-
"""216 안팎 결손 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n216.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위, 주축 = 원점. 세운 7×11 틀(긴 변이 아래) y 0~8, 주축 = 윗변 5번, 피니언 축 = 윗변 7번(x 16).
층(뒤 → 앞): 뒤 부시 y 8~16 → 틀 → 피니언·출력 부품의 이 층 → 출력 부품 앞판 → 12이 기어 손잡이.
그림 자세: 피니언이 작은 바퀴와 물림."""
import ldraw as L
from ldraw import printed, mesh_of

import n216 as N

NO = 216
VIEW = dict(az=30, el=20)
F = N.FRAME
D = N.D

PRINTS = {
    'gear': dict(dat='mm507-216-ring-and-wheel.dat', title='MM507 216 Ring and Wheel (printed)', stl='216-ring-and-wheel.stl',
                 label='안팎 결손 기어(고리 + 바퀴 한 몸)', icon='lego/print-216-ring-and-wheel.svg', make=lambda: mesh_of(N.print_at())),
}
MESH = [('gear12', 'gear')]      # 피니언이 고리·바퀴 이와 물림

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 뒤에서 3칸 축(노랑)을 부시(연회색)에 꿰어 윗변 7번 구멍에, 5칸 축(연회색)을 부시에 꿰어 윗변 5번 구멍에 앞으로 꽂아요. '
              '두 구멍 사이는 2칸(16 mm)이에요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle3', (D, N.AX3_Y[1], 0), (D, N.AX3_Y[0], 0)), L.span('axle5', (0, N.AX5_Y[1], 0), (0, N.AX5_Y[0], 0))]
             + [L.along('bush', (x, sum(N.Y_BUSH) / 2, 0), '+y') for x in (0, D)],
         view=dict(az=210, el=20)),
    dict(text='앞으로 나온 3칸 축에 12이 기어(검정, 피니언)를 틀 앞면까지 끼워요. 축 끝이 피니언 앞으로 나오지 않아요.',
         add=[L.along('gear12', (D, sum(N.Y_PIN) / 2, 0), '+y')]),
    dict(text='안팎 결손 기어를 앞판(살 셋)이 앞으로 오게 5칸 축에 끼워요. 피니언이 고리와 바퀴 사이 틈에 들어가 바퀴 이와 물려요.',
         add=[printed('gear')]),
    dict(text='5칸 축 앞 끝에 12이 기어(검정)를 손잡이로 끼워요. 손잡이를 고르게 돌리면 피니언이 바퀴와 물릴 때는 반대쪽으로 천천히, '
              '고리 안쪽 이와 물릴 때는 같은 쪽으로 빨리 돌아요. 앞판 창으로 피니언이 보여요.',
         add=[L.along('gear12', (0, sum(N.Y_KNOB) / 2, 0), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
