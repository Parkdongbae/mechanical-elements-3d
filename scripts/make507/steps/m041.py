# -*- coding: utf-8 -*-
"""041 비스듬한 톱니 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n041.py 를 그대로 읽는다.

좌표: x 오른쪽, y 뒤, z 위. 7×11 틀을 긴 변이 아래로 가게 세움(y 0~8), 윗변 3번(x 0, 20이)·9번(x 48, 28이)은 앞뒤로 뚫린 구멍(z 0).
기어 이 [y −13, −1]·고리 [−1, 0](고리가 틀 쪽), 손잡이 [−21, −13], 뒤 부시 [8, 16]. 발: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀, 7칸 빔 둘."""
import ldraw as L
from ldraw import printed, mesh_of

import n041 as N

NO = 41
VIEW = dict(az=30, el=24)
F = N.FRAME
D = N.D


def on_y(key, x, y0, y1):
    return L.along(key, (x, (y0 + y1) / 2, 0.0), '+y')


PRINTS = {
    'ga': dict(dat='mm507-041-gear-20.dat', title='MM507 041 Helical Gear 20 (printed)', stl='041-gear-20.stl',
               label='비스듬한 이 기어 20이(구동)', icon='lego/print-041-gear-20.svg', make=lambda: mesh_of(N.gear3d('a'))),
    'gb': dict(dat='mm507-041-gear-28.dat', title='MM507 041 Helical Gear 28 (printed)', stl='041-gear-28.stl',
               label='비스듬한 이 기어 28이(피동)', icon='lego/print-041-gear-28.svg', make=lambda: mesh_of(N.gear3d('b'))),
}
MESH = [('ga', 'gb')]            # 두 기어의 이가 맞물림(n041 의 입체 검사에서 겹친 부피 0)

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번은 앞뒤로, 짝수 번은 옆으로 뚫려 있어요.',
         add=[L.frame(F)]),
    dict(text='아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요. '
              '발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]
             + [L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='5칸 축(연회색)에 부시(연회색)를 끼워 뒤에서 윗변 3번에, 4칸 축(검정)에 부시를 끼워 뒤에서 윗변 9번에 꽂아요(둘 다 앞뒤로 뚫린 구멍). (그림은 뒤에서 본 모습)',
         add=[on_y('bush', x, *N.BACK_Y) for x in (0.0, D)] + [L.span('axle5', (0.0, N.AX5_Y[0], 0.0), (0.0, N.AX5_Y[1], 0.0)),
                                                              L.span('axle4', (D, N.AX4_Y[0], 0.0), (D, N.AX4_Y[1], 0.0))],
         view=dict(az=210, el=24)),
    dict(text='28이 기어를 고리(작은 턱)가 틀 쪽을 보게 9번 축에 끼워요.',
         add=[printed('gb')]),
    dict(text='20이 기어를 고리가 틀 쪽을 보게 3번 축에 끼우면서 살살 돌려 28이 기어에 물려요(비스듬한 이라 돌리며 밀어 넣어요).',
         add=[printed('ga')]),
    dict(text='20이 기어 앞에 12이 기어(검정)를 손잡이로 끼워요. 손잡이를 돌리면 28이 기어가 반대 방향으로 0.71배 빠르기로 돌아요.',
         add=[on_y('gear12', 0.0, *N.KNOB_Y)]),
]

AFTER = ['손잡이를 돌리며 소리와 덜컹거림을 곧은 이 기어와 견주어 봐요. 기어가 앞이나 뒤로 밀리는 느낌이 있는지도 살펴봐요.']
