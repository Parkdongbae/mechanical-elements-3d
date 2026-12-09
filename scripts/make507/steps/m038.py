# -*- coding: utf-8 -*-
"""038 일정·변속 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n038.py 를 그대로 읽는다.

좌표: x 오른쪽, y 뒤, z 위. 7×11 틀을 긴 변이 아래로 가게 세움(y 0~8), 윗변 3번(x 0)·9번(x 48)은 앞뒤로 뚫린 구멍(z 0).
두 바퀴 [y −8, −0.2], 손잡이·앞 부시 [−16, −8], 뒤 부시 [8, 16]. 발: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀, 7칸 빔 둘.
그림 자세: 긴 부채꼴이 짧은 이를 미는 때(n038.TH_SHOW)."""
import ldraw as L
from ldraw import printed, mesh_of

import n038 as N

NO = 38
VIEW = dict(az=30, el=24)
F = N.FRAME
CD = N.CD
FY = sum(N.FRONT_Y) / 2
BY = sum(N.BACK_Y) / 2

PRINTS = {
    'drv': dict(dat='mm507-038-wheel-driver.dat', title='MM507 038 Driver Wheel (printed)', stl='038-wheel-driver.stl',
                label='구동 바퀴', icon='lego/print-038-wheel-driver.svg', make=lambda: mesh_of(N.wheel3d(True))),
    'dvn': dict(dat='mm507-038-wheel-driven.dat', title='MM507 038 Driven Wheel (printed)', stl='038-wheel-driven.stl',
                label='피동 바퀴', icon='lego/print-038-wheel-driven.svg', make=lambda: mesh_of(N.wheel3d(False))),
}
MESH = [('drv', 'dvn')]          # 두 바퀴의 이가 맞물림(n038 의 입체 검사에서 겹친 부피 0)

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번은 앞뒤로, 짝수 번은 옆으로 뚫려 있어요.',
         add=[L.frame(F)]),
    dict(text='아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요. '
              '발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]
             + [L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='4칸 축(검정) 두 개에 부시(연회색)를 끼우고 뒤에서 윗변 3번·9번(앞뒤로 뚫린 구멍)에 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (x, BY, 0.0), '+y') for x in (0.0, CD)] + [L.span('axle4', (x, N.AX_Y[0], 0.0), (x, N.AX_Y[1], 0.0)) for x in (0.0, CD)],
         view=dict(az=210, el=24)),
    dict(text='구동 바퀴를 3번 축에, 피동 바퀴를 9번 축에 끼워요. 구동의 긴 부채꼴이 피동의 짧은 이를 두 축 사이에서 물게 돌려 맞춰요.',
         add=[printed('drv'), printed('dvn')]),
    dict(text='구동 축 앞에 12이 기어(검정, 손잡이), 피동 축 앞에 부시(연회색)를 끼워요. 손잡이를 반시계로 천천히 돌리면 피동 바퀴가 빨라졌다 느려졌다 해요.',
         add=[L.along('gear12', (0.0, FY, 0.0), '+y'), L.along('bush', (CD, FY, 0.0), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
