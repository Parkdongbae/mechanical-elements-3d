# -*- coding: utf-8 -*-
"""412 캡스턴 밑의 유성 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n412.py 를 그대로 읽어 쓴다.
번호 파일 좌표(x 오른쪽, y 위, z 앞) → 단계 좌표(x 오른쪽, y 뒤, z 위): N.W(x, y, z) = (x, −z, y).

설계(n412): 세운 7×11 틀(뒤판 = 받침판)의 윗변 5번 = 가운데 축, 3번·7번 = 유성 축(모두 앞뒤로 뚫린 구멍).
아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 발로 단다.
고리 묶음(배럴) = 905 고리 + 5×7 틀(모서리 핀 4개) + T 빔(틀 윗변 3·5번에 핀 2개, 기둥 끝 구멍이 가운데 축 위에서 돎)."""
import ldraw as L
from ldraw import printed, mesh_of

import n412 as N

NO = 412
VIEW = dict(az=30, el=24)
W = N.W
F = N.FRAME
F5 = N.FRAME5
MESH = [('gear12', 'ring'), ('gear12', 'gear20')]

PRINTS = {
    'ring': dict(dat='mm507-412-905-ring-gear.dat', title='MM507 412 905 Ring Gear 44T (printed)', stl='905-ring-gear.stl',
                 label='905 고리 기어(공용)', icon='lego/print-905-ring-gear.svg', make=lambda: mesh_of(N.ring_at())),
}


def on_c(key, z0, z1, x=0.0):
    return L.along(key, W(x, 0, (z0 + z1) / 2), '+y')


PL = [x for x, _ in N.PLANETS]

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변·아랫변 구멍은 왼쪽부터 1~11번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. '
              '아랫변 2번·10번에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=4.0) for n in N.FOOT_K]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 뒤에서 둘째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', W(x, N.FOOT_Y, N.FOOT_Z[0]), W(x, N.FOOT_Y, N.FOOT_Z[1]), hole='z') for x in N.FOOT_X]),
    dict(text='3칸 축(노랑) 두 개의 뒤 끝에 반 부시(노랑)를 하나씩 끼우고, 틀 뒤에서 윗변 3번·7번 구멍에 꽂아요(유성 축). (그림은 뒤에서 본 모습)',
         add=[L.span('axle3', W(x, 0, N.AX_P[0]), W(x, 0, N.AX_P[1])) for x in PL] + [on_c('half_bush', *N.Z_BHB, x=x) for x in PL],
         view=dict(az=215, el=24)),
    dict(text='앞으로 나온 두 3칸 축에 반 부시(노랑) → 12이 기어(검정, 유성 기어)를 하나씩 끼워요. 축 앞 끝이 기어 앞면과 맞아요.',
         add=[on_c('half_bush', *N.Z_HB, x=x) for x in PL] + [on_c('gear12', *N.Z_GEAR, x=x) for x in PL]),
    dict(text='7칸 축(노랑) 뒤 끝에 반 부시(노랑)를 끼우고, 틀 뒤에서 윗변 5번 구멍(가운데)에 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle7', W(0, 0, N.AX_C[0]), W(0, 0, N.AX_C[1])), on_c('half_bush', *N.Z_BHB)],
         view=dict(az=215, el=24)),
    dict(text='앞으로 나온 7칸 축에 반 부시(노랑) → 20이 기어(황갈색, 가운데 기어) → 부시(연회색) 차례로 끼워요. 가운데 기어가 두 유성 기어 사이에 물려요.',
         add=[on_c('half_bush', *N.Z_HB), on_c('gear20', *N.Z_GEAR), on_c('bush', *N.Z_SBUSH)]),
    dict(text='고리 묶음(배럴) 만들기: 905 고리 기어(이가 안쪽)를 손에 들고 앞에 5×7 틀(검정)을 긴 변이 가로로 가게 대요. '
              '고리 귀 구멍 네 개와 틀 네 모서리 구멍을 핀(검정) 4개로 이어요. (그림은 끼울 자리에 그렸어요)',
         add=[printed('ring'), L.frame(F5)] + [L.along('pin', W(x, y, N.Z_FR[0]), '+y') for x, y in N.CM.RG_EARS]),
    dict(text='T 빔(노랑)을 기둥이 아래로 가게 틀 앞에 대고, 가로대 양 끝을 틀 위쪽 긴 변 3번·5번 구멍(틀 면에 수직)에 핀 2개로 달아요. '
              'T 빔 기둥 끝 구멍을 가운데 축에 끼우면 고리 안쪽 이가 두 유성 기어에 물려요.',
         add=[L.place('tbeam_yellow', W(0, 0, sum(N.Z_TB) / 2), z_to='+z', y_to='-y')] +
             [L.along('pin', W(x, y, N.Z_FR[1]), '+y') for x, y in N.TB_PINS]),
    dict(text='가운데 축 앞 끝에 반 부시(노랑) → 20이 기어(황갈색, 드럼머리 손잡이)를 끼워요. '
              '손잡이를 돌리면 가운데 기어가 유성 기어를 돌리고, 배럴(고리)이 반대쪽으로 천천히 돌아요.',
         add=[on_c('half_bush', *N.Z_FB), on_c('gear20', *N.Z_HANDLE)]),
]

AFTER = [N.GUIDE['steps'][-1]]
