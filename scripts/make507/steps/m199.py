# -*- coding: utf-8 -*-
"""199 등롱 피니언 맹글 랙 — 그림으로 보는 조립 단계. 치수·자리는 items/n199.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 7×11 뒤판 [y 0, 8], 세로 빔 [−8, 0], 맹글 랙 틀·피니언 [−15.8, −8].
세로 빔은 뒤판 아랫변·윗변 5번(앞뒤로 뚫린 구멍, x 0)에 핀으로 단다."""
import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n199 as N

NO = 199
VIEW = dict(az=28, el=22)
F = N.FRAME
FT = N.FR_T
YF = N.Y_MECH[1]                 # 맹글 랙 틀·피니언 뒷면 y −8
TH = 0.0                         # 그림 자세: 피니언 핀 5개가 위(위 줄을 묾), 틀 가운데


def _front(man, x=0.0):
    """출력 부품(바닥 z 0 에서 쌓은 것)을 세워 앞에서 본 모양 그대로: 제 (u, v, w) → (x + u, YF − w, v)"""
    return man.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (x, YF, 0.0)))


PRINTS = {
    'frame': dict(dat='mm507-199-mangle-rack-frame.dat', title='MM507 199 Mangle Rack Frame (printed)',
                  stl='199-mangle-rack-frame.stl', label='맹글 랙 틀', icon='lego/print-199-mangle-rack-frame.svg',
                  make=lambda: mesh_of(_front(CM.layers([(N.frame_body(), 0, CM.T)]), N.frame_x(TH)))),
    'pinion': dict(dat='mm507-199-lantern-pinion.dat', title='MM507 199 Lantern Pinion 5 pins (printed)',
                   stl='199-lantern-pinion.stl', label='반쪽 핀 피니언', icon='lego/print-199-lantern-pinion.svg',
                   make=lambda: mesh_of(_front(CM.layers([(N.rot(N.pinion_plan(), TH), 0, CM.T)])))),
}

S = N.ASTACK      # 5칸 축 위 차례(뒤 → 앞): (키, y0, y1)


def _on_axle(key, k):
    return L.along(key, (0.0, (S[k][1] + S[k][2]) / 2, 0.0), '+y')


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
    dict(text='5칸 축(연회색)에 부시(연회색)를 끼우고, 뒤에서 11칸 빔 6번 구멍에 꽂아요. 부시는 뒤판 빈칸 안에 들어가요. '
              '(그림은 뒤에서 본 모습)',
         add=[L.span('axle5', (0, N.AX5[0], 0), (0, N.AX5[1], 0)), _on_axle('bush', 0)],
         view=dict(az=208, el=22)),
    dict(text='앞으로 나온 축에 반쪽 핀 피니언을 끼워 빔에 닿게 해요. 핀 5개가 위를 보게 해요.',
         add=[printed('pinion')]),
    dict(text='맹글 랙 틀을 피니언에 씌우듯 넣어요. 위 긴 구멍을 빔 10번, 아래 긴 구멍을 빔 2번 구멍에 맞추고, 앞에서 핀(검정)을 꽂아 빔에 걸어요.',
         add=[printed('frame')] + [L.along('pin', (0, -FT, z), '+y') for z in (N.PIN_Y, -N.PIN_Y)]),
    dict(text='축 앞에 부시(연회색)를 끼워 피니언에 닿게 밀어요. 피니언이 축에서 빠지지 않아요.',
         add=[_on_axle('bush', 3)]),
    dict(text='마지막으로 축 앞 끝에 20이 기어(황갈색)를 끼워 손잡이로 써요. 손잡이를 반시계로 돌리면 핀이 위 줄과 아래 줄을 번갈아 밀어 틀이 좌우로 왔다 갔다 해요.',
         add=[_on_axle('gear20', 4)]),
]
assert [S[i][0] for i in (0, 3, 4)] == ['bush', 'bush', 'gear20']

AFTER = [N.GUIDE['steps'][-1]]
