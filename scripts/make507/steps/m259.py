# -*- coding: utf-8 -*-
"""259 톱니 V홈 풀리 — 그림으로 보는 조립 단계. 치수·자리는 items/n259.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 5×7 틀 [y 0, 8](긴 변이 x), 큰 풀리 축 = 윗변 1번, 구동 축 = 윗변 7번,
발 = 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 아래로 꽂은 핀 + 앞뒤로 눕힌 7칸 빔."""
import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n259 as N

NO = 259
VIEW = dict(az=-32, el=24)
F = N.FRAME
BX, BZ = N.BIG
SX, SZ = N.SMALL

# 제 z(풀리 축)가 −y 를 보게: 제 (x, y, z) → (x, −z, y)  /  +y 를 보게: (x, z, −y)
TO_FRONT = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]
TO_BACK = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]


def _half_a():
    """반쪽 A: 바깥 면(제 z 0)이 틀 쪽(y −4), 톱니 비탈(제 z 4.2)이 앞"""
    return N.half_solid().transform(CM.mat(TO_FRONT, (BX, N.Y_P1[1], BZ)))


def _half_b():
    """반쪽 B: 뒤집어서 톱니 비탈이 뒤(반쪽 A 쪽), 바깥 면이 앞"""
    return N.half_solid().transform(CM.mat(TO_BACK, (BX, N.Y_P2[0], BZ)))


def _small():
    return CM.pulley("small").transform(CM.mat(TO_FRONT, (SX, N.Y_SP[1], SZ)))


PRINTS = {
    'ha': dict(dat='mm507-259-notched-v-half-a.dat', title='MM507 259 Notched V Pulley Half A (printed)',
               stl='259-notched-v-half.stl', label='톱니 V홈 풀리 반쪽', icon='lego/print-259-notched-v-half.svg',
               make=lambda: mesh_of(_half_a())),
    'hb': dict(dat='mm507-259-notched-v-half-b.dat', title='MM507 259 Notched V Pulley Half B (printed)',
               stl='259-notched-v-half.stl', label='톱니 V홈 풀리 반쪽', icon='lego/print-259-notched-v-half.svg',
               make=lambda: mesh_of(_half_b())),
    'sp': dict(dat='mm507-259-901-pulley-small.dat', title='MM507 259 901 Small Pulley (printed)',
               stl='901-pulley-small.stl', label='901 작은 도르래', icon='lego/print-901-pulley-small.svg',
               make=lambda: mesh_of(_small())),
}


def _ymid(r):
    return (r[0] + r[1]) / 2


YB = (N.Y_P1[0] + _ymid(N.Y_SP)) / 2      # 고무줄 면(큰 풀리 V 가운데 면과 작은 도르래 홈 가운데의 평균)

STEPS = [
    dict(text='5×7 틀(검정)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아요. 핀의 반은 밑으로 나와 있어요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 가운데(4번) 구멍을 두 핀에 끼워 발로 써요. 틀이 앞뒤로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='4칸 축(검정)을 뒤에서 윗변 1번(모서리 구멍)에 꽂고, 앞으로 나온 축에 반 부시(노랑)를 끼워요.',
         add=[L.span('axle4', (BX, N.AX4[1], BZ), (BX, N.AX4[0], BZ)), L.along('half_bush', (BX, _ymid(N.Y_HB), BZ), '+y')]),
    dict(text='큰 풀리 반쪽 하나를 톱니 비탈(잔 이랑이 새겨진 비탈)이 앞을 보게 축에 끼워 반 부시에 대요.',
         add=[printed('ha')], view=dict(zoom=1.3, dx=-0.12)),
    dict(text='다른 반쪽은 뒤집어 톱니 비탈이 뒤를 보게 끼워 두 비탈이 마주 보게 하고(V홈), 부시(연회색)로 꼭 맞대 조여요.',
         add=[printed('hb'), L.along('bush', (BX, _ymid(N.Y_BUSH_B), BZ), '+y')], view=dict(zoom=1.3, dx=-0.12)),
    dict(text='5칸 축(연회색)에 20이 기어(황갈색, 손잡이)를 끼우고 뒤에서 윗변 7번에 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle5', (SX, N.AX5[1], SZ), (SX, N.AX5[0], SZ)), L.along('gear20', (SX, _ymid(N.Y_KNOB), SZ), '+y')],
         view=dict(az=148, el=24)),
    dict(text='앞으로 나온 5칸 축에 반 부시(노랑) → 901 작은 도르래 → 부시(연회색) 차례로 끼워요.',
         add=[L.along('half_bush', (SX, _ymid(N.Y_HB), SZ), '+y'), printed('sp'), L.along('bush', (SX, _ymid(N.Y_BUSH_S), SZ), '+y')]),
    dict(text='노랑 고무줄을 두 풀리의 홈에 걸어요. 손잡이를 돌리면 고무줄이 큰 풀리 V홈의 톱니 끝에 걸려 큰 풀리가 천천히 같은 쪽으로 돌아요.',
         add=[L.band('band_yellow', [((BX, YB, BZ), N.band_center_big(True) - N.BAND_R), ((SX, YB, SZ), N.band_center_small() - N.BAND_R)],
                     normal='y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
