# -*- coding: utf-8 -*-
"""380 휴대용 클램프 드릴 — 그림으로 보는 조립 단계. 치수·자리는 items/n380.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 높이, z = 축 방향, 앞 틀 안쪽 면 z 0) → 단계 좌표(x, y 안쪽, z 위)는 돌림 하나로 바꾼다:
  (x, y, z) → (x, −z, y)   (거울이 아니라 돌림이라 나사가 오른나사 그대로)
그래서 그림 앞쪽(−y)이 n380 의 뒤 틀(공작물 쪽), 그림 뒤쪽이 앞 틀(너트·날개 쪽)이다.
두 틀은 같은 쪽(그림 앞)에서 보고 구멍 번호를 센다: 왼쪽 아래가 1번, 왼변·오른변은 아래에서부터."""
import numpy as np

import common as CM
import holes as H
import ldraw as L
from ldraw import printed, mesh_of

import n380 as N

NO = 380
VIEW = dict(az=-58, el=30)       # 그림 앞(공작물 쪽) 왼쪽 위에서

T = N.T
SX, SY = N.SHAFT                 # 축선 (16, 16)
GAP = N.GAP
MAT = [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]     # n380 좌표 → 단계 좌표


def W(x, y, z):
    """n380 좌표 (x, 높이 y, 축 방향 z) → 단계 좌표"""
    return (x, -z, y)


def _frame(zc):
    """세운 5×7 틀: 두께 가운데가 n380 의 z = zc(레고 틀 두께 8), 앞(그림 앞)에서 볼 때 왼쪽 아래 구멍 (0,0)"""
    return H.Frame('frame5x7', at=W(0, 0, zc), i='+x', j='+z')


FN = _frame(-H.THICK / 2)           # 앞 틀(너트) — 안쪽 면이 z 0, 그림 뒤쪽
FW = _frame(GAP + H.THICK / 2)      # 뒤 틀(공작물) — 안쪽 면이 z GAP, 그림 앞쪽
Z0, Z1, TIP = N.screw_pose(0)
AX0 = Z0 - N.GAP_CHUCK - 8 - 0.3 - T          # 드릴 축 앞 끝(20이 기어 앞면)


def _on_shaft(key, z0, z1):
    """드릴 축선 위 부시·기어: n380 의 z 구간 z0~z1"""
    return L.along(key, W(SX, SY, (z0 + z1) / 2), '-y')


def _nut():
    """904 너트 — 보기용으로 나사산 면 수만 줄임(모양·자리는 n380 과 같음)"""
    v = CM.thread_solid(CM.nut_void_prof, N.PITCH, T + 2 * N.PITCH, n_sec=48, per_turn=12).translate((0, 0, -N.PITCH))
    m = CM.prism(CM.nut_plan_outer(), 0, T) - v
    return m.translate((SX, SY, N.NUT_Z[0])).transform(MAT)


def _screw():
    """속 빈 이송 나사 — n380.feed_screw 와 같은 방법, 보기용으로 면 수만 줄임"""
    th = CM.thread_solid(CM.screw_prof, N.PITCH, N.SL - N.WING_H + 0.01, n_sec=48, per_turn=12).translate((0, 0, N.WING_H - 0.01))
    m = CM.prism(N.wing_plan(), 0, N.WING_H) + th - CM.prism(N.P.round_hole(), -1, N.SL + 1)
    return m.translate((SX, SY, Z0)).transform(MAT)


def _flat(ys):
    """나사처럼 비튼 면은 선을 빼고, 평평한 끝면(단계 좌표 y = ys)의 테두리만 선으로"""
    return lambda a, b: any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in ys)


PRINTS = {
    'nut': dict(dat='mm507-380-904-nut.dat', title='MM507 904 Nut (printed, for 380)', stl='904-nut.stl',
                label='904 너트', icon='lego/print-904-nut.svg', make=lambda: mesh_of(_nut()),
                edge=_flat((-N.NUT_Z[0], -N.NUT_Z[1]))),
    'screw': dict(dat='mm507-380-feed-screw.dat', title='MM507 380 Hollow Feed Screw (printed)', stl='380-hollow-feed-screw.stl',
                  label='속 빈 이송 나사(날개 달림)', icon='lego/print-380-hollow-feed-screw.svg', make=lambda: mesh_of(_screw()),
                  edge=_flat((-Z0, -(Z0 + N.WING_H), -(Z0 + N.SL)))),
}

STEPS = [
    dict(text='5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 마주 놓아요(안쪽 면 사이 '
              f'{GAP} mm). 그림 앞쪽이 공작물 틀, 뒤쪽이 너트 틀이에요. 구멍은 그림 앞에서 볼 때 왼쪽 아래가 1번이고, '
              '왼변·오른변은 아래에서부터 1~7번이에요. 앞뒤로 뚫린 구멍은 왼변·오른변 1·3·5·7번뿐이에요.',
         add=[L.frame(FN), L.frame(FW)]),
    dict(text='뒤쪽 너트 틀의 왼변 3번·오른변 3번(앞뒤로 뚫린 구멍)에 핀(검정)을 안쪽(그림 앞쪽)으로 반쯤 나오게 꽂아요.',
         add=[L.pin_at(FN, '왼변', 3, '-y'), L.pin_at(FN, '오른변', 3, '-y')]),
    dict(text='두 핀에 공용 904 너트의 양 귀 구멍을 끼워 너트 틀 안쪽 면에 붙여요. 너트 가운데 구멍이 틀 창의 가운데 아래쪽에 와요.',
         add=[printed('nut')]),
    dict(text='앞쪽 공작물 틀의 왼변 3번·오른변 3번에도 핀을 안쪽으로 꽂고, 5칸 빔(자홍)의 양끝 구멍을 끼워요. '
              '5칸 빔이 공작물이고, 가운데 3번 구멍이 드릴 끝이 들어갈 자리예요.',
         add=[L.pin_at(FW, '왼변', 3, '+y'), L.pin_at(FW, '오른변', 3, '+y'),
              L.beam('beam5', W(0, SY, N.WORK_Z[0] + T / 2), W(32, SY, N.WORK_Z[0] + T / 2), hole='y')]),
    dict(text='9칸 축(연회색) 두 개를 두 틀의 윗변 1번·5번(모서리 구멍)에 꿰어 두 틀을 묶어요. '
              '두 틀 안쪽 면마다 반 부시(노랑)를 끼워 틀 사이를 맞춰요. 윗변 가운데 2·3·4번은 옆으로 뚫린 구멍이라 쓰지 않아요.',
         add=[L.span('axle9', W(x, y, GAP / 2 - 36), W(x, y, GAP / 2 + 36)) for x, y in N.TIES] +
             [L.along('half_bush', W(x, y, z), '-y') for x, y in N.TIES for z in (N.HB / 2, GAP - N.HB / 2)]),
    dict(text='속 빈 이송 나사를 날개가 바깥(그림 뒤쪽)으로 가게 너트 틀의 창으로 넣고, 너트에 돌려 넣어요. '
              f'날개가 틀에서 {N.PITCH * N.TURNS + N.CLR:.1f} mm 떨어진 자리에서 멈춰요.',
         add=[printed('screw')]),
    dict(text='11칸 축(노랑, 드릴 축)에 20이 기어(검정, 드릴 손잡이) → 부시(연회색, 칼라)를 끼우고, '
              '날개 쪽에서 이송 나사 속 둥근 구멍으로 밀어 넣어요.',
         add=[L.span('axle11', W(SX, SY, AX0), W(SX, SY, AX0 + 88)),
              _on_shaft('gear20', AX0, AX0 + T), _on_shaft('bush', Z0 - N.GAP_CHUCK - 8, Z0 - N.GAP_CHUCK)]),
    dict(text='나사 뒤 끝으로 나온 드릴 축에 12이 기어(검정, 물림쇠)를 끼워 나사에 거의 닿게 해요. '
              '손잡이(20이 기어)로 드릴을 돌리면서 날개를 한 바퀴 돌릴 때마다 드릴 끝이 4 mm 씩 공작물 쪽으로 나아가요.',
         add=[_on_shaft('gear12', Z1 + N.GAP_CHUCK, Z1 + N.GAP_CHUCK + N.GEAR12_T)]),
]

AFTER = [N.GUIDE['steps'][-1]]
