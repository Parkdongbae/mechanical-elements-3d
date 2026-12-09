# -*- coding: utf-8 -*-
"""212 제네바 스톱 — 그림으로 보는 조립 단계. 치수·자리는 items/n212.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 5×7 틀(긴 변이 가로) y 0~8, 그 윗변 앞에 9칸 빔(y −8~0, 구멍 3~9번 = 윗변 1~7번).
A 축 = 빔 2번(x 0), B 축 = 빔 7번 = 윗변 5번(x 40). 출력 부품은 N.A_at3·B_at3 자리. 그림 자세: A 180°(핀이 B 반대쪽), B 0°."""
import ldraw as L
from ldraw import printed, mesh_of

import n212 as N

NO = 212
VIEW = dict(az=30, el=24)
F = N.FRAME
BX = N.BEAM_X
D = N.D
AL = 180.0
BE = N.beta_of(AL)
PX, PZ = N._pol(N.RF, AL)

PRINTS = {
    'A': dict(dat='mm507-212-finger-wheel.dat', title='MM507 212 Finger Wheel A (printed)', stl='212-finger-wheel.stl',
              label='손가락 바퀴 A', icon='lego/print-212-finger-wheel.svg', make=lambda: mesh_of(N.A_at3(AL))),
    'B': dict(dat='mm507-212-star.dat', title='MM507 212 Star Wheel B (printed)', stl='212-star.stl',
              label='별 바퀴 B', icon='lego/print-212-star.svg', make=lambda: mesh_of(N.B_at3(BE))),
}


def _y(a):
    return (a[0] + a[1]) / 2


STEPS = [
    dict(text='5×7 틀(검정)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이고, 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. '
              '아랫변 2번·6번에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 윗변 1번·7번 구멍(앞뒤로 뚫린 구멍)에 핀(검정)을 앞에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '윗변', n, '-y') for n in (1, 7)]),
    dict(text='9칸 빔(검정)을 윗변 앞에 대어 빔 3번·9번 구멍을 두 핀에 끼워요. 빔 구멍은 왼쪽부터 1~9번이고, 빔 1·2번은 틀 왼쪽 밖으로 나와요. '
              '빔 7번은 틀 윗변 5번과 겹쳐요.',
         add=[L.beam('beam9', (BX[0], _y(N.Y_BEAM), 0), (BX[-1], _y(N.Y_BEAM), 0), hole='y')]),
    dict(text='6칸 축(빨강)을 빔 2번 구멍에 뒤에서 꽂고 빔 바로 뒤에 부시(연회색)를 끼워요. 또 6칸 축을 틀 윗변 5번 → 빔 7번 구멍으로 뒤에서 꽂고 틀 뒤에 부시를 끼워요. '
              '두 축 사이는 40 mm(5칸)예요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle6', (0, N.AX_A[0], 0), (0, N.AX_A[1], 0)), L.span('axle6', (D, N.AX_B[0], 0), (D, N.AX_B[1], 0)),
              L.along('bush', (0, _y(N.Y_RB_A), 0), '+y'), L.along('bush', (D, _y(N.Y_RB_B), 0), '+y')],
         view=dict(az=212, el=24)),
    dict(text='오른쪽(빔 7번) 축에 별 바퀴 B 를 작은 허브가 빔 쪽을 보게 끼우고, 앞에 부시(연회색)를 끼워요. 오목한 옆면 하나가 A 쪽(왼쪽)을 보게 하고, 볼록한 a~b 옆면(홈 사이가 둥글게 부푼 곳)은 그 바로 위(왼쪽 위)에 오게 맞춰요.',
         add=[printed('B'), L.along('bush', (D, _y(N.Y_BBUSH), 0), '+y')]),
    dict(text='손가락 바퀴 A 의 손가락 끝 구멍에 핀(검정)을 꽂아 잠금 원판 쪽(뒤)으로 나오게 하고, A 를 작은 허브가 빔 쪽을 보게 왼쪽(빔 2번) 축에 끼워요. '
              '잠금 원판이 B 와 같은 높이에 오고, B 의 오목한 옆면이 A 의 원판에 기대요.',
         add=[printed('A'), L.along('pin', (PX, N.Y_FING[1], PZ), '+y')]),
    dict(text='왼쪽 축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 돌리면 A 가 한 바퀴 돌 때마다 핀이 B 의 홈을 밀어 B 가 한 칸(72°)씩 돌고, '
              '볼록한 옆면이 A 의 원판에 걸리면 더 돌지 않아요.',
         add=[L.along('gear12', (0, _y(N.Y_G12), 0), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
