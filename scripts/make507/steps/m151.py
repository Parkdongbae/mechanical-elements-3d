# -*- coding: utf-8 -*-
"""151 웜과 좌우 나사 — 그림으로 보는 조립 단계. 치수·자리는 items/n151.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 높이, z = 축 방향, A 안쪽 면 z 0) → 단계 좌표(x, y 안쪽, z 위)는 돌림 하나로 바꾼다:
  (x, y, z) → (x, −z, y)   (거울이 아니라 돌림이라 오른나사·왼나사가 그대로)
그래서 그림 앞쪽(−y)이 B(오른쪽 너트 쪽), 그림 뒤쪽이 A(반너트 판 쪽)이다. 구멍 번호는 그림 앞에서 보고 센다
(왼쪽 아래가 1번, 왼변·오른변은 아래에서부터) — n151 의 글과 같은 번호다."""
import math

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point
from shapely.ops import unary_union

import common as CM
import holes as HO
import ldraw as L
import parts as P
from ldraw import printed, mesh_of

import n151 as N

NO = 151
VIEW = dict(az=30, el=30)        # 그림 앞(B 쪽) 오른쪽 위에서

T = N.T
HB, BUSH = N.HB, N.BUSH
SX, SY = N.SCREW
ZP, ZN = N.L_RANGE[0], N.R_RANGE[1]     # 판 A·904 너트 처음 자리(가장 벌어진 자리)
MAT = [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]     # n151 좌표 → 단계 좌표
TH = HO.THICK


def W(x, y, z):
    return (x, -z, y)


FA = HO.Frame('frame5x7', at=W(0, 0, -TH / 2), i='+x', j='+z')                       # A: 짧은 변이 아래, 안쪽 면 z 0
FM = HO.Frame('frame7x11', at=W(N.OX_M, 0, sum(N.M_Z) / 2), i='+z', j='+x')          # M: 긴 변이 아래(7×11)
FB = HO.Frame('frame5x7', at=W(N.OX_B, 0, N.B_Z[0] + TH / 2), i='+z', j='+x')        # B: 긴 변이 아래(5×7)
ZWORM = N.M_Z[1] + N.B_ZMID                                                          # 웜 축 z
ZL0 = -2 * TH                     # 2칸 빔 바깥 면(A 바깥 면 −8 에 닿는 레고 두께 8)


# ── 출력 부품(n151 과 같은 자리, 보기용으로 나사산 면 수만 줄임) ──
def _rod(hand):
    r = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12) - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    return r.mirror((1, 0, 0)) if hand == 'L' else r


def _rods():
    al = (N.THETA - N.DELTA) + 360.0 * (ZP - N.LROD[0]) / CM.SC_P      # n151.rods_at 과 같은 돌림
    ar = 360.0 * (N.RROD[0] - ZN) / CM.SC_P
    return (_rod('L').rotate((0, 0, al)).translate((SX, SY, N.LROD[0])).transform(MAT),
            _rod('R').rotate((0, 0, ar)).translate((SX, SY, N.RROD[0])).transform(MAT))


def _nut():
    v = CM.thread_solid(CM.nut_void_prof, CM.SC_P, T + 2 * CM.SC_P, n_sec=48, per_turn=12).translate((0, 0, -CM.SC_P))
    return (CM.prism(CM.nut_plan_outer(), 0, T) - v).translate((SX, SY, ZN)).transform(MAT)


def _worm():
    """903 웜 — m031 과 같은 방법(면 수만 줄임), n151.worm_at(0) 자리"""
    w = CM.thread_solid(CM.worm_prof(), CM.WM_P, CM.WM_LEN, n_sec=72, per_turn=18)
    w = w - CM.prism(CM.cross_45(), -1, CM.WM_LEN + 1)
    return CM.worm_place(w, 0.0).translate((SX, SY, N.M_Z[1] + BUSH + N.DZW)).transform(MAT)


def _wheel(layer=0.39, steps=12):
    """903 웜 기어 — m031 과 같은 방법(웜 모양 칼로 깎음, 층을 두껍게), n151.wheel_at(0) 자리"""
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
    return CM.layers(lay).simplify(0.01).translate((SX, SY, N.WHEEL_Z[0])).transform(MAT)


def _flat(ys):
    """평평한 끝면(단계 좌표 y = ys)의 테두리만 선으로"""
    return lambda a, b: any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in ys)


def _flat_z(zs):
    """웜처럼 옆으로 누운 것: 끝면(단계 좌표 x = xs)의 테두리만"""
    return lambda a, b: any(abs(a[0] - x) < 1e-3 and abs(b[0] - x) < 1e-3 for x in zs)


PRINTS = {
    'rodL': dict(dat='mm507-151-110-left-rod.dat', title='MM507 110 Left-hand Roller Rod (printed, for 151)', stl='110-left-rod.stl',
                 label='110번 왼나사 롤러 토막', icon='lego/print-110-left-rod.svg', make=lambda: mesh_of(_rods()[0]),
                 edge=_flat((-N.LROD[0], -N.LROD[1]))),
    'rodR': dict(dat='mm507-151-904-screw-rod.dat', title='MM507 904 Screw Rod (printed, for 151)', stl='904-screw-rod.stl',
                 label='904 나사 막대', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(_rods()[1]),
                 edge=_flat((-N.RROD[0], -N.RROD[1]))),
    'nut': dict(dat='mm507-151-904-nut.dat', title='MM507 904 Nut (printed, for 151)', stl='904-nut.stl',
                label='904 너트', icon='lego/print-904-nut.svg', make=lambda: mesh_of(_nut()), edge=_flat((-ZN, -ZN - T))),
    'wheel': dict(dat='mm507-151-903-worm-wheel.dat', title='MM507 903 Worm Wheel 20T (printed, for 151)', stl='903-worm-wheel.stl',
                  label='903 웜 기어', icon='lego/print-903-worm-wheel.svg', make=lambda: mesh_of(_wheel()),
                  edge=_flat((-N.WHEEL_Z[0], -N.WHEEL_Z[1]))),
    'worm': dict(dat='mm507-151-903-worm.dat', title='MM507 903 Worm (printed, for 151)', stl='903-worm-halves.stl',
                 label='903 웜(반쪽 두 조각을 붙인 것)', icon='lego/print-903-worm-halves.svg', make=lambda: mesh_of(_worm()),
                 edge=_flat_z((SX - CM.WM_LEN / 2, SX + CM.WM_LEN / 2))),
    'bracket': dict(dat='mm507-151-264-worm-bracket.dat', title='MM507 264 Worm Bracket (printed, for 151)', stl='264-worm-bracket.stl',
                    label='264번 웜 받침', icon='lego/print-264-worm-bracket.svg',
                    make=lambda: mesh_of(N.bracket_solid().translate((0, 0, N.M_Z[1])).transform(MAT))),
    'plate': dict(dat='mm507-151-110-half-nut-a.dat', title='MM507 110 Half-nut Plate A (printed, for 151)', stl='110-half-nut-a.stl',
                  label='110번 반너트 판 A(왼나사)', icon='lego/print-110-half-nut-a.svg',
                  make=lambda: mesh_of(N.plate_at(ZP).transform(MAT)), edge=_flat((-ZP, -ZP - T))),
}


def _on(key, p, z0, z1):
    """축 방향(z) 축 위 부시·반 부시·이음: n151 의 z 구간 z0~z1"""
    return L.along(key, W(*p, (z0 + z1) / 2), '-y')


def _ax(key, p, z0, z1):
    return L.span(key, W(*p, z0), W(*p, z1))


def _on_worm(key, x0, x1):
    """웜 축(x 방향) 위: x 구간 x0~x1"""
    return L.along(key, W((x0 + x1) / 2, N.WORM_C[1], ZWORM), '+x')


def _band():
    """고무줄: 2칸 빔 끝 핀 ~ A 윗변 5번 3칸 핀의 바깥 끝(같은 높이 z −20)을 지나는 고리 — 흔들 축 끝(−16)보다 바깥이라 닿지 않음"""
    a = np.array(W(*N.LEVER_P, ZL0 - 4))
    b = np.array(W(*N.BAND_PIN, ZL0 - 4))
    u = (b - a) / np.linalg.norm(b - a)
    z = np.array([0, -1.0, 0])                  # 핀 방향(단계 좌표)
    n = z - (z @ u) * u
    return L.along('band_yellow', tuple((a + b) / 2), n / np.linalg.norm(n))


STEPS = [
    dict(text='틀 셋을 세워요. 그림 뒤쪽 A 는 5×7 틀(검정)을 짧은 변이 아래로, 가운데 M 은 7×11 틀(자홍)을 긴 변이 아래로, '
              '그림 앞쪽 B 는 5×7 틀을 긴 변이 아래로 세워요(A~M 72 mm, M~B 68 mm). 구멍은 그림 앞에서 볼 때 왼쪽 아래가 1번이에요. '
              '앞뒤로 뚫린 구멍은 5×7 틀은 긴 변 1·3·5·7번, 7×11 틀은 네 변의 홀수 번뿐이에요.',
         add=[L.frame(FA), L.frame(FM), L.frame(FB)]),
    dict(text='M 의 윗변 7번·11번(앞뒤로 뚫린 구멍)에 핀(검정)을 B 쪽으로 반쯤 나오게 꽂아요.',
         add=[L.pin_at(FM, '윗변', 7, '-y'), L.pin_at(FM, '윗변', 11, '-y')]),
    dict(text='두 핀에 264번 웜 받침의 발 구멍을 끼워 M 의 B 쪽 면에 붙여요. 귀 두 개가 위로 서요.',
         add=[printed('bracket')]),
    dict(text='903 웜을 두 귀 사이에 넣고, 6칸 축(빨강)을 왼쪽 귀 → 웜 → 오른쪽 귀로 꿰어요. 왼쪽 귀 바깥에 반 부시(노랑)를 끼워요.',
         add=[printed('worm'), L.span('axle6', W(N.AX6[0], N.WORM_C[1], ZWORM), W(N.AX6[1], N.WORM_C[1], ZWORM)),
              _on_worm('half_bush', N.WORM_X[0], N.WORM_X[0] + HB)]),
    dict(text='오른쪽 귀 바깥에 부시(연회색)와 12이 기어(검정) 손잡이를 끼워요.',
         add=[_on_worm('bush', N.WORM_X[1], N.WORM_X[1] + BUSH), _on_worm('gear12', *N.HANDLE_X)]),
    dict(text='9칸 축(연회색)을 A 오른변 5번에 꽂고, 반 부시 → 110번의 왼나사 롤러 토막을 꿰어요. (그림은 A 쪽 뒤에서 본 모습)',
         add=[_ax('axle9', N.SCREW, N.J_Z[0] + 8 - 72, N.J_Z[0] + 8), _on('half_bush', N.SCREW, 0.0, HB), printed('rodL')],
         view=dict(az=140, el=22)),
    dict(text='9칸 축에 반 부시 → 축 이음(하양)을 끼워요. 축 이음 반쪽이 비어 있어요. (그림은 A 쪽 뒤에서 본 모습)',
         add=[_on('half_bush', N.SCREW, N.LROD[1], N.LROD[1] + HB), _on('joint_white76', N.SCREW, *N.J_Z)],
         view=dict(az=140, el=22)),
    dict(text='904 나사 막대에 904 너트를 돌려 끼워, 막대의 B 쪽 끝까지 보내요. 막대를 M 과 B 사이, 나사 축 높이에 들어요.',
         add=[printed('rodR'), printed('nut')]),
    dict(text='부시(연회색) 두 개를 나사 축 자리에 한 줄로 들어요. 하나는 M 의 창 속, 하나는 M 의 B 쪽 면 바로 앞이에요.',
         add=[_on('bush', N.SCREW, N.M_Z[1], N.WHEEL_Z[0]), _on('bush', N.SCREW, *N.WIN_BUSH)]),
    dict(text='903 웜 기어를 부시와 나사 막대 사이에 대요. 웜 기어가 웜 바로 아래에 와서 이가 물려요.',
         add=[printed('wheel')]),
    dict(text='12칸 축(빨강)에 반 부시를 끼우고 B 윗변 3번 → 반 부시 → 904 나사 막대 → 웜 기어 → 부시 → 부시 → 축 이음까지 밀어 넣어 두 축을 이어요.',
         add=[_ax('axle12', N.SCREW, N.J_Z[0] + 8, N.J_Z[0] + 8 + 96), _on('half_bush', N.SCREW, N.B_Z[1], N.B_Z[1] + HB),
              _on('half_bush', N.SCREW, N.RROD[1], N.RROD[1] + HB)]),
    dict(text='11칸 축(노랑)을 B 바깥에서 B 윗변 5번 → 904 너트의 오른쪽 귀 → M 오른변 5번으로 꿰고, B 바깥 끝에 반 부시를 끼워요. 너트가 돌지 못하고 미끄러지기만 해요.',
         add=[_ax('axle11', N.GUIDE_R, N.M_Z[0], N.M_Z[0] + 88), _on('half_bush', N.GUIDE_R, N.B_Z[1], N.B_Z[1] + HB)]),
    dict(text='110번 반너트 판 A 를 A 와 M 사이에서 왼나사 토막 위에 얹어요. 반너트(반달 홈)가 나사를 위쪽에서 감싸고, 넓은 끝이 왼쪽 위(A 윗변 1번 쪽)로 가요.',
         add=[printed('plate')]),
    dict(text='12칸 축(빨강)을 2칸 빔(하늘색)의 십자 구멍에 끼우고, A 바깥에서 A 윗변 1번 → 반 부시 → 판 A 의 십자 구멍 → M 윗변 5번까지 꿰어요. '
              '2칸 빔은 위를 보게 해요. (그림은 A 바깥에서 본 모습)',
         add=[_ax('axle12', N.SPIN, ZL0, ZL0 + 96), L.beam('beam2', W(*N.SPIN, ZL0 + 4), W(*N.LEVER_P, ZL0 + 4), hole='y'),
              _on('half_bush', N.SPIN, 0.0, HB)],
         view=dict(az=210, el=28)),
    dict(text='2칸 빔 끝 구멍에 핀(검정)을, A 윗변 5번에 3칸 핀(파랑)을 바깥으로 꽂고, 두 핀 끝에 고무줄(노랑)을 걸어요(헐거우면 한 번 꼬아 8자로 걸어요). '
              '판 A 가 나사에 눌려요. 웜 손잡이를 돌리면 두 너트가 다가오거나 멀어져요. (그림은 A 바깥에서 본 모습)',
         add=[L.along('pin', W(*N.LEVER_P, ZL0), '-y'), L.pin_at(FA, '윗변', 5, '+y', key='pin3', depth=TH / 2 + 8), _band()],
         view=dict(az=210, el=28)),
]

AFTER = [N.GUIDE['steps'][-1]]
