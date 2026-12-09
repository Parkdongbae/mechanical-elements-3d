# -*- coding: utf-8 -*-
"""071 안쪽 테 잠금 간헐 회전 — 그림으로 보는 조립 단계. 치수·자리는 items/n071.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 7×11 틀 [y 0, 8], 9칸 빔 [−16, −8](1번 = C 축 (0, ·, 0), 8번 = B 축 (56, ·, 0)).
그림 자세: 쉬는 자세(B 720° = 탭핏이 C 반대쪽, 스터드 셋이 테 안).
B 는 뒤를 보게 끼우는 부품이라 STL 이 앞에서 본 모양의 위아래 거울이다(N.B_at3 이 뒤집어 놓음)."""
import ldraw as L
from ldraw import printed, mesh_of

import n071 as N

NO = 71
VIEW = dict(az=28, el=22)
F = N.FRAME
D = N.D
CHI = 720.0
A = dict(N.simulate()[0])[CHI]

PRINTS = {
    'C': dict(dat='mm507-071-stud-disc.dat', title='MM507 071 Stud Disc C (printed)', stl='071-stud-disc.stl',
              label='스터드 원판 C(핀 구멍 10개)', icon='lego/print-071-stud-disc.svg', make=lambda: mesh_of(N.C_at(A))),
    'B': dict(dat='mm507-071-rim-wheel.dat', title='MM507 071 Rim Wheel B (printed)', stl='071-rim-wheel.stl',
              label='안쪽 테·탭핏 구동 바퀴 B', icon='lego/print-071-rim-wheel.svg', make=lambda: mesh_of(N.B_at3(CHI))),
}


def _y(a, b):
    return (a + b) / 2


STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 윗변 3번·7번 구멍(앞뒤로 뚫린 구멍)에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '윗변', n, '-y', key='pin3', depth=8.0) for n in (3, 7)]),
    dict(text='9칸 빔(검정)의 2번·6번 구멍(빔 구멍은 왼쪽부터 1~9번)을 두 3칸 핀 끝에 끼워요. 빔과 틀 사이가 한 칸 떠요.',
         add=[L.beam('beam9', (0, _y(*N.Y_BEAM), 0), (8 * N.STUD, _y(*N.Y_BEAM), 0), hole='y')]),
    dict(text='빔 1번 구멍에 3칸 축(노랑), 8번 구멍에 6칸 축(빨강)을 뒤에서 꽂으면서, 빔과 틀 사이 틈에서 두 축 뒤 끝에 부시(연회색)를 하나씩 끼워요. '
              '(그림은 위에서 내려다본 모습)',
         add=[L.span('axle3', (0, N.AX3_Y[1], 0), (0, N.AX3_Y[0], 0)), L.span('axle6', (D, N.AX6_Y[1], 0), (D, N.AX6_Y[0], 0)),
              L.along('bush', (0, _y(*N.Y_BUSH), 0), '+y'), L.along('bush', (D, _y(*N.Y_BUSH), 0), '+y')],
         view=dict(az=20, el=62)),
    dict(text='스터드 원판 C 의 핀 구멍 10개에 핀(검정)을 끝까지 눌러 꽂아 모두 앞으로 나오게 하고, C 를 3칸 축에 끼워 빔 앞면까지 밀어요.',
         add=[printed('C')] + [L.span('pin', (x, N.Y_STUD[0], z), (x, N.Y_STUD[1], z)) for x, z in N.stud_xz(A)]),
    dict(text='구동 바퀴 B 를 테가 뒤(C 쪽)를 보게 6칸 축에 끼워요. 탭핏이 C 반대쪽(오른쪽)을 볼 때 스터드 셋(가운데 하나 + 위·아래 둘)이 테 안에 들어가게 C 를 돌려 맞춰요.',
         add=[printed('B')]),
    dict(text='6칸 축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 앞에서 볼 때 반시계로 돌리면 B 한 바퀴에 C 가 한 칸(36°)씩 돌고 쉬어요.',
         add=[L.along('gear12', (D, _y(*N.Y_KNOB), 0), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
