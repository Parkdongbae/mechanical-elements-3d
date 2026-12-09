# -*- coding: utf-8 -*-
"""036 맹글 휠과 피니언 — 그림으로 보는 조립 단계. 치수·자리는 items/n036.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위, 책상 z 0. 세운 11×15 틀(y 8~16, 긴 변이 아래) 앞에 15칸 빔(y 0~8, x 0)을 세로로 댄다.
빔 1번 = 틀 아랫변 7번, 빔 11번 = 틀 윗변 7번(핀). 휠 축 = 빔 12번(틀 위), 세로 홈 막대 받침 = 빔 2번·3번.
그림 자세: 피니언이 띠 바깥 가장자리를 무는 자세(n036 의 조립 그림 왼쪽과 같음)."""
import ldraw as L
from ldraw import printed, mesh_of

import n036 as N

NO = 36
VIEW = dict(az=32, el=22)
F = N.FRAME
ZC = N.ZC
ZP = ZC - N.dist(N.s_show())          # 피니언 축 높이
MESH = [('gear12', 'wheel')]

PRINTS = {
    'wheel': dict(dat='mm507-036-mangle-wheel.dat', title='MM507 036 Mangle Wheel (printed)', stl='036-mangle-wheel.stl',
                  label='맹글 휠(C자 톱니 띠 + 안내 홈)', icon='lego/print-036-mangle-wheel.svg', make=lambda: mesh_of(N.wheel_at())),
    'bar': dict(dat='mm507-036-slot-bar.dat', title='MM507 036 Vertical Slot Bar (printed)', stl='036-slot-bar.stl',
                label='세로 홈 막대(받침 기둥 달림)', icon='lego/print-036-slot-bar.svg', make=lambda: mesh_of(N.bar_at())),
}


def _y(key, z, y01):
    return L.along(key, (0, sum(y01) / 2, z), '+y')


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~15번이고, 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. '
              '아랫변 2번·14번에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=4.0) for n in N.FOOT_K]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='15칸 빔(검정)을 틀 앞에 세로로 대요. 빔 구멍은 아래부터 1~15번이에요. 빔 1번을 틀 아랫변 7번에, 빔 11번을 윗변 7번에 맞추고 '
              '핀(검정) 두 개를 앞에서 꽂아 이어요. 12번 구멍(틀 위)이 휠 축, 2번·3번이 세로 홈 막대 자리예요.',
         add=[L.beam('beam15', (0, 4, N.beam_z(1)), (0, 4, N.beam_z(15)), hole='y')] +
             [L.pin_at(F, side, 7, '-y', depth=4.0) for side in ('아랫변', '윗변')]),
    dict(text='6칸 축(빨강) 뒤 끝에 부시(연회색)를 끼우고, 빔 뒤에서 12번 구멍에 꽂아 앞으로 내밀어요. 부시가 틀 윗변 바로 위를 지나요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle6', (0, N.AX6_Y[0], ZC), (0, N.AX6_Y[1], ZC)), _y('bush', ZC, (2 * N.STUD, N.STUD))],
         view=dict(az=212, el=22)),
    dict(text='맹글 휠을 띠가 앞을 보게 6칸 축에 끼워 빔에 닿게 해요.',
         add=[printed('wheel')]),
    dict(text='피니언 축: 5칸 축(연회색)에 12이 기어(검정, 피니언)를 끼우고, 축 뒤끝을 휠의 안내 홈에 넣어 피니언이 띠의 바깥 가장자리 이에 물리게 해요. '
              '축이 휠 축 바로 아래에 오게 휠을 돌려 맞춰요.',
         add=[L.span('axle5', (0, N.AX5_Y[0], ZP), (0, N.AX5_Y[1], ZP)), _y('gear12', ZP, N.Y_G12)]),
    dict(text='빔 2번·3번 구멍에 핀(검정)을 앞에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.along('pin', (0, 0, N.beam_z(k)), '+y') for k in (N.HB, N.HB + 1)], view=dict(az=32, el=22, zoom=1.6, dy=-0.25)),
    dict(text='세로 홈 막대를 앞에서 씌워요: 둥근 구멍에 휠 축 앞끝, 세로 홈에 피니언 축을 넣고, 받침 기둥 뒤의 두 구멍을 빔 2번·3번의 핀에 끼워요.',
         add=[printed('bar')]),
    dict(text='휠 축 앞끝과 피니언 축에 부시(연회색)를 하나씩 끼워 막대에 닿게 해요.',
         add=[_y('bush', ZC, N.Y_FBUSH), _y('bush', ZP, N.Y_FBUSH)]),
    dict(text='피니언 축 앞끝에 20이 기어(황갈색, 손잡이)를 끼워요. 손잡이를 한 방향으로 돌리면 '
              '피니언이 띠 둘레를 돌며 휠이 한쪽으로 돌다가, 띠 끝 반원을 넘어가면 거꾸로 돌아요.',
         add=[_y('gear20', ZP, N.Y_G20)]),
]

AFTER = [N.GUIDE['steps'][-1]]
