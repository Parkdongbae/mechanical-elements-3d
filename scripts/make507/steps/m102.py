# -*- coding: utf-8 -*-
"""102 볼트와 너트 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n102.py 를 그대로 읽어 쓴다.
좌표: n102 의 틀 좌표 mm (x 오른쪽, y 안쪽, z 위, 틀 아랫면 z = 0 · 윗면 z = 8, 왼쪽 아래 구멍 (0,0)).

설계(n102): 축 셋 = 왼변 1·3·5번(위아래로 뚫린 구멍). 가운데 9칸 축 = 볼트(904 나사 막대를 끼움), 양옆 8칸 축 = 너트 안내 축.
너트(904)의 두 귀는 y 방향(앞뒤)으로 놓여 두 안내 축에 꿰인다."""
import math

import common as CM
import parts as P
import ldraw as L
from common import T
from ldraw import printed, mesh_of

import n102 as N

NO = 102
VIEW = dict(az=-58, el=26)     # 왼쪽 앞에서 비스듬히(축 셋이 줄지어 보이게)

F = N.FRAME
BX, BY = N.BOLT
TURN = 90.0                    # 너트 귀가 y 방향이 되게 z 둘레로 돌림(막대도 같이 돌려 나사산 자리를 맞춤)


def _rod():
    """904 나사 막대(보기용으로 면 수를 줄임) — 조립 자리: 축 (0, 16), z 8~56"""
    r = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12)
    r = r - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    return r.rotate((0, 0, TURN)).translate((BX, BY, N.ROD_Z[0]))


def _nut():
    """904 너트 — 처음 자리(틀 위). 너트 아랫면과 막대 아랫면 높이 차가 피치의 정수배라 나사산이 맞물린 자리"""
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, T + 2 * CM.SC_P, n_sec=48, per_turn=12).translate((0, 0, -CM.SC_P))
    n = CM.prism(CM.nut_plan_outer(), 0, T) - void
    return n.rotate((0, 0, TURN)).translate((BX, BY, N.NUT_Z0))


def _ends(z0, z1):
    return lambda a, b: any(abs(a[2] - z) < 1e-3 and abs(b[2] - z) < 1e-3 for z in (z0, z1))


def _crest():
    """나사산 마루 가운데 나선(선) — thread_solid 의 r(φ, z) = prof(z − p·φ/2π) 가 가장 큰 곳"""
    out = []
    p, r = CM.SC_P, CM.SC_R + 0.02
    for k in range(int(CM.SC_LEN / p) + 1):
        pts = []
        for i in range(49):
            f = 2 * math.pi * i / 48
            z = p * f / (2 * math.pi) + k * p
            if z > CM.SC_LEN:
                break
            a = f + math.radians(TURN)
            pts.append((BX + r * math.cos(a), BY + r * math.sin(a), N.ROD_Z[0] + z))
        out += list(zip(pts[:-1], pts[1:]))
    return out


PRINTS = {
    'rod': dict(dat='mm507-102-screw-rod.dat', title='MM507 904 Screw Rod (printed)', stl='904-screw-rod.stl',
                label='904 나사 막대', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(_rod()),
                edge=_ends(*N.ROD_Z), lines=_crest),
    'nut': dict(dat='mm507-102-nut.dat', title='MM507 904 Nut (printed)', stl='904-nut.stl',
                label='904 너트', icon='lego/print-904-nut.svg', make=lambda: mesh_of(_nut()),
                edge=_ends(N.NUT_Z0, N.NUT_Z0 + T)),
}


def _axle(key, xy, z0, z1):
    return L.span(key, (*xy, z0), (*xy, z1))


STEPS = [
    dict(text='5×7 틀(검정)을 탁자에 눕혀요. 긴 변(왼변)의 구멍을 앞쪽부터 1~7번이라고 해요. 1·3·5·7번은 위아래로 뚫린 구멍이에요.',
         add=[L.frame(F)]),
    dict(text='8칸 축(검정) 두 개를 왼변 1번·5번 구멍에 끝까지 꽂아 세워요. 축 끝이 탁자에 닿아요(너트 안내 축).',
         add=[_axle('axle8', g, *N.AX8) for g in N.GUIDES]),
    dict(text='9칸 축(연회색)을 가운데 왼변 3번 구멍에 끝까지 꽂아 세워요(볼트 축).',
         add=[_axle('axle9', N.BOLT, *N.AX9)]),
    dict(text='공용 904 나사 막대를 9칸 축 위에서 끼워 내려 틀 위에 얹어요.',
         add=[printed('rod')]),
    dict(text='공용 904 너트를 막대 꼭대기에 얹고 양 귀 구멍에 두 안내 축을 꿰어요. 9칸 축을 돌려 너트를 틀 위까지 내려요. 너트는 이제 돌지 못해요.',
         add=[printed('nut')]),
    dict(text='5칸 빔(자홍)의 1·3·5번 구멍을 세 축 꼭대기에 끼워 묶어요.',
         add=[L.beam('beam5', (BX, N.GUIDES[0][1], sum(N.TOP_Z) / 2), (BX, N.GUIDES[1][1], sum(N.TOP_Z) / 2), hole='z')]),
    dict(text='볼트 축 꼭대기에 12이 기어(검정)를 끼워 머리로 써요. 머리를 위에서 볼 때 시계 방향으로 돌리면 너트가 곧게 올라가요.',
         add=[L.along('gear12', (BX, BY, sum(N.HEAD_Z) / 2), '+z')]),
]

AFTER = []
