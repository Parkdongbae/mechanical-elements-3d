# -*- coding: utf-8 -*-
"""016 스페인 바턴 (1) — 그림으로 보는 조립 단계. 치수·자리는 items/n016.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위)는 N.W 로 바꾼다(돌림, 거울 아님).
세운 11×15 틀 둘(앞 틀 y −8~0, 뒤 틀 y 40~48)을 아랫변 1번·11번의 9칸 축과 윗변 5번(걸이)·7번(A)의 8칸 축으로 잇는다(모두 앞뒤로 뚫린 홀수 번).
줄과 도르래 셋은 두 틀 가운데 면(y 20)에 있다. 그림 자세: 처음(추가 책상 바로 위, N.Y_M0)."""
import ldraw as L
from ldraw import printed, mesh_of

import n016 as N

NO = 16
VIEW = dict(az=28, el=20)
BACK = dict(az=208, el=22)

W = N.W
F, FB = N.FRAME, N.FRAME_B
TH, STUD, GAP, TOP = N.TH, N.STUD, N.GAP, N.TOP
YM = N.Y_M0
YB, RY, RX, HY = N.state(YM)
TX = [x for x, _ in N.TOP_AXLES]
P0 = (N.A_X, TOP)


def _on(key, x, y, z0, z1):
    return L.along(key, W(x, y, (z0 + z1) / 2), '+y')


def _axle(key, x, y, z0, z1):
    return L.span(key, W(x, y, z0), W(x, y, z1))


def _beam_h(x0, y, z0):
    zc = z0 + TH / 2
    return L.beam('beam15', W(x0, y, zc), W(x0 + 14 * STUD, y, zc), hole='y')


def _beam_v(key, x, y_top, n, z0):
    zc = z0 + TH / 2
    return L.beam(key, W(x, y_top, zc), W(x, y_top - (n - 1) * STUD, zc), hole='y')


def _pul(x, y):
    """901 작은 도르래(첫 자리 A 에서 옮김)"""
    return printed('pul', shift=(x - P0[0], 0.0, y - P0[1]))


def _rope(r, end_y=None):
    pts = list(r['pts'])
    if end_y is not None:
        pts[-1] = (pts[-1][0], end_y)
    out = []
    for x, y in pts:                        # 이어진 같은 점(접점 = 호 끝)은 하나만
        p = W(x, y, N.ZR)
        if not out or abs(p[0] - out[-1][0]) + abs(p[2] - out[-1][2]) > 1e-6:
            out.append(p)
    return L.string(out, thick=1.2, color='갈색')


PRINTS = {
    'pul': dict(dat='mm507-016-901-pulley-small.dat', title='MM507 016 901 Small Pulley (printed)', stl='901-pulley-small.stl',
                label='901 작은 도르래', icon='lego/print-901-pulley-small.svg', make=lambda: mesh_of(N.pulley_at(*P0))),
}

M_AX = [YM + N.EYE, YM, YM - N.HOOK]          # M: 윗 눈·도르래·추 거는 축
B_AX = [YB + N.EYE, YB]                       # B: 윗 눈·도르래

STEPS = [
    dict(text='11×15 틀(하늘색) 하나를 짧은 변이 아래로 가게 세워요(앞 틀). 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번이 앞뒤로 뚫린 구멍이에요. '
              '9칸 축(연회색) 두 개에 부시(연회색)를 하나씩 끼우고 앞에서 아랫변 1번·11번에 꽂아요.',
         add=[L.frame(F)] + [_on('bush', x, 0, -2 * TH, -TH) for x in N.FOOT_X] + [_axle('axle9', x, 0, *N.AX9_Z) for x in N.FOOT_X]),
    dict(text='8칸 축(검정) 두 개에 반 부시(노랑)를 끼우고 앞 틀 윗변 5번·7번(앞뒤로 뚫린 구멍)에 앞에서 꽂아요. 틀 뒤로 나온 축에 부시(연회색)를 하나씩 끼워요.',
         add=[_on('half_bush', x, TOP, -TH - 4, -TH) for x in TX] + [_axle('axle8', x, TOP, *N.AX8_Z) for x in TX]
             + [_on('bush', x, TOP, 0, TH) for x in TX]),
    dict(text='15칸 빔(검정, 앞 들보)의 7번·9번 구멍을 두 8칸 축에 끼워요. 빔 구멍은 왼쪽부터 1~15번이라 빔 3번이 틀 윗변 1번 자리예요.',
         add=[_beam_h(N.BEAM_X0, TOP, N.GIRDER_Z[0][0])]),
    dict(text='앞에서 볼 때 오른쪽 8칸 축(빔 9번, 틀 윗변 7번)에 901 작은 도르래(A)를 끼워 들보에 붙여요. 왼쪽 축(빔 7번)은 도르래 없이 줄을 묶는 걸이 축이에요. (그림은 뒤에서 본 모습)',
         add=[_pul(*P0)], view=BACK),
    dict(text='다른 15칸 빔(뒤 들보)을 두 축에 끼우고, 두 8칸 축에 부시(연회색)를 하나씩 끼워요. (그림은 뒤에서 본 모습)',
         add=[_beam_h(N.BEAM_X0, TOP, N.GIRDER_Z[1][0])] + [_on('bush', x, TOP, GAP - TH, GAP) for x in TX], view=BACK),
    dict(text='다른 11×15 틀(뒤 틀)의 윗변 5번·7번을 두 8칸 축에, 아랫변 1번·11번을 두 9칸 축에 끼워요. 8칸 축 끝에는 반 부시(노랑), 9칸 축 끝에는 부시(연회색). '
              '(그림은 뒤에서 본 모습)',
         add=[L.frame(FB)] + [_on('half_bush', x, TOP, GAP + TH, GAP + TH + 4) for x in TX]
             + [_on('bush', x, 0, GAP + TH, GAP + 2 * TH) for x in N.FOOT_X], view=BACK),
    dict(text='M: 5칸 빔(자홍)의 1번·3번·5번 구멍에 3칸 축(노랑)을 앞에서 꽂고, 3번 축에 901 작은 도르래를 끼워요. 1번은 윗 눈, 5번은 추를 거는 곳이에요. '
              '(그림은 줄에 매달렸을 때의 자리)',
         add=[_beam_v('beam5', N.M_X, YM + N.EYE, 5, N.BLK_Z[1][0])] + [_axle('axle3', N.M_X, y, *N.AX3_Z) for y in M_AX] + [_pul(N.M_X, YM)],
         view=dict(zoom=1.5, dy=-0.1)),
    dict(text='다른 5칸 빔(자홍)을 앞에서 세 축 끝에 끼워 도르래를 두 빔 사이에 가둬요.',
         add=[_beam_v('beam5', N.M_X, YM + N.EYE, 5, N.BLK_Z[0][0])], view=dict(zoom=1.5, dy=-0.1)),
    dict(text='B: 3칸 빔(노랑)의 1번·3번 구멍에 3칸 축(노랑)을 꽂고 3번 축에 901 작은 도르래를 끼운 뒤, 다른 3칸 빔을 앞에서 끼워요. 1번은 윗 눈이에요.',
         add=[_beam_v('beam3_yellow', N.B_X, YB + N.EYE, 3, z0) for z0, _ in N.BLK_Z] + [_axle('axle3', N.B_X, y, *N.AX3_Z) for y in B_AX]
             + [_pul(N.B_X, YB)], view=dict(zoom=1.5, dy=0.15)),
    dict(text='줄 Y(20 cm): M 윗 눈 축 가운데에 묶고 A 를 왼쪽에서 넘겨 B 윗 눈 축에 묶어요. B 가 A 바로 아래, M 이 그보다 '
              f'{N.Y_B0 - N.Y_M0:.1f} mm 아래가 되게 길이를 맞춰요.',
         add=[_rope(RY)], view=dict(az=20, el=32, zoom=1.4, dy=0.12)),
    dict(text='줄 X(40 cm): 걸이 축 가운데에 묶고 M 왼쪽으로 내려 밑을 돌아 오른쪽으로 올라가, B 를 왼쪽에서 넘겨 오른쪽으로 늘어뜨려요. '
              '끝을 당기면 M 이 올라가고 B 는 내려와요. 손 힘은 추의 4분의 1이에요.',
         add=[_rope(RX, end_y=max(HY, 12.0))], view=dict(zoom=1.3)),
]

AFTER = ['M 5번 구멍 축에 50 g 고리 추를 걸고 늘어진 끝을 천천히 당겨 봐요. 추가 1 cm 오를 때 끝은 얼마나 내려오나요?']
