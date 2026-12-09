# -*- coding: utf-8 -*-
"""097 홈이 파인 하트 캠 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n097.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤, z 위, 책상 z 0, 원판 축 = (0, 0)).

설계(n097): 전체를 책상에 눕힌다. 7칸 빔 A·B(바닥) 위에 11칸 안내 빔과 5×7 틀(미끄럼 틀). 틀 왼변(짧은 변) 가운데 구멍은
옆으로 뚫린 구멍이라, 왼변 위에 5칸 빔을 얹어 1·5번을 틀 왼변 1·5번(모서리)에 핀으로 달고 빔 3번에 따라가는 핀을 꽂는다.
그림은 원판이 N.PSI_FIG 돈 자세(핀이 가운데쯤)."""
import ldraw as L
from ldraw import printed, mesh_of

import n097 as N

NO = 97
VIEW = dict(az=25, el=48)

F = N.frame_at()
XP = N._pin_x(N.PSI_FIG)
ZA, ZF, Z5 = N.Z_AB + 4, N.Z_FR + 4, N.Z_B5 + 4      # 층 가운데 높이


def _edge(a, b):
    """원판은 윗면·아랫면(z 가 같은 모서리)만 선으로"""
    return abs(a[2] - b[2]) < 1e-3


PRINTS = {
    'cam': dict(dat='mm507-097-grooved-heart-cam.dat', title='MM507 097 Grooved Heart Cam (printed)', stl='097-grooved-heart-cam.stl',
                label='홈 파인 하트 캠', icon='lego/print-097-grooved-heart-cam.svg', make=lambda: mesh_of(N.disc_at()), edge=_edge),
}

STEPS = [
    dict(text='7칸 빔(하늘색) 두 개를 책상에 눕혀 앞뒤로 길게 놓고, 5칸(40 mm) 떨어지게 해요. 왼쪽 빔이 A, 오른쪽 빔이 B 예요(구멍은 앞쪽부터 1~7번).',
         add=[L.beam('beam7', (x, -24, ZA), (x, 24, ZA), hole='z') for x in (N.A_X, N.B_X)]),
    dict(text='A·B 의 1번·7번 구멍(네 곳)에 핀(검정)을 위에서 꽂아 반이 위로 나오게 해요.',
         add=[L.along('pin', (x, y, N.Z_FR), '+z') for x in (N.A_X, N.B_X) for y in N.GUIDE_Y]),
    dict(text='11칸 빔(자홍) 두 개를 가로로 얹어 6번 구멍을 A 의 핀에, 11번 구멍을 B 의 핀에 끼워요(앞 빔은 1번 핀, 뒤 빔은 7번 핀). 이 두 빔이 안내 빔이에요.',
         add=[L.beam('beam11', (-40, y, ZF), (40, y, ZF), hole='z') for y in N.GUIDE_Y]),
    dict(text='5×7 틀(검정)을 긴 변이 가로가 되게 두 안내 빔 사이에 눕혀 끼워요. 틀이 왼쪽·오른쪽으로만 미끄러지는지 봐요. '
              '짧은 변(왼변) 구멍은 앞쪽부터 1~5번인데, 가운데 2·3·4번은 옆으로 뚫려 있어 위로 핀을 못 꽂아요.',
         add=[L.frame(F)]),
    dict(text='틀 왼변 1번·5번(모서리, 위아래로 뚫린 구멍)에 핀(검정)을 위에서 꽂아 반이 위로 나오게 해요.',
         add=[L.pin_at(F, '왼변', n, '+z') for n in (1, 5)], view=dict(zoom=1.3, dx=-0.1)),
    dict(text='5칸 빔(자홍)을 왼변 위에 앞뒤로 얹어 1번·5번 구멍을 두 핀에 끼워요. 빔 가운데 3번 구멍에 핀(검정)을 꽂아 반이 위로 나오게 해요. 이 핀이 원판 홈을 따라가요.',
         add=[L.beam('beam5', (XP, -16, Z5), (XP, 16, Z5), hole='z'), L.along('pin', (XP, 0, Z5 + 4), '+z')],
         view=dict(zoom=1.3, dx=-0.1)),
    dict(text='7칸 축(노랑)을 A 의 4번 구멍에 아래에서 꽂아 올리고, 부시(연회색) 두 개를 끼워요(틀 안 빈칸과 5칸 빔 높이).',
         add=[L.span('axle7', (0, 0, N.AX7[0]), (0, 0, N.AX7[1])),
              L.along('bush', (0, 0, N.Z_FR + 4), '+z'), L.along('bush', (0, 0, N.Z_B5 + 4), '+z')]),
    dict(text='원판을 홈이 아래(틀 쪽)를 보게 축에 끼우면서 5칸 빔의 핀을 홈에 넣어요.',
         add=[printed('cam')]),
    dict(text='위에 부시(연회색)와 12이 기어(검정)를 끼워 손잡이로 써요. 손잡이를 한쪽으로 고르게 돌리면 홈이 핀을 밀고 당겨 틀이 같은 빠르기로 오가요.',
         add=[L.along('bush', (0, 0, N.Z_BUSH2 + 4), '+z'), L.along('gear12', (0, 0, N.Z_GEAR + 4), '+z')]),
]

AFTER = [N.GUIDE['steps'][-1]]
