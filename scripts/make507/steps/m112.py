# -*- coding: utf-8 -*-
"""112 페르시아식 드릴 — 그림으로 보는 조립 단계. 치수·자리는 items/n112.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 높이, z = 축 방향, 앞 틀 안쪽 면 z 0) → 단계 좌표(x, y 안쪽, z 위)는 돌림 하나로 바꾼다:
  (x, y, z) → (x, −z, y)   (거울이 아니라 돌림)
그래서 그림 앞쪽(−y)이 n112 의 뒤 틀(12이 기어 쪽), 그림 뒤쪽이 앞 틀이다. 구멍 번호는 그림 앞에서 보고 센다
(왼쪽 아래가 1번, 왼변은 아래에서부터) — n112 의 글과 같은 번호다."""
import common as CM
import holes as HO
import ldraw as L
from ldraw import printed, mesh_of

import n112 as N

NO = 112
VIEW = dict(az=32, el=26)        # 그림 앞 오른쪽 위에서(왼변 축 끝이 틀 밖으로 보이게)

T = N.T
GAP = N.GAP
HB = N.HB
SX, SY = N.SHAFT
ZN = N.HB + 0.5                  # 너트 처음 자리(앞 끝)
MAT = [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]     # n112 좌표 → 단계 좌표


def W(x, y, z):
    return (x, -z, y)


def _frame(zc):
    return HO.Frame('frame5x7', at=W(0, 0, zc), i='+x', j='+z')


FA = _frame(-HO.THICK / 2)          # 앞 틀(안쪽 면 z 0) — 그림 뒤쪽
FB = _frame(GAP + HO.THICK / 2)     # 뒤 틀(안쪽 면 z GAP) — 그림 앞쪽


def _stock():
    """급한 나사 몸통(12줄) — n112.stock 과 같은 방법, 보기용으로 면 수만 줄임. 너트 홈과 맞게 돌린 자리(n112.stock_at)"""
    rod = CM.thread_solid(N.prof, N.LEAD, N.LS, n_sec=144, per_turn=48) - CM.prism(N.P.cross_hole(), -1, N.LS + 1)
    return rod.rotate((0, 0, 360.0 * (N.ZS[0] - ZN) / N.LEAD)).translate((SX, SY, N.ZS[0])).transform(MAT)


def _nut():
    v = CM.thread_solid(N.void, N.LEAD, T + 2 * N.PS, n_sec=144, per_turn=48).translate((0, 0, -N.PS))
    m = CM.prism(N.nut_plan(), 0, T) - v
    return m.rotate((0, 0, N.NUT_TURN)).translate((SX, SY, ZN)).transform(MAT)


def _flat(ys):
    return lambda a, b: any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in ys)


PRINTS = {
    'nut': dict(dat='mm507-112-nut.dat', title='MM507 112 Push Nut (printed)', stl='112-nut.stl',
                label='미는 너트(귀 달림)', icon='lego/print-112-nut.svg', make=lambda: mesh_of(_nut()), edge=_flat((-ZN, -ZN - T))),
    'stock': dict(dat='mm507-112-steep-stock.dat', title='MM507 112 Steep 12-start Screw Stock (printed)', stl='112-steep-stock.stl',
                  label='급한 나사 몸통(12줄)', icon='lego/print-112-steep-stock.svg', make=lambda: mesh_of(_stock()),
                  edge=_flat((-N.ZS[0], -N.ZS[1]))),
}


def _ax(key, p, z0, z1):
    return L.span(key, W(*p, z0), W(*p, z1))


def _hb(p, z):
    return L.along('half_bush', W(*p, z), '-y')


STEPS = [
    dict(text='5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 72 mm(9칸) 떨어지게 마주 놓아요(앞쪽 틀에 나중에 12이 기어를 달아요). '
              '구멍은 그림 앞에서 볼 때 왼쪽 아래가 1번이고, 왼변은 아래에서부터 1~7번이에요. '
              '앞뒤로 뚫린 구멍은 왼변·오른변 1·3·5·7번뿐이라, 세 축을 모두 왼변 3·5·7번에 꽂아요.',
         add=[L.frame(FA), L.frame(FB)]),
    dict(text='미는 너트를 귀가 위아래, 미는 머리가 틀 안쪽(오른쪽)을 보게 두 틀 사이에 들어요. '
              '11칸 축(노랑) 두 개를 뒤쪽 틀 왼변 3번·7번 → 반 부시(노랑) → 너트 귀 구멍 → 반 부시 → 앞쪽 틀 같은 구멍으로 꿰어요. '
              '반 부시는 틀 안쪽 면에 붙여요.',
         add=[printed('nut')] + [_ax('axle11', g, -T, -T + 88) for g in N.GUIDES] +
             [_hb(g, z) for g in N.GUIDES for z in (HB / 2, GAP - HB / 2)]),
    dict(text='급한 나사 몸통을 너트 가운데 구멍에 돌려 끼워, 두 틀 사이(왼변 5번 높이)에 놓아요.',
         add=[printed('stock')]),
    dict(text='12칸 축(빨강)을 뒤쪽 틀 왼변 5번 → 반 부시 → 몸통 십자 구멍 → 반 부시 → 앞쪽 틀 왼변 5번으로 꿰어요.',
         add=[_ax('axle12', N.SHAFT, -T, -T + 96), _hb(N.SHAFT, HB / 2), _hb(N.SHAFT, GAP - HB / 2)]),
    dict(text='앞쪽 틀 바깥으로 나온 12칸 축 끝에 12이 기어(검정)를 끼워요. 너트 머리를 손가락으로 밀었다 당기면 '
              '몸통과 12이 기어가 한쪽·반대쪽으로 번갈아 돌아요.',
         add=[L.along('gear12', W(*N.SHAFT, GAP + T + T / 2), '-y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
