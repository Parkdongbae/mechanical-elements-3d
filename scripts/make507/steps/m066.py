# -*- coding: utf-8 -*-
"""066 추를 이용한 점프 운동 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n066.py 를 그대로 읽어 쓴다. n066 의 틀 좌표는 「세운 틀의 면 = xy, 앞 = +z, 틀 앞면 z 0」이라
여기서는 탁자 좌표(x 오른쪽, y 안쪽, z 위, 탁자 z 0)로 옮겨 놓는다: (x, y, z) → (x, −z − 4, y + 4).

설계(n066): 5×7 틀을 짧은 변이 아래로 가게 세움. 기둥 빔(5칸, 틀 뒤) = 왼변·오른변 5번 핀 + 7번(받침 3칸 핀),
윗 빔(5칸) = 기둥 빔 5번(틀 위 두 칸), 웜 기어 축 = 윗 빔 3번(뒤에 반 부시), 264 웜 받침(거꾸로) = 왼변·오른변 7번, 웜 축 = x 방향."""
import math

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point
from shapely.ops import unary_union

import common as CM
import holes as H
import parts as P
import ldraw as L
from ldraw import printed, mesh_of

import n066 as N

NO = 66
VIEW = dict(az=38, el=30)

F = H.Frame('frame5x7', at=(0.0, 0.0, 4.0), i='+x', j='+z')   # 세운 틀(앞을 봄), 구멍 (0,0) 가운데 = 탁자 위 4
M_W = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]
T_W = (0.0, -4.0, 4.0)
DIR = {'+x': '+x', '-x': '-x', '+y': '+z', '-y': '-z', '+z': '-y', '-z': '+y'}   # n066 방향 → 탁자 방향


def W(x, y, z):
    """n066 틀 좌표 → 탁자 좌표"""
    return (x, -z - 4.0, y + 4.0)


def _w(m):
    return m.transform(CM.mat(M_W, T_W))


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


def _wheel():
    """n066.wheel_at(0) 과 같은 자리"""
    return _w(_wheel_coarse().rotate((0, 0, 180)).translate((N.WHEEL_C[0], N.WHEEL_C[1], N.Z_WHEEL)))


def _wheel_edge(a, b):
    ys = (-N.Z_WHEEL - 4.0, -(N.Z_WHEEL + CM.T) - 4.0)
    return all(abs(p[1] - ys[0]) < 1e-3 or abs(p[1] - ys[1]) < 1e-3 for p in (a, b))


def _worm():
    """n066.worm_at(0) 과 같은 자리, 보기용으로 면 수만 줄임"""
    w = CM.thread_solid(CM.worm_prof(), CM.WM_P, CM.WM_LEN, n_sec=72, per_turn=18)
    w = w - CM.prism(CM.cross_45(), -1, CM.WM_LEN + 1)
    return _w(CM.worm_place(w, 0.0).rotate((0, 0, 180)).translate((N.WHEEL_C[0], N.WHEEL_C[1], N.Z_WHEEL + N.DZ)))


def _worm_edge(a, b):
    return any(abs(a[0] - x) < 1e-3 and abs(b[0] - x) < 1e-3 for x in (16 - CM.WM_LEN / 2, 16 + CM.WM_LEN / 2))


def _worm_crest_lines():
    """나사산 마루의 두 테두리(나선) — worm_place → z 둘레 180° → 옮김 → 탁자 좌표"""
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
                    X, Y, Z = lz, ly + CM.WM_A, -lx + CM.T / 2
                    pts.append(W(-X + N.WHEEL_C[0], -Y + N.WHEEL_C[1], Z + N.Z_WHEEL + N.DZ))
                elif pts:
                    break
            out += list(zip(pts[:-1], pts[1:]))
    return out


PRINTS = {
    'bracket': dict(dat='mm507-066-264-worm-bracket.dat', title='MM507 066 264 Worm Bracket (printed, borrowed)', stl='264-worm-bracket.stl',
                    label='264번 웜 받침', icon='lego/print-264-worm-bracket.svg', make=lambda: mesh_of(_w(N.bracket_solid()))),
    'wheel': dict(dat='mm507-066-903-wheel.dat', title='MM507 066 903 Worm Wheel (printed)', stl='903-worm-wheel.stl',
                  label='903 웜 기어', icon='lego/print-903-worm-wheel.svg', make=lambda: mesh_of(_wheel()), edge=_wheel_edge),
    'worm': dict(dat='mm507-066-903-worm.dat', title='MM507 066 903 Worm (printed, two halves glued)', stl='903-worm-halves.stl',
                 label='903 웜(반쪽 두 조각을 붙인 것)', icon='lego/print-903-worm-halves.svg',
                 make=lambda: mesh_of(_worm()), edge=_worm_edge, lines=_worm_crest_lines),
}

WX, WY = N.WHEEL_C
ZPOST = sum(N.Z_POST) / 2           # 기둥 빔 가운데(n066 z −12, 틀 뒤)
ZTOP = sum(N.Z_TOP) / 2             # 윗 빔 가운데(n066 z −4, 틀과 같은 면)
ZB2 = N.Z_BEAM2 + CM.T / 2          # 2칸 빔 가운데(n066 z)
ZARM = N.Z_ARM + CM.T / 2           # 팔 가운데
PSI, ALPHA = 180.0, 0.0             # 그림 자세: 팔은 아래로 늘어지고, 핀(2칸 빔)은 꼭대기 — 핀과 팔이 떨어져 쉬는 때
PX, PY = N.pin_xy(PSI)
TX, TY = N.tire_center(ALPHA)
assert abs(PX - WX) < 1e-9 and PY > WY and abs(TX - WX) < 1e-9 and TY < WY


def _on_worm_axle(key, x0, x1):
    return L.along(key, W((x0 + x1) / 2, N.WORM_Y, N.B_ZMID), '+x')


STEPS = [
    dict(text='5×7 틀(검정)을 짧은 변이 아래로 가게 탁자에 세워요. 윗변 구멍은 왼쪽부터 1~5번, 왼변·오른변은 아래에서부터 1~7번이에요. '
              '왼변·오른변의 1·3·5·7번만 앞뒤로 뚫렸고, 윗변 2·3·4번은 위아래로 뚫린 옆 구멍이에요.',
         add=[L.frame(F)]),
    dict(text='5칸 빔(자홍, 기둥 빔) 두 개를 틀 뒤에 세로로 대고, 아래 끝(1번) 구멍을 왼변 5번·오른변 5번에 맞춰 핀(검정)으로 달아요. '
              '빔 3번 구멍이 틀 7번(모서리)과 겹치고, 빔 위 두 칸이 틀 위로 나와요. (그림은 뒤에서 본 모습)',
         add=[L.beam('beam5', W(x, N.POST_Y[0], ZPOST), W(x, N.POST_Y[1], ZPOST), hole='y') for x in N.POST_X]
             + [L.span('pin', W(x, N.POST_Y[0], N.PIN_POST_Z[0]), W(x, N.POST_Y[0], N.PIN_POST_Z[1])) for x in N.POST_X],
         view=dict(az=218, el=30)),
    dict(text='264번 웜 받침을 264 와 거꾸로(귀가 앞, 받침판의 넓은 쪽이 위) 틀 앞면 윗줄에 대고, 3칸 핀(파랑)을 앞에서 받침 → 틀 왼변·오른변 7번 → 기둥 빔 3번까지 꿰어요. 핀 끝이 기둥 빔 뒤로 조금 나와요.',
         add=[printed('bracket')] + [L.span('pin3', W(x, y, N.PIN_PAD_Z[0]), W(x, y, N.PIN_PAD_Z[1])) for x, y in N.PADS]),
    dict(text='다른 5칸 빔(자홍, 윗 빔)을 틀 위에 가로로 대고, 양끝 구멍을 두 기둥 빔의 맨 위(5번) 구멍에 맞춰 핀(검정)으로 걸어요. 윗 빔과 틀 사이는 비어 있어요.',
         add=[L.beam('beam5', W(0, N.TOP_Y, ZTOP), W(32, N.TOP_Y, ZTOP), hole='y')]
             + [L.span('pin', W(x, N.TOP_Y, N.PIN_TOP_Z[0]), W(x, N.TOP_Y, N.PIN_TOP_Z[1])) for x in N.POST_X]),
    dict(text='7칸 축(노랑)을 윗 빔 3번 구멍에 앞에서 꽂아 뒤로 반 칸 나오게 하고, 뒤 끝에 반 부시(노랑)를 끼워요. 뒤가 비어 있어 반 부시가 축이 앞으로 빠지지 않게 잡아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle7', W(WX, WY, N.AX_W[0]), W(WX, WY, N.AX_W[1])),
              L.along('half_bush', W(WX, WY, sum(N.Z_HB_BACK) / 2), DIR['+z'])],
         view=dict(az=218, el=30)),
    dict(text='앞으로 나온 축에 부시(연회색)를 윗 빔에 닿게 끼우고, 903 웜 기어를 끼워 부시 앞에 붙여요.',
         add=[L.along('bush', W(WX, WY, sum(N.Z_BUSH_F) / 2), DIR['+z']), printed('wheel')]),
    dict(text='6칸 축(빨강)을 받침의 왼쪽 귀 구멍에 꿰고, 903 웜을 끼우면서 오른쪽 귀 구멍까지 밀어요. 웜이 웜 기어 아래쪽 이에 물려요.',
         add=[L.span('axle6', W(N.AX6_WORM[0], N.WORM_Y, N.B_ZMID), W(N.AX6_WORM[1], N.WORM_Y, N.B_ZMID)), printed('worm')]),
    dict(text='두 귀 바깥에 반 부시(노랑)를 하나씩 끼우고, 오른쪽 끝에 12이 기어(검정)를 끼워 손잡이로 써요.',
         add=[_on_worm_axle('half_bush', N.XS[0][1], N.XS[0][2]), _on_worm_axle('half_bush', N.XS[1][1], N.XS[1][2]),
              _on_worm_axle('gear12', N.XS[2][1], N.XS[2][2])]),
    dict(text='웜 기어 앞으로 반 부시(노랑)를 끼우고, 2칸 빔(하늘색)의 십자 구멍을 축에 끼워요(그림은 둥근 구멍이 위로 간 때).',
         add=[L.along('half_bush', W(WX, WY, N.Z_WHEEL + CM.T + N.HB / 2), DIR['+z']),
              L.beam('beam2', W(WX, WY, ZB2), W(PX, PY, ZB2), hole='y')]),
    dict(text='2칸 빔의 둥근 구멍에 핀(검정)을 앞으로 꽂아요. 핀의 반이 앞으로 나와 팔을 밀게 돼요.',
         add=[L.along('pin', W(PX, PY, N.Z_BEAM2 + 8.0), DIR['+z'])]),
    dict(text='5칸 빔(자홍, 팔)의 1번 구멍을 같은 축에 끼워 아래로 늘어뜨리고, 부시(연회색)로 막아요. 팔은 축 위에서 헐겁게 돌아요.',
         add=[L.beam('beam5', W(WX, WY, ZARM), W(TX, TY, ZARM), hole='y'),
              L.along('bush', W(WX, WY, N.Z_CAP + N.BUSH / 2), DIR['+z'])]),
    dict(text='팔의 5번 구멍에 축 핀(파랑)의 핀 쪽을 꽂고, 앞으로 나온 축에 작은 바퀴(추)를 끼워요. 손잡이를 돌리면 핀이 팔을 밀어 올리다가, 꼭대기를 넘는 순간 팔이 툭 떨어져요.',
         add=[L.along('axle_pin', W(TX, TY, N.Z_ARM + CM.T), DIR['+z']),
              L.along('tire_small', W(TX, TY, N.Z_ARM + CM.T + 4.0), DIR['+z'])]),
]

AFTER = ['틀을 한 손으로 잡고 손잡이를 천천히 돌려 봐요. 팔이 오를 때와 떨어질 때 손잡이를 몇 바퀴 돌렸는지 세어 봐요.']
