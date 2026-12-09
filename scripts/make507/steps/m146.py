# -*- coding: utf-8 -*-
"""146 요크 막대 왕복 장치 — 그림으로 보는 조립 단계. 치수·자리는 items/n146.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 7칸 빔 4번 구멍 = (0, −4, 0). 세운 5×7 틀 y 0~8(왼변·오른변 5번 = 빔 2번·6번),
빔 y −8~0, 원판 −15.8~−8, 요크 −26.6~−16(홈이 뒤). 그림 자세: 원판 60°."""
import ldraw as L
from ldraw import printed, mesh_of

import n146 as N

NO = 146
VIEW = dict(az=-30, el=22)
F = N.FRAME
A = N.A_SHOW
BX = N.BEAM_X
YB = (N.Y_BEAM[0] + N.Y_BEAM[1]) / 2

PRINTS = {
    'disc': dict(dat='mm507-146-crank-disc.dat', title='MM507 146 Crank Disc (printed)', stl='146-crank-disc.stl',
                 label='크랭크 원판', icon='lego/print-146-crank-disc.svg', make=lambda: mesh_of(N.disc_at(A))),
    'yoke': dict(dat='mm507-146-groove-yoke.dat', title='MM507 146 Groove Yoke (printed)', stl='146-groove-yoke.stl',
                 label='고리 홈 요크', icon='lego/print-146-groove-yoke.svg', make=lambda: mesh_of(N.yoke3d(A))),
}


def _y(key, x, y01):
    return L.along(key, (x, sum(y01) / 2, 0.0), '+y')


STEPS = [
    dict(text='5×7 틀(검정)을 짧은 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~5번, 왼변·오른변은 아래부터 1~7번이에요. '
              '아랫변 2번·4번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 아래로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 왼변 5번·오른변 5번(앞뒤로 뚫린 구멍)에 핀(검정)을 앞에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, s, 5, '-y') for s in ('왼변', '오른변')]),
    dict(text='다른 7칸 빔(하늘색)을 가로로 대고 2번·6번 구멍을 두 핀에 끼워요. 빔 구멍은 왼쪽부터 1~7번이에요. '
              '4번 구멍이 원판 축, 1번·7번 구멍이 요크 안내 축 자리예요.',
         add=[L.beam('beam7', (BX[0], YB, 0.0), (BX[-1], YB, 0.0), hole='y')]),
    dict(text='3칸 축(노랑)에 12이 기어(검정, 손잡이)를 뒤 끝에 맞춰 끼우고, 틀 빈칸 쪽(뒤)에서 빔 4번 구멍에 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle3', (0, N.AX3[0], 0), (0, N.AX3[1], 0)), _y('gear12', 0.0, N.Y_GEAR)],
         view=dict(az=150, el=22)),
    dict(text='크랭크 원판을 앞으로 나온 축에 끼워 빔에 붙이고, 원판의 둥근 구멍에 핀(검정)을 앞으로 나오게 꽂아요.',
         add=[printed('disc'), L.along('pin', N.pin3d(A), '+y')]),
    dict(text='5칸 축(연회색) 두 개에 반 부시(노랑)를 끼워 빔 1번·7번 구멍에 뒤에서 꽂고, 앞으로 나온 축에 부시(연회색)를 하나씩 끼워요.',
         add=[L.span('axle5', (x, N.AX5[0], 0), (x, N.AX5[1], 0)) for x in (BX[0], BX[-1])]
             + [_y('half_bush', x, N.Y_HB_B) for x in (BX[0], BX[-1])] + [_y('bush', x, N.Y_BUSH) for x in (BX[0], BX[-1])]),
    dict(text='요크를 홈이 뒤(원판 쪽)를 보게 들고, 양옆 긴 구멍을 두 안내 축에 끼우면서 원판의 핀을 홈 윗길에 넣어요.',
         add=[printed('yoke')]),
    dict(text='두 안내 축 앞 끝에 반 부시(노랑)를 끼워 막아요. 손잡이를 고르게 돌리면 요크가 위아래로 24 mm 오가요. '
              '가운데에서 빠르고 위·아래 끝에서 멈췄다 돌아와요.',
         add=[_y('half_bush', x, N.Y_HB_F) for x in (BX[0], BX[-1])]),
]

AFTER = []
