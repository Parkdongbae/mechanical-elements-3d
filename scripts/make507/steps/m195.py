# -*- coding: utf-8 -*-
"""195 웜으로 구동하는 이송 롤러 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n195.py 를 그대로 읽어 쓴다(틀 좌표 mm, 틀 윗면 z 0, 왼쪽 아래 구멍 (0,0)).

설계(n195): 웜 기어 A 축 = 왼변 3번, B 축 = 오른변 3번(둘 다 위아래 구멍), 웜 축 = y 방향 x 16 높이 12 —
앞·뒤 T 빔(아랫변·윗변 2·4번 옆 구멍에 핀)의 기둥 맨 위 구멍이 받친다(031 과 같은 방법). 두 축 위에 901 큰 도르래."""
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import Point
from shapely.ops import unary_union

import common as CM
import parts as P
import ldraw as L
from ldraw import printed, mesh_of

import n195 as N

NO = 195
VIEW = dict(az=38, el=44)

F = N.FRAME
FR_T = N.FR_T
AX = N.WORM_C[0]              # 웜 축 x 16
ZW = N.ZW                     # 웜 축 높이 12
WB = N.WB


def _wheel_coarse(layer=0.39, steps=12):
    """903 웜 기어(가운데 원점, z 0~T) — common.worm_wheel 과 같은 방법, 보기용으로 층을 두껍게 해서 면 수를 줄임(031 과 같음)"""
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


def _wheelB():
    """n195.wheelB_at(0) 과 같은 자리"""
    return N._turn(_wc()).translate((WB[0], WB[1], N.WZ0))


def _wheelA():
    """n195.wheelA_at(0) 과 같은 자리(웜 반대편, 맞물리는 각 phase_A)"""
    return _wc().rotate((0, 0, N.phase_A())).translate((N.WA[0], N.WA[1], N.WZ0))


def _wheel_edge(a, b):
    z0, z1 = N.WZ0, N.WZ0 + CM.T
    return all(abs(p[2] - z0) < 1e-3 or abs(p[2] - z1) < 1e-3 for p in (a, b))


def _worm():
    """903 웜 — n195.worm_at(0) 과 같은 자리, 보기용으로 면 수만 줄임"""
    w = CM.thread_solid(CM.worm_prof(), CM.WM_P, CM.WM_LEN, n_sec=72, per_turn=18)
    w = w - CM.prism(CM.cross_45(), -1, CM.WM_LEN + 1)
    return N._turn(CM.worm_place(w, 0.0)).translate((WB[0], WB[1], N.WZ0 + N.DZ))


def _worm_edge(a, b):
    return any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in N.WORM_Y)


def _worm_crest_lines():
    """나사산 마루의 두 테두리(나선) — m031 과 같은 계산, 자리는 B 짝을 90° 돌린 것"""
    L_, P_ = CM.WM_LEN, CM.WM_P
    half = (P_ / 2 - CM.WM_BL) / 2 - CM.WM_M * math.tan(math.radians(20))
    r = CM.WM_RP + CM.WM_M + 0.02
    spin = math.radians(0.0 - 180.0 * L_ / P_)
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
                    X, Y, Z = lz, ly + CM.WM_A, -lx + CM.T / 2 + N.WZ0 + N.DZ
                    pts.append((-Y + WB[0], X + WB[1], Z))
                elif pts:
                    break
            out += list(zip(pts[:-1], pts[1:]))
    return out


def _pulley_edge(a, b):
    """도르래는 윗면·아랫면과 홈 테두리 원만(둥글게 돌린 면의 잔 모서리는 빼고)"""
    return abs(a[2] - b[2]) < 1e-3


PRINTS = {
    'wheelA': dict(dat='mm507-195-903-wheel-a.dat', title='MM507 195 903 Worm Wheel A (printed)', stl='903-worm-wheel.stl',
                   label='903 웜 기어', icon='lego/print-903-worm-wheel.svg', make=lambda: mesh_of(_wheelA()), edge=_wheel_edge),
    'wheelB': dict(dat='mm507-195-903-wheel-b.dat', title='MM507 195 903 Worm Wheel B (printed)', stl='903-worm-wheel.stl',
                   label='903 웜 기어', icon='lego/print-903-worm-wheel.svg', make=lambda: mesh_of(_wheelB()), edge=_wheel_edge),
    'worm': dict(dat='mm507-195-903-worm.dat', title='MM507 195 903 Worm (printed, two halves glued)', stl='903-worm-halves.stl',
                 label='903 웜(반쪽 두 조각을 붙인 것)', icon='lego/print-903-worm-halves.svg',
                 make=lambda: mesh_of(_worm()), edge=_worm_edge, lines=_worm_crest_lines),
    'pulleyA': dict(dat='mm507-195-901-pulley-a.dat', title='MM507 195 901 Big Pulley A (printed)', stl='901-pulley-big.stl',
                    label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at(N.WA))),
    'pulleyB': dict(dat='mm507-195-901-pulley-b.dat', title='MM507 195 901 Big Pulley B (printed)', stl='901-pulley-big.stl',
                    label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at(N.WB))),
}


def _on_worm_axle(key, y0, y1):
    return L.along(key, (AX, (y0 + y1) / 2, ZW), '+y')


def _on_wheel_axles(key, z0, z1):
    return [L.along(key, (c[0], c[1], (z0 + z1) / 2), '+z') for c in (N.WA, N.WB)]


def _tbeam(side):
    """T 빔(60484): 기둥 끝 구멍을 웜 축 자리에, 기둥이 아래(−z)로, 구멍이 y 방향(031 과 같음)"""
    y0, y1 = N.TB_Y[side]
    return L.place('tbeam_dark', (AX, (y0 + y1) / 2, ZW), z_to='-z', y_to='-y')


def _tbeam_pins(side):
    edge, out = ('아랫변', '-y') if side == '앞' else ('윗변', '+y')
    return [L.pin_at(F, edge, n, out, facing='-y') for n in (2, 4)]


S = N.STACK
WS = N.WSTACK
assert [S[i][0] for i in (0, 1, 3, 4, 6, 8)] == ['gear12', 'half_bush', 'bush', 'half_bush', 'bush', 'half_bush']
assert [WS[i][0] for i in (0, 2, 4, 6)] == ['half_bush', 'bush', 'bush', 'half_bush']

STEPS = [
    dict(text='5×7 틀(검정)을 바닥에 눕혀요. 네 모서리 구멍에 핀(검정)을 아래에서 꽂아 발로 써요. '
              '짧은 변(앞쪽이 아랫변) 구멍은 왼쪽부터 1~5번, 긴 변(왼변·오른변) 구멍은 앞쪽부터 1~7번이에요.',
         add=[L.frame(F)] + [L.pin_at(F, e, n, '-z') for e, n in (('아랫변', 1), ('아랫변', 5), ('윗변', 1), ('윗변', 5))]),
    dict(text='아랫변 2번·4번과 윗변 2번·4번은 앞뒤로 뚫린 옆 구멍이에요. 이 네 구멍에 핀(검정)을 틀 바깥쪽에서 꽂아요. 핀의 반은 밖으로 나와 있어요.',
         add=_tbeam_pins('앞') + _tbeam_pins('뒤')),
    dict(text='앞쪽(아랫변)에 나온 두 핀에 T 빔(검정)의 가로대 양끝 구멍을 끼워요. 기둥이 위로 서게 해요.',
         add=[_tbeam('앞')]),
    dict(text='뒤쪽(윗변)에도 똑같이 T 빔을 끼워요. 두 T 빔 기둥의 맨 위 구멍이 한 줄로 마주 봐요.',
         add=[_tbeam('뒤')]),
    dict(text='6칸 축(빨강) 두 개의 한쪽 끝에 반 부시(노랑)를 끼우고, 틀 아래에서 왼변 3번·오른변 3번 구멍(위아래로 뚫린 구멍)에 꽂아 올려요. '
              '반 부시가 틀 밑에 닿아요. (그림은 틀 아래에서 올려다본 모습)',
         add=_on_wheel_axles('half_bush', WS[0][1], WS[0][2])
             + [L.span('axle6', (c[0], c[1], N.AX6[1]), (c[0], c[1], N.AX6[0])) for c in (N.WA, N.WB)],
         view=dict(az=38, el=-32)),
    dict(text='위로 솟은 두 축에 부시(연회색)를 하나씩 끼워 틀 위까지 내려요.',
         add=_on_wheel_axles('bush', WS[2][1], WS[2][2])),
    dict(text='두 축에 903 웜 기어를 하나씩 끼워 부시 위에 얹어요.',
         add=[printed('wheelA'), printed('wheelB')]),
    dict(text='두 웜 기어 위에 부시(연회색)를 하나씩 더 끼워 눌러 줘요.',
         add=_on_wheel_axles('bush', WS[4][1], WS[4][2])),
    dict(text='11칸 축(노랑)을 앞 T 빔 맨 위 구멍에 앞에서 꽂고, 부시 → 반 부시 → 903 웜 → 부시 차례로 꿰어 뒤 T 빔 맨 위 구멍까지 밀어요. '
              '웜이 두 웜 기어 사이에 끼어 둘 다에 물려요.',
         add=[L.span('axle11', (AX, N.AX11[1], ZW), (AX, N.AX11[0], ZW)),
              _on_worm_axle('bush', S[3][1], S[3][2]), _on_worm_axle('half_bush', S[4][1], S[4][2]),
              printed('worm'), _on_worm_axle('bush', S[6][1], S[6][2])]),
    dict(text='11칸 축 뒤 끝에 반 부시(노랑)를, 앞 끝에 반 부시와 12이 기어(검정)를 끼워 손잡이로 써요.',
         add=[_on_worm_axle('half_bush', S[8][1], S[8][2]), _on_worm_axle('half_bush', S[1][1], S[1][2]),
              _on_worm_axle('gear12', S[0][1], S[0][2])]),
    dict(text='두 축 위에 901 큰 도르래를 하나씩 끼우고 반 부시(노랑)로 눌러요. 두 도르래 홈이 웜 바로 위에서 맞닿아요. '
              '여기에 끈을 끼우고 손잡이를 돌리면 두 도르래가 서로 반대로 돌며 끈을 한쪽으로 보내요.',
         add=[printed('pulleyA'), printed('pulleyB')] + _on_wheel_axles('half_bush', WS[6][1], WS[6][2])),
]

AFTER = ['두 도르래 홈이 맞닿는 자리에 끈을 끼우고 손잡이를 돌려 봐요. 끈이 한쪽으로 끌려가요. 손잡이를 반대로 돌리면 끈도 반대로 가요.']
