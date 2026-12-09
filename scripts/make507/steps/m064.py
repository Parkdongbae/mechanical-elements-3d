# -*- coding: utf-8 -*-
"""064 점프 운동(웜과 캠) — 그림으로 보는 조립 단계. 치수·자리는 items/n064.py 를 그대로 읽는다.

좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀 y 0~8(구멍 축 y), 아랫변 구멍 줄 z 0.
틀 앞면에 덧댄 11칸 빔(아랫변)·5칸 빔(왼변)은 y −8~0, 그 앞으로 움직이는 부품(n064 의 그림 좌표 깊이 d → y = −8 − d).
그림 자세 = 떨어지기 직전(지레가 가장 높음, n064.show_pose)."""
import math

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point
from shapely.ops import unary_union

import common as CM
import ldraw as L
import parts as P
from ldraw import printed, mesh_of

import n064 as N

NO = 64
VIEW = dict(az=-35, el=24)          # 앞 왼쪽 위에서(캠·웜이 앞에 있어 앞에서 봄)

F = N.FRAME
W = N.W
STUD, FT = N.STUD, N.FT
CX, CY = N.CAM_C
A_CAM, A_PIN, G_LEV = N.show_pose()
WY, WZ = W(0, N.WORM_Y, N.ZW)[1:]          # 웜 축 y·z


def _pair(m):
    """common 의 웜 짝 자리(웜 기어 축 z, 웜은 +y 쪽) → 180° 돌려 웜이 아래로, 캠 축 앞 웜 기어 자리(d 4)로"""
    return N.to_frame(m.rotate((0, 0, 180)).translate((CX, CY, N.D_WHEEL[0])))


def _worm():
    """903 웜 — m151 과 같은 방법(면 수만 줄임)"""
    w = CM.thread_solid(CM.worm_prof(), CM.WM_P, CM.WM_LEN, n_sec=72, per_turn=18)
    w = w - CM.prism(CM.cross_45(), -1, CM.WM_LEN + 1)
    return _pair(CM.worm_place(w, 0.0))


def _wheel(layer=0.39, steps=12):
    """903 웜 기어 — m151 과 같은 방법(웜 모양 칼로 깎음, 층을 두껍게)"""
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
    return _pair(CM.layers(lay).simplify(0.01))


def _flat_y(ys):
    return lambda a, b: any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in ys)


def _flat_x(xs):
    return lambda a, b: any(abs(a[0] - x) < 1e-3 and abs(b[0] - x) < 1e-3 for x in xs)


PRINTS = {
    'cam': dict(dat='mm507-064-snail-cam.dat', title='MM507 064 Snail Cam (printed)', stl='064-snail-cam.stl',
                label='달팽이 캠(둥근 구멍, 핀 홈)', icon='lego/print-064-snail-cam.svg', make=lambda: mesh_of(N.cam_at())),
    'bracket': dict(dat='mm507-064-worm-bracket.dat', title='MM507 064 Worm Bracket (printed)', stl='064-worm-bracket.stl',
                    label='웜 받침', icon='lego/print-064-worm-bracket.svg', make=lambda: mesh_of(N.bracket_at())),
    'wheel': dict(dat='mm507-064-903-worm-wheel.dat', title='MM507 064 903 Worm Wheel 20T (printed)', stl='903-worm-wheel.stl',
                  label='903 웜 기어', icon='lego/print-903-worm-wheel.svg', make=lambda: mesh_of(_wheel()),
                  edge=_flat_y((W(0, 0, N.D_WHEEL[0])[1], W(0, 0, N.D_WHEEL[1])[1]))),
    'worm': dict(dat='mm507-064-903-worm.dat', title='MM507 064 903 Worm (printed)', stl='903-worm-halves.stl',
                 label='903 웜(반쪽 두 조각을 붙인 것)', icon='lego/print-903-worm-halves.svg', make=lambda: mesh_of(_worm()),
                 edge=_flat_x((CX - CM.WM_LEN / 2, CX + CM.WM_LEN / 2))),
}

MESH = [('worm', 'wheel')]


def _ycyl(key, x, h, d0, d1):
    """y 방향 축 위 부품(그림 좌표 x·높이 h, 깊이 d0~d1)"""
    return L.along(key, W(x, h, (d0 + d1) / 2), '-y')


def _yspan(key, x, h, d0, d1):
    return L.span(key, W(x, h, d0), W(x, h, d1))


def _band():
    """고무줄(흰색 Ø15): 지레 10번 핀의 뒤로 나온 곳(d 20) ↔ 아랫변 11번 3칸 핀의 앞으로 나온 곳(d 4).
    두 핀의 앞뒤 자리가 달라 비스듬히 걸리므로 L.band(한 평면)가 아니라 고리 길을 직접 만든다."""
    lx, lz = N.lever_pin_xy()
    p1 = np.array(W(lx, lz, 20.0))
    p2 = np.array(W(*N.BAND_PIN, 4.0))
    d = np.array([p2[0] - p1[0], 0.0, p2[2] - p1[2]])
    d /= np.linalg.norm(d)
    nrm = np.array([-d[2], 0.0, d[0]])
    r = L.PIN_R + 0.8
    path = []
    for c, a0 in ((p2, -90.0), (p1, 90.0)):
        for t in np.linspace(a0, a0 + 180.0, 13):
            q = math.radians(t)
            path.append(c + r * (math.cos(q) * nrm + math.sin(q) * d))
    return dict(kind='shape', key='band_white', mesh=L._tube(path, 0.8, True), color=L.color_of('band_white'), pos=(0.0, 0.0, 0.0), m=np.eye(3))


LX, LZ = N.lever_pin_xy()
AX, AZ = N.arm_pin_xy()
EAR_IN = CX - N.EAR_X1 - 4.0

STEPS = [
    dict(text='11×15 틀(하늘색)을 짧은 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. '
              '홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. 왼변·오른변 2번·4번 옆 구멍에 핀(검정)을 바깥으로 반쯤 나오게 꽂아요.',
         add=[L.frame(F)] + [L.pin_at(F, side, n, out) for side, out in (('왼변', '-x'), ('오른변', '+x')) for n in (2, 4)]),
    dict(text='9칸 빔(검정) 두 개를 틀 왼쪽·오른쪽 바깥에 세워, 맨 위 구멍과 셋째 구멍을 핀에 끼워요. 다리가 틀 아래로 길게 내려와요.',
         add=[L.beam('beam9', (x, FT / 2, N.LEG_Z[0]), (x, FT / 2, N.LEG_Z[-1]), hole='x') for x in N.LEG_X]),
    dict(text='다리 맨 아래 구멍에 핀을 바깥으로 꽂고, 다른 9칸 빔 두 개를 옆으로 세워 앞뒤로 뻗게 끼워 발로 써요(앞에서 일곱째 구멍). 발이 앞으로 길게 나와 틀이 넘어지지 않아요.',
         add=[L.along('pin', ((x + fx) / 2, FT / 2, N.FOOT_Z), '+x') for x, fx in zip(N.LEG_X, N.FOOT_X)]
             + [L.beam('beam9', (fx, N.FOOT_Y[0], N.FOOT_Z), (fx, N.FOOT_Y[-1], N.FOOT_Z), hole='x') for fx in N.FOOT_X]),
    dict(text='아랫변 1번에 핀(검정), 11번에 3칸 핀(파랑)을 뒤에서 꽂아 앞으로 나오게 하고, 11칸 빔(자홍)을 아랫변 앞에 대어 끼워요. '
              '3칸 핀은 빔 앞으로 한 칸 더 나와요(고무줄 걸이). 빔 구멍은 왼쪽부터 1~11번이에요.',
         add=[L.pin_at(F, '아랫변', 1, '-y'), L.pin_at(F, '아랫변', 11, '-y', key='pin3', depth=8.0),
              L.beam('beam11', (0.0, -FT / 2, 0.0), (80.0, -FT / 2, 0.0), hole='y')]),
    dict(text='왼변 3번·5번(앞뒤로 뚫린 구멍)에 핀을 꽂고, 5칸 빔(자홍)을 왼변 앞에 세워 끼워요. 5칸 빔의 가운데(3번) 구멍이 틀 왼변 4번 바로 앞이에요.',
         add=[L.pin_at(F, '왼변', n, '-y') for n in (3, 5)] + [L.beam('beam5', (0.0, -FT / 2, 8.0), (0.0, -FT / 2, 40.0), hole='y')]),
    dict(text='11칸 빔 3번·9번 구멍에 핀을 앞으로 반쯤 나오게 꽂고, 웜 받침의 두 핀 구멍을 끼워요. 두 귀가 앞으로 서요.',
         add=[L.along('pin', W(CX + x, 0.0, 0.0), '-y') for x, _ in N.PAD] + [printed('bracket')]),
    dict(text='903 웜을 두 귀 사이에 넣고 8칸 축(검정)을 왼쪽에서 반 부시(노랑) → 왼쪽 귀 → 웜 → 오른쪽 귀 → 반 부시 차례로 꿰어요.',
         add=[printed('worm'), L.span('axle8', (N.WORM_AX_X[0], WY, WZ), (N.WORM_AX_X[1], WY, WZ)),
              L.along('half_bush', (EAR_IN + 2.0, WY, WZ), '+x'), L.along('half_bush', (CX + N.EAR_X1 + 2.0, WY, WZ), '+x')],
         view=dict(zoom=1.5, dy=-0.15)),
    dict(text='8칸 축 오른쪽 끝에 12이 기어(검정)를 끼워 손잡이로 써요.',
         add=[L.along('gear12', (sum(N.D_HANDLE) / 2, WY, WZ), '+x')], view=dict(zoom=1.5, dy=-0.15)),
    dict(text='11칸 빔 6번 구멍에 6칸 축(빨강)을 꽂아요(뒤 끝이 틀 앞면에 닿아요). 반 부시 → 903 웜 기어를 끼워 웜과 맞물리게 해요.',
         add=[_yspan('axle6', CX, CY, -FT, N.D_BUSH[1]), _ycyl('half_bush', CX, CY, *N.D_HB1), printed('wheel')],
         view=dict(zoom=1.5, dy=-0.15)),
    dict(text='반 부시 → 2칸 빔(하늘색, 십자 구멍을 축에)을 끼우고, 2칸 빔 둥근 구멍에 핀을 앞으로 반 나오게 꽂아요.',
         add=[_ycyl('half_bush', CX, CY, *N.D_HB2), L.beam('beam2', W(CX, CY, sum(N.D_ARM2) / 2), W(AX, AZ, sum(N.D_ARM2) / 2), hole='y'),
              L.along('pin', W(AX, AZ, N.D_ARM2[1]), '-y')],
         view=dict(zoom=1.5, dy=-0.15)),
    dict(text='달팽이 캠의 둥근 구멍을 축에 끼우면서 2칸 빔의 핀이 캠의 굽은 홈에 들어가게 해요. 앞에 부시(연회색)를 끼워요. 캠은 축 위에서 헛돌아요.',
         add=[printed('cam'), _ycyl('bush', CX, CY, *N.D_BUSH)], view=dict(zoom=1.5, dy=-0.15)),
    dict(text='다른 6칸 축을 5칸 빔 3번 구멍에 꽂고(뒤 끝이 틀 앞면에 닿아요) 부시 3개를 끼워요.',
         add=[_yspan('axle6', *N.PIV, -FT, N.D_LEVER_BUSH[1])] + [_ycyl('bush', *N.PIV, 8.0 * k, 8.0 * (k + 1)) for k in range(3)]),
    dict(text='11칸 빔(자홍, 지레)의 1번 구멍을 축에 끼워 캠 위에 얹고 앞에 부시를 끼워요. 지레 10번 구멍에 핀을 뒤로 반 나오게 꽂아요.',
         add=[L.beam('beam11', W(*N.PIV, sum(N.D_LEVER) / 2),
                     W(N.PIV[0] + 80 * math.cos(math.radians(G_LEV)), N.PIV[1] + 80 * math.sin(math.radians(G_LEV)), sum(N.D_LEVER) / 2), hole='y'),
              _ycyl('bush', *N.PIV, *N.D_LEVER_BUSH), L.along('pin', W(LX, LZ, N.D_LEVER[0]), '-y')]),
    dict(text='고무줄(흰색 Ø15)을 지레 10번 핀의 뒤로 나온 끝과 아랫변 오른쪽 3칸 핀의 앞 끝에 걸어 지레를 아래로 눌러요. '
              '손잡이를 돌리면 웜이 웜 기어를 아주 천천히 돌리고, 핀이 캠을 밀어 지레가 천천히 올라가다 가장 높은 모서리를 넘으면 툭 떨어져요.',
         add=[_band()]),
]

AFTER = [N.GUIDE['steps'][-1]]
