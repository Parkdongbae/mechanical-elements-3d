# -*- coding: utf-8 -*-
"""135 삼각 편심 변형 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n135.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤, z 위, 축 = (0, ·, 0)).

설계(n135): 9칸 받침 빔(가로) 5번 = 3칸 축(뒤에 12이 기어 손잡이, 앞에 원판+태핏), 1번·9번 = 3칸 핀이 원판 층을 건너
7칸 안내 빔(세로) 가운데 4번을 잡는다. 5×7 틀은 세워서 안내 빔 사이에서 위아래로만 미끄러진다(틀 구멍에는 아무것도 꽂지 않음).
그림은 태핏이 N.DEG_FIG 돈 자세(틀이 위에서 쉼)."""
import ldraw as L
from ldraw import printed, mesh_of

import n135 as N

NO = 135
VIEW = dict(az=30, el=24)

F = N.frame_at()
YB = sum(N.Y_BACK) / 2
YF = sum(N.Y_FRONT) / 2


def _edge(a, b):
    """원판·태핏은 앞뒤 면(y 가 같은 모서리)만 선으로"""
    return abs(a[1] - b[1]) < 1e-3


PRINTS = {
    'disc': dict(dat='mm507-135-tappet-disc.dat', title='MM507 135 Tappet Disc (printed)', stl='135-tappet-disc.stl',
                 label='뒤 원판 + 삼각 태핏(한 덩어리)', icon='lego/print-135-tappet-disc.svg', make=lambda: mesh_of(N.part_at()), edge=_edge),
}

STEPS = [
    dict(text='9칸 빔(검정)을 가로로 세워 들어요(구멍이 앞뒤로 뚫리게). 구멍은 왼쪽부터 1~9번이에요. 이 빔이 뒤 받침이에요.',
         add=[L.beam('beam9', (-32, YB, 0), (32, YB, 0), hole='y')]),
    dict(text='받침 빔 1번·9번 구멍에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 길게 나오게 해요.',
         add=[L.span('pin3', (x, N.PIN3[0], 0), (x, N.PIN3[1], 0)) for x in N.GUIDE_X]),
    dict(text='3칸 축(노랑)을 뒤에서 5번 구멍(가운데)에 꽂고, 뒤쪽 끝에 12이 기어(검정)를 끼워 손잡이로 써요.',
         add=[L.span('axle3', (0, N.AX3[0], 0), (0, N.AX3[1], 0)), L.along('gear12', (0, sum(N.Y_GEAR) / 2, 0), '+y')]),
    dict(text='앞으로 나온 축에 원판의 십자 구멍(원판 쪽)을 끝까지 끼워 받침 빔 앞면에 붙여요. 축 끝은 태핏 속에 숨어요.',
         add=[printed('disc')]),
    dict(text='7칸 빔(하늘색) 두 개를 세로로 세워, 가운데 4번 구멍을 3칸 핀의 앞쪽 끝에 끼워요. 원판 앞(태핏과 같은 층)에 서는 안내 빔이에요.',
         add=[L.beam('beam7', (x, YF, -24), (x, YF, 24), hole='y') for x in N.GUIDE_X]),
    dict(text='5×7 틀(검정)을 긴 변이 가로가 되게 세워 두 안내 빔 사이에 넣고, 태핏이 틀 안 빈칸에 들어가게 씌워요. '
              '9칸 빔을 들고 뒤의 손잡이를 돌리면 태핏이 꼭짓점 둘레로 돌며 틀이 위에서 쉬고 → 내려가고 → 아래에서 쉬고 → 올라가요.',
         add=[L.frame(F)]),
]

AFTER = [N.GUIDE['steps'][-1]]
