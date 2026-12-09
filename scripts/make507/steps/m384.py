# -*- coding: utf-8 -*-
"""384 나선 그리는 기구(헬리코그래프) — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n384.py 를 그대로 읽어 쓴다(N.pivot_at·N.rod_at·N.wheel_at).
좌표: 종이 z 0, 바늘 축 (0, 0) 세로, 팔 = +x(오른쪽), y 뒤. 그림은 바퀴가 처음 자리(받이 쪽 끝)에 있는 모습.
종이는 그리지 않는다(준비물이 아님). 바늘을 손가락으로 누르고 쓰는 손 도구라 혼자 세워 두지 않는다."""
import common as CM
import parts as P
import ldraw as L
from ldraw import printed, mesh_of

import n384 as N

NO = 384
VIEW = dict(az=28, el=30)


def _rod():
    """904 나사 막대(보기용으로 면 수를 줄임)"""
    r = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12) - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    return N.rod_at(r)


def _wheel():
    """그리는 바퀴(보기용으로 면 수를 줄임) — n384.wheel() 과 같은 모양"""
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, N.WH_T + 2 * CM.SC_P, n_sec=48, per_turn=12).translate((0, 0, -CM.SC_P))
    body = CM.cross_section(N.wheel_profile()).revolve(96)
    return N.wheel_at(w=body - void)


def _ends_x(x0, x1):
    return lambda a, b: any(abs(a[0] - x) < 1e-3 and abs(b[0] - x) < 1e-3 for x in (x0, x1))


PRINTS = {
    'pivot': dict(dat='mm507-384-needle-block.dat', title='MM507 384 Needle Block (printed)', stl='384-needle-block.stl',
                  label='바늘 받이(세로 둥근 구멍 + 가로 십자 구멍)', icon='lego/print-384-needle-block.svg', make=lambda: mesh_of(N.pivot_at())),
    'rod': dict(dat='mm507-384-904-screw-rod.dat', title='MM507 904 Screw Rod (printed)', stl='904-screw-rod.stl',
                label='904 나사 막대', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(_rod()),
                edge=_ends_x(N.ROD_X[0], N.ROD_X[1])),
    'wheel': dict(dat='mm507-384-drawing-wheel.dat', title='MM507 384 Drawing Wheel (printed)', stl='384-drawing-wheel.stl',
                  label='그리는 바퀴(904 암나사 + 얇은 테)', icon='lego/print-384-drawing-wheel.svg', make=lambda: mesh_of(_wheel()),
                  edge_deg=50.0),
}

_Z = N.RHO
STEPS = [
    dict(text='3칸 축(노랑, 바늘) 아래 끝에 부시(연회색)를 끝까지 끼우고, 종이 가운데에 세워요.',
         add=[L.span('axle3', (0, 0, 0), (0, 0, N.NEEDLE + 0.2)), L.along('bush', (0, 0, N.BUSH / 2), '+z')],
         view=dict(zoom=1.8, dx=-0.3, dy=0.05)),
    dict(text='바늘 받이의 세로 구멍을 바늘에 위에서 꿰어 부시 위에 얹어요. 가로 십자 구멍이 오른쪽(팔 쪽)을 보게 해요. 받이는 바늘 둘레로 돌 수 있어요.',
         add=[printed('pivot')], view=dict(zoom=1.8, dx=-0.3, dy=0.05)),
    dict(text='7칸 축(노랑, 팔)을 받이의 가로 십자 구멍에 끝까지 꽂아요.',
         add=[L.span('axle7', (N.ARM_X[0], 0, _Z), (N.ARM_X[0] + 56, 0, _Z))]),
    dict(text='7칸 축에 공용 904 나사 막대를 끼워 받이 앞면에 붙여요.',
         add=[printed('rod')]),
    dict(text='그리는 바퀴를 막대 바깥 끝에서 돌려 넣어 받이 쪽 끝까지 가져와요. 바퀴의 평평한 면이 받이 쪽, 얇은 테 끝이 종이에 닿아요. 테에 사인펜을 칠해요. '
              '바늘 꼭대기를 누르고 팔을 위에서 볼 때 시계 방향으로 돌리면, 바퀴가 구르며 바깥으로 나가 소용돌이가 그려져요.',
         add=[printed('wheel')]),
]

AFTER = [N.GUIDE['steps'][-1]]
