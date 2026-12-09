# -*- coding: utf-8 -*-
"""015 화이트 도르래 — 그림으로 보는 조립 단계. 치수·자리는 items/n015.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위)는 N.W 로 바꾼다(돌림, 거울 아님).
세운 11×15 틀 둘(앞 틀 y −8~0, 뒤 틀 y 48~56)을 아랫변 1번·11번의 9칸 축으로 잇고, 앞 틀 윗변 7번(앞뒤로 뚫린 구멍)의
6칸 축에 위 블록을 꽂는다. 아래 블록은 5칸 빔 두 개(등자)에 매달린 모습(그림 자세: 아래 축 높이 N.Y_SHOW)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n015 as N

NO = 15
VIEW = dict(az=30, el=22)

W = N.W
F, FB = N.FRAME, N.FRAME_B
TH, STUD = N.TH, N.STUD
X0, X1 = N.FOOT_X
TX, TY = N.TOP
YL = N.Y_SHOW


def _on(key, x, y, z0, z1):
    """번호 좌표 (x, y) 를 지나는 앞뒤 축 위 z0 ~ z1 에 꿰는 고리 부품(부시·반 부시)"""
    return L.along(key, W(x, y, (z0 + z1) / 2), '+y')


def _axle(key, x, y, z0, z1):
    return L.span(key, W(x, y, z0), W(x, y, z1))


def _stir(z0):
    """세로로 매단 5칸 빔: 1번 구멍이 아래 축(YL), 아래로 5번"""
    zc = z0 + TH / 2
    return L.beam('beam5', W(0, YL, zc), W(0, YL - 4 * STUD, zc), hole='y')


def _rope():
    """끈: 반 핀 → 위 1칸 홈 → 아래 2칸 홈 → … → 위 7칸 홈 → 늘어진 끝. 위 홈은 위로, 아래 홈은 밑으로 반 바퀴 감음"""
    sts, zA, zB = N.strands()
    r = N.K
    pts = [W(0.0, YL - N.TIE, N.PIN_Z[0] + 0.6), W(1.5, YL - N.TIE + 2, N.PIN_Z[0] - 0.6)]

    def over(n, z):            # 위 블록 홈 n: 오른쪽 → 위 → 왼쪽
        return [W(n * r * math.cos(math.radians(a)), TY + n * r * math.sin(math.radians(a)), z) for a in range(0, 181, 15)]

    def under(n, z):           # 아래 블록 홈 n: 왼쪽 → 밑 → 오른쪽
        return [W(n * r * math.cos(math.radians(a)), YL + n * r * math.sin(math.radians(a)), z) for a in range(180, 361, 15)]
    pts += over(1, zA[1])
    for a, b in ((3, 2), (5, 4), (7, 6)):
        pts += under(b, zB[b]) + over(a, zA[a])
    pts.append(W(-N.A_N[-1] * r, YL - 26, zA[7]))
    return L.string(pts, thick=1.2, color='갈색')


PRINTS = {
    'top': dict(dat='mm507-015-block-top.dat', title='MM507 015 Weston Pulley Top Block (printed)', stl='015-block-top.stl',
                label='위 블록(홈 4겹: 반지름 3·9·15·21, 막힌 축 구멍)', icon='lego/print-015-block-top.svg', make=lambda: mesh_of(N.top_block_at())),
    'bottom': dict(dat='mm507-015-block-bottom.dat', title='MM507 015 Weston Pulley Bottom Block (printed)', stl='015-block-bottom.stl',
                   label='아래 블록(홈 3겹: 반지름 6·12·18)', icon='lego/print-015-block-bottom.svg', make=lambda: mesh_of(N.bottom_block_at(YL))),
}

STEPS = [
    dict(text='11×15 틀(하늘색) 하나를 짧은 변이 아래로 가게 세워요(앞 틀). 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이고, '
              '홀수 번이 앞뒤로 뚫린 구멍이에요. 9칸 축(연회색) 두 개에 부시(연회색)를 하나씩 끼우고 앞에서 아랫변 1번·11번에 꽂아요.',
         add=[L.frame(F)] + [_on('bush', x, 0, -2 * TH, -TH) for x in (X0, X1)]
             + [_axle('axle9', x, 0, *N.AX9_Z) for x in (X0, X1)]),
    dict(text='틀 뒤로 나온 두 9칸 축에 부시(연회색)를 6개씩 끼워요.',
         add=[_on('bush', x, 0, k * STUD, (k + 1) * STUD) for x in (X0, X1) for k in range(6)]),
    dict(text='다른 11×15 틀(뒤 틀)의 아랫변 1번·11번을 두 축 끝에 끼워요. 두 틀이 48 mm 떨어져 마주 서요.',
         add=[L.frame(FB)]),
    dict(text='6칸 축(빨강)에 부시(연회색)를 끼우고 앞 틀 윗변 7번(앞뒤로 뚫린 구멍)에 앞에서 꽂아요. 틀 뒤로 나온 축에 부시 → 반 부시(노랑) 차례로 끼워요.',
         add=[_on('bush', TX, TY, -2 * TH, -TH), _axle('axle6', TX, TY, *N.AX6_Z), _on('bush', TX, TY, 0, STUD),
              _on('half_bush', TX, TY, STUD, N.ZA)]),
    dict(text='위 블록을 넓은 단(반지름 21)이 앞 틀 쪽으로 오게 들고, 막힌 구멍 바닥에 닿을 때까지 6칸 축에 밀어 넣어요. 뒤 틀에는 꽂지 않아요.',
         add=[printed('top')]),
    dict(text='아래 블록을 넓은 단이 앞으로 오게 다른 5칸 축(연회색)에 꿰고, 양옆에 반 부시(노랑)를 하나씩 끼워요. (그림은 매달렸을 때의 자리)',
         add=[_axle('axle5', 0, YL, *N.LOW_AX_Z), _on('half_bush', 0, YL, N.STIR[0] + TH, N.ZB),
              _on('half_bush', 0, YL, N.ZB + len(N.B_N) * N.STEP, N.STIR[1]), printed('bottom')]),
    dict(text='5칸 빔(자홍) 두 개의 1번 구멍을 아래 축 양 끝에 끼워 앞뒤로 매달고, 두 빔의 4번 구멍에 남은 5칸 축(가로 축)을 꿰어요. 추는 이 가로 축에 걸어요.',
         add=[_stir(N.STIR[0]), _stir(N.STIR[1]), _axle('axle5', 0, YL - N.CROSS, *N.LOW_AX_Z)]),
    dict(text='뒤 빔 2번 구멍에 반 핀(파랑)을 블록 쪽에서 꽂고 끈 한 끝을 묶어요. 끈을 위 블록 가장 작은 홈(맨 뒤) → 아래 가장 작은 홈 → 위 둘째 → 아래 둘째 → '
              '위 셋째 → 아래 가장 큰 홈 → 위 가장 큰 홈(맨 앞) 차례로, 위 홈은 위로 넘기고 아래 홈은 밑으로 돌려 감아요. 끝은 위 가장 큰 홈 왼쪽으로 늘어뜨려요. (그림은 오른쪽에서 본 모습)',
         add=[L.span('pin_short', W(0, YL - N.TIE, N.PIN_Z[1]), W(0, YL - N.TIE, N.PIN_Z[0])), _rope()],
         hook=[('pin_short', 'beam5')], view=dict(az=62, el=18)),
]

AFTER = ['가로 축에 50 g 고리 추를 걸어요. ' + N.GUIDE['steps'][-1]]
