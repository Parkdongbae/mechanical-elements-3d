# -*- coding: utf-8 -*-
"""094 가변 크랭크 — 그림으로 보는 조립 단계. 치수·자리는 items/n094.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 7×11 틀 [y 0, 8], 윗변 5번 = 축 (0, 4, 0).
그림 자세: 볼트 반지름 약 22.7 mm 로 묶음(앞판 0°)."""
import ldraw as L
from ldraw import printed, mesh_of

import n094 as N

NO = 94
VIEW = dict(az=28, el=22)
F = N.FRAME
S_BIG, D_BIG, _ = min(N.lock_states(), key=lambda x: abs(x[2] - 22.7))
(BX, BZ), (LX, LZ) = N.pins_at(S_BIG)

PRINTS = {
    'back': dict(dat='mm507-094-spiral-groove-plate.dat', title='MM507 094 Spiral Groove Plate (printed)', stl='094-spiral-groove-plate.stl',
                 label='나선 홈 판(뒤)', icon='lego/print-094-spiral-groove-plate.svg', make=lambda: mesh_of(N.back_at(D_BIG))),
    'front': dict(dat='mm507-094-radial-slot-plate.dat', title='MM507 094 Radial Slot Plate (printed)', stl='094-radial-slot-plate.stl',
                  label='방사 홈 판(앞)', icon='lego/print-094-radial-slot-plate.svg', make=lambda: mesh_of(N.front_at(0.0))),
}


def _y(a, b):
    return (a + b) / 2


STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='5칸 축(연회색) 뒤 끝에 12이 기어(검정, 손잡이)를 끼우고, 틀 윗변 5번 구멍(앞뒤로 뚫린 구멍)에 뒤에서 꽂아 앞으로 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle5', (0, N.AX5_Y[1], 0), (0, N.AX5_Y[0], 0)), L.along('gear12', (0, _y(*N.Y_KNOB), 0), '+y')],
         view=dict(az=208, el=22)),
    dict(text='나선 홈 판을 홈이 앞을 보게 들고, 가운데 둥근 구멍을 축에 끼워 틀 앞면까지 밀어요. 이 판은 축 위에서 헛돌아요.',
         add=[printed('back')]),
    dict(text='방사 홈 판(십자 구멍)을 축에 끼워 나선 홈 판 앞에 대고, 앞에 반 부시(노랑)를 끼워 막아요. 이 판은 축과 함께 돌아요.',
         add=[printed('front'), L.along('half_bush', (0, _y(*N.Y_HB), 0), '+y')]),
    dict(text='앞판 잠금 구멍에서 시계 방향으로 세 번째 방사 홈(240° 홈)이 나선 홈과 겹치는 곳에 핀(검정)을 앞에서 꽂아 볼트로 써요. '
              '앞판 잠금 구멍과 뒤판 잠금 구멍 하나가 겹치게 뒤판을 돌려 맞추고, 핀(검정)을 꽂아 두 판을 묶어요.',
         add=[L.span('pin', (BX, N.PIN_Y[0], BZ), (BX, N.PIN_Y[1], BZ)), L.span('pin', (LX, N.PIN_Y[0], LZ), (LX, N.PIN_Y[1], LZ))],
         view=dict(zoom=1.12)),
]

AFTER = [N.GUIDE['steps'][-1]]
