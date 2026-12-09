# -*- coding: utf-8 -*-
"""111 마이크로미터 나사(차동 나사) — 그림으로 보는 조립 단계. 치수·자리는 items/n111.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 높이, z = 축 방향, 앞 틀 안쪽 면 z 0) → 단계 좌표(x, y 안쪽, z 위)는 돌림 하나로 바꾼다:
  (x, y, z) → (x, −z, y)   (거울이 아니라 돌림이라 두 나사가 오른나사 그대로)
그래서 그림 앞쪽(−y)이 n111 의 뒤 틀, 그림 뒤쪽이 앞 틀(고정 너트·손잡이 쪽)이다. 구멍 번호는 그림 앞에서 보고 센다
(왼쪽 아래가 1번, 왼변·오른변은 아래에서부터) — n111 의 글과 같은 번호다."""
import common as CM
import holes as HO
import ldraw as L
from ldraw import printed, mesh_of

import n111 as N

NO = 111
VIEW = dict(az=32, el=26)        # 그림 앞 오른쪽 위에서

T = N.T
GAP = N.GAP
HB = N.HB
SX, SY = N.SHAFT
A, B = N.pose(0)                 # 처음 자리: 나사 왼쪽(손잡이 쪽) 끝, 이동 너트 앞면
MAT = [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]     # n111 좌표 → 단계 좌표


def W(x, y, z):
    return (x, -z, y)


def _frame(zc):
    return HO.Frame('frame5x7', at=W(0, 0, zc), i='+x', j='+z')


FF = _frame(-HO.THICK / 2)          # 앞 틀(고정 너트, 안쪽 면 z 0) — 그림 뒤쪽
FB = _frame(GAP + HO.THICK / 2)     # 뒤 틀(안쪽 면 z GAP) — 그림 앞쪽


# ── 출력 부품: n111 과 같은 방법, 보기용으로 나사산 면 수만 줄임 ──
def _screw():
    a = CM.thread_solid(N.prof1, N.P1, N.L1, n_sec=64, per_turn=16)
    b = CM.thread_solid(N.prof2, N.P2, N.L2, n_sec=56, per_turn=16).translate((0, 0, N.L1))
    m = (a + b) - CM.prism(N.P.cross_hole(), -1, N.L1 + N.L2 + 1)
    return m.rotate((0, 0, 360.0 * A / N.P1)).translate((SX, SY, A)).transform(MAT)   # n111.screw_at(0) 과 같은 돌림


def _fix():
    v = CM.thread_solid(N.void1, N.P1, T + 2 * N.P1, n_sec=64, per_turn=16).translate((0, 0, -N.P1))
    return (CM.prism(N.fix_plan(), 0, T) - v).translate((SX, SY, N.FIX[0])).transform(MAT)


def _mov():
    v = CM.thread_solid(N.void2, N.P2, T + 2 * N.P2, n_sec=56, per_turn=16).translate((0, 0, -N.P2))
    return (CM.prism(N.mov_plan(), 0, T) - v).translate((SX, SY, B)).transform(MAT)


def _flat(ys):
    return lambda a, b: any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in ys)


PRINTS = {
    'fix': dict(dat='mm507-111-fixed-nut.dat', title='MM507 111 Fixed Nut (printed)', stl='111-fixed-nut.stl',
                label='고정 너트(굵은 암나사)', icon='lego/print-111-fixed-nut.svg', make=lambda: mesh_of(_fix()),
                edge=_flat((-N.FIX[0], -N.FIX[1]))),
    'mov': dict(dat='mm507-111-travel-nut.dat', title='MM507 111 Travel Nut (printed)', stl='111-travel-nut.stl',
                label='이동 너트(가는 암나사, 팔 달림)', icon='lego/print-111-travel-nut.svg', make=lambda: mesh_of(_mov()),
                edge=_flat((-B, -B - T))),
    'screw': dict(dat='mm507-111-diff-screw.dat', title='MM507 111 Differential Screw (printed)', stl='111-diff-screw.stl',
                  label='차동 나사(굵은 토막 + 가는 토막)', icon='lego/print-111-diff-screw.svg', make=lambda: mesh_of(_screw()),
                  edge=_flat((-A, -A - N.L1, -A - N.L1 - N.L2))),
}


def _hb(p, z):
    return L.along('half_bush', W(*p, z), '-y')


ZA, ZB = -T - HB, GAP + T + HB      # 11칸 축 두 끝(반 부시 바깥 끝)

STEPS = [
    dict(text='5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 64 mm(8칸) 떨어지게 마주 놓아요. 그림 뒤쪽 틀에 고정 너트와 손잡이가 와요. '
              '구멍은 그림 앞에서 볼 때 왼쪽 아래가 1번이고, 왼변·오른변은 아래에서부터 1~7번이에요. 앞뒤로 뚫린 구멍은 왼변·오른변 1·3·5·7번뿐이에요.',
         add=[L.frame(FF), L.frame(FB)]),
    dict(text='뒤쪽 틀의 왼변 3번·오른변 3번(앞뒤로 뚫린 구멍)에 핀(검정)을 안쪽(그림 앞쪽)으로 반쯤 나오게 꽂아요.',
         add=[L.pin_at(FF, '왼변', 3, '-y'), L.pin_at(FF, '오른변', 3, '-y')]),
    dict(text='두 핀에 고정 너트의 양 귀 구멍을 끼워 뒤쪽 틀 안쪽 면에 붙여요. 너트 가운데 구멍이 틀 창의 아래쪽 가운데에 와요.',
         add=[printed('fix')]),
    dict(text='11칸 축(노랑)을 앞쪽 틀 왼변 5번에 꽂고, 두 틀 사이에서 이동 너트의 팔 구멍(뾰족한 끝이 왼쪽 위)을 꿴 다음 뒤쪽 틀 왼변 5번까지 밀어요. '
              '두 끝에 반 부시(노랑)를 끼워요.',
         add=[printed('mov'), L.span('axle11', W(*N.GAX, ZA), W(*N.GAX, ZB)), _hb(N.GAX, ZA + HB / 2), _hb(N.GAX, ZB - HB / 2)]),
    dict(text='다른 11칸 축을 두 틀의 윗변 5번(오른쪽 위 모서리 구멍)에 꿰어 두 틀을 묶고, 두 끝에 반 부시를 끼워요. '
              '윗변 가운데 2·3·4번은 옆으로 뚫린 구멍이라 쓰지 않아요.',
         add=[L.span('axle11', W(*N.TIE, ZA), W(*N.TIE, ZB)), _hb(N.TIE, ZA + HB / 2), _hb(N.TIE, ZB - HB / 2)]),
    dict(text='차동 나사를 가는 토막부터 뒤쪽 틀의 창으로 넣어요. 굵은 토막을 고정 너트에 돌려 넣고, 계속 돌려 가는 토막을 이동 너트에 물려요.',
         add=[printed('screw')]),
    dict(text='12칸 축(빨강)에 12이 기어(검정) 손잡이를 끼우고, 뒤쪽 틀 쪽에서 나사의 십자 구멍에 끝까지 밀어 넣어요. (그림은 뒤쪽 틀 바깥에서 본 모습)',
         add=[L.span('axle12', W(SX, SY, A - T), W(SX, SY, A - T + 96)), L.along('gear12', W(SX, SY, A - T / 2), '-y')],
         view=dict(az=150, el=24)),
    dict(text='나사 앞 끝으로 나온 12칸 축에 반 부시(노랑)를 끼워요. 손잡이를 한 바퀴 돌리면 나사는 4 mm, 이동 너트는 0.5 mm 만 나아가요.',
         add=[_hb(N.SHAFT, A + N.L1 + N.L2 + HB / 2)]),
]

AFTER = [N.GUIDE['steps'][-1]]
