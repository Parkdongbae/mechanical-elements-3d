# -*- coding: utf-8 -*-
"""104 웜(나사)과 미끄럼대 위의 톱니바퀴 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n104.py 를 그대로 읽어 쓴다.
좌표: n104 의 좌표 mm (x = 왼쪽 기둥 → 오른쪽 기둥, y = 앞 → 뒤, z = 위, 바닥 z = 0).

설계(n104): 5×7 틀 두 개를 긴 변이 아래로 가게 세움(구멍 축 x). 윗변 3번 = 웜 축(12칸 축 + 903 웜 셋), 아랫변 1·5번 = 안내 축(11칸 축),
아랫변 2·6번(아래로 뚫린 옆 구멍) = 발 핀. 미끄럼대(출력)가 안내 축 위를 미끄러지고, 그 귀에 웜 기어 축(4칸 축, y 방향)이 꿰인다."""
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import Point
from shapely.ops import unary_union

import common as CM
import parts as P
import ldraw as L
from common import T
from ldraw import printed, mesh_of

import n104 as N

NO = 104
VIEW = dict(az=30, el=28)      # 앞 오른쪽 위에서

FA, FB = N.FRAMES
XS = (N.X_MIN + N.X_MAX) / 2   # 그림 속 미끄럼대 자리(가운데)
BETA = N.beta_of(XS)           # 그 자리에서 웜과 물리는 웜 기어 각


def _worm_coarse():
    """903 웜(보기용으로 면 수를 줄임) — common.worm_full 과 같은 나사산 자리(z 축, 바닥 z 0)"""
    w = CM.thread_solid(CM.worm_prof(), CM.WM_P, CM.WM_LEN, n_sec=60, per_turn=16)
    return w - CM.prism(CM.cross_45(), -1, CM.WM_LEN + 1)


def _worm(k):
    """k 번째 웜(왼쪽부터 0·1·2) — n104.worms_at(0) 과 같은 자리"""
    return _worm_coarse().transform(CM.mat(N.RV, (N.X_W0 + k * N.PITCH_W, N.WORM_Y, N.WORM_Z)))


def _wheel(layer=0.39, steps=12):
    """903 웜 기어 — common.worm_wheel 과 같은 방법(웜 모양 칼로 깎음), 보기용으로 층을 두껍게 해서 면 수를 줄임.
    n104.wheel_at(XS, BETA) 와 같은 자리."""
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
    w = CM.layers(lay).simplify(0.01)
    return w.rotate((0, 0, BETA)).transform(CM.mat(N.RW, (XS, N.WHEEL_Y[0], N.WZ)))


def _worm_edge(k):
    x0 = N.X_W0 + k * N.PITCH_W
    return lambda a, b: any(abs(a[0] - x) < 1e-3 and abs(b[0] - x) < 1e-3 for x in (x0, x0 + CM.WM_LEN))


def _wheel_edge(a, b):
    return any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in N.WHEEL_Y)


def _worm_crest(k):
    """나사산 마루의 두 테두리(나선)를 선으로 — thread_solid 의 r(φ, z) = prof(z − p·φ/2π)"""
    def f():
        L_, P_ = CM.WM_LEN, CM.WM_P
        half = (P_ / 2 - CM.WM_BL) / 2 - CM.WM_M * math.tan(math.radians(20))
        r = CM.WM_RP + CM.WM_M + 0.02
        x0 = N.X_W0 + k * N.PITCH_W
        out = []
        for off in (-half, half):
            for j in range(-1, int(L_ / P_) + 2):
                pts = []
                for i in range(73):
                    ph = 2 * math.pi * i / 72
                    z = P_ * ph / (2 * math.pi) + j * P_ + off
                    if 0 <= z <= L_:
                        pts.append((x0 + z, N.WORM_Y + r * math.cos(ph), N.WORM_Z + r * math.sin(ph)))
                    elif pts:
                        break
                out += list(zip(pts[:-1], pts[1:]))
        return out
    return f


PRINTS = {
    'slide': dict(dat='mm507-104-slide.dat', title='MM507 104 Slide (printed)', stl='104-slide.stl',
                  label='미끄럼대', icon='lego/print-104-slide.svg', make=lambda: mesh_of(N.slide_solid(XS))),
    'wheel': dict(dat='mm507-104-903-worm-wheel.dat', title='MM507 903 Worm Wheel 20T (printed)', stl='903-worm-wheel.stl',
                  label='903 웜 기어', icon='lego/print-903-worm-wheel.svg', make=lambda: mesh_of(_wheel()), edge=_wheel_edge),
}
for _k in range(N.NW):
    PRINTS[f'worm{_k}'] = dict(dat=f'mm507-104-903-worm-{_k + 1}.dat', title=f'MM507 903 Worm {_k + 1} (printed, two halves glued)',
                               stl='903-worm-halves.stl', label='903 웜(반쪽 두 조각을 붙인 것)', icon='lego/print-903-worm-halves.svg',
                               make=(lambda k=_k: mesh_of(_worm(k))), edge=_worm_edge(_k), lines=_worm_crest(_k))


def _x(key, yz, a, b):
    """x 방향 축 위 고리 부품(부시·반 부시·기어): x 구간 a~b"""
    return L.along(key, ((a + b) / 2, *yz), '+x')


def _axle_x(key, yz, a, b):
    """x 방향 축을 구간 a~b 가운데에 맞춰 놓음(축이 조금 길면 양쪽으로 똑같이 남김)"""
    c, h = (a + b) / 2, L.length_mm(key) / 2
    return L.span(key, (c - h, *yz), (c + h, *yz))


WC = (N.WORM_Y, N.WORM_Z)
R0, R1 = N.RAILS
STEPS = [
    dict(text='5×7 틀(검정) 두 개를 긴 변이 아래로 가게 세워 마주 놓아요(기둥). 긴 변(아랫변·윗변) 구멍은 앞쪽부터 1~7번이고, 1·3·5·7번은 틀 면을 곧게 꿰뚫는 구멍이에요. '
              '아랫변 2번·6번은 아래로 뚫린 옆 구멍이라, 여기에 핀(검정)을 아래에서 꽂아 발로 써요.',
         add=[L.frame(FA), L.frame(FB)] + [L.pin_at(F, s, n, '-z') for F in (FA, FB) for s, n in N.FEET_HOLES]),
    dict(text='11칸 축(노랑) 두 개를 왼쪽 기둥의 아랫변 1번·5번에 꿰고, 미끄럼대의 두 안내 구멍을 지나 오른쪽 기둥의 같은 구멍까지 꿰어요(안내 축).',
         add=[printed('slide')] + [_axle_x('axle11', r, *N.AX11) for r in (R0, R1)]),
    dict(text='두 안내 축의 양 끝, 두 기둥 바깥에 반 부시(노랑)를 하나씩 모두 4개 끼워요.',
         add=[_x('half_bush', r, a, b) for r in (R0, R1) for a, b in N.RAIL_HB]),
    dict(text='12칸 축(빨강)을 왼쪽 기둥의 윗변 3번에 꿰면서 부시(연회색) → 903 웜 세 개(표시 홈을 모두 같은 쪽으로, 끝을 가볍게 맞대어) → 부시 차례로 끼우고 '
              '오른쪽 기둥 윗변 3번으로 내보내요.',
         add=[_axle_x('axle12', WC, *N.AX12), _x('bush', WC, N.X_W0 - N.BUSH, N.X_W0), _x('bush', WC, N.X_W1, N.X_W1 + N.BUSH)] +
             [printed(f'worm{k}') for k in range(N.NW)]),
    dict(text='12칸 축 왼쪽 끝에 반 부시(노랑)를, 오른쪽 끝에 12이 기어(검정)를 끼워요. 12이 기어가 웜 손잡이예요.',
         add=[_x('half_bush', WC, -N.FT / 2 - N.HB, -N.FT / 2), _x('gear12', WC, N.LX + N.FT / 2 + 0.2, N.LX + N.FT / 2 + 0.2 + T)]),
    dict(text='4칸 축(검정)에 반 부시(노랑) → 903 웜 기어 차례로 끼우고, 앞에서 미끄럼대 귀 구멍에 꿰어요. 웜 기어의 이가 웜 아래쪽 나사산에 물려요.',
         add=[L.span('axle4', (XS, N.AX4[0], N.WZ), (XS, N.AX4[1], N.WZ)), L.along('half_bush', (XS, N.AX4[0] + N.HB / 2, N.WZ), '+y'),
              printed('wheel')]),
    dict(text='귀 뒤로 나온 4칸 축 끝에 12이 기어(검정)를 끼워 웜 기어 손잡이로 써요. ① 미끄럼대를 잡고 웜 손잡이를 돌리면 웜 기어가 제자리에서 돌고, '
              '② 웜 기어 손잡이를 돌리면 미끄럼대가 안내 축을 따라 곧게 가요. (그림은 뒤쪽에서 본 모습)',
         add=[L.along('gear12', (XS, sum(N.HANDLE_W) / 2, N.WZ), '+y')], view=dict(az=150, el=28)),
]

AFTER = [N.GUIDE['steps'][-1]]
