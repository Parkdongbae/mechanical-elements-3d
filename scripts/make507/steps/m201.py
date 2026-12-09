# -*- coding: utf-8 -*-
"""201 불규칙 기어와 진동 팔 — 그림으로 보는 조립 단계. 치수·자리는 items/n201.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀(긴 변이 아래) y 0~8, 도르래 층 → L 빔 → 기어 층 → 손잡이 차례로 앞.
기어 축 O = 왼변 7번, 팔 받침 Q = 윗변 3번(둘 다 앞뒤로 뚫린 홀수 번), 발 핀 = 아랫변 2번·14번(위아래로 뚫린 옆 구멍).
그림 자세: 팔이 흔들리는 폭의 가운데쯤(N.pose())."""
import numpy as np

import ldraw as L
from ldraw import printed, mesh_of

import n201 as N

NO = 201
VIEW = dict(az=28, el=22)
F = N.FRAME
STUD = N.STUD
_, Q = N.pose()
PX, PZ, HX, HZ = Q["px"], Q["py"], Q["hx"], Q["hy"]
QX, QZ = N.QQ
H2X, H2Z = N.handle_xy()
ym = lambda y: sum(y) / 2

PRINTS = {
    'gear': dict(dat='mm507-201-irregular-gear.dat', title='MM507 201 Irregular Gear (printed)', stl='201-irregular-gear.stl',
                 label='불규칙(타원) 기어', icon='lego/print-201-irregular-gear.svg', make=lambda: mesh_of(N.gear_at())),
    'pbig': dict(dat='mm507-201-901-pulley-big.dat', title='MM507 201 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                 label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at('big'))),
    'psmall': dict(dat='mm507-201-901-pulley-small.dat', title='MM507 201 901 Small Pulley (printed)', stl='901-pulley-small.stl',
                   label='901 작은 도르래', icon='lego/print-901-pulley-small.svg', make=lambda: mesh_of(N.pulley_at('small'))),
}
MESH = [('gear12', 'gear')]

_arm = np.array([QX - PX, 0.0, QZ - PZ])          # L 빔 긴 쪽 끝(P) → 모서리(Q) = 제 +Z
_short = np.array([HX - QX, 0.0, HZ - QZ])        # 모서리 → 짧은 쪽 끝 = 제 +X

STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~15번, 왼변 구멍은 아래부터 1~11번이고, '
              '홀수 번만 앞뒤로 뚫려 있어요(짝수 번은 옆으로 뚫린 구멍). 아랫변 2번·14번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='3칸 축(노랑)을 윗변 3번 구멍(팔 받침 Q, 앞뒤로 뚫린 구멍)에 뒤에서 꽂고, 앞으로 나온 축에 901 큰 도르래를 끼워요.',
         add=[L.span('axle3', (QX, N.AX_Q[1], QZ), (QX, N.AX_Q[0], QZ)), printed('pbig')]),
    dict(text='L 빔(하양 3×5)의 모서리 구멍을 Q 축 앞 끝에 끼워요. 긴 쪽은 아래로, 짧은 쪽은 오른쪽을 보게 해요. L 빔은 축에서 자유롭게 돌아요.',
         add=[L.place('lbeam_white', (PX, ym(N.Y_ARM), PZ), z_to=_arm, y_to='+y', x_to=_short)]),
    dict(text='다른 3칸 축에 901 작은 도르래를 끼우고, 축을 L 빔 긴 쪽 끝 구멍에 뒤에서 꽂아요. 도르래가 L 빔 뒤에 와요.',
         add=[L.span('axle3', (PX, N.AX_P[1], PZ), (PX, N.AX_P[0], PZ)), printed('psmall')]),
    dict(text='앞으로 나온 축에 12이 기어(검정)를 끼우고, 노랑 고무줄을 두 도르래 홈에 걸어 벨트로 써요.',
         add=[L.along('gear12', (PX, ym(N.Y_GEAR), PZ), '+y'),
              L.band('band_yellow', [((QX, ym(N.Y_PUL), QZ), N.R_BIG), ((PX, ym(N.Y_PUL), PZ), N.R_SMALL)], normal='y')]),
    dict(text='5칸 축(연회색)을 왼변 7번 구멍(기어 축 O, 앞뒤로 뚫린 구멍)에 뒤에서 꽂고, 앞에 부시(연회색) 2개를 끼워 띄워요.',
         add=[L.span('axle5', (0, N.AX_O[1], 0), (0, N.AX_O[0], 0))] + [L.along('bush', (0, y, 0), '+y') for y in (-STUD / 2, -1.5 * STUD)]),
    dict(text='타원 기어를 5칸 축에 끼워 12이 기어와 맞물려요.',
         add=[printed('gear')]),
    dict(text='2칸 빔(하늘색)의 십자 구멍을 5칸 축 앞 끝에 끼우고, 둥근 구멍에 3칸 핀(파랑)을 꽂아 손잡이로 써요.',
         add=[L.beam('beam2', (0, ym(N.Y_B2), 0), (H2X, ym(N.Y_B2), H2Z), hole='y'),
              L.along("pin3", (H2X, N.Y_B2[0] - 4, H2Z), "+y")]),
    dict(text='L 빔 짧은 쪽 끝 구멍에 마찰 없는 핀(연회색)을 꽂고 3칸 빔(노랑, 막대 A)의 1번 구멍을 매달아요. '
              '손잡이를 시계 방향으로 고르게 돌리면 12이 기어가 밀려났다 돌아오며 팔이 고르지 않게 흔들리고, 막대 A 가 오르내려요.',
         add=[L.along('pin_free', (HX, N.Y_ARM[0], HZ), '+y'),
              L.beam('beam3_yellow', (HX, ym(N.Y_GEAR), HZ), (HX, ym(N.Y_GEAR), HZ - 2 * STUD), hole='y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
