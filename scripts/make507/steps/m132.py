# -*- coding: utf-8 -*-
"""132 프레스의 비스듬한 막대 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계). 치수·자리는 items/n132.py 를 그대로 읽는다.

번호 파일 좌표 그대로(x 오른쪽, y 안쪽, z 위, 틀 밑면 z 0·윗면 7.8). 눕힌 7×11 틀은 긴 변이 x(앞 긴 변 = 아랫변 y 0).
설계(n132): 도는 원판 축 = 아랫변 5번, 안내 축 = 아랫변 1번·9번(모두 위아래로 뚫린 구멍). 그림은 쉬는 자세(비틀림 110°)."""
import numpy as np

import ldraw as L
from ldraw import printed, mesh_of

import n132 as N

NO = 132
VIEW = dict(az=-40, el=38)

F = N.FRAME
T = N.T
AX = N.AX
PHI = N.PHI_REST
HEAD, PLAT, BARS, PTS = N.pose(PHI)
FIT_SKIP = ['axle9']

PRINTS = {
    'head': dict(dat='mm507-132-head.dat', title='MM507 132 Turning Disc with Lever (printed)', stl='132-head.stl',
                 label='도는 원판 + 지레(위로 열린 컵 2개)', icon='lego/print-132-head.svg', make=lambda: mesh_of(HEAD)),
    'platen': dict(dat='mm507-132-platen.dat', title='MM507 132 Platen (printed)', stl='132-platen.stl',
                   label='누름판(컵 2개, 안내 구멍 2개)', icon='lego/print-132-platen.svg', make=lambda: mesh_of(PLAT)),
    'bar': dict(dat='mm507-132-ball-bar.dat', title='MM507 132 Ball-ended Bar (printed)', stl='132-ball-bar.stl',
                label='양 끝 공 막대', icon='lego/print-132-ball-bar.svg', make=lambda: mesh_of(BARS[0])),
}


def _frame_x(p0, p1):
    return N._frame_from_x(np.asarray(p1) - np.asarray(p0))


def _bar2():
    """둘째 공 막대: 첫째 막대를 그 자리(아래 공 가운데)에서 둘째 자리로 돌려 옮김"""
    (a0, a1), (b0, b1) = PTS
    R = _frame_x(b0, b1) @ _frame_x(a0, a1).T
    return printed('bar', shift=tuple(np.asarray(b0) - np.asarray(a0)), turn_to=R, about=tuple(a0))


LE = N.lever_end(PHI)

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 앞으로 오게 바닥에 눕혀요. 앞 긴 변(아랫변) 구멍은 왼쪽부터 1~11번이에요. '
              '홀수 번은 위아래로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요.',
         add=[L.frame(F)]),
    dict(text='3칸 축(노랑)을 아랫변 5번 구멍에 위에서 꽂아 축 아래 끝이 틀 밑면과 같게 하고, 반 부시(노랑)를 끼워 틀 위에 내려요.',
         add=[L.span('axle3', (*AX, 0.0), (*AX, 3 * 8.0)), L.along('half_bush', (*AX, T + N.HB / 2), '+z')]),
    dict(text='도는 원판을 컵이 위로, 지레가 틀 안쪽(왼쪽 뒤)을 보게 3칸 축에 끼워 반 부시 위에 얹어요.',
         add=[printed('head')]),
    dict(text='9칸 축(연회색) 두 개를 아랫변 1번·9번 구멍(위아래로 뚫린 구멍)에 세우고, 틀 위에 부시(연회색)를 하나씩 끼워 받쳐요.',
         add=[L.span('axle9', (*g, 0.0), (*g, 9 * 8.0)) for g in N.GUIDES] + [L.along('bush', (*g, T + 4.0), '+z') for g in N.GUIDES]),
    dict(text='공 막대 두 개의 아래 공을 도는 원판의 컵에 하나씩 얹어요. 막대는 비스듬히 기대 서요.',
         add=[printed('bar'), _bar2()]),
    dict(text='누름판을 컵이 아래로 오게 뒤집어, 두 안내 구멍을 9칸 축에 꿰어 내려요. 두 막대의 위 공이 누름판 컵에 들어가요.',
         add=[printed('platen')]),
    dict(text='지레 끝 구멍에 핀(검정)을 위에서 꽂아 손잡이로 써요. 지레를 위에서 볼 때 시계 방향으로 돌리면 막대가 곧게 서면서 누름판이 올라가요.',
         add=[L.along('pin', (*LE, N.Z_HEAD1), '+z')]),
]

AFTER = [N.GUIDE['steps'][-1]]
