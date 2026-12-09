# -*- coding: utf-8 -*-
"""217 하트 캠 홈 — 그림으로 보는 조립 단계. 치수·자리는 items/n217.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위(그림의 (x, y) = 3D 의 (x, z)). 세운 7×11 틀(긴 변이 아래) y 0~8, 구멍 x 0~80·z 0~48.
지레 받침점 H = 윗변 1번(0, 48), 캠 축 K = 윗변 5번·7번에 핀으로 단 L 빔 짧은 팔 가운데 구멍(24, 56).
층(뒤 → 앞): 틀(캠 축 뒤 부시는 틀 윗변 위) → 지레·L 빔 y −8~0 → 캠(홈이 뒤) → 앞 부시 → 12이 기어 손잡이.
그림 자세: 스터드가 C(캠 90°)."""
import ldraw as L
from ldraw import printed, mesh_of

import n217 as N

NO = 217
VIEW = dict(az=28, el=22)
F = N.FRAME
U = 90
HX, HZ = N.H_PIV
KX, KZ = N.K_CAM
SX, SZ = N.stud(U)

PRINTS = {
    'cam': dict(dat='mm507-217-heart-groove-cam.dat', title='MM507 217 Heart Groove Cam (printed)', stl='217-heart-groove-cam.stl',
                label='하트 홈 캠', icon='lego/print-217-heart-groove-cam.svg', make=lambda: mesh_of(N.cam_at(U))),
}
HOOK = [('pin', 'cam')]          # 스터드 핀이 캠 홈 속을 미끄러짐

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='윗변 5번·7번 구멍(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '윗변', n, '-y') for n in N.LB_PIN_N]),
    dict(text='L 빔 3×5(하양)의 긴 팔 둘째·넷째 구멍을 두 핀에 끼워요. 모서리가 윗변 4번 앞에 오고, 짧은 팔이 틀 위로 서요. 짧은 팔 가운데 구멍이 캠 축 K 예요.',
         add=[L.place('lbeam_white', (N.LB_END[0], -4.0, N.LB_END[1]), z_to='-x', y_to='+y')]),
    dict(text='3칸 빔(노랑, 지레)의 1번 구멍을 마찰 없는 핀(연회색)으로 틀 윗변 1번(왼쪽 위 모서리) 구멍에 달아요. 이 구멍이 지레 받침점 H 예요.',
         add=[L.along('pin_free', (HX, 0.0, HZ), '+y'), L.beam('beam3_yellow', (HX, -4.0, HZ), (SX, -4.0, SZ), hole='y')]),
    dict(text='지레 3번 구멍에 핀(검정)을 앞으로 반 나오게 꽂아요. 이 핀이 스터드 A 예요.',
         add=[L.along('pin', (SX, -8.0, SZ), '+y')], view=dict(zoom=1.4, dx=-0.15, dy=0.1)),
    dict(text='6칸 축(빨강)을 뒤에서 부시(연회색) → L 빔 K 구멍 순으로 앞으로 꽂아요. 부시는 틀 윗변 위, L 빔 뒤에 있어요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle6', (KX, N.AX6_Y[1], KZ), (KX, N.AX6_Y[0], KZ)), L.along('bush', (KX, sum(N.Y_BUSH_B) / 2, KZ), '+y')],
         view=dict(az=208, el=22)),
    dict(text='하트 홈 캠을 홈이 뒤(틀 쪽)를 보게 6칸 축에 끼우면서 스터드 A 를 홈에 넣어요.',
         add=[printed('cam')]),
    dict(text='캠 앞에 부시(연회색)와 12이 기어(검정) 손잡이를 끼워요. 앞에서 보아 반시계로 손잡이를 고르게 돌리면 홈이 스터드를 밀고 당겨 지레가 흔들려요.',
         add=[L.along('bush', (KX, sum(N.Y_BUSH_F) / 2, KZ), '+y'), L.along('gear12', (KX, sum(N.Y_KNOB) / 2, KZ), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
