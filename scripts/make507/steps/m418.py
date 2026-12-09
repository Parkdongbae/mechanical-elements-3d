# -*- coding: utf-8 -*-
"""418 뷰캐넌·라이터의 미끄럼 밸브 — 그림으로 보는 조립 단계. 치수·자리는 items/n418.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위(그림의 세로). 세운 7×11 틀 y 0~8, 층 1 [−8, 0] 호 홈 틀·밸브 자리·밸브·크랭크 받침,
층 2 [−16, −8] 막대 B·크랭크, 층 3 [−24, −16] 이음대(L 빔). 그림 자세: 크랭크 핀이 위(θ 90°)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n418 as N

NO = 418
VIEW = dict(az=28, el=22)
F = N.FRAME
TH = math.pi / 2
XV = N.valve_x(TH)
PT, RC, Q = N.rod_pose(XV)
CP = N.crank_pin(TH)
YQ = N.Y_Q

PRINTS = {
    'plate': dict(dat='mm507-418-hanging-arc-frame.dat', title='MM507 418 Hanging Arc Frame (printed)',
                  stl='418-hanging-arc-frame.stl', label='매단 호 홈 틀(세로 홈 + 호 홈 D)', icon='lego/print-418-hanging-arc-frame.svg',
                  make=lambda: mesh_of(N.plate_at())),
}

STEPS = [
    dict(text='7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~7번, 왼변·오른변 구멍은 아래부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='아랫변 3번·5번(앞뒤로 뚫린 구멍)에 핀(검정)을 앞에서 꽂고, 5칸 빔(자홍, 밸브 자리)의 2번·4번 구멍을 끼워 아랫변 앞에 가로로 대요.',
         add=[L.pin_at(F, '아랫변', n, '-y') for n in (3, 5)] + [L.beam('beam5', (N.SEAT_X[0], -4, N.Y_SEAT), (N.SEAT_X[1], -4, N.Y_SEAT), hole='y')]),
    dict(text='오른변 1번·3번에 핀(검정)을 앞에서 꽂고, 3칸 빔(노랑, 크랭크 받침)을 세로로 끼워요. 가운데 구멍이 크랭크 축 자리예요.',
         add=[L.pin_at(F, '오른변', n, '-y') for n in (1, 3)] + [L.beam('beam3_yellow', (24, -4, 0), (24, -4, 16), hole='y')],
         view=dict(zoom=1.3, dx=0.1, dy=-0.1)),
    dict(text='왼변·오른변 5번·7번에 핀(검정) 네 개를 앞에서 꽂고, 매단 호 홈 틀의 긴 구멍 넷을 끼워요. 따낸 아래 모서리가 크랭크 받침 위에 와요. '
              '긴 구멍이라 틀을 위아래로 2 mm 씩 옮겨 높이를 맞출 수 있어요.',
         add=[L.pin_at(F, s, n, '-y') for s in ('왼변', '오른변') for n in (5, 7)] + [printed('plate')]),
    dict(text='3칸 빔(노랑, 밸브)을 밸브 자리 바로 위에 가로로 대요. 밸브는 자리에 얹히지 않고 아주 조금 떠 있게 돼요.',
         add=[L.beam('beam3_yellow', (XV - 8, -4, YQ), (XV + 8, -4, YQ), hole='y')],
         view=dict(zoom=1.3, dy=-0.1)),
    dict(text='7칸 빔(하늘색, 막대 B)을 호 홈 틀 앞에 세로로 대고, 1번 구멍(위)은 세로 홈에, 5번 구멍은 호 홈에 마찰 없는 핀(연회색)으로 꽂아요. '
              '7번 구멍(아래)은 밸브 가운데 구멍 앞에 와요.',
         add=[L.beam('beam7', (PT[0], -12, PT[1]), (Q[0], -12, Q[1]), hole='y')]
             + [L.along('pin_free', (p[0], -8, p[1]), '+y') for p in (PT, RC)]),
    dict(text='마찰 없는 3칸 핀(황갈색)을 막대 7번 구멍 → 밸브 가운데 구멍으로 앞에서 꽂아요. 핀이 앞으로 한 칸 나와 있어요.',
         add=[L.along('pin3_free', (Q[0], -12, Q[1]), '+y')],
         view=dict(zoom=1.3, dy=-0.1)),
    dict(text='2칸 축(빨강)을 크랭크 받침 가운데 구멍에 꽂고, 2칸 빔(하늘색, 크랭크)의 십자 구멍을 그 앞에 끼워요.',
         add=[L.span('axle2', (N.CRANK[0], 0, N.CRANK[1]), (N.CRANK[0], -16, N.CRANK[1])),
              L.beam('beam2', (N.CRANK[0], -12, N.CRANK[1]), (CP[0], -12, CP[1]), hole='y')],
         view=dict(zoom=1.3, dx=0.1, dy=-0.1)),
    dict(text='L 빔(노랑, 이음대)의 긴 팔 끝 구멍을 밸브 핀에, 모서리 구멍을 크랭크의 둥근 구멍 앞에 대고(짧은 팔은 위로), 마찰 없는 3칸 핀을 앞에서 꽂아요. '
              '앞으로 나온 핀 끝이 손잡이예요. 핀 끝을 잡고 돌리면 크랭크가 이음대로 밸브를 좌우로 밀고 당기고, 막대 B 는 기울면서도 밸브 높이는 그대로예요.',
         add=[L.place('lbeam_yellow', (Q[0], -20, Q[1]), z_to=(CP[0] - Q[0], 0, CP[1] - Q[1]), y_to='-y'),
              L.along('pin3_free', (CP[0], -20, CP[1]), '+y')],
         view=dict(zoom=1.3, dx=0.06, dy=-0.1)),
]

AFTER = [N.GUIDE['steps'][-1]]
