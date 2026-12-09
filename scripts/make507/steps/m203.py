# -*- coding: utf-8 -*-
"""203 굽은 홈 팔의 진동 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n203.py 를 그대로 읽어 쓴다(세운 자리: x 오른쪽, y 뒤(앞 = −y), z 위, 틀 왼쪽 아래 구멍 (0, ·, 0)).

설계(n203): 7×11 틀을 긴 변이 가로가 되게 세우고(손잡이가 책상에 닿지 않게 책 그림을 180° 돌린 자리) 아랫변 2번·10번에 핀을 아래로 꽂아
7칸 빔 둘을 발로. O1 = 윗변 9번(4칸 축: 틀 → 부시 → 굽은 홈 팔 → 반 부시), O2 = 왼변 3번(마찰 없는 핀 → 9칸 빔 2번 구멍).
9칸 빔 9번 구멍의 핀이 굽은 팔의 홈 속을 지난다. 그림은 굽은 팔이 가운데(N.TH1_FIG)."""
import ldraw as L
from ldraw import printed, mesh_of

import n203 as N

NO = 203
VIEW = dict(az=28, el=22)

F = N.FRAME
H1, H9 = N.beam_ends()
YB = sum(N.Y_BEAM) / 2


def _edge(a, b):
    return abs(a[1] - b[1]) < 1e-3


PRINTS = {
    'arm': dict(dat='mm507-203-curved-slot-arm.dat', title='MM507 203 Curved Slot Arm (printed)', stl='203-curved-slot-arm.stl',
                label='J 자 굽은 홈 팔', icon='lego/print-203-curved-slot-arm.svg', make=lambda: mesh_of(N.arm_at()), edge=_edge),
}

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 가로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변 구멍은 아래부터 1~7번이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=4.0) for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 가운데 4번 구멍을 두 핀에 끼워 발로 써요. 이제 틀이 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='마찰 없는 핀(연회색)을 틀 왼변 3번 구멍(O2, 앞뒤로 뚫린 구멍)에 뒤에서 꽂고, 9칸 빔(검정, 곧은 팔) 2번 구멍을 끼워요. 1번 구멍은 틀 밖 왼쪽으로 나오고, 빔은 오른쪽으로 뻗어요.',
         add=[L.pin_at(F, '왼변', 3, '-y', key='pin_free'), L.beam('beam9', N.W3(H1, YB), N.W3(H9, YB), hole='y')]),
    dict(text='9칸 빔 9번 구멍(끝)에 핀(검정)을 뒤에서 꽂아 앞으로 반 나오게 해요. 이 핀이 굽은 팔의 홈 속을 지나요.',
         add=[L.along('pin', N.W3(H9, N.Y_BEAM[0]), '-y')]),
    dict(text='4칸 축(검정)을 틀 윗변 9번 구멍(O1)에 뒤에서 꽂고, 앞에 부시(연회색)를 끼워 틀에 붙여요.',
         add=[L.span('axle4', N.W3(N.O1W, N.AX4[1]), N.W3(N.O1W, N.AX4[0])), L.along('bush', N.W3(N.O1W, YB), '+y')]),
    dict(text='굽은 홈 팔을 뽑을 때 바닥에 닿았던 면이 틀 쪽을 보게, 손잡이가 위로 가게 들고 가운데 구멍을 O1 축에 끼우면서 9칸 빔 끝 핀을 홈에 넣어요.',
         add=[printed('arm')], hook=[('pin', 'arm')]),
    dict(text='O1 축 앞 끝에 반 부시(노랑)를 끼워 막아요. 손잡이를 고른 빠르기로 좌우로 흔들면, 핀이 홈의 곧은 부분에 있을 때 곧은 팔은 거의 멈추고 굽은 부분에 들면 빨리 움직여요.',
         add=[L.along('half_bush', N.W3(N.O1W, sum(N.Y_HB) / 2), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
