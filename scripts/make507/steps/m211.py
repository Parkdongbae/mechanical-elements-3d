# -*- coding: utf-8 -*-
"""211 간헐 회전 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n211.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 5×7 틀(긴 변이 가로) y 0~8, 윗변 1번 = 피니언 축(x −32), 5번 = 바퀴 축(x 0, z 0).
출력 부품은 N.wheel_at·lockguide_at 자리(뽑을 때 윗면이 틀 쪽 — 거울 꼴로 뽑은 STL 을 돌려 끼움). 그림 자세 = 잠긴 자세."""
import ldraw as L
from ldraw import printed, mesh_of

import n211 as N

NO = 211
VIEW = dict(az=30, el=24)
F = N.FRAME
XP = N.X_P
TH, PH = N.lock_pose()
PX, PZ = N._pol(N.R_PIN, N.pin_ang() + TH)

PRINTS = {
    'wheel': dict(dat='mm507-211-wheel.dat', title='MM507 211 Intermittent Wheel (printed)', stl='211-wheel.stl',
                  label='이가 일부만 난 바퀴', icon='lego/print-211-wheel.svg', make=lambda: mesh_of(N.wheel_at(TH))),
    'lockguide': dict(dat='mm507-211-lock-guide.dat', title='MM507 211 Lock Plate and Guide (printed)', stl='211-lock-guide.stl',
                      label='자물쇠 판 + 안내 조각', icon='lego/print-211-lock-guide.svg', make=lambda: mesh_of(N.lockguide_at(PH))),
}
MESH = [('gear20', 'wheel')]          # 20이 기어 ↔ 바퀴 기어 층(이 물림은 n211 의 2D 검사로 봄)


def _y(a):
    return (a[0] + a[1]) / 2


STEPS = [
    dict(text='5×7 틀(검정)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이고, 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. '
              '아랫변 2번·6번에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='5칸 축(연회색) 두 개를 틀 윗변 1번과 5번 구멍(앞뒤로 뚫린 구멍)에 뒤에서 꽂고, 틀 뒤로 나온 끝에 부시(연회색)를 하나씩 끼워요. '
              '두 축 사이는 32 mm(4칸)예요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle5', (XP, N.AX_P[0], 0), (XP, N.AX_P[1], 0)), L.span('axle5', (0, N.AX_W[0], 0), (0, N.AX_W[1], 0)),
              L.along('bush', (XP, _y(N.Y_RBUSH), 0), '+y'), L.along('bush', (0, _y(N.Y_RBUSH), 0), '+y')],
         view=dict(az=212, el=24)),
    dict(text='왼쪽(1번) 축에 20이 기어(황갈색, 피니언)를 끼워 틀에 닿게 밀어요.',
         add=[L.along('gear20', (XP, _y(N.Y_G20), 0), '+y')]),
    dict(text='같은 축에 자물쇠 판 + 안내 조각을 자물쇠 판이 기어 쪽(안내 조각이 앞)을 보게 끼워요.',
         add=[printed('lockguide')], view=dict(zoom=1.15, dx=0.06)),
    dict(text='바퀴를 이가 난 층이 틀 쪽(20이 기어와 같은 높이)을 보게 오른쪽(5번) 축에 끼워요. 잠금 테가 자물쇠 판의 오목한 곳에 들어가게 피니언 축을 돌려 맞춰요.',
         add=[printed('wheel')]),
    dict(text='바퀴 자물쇠 층의 둥근 구멍에 핀(검정)을 앞에서 꽂아 반이 앞으로 나오게 해요. 이 핀이 안내 조각을 쳐서 피니언을 돌리기 시작해요.',
         add=[L.along('pin', (PX, -2 * N.T, PZ), '+y')]),
    dict(text='오른쪽 축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 앞에서 볼 때 반시계로 돌리면 바퀴의 이가 지나가는 동안 피니언이 꼭 한 바퀴 돌고, '
              '나머지 동안은 잠금 테가 자물쇠 판을 감싸 피니언이 쉬어요.',
         add=[L.along('gear12', (0, _y(N.Y_G12), 0), '+y')]),
]

AFTER = [N.GUIDE["steps"][-1]]
