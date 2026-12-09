# -*- coding: utf-8 -*-
"""248 유니언 이음 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n248.py 를 그대로 읽어 쓴다.
좌표: n248 의 틀 좌표 mm (x 오른쪽, y 안쪽, z 위, 틀 아랫면 z = 0 · 윗면 z = 8, 왼쪽 아래 구멍 (0,0)).

설계(n248): 관 C 축(6칸) = 왼변 3번(위아래로 뚫린 구멍), 틀 밑 반 부시 → 틀 → 부시 → 904 나사 막대(관 C 의 나사 끝).
관 A 의 플랜지를 막대 꼭대기에 맞대고 유니언 너트 B(턱이 위)를 막대 나사에 조인 자리. 틀 네 모서리에 발 핀."""
import math

import common as CM
import parts as P
import ldraw as L
from ldraw import printed, mesh_of

import n248 as N

NO = 248
VIEW = dict(az=35, el=24)
F = N.FRAME
AX, AY = N.AXIS


def _rod():
    """904 나사 막대(보기용으로 면 수를 줄임) — n248.rod_at 과 같은 자리"""
    r = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12)
    return N.rod_at(r - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1))


def _nut():
    """유니언 너트 B(보기용으로 면 수를 줄임) — n248.nut_at 과 같은 자리(턱이 위)"""
    from shapely.geometry import Point
    out = CM.prism(N.hexagon(N.B_OUT), 0, N.B_H)
    lip = CM.prism(Point(0, 0).buffer(N.LIP_HOLE, 48), -1, N.LIP_T + 0.01)
    ch = CM.prism(Point(0, 0).buffer(N.CH_R, 48), N.LIP_T, N.LIP_T + N.CH_H)
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, N.TH_L + 2 * CM.SC_P, n_sec=48, per_turn=12).translate(
        (0, 0, N.LIP_T + N.CH_H - CM.SC_P))
    return N.nut_at(out - lip - ch - void)


def _ends(z0, z1):
    return lambda a, b: any(abs(a[2] - z) < 1e-3 and abs(b[2] - z) < 1e-3 for z in (z0, z1))


def _crest():
    """막대 나사산 마루 나선(선)"""
    out = []
    p, r = CM.SC_P, CM.SC_R + 0.02
    for k in range(int(CM.SC_LEN / p) + 1):
        pts = []
        for i in range(49):
            f = 2 * math.pi * i / 48
            z = p * f / (2 * math.pi) + k * p
            if z > CM.SC_LEN:
                break
            pts.append((AX + r * math.cos(f), AY + r * math.sin(f), N.ROD_Z[0] + z))
        out += list(zip(pts[:-1], pts[1:]))
    return out


Z_NUT = N.nut_z_tight()
Z_PIPE = N.ROD_Z[1]

PRINTS = {
    'rod': dict(dat='mm507-248-904-screw-rod.dat', title='MM507 904 Screw Rod (printed)', stl='904-screw-rod.stl',
                label='904 나사 막대(관 C 의 나사 끝)', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(_rod()),
                edge=_ends(*N.ROD_Z), lines=_crest),
    'pipe': dict(dat='mm507-248-pipe-a.dat', title='MM507 248 Pipe A with Flange (printed)', stl='248-pipe-a.stl',
                 label='관 A(아래 끝 플랜지)', icon='lego/print-248-pipe-a.svg', make=lambda: mesh_of(N.pipe_at())),
    'nut': dict(dat='mm507-248-union-nut.dat', title='MM507 248 Union Nut B (printed)', stl='248-union-nut.stl',
                label='유니언 너트 B', icon='lego/print-248-union-nut.svg', make=lambda: mesh_of(_nut()),
                edge=_ends(Z_NUT, Z_NUT + N.B_H)),
}

STEPS = [
    dict(text='5×7 틀(검정)을 탁자에 눕혀요. 긴 변(왼변·오른변) 구멍은 앞쪽부터 1~7번이에요. 네 모서리 구멍에 핀(검정)을 아래에서 꽂아 발로 써요.',
         add=[L.frame(F)] + [L.pin_at(F, s, n, '-z') for s, n in N.FEET]),
    dict(text='6칸 축(빨강) 아래 끝에 반 부시(노랑)를 끼우고, 틀 아래에서 왼변 3번 구멍(위아래로 뚫린 구멍)에 꽂아 올려요. (그림은 틀 아래에서 올려다본 모습)',
         add=[L.along('half_bush', (AX, AY, -N.HB / 2), '+z'), L.span('axle6', (AX, AY, N.AXC[0]), (AX, AY, N.AXC[1]))],
         view=dict(az=35, el=-30)),
    dict(text='틀 위로 솟은 축에 부시(연회색)를 끼워 틀 위까지 내려요.',
         add=[L.along('bush', (AX, AY, N.FT + N.BUSH / 2), '+z')]),
    dict(text='공용 904 나사 막대(관 C 의 나사 끝)를 축에 끝까지 끼워 부시 위에 얹어요. 막대 위쪽 20 mm 는 십자 구멍이 비어 있어요(관 C 의 속).',
         add=[printed('rod')]),
    dict(text='관 A 를 플랜지가 아래로 오게 들고, 유니언 너트 B 를 턱이 위로 오게 관 위에서 끼워 내려요. 관 A 의 플랜지를 막대 꼭대기 면에 맞대고, '
              '너트를 막대 나사에 돌려 넣어(위에서 볼 때 시계 방향) 턱이 플랜지를 누를 때까지 조여요.',
         add=[printed('pipe'), printed('nut')], view=dict(zoom=1.4, dx=-0.2, dy=0.3)),
]

AFTER = [N.GUIDE['steps'][-1]]
