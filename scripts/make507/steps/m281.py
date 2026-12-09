# -*- coding: utf-8 -*-
"""281 홈 캠 원판과 레버 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n281.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤(앞 = −y), z 위, 틀 왼쪽 아래 구멍 (0, ·, 0)).

설계(n281): 7×11 틀을 짧은 변이 아래로 가게 세우고 아랫변 2번·6번에 핀을 아래로 꽂아 7칸 빔 둘을 발로.
받침점 = 윗변 3번(마찰 없는 핀 → 9칸 빔 5번 구멍), 원판 축 = 왼변 7번(6칸 축: 반 부시 → 틀 → 부시 → 원판(홈이 뒤) → 부시 → 12이 기어).
레버 1번 구멍의 핀이 원판 뒷면 홈 속을 지난다. 원판 STL 은 홈이 뒤를 보게 뒤집어 끼우는 것을 셈해 홈을 좌우 거울로 뽑는다."""
import ldraw as L
from ldraw import printed, mesh_of

import n281 as N

NO = 281
VIEW = dict(az=28, el=20)
BACK = dict(az=205, el=20)

F = N.FRAME
P1, P9 = N.lever_ends()
C = N.C_DISC


def m(a):
    return sum(a) / 2


def W(y, p=C):
    return N.W3(p, y)


def _edge(a, b):
    """원판: 앞면 테두리·십자 구멍과 뒷면 바깥 테두리만 선으로(뒤쪽 홈 선이 원판 너머로 비쳐 보이지 않게)"""
    if abs(a[1] - b[1]) > 1e-3:
        return False
    if abs(a[1] - N.Y_DISC[0]) < 1e-3:
        return True
    r = lambda p: ((p[0] - C[0]) ** 2 + (p[2] - C[1]) ** 2) ** 0.5   # noqa: E731
    return abs(r(a) - N.R_DISC) < 0.3 and abs(r(b) - N.R_DISC) < 0.3


PRINTS = {
    'disc': dict(dat='mm507-281-groove-disc.dat', title='MM507 281 Groove Cam Disc (printed)', stl='281-groove-disc.stl',
                 label='홈 캠 원판', icon='lego/print-281-groove-disc.svg', make=lambda: mesh_of(N.disc_at()), edge=_edge),
}

STEPS = [
    dict(text='7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번, 왼변·오른변 구멍은 아래부터 1~11번이에요. '
              '아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=4.0) for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 다섯째 구멍을 두 핀에 끼워 발로 써요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='마찰 없는 핀(연회색)을 틀 윗변 3번 구멍(앞뒤로 뚫린 구멍)에 뒤에서 꽂고, 9칸 빔(검정, 레버)의 5번 구멍(가운데)을 끼워요. 레버는 이 핀 둘레로 흔들려요.',
         add=[L.pin_at(F, '윗변', 3, '-y', key='pin_free'), L.beam('beam9', W(m(N.Y_LEVER), P1), W(m(N.Y_LEVER), P9), hole='y')]),
    dict(text='레버 1번 구멍(원판 쪽 끝)에 핀(검정)을 뒤에서 꽂아 앞으로 반 나오게 해요. 이 핀이 원판의 홈 속에 들어가요.',
         add=[L.span('pin', W(N.PIN_Y[1], P1), W(N.PIN_Y[0], P1))]),
    dict(text='6칸 축(빨강)에 반 부시(노랑)를 끼우고, 뒤에서 틀 왼변 7번 구멍에 꽂아 앞으로 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[L.along('half_bush', W(m(N.Y_HB)), '+y'), L.span('axle6', W(N.AX6[1]), W(N.AX6[0]))], view=BACK),
    dict(text='앞으로 나온 축에 부시(연회색)를 끼워 틀에 붙여요(레버와 같은 층).',
         add=[L.along('bush', W(m(N.Y_LEVER)), '+y')]),
    dict(text='홈 캠 원판을 홈이 뒤(틀 쪽)를 보게 뒤집어 들고, 축에 끼우면서 레버 끝 핀을 홈에 넣어요.',
         add=[printed('disc')], hook=[('pin', 'disc')]),
    dict(text='축 앞에 부시(연회색) → 12이 기어(검정, 손잡이) 차례로 끼워요. 손잡이를 돌리면 홈이 핀을 원판 중심 쪽으로 당겼다 밀었다 해서 레버가 흔들려요.',
         add=[L.along('bush', W(m(N.Y_BUSH_F)), '+y'), L.along('gear12', W(m(N.Y_GEAR)), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
