# -*- coding: utf-8 -*-
"""040 V자 톱니 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n040.py 를 그대로 읽는다.

좌표: x 오른쪽, y 뒤, z 위. 7×11 틀을 긴 변이 아래로 가게 세움(y 0~8), 윗변 3번(x 0)·9번(x 48)은 앞뒤로 뚫린 구멍(z 0).
V자 기어 [y −20, −4], 반 부시 [−4, 0], 손잡이 [−28, −20], 뒤 부시 [8, 16]. 발: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀, 7칸 빔 둘.
두 기어는 같은 STL 이고 피동 기어는 뒤집어 끼운다(n040.body_b = 뒤집은 모양)."""
import ldraw as L
from ldraw import printed, mesh_of

import n040 as N

NO = 40
VIEW = dict(az=30, el=24)
F = N.FRAME
D = N.D


def on_y(key, x, y0, y1):
    return L.along(key, (x, (y0 + y1) / 2, 0.0), '+y')


PRINTS = {
    'ga': dict(dat='mm507-040-herringbone-a.dat', title='MM507 040 Herringbone Gear 24 (printed)', stl='040-herringbone-24.stl',
               label='V자 이 기어 24이', icon='lego/print-040-herringbone-24.svg', make=lambda: mesh_of(N.gear3d('a'))),
    'gb': dict(dat='mm507-040-herringbone-b.dat', title='MM507 040 Herringbone Gear 24 flipped (printed)', stl='040-herringbone-24.stl',
               label='V자 이 기어 24이(뒤집어 끼움)', icon='lego/print-040-herringbone-24.svg', make=lambda: mesh_of(N.gear3d('b'))),
}
MESH = [('ga', 'gb')]            # 두 기어의 이가 맞물림(n040 의 입체 검사에서 겹친 부피 0)

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번은 앞뒤로, 짝수 번은 옆으로 뚫려 있어요.',
         add=[L.frame(F)]),
    dict(text='아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요. '
              '발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]
             + [L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='6칸 축(빨강)과 5칸 축(연회색)에 반 부시(노랑)를 하나씩 끼워요. (그림은 두 축을 틀에 꽂은 뒤의 자리)',
         add=[L.span('axle6', (0.0, N.AX6_Y[0], 0.0), (0.0, N.AX6_Y[1], 0.0)), L.span('axle5', (D, N.AX5_Y[0], 0.0), (D, N.AX5_Y[1], 0.0))]
             + [on_y('half_bush', x, *N.HB_Y) for x in (0.0, D)], view=dict(zoom=1.3)),
    dict(text='두 축에 V자 기어를 하나씩 반 부시 앞에 끼워요. 5칸 축의 기어는 뒤집어서 끼워 두 기어의 V 가 맞물리게 해요.',
         add=[printed('ga'), printed('gb')]),
    dict(text='두 기어를 손으로 맞물린 채, 두 축을 함께 앞에서 윗변 3번(6칸 축)·9번(5칸 축)에 꽂고, 틀 뒤로 나온 축 끝에 부시(연회색)를 끼워요. '
              'V자 이는 한쪽 기어만 축 쪽으로 밀어 넣을 수 없어요. (그림은 뒤에서 본 모습)',
         add=[on_y('bush', x, *N.BACK_Y) for x in (0.0, D)], view=dict(az=210, el=24)),
    dict(text='3번 축 앞 끝에 12이 기어(검정)를 손잡이로 끼워요. 손잡이를 돌리면 두 기어가 반대 방향으로 같은 빠르기로 돌아요.',
         add=[on_y('gear12', 0.0, *N.KNOB_Y)]),
]

AFTER = ['손잡이를 돌리며 두 기어가 도는 방향과 빠르기를 봐요. 힘을 주어 돌려도 기어가 축 쪽으로 밀리지 않는지 살펴봐요.']
