# -*- coding: utf-8 -*-
"""023 움직이는 풀리 전동 — 그림으로 보는 조립 단계. 치수·자리는 items/n023.py 를 그대로 읽는다.

좌표(n023 의 3D 자리와 같음): x 오른쪽, y 뒤(앞 틀 4~12, 뒤 틀 52~60, 벨트·도르래 가운데 면 32), z 위(아랫변 구멍 0).
받침: 세운 11×15 틀 두 개(홀수 번 구멍만 앞뒤로 뚫림). D = 왼변 7번, P = 오른변 5·7·9번 가운데 하나(그림은 7번).
그림은 P 가 7번일 때 A 가 멈추는 자리(n023.state(1))."""
import ldraw as L
from ldraw import printed, mesh_of

import n023 as N

NO = 23
VIEW = dict(az=32, el=22)

FR = N.FRAMES3
TOP, STUD = N.TOP, N.STUD
I_SHOW = 1                                   # P 가 가운데(7번)
PC = N.p_c(I_SHOW)
ST = N.state(I_SHOW)
XA, YA = ST['xa'], ST['ya']
DX, DZ = N.D_C


def _pul_edge(a, b):
    """도르래는 두 납작한 면(y 가 같은 모서리)과 홈 테두리 원만 선으로"""
    return abs(a[1] - b[1]) < 1e-3


PRINTS = {
    'pulB': dict(dat='mm507-023-901-pulley-big.dat', title='MM507 023 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                 label='901 큰 도르래', icon='lego/print-901-pulley-big.svg',
                 make=lambda: mesh_of(N.pulley3d('big', DX, DZ)), edge=_pul_edge),
    'pulS': dict(dat='mm507-023-901-pulley-small.dat', title='MM507 023 901 Small Pulley (printed)', stl='901-pulley-small.stl',
                 label='901 작은 도르래', icon='lego/print-901-pulley-small.svg',
                 make=lambda: mesh_of(N.pulley3d('small', PC[0], PC[1])), edge=_pul_edge),
}


def pul_s(x, z):
    return printed('pulS', shift=(x - PC[0], 0.0, z - PC[1]))


def y_axle(key, x, z, y0, y1):
    return L.span(key, (x, y0, z), (x, y1, z))


def on_y(key, x, z, y):
    return L.along(key, (x, y, z), '+y')


def top_axle(x):
    return [y_axle('axle8', x, TOP, 0.0, 64.0)] + [on_y('half_bush', x, TOP, y) for y in (2.0, 62.0)] + \
        [on_y('bush', x, TOP, y) for y in (16.0, 48.0)]


def rope3(pts, end_z=None, closed=False):
    pts = list(pts)
    if end_z is not None:
        pts[-1] = (pts[-1][0], end_z)
    keep = [pts[0]]
    for q in pts[1:]:                        # 겹친 점(접점과 호 끝)은 빼야 관이 꼬이지 않음
        if abs(q[0] - keep[-1][0]) + abs(q[1] - keep[-1][1]) > 0.05:
            keep.append(q)
    if closed and abs(keep[0][0] - keep[-1][0]) + abs(keep[0][1] - keep[-1][1]) <= 0.05:
        keep.pop()
    pts = keep
    return L.string([(x, N.Y_MID, z) for x, z in pts], color='갈색', thick=1.2, closed=closed)


ZOOM_TOP = dict(az=32, el=40, zoom=1.7, dy=0.3)

STEPS = [
    dict(text='11×15 틀(하늘색) 두 개를 긴 변이 위아래로 가게 세워 40 mm 떨어지게 마주 놓아요. 구멍 번호는 아랫변·윗변은 왼쪽부터 1~11번, '
              '왼변·오른변은 아래부터 1~15번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이라 축은 홀수 번에만 꽂아요.',
         add=[L.frame(FR['앞']), L.frame(FR['뒤'])]),
    dict(text='9칸 축(연회색)을 앞 틀 → 뒤 틀 아랫변 1번과 11번에 꿰어 두 틀을 잇고, 축 양 끝에 부시(연회색)를 끼워요. 두 틀이 앞뒤 56 mm 넓이로 서요.',
         add=[y_axle('axle9', x, 0.0, -4.0, 68.0) for x in (0.0, 80.0)] + [on_y('bush', x, 0.0, y) for x in (0.0, 80.0) for y in (0.0, 64.0)]),
    dict(text='D: 9칸 축(연회색)을 앞 틀 왼변 7번 → 부시 2개 → 901 큰 도르래 → 부시 2개 → 뒤 틀 왼변 7번 → 반 부시(노랑) 차례로 꿰어요. 축 앞 끝은 틀 앞으로 한 칸 나와요.',
         add=[y_axle('axle9', DX, DZ, *N.D_Y)] + [on_y('bush', DX, DZ, y) for y in (16.0, 24.0, 40.0, 48.0)] +
             [printed('pulB'), on_y('half_bush', DX, DZ, 62.0)]),
    dict(text='손잡이: 2칸 빔(하늘색)의 십자 구멍을 앞으로 나온 9칸 축 끝에 끼우고, 둥근 구멍에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 해요.',
         add=[L.beam('beam2', (DX, 0.0, DZ), (N.HANDLE[0], 0.0, N.HANDLE[1]), hole='y'), L.along('pin3', (N.HANDLE[0], -8.0, N.HANDLE[1]), '+y')],
         view=dict(zoom=1.3, dx=-0.12, dy=-0.02)),
    dict(text='P: 8칸 축(검정)을 반 부시 → 앞 틀 오른변 7번 → 부시 2개 → 901 작은 도르래 → 부시 2개 → 뒤 틀 오른변 7번 → 반 부시 차례로 꿰어요. '
              'P 는 나중에 오른변 5번·9번(앞뒤로 뚫린 홀수 번)으로 옮겨 꽂을 수 있어요.',
         add=[y_axle('axle8', PC[0], PC[1], 0.0, 64.0)] + [on_y('half_bush', PC[0], PC[1], y) for y in (2.0, 62.0)] +
             [on_y('bush', PC[0], PC[1], y) for y in (16.0, 24.0, 40.0, 48.0)] + [printed('pulS')]),
    dict(text='윗 들보: 15칸 빔(검정) 두 개를 두 틀 사이 윗변 높이에 넣어요(빔 3번 = 틀 윗변 1번). 빔 9번 사이에 901 작은 도르래(B1), 틀 밖 빔 15번 사이에 또 하나(B2)를 끼워 받쳐 둬요.',
         add=[L.beam('beam15', (N.BEAM_X0, y, TOP), (N.BEAM_X0 + 14 * STUD, y, TOP), hole='y') for y in N.BEAM_Y] +
             [pul_s(N.B1_X, TOP), pul_s(N.B2_X, TOP)],
         view=ZOOM_TOP),
    dict(text='8칸 축(검정)을 윗변 7번(B1)과 윗변 1번(붙잡는 축)에 꿰어요: 반 부시 → 앞 틀 → 부시 → 빔 → (도르래) → 빔 → 부시 → 뒤 틀 → 반 부시.',
         add=top_axle(N.B1_X) + top_axle(N.FIX_X),
         view=ZOOM_TOP),
    dict(text='틀 밖 빔 15번에는 3칸 축(노랑)을 두 빔과 B2 에만 꽂아요.',
         add=[y_axle('axle3', N.B2_X, TOP, 20.0, 44.0)],
         view=ZOOM_TOP),
    dict(text='A: 3칸 빔(노랑) 두 개 사이 3번 구멍에 3칸 축으로 홈 바퀴(Ø24)와 반 부시를, 1번 구멍에 3칸 축(윗 눈)을 끼워요. D 와 P 사이 위쪽에 둬요.',
         add=[L.beam('beam3_yellow', (XA, b, YA + N.EYE_A), (XA, b, YA), hole='y') for b in N.A_BEAM_Y] +
             [y_axle('axle3', XA, z, N.A_BEAM_Y[0] - 4, N.A_BEAM_Y[0] + 20) for z in (YA, YA + N.EYE_A)] +
             [on_y('disc6', XA, YA, N.Y_MID), on_y('half_bush', XA, YA, N.A_HB_Y)],
         view=dict(zoom=1.5, dy=0.12)),
    dict(text='끈을 매요. 벨트: 끈을 D·A·P 바깥으로 한 바퀴 둘러 묶어 고리를 만들어요. 추 줄(45 cm): A 윗 눈에 묶어 B1 을 왼쪽에서 넘기고 B2 를 넘겨 틀 밖으로 내려 50 g 추 C 를 달아요. '
              '손잡이로 D 를 돌리면 벨트가 P 를 돌리고, P 를 옮겨 꽂으면 A 가 오르내려 벨트가 늘 팽팽해요.',
         add=[rope3(ST['belt']['pts'], closed=True), rope3(ST['lift']['pts'], end_z=N.c_y(I_SHOW))]),
]

AFTER = [N.GUIDE['steps'][-1]]
