# -*- coding: utf-8 -*-
"""031 웜과 웜기어 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n031.py 를 그대로 읽어 쓴다.
좌표: 틀 좌표 mm (x 오른쪽, y 안쪽, z 위, 틀 윗면 z = 0, 왼쪽 아래 구멍 (0,0)). 부품 자리 = 부품 가운데.

설계(n031): 웜 기어 축 = 오른변 3번(세로 구멍), 웜 축 = y 방향 x 16 높이 12 — 앞·뒤 T 빔 기둥 맨 위 구멍이 받친다.
T 빔은 아랫변·윗변 2·4번 옆 구멍(y 방향)에 핀으로 꽂는다."""
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import Point
from shapely.ops import unary_union

import common as CM
import parts as P
import ldraw as L
from ldraw import lego, printed, mesh_of

import n031 as N

NO = 31
VIEW = dict(az=38, el=44)     # 앞(아랫변 쪽) 오른쪽 위에서 내려다봄

VERT_X = L.rot('z', 90)       # X 축 부품(핀·축)을 세움
VERT_Z = L.rot('x', 90)       # Z 축 부품(부시)을 세움
ALONG_Y_X = L.rot('y', 90)    # X 축 부품(핀·축)을 틀 y 방향으로 눕힘
TBEAM_UP = L.rot('x', -90)    # T 빔(60484, 제 자세는 눕힘·기둥 끝 구멍이 원점): 기둥을 위로, 구멍을 틀 y 방향으로
# 부시·반 부시·기어(Z 축 부품)는 제 자세 그대로가 틀 y 방향

FR_T = N.FR_T
WX, WY = N.WHEEL_C            # 웜 기어 축 = 오른변 3번 (32, 16)
AX = N.WORM_C[0]              # 웜 축 x 16
ZW = N.ZW                     # 웜 축 높이 12


def _place(m):
    """common 의 짝 자리(웜 기어 축 원점) → n031 의 자리(90° 돌려 오른변 3번으로)"""
    return N._turn(m).translate((WX, WY, 0.0))


# ── 출력 부품(틀 좌표에 놓인 메시) ──
def _worm():
    """903 웜(반쪽 두 조각을 붙인 한 덩어리) — n031.worm_at(0) 과 같은 자리, 보기용으로 면 수만 줄임"""
    w = CM.thread_solid(CM.worm_prof(), CM.WM_P, CM.WM_LEN, n_sec=72, per_turn=18)
    w = w - CM.prism(CM.cross_45(), -1, CM.WM_LEN + 1)
    return _place(CM.worm_place(w, 0.0).translate((0, 0, N.WZ0 + N.DZ)))


def _wheel(layer=0.39, steps=12):
    """903 웜 기어 — common.worm_wheel 과 같은 방법(웜 모양 칼로 깎음), 보기용으로 층을 두껍게(0.39) 해서 면 수를 줄임.
    n031.wheel_at(0) 과 같은 자리(웜과 물리는 돌림 0)."""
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
    return _place(CM.layers(lay).simplify(0.01).translate((0, 0, N.WZ0)))


def _wheel_edge(a, b):
    """웜 기어는 층 계단마다 선이 생기지 않게 윗면·아랫면 테두리만 선으로"""
    z0, z1 = N.WZ0, N.WZ0 + CM.T
    return all(abs(p[2] - z0) < 1e-3 or abs(p[2] - z1) < 1e-3 for p in (a, b))


def _worm_edge(a, b):
    """웜은 두 끝면(y = 8.2, 23.8) 테두리만 선으로 — 비틀어 밀어 올린 나사산은 마루의 삼각형끼리도 많이 꺾여 있어
    꺾인 모서리를 모두 넣으면 마루가 까만 띠로 보인다"""
    return any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in N.WORM_Y)


def _worm_crest_lines():
    """나사산 마루의 두 테두리(나선)를 선으로 — thread_solid 의 r(φ, z) = prof(z − pitch·φ/2π) 를 따라 그리고
    worm_place 와 같은 돌림·옮김, 그 뒤 n031 의 90° 돌림으로 조립 자리에 놓는다"""
    L_, P_ = CM.WM_LEN, CM.WM_P
    half = (P_ / 2 - CM.WM_BL) / 2 - CM.WM_M * math.tan(math.radians(20))   # 마루 반폭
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
                    # worm_place 행렬 [[0,0,1],[0,1,0],[-1,0,0]] + (0, WM_A, T/2) → (X, Y, Z), 그 뒤 z 둘레 90°: (X, Y) → (−Y, X)
                    X, Y, Z = lz, ly + CM.WM_A, -lx + CM.T / 2 + N.WZ0 + N.DZ
                    pts.append((-Y + WX, X + WY, Z))
                elif pts:
                    break
            out += list(zip(pts[:-1], pts[1:]))
    return out


PRINTS = {
    'wheel': dict(dat='mm507-903-worm-wheel.dat', title='MM507 903 Worm Wheel 20T (printed)',
                  stl='903-worm-wheel.stl', label='903 웜 기어', icon='lego/print-903-worm-wheel.svg',
                  make=lambda: mesh_of(_wheel()), edge=_wheel_edge),
    'worm': dict(dat='mm507-903-worm.dat', title='MM507 903 Worm (printed, two halves glued)',
                 stl='903-worm-halves.stl', label='903 웜(반쪽 두 조각을 붙인 것)', icon='lego/print-903-worm-halves.svg',
                 make=lambda: mesh_of(_worm()), edge=_worm_edge, lines=_worm_crest_lines),
}


def _on_worm_axle(key, y0, y1):
    """웜 축(y 방향, x 16, 높이 12) 위 부시·반 부시·기어: y 구간 y0~y1"""
    return lego(key, (AX, (y0 + y1) / 2, ZW))


def _tbeam(side):
    y0, y1 = N.TB_Y[side]
    return lego('tbeam_dark', (AX, (y0 + y1) / 2, ZW), TBEAM_UP)     # 제 원점 = 기둥 맨 위 구멍


def _tbeam_pins(side):
    y0, y1 = N.TB_Y[side]
    yi = y1 if side == '앞' else y0          # 틀과 맞닿는 면 = 핀 가운데
    return [lego('pin', (x, yi, N.TB_ZBAR), ALONG_Y_X) for x in N.TB_PIN_X]


S = N.STACK      # 웜 축 위 차례(앞 → 뒤): (키, y0, y1)

# ── 단계(그림 한 장에 한 동작) ──
STEPS = [
    dict(text='5×7 틀(검정)을 바닥에 눕혀요. 네 모서리 구멍에 핀(검정)을 아래에서 꽂아 발로 써요. '
              '짧은 변(앞쪽이 아랫변) 구멍은 왼쪽부터 1~5번, 긴 변(왼변·오른변) 구멍은 앞쪽부터 1~7번이에요.',
         add=[lego('frame5x7', (16, 24, -FR_T / 2))] +
             [lego('pin', (x, y, -FR_T), VERT_X) for x, y in N.CORNERS]),
    dict(text='아랫변 2번·4번과 윗변 2번·4번은 앞뒤로 뚫린 옆 구멍이에요. 이 네 구멍에 핀(검정)을 틀 바깥쪽에서 꽂아요. 핀의 반은 밖으로 나와 있어요.',
         add=_tbeam_pins('앞') + _tbeam_pins('뒤')),
    dict(text='앞쪽(아랫변)에 나온 두 핀에 T 빔(검정)의 가로대 양끝 구멍을 끼워요. 기둥이 위로 서게 해요.',
         add=[_tbeam('앞')]),
    dict(text='뒤쪽(윗변)에도 똑같이 T 빔을 끼워요. 두 T 빔 기둥의 맨 위 구멍이 한 줄로 마주 봐요.',
         add=[_tbeam('뒤')]),
    dict(text='5칸 축(연회색) 한쪽 끝에 반 부시(노랑)를 끼우고, 틀 아래에서 오른변 3번 구멍(위아래로 뚫린 구멍)에 꽂아 올려요. 반 부시가 틀 밑에 닿아요. '
              '(그림은 틀 아래에서 올려다본 모습)',
         add=[lego('half_bush', (WX, WY, -FR_T - N.HB / 2), VERT_Z), lego('axle5', (WX, WY, (N.AX5[0] + N.AX5[1]) / 2), VERT_X)],
         view=dict(az=38, el=-32)),
    dict(text='위로 솟은 5칸 축에 부시(연회색)를 끼워 틀 위까지 내려요.',
         add=[lego('bush', (WX, WY, N.BUSH / 2), VERT_Z)]),
    dict(text='이어서 903 웜 기어를 끼워 부시 위에 얹고, 그 위에 부시(연회색)를 하나 더 끼워 눌러 줘요.',
         add=[printed('wheel'), lego('bush', (WX, WY, N.WZ0 + CM.T + N.BUSH / 2), VERT_Z)]),
    dict(text='11칸 축(노랑)을 앞 T 빔 맨 위 구멍에 앞에서 꽂고, 부시 → 반 부시 → 903 웜 → 부시 차례로 꿰어 뒤 T 빔 맨 위 구멍까지 밀어요. 웜의 나사산이 웜 기어의 이에 물려요.',
         add=[lego('axle11', (AX, (N.AX11[0] + N.AX11[1]) / 2, ZW), ALONG_Y_X),
              _on_worm_axle('bush', S[3][1], S[3][2]), _on_worm_axle('half_bush', S[4][1], S[4][2]),
              printed('worm'), _on_worm_axle('bush', S[6][1], S[6][2])]),
    dict(text='11칸 축 뒤 끝에 반 부시(노랑)를, 앞 끝에 반 부시와 12이 기어(검정)를 끼워 손잡이로 써요. 손잡이를 돌리면 웜이 돌고, 웜 기어가 천천히 돌아요.',
         add=[_on_worm_axle('half_bush', S[8][1], S[8][2]), _on_worm_axle('half_bush', S[1][1], S[1][2]),
              _on_worm_axle('gear12', S[0][1], S[0][2])]),
]
assert [S[i][0] for i in (0, 1, 3, 4, 6, 8)] == ['gear12', 'half_bush', 'bush', 'half_bush', 'bush', 'half_bush']

# 그림 없이 끝에 붙는 글(해 보기)
AFTER = [N.GUIDE['steps'][-1]]
