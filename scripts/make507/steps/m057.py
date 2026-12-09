# -*- coding: utf-8 -*-
"""057 내접 기어 이중 구동(유성 기어) — 그림으로 보는 조립 단계. 치수·자리는 items/n057.py 를 그대로 읽어 쓴다.
번호 파일 좌표(x 오른쪽, y 위, z 앞) → 단계 좌표(x 오른쪽, y 뒤, z 위): N.W(x, y, z) = (x, −z, y).

설계(n057): 세운 7×11 틀(뒤판)의 윗변 5번 = 가운데 축, 11번(오른쪽 위 모서리) = 손잡이 축(둘 다 앞뒤로 뚫린 구멍).
아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 발로 단다.
고리 묶음 = 905 고리 + 5×7 틀(모서리 핀 4개) + T 빔(틀 윗변 3·5번에 핀 2개) + 5칸 빔(T 빔 앞, 핀·3칸 핀) + 901 큰 도르래.
띠: 앞 = 열린 띠(L.band), 뒤 = 엇걸린 8자 띠(n057.crossed_loop 점 줄을 같은 관 모양으로)."""
import numpy as np

import ldraw as L
from ldraw import printed, mesh_of

import n057 as N

NO = 57
VIEW = dict(az=32, el=24)
W = N.W
F = N.FRAME
F5 = N.FRAME5
DD = N.DD
MESH = [('gear12', 'ring'), ('gear12', 'gear20')]

PRINTS = {
    'ring': dict(dat='mm507-057-905-ring-gear.dat', title='MM507 057 905 Ring Gear 44T (printed)', stl='905-ring-gear.stl',
                 label='905 고리 기어(공용)', icon='lego/print-905-ring-gear.svg', make=lambda: mesh_of(N.ring_at())),
    'pul_big': dict(dat='mm507-057-901-pulley-big.dat', title='MM507 057 901 Pulley Big (printed)', stl='901-pulley-big.stl',
                    label='901 큰 도르래(공용)', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_ring_at())),
    'pul_small': dict(dat='mm507-057-901-pulley-small.dat', title='MM507 057 901 Pulley Small (printed)', stl='901-pulley-small.stl',
                      label='901 작은 도르래(공용)', icon='lego/print-901-pulley-small.svg', make=lambda: mesh_of(N.pulley_sun_at())),
}
SHIFT_BIG = tuple(np.subtract(W(DD, 0, N.Z_BPUL[0]), W(0, 0, N.Z_FPUL[0])))      # 고리 앞 → 손잡이 뒤
SHIFT_SMALL = tuple(np.subtract(W(DD, 0, N.Z_DPUL[0]), W(0, 0, N.Z_BPUL[0])))    # 가운데 뒤 → 손잡이 앞


def on_c(key, z0, z1, x=0.0, y=0.0):
    return L.along(key, W(x, y, (z0 + z1) / 2), '+y')


def crossed_band():
    """뒤판 뒤 엇걸린(8자) 띠: 가운데 작은 도르래 ↔ 손잡이 큰 도르래(홈 바닥 + 굵기 반)"""
    zb = sum(N.Z_BPUL) / 2
    pts = N.crossed_loop((0.0, 0.0), N.R_SUN_P + 0.8, (DD, 0.0), N.R_DRIVE_B + 0.8, zb, lift=1.0)
    path = [W(*p) for p in pts]
    return dict(kind='shape', key='band_yellow', mesh=L._tube(path, 0.8, True), color=L.color_of('band_yellow'),
                pos=(0.0, 0.0, 0.0), m=np.eye(3))


ZF = (sum(N.Z_FPUL) + sum(N.Z_DPUL)) / 4          # 앞 두 도르래 홈 가운데 깊이(1 mm 차의 가운데)
Z_PIN3 = N.Z_TB[0] + 0.1 + 1.5 * N.T               # 3칸 핀 가운데(T 빔 뒷면 ~ 도르래 앞면)

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변·아랫변 구멍은 왼쪽부터 1~11번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. '
              '아랫변 2번·10번에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=4.0) for n in N.FOOT_K]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 뒤에서 둘째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', W(x, N.FOOT_Y, N.FOOT_Z[0]), W(x, N.FOOT_Y, N.FOOT_Z[1]), hole='z') for x in N.FOOT_X]),
    dict(text='7칸 축(노랑)에 901 작은 도르래 → 반 부시(노랑)를 끼우고, 틀 뒤에서 윗변 5번 구멍에 꽂아요(가운데 축). (그림은 뒤에서 본 모습)',
         add=[L.span('axle7', W(0, 0, N.AX_C[0]), W(0, 0, N.AX_C[1])), printed('pul_small'), on_c('half_bush', *N.Z_BHB)],
         view=dict(az=215, el=24)),
    dict(text='팔: 5칸 빔(자홍)의 1번·5번 구멍에 2칸 축(빨강)을 하나씩 앞으로 꽂아요. 빔 3번 구멍을 가운데 축에 끼워 뒤판 앞에 대요.',
         add=[L.beam('beam5', W(-16, 0, sum(N.Z_ARM) / 2), W(16, 0, sum(N.Z_ARM) / 2), hole='y')] +
             [L.span('axle2', W(x, 0, N.AX_P[0]), W(x, 0, N.AX_P[1])) for x in (-N.D, N.D)]),
    dict(text='두 2칸 축에 12이 기어(검정, 유성 기어)를 하나씩 끼워요. 축 앞 끝이 기어 앞면과 맞아요.',
         add=[on_c('gear12', *N.Z_GEAR, x=x) for x in (-N.D, N.D)]),
    dict(text='가운데 축에 20이 기어(황갈색, 가운데 기어) → 부시(연회색)를 끼워요. 가운데 기어가 두 유성 기어 사이에 물려요.',
         add=[on_c('gear20', *N.Z_GEAR), on_c('bush', *N.Z_SBUSH)]),
    dict(text='고리 묶음 만들기: 905 고리 기어(이가 안쪽)를 손에 들고 앞에 5×7 틀(검정)을 긴 변이 가로로 가게 대요. '
              '고리 귀 구멍 네 개와 틀 네 모서리 구멍을 핀(검정) 4개로 이어요. (그림은 끼울 자리에 그렸어요)',
         add=[printed('ring'), L.frame(F5)] + [L.along('pin', W(x, y, N.Z_FR[0]), '+y') for x, y in N.CM.RG_EARS]),
    dict(text='T 빔(노랑)을 기둥이 아래로 가게 틀 앞에 대고, 가로대 양 끝을 틀 위쪽 긴 변 3번·5번 구멍(틀 면에 수직)에 핀 2개로 달아요. '
              'T 빔 기둥 끝 구멍을 가운데 축에 끼우면 고리 안쪽 이가 두 유성 기어에 물려요. 축 앞 끝은 T 빔 앞면에서 멈춰요.',
         add=[L.place('tbeam_yellow', W(0, 0, sum(N.Z_TB) / 2), z_to='+z', y_to='-y')] +
             [L.along('pin', W(x, y, N.Z_FR[1]), '+y') for x, y in N.TB_PINS]),
    dict(text='T 빔 가로대 가운데 구멍에 핀(검정), 기둥 가운데 구멍에 3칸 핀(파랑)을 앞으로 꽂고, 5칸 빔(자홍)을 세로로 대어 5번·4번 구멍을 두 핀에 끼워요. '
              '3칸 핀 끝이 빔 앞으로 한 칸 나와요.',
         add=[L.along('pin', W(0, 16, N.Z_TB[1]), '+y'), L.along('pin3', W(0, 8, Z_PIN3), '+y'),
              L.beam('beam5', W(0, -16, sum(N.Z_FBM) / 2), W(0, 16, sum(N.Z_FBM) / 2), hole='y')]),
    dict(text='5칸 빔 2번 구멍에 핀(검정)을 앞으로 꽂고, 901 큰 도르래의 위·아래 핀 구멍을 3칸 핀 끝과 이 핀에 끼워요. 도르래 가운데 십자 구멍은 비어 있어요.',
         add=[L.along('pin', W(0, -8, N.Z_FBM[1]), '+y'), printed('pul_big')]),
    dict(text='11칸 축(노랑)에 901 큰 도르래 → 반 부시(노랑)를 끼우고, 틀 뒤에서 윗변 11번 구멍(오른쪽 위 모서리)에 꽂아요(손잡이 축). (그림은 뒤에서 본 모습)',
         add=[L.span('axle11', W(DD, 0, N.AX_D[0]), W(DD, 0, N.AX_D[1])), printed('pul_big', shift=SHIFT_BIG), on_c('half_bush', *N.Z_BHB, x=DD)],
         view=dict(az=215, el=24)),
    dict(text='앞으로 나온 11칸 축에 부시(연회색) 5개 → 901 작은 도르래 → 12이 기어(검정, 손잡이) 차례로 끼워요.',
         add=[on_c('bush', 8.0 * k, 8.0 * k + 8, x=DD) for k in range(N.N_DSP)] +
             [printed('pul_small', shift=SHIFT_SMALL), on_c('gear12', *N.Z_HANDLE, x=DD)]),
    dict(text='노랑 고무줄 하나를 앞의 두 도르래(손잡이 작은 것 ↔ 고리 큰 것)에 꼬지 않고 그대로 걸어요(열린 띠). 손잡이를 돌리면 고리가 손잡이와 같은 쪽으로 돌아요.',
         add=[L.band('band_yellow', [(W(0, 0, ZF), N.R_RING_P), (W(DD, 0, ZF), N.R_DRIVE_F)], normal='y')]),
    dict(text='다른 노랑 고무줄을 뒤판 뒤의 두 도르래(손잡이 큰 것 ↔ 가운데 작은 것)에 8자로 한 번 꼬아 걸어요(엇걸린 띠). (그림은 뒤에서 본 모습) '
              '손잡이를 돌리면 고리와 가운데 기어가 서로 반대쪽으로 돌고, 그 사이의 유성 기어가 팔을 천천히 돌려요.',
         add=[crossed_band()], view=dict(az=200, el=20)),
]

AFTER = [N.GUIDE['steps'][-1]]
