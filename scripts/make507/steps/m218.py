# -*- coding: utf-8 -*-
"""218 걸쇠와 홈 바퀴 — 그림으로 보는 조립 단계. 치수·자리는 items/n218.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위(그림의 (x, y) = 3D 의 (x, z)). 세운 7×11 틀(짧은 변이 아래) y 0~8, 구멍 x 0~48·z 0~80.
롤러 축 H = 윗변 5번(32, 80), 캠 축 K = 틀 뒤 L 빔(왼변 7번·9번에 핀) 짧은 팔 가운데 구멍(8, 72).
층(뒤 → 앞): L 빔 y 8~16 → 틀 → F·걸쇠 → 7칸 빔 지레 → 기둥·돌기 층(3칸 핀 두 개의 긴 쪽) → 캠(홈이 뒤) → 12이 기어 손잡이.
그림 자세: 캠 270°(걸쇠가 홈에 걸려 F 를 앞으로 미는 중)."""
import ldraw as L
from ldraw import printed, mesh_of

import n218 as N

NO = 218
VIEW = dict(az=28, el=22)
F = N.FRAME
ROW = N.show_row()
U, LR, BETA, PHI = ROW[0], ROW[1], ROW[2], ROW[3]
HX, HZ = N.H
KX, KZ = N.K
HS = N.lever_holes(U)
A, E = HS[0], HS[5]
KNX, KNZ = N.knob_world(LR, BETA)

PRINTS = {
    'cam': dict(dat='mm507-218-heart-cam-lug.dat', title='MM507 218 Heart Cam with Lug (printed)', stl='218-heart-cam-lug.stl',
                label='하트 홈 캠(돌기·기둥 달림)', icon='lego/print-218-heart-cam-lug.svg', make=lambda: mesh_of(N.cam_at(U))),
    'wheel': dict(dat='mm507-218-notch-wheel.dat', title='MM507 218 Notch Wheel F (printed)', stl='218-notch-wheel.stl',
                  label='홈 바퀴 F(홈 8개)', icon='lego/print-218-notch-wheel.svg', make=lambda: mesh_of(N.wheel_at(PHI))),
    'catch': dict(dat='mm507-218-catch.dat', title='MM507 218 Catch G (printed)', stl='218-catch.stl',
                  label='걸쇠 G', icon='lego/print-218-catch.svg', make=lambda: mesh_of(N.catch_at(LR, BETA))),
}
MESH = [('catch', 'wheel')]                         # 갈고리가 F 의 홈에 걸림
HOOK = [('스터드 핀', 'cam'), ('돌출부 핀', 'cam')]    # 스터드는 홈 속, 돌출부 핀은 돌기 옆을 지남

STEPS = [
    dict(text='7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~7번, 왼변 구멍은 아래부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='왼변 7번·9번 구멍(앞뒤로 뚫린 구멍)에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '왼변', n, '+y') for n in N.LB_PIN_N], view=dict(az=208, el=22)),
    dict(text='L 빔 3×5(하양)를 틀 뒤에 대고, 모서리에서 둘째·넷째 구멍을 두 핀에 끼워요. 긴 팔이 왼변을 따라 아래로, 짧은 팔이 틀 안쪽(앞에서 보아 오른쪽)으로 가요. '
              '짧은 팔 가운데 구멍이 캠 축 K 예요. (그림은 뒤에서 본 모습)',
         add=[L.place('lbeam_white', (N.LB_CORNER[0], sum(N.Y_LB) / 2, N.LB_CORNER[1] - 4 * 8), z_to='+z', y_to='+y')],
         view=dict(az=208, el=22)),
    dict(text='3칸 축(노랑)을 틀 뒤에서 윗변 5번 구멍(롤러 축 H)에 꽂고, 앞으로 나온 축에 홈 바퀴 F 를 끼워 틀 앞면에 대요.',
         add=[L.span('axle3', (HX, N.AX3_Y[1], HZ), (HX, N.AX3_Y[0], HZ)), printed('wheel')]),
    dict(text='걸쇠 G 의 돌출부 구멍에 3칸 핀(파랑)을 긴 쪽이 앞으로 나오게 꽂고, 걸쇠 갈고리를 F 의 맨 위쪽 홈에 얹어요.',
         add=[printed('catch'), L.tag(L.span('pin3', (KNX, -24.0, KNZ), (KNX, 0.0, KNZ)), '돌출부 핀')],
         view=dict(zoom=1.4, dx=-0.1, dy=0.15)),
    dict(text='7칸 빔(하늘색, 지레)의 3번 구멍을 롤러 축 H 에 끼워 걸쇠 앞에 대고, 빔 6번 구멍과 걸쇠 눈을 마찰 없는 핀(연회색)으로 이어요.',
         add=[L.beam('beam7', (A[0], sum(N.Y_LEV) / 2, A[1]), (HS[6][0], sum(N.Y_LEV) / 2, HS[6][1]), hole='y'),
              L.along('pin_free', (E[0], -8.0, E[1]), '+y')]),
    dict(text='지레 1번 구멍에 3칸 핀(파랑)을 긴 쪽이 앞으로 나오게 꽂아요. 이 핀이 스터드 A 예요.',
         add=[L.tag(L.span('pin3', (A[0], N.Y_LEV[1] - 3 * 8, A[1]), (A[0], N.Y_LEV[1], A[1])), '스터드 핀')],
         view=dict(zoom=1.4, dx=0.1, dy=0.0)),
    dict(text='7칸 축(노랑)을 틀 뒤에서 L 빔의 K 구멍에 꽂아 틀 안쪽 빈 곳으로 앞으로 내밀고, 부시(연회색) 2개를 틀 앞면까지 끼워요.',
         add=[L.span('axle7', (KX, N.AX7_Y[1], KZ), (KX, N.AX7_Y[0], KZ))]
             + [L.along('bush', (KX, (a + b) / 2, KZ), '+y') for a, b in N.Y_BUSH]),
    dict(text='캠을 홈·돌기·기둥이 뒤를 보게 7칸 축에 끼우면서 스터드 A 를 홈에 넣어요. 돌기는 걸쇠 돌출부 핀 옆으로 지나가요.',
         add=[printed('cam')]),
    dict(text='7칸 축 앞 끝에 12이 기어(검정) 손잡이를 끼워요. 틀을 잡고 앞에서 보아 반시계로 손잡이를 천천히 돌리면 지레가 흔들리고, '
              '걸쇠가 F 를 한 바퀴에 홈 한 칸씩 앞으로 돌려요.',
         add=[L.along('gear12', (KX, sum(N.Y_KNOB) / 2, KZ), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
