# -*- coding: utf-8 -*-
"""413 하울렛의 조절식 마찰 바퀴 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n413.py 를 그대로 읽어 쓴다(N.FRAME_F·FRAME_B·rod_at·front_plate_at·back_plate_at·nut_at·vwheel_at·bush_list).
좌표: x 오른쪽, y 뒤(축 방향, 앞 틀 안쪽 면 y 0), z 위(틀 아랫변 구멍 높이 0, 바닥 z −4).
세운 5×7 틀 둘(앞·뒤, 56 mm 떨어짐), A 축 = 윗변 5번, 아래 V 홈 바퀴 축 = 윗변 1번(모두 틀 면에 수직인 모서리 구멍). 그림은 너트를 살짝 조인 자리.
고무 = 작은 바퀴의 검은 타이어만(흰 테는 빼요). ldraw.py 의 tire_small 은 타이어 + 흰 테 한 벌이라, 여기서는 허브에 끼워 늘어난 타이어
(안 Ø18 · 바깥 Ø24 · 폭 7 고리)를 그린 모양으로 넣는다(준비물 개수에는 tire_small 1 로 셈)."""
import numpy as np
from shapely.geometry import Point, Polygon

import common as CM
import parts as P
import ldraw as L
from common import T
from ldraw import printed, mesh_of

import n413 as N

NO = 413
VIEW = dict(az=40, el=26)         # 오른쪽 앞에서(A 가 V 홈 바퀴 앞에 보이게)


def _rod():
    r = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12) - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    return N.rod_at(r)


def _front_plate():
    body = CM.prism(Point(0, 0).buffer(N.PL_R, 64), 0, N.PL_T) + CM.prism(Point(0, 0).buffer(N.HUB_R, 64), N.PL_T - 0.01, N.PL_T + N.HUB_W)
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, N.PL_T + N.HUB_W + 2 * CM.SC_P, n_sec=48, per_turn=12).translate((0, 0, -CM.SC_P))
    return N.front_plate_at(body - void)


def _nut():
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, T + 2 * CM.SC_P, n_sec=48, per_turn=12).translate((0, 0, -CM.SC_P))
    return N.nut_at(0.0, CM.prism(CM.nut_plan_outer(), 0, T) - void)


def _ends_y(y0, y1):
    return lambda a, b: any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in (y0, y1))


def _tire():
    """허브에 끼운 검은 타이어(고리): A 축 위 y = ZC ± 3.5, 안 반지름 9, 바깥 12, 모서리 둥글게"""
    prof = Polygon([(N.TI_RI, -N.TI_W / 2), (N.TI_RO, -N.TI_W / 2), (N.TI_RO, N.TI_W / 2), (N.TI_RI, N.TI_W / 2)]).buffer(-1.2).buffer(1.2)
    ring = CM.cross_section(prof).revolve(64).translate((0, 0, N.TI_W / 2))
    m = mesh_of(N._on_axis(ring, N.UP, N.ZC - N.TI_W / 2))
    return dict(kind='shape', key='tire_small', mesh=m, color=0, pos=(0.0, 0.0, 0.0), m=np.eye(3))


_y_nut = N.back_z(0.0) + N.PL_T
PRINTS = {
    'rod': dict(dat='mm507-413-904-screw-rod.dat', title='MM507 904 Screw Rod (printed)', stl='904-screw-rod.stl',
                label='904 나사 막대', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(_rod()), edge=_ends_y(N.HB, N.HB + CM.SC_LEN)),
    'front': dict(dat='mm507-413-front-plate.dat', title='MM507 413 Front Plate with Hub (printed)', stl='413-front-plate.stl',
                  label='앞 판(904 암나사 + 고무 허브)', icon='lego/print-413-front-plate.svg', make=lambda: mesh_of(_front_plate()), edge_deg=50.0),
    'back': dict(dat='mm507-413-back-plate.dat', title='MM507 413 Back Plate (printed)', stl='413-back-plate.stl',
                 label='뒤 판(둥근 구멍)', icon='lego/print-413-back-plate.svg', make=lambda: mesh_of(N.back_plate_at(0.0)), edge_deg=50.0),
    'nut': dict(dat='mm507-413-904-nut.dat', title='MM507 904 Nut (printed)', stl='904-nut.stl',
                label='904 너트', icon='lego/print-904-nut.svg', make=lambda: mesh_of(_nut()), edge=_ends_y(_y_nut, _y_nut + T)),
    'vwheel': dict(dat='mm507-413-v-wheel.dat', title='MM507 413 V-groove Wheel (printed)', stl='413-v-wheel.stl',
                   label='아래 V 홈 바퀴(십자 구멍)', icon='lego/print-413-v-wheel.svg', make=lambda: mesh_of(N.vwheel_at()), edge_deg=40.0),
}

UP, LOW = N.UP, N.LOW


def _at(ax, y):
    return (ax[0], y, ax[1])


def _axle(ax):
    return L.span('axle11', _at(ax, N.AXLE_Y[0]), _at(ax, N.AXLE_Y[1]))


def _ring(ax, key, y0, y1):
    return L.along(key, _at(ax, (y0 + y1) / 2), '+y')


B = N.bush_list()          # (축, 키, y0, y1)
_A_VIEW = dict(az=40, el=26, zoom=1.9, dx=0.1, dy=0.18)

STEPS = [
    dict(text='A 만들기: 공용 904 나사 막대에 앞 판을 판이 앞쪽으로 오게 돌려 넣어, 막대 앞 끝에서 16.5 mm 되는 곳에 두어요.',
         add=[printed('rod'), printed('front')], view=_A_VIEW),
    dict(text='작은 바퀴에서 흰 테를 빼고 검은 타이어만 앞 판의 허브에 끼워요. 타이어가 고무 원판이에요.',
         add=[_tire()], view=_A_VIEW),
    dict(text='뒤 판을 막대에 끼워 타이어 뒤에 대고, 공용 904 너트(B)를 돌려 넣어 손으로 살짝 조여요. A 가 다 됐어요. (그림은 뒤에서 본 모습)',
         add=[printed('back'), printed('nut')], view=dict(az=145, el=26, zoom=1.9, dx=-0.02, dy=0.1)),
    dict(text='5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 56 mm(7칸) 떨어지게 마주 놓고, A 를 두 틀 사이 오른쪽 위(윗변 5번 높이)에 들고 있어요. '
              '윗변 구멍은 왼쪽부터 1~5번이고, 1번·5번(모서리)은 앞뒤로 뚫린 구멍이에요.',
         add=[L.frame(N.FRAME_F), L.frame(N.FRAME_B)]),
    dict(text='11칸 축(노랑)에 12이 기어(검정, A 표시)를 끼우고 앞 틀 윗변 5번 → 반 부시(노랑) → A(막대 십자 구멍) → 반 부시 → 뒤 틀 윗변 5번 → 반 부시 순으로 꿰어요.',
         add=[_axle(UP), _ring(UP, 'gear12', *N.GEAR_Y)] + [_ring(*b) for b in B if b[0] == UP]),
    dict(text='다른 11칸 축에 36이 기어(검정, 손잡이)를 끼우고 앞 틀 윗변 1번에 꽂은 뒤, 부시(연회색) 셋을 끼워요.',
         add=[_axle(LOW), _ring(LOW, 'gear36', *N.GEAR_Y)] + [_ring(*b) for b in B[3:6]]),
    dict(text='이어서 아래 V 홈 바퀴 → 부시 셋 → 뒤 틀 윗변 1번 → 반 부시 순으로 꿰어요. 고무가 V 홈에 들어가요. '
              '손잡이를 돌리면 A 가 톱니 없이 마찰로 따라 돌아요. 너트 B 를 더 조이면 고무가 부풀어 잘 미끄러지지 않아요.',
         add=[printed('vwheel')] + [_ring(*b) for b in B[6:]]),
]

AFTER = [N.GUIDE['steps'][-1]]
