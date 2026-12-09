# -*- coding: utf-8 -*-
"""207 웜 두 개로 구동 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n207.py 를 그대로 읽어 쓴다(틀 좌표 mm, 틀 윗면 z 0, 왼쪽 아래 구멍 (0,0), 긴 변이 x).

설계(n207): 5×7 틀을 긴 변이 가로로 가게 눕힘. 웜 기어 축 = 아랫변 1번·5번(위아래 구멍), 발 = 아랫변 3·7번, 윗변 1·7번,
두 웜 받침 핀 = 윗변 3·5번. 웜 축 = x 방향, y 16, 높이 12."""
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import Point
from shapely.ops import unary_union

import common as CM
import parts as P
import ldraw as L
from ldraw import printed, mesh_of

import n207 as N

NO = 207
VIEW = dict(az=30, el=44)

F = N.FRAME
WR, WL = N.WR, N.WL
WY, ZW = N.WORM_Y, N.ZMID


def _wheel_coarse(layer=0.39, steps=12):
    """903 웜 기어(가운데 원점, z 0~T) — common.worm_wheel 과 같은 방법, 보기용으로 층을 두껍게(031 과 같음)"""
    hob_len = 26.0
    hob = CM.worm_full(hob_len, hob=True, with_hole=False)
    pieces = [CM.worm_place(hob, CM.WM_Z * (360.0 / CM.WM_Z) * j / steps, hob_len).rotate((0, 0, -(360.0 / CM.WM_Z) * j / steps))
              for j in range(steps)]
    cutter = mf.Manifold.batch_boolean(pieces, mf.OpType.Add)
    blank = Point(0, 0).buffer(CM.WHEEL_RA, 96).difference(P.cross_hole())
    n = int(round(CM.T / layer))
    lay = []
    for i in range(n):
        z0, z1 = CM.T * i / n, CM.T * (i + 1) / n
        cut = CM._evenodd(cutter.slice((z0 + z1) / 2).to_polygons()).buffer(0)
        allc = unary_union([affinity.rotate(cut, 360.0 / CM.WM_Z * k, origin=(0, 0)) for k in range(CM.WM_Z)])
        lay.append((blank.difference(allc).simplify(0.06), z0, z1))
    return CM.layers(lay).simplify(0.01)


_WC = []


def _wc():
    if not _WC:
        _WC.append(_wheel_coarse())
    return _WC[0]


def _wheel_edge(a, b):
    z0, z1 = N.WZ0, N.WZ0 + CM.T
    return all(abs(p[2] - z0) < 1e-3 or abs(p[2] - z1) < 1e-3 for p in (a, b))


def _worm_coarse():
    w = CM.thread_solid(CM.worm_prof(), CM.WM_P, CM.WM_LEN, n_sec=72, per_turn=18)
    return w - CM.prism(CM.cross_45(), -1, CM.WM_LEN + 1)


def _worm_R():
    """n207.worm_R_at(0) 과 같은 자리"""
    return CM.worm_place(_worm_coarse(), 0.0).translate((WR[0], WR[1], ZW - CM.T / 2))


def _worm_L():
    """n207.worm_L_at(0) 과 같은 자리(903 웜을 거울로)"""
    return CM.worm_place(_worm_coarse(), 0.0).mirror((1, 0, 0)).translate((WL[0], WL[1], ZW - CM.T / 2))


def _worm_edge(cx):
    def f(a, b):
        return any(abs(a[0] - x) < 1e-3 and abs(b[0] - x) < 1e-3 for x in (cx - CM.WM_LEN / 2, cx + CM.WM_LEN / 2))
    return f


def _crest(mirror):
    """나사산 마루의 두 테두리(나선) — worm_place 와 같은 돌림·옮김(왼나사는 x 거울)"""
    L_, P_ = CM.WM_LEN, CM.WM_P
    half = (P_ / 2 - CM.WM_BL) / 2 - CM.WM_M * math.tan(math.radians(20))
    r = CM.WM_RP + CM.WM_M + 0.02
    spin = math.radians(0.0 - 180.0 * L_ / P_)
    c = WL if mirror else WR
    out = []
    for off in (-half, half):
        for k in range(-1, int(L_ / P_) + 2):
            pts = []
            for i in range(73):
                f = 2 * math.pi * i / 72
                z = P_ * f / (2 * math.pi) + k * P_ + off
                if 0 <= z <= L_:
                    a = f + spin
                    lx, ly, lz = r * math.cos(a), r * math.sin(a), z - L_ / 2
                    pts.append(((-lz if mirror else lz) + c[0], ly + CM.WM_A + c[1], -lx + ZW))
                elif pts:
                    break
            out += list(zip(pts[:-1], pts[1:]))
    return out


PRINTS = {
    'wheelR': dict(dat='mm507-207-903-wheel.dat', title='MM507 207 903 Worm Wheel (printed)', stl='903-worm-wheel.stl',
                   label='903 웜 기어', icon='lego/print-903-worm-wheel.svg',
                   make=lambda: mesh_of(_wc().translate((WR[0], WR[1], N.WZ0))), edge=_wheel_edge),
    'wheelL': dict(dat='mm507-207-wheel-left.dat', title='MM507 207 Left-hand Worm Wheel (printed)', stl='207-wheel-left.stl',
                   label='왼나사 웜 기어(903 웜 기어를 거울로)', icon='lego/print-207-wheel-left.svg',
                   make=lambda: mesh_of(_wc().mirror((1, 0, 0)).translate((WL[0], WL[1], N.WZ0))), edge=_wheel_edge),
    'bracket': dict(dat='mm507-207-worm-bracket.dat', title='MM507 207 Double Worm Bracket (printed)', stl='207-worm-bracket.stl',
                    label='두 웜 받침(귀 넷)', icon='lego/print-207-worm-bracket.svg', make=lambda: mesh_of(N.bracket())),
    'wormR': dict(dat='mm507-207-903-worm.dat', title='MM507 207 903 Worm right-hand (printed)', stl='903-worm-halves.stl',
                  label='903 웜(반쪽 두 조각을 붙인 것)', icon='lego/print-903-worm-halves.svg',
                  make=lambda: mesh_of(_worm_R()), edge=_worm_edge(WR[0]), lines=lambda: _crest(False)),
    'wormL': dict(dat='mm507-207-worm-left.dat', title='MM507 207 Left-hand Worm (printed)', stl='207-worm-left-halves.stl',
                  label='왼나사 웜(반쪽 두 조각을 붙인 것)', icon='lego/print-207-worm-left-halves.svg',
                  make=lambda: mesh_of(_worm_L()), edge=_worm_edge(WL[0]), lines=lambda: _crest(True)),
}


def _on_wheel_axles(key, z0, z1):
    return [L.along(key, (c[0], c[1], (z0 + z1) / 2), '+z') for c in (WR, WL)]


WS = N.WSTACK
assert [k for k, _, _ in WS] == ['half_bush', 'bush', 'wheel', 'bush']

STEPS = [
    dict(text='5×7 틀(검정)을 긴 변이 가로로 가게 바닥에 눕혀요. 긴 변(아랫변·윗변) 구멍은 왼쪽부터 1~7번이고, 1·3·5·7번만 위아래로 뚫렸어요. '
              '아랫변 3번·7번, 윗변 1번·7번에 핀(검정)을 아래에서 꽂아 발로 써요.',
         add=[L.frame(F)] + [L.pin_at(F, e, n, '-z') for e, n in (('아랫변', 3), ('아랫변', 7), ('윗변', 1), ('윗변', 7))]),
    dict(text='두 웜 받침을 귀가 위로 오게 얹고, 핀 구멍 두 개를 윗변 3번·5번 구멍에 맞춰 핀(검정)을 위에서 꽂아요. 받침의 왼쪽 끝은 틀 밖으로 조금 나와요.',
         add=[printed('bracket')] + [L.pin_at(F, '윗변', n, '+z') for n in (3, 5)]),
    dict(text='5칸 축(연회색) 두 개의 한쪽 끝에 반 부시(노랑)를 끼우고, 틀 아래에서 아랫변 1번·5번 구멍(위아래로 뚫린 구멍)에 꽂아 올려요. '
              '(그림은 틀 아래에서 올려다본 모습)',
         add=_on_wheel_axles('half_bush', WS[0][1], WS[0][2])
             + [L.span('axle5', (c[0], c[1], N.AX5[1]), (c[0], c[1], N.AX5[0])) for c in (WR, WL)],
         view=dict(az=30, el=-32)),
    dict(text='위로 솟은 두 축에 부시(연회색)를 하나씩 끼워 틀 위까지 내려요.',
         add=_on_wheel_axles('bush', WS[1][1], WS[1][2])),
    dict(text='아랫변 1번 축에는 903 웜 기어를, 아랫변 5번 축에는 거울로 뒤집은 왼나사 웜 기어를 끼워 부시 위에 얹어요.',
         add=[printed('wheelR'), printed('wheelL')]),
    dict(text='두 웜 기어 위에 부시(연회색)를 하나씩 더 끼워 눌러 줘요.',
         add=_on_wheel_axles('bush', WS[3][1], WS[3][2])),
    dict(text='9칸 축(연회색)에 반 부시(노랑)를 끼우고 왼쪽 끝 귀부터 꿰면서 귀 → 903 웜(오른나사) → 귀 → 귀 → 왼나사 웜 → 귀 차례로 밀어요. '
              '두 웜이 각각 앞쪽 웜 기어에 물려요.',
         add=[L.span('axle9', (N.AX9[0], WY, ZW), (N.AX9[1], WY, ZW)), L.along('half_bush', (sum(N.X_HB) / 2, WY, ZW), '+x'),
              printed('wormR'), printed('wormL')]),
    dict(text='9칸 축 오른쪽 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 손잡이를 돌리면 두 웜 기어가 같은 빠르기로 서로 반대로 돌아요.',
         add=[L.along('gear12', (sum(N.X_G) / 2, WY, ZW), '+x')]),
]

AFTER = [N.GUIDE['steps'][-1]]
