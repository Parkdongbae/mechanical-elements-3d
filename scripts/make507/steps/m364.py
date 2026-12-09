# -*- coding: utf-8 -*-
"""364 직각 축 간헐 회전 — 그림으로 보는 조립 단계. 치수·자리는 items/n364.py 를 그대로 읽어 쓴다.
좌표: 책상 z 0, 눕힌 7×11 틀 윗면 z 8(N.FRAME), x 오른쪽, y 뒤. 드럼 축 = 아랫변(짧은 변) 3번 (16, 0),
받침 핀 = 왼변 7·9번 (0, 48)·(0, 64), 작은 바퀴 축은 x 방향 높이 34.
그림 자세: 작은 바퀴 θ = 0(롤러 하나가 드럼 쪽을 똑바로 보고 홈 비스듬한 가운데에 있음), 드럼은 그때 밀려 돈 각 ψ."""
import math

import manifold3d as mf
import numpy as np

import common as CM
import parts as P
import ldraw as L
from ldraw import printed, mesh_of
from shapely.geometry import Point
from shapely.ops import unary_union

import n364 as N

NO = 364
VIEW = dict(az=-55, el=28)       # 왼쪽 앞에서(손잡이·받침이 보이게)
SIDE = dict(az=105, el=18)       # 오른쪽 조금 뒤에서 — 드럼과 작은 바퀴 사이(롤러가 홈에 들어간 곳)가 보임
F = N.FRAME
TH = N.THETA_SHOW
PSI = N.psi_show()
WY, WZ = N.W[1], N.Z0
DX, DY = N.D


def _drum_view(step_h=2, step_e=1):
    """보기용 드럼: n364.drum() 과 같은 홈 지도(rho_map)를 성기게 골라 같은 방법으로 그물을 만든다(높이 방향만 반으로 — 면 수 약 1/2)"""
    eta, hs, rs = N.rho_map()
    hi = list(range(0, len(hs), step_h))
    if hi[-1] != len(hs) - 1:
        hi.append(len(hs) - 1)
    eta, hs, rs = eta[::step_e], hs[hi], rs[hi][:, ::step_e]
    nh, ne = len(hs), len(eta)
    V = [(rs[i, j] * math.cos(math.radians(eta[j])), rs[i, j] * math.sin(math.radians(eta[j])), hs[i]) for i in range(nh) for j in range(ne)]
    nb = len(V)
    V += [(0.0, 0.0, 0.0), (0.0, 0.0, N.HB)]
    idx = lambda i, j: i * ne + (j % ne)   # noqa: E731
    Fc = []
    for i in range(nh - 1):
        for j in range(ne):
            a, b, c, d = idx(i, j), idx(i, j + 1), idx(i + 1, j + 1), idx(i + 1, j)
            Fc += [(a, b, c), (a, c, d)]
    for j in range(ne):
        Fc.append((nb, idx(0, j + 1), idx(0, j)))
        Fc.append((nb + 1, idx(nh - 1, j), idx(nh - 1, j + 1)))
    m = mf.Manifold(mf.Mesh(vert_properties=np.asarray(V, np.float32), tri_verts=np.asarray(Fc, np.uint32)))
    holes = unary_union([P.cross_hole()] + [Point(17 * math.cos(math.radians(60 * k)), 17 * math.sin(math.radians(60 * k))).buffer(5.0, 32) for k in range(6)])
    m = m - CM.prism(unary_union([holes, P.round_hole(0, 22.0, 3.0)]), -1, N.HB + 1)
    return N.drum_at(PSI, m.simplify(0.02))


def _drum_edge(a, b):
    """드럼은 홈이 많아 꺾인 모서리를 모두 그으면 까매진다 — 윗면·아랫면 테두리만"""
    z0, z1 = N.Z_DRUM, N.Z_DRUM + N.HB
    if all(abs(p[2] - z0) < 1e-3 for p in (a, b)) or all(abs(p[2] - z1) < 1e-3 for p in (a, b)):
        return True
    return False


PRINTS = {
    'drum': dict(dat='mm507-364-drum.dat', title='MM507 364 Grooved Drum 12 slots (printed)', stl='364-drum.stl',
                 label='비스듬한 홈 큰 바퀴(드럼, 홈 12)', icon='lego/print-364-drum.svg', make=lambda: mesh_of(_drum_view()), edge=_drum_edge),
    'wheel': dict(dat='mm507-364-small-wheel.dat', title='MM507 364 Small Wheel 8 pin holes (printed)', stl='364-small-wheel.stl',
                  label='작은 바퀴(핀 구멍 8개)', icon='lego/print-364-small-wheel.svg', make=lambda: mesh_of(N.wheel_at(TH))),
    'bracket': dict(dat='mm507-364-bracket.dat', title='MM507 364 Wheel Axle Bracket (printed)', stl='364-bracket.stl',
                    label='작은 바퀴 축 받침', icon='lego/print-364-bracket.svg', make=lambda: mesh_of(N.bracket_at())),
}

# 롤러(핀 8개)는 드럼 홈 속에 들어가 홈 벽을 미는 짝(겹침 검사에서 상자로 보면 드럼과 닿음), 바퀴의 핀 구멍에 꽂힘
MESH = [('roller', 'drum'), ('roller', 'wheel')]


def _x(key, x0, x1):
    """작은 바퀴 축(x 방향) 위 부품: x 구간 x0~x1"""
    return L.along(key, ((x0 + x1) / 2, WY, WZ), '+x')


STEPS = [
    dict(text='7×11 틀(자홍)을 책상에 눕혀요. 짧은 변(앞) 구멍은 왼쪽부터 1~7번, 왼쪽 긴 변 구멍은 앞쪽부터 1~11번이에요. 홀수 번만 위아래로 뚫린 구멍이에요. '
              '왼쪽 긴 변 7번·9번에 핀(검정)을 아래에서 꽂아 반이 위로 나오게 해요.',
         add=[L.frame(F), L.pin_at(F, '왼변', 7, '+z'), L.pin_at(F, '왼변', 9, '+z')]),
    dict(text='받침의 바닥 구멍 두 개를 두 핀에 끼워 세워요. 받침 위쪽 구멍이 작은 바퀴 축 자리예요.',
         add=[printed('bracket')]),
    dict(text='7칸 축(노랑)을 짧은 변 3번(위아래로 뚫린 구멍)에 꽂아 아래 끝이 책상에 닿게 하고, 부시(연회색)를 끼워 틀 위까지 내려요.',
         add=[L.span('axle7', (DX, DY, N.AX7_Z[0]), (DX, DY, N.AX7_Z[1])), L.along('bush', (DX, DY, sum(N.BUSH_Z) / 2), '+z')]),
    dict(text='드럼을 표시 구멍이 위로 오게 7칸 축에 끼워 부시 위에 얹고, 위에 반 부시(노랑)를 끼워요.',
         add=[printed('drum'), L.along('half_bush', (DX, DY, sum(N.HBT_Z) / 2), '+z')]),
    dict(text='5칸 축(연회색)을 틀 밖(왼쪽)에서 12이 기어(검정, 손잡이) → 받침 위쪽 구멍 → 반 부시(노랑) 차례로 꿰어요.',
         add=[L.span('axle5', (N.AX5_X[0], WY, WZ), (N.AX5_X[1], WY, WZ)), _x('gear12', *N.GEAR_X), _x('half_bush', *N.HB1_X)],
         view=dict(zoom=1.3, dx=-0.1)),
    dict(text='작은 바퀴의 핀 구멍 8개에 핀(검정)을 깃까지 꽂아 롤러를 만들고, 바퀴를 5칸 축에 끼워요. 롤러 하나가 드럼의 홈에 들어가요. (그림은 오른쪽 뒤에서 본 모습)',
         add=[printed('wheel')] + [L.tag(L.along('pin', tuple(N.roller_center(TH, j)), tuple(N.roller_dir(TH, j))), 'roller') for j in range(N.NROL)],
         view=SIDE),
    dict(text='5칸 축 끝에 반 부시(노랑)를 끼워 바퀴가 빠지지 않게 해요. 손잡이를 롤러가 드럼 쪽에서 아래로 내려가는 쪽으로 돌리면, '
              '롤러가 홈의 비스듬한 가운데를 지나는 동안 드럼이 한 칸(30°) 돌고, 곧은 부분에서는 드럼이 멈춰 쉬어요. (그림은 오른쪽 뒤에서 본 모습)',
         add=[_x('half_bush', *N.HB2_X)], view=SIDE),
]

AFTER = [N.GUIDE['steps'][-1]]
