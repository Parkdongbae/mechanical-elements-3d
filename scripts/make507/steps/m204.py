# -*- coding: utf-8 -*-
"""204 비스듬한 축의 구름 접촉 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계). 치수·자리는 items/n204.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 세로, z 앞 — 틀 뒷면 z 0) → 단계 좌표(x, y 안쪽, z 위)는 돌림 하나로 바꾼다:
  (x, y, z) → (x, −z, y)        그래서 그림 앞쪽(−y)이 롤러 쪽이다.
설계(n204): 세운 7×11 틀(짧은 변이 아래) 윗변 5번 = 아래 롤러 축, 윗변 1·3번 = 엇갈린 받침 핀,
아랫변 2·6번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 9칸 빔 둘을 앞뒤로 눕혀 발로 쓴다."""
import numpy as np

import holes as HO
import ldraw as L
from ldraw import printed, mesh_of

import n204 as N

NO = 204
VIEW = dict(az=-35, el=38)

MAT = [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]     # n204 좌표 → 단계 좌표
A3 = np.array([r[:3] for r in MAT], float)


def W(x, y, z):
    return (x, -z, y)


FS = HO.Frame('frame7x11', at=W(*N.FRAME.at), i='+x', j='+z')   # 세운 틀: 아랫변 = 아래, 구멍 축 y
S = N.STUD
X1, Y1 = N.P1
D2W = tuple(A3 @ np.asarray(N.D2))       # 위 축 방향(단계 좌표)

PRINTS = {
    'roller': dict(dat='mm507-204-roller.dat', title='MM507 204 Hyperboloid Roller (printed)', stl='204-roller.stl',
                   label='장구 모양 롤러(쌍곡면)', icon='lego/print-204-roller.svg', make=lambda: mesh_of(N.roller1_world().transform(MAT))),
    'block': dict(dat='mm507-204-skew-block.dat', title='MM507 204 Skew Bracket (printed)', stl='204-skew-block.stl',
                  label='엇갈린 받침(30° 기운 긴 홈)', icon='lego/print-204-skew-block.svg', make=lambda: mesh_of(N.block_world().transform(MAT))),
}
MESH = [('roller', 'roller')]


def _roller2():
    """위 롤러: 아래 롤러를 목 가운데에서 y 둘레로 30° 돌려 위 목 자리로 옮김(단계 좌표로 바꾼 돌림)"""
    b = np.radians(N.BETA)
    Ry = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
    c1, c2 = np.array(W(X1, Y1, N.ZC)), np.array(W(N.P2[0], N.P2[1], N.ZC))
    return printed('roller', shift=tuple(c2 - c1), turn_to=A3 @ Ry @ A3.T, about=tuple(c1))


def _low(key, z0, z1):
    return L.along(key, W(X1, Y1, (z0 + z1) / 2), '+y')


def _up(key, t0, t1):
    return L.along(key, W(*N.up_at((t0 + t1) / 2)), D2W)


LS, US = N.LOW_STACK, N.UP_STACK

STEPS = [
    dict(text='7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(FS)] + [L.pin_at(FS, '아랫변', n, '-z') for n in (2, 6)]),
    dict(text='9칸 빔(검정) 두 개를 앞뒤로 눕혀, 뒤에서 둘째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 넘어지지 않아요.',
         add=[L.beam('beam9', W(x, N.FOOT_Y, N.FOOT_Z[0]), W(x, N.FOOT_Y, N.FOOT_Z[1]), hole='z') for x in N.FOOT_X]),
    dict(text='윗변 1번·3번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(FS, '윗변', n, '-y') for n in (1, 3)], view=dict(zoom=1.5, dy=0.25)),
    dict(text='엇갈린 받침을 넓은 면이 틀 앞면에 닿게 대고, 두 핀 구멍을 나온 핀에 끼워요. 받침의 기운 긴 홈이 윗변보다 14 mm 위에 와요.',
         add=[printed('block')], view=dict(zoom=1.5, dy=0.25)),
    dict(text='11칸 축(노랑)에 12이 기어(검정, 손잡이)를 끼우고, 틀 뒤에서 윗변 5번(앞뒤로 뚫린 구멍)에 꽂아 앞으로 밀어요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle11', W(X1, Y1, N.AX1_Z[0]), W(X1, Y1, N.AX1_Z[1])), _low('gear12', *N.G12_Z)],
         view=dict(az=212, el=24)),
    dict(text='앞으로 나온 축에 부시(연회색) 2개 → 반 부시(노랑) 1개를 차례로 끼워 틀 앞에 붙여요.',
         add=[_low(k, z0, z1) for k, z0, z1 in LS[:3]]),
    dict(text='아래 롤러를 축에 끼워 반 부시에 닿게 하고, 앞에 반 부시(노랑)를 끼워 막아요.',
         add=[printed('roller'), _low(*LS[3])]),
    dict(text='다른 11칸 축에 부시(연회색)를 끼우고, 받침 뒤에서 기운 긴 홈에 꽂아 앞으로 밀어요. 축이 위에서 보아 30° 비스듬히 앞으로 나와요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle11', W(*N.up_at(N.AX2_T[0])), W(*N.up_at(N.AX2_T[1]))), _up(*US[0])],
         view=dict(az=212, el=24)),
    dict(text='비스듬한 축에 부시(연회색) → 위 롤러 → 반 부시(노랑)를 끼워요. 위 롤러가 제 무게로 내려앉아 아래 롤러에 곧은 선 하나로 닿아요. '
              '손잡이를 돌리면 위 롤러가 반대 방향으로 같은 빠르기로 돌아요.',
         add=[_up(*US[1]), _roller2(), _up(*US[2])]),
]

AFTER = [N.GUIDE['steps'][-1]]
