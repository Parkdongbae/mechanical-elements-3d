# -*- coding: utf-8 -*-
"""050 유니버설 조인트 (1) — 그림으로 보는 조립 단계. 치수·자리는 items/n050.py 를 그대로 읽는다.

좌표: 눕힌 11×15 틀(긴 변이 x 0~112, 짧은 변이 y 0~80), 틀 윗면 z 0. 왼변·오른변 7~9번 위에 3칸 빔을 눕히고 그 위에 기운 받침.
모든 축 높이 z 22(N.ZA). 그림 속 조인트 자세 = 입력축 각 PHI."""
import numpy as np

import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n050 as N

NO = 50
VIEW = dict(az=25, el=40)
PHI = 20.0

F = N.FRAME
ZA, FT = N.ZA, N.FT
U1 = (N.U1[0], N.U1[1], 0.0)
U2 = (N.U2[0], N.U2[1], 0.0)
J1 = np.array((N.J1[0], N.J1[1], ZA))
J2 = np.array((N.J2[0], N.J2[1], ZA))


def _yoke_R(out, pin):
    ez = -N._unit(out)
    ex = N._unit(pin)
    return np.column_stack([ex, np.cross(ez, ex), ez])


def _poses():
    """(갈래 넷의 (R, J), 가운데 토막 둘의 (R, J)) — n050.joint_solids 와 같은 자세"""
    p_in, q1, q2, p_out = N.pins(PHI)
    x = np.array((1.0, 0, 0))
    yokes = [(_yoke_R(U1, p_in), J1), (_yoke_R(x, q1), J1), (_yoke_R(-x, q2), J2), (_yoke_R(U2, p_out), J2)]
    sp = []
    for J, p, q in ((J1, p_in, q1), (J2, q2, p_out)):
        ex, ey = N._unit(p), N._unit(q)
        sp.append((np.column_stack([ex, ey, np.cross(ex, ey)]), J))
    return yokes, sp


YOKES, SPIDERS = _poses()


def _yoke0():
    R, J = YOKES[0]
    return CM.yoke().translate((0, 0, -N.ZC)).transform(CM.mat(R.tolist(), tuple(J)))


def _spider0():
    R, J = SPIDERS[0]
    return CM.spider().translate((0, 0, -CM.SP_TH / 2)).transform(CM.mat(R.tolist(), tuple(J)))


def _again(name, poses, k):
    """같은 출력 부품을 k 번째 자세로(첫째 자세에서 돌려 옮김)"""
    R0, J0 = poses[0]
    Rk, Jk = poses[k]
    return printed(name, shift=tuple(Jk - J0), turn_to=Rk @ R0.T, about=tuple(J0))


PRINTS = {
    'blockL': dict(dat='mm507-050-tilt-block-left.dat', title='MM507 050 Tilt Block Left (printed)', stl='050-tilt-block-left.stl',
                   label='기운 받침 왼쪽', icon='lego/print-050-tilt-block-left.svg', make=lambda: mesh_of(N.block_world(1))),
    'blockR': dict(dat='mm507-050-tilt-block-right.dat', title='MM507 050 Tilt Block Right (printed)', stl='050-tilt-block-right.stl',
                   label='기운 받침 오른쪽', icon='lego/print-050-tilt-block-right.svg', make=lambda: mesh_of(N.block_world(2))),
    'yoke': dict(dat='mm507-050-907-yoke.dat', title='MM507 050 907 U-joint Yoke (printed)', stl='907-ujoint.stl',
                 label='907 갈래', icon='lego/print-907-ujoint.svg', make=lambda: mesh_of(_yoke0())),
    'spider': dict(dat='mm507-050-907-spider.dat', title='MM507 050 907 U-joint Cross (printed)', stl='907-ujoint.stl',
                   label='907 가운데 토막', icon='lego/print-907-ujoint.svg', make=lambda: mesh_of(_spider0())),
}


def _s(J, U, s):
    return np.asarray(J) + np.asarray(U) * s


def _shaft(J, U):
    a = _s(J, U, N.S_HUB0 + 0.2)
    return L.span('axle5', a, a + np.asarray(U) * 5 * N.STUD)


def _arm(J, U):
    c = _s(J, U, sum(N.S_ARM) / 2)
    return L.beam('beam2', c, c + (0, 0, N.STUD), hole=U)


def _hb(J, U):
    return L.along('half_bush', _s(J, U, sum(N.S_BUSH) / 2), U)


STEPS = [
    dict(text='11×15 틀(하늘색)을 바닥에 눕혀요. 왼변·오른변 구멍은 앞(가까운 쪽)부터 1~11번이고, 홀수 번만 위아래로 뚫려 있어요.',
         add=[L.frame(F)]),
    dict(text='3칸 빔(노랑)을 왼변 7~9번 위와 오른변 7~9번 위에 하나씩 눕혀요. 9번에는 핀(검정), 7번에는 3칸 핀(파랑)을 아래에서 꽂아 붙여요. '
              '3칸 핀은 빔 위로 한 칸 나와요.',
         add=[L.beam('beam3_yellow', (x, N.BEAM_Y[0], FT / 2), (x, N.BEAM_Y[1], FT / 2), hole='z') for x in (0.0, 112.0)]
             + [L.pin_at(F, sd, 9, '+z') for sd in ('왼변', '오른변')]
             + [L.pin_at(F, sd, 7, '+z', key='pin3', depth=FT) for sd in ('왼변', '오른변')]),
    dict(text='빔 가운데 구멍(8번 자리)에 핀(검정)을 꽂고, 기운 받침 왼쪽·오른쪽의 핀 구멍 둘을 3칸 핀과 핀에 끼워 빔 위에 얹어요. '
              '두 받침의 가로 구멍이 \'ㅅ\' 꼴로 틀 가운데를 향해요.',
         add=[L.along('pin', (x, N.BEAM_Y[0] + N.STUD, FT), '+z') for x in (0.0, 112.0)] + [printed('blockL'), printed('blockR')]),
    dict(text='5칸 축(연회색)에 2칸 빔(하늘색, 십자 구멍) → 반 부시(노랑)를 끼우고, 받침 바깥에서 가로 구멍에 꿰어요. 양쪽 다 해요. 2칸 빔은 위를 보게 해요.',
         add=[_shaft(J1, U1), _shaft(J2, U2), _arm(J1, U1), _arm(J2, U2), _hb(J1, U1), _hb(J2, U2)]),
    dict(text='받침 안쪽으로 나온 두 축 끝에 907 갈래를 하나씩 끼워요(허브의 십자 구멍).',
         add=[printed('yoke'), _again('yoke', YOKES, 3)], view=dict(zoom=1.3, dy=0.12)),
    dict(text='907 가운데 토막의 핀을 갈래 끝 홈으로 넣고 돌려 잠가요. 양쪽 다 해요.',
         add=[printed('spider'), _again('spider', SPIDERS, 1)], view=dict(zoom=1.3, dy=0.12)),
    dict(text='3칸 축(노랑)에 907 갈래 → 부시(연회색) → 907 갈래를 끼워 가운데 축을 만들고, 두 갈래를 양쪽 가운데 토막에 걸어 잠가요. '
              '두 갈래의 홈이 같은 쪽을 보게(나란히) 끼워야 해요.',
         add=[L.span('axle3', (N.XM - 12, N.YM, ZA), (N.XM + 12, N.YM, ZA)), L.along('bush', (N.XM, N.YM, ZA), '+x'),
              _again('yoke', YOKES, 1), _again('yoke', YOKES, 2)], view=dict(zoom=1.3, dy=0.12)),
    dict(text='왼쪽(입력) 2칸 빔의 둥근 구멍에 핀(검정)을 바깥으로 꽂아 손잡이로 써요. 오른쪽 2칸 빔은 바늘이에요. '
              '손잡이를 돌리면 가운데 축은 조금 앞서고 뒤처지며 돌지만, 바늘은 손잡이와 늘 같은 쪽을 가리켜요.',
         add=[L.span('pin', _s(J1, U1, N.S_ARM[1] - N.STUD) + (0, 0, N.STUD), _s(J1, U1, N.S_ARM[1] + N.STUD) + (0, 0, N.STUD))]),
]

AFTER = [N.GUIDE['steps'][-1]]
