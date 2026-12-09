# -*- coding: utf-8 -*-
"""223 부채꼴 기어 배열 — 그림으로 보는 조립 단계. 치수·자리는 items/n223.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀(짧은 변이 아래) y 0~8, 15칸 빔 y −8~0(x 0 = 틀 아랫변·윗변 7번),
부채꼴 네 층 y −8 ~ −39.2(뒤부터 주황·초록·파랑·빨강 짝), 손잡이·앞 부시 y −39.2 ~ −47.2.
그림 자세: 위 축 45°(주황 짝 U4–L1 이 물림)."""
import ldraw as L
from ldraw import printed, mesh_of

import n223 as N

NO = 223
VIEW = dict(az=30, el=20)
F = N.FRAME
TU, TL = N.pose_at(45.0)
UX, UZ = N.UP
LX, LZ = N.LO


def _p(nm):
    side, lay, z = N.SPEC[nm][:3]
    return dict(dat=f'mm507-223-sector-{nm.lower()}.dat', title=f'MM507 223 Sector {nm} (printed)', stl=f'223-sector-{nm.lower()}.stl',
                label=f'부채꼴 {nm}({N.COLOR[lay]} 짝)', icon=f'lego/print-223-sector-{nm.lower()}.svg',
                make=(lambda nm=nm: mesh_of(N.sector_at(nm, TU if N.SPEC[nm][0] == 'U' else TL))))


PRINTS = {nm: _p(nm) for nm in ('U1', 'U2', 'U3', 'U4', 'L1', 'L2', 'L3', 'L4')}
MESH = [(u, l) for u, l in N.PAIRS]        # 같은 층 짝은 이가 물림

STEPS = [
    dict(text='11×15 틀(하늘색)을 짧은 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 아랫변 7번과 윗변 7번 구멍(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '아랫변', 7, '-y'), L.pin_at(F, '윗변', 7, '-y')]),
    dict(text='15칸 빔(검정)을 세로로 대고 1번·15번 구멍을 두 핀에 끼워요. 빔 구멍은 아래부터 1~15번이에요.',
         add=[L.beam('beam15', (0, -4.0, -56.0), (0, -4.0, 56.0), hole='y')]),
    dict(text='7칸 축(노랑) 두 개를 틀 뒤 빈 곳에서 부시(연회색)에 꿰어 빔 12번 구멍(위 축)과 6번 구멍(아래 축)에 앞으로 꽂아요. 부시는 빔 뒤에 남아요. '
              '(그림은 뒤에서 본 모습)',
         add=[L.span('axle7', (x, N.AX7_Y[1], z), (x, N.AX7_Y[0], z)) for x, z in (N.UP, N.LO)]
             + [L.along('bush', (x, sum(N.BUSH_BACK_Y) / 2, z), '+y') for x, z in (N.UP, N.LO)],
         view=dict(az=210, el=20)),
    dict(text='주황 짝을 맨 뒤에 끼워요: 위 축에 U4, 아래 축에 L1. 모든 조각은 허브의 큰 홈이 오른쪽, 작은 홈이 위를 보게 해요(뽑을 때 바닥이던 면이 뒤).',
         add=[printed('U4'), printed('L1')]),
    dict(text='초록 짝을 그 앞에 끼워요: 위 축에 U3, 아래 축에 L3.',
         add=[printed('U3'), printed('L3')]),
    dict(text='파랑 짝을 그 앞에 끼워요: 위 축에 U2, 아래 축에 L2.',
         add=[printed('U2'), printed('L2')]),
    dict(text='빨강 짝을 맨 앞에 끼워요: 위 축에 U1, 아래 축에 L4.',
         add=[printed('U1'), printed('L4')]),
    dict(text='위 축 앞 끝에 20이 기어(황갈색) 손잡이, 아래 축 앞 끝에 부시(연회색)를 끼워요. 손잡이를 앞에서 볼 때 반시계로 고르게 돌리면 '
              '물리는 짝이 네 번 바뀌며 아래 축이 빨라졌다 느려졌다 해요.',
         add=[L.along('gear20', (UX, sum(N.FRONT_Y) / 2, UZ), '+y'), L.along('bush', (LX, sum(N.FRONT_Y) / 2, LZ), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
