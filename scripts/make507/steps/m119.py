# -*- coding: utf-8 -*-
"""119 미끄럼 홈의 이중 랙 피니언 — 그림으로 보는 조립 단계. 치수·자리는 items/n119.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 7×11 뒤판 [y 0, 8], 세로 빔 [−8, 0], 받침판 [−16.4, −8], 랙 층 [−24.2, −16.4],
홈 막대 [−32.6, −24.8]. 세로 빔은 뒤판 아랫변·윗변 5번(앞뒤로 뚫린 구멍, x 0)에 핀으로 단다.
그림 자세: 피니언이 랙 위 변 가운데를 묾(피니언 축이 홈 위 끝)."""
import math

import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n119 as N

NO = 119
VIEW = dict(az=28, el=22)
F = N.FRAME
FT = N.FR_T
S0 = N.L + math.pi * N.B + N.L / 2      # 위 변 가운데
X, YP, TH = N.world(S0)                 # 랙 자리 x, 피니언 축 z, 피니언 각


def _rack():
    """받침판(제 w 0~8.4)이 뒤, 랙 층이 앞 — 제 (u, v, w) → (X + u, −8 − w, v)"""
    m = CM.layers([(N.carrier_plan(), 0, N.TC), (N.rack_body().simplify(0.04), N.TC - 0.01, N.TC + CM.T)])   # 보기용으로 이 윤곽만 조금 거칠게
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (X, N.Y_CAR[1], 0.0)))


def _bar():
    """홈 막대: 판(제 w 0~T)이 앞, 다리가 뒤로 — 제 (u, v, w) → (−u, y0 + w, v) (좌우 대칭이라 모양 같음, 돌림이라 거울 아님)"""
    return N.bar_make().transform(CM.mat([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], (0.0, N.Y_BAR[0], 0.0)))


PRINTS = {
    'rack': dict(dat='mm507-119-oblong-rack.dat', title='MM507 119 Oblong Rack + Carrier (printed)',
                 stl='119-oblong-rack.stl', label='바깥 이 스타디움 랙 + 받침판', icon='lego/print-119-oblong-rack.svg',
                 make=lambda: mesh_of(_rack())),
    'bar': dict(dat='mm507-119-slotted-bar.dat', title='MM507 119 Slotted Bar (printed)',
                stl='119-slotted-bar.stl', label='홈 막대(다리 둘)', icon='lego/print-119-slotted-bar.svg',
                make=lambda: mesh_of(_bar())),
}

YG = (N.Y_GEAR[0] + N.Y_GEAR[1]) / 2
YK = (N.Y_KNOB[0] + N.Y_KNOB[1]) / 2

STEPS = [
    dict(text='7×11 틀(자홍)을 세로로 세워 뒤판으로 써요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 5번·윗변 5번 구멍에 핀(검정)을 앞에서 꽂아요. 핀의 반은 앞으로 나와 있어요.',
         add=[L.frame(F), L.pin_at(F, '아랫변', 5, '-y'), L.pin_at(F, '윗변', 5, '-y')]),
    dict(text='11칸 빔(자홍)을 세로로 대고 1번·11번 구멍을 두 핀에 끼워요. 빔 구멍은 아래부터 1~11번이에요.',
         add=[L.beam('beam11', (0, -FT / 2, -40.0), (0, -FT / 2, 40.0), hole='y')]),
    dict(text='뒤판 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요. '
              '발이 앞쪽으로 길게 나와 뒤판이 앞으로 넘어지지 않아요.',
         add=[L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]
             + [L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='빔 5번·7번 구멍에 핀(검정)을 앞에서 꽂아요. 핀의 반은 앞으로 나와 있어요.',
         add=[L.along('pin', (0, -FT, z), '+y') for z in (-N.PIN_Y, N.PIN_Y)]),
    dict(text='랙(받침판이 뒤, 이가 앞)의 받침판 긴 구멍 둘을 두 핀에 걸어요. 랙이 좌우로 미끄러지는지 밀어 봐요.',
         add=[printed('rack')]),
    dict(text='3칸 축(노랑)에 12이 기어(검정, 피니언)를 끼워 축 뒤 끝과 맞추고, 피니언을 랙 위 변에 물려요.',
         add=[L.span('axle3', (0, N.AX3[0], YP), (0, N.AX3[1], YP)), L.along('gear12', (0, YG, YP), '+y')]),
    dict(text='홈 막대를 다리가 뒤로 가게 대고, 축 앞을 세로 홈에 넣으면서 두 다리를 빔 2번·10번 구멍에 맞춰요.',
         add=[printed('bar')]),
    dict(text='3칸 핀(파랑)을 뒤판 빈칸으로 손을 넣어 빔 2번·10번 구멍에 뒤에서 꽂아 다리에 박아요. (그림은 뒤에서 본 모습)',
         add=[L.along('pin3', (0, -1.5 * FT, z), '+y') for z in (-N.LEG_Y, N.LEG_Y)],
         view=dict(az=208, el=22)),
    dict(text='축 앞 끝에 20이 기어(황갈색)를 손잡이로 끼워요. 손잡이를 반시계로 고르게 돌리면 피니언이 랙 둘레를 돌며 랙이 좌우로 왔다 갔다 하고, '
              '끝을 돌 때 피니언 축이 홈을 따라 오르내려요.',
         add=[L.along('gear20', (0, YK, YP), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
