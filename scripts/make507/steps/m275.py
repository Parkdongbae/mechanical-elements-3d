# -*- coding: utf-8 -*-
"""275 웜과 랙 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n275.py 를 그대로 읽어 쓴다.
좌표: n275 의 조립 좌표 mm (x = 축 방향, 앞 틀(손잡이 쪽) 안쪽 면 x = 0, y = 앞뒤(윗변 1번 = 0), z = 위, 탁자 z = 0).
n275 의 계산은 면 좌표(가로, 위, 축 방향)로 하고 N.world() 로 바꾼다.

설계(n275): 5×7 틀 두 개를 긴 변이 아래로 가게 세움(103 과 같음). 윗변 3번 = 웜 축(12칸 축 + 903 웜), 윗변 1·5번 = 안내 축(11칸 축).
랙의 두 팔이 두 안내 축에 꿰이고, 웜이 랙 위에 얹혀 물린다."""
import math

import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n275 as N

NO = 275
VIEW = dict(az=30, el=30)      # 앞 오른쪽 위에서(손잡이는 앞 틀 바깥, 그림 왼쪽)

FA, FB = N.FRAMES["앞"], N.FRAMES["뒤"]
W = N.world


def _worm():
    """903 웜(반쪽 두 조각을 붙인 것) — n275 검사의 웜 자리(alpha0)와 같게, 보기용으로 면 수만 줄임"""
    w = CM.thread_solid(CM.worm_prof(), CM.WM_P, CM.WM_LEN, n_sec=72, per_turn=18)
    w = w - CM.prism(CM.cross_45(), -1, CM.WM_LEN + 1)
    return N.worm_world(N.alpha0(), w)


def _worm_edge(a, b):
    """웜은 두 끝면(x = 20.2, 35.8) 테두리만 선으로"""
    return any(abs(a[0] - x) < 1e-3 and abs(b[0] - x) < 1e-3 for x in (N.WZ, N.WZ + CM.WM_LEN))


def _rack_edge(a, b):
    """랙은 바깥 테두리(끝면·바닥·팔 윗면)만 선으로 — 깎인 이 홈의 잔 모서리는 빼고"""
    x0, x1 = 0.0, N.RL
    ends = any(abs(a[0] - x) < 1e-3 and abs(b[0] - x) < 1e-3 for x in (x0, x1))
    flat = any(abs(a[2] - z) < 1e-3 and abs(b[2] - z) < 1e-3 for z in (N.BAR_BOT, N.ARM_TOP))
    return ends or flat


PRINTS = {
    'rack': dict(dat='mm507-275-rack.dat', title='MM507 275 Rack for 903 Worm (printed)', stl='275-rack.stl',
                 label='랙(903 웜에 맞춘 비스듬한 이, 양 팔 안내 구멍)', icon='lego/print-275-rack.svg',
                 make=lambda: mesh_of(N.rack_stl_world(0.0)), edge=_rack_edge),   # 디스크의 STL 을 돌림만으로 놓음(그림 = 실물)
    'worm': dict(dat='mm507-903-worm.dat', title='MM507 903 Worm (printed, two halves glued)',
                 stl='903-worm-halves.stl', label='903 웜(반쪽 두 조각을 붙인 것)', icon='lego/print-903-worm-halves.svg',
                 make=lambda: mesh_of(_worm()), edge=_worm_edge),
}


def _on(key, xy, a, b):
    """축 방향(조립 x) 축 위 고리 부품(부시·반 부시·기어): 면 z 구간 a~b"""
    return L.along(key, W((*xy, (a + b) / 2)), '+x')


def _axle(key, xy, a, b):
    return L.span(key, W((*xy, a)), W((*xy, b)))


G0, G1 = N.GUIDES
S = N.STACK
assert [k for k, *_ in S] == ['gear12', 'half_bush', 'bush', 'bush', 'bush', 'bush', 'half_bush', 'half_bush']

STEPS = [
    dict(text='5×7 틀(검정) 두 개를 긴 변이 아래로 가게 세워 56 mm(7칸) 떨어지게 마주 놓아요. 위쪽 긴 변(윗변) 구멍은 앞쪽부터 1~7번이에요. '
              '1·3·5·7번은 틀 면을 곧게 꿰뚫는 구멍이고, 2·4·6번은 틀 면을 따라 뚫린 옆 구멍이에요.',
         add=[L.frame(FA), L.frame(FB)]),
    dict(text='랙을 이가 위로 오게 두 틀 사이에 놓고, 11칸 축(노랑) 두 개를 손잡이 쪽 틀 윗변 1번·5번 → 랙의 두 팔 구멍 → 반대쪽 틀 윗변 1번·5번으로 꿰어요(레일).',
         add=[printed('rack')] + [_axle('axle11', g, *N.AX11) for g in (G0, G1)]),
    dict(text='두 레일의 양 끝, 두 틀 바깥에 반 부시(노랑)를 하나씩 모두 4개 끼워 레일이 빠지지 않게 해요.',
         add=[_on('half_bush', g, a, b) for g in (G0, G1) for a, b in N.HB_GUIDE]),
    dict(text='12칸 축(빨강)에 12이 기어(검정) 손잡이를 끼우고, 손잡이 쪽 틀 윗변 3번 → 반 부시(노랑) → 부시(연회색) 2개 → 903 웜 → 부시 2개 → 반 부시 → 반대쪽 틀 윗변 3번 순으로 꿰어요. '
              '웜이 랙의 이에 내려앉게 랙을 조금 밀어 맞춰요.',
         add=[_axle('axle12', N.WORM, *N.AX12)] + [_on(k, N.WORM, a, b) for k, a, b in S[:7]] + [printed('worm')]),
    dict(text='반대쪽 틀 바깥으로 나온 12칸 축에 반 부시(노랑)를 끼워요. 손잡이를 돌리면 웜이 제자리에서 돌며 나사산이 랙의 이를 밀어, 랙이 레일을 따라 곧게 가요(한 바퀴에 3.14 mm).',
         add=[_on(*S[7][:1], N.WORM, *S[7][1:])]),
]

AFTER = [N.GUIDE['steps'][-1]]
