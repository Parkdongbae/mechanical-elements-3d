# -*- coding: utf-8 -*-
"""173 나사로 바뀌는 왕복 거리 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계). 치수·자리는 items/n173.py 를 그대로 읽는다.

n173 의 3D 조립 자리(disc_world·rod_world …)는 이미 단계 좌표(x 오른쪽, y 안쪽, z 위, 틀 앞면 y 0)로 되어 있다.
설계(n173): 세운 11×15 틀(긴 변이 아래) 왼변 5번 = 원판 축, 윗변 1·3번 = 태핏 받이 5칸 축(직각 이음 + 3칸 핀),
윗변 5·7번 = 홈 막대 안내 8칸 축, 아랫변 4·14번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 9칸 빔 둘을 앞뒤로 눕혀 발로 쓴다.
그림은 원판 0°(나사가 오른쪽), 손목 반지름 6 mm(2바퀴 뒤)."""
import math

import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n173 as N

NO = 173
VIEW = dict(az=28, el=24)

F = N.FRAME
S, LT = N.STUD, N.LT
TH = 0.0
RHO = N.rho_after(2)
W = N._w
OX, OZ = N.OC
ROD_L, NUT_L = N._light()


def _ends_u(lo, hi):
    """나사 축 방향(반지름 방향) 끝면 테두리만 선으로 — 나사산의 잔 모서리를 빼려고"""
    u, _, _ = N.axes(TH)
    o = N._on_rad(TH, 0.0, 0.0)
    return lambda a, b: any(abs((a - o) @ u - r) < 1e-3 and abs((b - o) @ u - r) < 1e-3 for r in (lo, hi))


PRINTS = {
    'disc': dict(dat='mm507-173-disc-carrier.dat', title='MM507 173 Disc Carrier (printed)', stl='173-disc-carrier.stl',
                 label='원판 받침(십자 구멍 + 나사 축 귀 2)', icon='lego/print-173-disc-carrier.svg', make=lambda: mesh_of(N.disc_world(TH))),
    'rod': dict(dat='mm507-173-screw-rod.dat', title='MM507 904 Screw Rod (printed)', stl='904-screw-rod.stl',
                label='904 나사 막대', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(N.rod_world(TH, RHO, ROD_L)),
                edge=_ends_u(-CM.SC_LEN / 2, CM.SC_LEN / 2)),
    'nut': dict(dat='mm507-173-nut.dat', title='MM507 904 Nut (printed)', stl='904-nut.stl',
                label='904 너트', icon='lego/print-904-nut.svg', make=lambda: mesh_of(N.nut_world(TH, RHO, NUT_L)),
                edge=_ends_u(N.nut_c(RHO) - N.T / 2, N.nut_c(RHO) + N.T / 2)),
    'slider': dict(dat='mm507-173-nut-slider.dat', title='MM507 173 Nut Slider (printed)', stl='173-nut-slider.stl',
                   label='너트 받침(손목 핀 구멍)', icon='lego/print-173-nut-slider.svg', make=lambda: mesh_of(N.slider_world(TH, RHO))),
    'star': dict(dat='mm507-173-star.dat', title='MM507 173 Star Wheel (printed)', stl='173-star.stl',
                 label='별 바퀴(팔 4개)', icon='lego/print-173-star.svg', make=lambda: mesh_of(N.star_world(TH))),
    'bar': dict(dat='mm507-173-slot-bar.dat', title='MM507 173 Slotted Bar (printed)', stl='173-slot-bar.stl',
                label='홈 막대(세로 손목 홈 + 가로 안내 홈)', icon='lego/print-173-slot-bar.svg', make=lambda: mesh_of(N.bar_world(TH, RHO))),
}
MESH = [('rod', 'nut')]


def _rad(key, r0, r1, d=N.Y_ROD):
    """나사 축 위 부품(반지름 방향 r0~r1, 깊이 d)"""
    u, _, _ = N.axes(TH)
    return L.along(key, tuple(N._on_rad(TH, (r0 + r1) / 2, d)), tuple(u))


def _pin(key, a, b):
    return L.span(key, tuple(a), tuple(b))


HANDLE = (OX, LT * 1.5, OZ)          # 2칸 빔 손잡이 십자 구멍(틀 뒤)

STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~15번, 왼변 구멍은 아래부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 4번·14번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in (4, 14)]),
    dict(text='9칸 빔(검정) 두 개를 앞뒤로 눕혀, 뒤에서 둘째 구멍을 아래로 나온 두 핀에 끼워 발로 써요.',
         add=[L.beam('beam9', W(x, N.FOOT_D[0], N.FOOT_ZC), W(x, N.FOOT_D[1], N.FOOT_ZC), hole='z') for x in N.FOOT_X]),
    dict(text='3칸 축(노랑)을 2칸 빔(손잡이)의 십자 구멍에 끼우고, 틀 뒤에서 왼변 5번(앞뒤로 뚫린 구멍)에 꽂아 앞으로 나오게 해요. 2칸 빔의 둥근 구멍이 위로 와요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle3', W(OX, N.AX3_D[0], OZ), W(OX, N.AX3_D[1], OZ)),
              L.beam('beam2', HANDLE, (OX, HANDLE[1], OZ + S), hole='y')],
         view=dict(az=208, el=24, zoom=1.5, dx=0.25, dy=-0.05)),
    dict(text='2칸 빔의 둥근 구멍에 핀(검정)을 꽂아 뒤로 나오게 해 손잡이로 써요. (그림은 뒤에서 본 모습)',
         add=[_pin('pin', (OX, LT, OZ + S), (OX, 3 * LT, OZ + S))],
         view=dict(az=208, el=24, zoom=1.5, dx=0.25, dy=-0.05)),
    dict(text='원판 받침을 귀가 앞을 보게 3칸 축 앞 끝에 끼워요. 두 귀가 오른쪽·왼쪽에 와요.',
         add=[printed('disc')]),
    dict(text='공용 904 나사 막대에 904 너트를 돌려 넣고, 원판 받침의 두 귀 사이에 놓아요. 너트 양옆 구멍이 위아래로 와요.',
         add=[printed('rod'), printed('nut')], view=dict(zoom=1.6, dx=-0.17, dy=0.06)),
    dict(text='너트 양옆 구멍에 핀(검정) 두 개를 꽂고, 너트 받침을 손목 구멍이 앞을 보게 끼워 붙여요.',
         add=[_pin('pin', a, b) for a, b in N.nut_pins(TH, RHO)] + [printed('slider')], view=dict(zoom=1.6, dx=-0.17, dy=0.06)),
    dict(text='9칸 축(연회색)을 왼쪽 귀 바깥에서 반 부시(노랑) → 왼쪽 귀 → 나사 막대 → 오른쪽 귀 차례로 꿰어요.',
         add=[L.span('axle9', tuple(N._on_rad(TH, N.AX9_R[0], N.Y_ROD)), tuple(N._on_rad(TH, N.AX9_R[1], N.Y_ROD))),
              _rad('half_bush', -N.EAR[1] - 4.2, -N.EAR[1] - 0.2)], view=dict(zoom=1.6, dx=-0.17, dy=0.06)),
    dict(text='오른쪽 귀 바깥으로 나온 9칸 축 끝에 별 바퀴를 끼워요.',
         add=[printed('star')], view=dict(zoom=1.6, dx=-0.17, dy=0.06)),
    dict(text='너트 받침 위 손목 구멍에 핀(검정)을 꽂아 반이 앞으로 나오게 해요.',
         add=[_pin('pin', *N.wrist_pin(TH, RHO))], view=dict(zoom=1.6, dx=-0.17, dy=0.06)),
    dict(text='5칸 축(연회색) 두 개를 틀 뒤에서 윗변 1번·3번(앞뒤로 뚫린 구멍)에 꽂고, 직각 이음 3칸(하양)의 양 끝 구멍을 두 축 앞쪽에 끼워요.',
         add=[L.span('axle5', W(x, N.AX5_D[0], z), W(x, N.AX5_D[1], z)) for x, z in N.TAP_AX]
             + [L.place('perp_white18', (N.TAP_X, -N.Y_PIN, 80.0), z_to='z', y_to='x')]),
    dict(text='직각 이음 가운데 구멍에 3칸 핀(파랑)을 위에서 꽂아 아래로 두 칸 나오게 해요. 이 핀이 태핏이에요 — 원판이 돌 때 별 바퀴 팔이 걸려 1/4 바퀴씩 돌아요.',
         add=[_pin('pin3', (N.TAP_X, -N.Y_PIN, N.TAP_Z[0]), (N.TAP_X, -N.Y_PIN, N.TAP_Z[1]))]),
    dict(text='8칸 축(검정) 두 개를 틀 뒤에서 윗변 5번·7번(앞뒤로 뚫린 구멍)에 꽂아 앞으로 나오게 해요.',
         add=[L.span('axle8', W(x, N.AX8_D[0], z), W(x, N.AX8_D[1], z)) for x, z in N.GUIDES]),
    dict(text='홈 막대의 가로 홈을 두 8칸 축에 끼우면서 세로 홈에 손목 핀을 넣고, 두 축 앞에 부시(연회색)를 끼워 막아요. '
              '손잡이를 돌리면 홈 막대가 왼쪽·오른쪽으로 오가고, 원판이 한 바퀴 돌 때마다 오가는 거리가 2 mm 씩 늘어요.',
         add=[printed('bar')] + [L.along('bush', W(x, N.Y_BAR + N.T + 0.1 + S / 2, z), '+y') for x, z in N.GUIDES]),
]

AFTER = [N.GUIDE['steps'][-1]]
