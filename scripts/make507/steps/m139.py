# -*- coding: utf-8 -*-
"""139 내부 랙 틀과 피니언 — 그림으로 보는 조립 단계. 치수·자리는 items/n139.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 긴 변이 아래로 가게 세운 7×11 뒤판 [y 0, 8], 세로 7칸 빔 [−8, 0],
직사각형 틀 [−15.8, −8], 랙·피니언 [−24, −16]. 세로 빔은 뒤판 아랫변·윗변 7번(앞뒤로 뚫린 구멍, x 0)에 핀으로 단다.
그림 자세: 피니언이 랙 아랫변 가운데를 묾(랙이 틀 안에서 가장 위)."""
import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n139 as N

NO = 139
VIEW = dict(az=28, el=22)
F = N.FRAME
FT = N.FR_T
S0 = N.L / 2                            # 아랫변 가운데
X, Y, TH = N.world(S0)                  # 틀·랙 자리 x, 랙 z, 피니언 각
M_FRONT = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]   # 제 (u, v, w) → (u, −w, v): 판을 세워 앞에서 본 모양 그대로


PRINTS = {
    'frame': dict(dat='mm507-139-sliding-frame.dat', title='MM507 139 Sliding Frame (printed)',
                  stl='139-sliding-frame.stl', label='직사각형 틀(좌우로 움직임)', icon='lego/print-139-sliding-frame.svg',
                  make=lambda: mesh_of(CM.layers([(N.frame_plan(), 0, CM.T)]).transform(CM.mat(M_FRONT, (X, N.Y_FR[1], 0.0))))),
    'rack': dict(dat='mm507-139-internal-rack.dat', title='MM507 139 Internal Stadium Rack (printed)',
                 stl='139-internal-rack.stl', label='안쪽 이 스타디움 랙', icon='lego/print-139-internal-rack.svg',
                 make=lambda: mesh_of(CM.layers([(N.rack_body().simplify(0.04), 0, CM.T)]).transform(CM.mat(M_FRONT, (X, N.Y_RACK[1], Y))))),
}

S = N.ASTACK      # 5칸 축 위 차례(뒤 → 앞)


def _on_axle(key, k):
    return L.along(key, (0.0, (S[k][1] + S[k][2]) / 2, 0.0), '+y')


STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워 뒤판으로 써요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 7번·윗변 7번 구멍에 핀(검정)을 앞에서 꽂아요. 핀의 반은 앞으로 나와 있어요.',
         add=[L.frame(F), L.pin_at(F, '아랫변', 7, '-y'), L.pin_at(F, '윗변', 7, '-y')]),
    dict(text='7칸 빔(하늘색)을 세로로 대고 1번·7번 구멍을 두 핀에 끼워요. 빔 구멍은 아래부터 1~7번이에요.',
         add=[L.beam('beam7', (0, -FT / 2, -24.0), (0, -FT / 2, 24.0), hole='y')]),
    dict(text='뒤판 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 3칸 핀(파랑)을 아래에서 꽂아 두 칸이 밑으로 나오게 하고, 3칸 빔(노랑) 두 개를 앞뒤로 눕혀 가운데 구멍을 핀에 끼워 받침으로 대요.',
         add=[L.pin_at(F, '아랫변', n, '-z', key='pin3', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]
             + [L.beam('beam3_yellow', (x, N.SP_Y[0], sum(N.SP_Z) / 2), (x, N.SP_Y[1], sum(N.SP_Z) / 2), hole='z') for x in N.FOOT_X]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 받침 밑으로 나온 핀 끝에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 뒤판이 넘어지지 않고, '
              '받침 한 칸만큼 내려가 있어 랙이 가장 내려가도 발에 닿지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='부시 달린 3칸 핀(연회색) 두 개를 뒤판 빈칸으로 손을 넣어 빔 3번·5번 구멍에 뒤에서 꽂아요. 부시가 뒤에 남고 핀이 앞으로 나와요. '
              '(그림은 뒤에서 본 모습)',
         add=[L.along('pin3_bush', (0, -FT / 2, z), '-y') for z in (-N.GY, N.GY)],   # 부시 칸(제 −X) = 뒤(+y)
         view=dict(az=208, el=22)),
    dict(text='직사각형 틀의 위·아래 긴 구멍을 앞으로 나온 두 핀에 걸어요. 틀이 좌우로 미끄러지는지 밀어 봐요.',
         add=[printed('frame')]),
    dict(text='5칸 축(연회색)에 부시(연회색)를 끼우고, 뒤에서 빔 4번 구멍에 꽂아 틀의 가운데 긴 구멍으로 내밀어요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle5', (0, N.AX5[0], 0), (0, N.AX5[1], 0)), _on_axle('bush', 0)],
         view=dict(az=208, el=22)),
    dict(text='앞으로 나온 축에 12이 기어(검정, 피니언)를 끼워 틀에 닿게 해요.',
         add=[_on_axle('gear12', 3)]),
    dict(text='랙을 피니언에 씌우듯 끼워 아랫변 이를 피니언에 물리고, 랙 양 끝 긴 구멍을 틀의 둥근 구멍에 맞춰요. '
              '부시 달린 3칸 핀을 앞에서 꽂아(부시가 앞) 랙을 틀에 걸어요.',
         add=[printed('rack')] + [L.along('pin3_bush', (X + x, -2.5 * FT, 0.0), '+y') for x in (N.XT, -N.XT)]),   # 부시 칸 = 앞(−y)
    dict(text='축 앞 끝에 12이 기어(검정)를 하나 더 끼워 손잡이로 써요. 손잡이를 시계로 돌리면 틀이 좌우로 왔다 갔다 하고, 랙은 틀 안에서 위아래로 움직여요.',
         add=[_on_axle('gear12', 4)]),
]
assert [S[i][0] for i in (0, 3, 4)] == ['bush', 'gear12', 'gear12']

AFTER = [N.GUIDE['steps'][-1]]
