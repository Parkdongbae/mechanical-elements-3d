# -*- coding: utf-8 -*-
"""506 두 끝이 모두 도는 기어열 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n506.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤, z 위·책상 0. 레고 8 mm 로 쌓은 N.Z3_* 높이, 차동 상자는 N.housing3d 자리).

설계(n506): 눕힌 5×7 틀 두 장씩 아래·위(앞줄 x 0 ~ 48). 긴 변은 1·3·5·7번만 위아래로 뚫린 구멍이라
가운데 축 = 앞줄 1번, 사이 기어 핀 = 3번, 구동축 A = 5번, 기둥 = 뒤 모서리, 붙이는 핀 = 앞줄 7번·뒷줄 3·5번. 그림은 팔이 A 쪽(+x)."""
import ldraw as L
from ldraw import printed, mesh_of

import n506 as N

NO = 506
VIEW = dict(az=32, el=24)

FR = N.FRAMES3
AX = N.A_POS[0]
IX = N.I_POS[0]
OZ = N.OZ3
MESH = [('gear12_bevel', 'gear12_bevel'), ('gear36', 'gear28'), ('gear12', 'gear20_blue')]

PRINTS = {
    'cage': dict(dat='mm507-506-diff-cage.dat', title='MM507 506 Differential Cage (printed)', stl='506-diff-cage.stl',
                 label='차동 상자(팔 k·l, 위·아래 둥근 구멍 + 옆벽 위성 축 구멍)', icon='lego/print-506-diff-cage.svg',
                 make=lambda: mesh_of(N.housing3d(0.0))),
}


def zc(r):
    return (r[0] + r[1]) / 2


def _pins(F):
    """아래쪽 틀에 위로 반 나오게 꽂는 붙이는 핀(위에 얹는 틀까지 들어감)"""
    return [L.pin_at(F, s, n, '+z', depth=4.0) for s, n in (('아랫변', 7), ('윗변', 3), ('윗변', 5))]


STEPS = [
    dict(text='5×7 틀(검정)을 긴 변이 좌우로 가게 눕혀요. 긴 변 구멍은 왼쪽부터 1~7번이고, 1·3·5·7번만 위아래로 뚫려 있어요(2·4·6번은 옆 구멍). '
              '앞줄 7번과 뒷줄 3번·5번에 핀(검정)을 꽂아 반이 위로 나오게 해요.',
         add=[L.frame(FR[0])] + _pins(FR[0])),
    dict(text='다른 5×7 틀을 위에 겹쳐 세 핀에 눌러 끼워요. 두 장을 붙인 이것이 아래 틀이에요.',
         add=[L.frame(FR[1])]),
    dict(text='5칸 축(연회색, 아래 축 X1)을 앞줄 1번(왼쪽 모서리)에, 12칸 축(빨강, 구동축 A)을 앞줄 5번에 아래에서 꽂아 세워요.',
         add=[L.span('axle5', (0, 0, N.AX_X1[0]), (0, 0, N.AX_X1[1])), L.span('axle12', (AX, 0, N.AX_A[0]), (AX, 0, N.AX_A[1]))]),
    dict(text='X1 에 36이 기어 b(검정)를, A 에 28이 기어 a(검정)를 끼워 틀 위에 얹어 서로 물려요.',
         add=[L.along('gear36', (0, 0, zc(N.Z3_LO)), '+z'), L.along('gear28', (AX, 0, zc(N.Z3_LO)), '+z')]),
    dict(text='차동 상자를 아랫판 둥근 구멍으로 X1 에 끼워 b 위에 얹고, X1 끝에 12이 빗면 기어 c(황갈색)를 이가 위를 보게 끼워요. 상자의 팔이 A 쪽을 보게 해요.',
         add=[printed('cage'), L.along('gear12_bevel', (0, 0, OZ - N.BEVEL_OFF), '+z')]),
    dict(text='3칸 축(노랑)을 상자 옆벽 구멍에 바깥에서 꿰면서 반 부시(노랑) → 옆벽 → 반 부시 → 12이 빗면 기어 d(이가 가운데를 봄) 차례로 끼워요. d 가 c 와 물려요.',
         add=[L.span('axle3', (N.AX_D[0], 0, OZ), (N.AX_D[1], 0, OZ)), L.along('gear12_bevel', (N.BEVEL_OFF, 0, OZ), '-x')]
             + [L.along('half_bush', (zc(h), 0, OZ), '+x') for h in N.HB_D], view=dict(zoom=1.6, dy=0.0)),
    dict(text='11칸 축(노랑) 두 개를 아래 틀 뒤 모서리 구멍에 꽂아 세우고, 축마다 부시(연회색) 6개 → 반 부시(노랑) 1개를 끼워요.',
         add=[L.span('axle11', (p[0], p[1], N.POST_AX[0]), (p[0], p[1], N.POST_AX[1])) for p in N.POSTS]
             + [L.along('bush', (p[0], p[1], zc(b)), '+z') for p in N.POSTS for b in N.POST_BUSH]
             + [L.along('half_bush', (p[0], p[1], zc(N.POST_HB)), '+z') for p in N.POSTS]),
    dict(text='위 축 X2(6칸 축, 빨강)에 12이 빗면 기어 f(이가 아래를 봄)와 12이 기어 g(검정)를 끼워, 상자 윗판 둥근 구멍으로 내려 f 를 d 와 물려요. A 에는 12이 기어 h(검정)를 끼워요.',
         add=[L.span('axle6', (0, 0, N.AX_X2[0]), (0, 0, N.AX_X2[1])), L.along('gear12_bevel', (0, 0, OZ + N.BEVEL_OFF), '-z'),
              L.along('gear12', (0, 0, zc(N.Z3_UP)), '+z'), L.along('gear12', (AX, 0, zc(N.Z3_UP)), '+z')]),
    dict(text='세 번째 5×7 틀의 앞줄 3번에 마찰 없는 핀(연회색)을 아래로 꽂고 파랑 20이 기어(사이 기어)를 건 뒤, 이 틀을 앞줄 1번(X2)·5번(A)·뒤 모서리(기둥)에 끼워 내려 '
              '사이 기어를 g 와 h 사이에 물려요.',
         add=[L.frame(FR[2]), L.pin_at(FR[2], '아랫변', 3, '-z', key='pin_free', depth=4.0),
              L.along('gear20_blue', (IX, 0, zc(N.Z3_UP)), '+z')]),
    dict(text='이 틀의 앞줄 7번·뒷줄 3번·5번에 핀(검정)을 꽂아 반이 위로 나오게 해요.',
         add=_pins(FR[2])),
    dict(text='틀 한 장을 더 얹어 세 핀에 눌러 끼워요. 두 장을 붙인 이것이 위 틀이에요.',
         add=[L.frame(FR[3])]),
    dict(text='X2 위 끝에 부시(연회색)를 끼우고, A 위 끝에 2칸 빔(하늘색, 손잡이 팔)의 십자 구멍을 끼워 둥근 구멍에 3칸 핀(파랑)을 꽂아요. '
              '손잡이를 돌리면 아래 축과 위 축이 서로 반대로 돌고, 상자(팔)는 아주 천천히 돌아요.',
         add=[L.along('bush', (0, 0, zc(N.X2_BUSH)), '+z'),
              L.beam('beam2', (AX, 0, zc(N.ARM_Z)), (AX + 8.0, 0, zc(N.ARM_Z)), hole='z'),
              L.along('pin3', (AX + 8.0, 0, N.ARM_Z[0] + 12.0), '+z')]),
]

AFTER = [N.GUIDE['steps'][-1]]
