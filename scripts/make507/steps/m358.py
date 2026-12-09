# -*- coding: utf-8 -*-
"""358 원뿔 풀리로 이송 속도 바꾸기 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n358.py 를 그대로 읽어 쓴다(틀 좌표 mm: x 오른쪽, y 뒤, z 위, 받침 틀 윗면 z 0, 책상 z −8).

설계(n358): 눕힌 7×11 받침 틀의 짧은 변(아랫변) 3번(위아래 구멍)에 5칸 축을 세우고 반 부시 → 나선 홈 원뿔 → 2칸 빔(손잡이 팔)을 꿴다.
수레는 눕힌 5×7 틀, 원뿔 쪽 짧은 변(윗변) 1번 모서리 구멍(위아래 구멍)에 핀을 세워 끈을 묶는다.
그림 자세: 끈이 1.5 바퀴 감겨 원뿔 왼쪽에서 앞으로 곧게 수레 핀까지(수레는 실제보다 가깝게 그림)."""
import math

from shapely.geometry import Point

import ldraw as L
from ldraw import printed, mesh_of

import common as CM
import parts as P
import n358 as N

NO = 358
VIEW = dict(az=40, el=32)

F = N.FRAME
CF = N.cart_frame()
AX, AY = N.AXIS
FT = N.FT


def _cone_view():
    """보기용 원뿔: n358.fusee() 와 같은 겉면 식을 성기게(면 수 줄임), 같은 자리(N.cone_at)"""
    body = N.radial_solid(N.surface_r, 0.0, N.H, nphi=144, nz=92)
    hole = CM.prism(P.cross_hole(), -1, N.H + 1)
    tie = CM.prism(Point(N.R0 - N.ROPE_R + 0.3, 0).buffer(N.TIE_D / 2, 24), -1, N.Z_START)
    return (body - hole - tie).translate((AX, AY, N.CONE_Z0))


def _cone_edge(a, b):
    """원뿔은 아랫면·윗면 테두리만 선으로(나선 홈의 잔 꺾임마다 선이 생기지 않게)"""
    z0, z1 = N.CONE_Z0, N.CONE_Z0 + N.H
    return all(abs(p[2] - z0) < 1e-3 for p in (a, b)) or all(abs(p[2] - z1) < 1e-3 for p in (a, b))


PRINTS = {
    'cone': dict(dat='mm507-358-fusee-cone.dat', title='MM507 358 Spiral Groove Cone (printed)', stl='358-fusee-cone.stl',
                 label='나선 홈 원뿔(퓨지)', icon='lego/print-358-fusee-cone.svg', make=lambda: mesh_of(_cone_view()), edge=_cone_edge),
}


def _string():
    """끈: 원뿔 첫 홈(묶는 곳 φ 0)에서 홈 가운데 선을 따라 1.5 바퀴 → 원뿔 왼쪽에서 앞으로 곧게 → 수레 핀"""
    th_end, p_end = N.show_wrap()
    pts = []
    n = 60
    for i in range(n + 1):
        th = th_end * i / n
        r = N.r_line(th)
        pts.append((AX + r * math.cos(th), AY + r * math.sin(th), N.CONE_Z0 + N.Z_START + N.PITCH * th / (2 * math.pi)))
    pin = CF.hole('윗변', 1)
    pts.append((float(pin[0]), float(pin[1]) + 2.4, 5.0))
    pts.append((float(pin[0]), float(pin[1]), 5.0))
    return L.string(pts, thick=1.0, color='갈색')


STEPS = [
    dict(text='7×11 틀(자홍)을 책상에 눕혀 받침으로 써요. 앞쪽 짧은 변의 구멍은 왼쪽부터 1~7번이고, 홀수 번만 위아래로 뚫려 있어요(짝수 번은 옆으로 뚫린 구멍).',
         add=[L.frame(F)]),
    dict(text='5칸 축(연회색)을 짧은 변 3번 구멍(위아래로 뚫린 구멍)에 위에서 꽂아 아래 끝이 책상에 닿을락 말락 하게 하고, 반 부시(노랑)를 끼워 틀 위까지 내려요.',
         add=[L.span('axle5', (AX, AY, N.AX5_Z[0]), (AX, AY, N.AX5_Z[1])), L.along('half_bush', (AX, AY, sum(N.HB_Z) / 2), '+z')],
         view=dict(zoom=1.6, dy=0.15)),
    dict(text='나선 홈 원뿔을 넓은 끝(테)이 아래로 가게 축에 끼워 반 부시 위에 얹어요.',
         add=[printed('cone')], view=dict(zoom=1.6, dy=0.15)),
    dict(text='축 위 끝에 2칸 빔(하늘색)의 십자 구멍을 끼우고, 둥근 구멍에 3칸 핀(파랑)을 세워 손잡이로 써요.',
         add=[L.beam('beam2', (AX, AY, sum(N.B2_Z) / 2), (N.KNOB[0], N.KNOB[1], sum(N.B2_Z) / 2), hole='z'),
              L.span('pin3', (N.KNOB[0], N.KNOB[1], N.PIN3_Z[0]), (N.KNOB[0], N.KNOB[1], N.PIN3_Z[1]))],
         view=dict(zoom=1.6, dy=0.15)),
    dict(text='5×7 틀(검정)을 눕혀 수레로 쓰고, 원뿔 쪽 짧은 변 1번 구멍(모서리, 위아래로 뚫린 구멍)에 핀(검정)을 세워요. '
              '끈 한 끝을 원뿔 아래 테의 작은 구멍에 묶어 첫 홈에 걸고, 다른 끝을 수레 핀에 묶어요(실제로는 수레를 15 cm 쯤 떨어뜨려 시작해요). '
              '받침을 눌러 잡고 손잡이를 돌리면 끈이 홈을 따라 감겨 올라가며 수레를 끌어와요.',
         add=[L.frame(CF), L.pin_at(CF, '윗변', 1, '+z'), _string()]),
]

AFTER = [N.GUIDE['steps'][-1]]
