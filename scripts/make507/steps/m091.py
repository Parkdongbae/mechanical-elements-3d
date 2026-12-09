# -*- coding: utf-8 -*-
"""091 삼각 편심 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n091.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤, z 위, 축 = (0, ·, 0)).

설계(n091): 9칸 받침 빔(뒤, 가로) 5번 구멍 = 3칸 축, 1번·9번 구멍에 핀으로 7칸 안내 빔(세로) 가운데 4번 구멍.
5×7 틀은 긴 변이 가로가 되게 세워 안내 빔 사이에서 위아래로만 미끄러진다(틀 구멍에는 아무것도 꽂지 않음).
전체는 9칸 빔을 손으로 들고 돌린다. 그림은 편심이 N.DEG_FIG 돈 자세(틀이 올라가 쉼)."""
import ldraw as L
from ldraw import printed, mesh_of

import n091 as N

NO = 91
VIEW = dict(az=30, el=24)

F = N.frame_at()
YB = sum(N.Y_BACK) / 2
YM = sum(N.Y_MID) / 2

PRINTS = {
    'cam': dict(dat='mm507-091-tri-eccentric.dat', title='MM507 091 Triangular Eccentric (printed)', stl='091-tri-eccentric.stl',
                label='삼각 편심', icon='lego/print-091-tri-eccentric.svg', make=lambda: mesh_of(N.cam_at())),
}

STEPS = [
    dict(text='9칸 빔(검정)을 가로로 세워 들어요(구멍이 앞뒤로 뚫리게). 구멍은 왼쪽부터 1~9번이에요. 이 빔이 뒤 받침이에요.',
         add=[L.beam('beam9', (-32, YB, 0), (32, YB, 0), hole='y')]),
    dict(text='받침 빔 1번·9번 구멍에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.along('pin', (x, 0, 0), '-y') for x in N.GUIDE_X]),
    dict(text='7칸 빔(하늘색) 두 개를 세로로 세워, 가운데 4번 구멍을 두 핀의 앞쪽 끝에 끼워요. 이것이 안내 빔이에요.',
         add=[L.beam('beam7', (x, YM, -24), (x, YM, 24), hole='y') for x in N.GUIDE_X]),
    dict(text='3칸 축(노랑)을 뒤에서 받침 빔 5번 구멍(가운데)에 꽂아 앞으로 나오게 해요.',
         add=[L.span('axle3', (0, N.AX3[0], 0), (0, N.AX3[1], 0))]),
    dict(text='축에 삼각 편심을 끼워 받침 빔 앞면에 붙여요. 십자 구멍은 삼각형의 한 모서리에 있어요.',
         add=[printed('cam')]),
    dict(text='5×7 틀(검정)을 긴 변이 가로가 되게 세워 두 안내 빔 사이에 넣고, 편심이 틀 안 빈칸에 들어가게 씌워요. 틀이 위아래로만 미끄러져요.',
         add=[L.frame(F)]),
    dict(text='축 앞 끝에 부시(연회색)를 끼워 손잡이로 써요. 9칸 빔을 들고 부시를 돌리면 편심이 한 모서리 둘레로 돌며 틀을 밀어 올렸다 쉬고, 내렸다 쉬어요.',
         add=[L.along('bush', (0, sum(N.Y_BUSH) / 2, 0), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
