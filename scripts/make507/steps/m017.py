# -*- coding: utf-8 -*-
"""017 스페인 바턴 (2) — 그림으로 보는 조립 단계. 치수·자리는 items/n017.py 를 그대로 읽는다.

좌표(n017 의 3D 자리와 같음): x 오른쪽, y 뒤(앞 틀 4~12, 뒤 틀 52~60, 줄·도르래 가운데 면 32), z 위(아래 틀 아랫변 구멍 0).
받침은 022 와 같다(세운 11×15 틀 두 층 × 앞뒤 두 벌, 7칸 빔과 핀으로 층 잇기). 윗 들보: A = 들보 9번(위 틀 윗변 7번),
들보를 붙잡는 8칸 축 = 들보 3번(윗변 1번), 줄 P 걸이 = 들보 6번의 3칸 핀(두 들보에만, 틀 윗변 4번은 옆 구멍이라 안 씀).
그림은 추가 책상 바로 위인 처음 자세(n017.state(Y_M0))."""
import numpy as np

import ldraw as L
from ldraw import printed, mesh_of

import n017 as N

NO = 17
VIEW = dict(az=32, el=18)

FR = N.FRAMES3
TOP, Y0, Y1 = N.TOP, N.BEAM_Y[0], N.BEAM_Y[1]
YM = N.Y_M0
YB, RP, RQ, HY = N.state(YM)
SH, LO = N.l_holes(YM)


def _pul_edge(a, b):
    """도르래는 두 납작한 면(y 가 같은 모서리)과 홈 테두리 원만 선으로"""
    return abs(a[1] - b[1]) < 1e-3


PRINTS = {
    'pul': dict(dat='mm507-017-pulley.dat', title='MM507 017 Pulley 18.4 (printed)', stl='017-pulley.stl',
                label='도르래 Ø18.4(줄 지름 16, 십자 구멍)', icon='lego/print-017-pulley.svg',
                make=lambda: mesh_of(N.pulley3d(N.A_X, TOP)), edge=_pul_edge),
}


def pul(x, z):
    return printed('pul', shift=(x - N.A_X, 0.0, z - TOP))


def join_pins(side, out):
    """바깥 면 왼변·오른변: 아래 틀 13·15번, 위 틀 1·3번"""
    return [L.pin_at(FR[(side, lv)], e, n, out) for e in ('왼변', '오른변') for lv, ns in ((0, (13, 15)), (1, (1, 3))) for n in ns]


def join_beams(side):
    y = N.JOIN_Y[side]
    return [L.beam('beam7', (x, y, 96.0), (x, y, 144.0), hole='y') for x in N.JOIN_X]


def y_axle(key, x, z, y0, y1):
    return L.span(key, (x, y0, z), (x, y1, z))


def on_y(key, x, z, y):
    return L.along(key, (x, y, z), '+y')


def rope3(r, end_z=None):
    pts = list(r['pts'])
    if end_z is not None:
        pts[-1] = (pts[-1][0], end_z)
    out = []
    for x, z in pts:                       # 이어진 같은 점(접점 = 호 끝)은 하나만
        if not out or abs(x - out[-1][0]) + abs(z - out[-1][2]) > 1e-6:
            out.append((x, N.Y_MID, z))
    return L.string(out, color='갈색', thick=1.2)


def lbeam(y):
    """L 빔 3×5: 원점 = 긴 팔 끝 구멍, 제 Z = 모서리 쪽, 제 X = 짧은 팔 쪽, 구멍 축 y"""
    end = LO[4]
    up = np.array([SH[0][0] - end[0], 0.0, SH[0][1] - end[1]]) / (4 * N.STUD)
    right = np.array([SH[1][0] - SH[0][0], 0.0, SH[1][1] - SH[0][1]]) / N.STUD
    return L.place('lbeam_white', (end[0], y, end[1]), z_to=up, y_to='+y', x_to=right)


STEPS = [
    dict(text='11×15 틀(하늘색) 두 개를 긴 변이 위아래로 가게 세워 포개요(아래 틀 윗변 위에 위 틀 아랫변). '
              '구멍 번호는 아랫변·윗변은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요.',
         add=[L.frame(FR[('앞', 0)]), L.frame(FR[('앞', 1)])]),
    dict(text='두 틀 앞면의 왼변·오른변에 핀(검정)을 꽂아 반이 앞으로 나오게 해요: 아래 틀 13번·15번, 위 틀 1번·3번(모두 앞뒤로 뚫린 홀수 번 구멍). 한쪽에 4개씩 8개예요.',
         add=join_pins('앞', '-y')),
    dict(text='7칸 빔(하늘색)을 왼변·오른변 핀 네 개에 세로로 끼워 아래 틀과 위 틀을 이어요(빔 1·3·4·6번 구멍에 핀이 들어가요).',
         add=join_beams('앞')),
    dict(text='같은 것을 한 벌 더 만들어 40 mm 뒤에 마주 세워요. 이번에는 핀과 7칸 빔이 바깥(뒤)으로 가게 해요. (그림은 뒤에서 본 모습)',
         add=[L.frame(FR[('뒤', 0)]), L.frame(FR[('뒤', 1)])] + join_pins('뒤', '+y') + join_beams('뒤'),
         view=dict(az=212, el=18)),
    dict(text='9칸 축(연회색)을 앞 틀 → 뒤 틀 아랫변 1번과 11번에 꿰어 두 벌을 잇고, 축 양 끝에 부시(연회색)를 끼워요.',
         add=[y_axle('axle9', x, 0.0, -4.0, 68.0) for x in N.JOIN_X] + [on_y('bush', x, 0.0, y) for x in N.JOIN_X for y in (0.0, 64.0)]),
    dict(text='15칸 빔(검정) 두 개를 두 위 틀 사이 윗변 높이에 넣어요(빔 3번 = 틀 윗변 1번). 빔 9번 구멍 사이에 새로 뽑은 도르래(A)를 끼워 받쳐 둬요.',
         add=[L.beam('beam15', (N.BEAM_X0, y, TOP), (N.BEAM_X0 + 14 * N.STUD, y, TOP), hole='y') for y in (Y0, Y1)] + [pul(N.A_X, TOP)],
         view=dict(az=32, el=42, zoom=1.8, dy=0.36)),
    dict(text='8칸 축(검정)을 위 틀 윗변 7번(A, 빔 9번)과 1번(빔 3번, 들보를 붙잡는 축)에 꿰어요: 반 부시(노랑) → 앞 틀 → 부시 → 빔 → (도르래) → 빔 → 부시 → 뒤 틀 → 반 부시.',
         add=[y_axle('axle8', x, TOP, 0.0, 64.0) for x, _ in N.TOP_AXLES] +
             [on_y('half_bush', x, TOP, y) for x, _ in N.TOP_AXLES for y in (2.0, 62.0)] +
             [on_y('bush', x, TOP, y) for x, _ in N.TOP_AXLES for y in (16.0, 48.0)],
         view=dict(az=32, el=42, zoom=1.8, dy=0.36)),
    dict(text='빔 6번에 3칸 핀(파랑)을 두 빔에만 꽂아요. 줄 P 를 묶는 걸이예요(틀 윗변 4번은 옆으로 뚫린 구멍이라 쓰지 않아요).',
         add=[y_axle('pin3', N.HOOK_X, TOP, 20.0, 44.0)],
         view=dict(az=32, el=42, zoom=1.8, dy=0.36)),
    dict(text='M: L 빔 3×5(하양) 두 개를 짧은 팔이 오른쪽, 긴 팔이 아래로 가게 마주 대요. 모서리 구멍에 3칸 축(노랑)으로 새 도르래, '
              '짧은 팔 3번 구멍(오른쪽 끝)에 줄 Q 눈 축, 긴 팔 5번 구멍(아래 끝)에 추 거는 축을 끼워요. 짧은 팔 2번 구멍은 비워 둬요.',
         add=[lbeam(y) for y in (Y0, Y1)] + [y_axle('axle3', x, z, 20.0, 44.0) for x, z in ((N.M_X, YM), SH[2], LO[4])] + [pul(N.M_X, YM)],
         view=dict(zoom=1.6, dy=-0.2)),
    dict(text='B: 3칸 빔(노랑) 두 개 사이 3번 구멍에 3칸 축으로 새 도르래, 1번 구멍(윗 눈)에 3칸 축을 끼워요. B 는 A 오른쪽 아래에 매달려요.',
         add=[L.beam('beam3_yellow', (N.B_X, y, YB + N.EYE_B), (N.B_X, y, YB), hole='y') for y in (Y0, Y1)] +
             [y_axle('axle3', N.B_X, z, 20.0, 44.0) for z in (YB, YB + N.EYE_B)] + [pul(N.B_X, YB)],
         view=dict(az=32, el=30, zoom=1.8, dy=0.3)),
    dict(text='줄 P(50 cm): 걸이 핀에 묶고 M 왼쪽으로 내려 밑을 돌아 오른쪽으로 올라가 A 를 왼쪽에서 넘겨 B 윗 눈에 묶어요. '
              '줄 Q(40 cm): M 오른쪽 눈 축에 묶고 곧게 올려 B 를 왼쪽에서 넘겨 오른쪽으로 내려요. 늘어진 끝을 당기면 M 이 5분의 1 빠르기로 올라와요.',
         add=[rope3(RP), rope3(RQ, end_z=HY)],
         view=dict(zoom=1.15, dy=0.04)),
]

AFTER = [N.GUIDE['steps'][-1]]
