# -*- coding: utf-8 -*-
"""109 나사 절삭 장치 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n109.py 를 그대로 읽어 쓴다(x = 틀 가로, y = 축 방향(앞 틀 안쪽 면 0, 앞 = −y), z = 위(틀 아랫변 구멍 0)).

설계(n109): 7×11 틀 두 개를 긴 변이 아래로 가게 세워 56 mm 떨어지게 마주 놓는다. 윗변 3번 = 어미나사(11칸 축 + 904 나사 막대),
윗변 1번 = 안내 축(9칸, 너트 왼쪽 귀), 윗변 7번 = 일감 축(11칸). 뒤 틀 바깥에 28이 → 36이 바꿈 기어. 너트 오른쪽 귀 = 끈 고리.
그림은 너트가 나사 막대 앞 끝에 있는 처음 자세."""
import ldraw as L
from ldraw import printed, mesh_of

import n109 as N

NO = 109
VIEW = dict(az=-32, el=24)
BACK = dict(az=210, el=24)          # 뒤 틀 바깥(바꿈 기어)이 보이게

FA, FB = N.FRAMES['앞'], N.FRAMES['뒤']
W = N.W
R = {(k, p, a): (k, p, a, b) for k, p, a, b in N.RINGS}


def _ring(k, p, a):
    _, _, a, b = R[(k, p, a)]
    return L.along(k, W(p, (a + b) / 2), '+y')


def _ends(*ys):
    """축이 y 방향인 나사 막대·너트: 정한 y 면의 테두리만 선으로"""
    return lambda a, b: any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in ys)


PRINTS = {
    'rod': dict(dat='mm507-109-screw-rod.dat', title='MM507 904 Screw Rod (printed, lead screw)', stl='904-screw-rod.stl',
                label='904 나사 막대(공용, 어미나사)', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(N.rod_at(light=True)),
                edge=_ends(N.HB, N.HB + N.CM.SC_LEN)),
    'nut': dict(dat='mm507-109-nut-904.dat', title='MM507 904 Nut (printed)', stl='904-nut.stl',
                label='904 너트(공용)', icon='lego/print-904-nut.svg', make=lambda: mesh_of(N.nut_at(light=True)),
                edge=_ends(N.NUT_SHOW, N.NUT_SHOW + N.T)),
}

# 끈: 일감 축 앞쪽에 한 번 감아 묶고 → 너트 오른쪽 빈 귀 구멍을 앞에서 뒤로 지나 → 아래로 늘어뜨림(끝에 추)
YK = N.NUT_SHOW - 1.0
STRING = L.string(L.arc(W(N.WORK, YK), 3.2, '+y', 100, 440, n=24) +
                  [W(N.EYE, YK - 1.0), W(N.EYE, N.NUT_SHOW + N.T + 2.0), (N.EYE[0], N.NUT_SHOW + N.T + 3.0, N.ZT - 4.0),
                   (N.EYE[0], N.NUT_SHOW + N.T + 3.0, 6.0)], thick=1.2, color='갈색')

STEPS = [
    dict(text='7×11 틀(자홍) 두 개를 긴 변이 아래로 가게 세워 56 mm(7칸) 떨어지게 마주 놓아요. 윗변 구멍은 왼쪽부터 1~11번이고, '
              '홀수 번이 틀 면을 곧게 꿰뚫는 구멍이에요. 그림 앞쪽이 앞 틀이에요.',
         add=[L.frame(FA), L.frame(FB)]),
    dict(text='공용 904 너트를 904 나사 막대 앞 끝까지 돌려 끼우고, 두 틀 사이 윗변 3번 높이에 들어요. 너트의 두 귀는 왼쪽·오른쪽을 보게 해요.',
         add=[printed('rod'), printed('nut')]),
    dict(text='11칸 축(노랑)에 12이 기어(검정, 손잡이)를 끼우고, 앞 틀 윗변 3번 → 반 부시(노랑) → 나사 막대 → 반 부시 → 뒤 틀 윗변 3번 차례로 꿰어요(어미나사).',
         add=[L.span('axle11', W(N.LEAD, N.AX_LEAD[0]), W(N.LEAD, N.AX_LEAD[1])), _ring('gear12', N.LEAD, -16.0),
              _ring('half_bush', N.LEAD, 0.0), _ring('half_bush', N.LEAD, N.GAP - N.HB)]),
    dict(text='9칸 축(연회색)을 앞 틀 바깥 반 부시(노랑) → 앞 틀 윗변 1번 → 반 부시 → 너트의 왼쪽 귀 → 뒤 틀 윗변 1번(구멍 안에서 끝남)으로 꿰어요. 이제 너트는 돌지 못해요.',
         add=[L.span('axle9', W(N.GUIDE_AX, N.AX_GUIDE[0]), W(N.GUIDE_AX, N.AX_GUIDE[1])),
              _ring('half_bush', N.GUIDE_AX, -12.0), _ring('half_bush', N.GUIDE_AX, 0.0)]),
    dict(text='다른 11칸 축(노랑)을 앞 틀 바깥 반 부시(노랑) → 앞 틀 윗변 7번 → 뒤 틀 윗변 7번으로 꿰어요(일감 축).',
         add=[L.span('axle11', W(N.WORK, N.AX_WORK[0]), W(N.WORK, N.AX_WORK[1])), _ring('half_bush', N.WORK, -12.0)]),
    dict(text='뒤 틀 바깥으로 나온 어미나사 축에 28이 기어(연회색)를 끼워요. (그림은 뒤에서 본 모습)',
         add=[_ring('gear28', N.LEAD, N.GAP + 8.0)], view=BACK),
    dict(text='일감 축 뒤 끝에 36이 기어(검정)를 끼워 28이 기어와 물려요. (그림은 뒤에서 본 모습)',
         add=[_ring('gear36', N.WORK, N.GAP + 8.0)], view=BACK, mesh=[('gear28', 'gear36')]),
    dict(text='끈 한 끝을 일감 축의 앞 틀 쪽에 묶고, 너트의 오른쪽 빈 귀 구멍에 앞에서 꿴 뒤 끝에 추를 매달아 팽팽하게 해요. '
              '손잡이를 돌려 너트가 뒤 틀 쪽으로 가게 하면, 그동안 일감 축이 거꾸로 돌아 끈이 일감 축에 나선으로 감겨요.',
         add=[STRING], view=dict(az=28, el=40, zoom=1.5, dx=0.05, dy=0.1)),
]
MESH = [('gear28', 'gear36')]

AFTER = ['손잡이를 7바퀴 돌린 뒤 감긴 끈의 나선 간격(피치)을 재어 5.1 mm 와 견주어 봐요. 28이와 36이 기어를 바꾸어 끼우면 피치가 어떻게 달라질지도 생각해 봐요.']
