# -*- coding: utf-8 -*-
"""129 중국식 윈들러스 — 그림으로 보는 조립 단계. 치수·자리는 items/n129.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위)는 N.WP 로 바꾼다(돌림, 거울 아님).
세운 11×15 틀 둘(앞 틀 y −8~0, 뒤 틀 y 40~48). 앞뒤로 뚫린 홀수 번 구멍만 쓴다: 통 축 = 윗변 7번, 아래 9칸 축 = 아랫변 1번·11번.
그림 자세: 손잡이를 돌리기 전(도르래가 맨 아래)."""
import math

import numpy as np

import ldraw as L
from ldraw import printed, mesh_of

import n129 as N

NO = 129
VIEW = dict(az=30, el=20)

WP = N.WP
F, FB = N.FRAME, N.FRAME_B
TH, STUD, GAP = N.TH, N.STUD, N.GAP
AXX, AXY = N.AX
C, D, NN = N.block_frame(0.0)
UP = np.array([0, 0, 1.0])
OFF = N.T / 2 + TH / 2 + 0.05             # 도르래 가운데 ~ 걸이 빔 가운데(축 방향)
HOOK_C = C - UP * N.HOOK


def _rope():
    """끈: 굵은 통 한 바퀴 → 왼쪽 가닥 → 도르래 밑 반 바퀴 → 오른쪽 가닥 → 가는 통 세 바퀴(뒤로 갈수록)"""
    zb, zs = N.strand_z(0.0)
    pts = []
    n1 = 48
    for i in range(n1 + 1):                                   # 굵은 통: 앞 테 쪽 매듭(−180°) → 한 바퀴 → 왼쪽(180°)
        t = math.radians(-180 + 360 * i / n1)
        pts.append(WP(AXX + N.R_BIG * math.cos(t), AXY + N.R_BIG * math.sin(t), zb - N.PITCH * (1 - i / n1)))
    for i in range(25):                                       # 도르래: 왼쪽 접점 → 밑 → 오른쪽 접점
        t = math.radians(180 * i / 24)
        pts.append(tuple(C + N.RM * (-math.cos(t) * D - math.sin(t) * UP)))
    n2 = 3 * 48
    for i in range(n2 + 1):                                   # 가는 통: 오른쪽(0°) → 세 바퀴 → 뒤 테 쪽 매듭
        t = math.radians(360 * 3 * i / n2)
        pts.append(WP(AXX + N.R_SMALL * math.cos(t), AXY + N.R_SMALL * math.sin(t), zs + N.PITCH * 3 * i / n2))
    return L.string(pts, thick=1.6, color='갈색')


PRINTS = {
    'drum': dict(dat='mm507-129-drum.dat', title='MM507 129 Drum Big + Small (printed)', stl='129-drum.stl',
                 label='굵은 통·가는 통(한 몸, 십자 구멍)', icon='lego/print-129-drum.svg', make=lambda: mesh_of(N.drum_at())),
    'pulley': dict(dat='mm507-129-901-pulley-big.dat', title='MM507 129 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at(0.0))),
}


def _on(key, x, y, z):
    return L.along(key, WP(x, y, z), '+y')


STEPS = [
    dict(text='11×15 틀(하늘색) 하나를 짧은 변이 아래로 가게 세워요(앞 틀). 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번이 앞뒤로 뚫린 구멍이에요. '
              '9칸 축(연회색) 두 개에 부시(연회색)를 끼우고 앞에서 아랫변 1번·11번에 꽂아요.',
         add=[L.frame(F)] + [_on('bush', x, 0, -1.5 * TH) for x in N.FOOT_X]
             + [L.span('axle9', WP(x, 0, N.AX9_Z[0]), WP(x, 0, N.AX9_Z[1])) for x in N.FOOT_X]),
    dict(text='다른 9칸 축에 반 부시(노랑) → 2칸 빔(하늘색, 십자 구멍)을 끼우고 앞에서 앞 틀 윗변 7번(앞뒤로 뚫린 구멍)에 꽂아요. 2칸 빔이 손잡이 팔이에요.',
         add=[_on('half_bush', AXX, AXY, N.DRUM_AX_Z[0] + 2), L.beam('beam2', WP(AXX, AXY, -1.5 * TH), WP(*N.HAND, -1.5 * TH), hole='y'),
              L.span('axle9', WP(AXX, AXY, N.DRUM_AX_Z[0]), WP(AXX, AXY, N.DRUM_AX_Z[1]))]),
    dict(text='틀 뒤로 나온 축에 부시(연회색) → 출력한 통(굵은 쪽이 앞) → 부시 차례로 꿰어요.',
         add=[_on('bush', AXX, AXY, STUD / 2), printed('drum'), _on('bush', AXX, AXY, N.Z_DRUM + N.H_DRUM + STUD / 2)],
         view=dict(zoom=1.5, dy=0.2)),
    dict(text='다른 11×15 틀(뒤 틀)을 세 축 끝에 끼워 앞 틀과 40 mm 떨어지게 해요(윗변 7번·아랫변 1번·11번). '
              '뒤로 나온 아래 두 축에 부시를, 통 축에 반 부시(노랑)를 끼워요. 두 틀이 아래 축으로 이어져 앞뒤로 넓게 서요.',
         add=[L.frame(FB)] + [_on('bush', x, 0, GAP + 1.5 * TH) for x in N.FOOT_X] + [_on('half_bush', AXX, AXY, N.DRUM_AX_Z[1] - 2)]),
    dict(text='2칸 빔의 둥근 구멍에 3칸 핀(파랑)을 앞에서 꽂아 두 칸이 앞으로 나오게 해요. 이것이 손잡이예요.',
         add=[L.span('pin3', WP(*N.HAND, N.HAND_Z[0]), WP(*N.HAND, N.HAND_Z[1]))], view=dict(zoom=1.5, dy=0.2)),
    dict(text='도르래 걸이: 5칸 빔(자홍)의 2번 구멍과 5번 구멍에 3칸 축(노랑)을 하나씩 꽂고, 2번 축에 901 큰 도르래를 끼워요. '
              '(3번 구멍은 도르래 테에 걸려서 못 써요.)',
         add=[L.beam('beam5', tuple(C - NN * OFF + UP * N.HOOK_TOP), tuple(C - NN * OFF + UP * (N.HOOK_TOP - 4 * STUD)), hole=tuple(NN)),
              L.span('axle3', tuple(C - NN * 12), tuple(C + NN * 12)), L.span('axle3', tuple(HOOK_C - NN * 12), tuple(HOOK_C + NN * 12)),
              printed('pulley')],
         view=dict(zoom=1.5, dy=0.1)),
    dict(text='다른 5칸 빔을 두 축의 다른 끝에 끼워 도르래를 두 빔 사이에 가둬요.',
         add=[L.beam('beam5', tuple(C + NN * OFF + UP * N.HOOK_TOP), tuple(C + NN * OFF + UP * (N.HOOK_TOP - 4 * STUD)), hole=tuple(NN))],
         view=dict(zoom=1.5, dy=0.1)),
    dict(text='끈(갈색) 한 끝을 굵은 통 앞 테 홈에 걸고 앞에서 볼 때 통 왼쪽으로 내려오게 한 바퀴 감아요. 다른 끝은 가는 통 뒤 테 홈에 걸고 '
              '오른쪽으로 내려오게 세 바퀴 나란히 감아요. 늘어진 끈 고리에 도르래를 걸고 아래 축(5번 구멍)에 50 g 추를 달아요. '
              '손잡이를 시계 방향으로 돌리면 굵은 통은 감고 가는 통은 풀어 도르래가 천천히 올라가요. (그림은 왼쪽 앞에서 본 모습)',
         add=[_rope()], view=dict(az=-28, el=16, zoom=1.4, dy=0.15)),
]

AFTER = [N.GUIDE['steps'][-1]]
