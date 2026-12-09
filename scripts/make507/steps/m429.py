# -*- coding: utf-8 -*-
"""429 홀리의 이중 타원 회전 기관 — 그림으로 보는 조립 단계. 치수·자리는 items/n429.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 왼쪽 기어 축 = (0, ·, 0), 오른쪽 = (40, ·, 0).
세운 7×11 틀(긴 변이 아래, y 0~8, 구멍 높이 z −32~16) → 11칸 빔 [−8, 0](1번·11번 = 틀 왼변·오른변 5번) → 기어 → 앞 부시·손잡이.
그림 자세: 왼쪽 기어의 긴 끝이 오른쪽을 봄(θ1 = 0), 오른쪽 기어의 긴 끝이 위를 봄(θ2 = 90°)."""
import ldraw as L
from ldraw import printed, mesh_of

import n429 as N

NO = 429
VIEW = dict(az=28, el=22)
F = N.FRAME
X0, X1 = N.AXLE_X
YG = (N.Y_GEAR[0] + N.Y_GEAR[1]) / 2
YF = (N.Y_FRONT[0] + N.Y_FRONT[1]) / 2
YR = (N.Y_REAR[0] + N.Y_REAR[1]) / 2

PRINTS = {
    'gear': dict(dat='mm507-429-oval-gear.dat', title='MM507 429 Oval Gear (printed)', stl='429-oval-gear.stl',
                 label='길쭉한(두 끝) 기어', icon='lego/print-429-oval-gear.svg',
                 make=lambda: mesh_of(N.gear_at(X0, 0.0))),
}

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~7번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 왼변 5번·오른변 5번 구멍(앞뒤로 뚫린 구멍)에 핀(검정)을 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '왼변', 5, '-y'), L.pin_at(F, '오른변', 5, '-y')]),
    dict(text='11칸 빔(자홍)을 가로로 대고 1번·11번 구멍을 두 핀에 끼워요. 빔 구멍은 왼쪽부터 1~11번이에요.',
         add=[L.beam('beam11', (N.BEAM_X[0], -N.FR_T / 2, 0), (N.BEAM_X[1], -N.FR_T / 2, 0), hole='y')]),
    dict(text='4칸 축(검정) 두 개에 부시(연회색)를 하나씩 끼우고, 틀 뒤 빈 곳에서 빔 4번·9번 구멍에 앞으로 꽂아요. 두 축 사이는 40 mm(5칸)예요. '
              '부시는 빔 뒤에 닿아 축이 앞으로 빠지지 않게 해요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle4', (x, N.AX4[0], 0), (x, N.AX4[1], 0)) for x in (X0, X1)]
             + [L.along('bush', (x, YR, 0), '+y') for x in (X0, X1)],
         view=dict(az=208, el=22)),
    dict(text='빔 4번 축(왼쪽)에 길쭉한 기어를 긴 끝이 오른쪽을 보게 끼워요.',
         add=[printed('gear')]),
    dict(text='빔 9번 축(오른쪽)에 다른 기어를 긴 끝이 위를 보게 끼워, 왼쪽 기어의 긴 끝(골)이 오른쪽 기어의 옆(이)에 물리게 해요.',
         add=[printed('gear', shift=(X1 - X0, 0, 0), turn_to=('y', 90), about=(X0, YG, 0))]),
    dict(text='오른쪽 축 앞에 부시(연회색), 왼쪽 축 앞에 12이 기어(검정) 손잡이를 끼워요. 앞뒤 부시가 축을 양쪽에서 잡아요. '
              '손잡이를 고르게 돌리면 오른쪽 기어가 반대로 돌면서 빨라졌다 느려졌다를 한 바퀴에 두 번 해요.',
         add=[L.along('bush', (X1, YF, 0), '+y'), L.along('gear12', (X0, YF, 0), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
