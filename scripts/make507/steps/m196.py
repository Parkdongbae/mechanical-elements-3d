# -*- coding: utf-8 -*-
"""196 흔들리는 팔의 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n196.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀(긴 변이 아래) y 0~8, B 축 = 아랫변 5번(0, 0), 팔 받침 = 오른변 3번(80, 16).
발: 아랫변 2번·14번(위아래로 뚫린 옆 구멍)에 3칸 핀을 아래로, 받침 3칸 빔 + 7칸 빔을 앞뒤로 눕힘.
그림 자세: A 의 둥근 덩이가 B 에 얹혀 팔이 수평."""
import math

import numpy as np
from shapely import affinity
from shapely.geometry import Point

import ldraw as L
from ldraw import printed, mesh_of

import n196 as N

NO = 196
VIEW = dict(az=30, el=24)
F = N.FRAME
STUD = N.STUD

MO = N.motion()
I0 = int(np.argmin(MO["D"]))                     # 팔 수평
AX, AY = MO["ax"][I0], MO["ay"][I0]
_mk = affinity.translate(affinity.rotate(Point(*N._shape(N.lobe_d(), 64)[1]), MO["beta"][I0], origin=(0, 0), use_radians=True), AX, AY)
MX, MZ = _mk.x, _mk.y
TH = math.radians(200.0)                          # 손잡이 팔 방향(왼쪽 조금 아래)
HX, HZ = STUD * math.cos(TH), STUD * math.sin(TH)
mid = lambda a: (a[0] + a[1]) / 2

PRINTS = {
    'a': dict(dat='mm507-196-peanut-gear.dat', title='MM507 196 Peanut Gear A (printed)', stl='196-peanut-gear.stl',
              label='땅콩꼴 바퀴 A', icon='lego/print-196-peanut-gear.svg', make=lambda: mesh_of(N.a_at(I0))),
}
MESH = [('gear12', 'a')]

STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~15번, 오른변 구멍은 아래부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·14번(위아래로 뚫린 옆 구멍)에 3칸 핀(파랑)을 아래에서 꽂아 두 칸이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', key='pin3', depth=F.hole('아랫변', n)[2] - mid(N.FOOT_PIN)) for n in N.FOOT_N]),
    dict(text='3칸 빔(노랑) 두 개를 앞뒤로 눕혀 아래로 나온 핀에 가운데 구멍을 끼우고, 그 밑에 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 끼워 발로 써요. '
              '발이 앞으로 길게 나와 틀이 넘어지지 않고, 손잡이가 바닥에 닿지 않게 한 칸 높아져요.',
         add=[L.beam('beam3_yellow', (x, N.SP_Y[0], mid(N.SP_Z)), (x, N.SP_Y[1], mid(N.SP_Z)), hole='z') for x in N.FOOT_X]
             + [L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='5칸 축(연회색)에 부시(연회색)를 끼우고 아랫변 5번 구멍에 뒤에서 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle5', (0, N.AX_B[0], 0), (0, N.AX_B[1], 0)), L.along('bush', (0, mid(N.Y_BB), 0), '+y')],
         view=dict(az=210, el=24)),
    dict(text='앞으로 나온 축에 부시 → 12이 기어(검정, 피니언 B) 차례로 끼워요.',
         add=[L.along('bush', (0, mid(N.Y_BF), 0), '+y'), L.along('gear12', (0, mid(N.Y_G), 0), '+y')], view=dict(zoom=1.4, dx=0.15)),
    dict(text='축 앞 끝에 2칸 빔(하늘색)의 십자 구멍을 끼우고, 둥근 구멍에 3칸 핀(파랑)을 꽂아 손잡이로 써요.',
         add=[L.beam('beam2', (0, mid(N.Y_CR), 0), (HX, mid(N.Y_CR), HZ), hole='y'), L.along('pin3', (HX, mid(N.Y_H), HZ), '-y')],
         view=dict(zoom=1.4, dx=0.15)),
    dict(text='11칸 빔(자홍, 흔들 팔)의 11번 구멍을 틀 오른변 3번 구멍에 마찰 없는 핀(연회색)으로 붙여요. 팔이 받침점에서 자유롭게 흔들려요.',
         add=[L.pin_at(F, '오른변', 3, '-y', key='pin_free'), L.beam('beam11', (AX, mid(N.Y_ARM), AY), (N.PV[0], mid(N.Y_ARM), N.PV[1]), hole='y')]),
    dict(text='4칸 축(검정)에 부시를 끼우고, 틀 빈칸으로 손을 넣어 팔의 1번 구멍에 뒤에서 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle4', (AX, N.AX_A[0], AY), (AX, N.AX_A[1], AY)), L.along('bush', (AX, mid(N.Y_AB), AY), '+y')],
         view=dict(az=210, el=24)),
    dict(text='앞으로 나온 축에 땅콩꼴 바퀴 A 를 십자 구멍(둥근 덩이 쪽)으로 끼우고 부시로 막아요. 둥근 덩이가 B 위에 얹혀 팔이 수평이 돼요.',
         add=[printed('a'), L.along('bush', (AX, mid(N.Y_AF), AY), '+y')], view=dict(zoom=1.3)),
    dict(text='A 의 둥근 구멍에 마찰 없는 핀(연회색)을 꽂아 표시로 써요. 손잡이로 B 를 고르게 돌리면 A 가 B 위를 구르며 돌고, '
              '길쭉한 덩이가 B 에 닿을 때 팔이 들렸다 내려와요.',
         add=[L.along('pin_free', (MX, mid(N.Y_MK), MZ), '-y')], view=dict(zoom=1.3)),
]

AFTER = [N.GUIDE['steps'][-1]]
