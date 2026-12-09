# -*- coding: utf-8 -*-
"""037 원뿔 스터드 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n037.py 를 그대로 읽는다.

좌표: x 오른쪽, y 뒤(앞 틀 −8~0, 뒤 틀 56~64), z 위. 세운 7×11 틀 둘의 왼변 9번(z 64, 홈 원뿔)·5번(z 32, 돌기 원뿔)은
앞뒤로 뚫린 홀수 번 구멍이다. 그림 자세: 위 원뿔 0°(돌기 1번이 홈에 물림)."""
import ldraw as L
from ldraw import printed, mesh_of

import n037 as N

NO = 37
VIEW = dict(az=-35, el=22)

F, FB = N.FRAME, N.FRAME_B
TOP, BOT = N.TOP, N.BOT
KY = sum(N.KNOB_Y) / 2


def W(c, y):
    return (c[0], y, c[1])


def on_y(key, c, y0, y1):
    return L.along(key, W(c, (y0 + y1) / 2), '+y')


def axle(c):
    return L.span('axle11', W(c, N.AX_Y[0]), W(c, N.AX_Y[1]))


PRINTS = {
    'top': dict(dat='mm507-037-fluted-cone.dat', title='MM507 037 Fluted Cone (printed)', stl='037-fluted-cone.stl',
                label='홈 원뿔(돌리는 쪽, 홈 12)', icon='lego/print-037-fluted-cone.svg', make=lambda: mesh_of(N.top_cone_at())),
    'bot': dict(dat='mm507-037-stud-cone.dat', title='MM507 037 Stud Cone (printed)', stl='037-stud-cone.stl',
                label='돌기 원뿔(따라 도는 쪽, 돌기 12)', icon='lego/print-037-stud-cone.svg', make=lambda: mesh_of(N.bot_cone_at())),
}
MESH = [('top', 'bot')]          # 홈과 돌기가 맞물림(n037 의 입체 검사에서 겹친 부피 0)

STEPS = [
    dict(text='7×11 틀(자홍) 하나를 짧은 변이 아래로 가게 세워요(앞 틀). 왼변 구멍은 아래부터 1~11번이고, 홀수 번이 앞뒤로 뚫린 구멍이에요.',
         add=[L.frame(F)]),
    dict(text='11칸 축(노랑) 앞 끝에 20이 기어(황갈색, 손잡이)를 끼우고, 앞 틀 왼변 9번에 앞에서 꽂아요. 틀 뒤로 나온 축에 반 부시(노랑)를 끼워요.',
         add=[on_y('gear20', TOP, *N.KNOB_Y), axle(TOP), on_y('half_bush', TOP, *N.HB_Y[0])]),
    dict(text='홈 원뿔을 넓은 끝이 뒤로 가게 축에 끼우고, 뒤에 반 부시를 하나 더 끼워요.',
         add=[printed('top'), on_y('half_bush', TOP, *N.HB_Y[1])]),
    dict(text='다른 11칸 축 앞 끝에 2칸 빔(하늘색, 빠르기 표시)의 십자 구멍을 끼우고, 앞 틀 왼변 5번에 앞에서 꽂아요. 틀 뒤로 나온 축에 반 부시를 끼워요.',
         add=[L.beam('beam2', W(BOT, KY), (BOT[0] + N.STUD, KY, BOT[1]), hole='y'), axle(BOT), on_y('half_bush', BOT, *N.HB_Y[0])]),
    dict(text='돌기 원뿔을 넓은 끝이 앞으로 가게 축에 끼우고 뒤에 반 부시를 끼워요. 넓은 끝에 가장 가까운 돌기(1번)가 위로 오게 돌려 홈 원뿔의 홈에 넣어요. '
              '돌기 하나만 홈에 들어가 있어야 해요.',
         add=[printed('bot'), on_y('half_bush', BOT, *N.HB_Y[1])], view=dict(az=-35, el=22, zoom=1.3)),
    dict(text='다른 7×11 틀(뒤 틀)의 왼변 9번·5번을 두 축 뒤 끝에 끼우고, 틀 뒤로 나온 축 끝에 부시(연회색)를 하나씩 끼워요. '
              '손잡이를 같은 빠르기로 돌리면 2칸 빔이 빨라졌다 느려졌다 해요. (그림은 뒤에서 본 모습)',
         add=[L.frame(FB)] + [on_y('bush', c, *N.BUSH_Y) for c in (TOP, BOT)], view=dict(az=215, el=22)),
]

AFTER = [N.GUIDE['steps'][-1]]
