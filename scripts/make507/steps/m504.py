# -*- coding: utf-8 -*-
"""504 퍼거슨의 역설 기어 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n504.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤(앞 = −y), z 위, 출력 바퀴는 N.gear_at 자리, 팔 0° = 오른쪽).

설계(n504): 세운 11×15 틀(짧은 변이 가로, 구멍 축 y, 앞면 y 0). 윗변 5·7번(앞뒤로 뚫린 구멍)에 3칸 핀 → 3칸 빔 받침 → 고정 바퀴 A.
윗변 6번은 위아래로 뚫린 옆 구멍이라 가운데 6칸 축은 받침 빔 가운데 구멍에서 시작한다(뒤 끝이 틀 앞면에 닿음).
발: 아랫변 2·10번 옆 구멍에 핀을 아래로, 7칸 빔 둘을 앞뒤로 눕힘."""
import ldraw as L
from ldraw import printed, mesh_of

import n504 as N

NO = 504
VIEW = dict(az=30, el=24)

F = N.FRAME
OX, OZ = N.O
MX, NX = OX + N.AD, OX + 2 * N.AD
MESH = [('A', 'B'), ('B', 'E'), ('B', 'F'), ('B', 'G')]

_LAB = {'A': 'A 20이(고정, 핀 구멍 둘)', 'B': 'B 20이(세 층 두께)', 'E': 'E 21이(전위 −0.45)', 'F': 'F 20이', 'G': 'G 19이(전위 +0.54)'}
_STL = {'A': '504-gear-A20-fixed', 'B': '504-gear-B20-thick', 'E': '504-gear-E21', 'F': '504-gear-F20', 'G': '504-gear-G19'}


def _p(k):
    return dict(dat=f'mm507-504-gear-{k.lower()}.dat', title=f'MM507 504 Gear {k} (printed)', stl=f'{_STL[k]}.stl',
                label=_LAB[k], icon=f'lego/print-{_STL[k]}.svg', make=lambda: mesh_of(N.gear_at(k)))


PRINTS = {k: _p(k) for k in 'ABEFG'}


def _bush(a, b):
    return L.along('bush', (OX, (a + b) / 2, OZ), '+y')


STEPS = [
    dict(text='11×15 틀(하늘색)을 짧은 변이 가로가 되게 세워요. 윗변·아랫변 구멍은 왼쪽부터 1~11번이고, 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=4.0) for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 윗변 5번·7번 구멍(앞뒤로 뚫린 구멍)에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 하고, 3칸 빔(노랑, 받침)의 1번·3번 구멍을 두 핀에 끼워요. '
              '윗변 6번은 옆 구멍이라 쓰지 않아요.',
         add=[L.pin_at(F, '윗변', n, '-y', key='pin3', depth=8.0) for n in (5, 7)]
             + [L.beam('beam3_yellow', (OX - 8, sum(N.SP_Y) / 2, OZ), (OX + 8, sum(N.SP_Y) / 2, OZ), hole='y')]),
    dict(text='고정 바퀴 A 의 핀 구멍 둘을 앞으로 나온 두 3칸 핀 끝에 눌러 끼워요. A 가운데 구멍이 받침 빔 가운데 구멍과 맞아요.',
         add=[printed('A')], view=dict(zoom=1.8, dy=0.3)),
    dict(text='6칸 축(빨강)을 앞에서 A 가운데 구멍 → 받침 빔 가운데 구멍으로 끝이 틀 앞면에 닿을 때까지 꽂고, A 앞에 부시(연회색) 2개를 끼워요.',
         add=[L.span('axle6', (OX, N.AX6[0], OZ), (OX, N.AX6[1], OZ))] + [_bush(*b) for b in N.BUSHES[:2]],
         view=dict(zoom=1.8, dy=0.3)),
    dict(text='9칸 빔(검정, 팔)의 1번 구멍(왼쪽 끝)을 가운데 축에 끼워 부시 앞에 대요. 팔 구멍은 가운데 축 쪽부터 1~9번이에요.',
         add=[L.beam('beam9', (OX, sum(N.ARM_Y) / 2, OZ), (OX + 8 * 8, sum(N.ARM_Y) / 2, OZ), hole='y')]),
    dict(text='B(두꺼운 바퀴)를 팔 뒤에 넣어 A 와 물리고, 4칸 축(검정)을 팔 5번 구멍으로 앞에서 꽂아 B 의 십자 구멍에 끼워요.',
         add=[printed('B'), L.span('axle4', (MX, N.AX4[0], OZ), (MX, N.AX4[1], OZ))]),
    dict(text='G(19이, 십자 구멍) → F(20이) → E(21이)를 뒤에서부터 겹쳐 팔 9번 구멍 뒤에 넣고 셋 다 B 와 물려요. '
              '4칸 축(검정)을 팔 9번 구멍으로 앞에서 꽂아 E·F 를 지나 G 의 십자 구멍에 끼워요.',
         add=[printed('G'), printed('F'), printed('E'), L.span('axle4', (NX, N.AX4[0], OZ), (NX, N.AX4[1], OZ))]),
    dict(text='가운데 축 앞 끝에 부시(연회색)를 끼우고, 팔 8번 구멍에 3칸 핀(파랑)을 꽂아 두 칸이 앞으로 나오게 해 손잡이로 써요. '
              '세 바퀴의 세모 창을 같은 쪽으로 맞추고 손잡이로 팔을 돌리면, F 는 늘 같은 쪽을 보고 E 는 팔과 같은 쪽으로, G 는 반대쪽으로 아주 조금씩 돌아요.',
         add=[_bush(*N.BUSHES[2]), L.along('pin3', (OX + 7 * 8, sum(N.HANDLE) / 2, OZ), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
