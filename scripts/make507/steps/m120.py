# -*- coding: utf-8 -*-
"""120 집게형 기어 장치 — 그림으로 보는 조립 단계. 치수·자리는 items/n120.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 7×11 뒤판 [y 0, 8], 세로 빔 [−8, 0], 활 틀·20이 [−16, −8], 부채꼴·12이 [−24, −16].
세로 빔은 뒤판 아랫변·윗변 5번(앞뒤로 뚫린 구멍, x 0)에 핀으로 단다. 그림 자세는 두 턱을 맞댄(다문) 자세."""
from shapely.geometry import Point

import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n120 as N

NO = 120
VIEW = dict(az=28, el=22)
F = N.FRAME
FT = N.FR_T
PHI, A_S, A_R = N.angles(1.0)          # 다문 자세
PX, PZ = N.PIV                          # 피벗 = 빔 8번 (0, 16)
SX, SZ = N.SHAFT                        # 피니언 축 = 빔 5번 (0, −8)


def _ring_part():
    """활 틀 + 오른쪽 턱: 판(제 w 0~T)이 뒤, 턱 끝 덩어리가 앞 — 제 (u, v, w) → (u, −8 − w, 16 + v)"""
    m = CM.layers([(N.at_piv(N.ring_plan(), A_R), 0, CM.T), (N.at_piv(N.tipR(), A_R), CM.T - 0.01, 2 * CM.T)])
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, N.Y_RING[1], 0.0)))


def _sector_part():
    """부채꼴 + 왼쪽 턱: STL 은 앞에서 본 모양의 거울(n120.sector_make). 판을 앞으로 뒤집어 끼움 —
    제 (u, v, w) → (−u, −24 + w, v) (돌림이라 거울이 아님)"""
    pl, tp = N.mirror(N.at_piv(N.sector_plan(), A_S)), N.mirror(N.at_piv(N.tipL(), A_S))
    m = CM.layers([(pl, 0, CM.T), (tp, CM.T - 0.01, 2 * CM.T)])
    return m.transform(CM.mat([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], (0.0, N.Y_SEC[0], 0.0)))


PRINTS = {
    'ring': dict(dat='mm507-120-ring-jaw.dat', title='MM507 120 Inner Ring Rack + Right Jaw (printed)',
                 stl='120-ring-jaw.stl', label='안쪽 이 활 틀 + 오른쪽 턱', icon='lego/print-120-ring-jaw.svg',
                 make=lambda: mesh_of(_ring_part())),
    'sector': dict(dat='mm507-120-sector-jaw.dat', title='MM507 120 Outer Sector + Left Jaw (printed)',
                   stl='120-sector-jaw.stl', label='바깥 이 부채꼴 + 왼쪽 턱', icon='lego/print-120-sector-jaw.svg',
                   make=lambda: mesh_of(_sector_part())),
}

SS, PS = N.SHAFT_STACK, N.PIV_STACK


def _on(stack, k, key, x, z):
    return L.along(key, (x, (stack[k][1] + stack[k][2]) / 2, z), '+y')


STEPS = [
    dict(text='7×11 틀(자홍)을 세로로 세워 뒤판으로 써요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 5번·윗변 5번 구멍에 핀(검정)을 앞에서 꽂아요. 핀의 반은 앞으로 나와 있어요.',
         add=[L.frame(F), L.pin_at(F, '아랫변', 5, '-y'), L.pin_at(F, '윗변', 5, '-y')]),
    dict(text='11칸 빔(자홍)을 세로로 대고 1번·11번 구멍을 두 핀에 끼워요. 빔 구멍은 아래부터 1~11번이에요.',
         add=[L.beam('beam11', (0, -FT / 2, -40.0), (0, -FT / 2, 40.0), hole='y')]),
    dict(text='뒤판 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요. '
              '발이 앞쪽으로 길게 나와 뒤판이 앞으로 넘어지지 않아요.',
         add=[L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]
             + [L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='5칸 축(연회색) 두 개에 부시(연회색)를 하나씩 끼우고, 뒤에서 빔 5번(피니언 축)과 빔 8번(피벗 축) 구멍에 꽂아요. '
              '부시는 뒤판 빈칸 안에 들어가요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle5', (x, N.AX_Y[0], z), (x, N.AX_Y[1], z)) for x, z in (N.SHAFT, N.PIV)] +
             [_on(SS, 0, 'bush', SX, SZ), _on(PS, 0, 'bush', PX, PZ)],
         view=dict(az=208, el=22)),
    dict(text='피니언 축(아래 축)에 20이 기어(황갈색)를 끼워 빔에 닿게 해요.',
         add=[_on(SS, 2, 'gear20', SX, SZ)]),
    dict(text='「활 틀 + 오른쪽 턱」을 판이 뒤로 가게 피벗 축에 끼우면서 안쪽 이를 20이 기어에 물려요. 오른쪽 턱 끝 덩어리가 앞으로 나와요.',
         add=[printed('ring')]),
    dict(text='피니언 축에 12이 기어(검정)를 끼워 20이 기어 앞에 붙여요.',
         add=[_on(SS, 3, 'gear12', SX, SZ)]),
    dict(text='「부채꼴 + 왼쪽 턱」을 턱 끝 덩어리가 뒤로 가게 피벗 축에 끼우면서 바깥 이를 12이 기어에 물려요. 두 턱 끝이 맞닿게 맞춰요.',
         add=[printed('sector')]),
    dict(text='피벗 축 앞에 부시(연회색)를, 피니언 축 앞에 28이 기어(연회색)를 손잡이로 끼워요. '
              '손잡이를 반시계로 돌리면 부채꼴과 활 틀이 서로 반대로 돌아 두 턱이 다물어요.',
         add=[_on(PS, 4, 'bush', PX, PZ), _on(SS, 4, 'gear28', SX, SZ)]),
]
assert [SS[i][0] for i in (0, 2, 3, 4)] == ['bush', 'gear20', 'gear12', 'gear28'] and [PS[i][0] for i in (0, 4)] == ['bush', 'bush']

AFTER = [N.GUIDE['steps'][-1]]
