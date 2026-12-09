# -*- coding: utf-8 -*-
"""003 안내 풀리로 직각 전동 — 그림으로 보는 조립 단계. 치수·자리는 items/n003.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위)는 N.W 로 바꾼다(돌림, 거울 아님).
세운 11×15 틀 둘(앞 틀 y −8~0, 뒤 틀 y 40~48). 앞뒤로 뚫린 홀수 번 구멍만 쓴다: G2·G1 = 앞 틀·뒤 틀 윗변 3번,
P 받침 = 왼변 7번, D 받침 = 윗변 5번, 아래 9칸 축 = 아랫변 1번·11번.
직각 이음 3칸(42003): 제 Y 가 길이(원점 = 가운데 핀 구멍, 십자 구멍은 제 −Y 8 mm, 먼 핀 구멍은 +Y 8 mm), 십자 구멍 축 = 제 X, 핀 구멍 축 = 제 Z."""
import ldraw as L
from ldraw import printed, mesh_of

import n003 as N

NO = 3
VIEW = dict(az=30, el=22)

W = N.W
F, FB = N.FRAME, N.FRAME_B
TH, STUD, GAP, ZC = N.TH, N.STUD, N.GAP, N.ZC
PX, PY = N.PBLK
DX, DY = N.DBLK
GX, GY = N.G_X, N.G_Y
BACK = dict(az=208, el=22)


def _on(key, x, y, z0, z1):
    return L.along(key, W(x, y, (z0 + z1) / 2), '+y')


def _axle(key, x, y, z0, z1):
    return L.span(key, W(x, y, z0), W(x, y, z1))


def _belt():
    """끈(고무줄 이은 곳에서 끊어 열린 줄) + 노랑 고무줄(P → G2 앞 가닥 가운데)"""
    pts = N.belt_points()                    # pts[0] = P 앞 접점, pts[1] = G2 왼쪽 접점
    (x0, y0, _), (x1, y1, _) = pts[0], pts[1]
    xa = lambda h: x0 + (x1 - x0) * (h - y0) / (y1 - y0)      # 앞 가닥의 x
    lo, hi = N.BAND_H
    rope = [(xa(hi), hi, N.Z_G2)] + pts[1:] + [(xa(lo), lo, N.Z_G2)]
    s = L.string([W(*p) for p in rope], thick=1.2, color='갈색')
    band = L.band('band_yellow', [(W(xa(lo), lo, N.Z_G2), 0.6), (W(xa(hi), hi, N.Z_G2), 0.6)], normal='y', thick=1.2)
    return [s, band]


PRINTS = {
    'gs': dict(dat='mm507-003-901-pulley-small.dat', title='MM507 003 901 Small Pulley (printed)', stl='901-pulley-small.stl',
               label='901 작은 도르래', icon='lego/print-901-pulley-small.svg', make=lambda: mesh_of(N.pulley_g(N.Z_G2))),
    'pb': dict(dat='mm507-003-901-pulley-big-p.dat', title='MM507 003 901 Big Pulley P (printed)', stl='901-pulley-big.stl',
               label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_p())),
    'db': dict(dat='mm507-003-901-pulley-big-d.dat', title='MM507 003 901 Big Pulley D (printed)', stl='901-pulley-big.stl',
               label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_d())),
}

STEPS = [
    dict(text='11×15 틀(하늘색) 하나를 짧은 변이 아래로 가게 세워요(앞 틀). 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이고, '
              '홀수 번이 앞뒤로 뚫린 구멍이에요. 9칸 축(연회색) 두 개에 부시(연회색)를 끼우고 앞에서 아랫변 1번·11번에 꽂아요.',
         add=[L.frame(F)] + [_on('bush', x, 0, -2 * TH, -TH) for x in N.FOOT_X] + [_axle('axle9', x, 0, *N.AX9_Z) for x in N.FOOT_X]),
    dict(text='G2: 3칸 축(노랑)에 반 부시(노랑)를 끼우고 앞 틀 윗변 3번에 앞에서 꽂아요. 틀 뒤로 나온 축에 901 작은 도르래를 틀에서 1 mm 띄워 끼워요.',
         add=[_on('half_bush', GX, GY, -TH - 4, -TH), _axle('axle3', GX, GY, *N.G2_AX), printed('gs')]),
    dict(text='8칸 축(검정) 두 개에 반 부시(노랑)를 끼우고 앞 틀 왼변 7번(P 받침)과 윗변 5번(D 받침)에 앞에서 꽂아요. 틀 뒤로 나온 두 축에 부시(연회색)를 2개씩 끼워요.',
         add=[_on('half_bush', x, y, -TH - 4, -TH) for x, y in ((PX, PY), (DX, DY))]
             + [_axle('axle8', x, y, *N.AX8_Z) for x, y in ((PX, PY), (DX, DY))]
             + [_on('bush', x, y, k * STUD, (k + 1) * STUD) for x, y in ((PX, PY), (DX, DY)) for k in range(2)]),
    dict(text='직각 이음 3칸(빨강)은 한쪽 끝이 십자 구멍, 가운데와 다른 끝이 핀 구멍이에요. 하나는 끝 십자 구멍을 왼변 7번 축에 끼워 위로 세우고(핀 구멍이 좌우를 봄), '
              '다른 하나는 윗변 5번 축에 끼워 오른쪽으로 눕혀요(핀 구멍이 위아래를 봄). 두 축에 부시를 2개씩 더 끼워요.',
         add=[L.place('perp_red22', W(PX, PY + STUD, ZC), z_to='+x', y_to='+z'), L.place('perp_red22', W(DX + STUD, DY, ZC), z_to='+z', y_to='+x')]
             + [_on('bush', x, y, ZC + TH / 2 + k * STUD, ZC + TH / 2 + (k + 1) * STUD) for x, y in ((PX, PY), (DX, DY)) for k in range(2)]),
    dict(text='다른 11×15 틀(뒤 틀)의 아랫변 1번·11번, 왼변 7번, 윗변 5번을 네 축 끝에 끼워요. 8칸 축 끝에는 반 부시(노랑), 9칸 축 끝에는 부시(연회색)를 끼워요. (그림은 뒤에서 본 모습)',
         add=[L.frame(FB)] + [_on('half_bush', x, y, GAP + TH, GAP + TH + 4) for x, y in ((PX, PY), (DX, DY))]
             + [_on('bush', x, 0, GAP + TH, GAP + 2 * TH) for x in N.FOOT_X], view=BACK),
    dict(text='G1: 다른 3칸 축에 반 부시를 끼우고 뒤 틀 윗변 3번에 뒤에서 꽂아, 안쪽에 901 작은 도르래를 틀에서 1 mm 띄워 끼워요. '
              'G1·G2 의 두 축은 가운데에서 만나지 않아 따로 돌아요. (그림은 뒤에서 본 모습)',
         add=[_on('half_bush', GX, GY, GAP + TH, GAP + TH + 4), _axle('axle3', GX, GY, *N.G1_AX),
              printed('gs', shift=(0.0, N.Z_G1 - N.Z_G2, 0.0))], view=BACK),
    dict(text='축 핀(황갈색)을 핀 쪽부터 꽂아요: 하나는 세운 이음의 가운데 핀 구멍에 왼쪽에서(축이 오른쪽으로 나옴), 하나는 누운 이음의 먼 끝 핀 구멍에 아래에서(축이 위로 나옴).',
         add=[L.along('axle_pin_free', W(N.PIN_P[0], N.PIN_P[1], ZC), '+x'), L.along('axle_pin_free', W(N.PIN_D[0], N.PIN_D[1], ZC), '+z')],
         view=dict(az=30, el=22, zoom=1.15)),
    dict(text='오른쪽으로 나온 축 핀에 901 큰 도르래(P)를, 위로 나온 축 핀에 901 큰 도르래(D)를 끼워요. P 의 핀 구멍 하나에 3칸 핀(파랑)을 꽂아 손잡이로, '
              'D 의 핀 구멍 하나에도 3칸 핀을 꽂아 도는 것이 보이게 해요.',
         add=[printed('pb'), printed('db'),
              L.span('pin3', W(N.P_C[0] - N.T / 2, N.P_C[1] + N.HAND_P[1], ZC + N.HAND_P[0]), W(N.P_C[0] - N.T / 2 + 24, N.P_C[1] + N.HAND_P[1], ZC + N.HAND_P[0])),
              L.span('pin3', W(N.D_C[0] + N.MARK_D[0], N.D_C[1] - N.T / 2, ZC + N.MARK_D[1]), W(N.D_C[0] + N.MARK_D[0], N.D_C[1] - N.T / 2 + 24, ZC + N.MARK_D[1]))]),
    dict(text='끈과 노랑 고무줄을 이어 고리를 만들어요. P 밑을 돌아 앞 가닥을 G2 왼쪽으로 올리고, G2 위로 꺾어 D 앞쪽 → D 오른쪽 → D 뒤쪽 → G1 위 → G1 왼쪽으로 내려 '
              'P 뒤 가닥에 걸어요. 노랑 고무줄은 앞 가닥에 이어 벨트를 팽팽하게 해요. 손잡이로 P 를 돌리면 벨트가 G1·G2 에서 꺾여 D 가 누운 채로 돌아요.',
         add=_belt()),
]

AFTER = ['손잡이로 P 를 돌려 D 가 누운 채로 도는 것을 봐요. D 의 3칸 핀으로 P 한 바퀴에 D 가 몇 바퀴 도는지 세고, G1·G2 에 손가락을 대 서로 어느 쪽으로 도는지 느껴 봐요.']
