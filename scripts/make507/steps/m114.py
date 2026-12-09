# -*- coding: utf-8 -*-
"""114 결손 피니언과 이중 랙 — 그림으로 보는 조립 단계. 치수·자리는 items/n114.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위, 뒤판 가운데 (0, ·, 0). 세운 7×11 뒤판 [y 0, 8], 7칸 빔 [−8, 0](왼변·오른변 7번, z 8),
이중 랙 틀·피니언 [−15.8, −8]. 피니언 축 = 7칸 빔 4번 (0, ·, 8). 틀 거는 3칸 핀 = 왼변 11번·오른변 3번.
그림 자세: 이가 위로 올라가 위 랙을 미는 때(피니언 75° 쯤)."""
import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n114 as N

NO = 114
VIEW = dict(az=28, el=22)
F = N.FRAME
FT = N.FR_T
ZC = N.ZC
_log, _ = N.simulate()
PSI, X = min(((p, x) for p, x, _s in _log[360:720]), key=lambda r: abs(r[0] % 360 - 75))
PSI %= 360
M_FRONT = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]   # 제 (u, v, w) → (u, −w, v): 판을 세워 앞에서 본 모양 그대로

PRINTS = {
    'frame': dict(dat='mm507-114-double-rack-frame.dat', title='MM507 114 Double Rack Frame (printed)',
                  stl='114-double-rack-frame.stl', label='이중 랙 틀', icon='lego/print-114-double-rack-frame.svg',
                  make=lambda: mesh_of(CM.layers([(N.frame_body(), 0, CM.T)]).transform(CM.mat(M_FRONT, (X, N.Y_MECH[1], ZC))))),
    'pinion': dict(dat='mm507-114-mutilated-pinion.dat', title='MM507 114 Mutilated Pinion 4 teeth (printed)',
                   stl='114-mutilated-pinion.stl', label='결손 피니언(이 4개)', icon='lego/print-114-mutilated-pinion.svg',
                   make=lambda: mesh_of(CM.layers([(N.rot(N.pinion_plan(), PSI), 0, CM.T)]).transform(CM.mat(M_FRONT, (0.0, N.Y_MECH[1], ZC))))),
}

S = N.ASTACK      # 5칸 축 위 차례(뒤 → 앞)


def _on_axle(key, k):
    return L.along(key, (0.0, (S[k][1] + S[k][2]) / 2, ZC), '+y')


STEPS = [
    dict(text='7×11 틀(자홍)을 세로로 세워 뒤판으로 써요. 왼변·오른변 구멍은 아래부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '왼변 7번·오른변 7번 구멍에 핀(검정)을 앞에서 꽂아요. 핀의 반은 앞으로 나와 있어요.',
         add=[L.frame(F), L.pin_at(F, '왼변', 7, '-y'), L.pin_at(F, '오른변', 7, '-y')]),
    dict(text='7칸 빔(하늘색)을 가로로 대고 1번·7번 구멍을 두 핀에 끼워요. 7칸 빔 4번 구멍이 피니언 축 자리예요.',
         add=[L.beam('beam7', (-24.0, -FT / 2, ZC), (24.0, -FT / 2, ZC), hole='y')]),
    dict(text='뒤판 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요. '
              '발이 앞쪽으로 길게 나와 뒤판이 앞으로 넘어지지 않아요.',
         add=[L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]
             + [L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='3칸 핀(파랑) 두 개를 왼변 11번(맨 위)·오른변 3번 구멍에 뒤에서 꽂아 앞으로 두 칸 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '왼변', 11, '-y', key='pin3', depth=FT), L.pin_at(F, '오른변', 3, '-y', key='pin3', depth=FT)],
         view=dict(az=208, el=22)),
    dict(text='5칸 축(연회색)에 부시(연회색)를 끼우고, 뒤에서 7칸 빔 4번 구멍에 꽂아요. 부시는 뒤판 빈칸 안에 들어가요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle5', (0, N.AX5[0], ZC), (0, N.AX5[1], ZC)), _on_axle('bush', 0)],
         view=dict(az=208, el=22)),
    dict(text='앞으로 나온 축에 결손 피니언(이 4개)을 끼워 빔에 닿게 해요.',
         add=[printed('pinion')]),
    dict(text='이중 랙 틀을 피니언에 씌우듯 넣으면서, 위 긴 구멍을 왼쪽 위 3칸 핀에, 아래 긴 구멍을 오른쪽 아래 3칸 핀에 걸어요.',
         add=[printed('frame')]),
    dict(text='축 앞에 부시(연회색)를 끼워 피니언에 닿게 밀어요.',
         add=[_on_axle('bush', 3)]),
    dict(text='축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 손잡이를 반시계로 돌리면 이가 위에 있을 때 위 랙을 밀어 틀이 왼쪽으로, '
              '아래에 있을 때 아래 랙을 밀어 오른쪽으로 가요.',
         add=[_on_axle('gear12', 4)]),
]
assert [S[i][0] for i in (0, 3, 4)] == ['bush', 'bush', 'gear12']

AFTER = [N.GUIDE['steps'][-1]]
