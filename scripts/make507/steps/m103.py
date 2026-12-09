# -*- coding: utf-8 -*-
"""103 나사로 미는 슬라이드 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n103.py 를 그대로 읽어 쓴다.
좌표: n103 의 좌표 mm (x = 나사 축 방향, 왼쪽 틀(손잡이 쪽) 안쪽 면 x = 0, y = 앞 → 뒤, z = 위, 탁자 z = 0).

설계(n103): 5×7 틀 두 개를 긴 변이 아래로 가게 세움. 윗변 3번 = 나사 축(12칸 축 + 904 나사 막대), 윗변 1·5번 = 안내 축(11칸 축).
904 너트(슬라이드)의 두 귀가 두 안내 축에 꿰인다."""
import math

import common as CM
import parts as P
import ldraw as L
from common import T
from ldraw import printed, mesh_of

import n103 as N

NO = 103
VIEW = dict(az=30, el=30)      # 앞 오른쪽 위에서(손잡이는 왼쪽 틀 바깥)

FA, FB = N.FRAMES["왼쪽"], N.FRAMES["오른쪽"]
SY, SZ = N.SCREW


def _rod():
    """904 나사 막대(보기용으로 면 수를 줄임) — 축 x 방향, x 4~52"""
    r = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12)
    r = r - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    return r.transform(CM.mat(N.RV, (N.ROD_X[0], SY, SZ)))


def _nut():
    """904 너트(슬라이드) — 처음 자리(막대 왼쪽 끝). 너트와 막대 시작 자리 차가 피치의 정수배라 나사산이 맞물린 자리"""
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, T + 2 * CM.SC_P, n_sec=48, per_turn=12).translate((0, 0, -CM.SC_P))
    n = CM.prism(CM.nut_plan_outer(), 0, T) - void
    return n.transform(CM.mat(N.RV, (N.slide_x(0), SY, SZ)))


def _ends(x0, x1):
    return lambda a, b: any(abs(a[0] - x) < 1e-3 and abs(b[0] - x) < 1e-3 for x in (x0, x1))


def _crest():
    """나사산 마루 가운데 나선(선): 막대 제 좌표 (r cos φ, r sin φ, p φ/2π + kp) → RV 로 돌려 조립 자리에"""
    out = []
    p, r = CM.SC_P, CM.SC_R + 0.02
    for k in range(int(CM.SC_LEN / p) + 1):
        pts = []
        for i in range(49):
            f = 2 * math.pi * i / 48
            z = p * f / (2 * math.pi) + k * p
            if z > CM.SC_LEN:
                break
            lx, ly = r * math.cos(f), r * math.sin(f)
            pts.append((N.ROD_X[0] + z, SY + lx, SZ + ly))
        out += list(zip(pts[:-1], pts[1:]))
    return out


PRINTS = {
    'rod': dict(dat='mm507-103-screw-rod.dat', title='MM507 904 Screw Rod (printed)', stl='904-screw-rod.stl',
                label='904 나사 막대', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(_rod()),
                edge=_ends(*N.ROD_X), lines=_crest),
    'nut': dict(dat='mm507-103-nut.dat', title='MM507 904 Nut (printed, slide)', stl='904-nut.stl',
                label='904 너트(슬라이드)', icon='lego/print-904-nut.svg', make=lambda: mesh_of(_nut()),
                edge=_ends(N.slide_x(0), N.slide_x(0) + T)),
}


def _on(key, yz, a, b):
    """x 방향 축 위 고리 부품(부시·반 부시·기어): x 구간 a~b"""
    return L.along(key, ((a + b) / 2, *yz), '+x')


def _axle(key, yz, a, b):
    return L.span(key, (a, *yz), (b, *yz))


G0, G1 = N.GUIDES
STEPS = [
    dict(text='5×7 틀(검정) 두 개를 긴 변이 아래로 가게 세워 56 mm(7칸) 떨어지게 마주 놓아요. 위쪽 긴 변(윗변) 구멍은 앞쪽부터 1~7번이에요. '
              '1·3·5·7번은 틀 면을 곧게 꿰뚫는 구멍이고, 2·4·6번은 틀 면을 따라 뚫린 옆 구멍이에요.',
         add=[L.frame(FA), L.frame(FB)]),
    dict(text='공용 904 너트(슬라이드)를 공용 904 나사 막대에 한쪽 끝까지 돌려 끼워 두 틀 사이에 놓아요. 너트의 두 귀가 앞뒤로 오게 해요.',
         add=[printed('rod'), printed('nut')]),
    dict(text='11칸 축(노랑) 두 개를 왼쪽 틀 윗변 1번·5번 → 너트의 두 귀 구멍 → 오른쪽 틀 윗변 1번·5번으로 꿰어요(레일).',
         add=[_axle('axle11', g, *N.AX11) for g in (G0, G1)]),
    dict(text='두 레일의 양 끝, 두 틀 바깥에 반 부시(노랑)를 하나씩 모두 4개 끼워 레일이 빠지지 않게 해요.',
         add=[_on('half_bush', g, a, b) for g in (G0, G1) for a, b in N.HB_GUIDE]),
    dict(text='12칸 축(빨강)에 12이 기어(검정) 손잡이를 끼우고, 왼쪽 틀 윗변 3번 → 반 부시(노랑) → 904 나사 막대 → 반 부시 → 오른쪽 틀 윗변 3번 순으로 꿰어요. (그림은 손잡이 쪽에서 본 모습)',
         add=[_axle('axle12', N.SCREW, *N.AX12), _on('gear12', N.SCREW, *N.GEAR_X)] +
             [_on('half_bush', N.SCREW, a, b) for a, b in N.HB_SCREW[:2]],
         view=dict(az=-38, el=24)),
    dict(text='오른쪽 틀 바깥으로 나온 12칸 축에 반 부시(노랑)를 끼워요. 손잡이를 왼쪽에서 볼 때 반시계로 돌리면 슬라이드가 레일을 따라 오른쪽으로 곧게 가요.',
         add=[_on('half_bush', N.SCREW, *N.HB_SCREW[2])]),
]

AFTER = [N.GUIDE['steps'][-1]]
