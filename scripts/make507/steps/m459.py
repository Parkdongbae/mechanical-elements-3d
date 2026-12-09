# -*- coding: utf-8 -*-
"""459 풍차 왕복 우물 펌프 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n459.py 를 그대로 읽어 쓴다(3D: x 오른쪽, y 뒤(앞 = −y), z 위. 앞 틀 y −8~0, 뒤 틀 y 12~20, 두 틀의 아랫변 구멍 줄 z 0).

설계(n459): 5×7 틀 둘을 긴 변이 아래로 세움. 긴 변은 1·3·5·7번만 앞뒤로 뚫린 구멍이라 웜 기어 축 = 윗변 1·7번, 틀 잇기 축 = 아랫변 1·7번,
걸쇠 핀 = 아랫변 5번. 발: 앞 틀 아랫변 2·6번(위아래로 뚫린 옆 구멍)에 3칸 핀 → 3칸 빔 받침 → 7칸 빔.
그림은 썰매 왼쪽 자리(웜이 왼쪽 웜 기어에 물림)."""
from shapely import affinity
from shapely.geometry import Point
from shapely.ops import unary_union
import manifold3d as mf
import math

import common as CM
import parts as P
import ldraw as L
from ldraw import printed, mesh_of

import n459 as N

NO = 459
VIEW = dict(az=32, el=26)

FF, FK = N.FRAME_F, N.FRAME_K
WL, WR = N.WL, N.WR
XW = N.XW[0]
YW = N.Y_WORM
MESH = [('worm', 'wheel')]


def _worm():
    """903 웜 — n459.worm_at(0, 0) 과 같은 자리, 보기용으로 면 수만 줄임(031 과 같은 방법)"""
    w = CM.thread_solid(CM.worm_prof(), CM.WM_P, CM.WM_LEN, n_sec=72, per_turn=18)
    w = w - CM.prism(CM.cross_45(), -1, CM.WM_LEN + 1)
    w = CM.worm_place(w, 0.0).rotate((0, 0, -90)).translate((WL[0], WL[1], N.WH_Z[0]))
    return N._to3d(w)


def _wheel_local(layer=0.39, steps=12):
    """903 웜 기어 — common.worm_wheel 과 같은 방법, 보기용으로 층을 두껍게(031 과 같음)"""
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
    """왼쪽 웜 기어(웜과 물리는 돌림 −90°) — n459.wheel3d(WL, −90) 자리"""
    return N._to3d(_wheel_local().rotate((0, 0, -90.0)).translate((WL[0], WL[1], N.WH_Z[0])))


Y_WH = (-(N.WH_Z[0] + N.DZF), -(N.WH_Z[1] + N.DZF))     # 웜 기어 두 면 y −20, −27.8
Z_WORM = (N.WY - CM.WM_LEN / 2, N.WY + CM.WM_LEN / 2)


def _wheel_edge(a, b):
    """웜 기어는 층 계단마다 선이 생기지 않게 앞면·뒷면 테두리만 선으로"""
    return any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in Y_WH)


def _worm_edge(a, b):
    return any(abs(a[2] - z) < 1e-3 and abs(b[2] - z) < 1e-3 for z in Z_WORM)


PRINTS = {
    'sled': dict(dat='mm507-459-worm-sled.dat', title='MM507 459 Worm Sled (printed)', stl='459-worm-sled.stl',
                 label='웜 썰매(긴 홈 둘 + 귀 둘 + 걸쇠 구멍 둘)', icon='lego/print-459-worm-sled.svg', make=lambda: mesh_of(N.sled3d(0.0))),
    'worm': dict(dat='mm507-459-903-worm.dat', title='MM507 459 903 Worm (printed, two halves glued)', stl='903-worm-halves.stl',
                 label='903 웜(반쪽 두 조각을 붙인 것)', icon='lego/print-903-worm-halves.svg', make=lambda: mesh_of(_worm()), edge=_worm_edge),
    'wheel': dict(dat='mm507-459-903-worm-wheel.dat', title='MM507 459 903 Worm Wheel 20T (printed)', stl='903-worm-wheel.stl',
                  label='903 웜 기어', icon='lego/print-903-worm-wheel.svg', make=lambda: mesh_of(_wheel()), edge=_wheel_edge),
    'pulley': dict(dat='mm507-459-901-pulley-big.dat', title='MM507 459 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley3d(WL))),
}

DX = WR[0] - WL[0]     # 오른쪽 축은 왼쪽에서 48 mm


def _on(key, c, y0, y1):
    """웜 기어 축·틀 잇기 축(y 방향) 위 부시·반 부시"""
    return L.along(key, (c[0], (y0 + y1) / 2, c[1]), '+y')


def _rope():
    r = N.rope_speed()[1]
    yc = (N.PUL_Z[1] - N.PUL_Z[0]) / 2
    left = [(WL[0] + r * math.cos(math.radians(a)), yc, WL[1] + r * math.sin(math.radians(a))) for a in range(180, 89, -15)]
    right = [(WR[0] + r * math.cos(math.radians(a)), yc, WR[1] + r * math.sin(math.radians(a))) for a in range(90, -1, -15)]
    return L.string([(WL[0] - r, yc, -8.0)] + left + right + [(WR[0] + r, yc, -8.0)], color='갈색')


STEPS = [
    dict(text='5×7 틀(검정)을 긴 변이 아래로 가게 세워 앞 틀로 써요. 긴 변(아랫변·윗변) 구멍은 왼쪽부터 1~7번이고, 1·3·5·7번은 앞뒤로 뚫린 구멍, '
              '2·4·6번은 위아래로 뚫린 옆 구멍이에요. 아랫변 2번·6번 옆 구멍에 3칸 핀(파랑)을 아래에서 꽂아 두 칸이 밑으로 나오게 해요.',
         add=[L.frame(FF)] + [L.pin_at(FF, '아랫변', n, '-z', key='pin3', depth=8.0) for n in N.FOOT_N]),
    dict(text='3칸 빔(노랑) 두 개를 앞뒤로 눕혀 1번 구멍(앞 끝)을 두 핀에 끼우고, 그 밑에 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 다섯째 구멍을 끼워 발로 써요.',
         add=[L.beam('beam3_yellow', (x, N.SP_Y[0], sum(N.SP_Z) / 2), (x, N.SP_Y[1], sum(N.SP_Z) / 2), hole='z') for x in N.FOOT_X]
             + [L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='4칸 축(검정) 두 개를 앞 틀 아랫변 1번·7번(앞뒤로 뚫린 구멍)에 앞에서 꽂아 축 끝을 틀 앞면과 맞추고, 뒤로 나온 축에 부시(연회색) → 반 부시(노랑)를 끼워요.',
         add=[L.span('axle4', (c[0], N.AX4_Y[0], c[1]), (c[0], N.AX4_Y[1], c[1])) for c in N.TIE]
             + [_on('bush', c, *N.BUSH_T) for c in N.TIE] + [_on('half_bush', c, *N.HB_T[0]) for c in N.TIE]),
    dict(text='다른 5×7 틀(검정, 뒤 틀)의 아랫변 1번·7번을 두 축에 끼워 반 부시에 대고, 뒤로 나온 축 끝에 반 부시(노랑)를 끼워요. 두 틀이 12 mm 떨어져 서요.',
         add=[L.frame(FK)] + [_on('half_bush', c, *N.HB_T[1]) for c in N.TIE]),
    dict(text='7칸 축(노랑) 두 개에 반 부시를 끼워 뒤 틀 윗변 1번·7번(모서리)에 뒤에서 꽂고, 두 틀 사이에서 반 부시 → 901 큰 도르래를 끼운 뒤 앞 틀 윗변 1번·7번으로 내밀어요.',
         add=[L.span('axle7', (c[0], N.AX7_Y[0], c[1]), (c[0], N.AX7_Y[1], c[1])) for c in (WL, WR)]
             + [_on('half_bush', c, *hb) for c in (WL, WR) for hb in N.HB_W[:2]]
             + [printed('pulley'), printed('pulley', shift=(DX, 0, 0))]),
    dict(text='웜 썰매의 긴 홈 둘을 앞으로 나온 두 축에 끼워 앞 틀 앞면에 대고, 걸쇠 핀(검정)을 썰매 오른쪽 걸쇠 구멍으로 앞 틀 아랫변 5번에 꽂아요(웜이 왼쪽 기어에 물리는 자리).',
         add=[printed('sled'), L.along('pin', (N.LOCK_FRAME[0], sum(N.LOCK_Y) / 2, 0.0), '+y')]),
    dict(text='두 축에 부시(연회색) → 903 웜 기어 → 반 부시(노랑) 차례로 끼워요.',
         add=[_on('bush', c, *N.BUSH_W) for c in (WL, WR)] + [_on('half_bush', c, *N.HB_W[2]) for c in (WL, WR)]
             + [printed('wheel'), printed('wheel', turn_to=('y', 180.0), about=(WL[0], 0.0, WL[1]), shift=(DX, 0, 0))]),
    dict(text='5칸 축(연회색)을 아래에서 반 부시(노랑) → 썰매 아래 귀 → 903 웜 → 위 귀 순으로 꿰어요. 웜이 왼쪽 웜 기어에 물려요.',
         add=[L.span('axle5', (XW, YW, N.Z_AX5[0]), (XW, YW, N.Z_AX5[1])), L.along('half_bush', (XW, YW, sum(N.Z_HB5) / 2), '+z'),
              printed('worm')], view=dict(zoom=1.5, dy=0.15)),
    dict(text='5칸 축 위 끝에 36이 기어(검정, 수평 풍차)를 끼우고, 끈을 두 도르래 꼭대기에 걸쳐 양 끝에 50 g 추(두레박)를 달아요. '
              '풍차를 돌리면 웜이 왼쪽 웜 기어와 도르래를 돌려 한쪽 추가 올라가요.',
         add=[L.along('gear36', (XW, YW, sum(N.Z_G36) / 2), '+z'), _rope()]),
]

AFTER = [N.GUIDE['steps'][-1]]
