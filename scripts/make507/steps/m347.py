# -*- coding: utf-8 -*-
"""347 원판 기관(단면) — 그림으로 보는 조립 단계. 치수·자리는 items/n347.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽(= 원판 축), y 뒤(앞 = −y), z 위, 공 가운데 원점, 책상 z −52.
세운 7×11 틀 셋(틀 면이 축에 수직, 짧은 변이 아래): S(x −60~−52) · L(−32~−24) · R(24~32). 축 높이 = 틀 왼변·오른변 7번.
머리 핀 = L·R 7번, 받침 빔 3칸 핀 = S 7번, 묶는 축 = 아랫변 1·7번(12칸, S·L·R)·윗변 1·7번(9칸, L·R). 그림 자세: 원판 기운 방향 60°."""
import math

import numpy as np

import ldraw as L
from ldraw import printed, mesh_of

import n347 as N

NO = 347
FR = N.FRAMES
VIEW = dict(az=-32, el=24)
PHI = N.SHOW_PHI
ROD_A, ROD_B = N.rod_ends(PHI)
YS = N.TIE_YS


def _flip():
    """둘째 원판 반쪽: 첫째를 원판 면 속 한 축 둘레로 180° 돌린 것(n347.disk_half_at(φ, 1) 과 같은 자리)"""
    T2 = np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], float)
    R = N._rodrigues((0, math.sin(PHI), -math.cos(PHI)), math.radians(N.BETA))
    M = R @ T2 @ np.diag([1.0, -1.0, -1.0]) @ T2.T @ R.T
    return M

# 기운 피스톤 막대(8칸 축)를 축과 나란한 상자로 보면 손잡이 축 끝과 겹쳐 보인다(실제로는 막대가 축에서 16 mm 넘게 떨어져 돎 —
# n347 의 입체 겹침 검사가 여섯 자세에서 0 을 확인). 그래서 이 짝만 겹침 검사에서 뺀다.
MESH = [('axle8', 'axle6')]

PRINTS = {
    'head': dict(dat='mm507-347-cone-head.dat', title='MM507 347 Cone Head (printed)', stl='347-cone-head.stl',
                 label='원뿔 머리(공 받침)', icon='lego/print-347-cone-head.svg', make=lambda: mesh_of(N.head_at('R'))),
    'disk': dict(dat='mm507-347-disk-half.dat', title='MM507 347 Disk Half (printed)', stl='347-disk-half.stl',
                 label='원판 반쪽(반구 달림)', icon='lego/print-347-disk-half.svg', make=lambda: mesh_of(N.disk_half_at(PHI, 0))),
    'crank': dict(dat='mm507-347-crank.dat', title='MM507 347 Crank Block (printed)', stl='347-crank.stl',
                  label='크랭크 덩이(27° 기운 둥근 구멍)', icon='lego/print-347-crank.svg', make=lambda: mesh_of(N.crank_at(PHI))),
}


def _tube(key, x0, x1, y, z):
    return L.along(key, ((x0 + x1) / 2, y, z), '+x')


STEPS = [
    dict(text='7×11 틀(자홍) 둘을 짧은 변이 아래로 가게 세워 L(왼쪽)·R(오른쪽)로 48 mm 띄워 마주 놓아요. 왼변·오른변 구멍은 아래부터 1~11번이고, 홀수 번만 틀 면을 꿰뚫어요. '
              '두 틀의 왼변 7번·오른변 7번에 핀(검정)을 바깥에서 꽂아 반이 안쪽으로 나오게 해요.',
         add=[L.frame(FR['L']), L.frame(FR['R'])] +
             [L.pin_at(FR['R'], s, N.AXIS_ROW, '-x') for s in ('왼변', '오른변')] +
             [L.pin_at(FR['L'], s, N.AXIS_ROW, '+x') for s in ('왼변', '오른변')]),
    dict(text='원뿔 머리 둘을 깔때기가 서로 마주 보게 들고, 뒷면의 핀 구멍 둘을 L·R 틀 안쪽으로 나온 핀에 끼워요.',
         add=[printed('head'), printed('head', turn_to=('z', 180))]),
    dict(text='원판 반쪽 둘을 납작한 면끼리 맞대고(테의 표시 홈 둘을 맞춰요) 8칸 축(검정, 피스톤 막대)에 꿰어요. 막대가 원판 왼쪽으로 47 mm, 오른쪽으로 17 mm 나와요. '
              '공을 두 머리의 받침 사이에 끼우고, 막대 오른쪽 끝은 R 머리 구멍에 넣어요. (그림은 앞에서 본 모습 — 두 머리 사이에 기운 원판이 보여요)',
         add=[printed('disk'), printed('disk', turn_to=_flip()), L.span('axle8', ROD_A, ROD_B)], view=dict(az=-8, el=12, zoom=1.5, dx=0.05)),
    dict(text='9칸 축(연회색) 둘에 반 부시(노랑)를 끼우고 L·R 틀 윗변 1번·7번에 꿰어, 반대쪽에도 반 부시를 끼워 두 틀을 묶어요.',
         add=sum([[L.span('axle9', (N.TIE_HI_X[0], y, N.Z_HI), (N.TIE_HI_X[1], y, N.Z_HI))] +
                  [_tube(k, x0, x1, y, N.Z_HI) for k, x0, x1 in N.HI_SPACERS] for y in YS], [])),
    dict(text='셋째 7×11 틀 S 를 L 왼쪽에 세우고, S 의 왼변 7번·오른변 7번에 3칸 핀(파랑)을 가운데까지 꽂아 양쪽으로 한 칸씩 나오게 해요.',
         add=[L.frame(FR['S'])] + [L.pin_at(FR['S'], s, N.AXIS_ROW, '+x', key='pin3', depth=0.0) for s in ('왼변', '오른변')]),
    dict(text='7칸 빔(하늘색) 둘을 S 틀 양쪽 면에 가로로 대고, 1번·7번 구멍을 3칸 핀 끝에 끼워요. 빔 가운데 4번 구멍이 축 높이에 와요.',
         add=[L.beam('beam7', (x, -24, 0), (x, 24, 0), hole='x') for x in N.BEAM_X]),
    dict(text='12칸 축(빨강) 둘을 S 바깥에서 반 부시(노랑) → S 아랫변 1번·7번 → 부시(연회색) → 부시 → 반 부시 → L → R 차례로 꿰어요. S 와 L 사이가 20 mm 로 정해져요.',
         add=sum([[L.span('axle12', (N.TIE_LO_X[0], y, N.Z_LO), (N.TIE_LO_X[1], y, N.Z_LO))] +
                  [_tube(k, x0, x1, y, N.Z_LO) for k, x0, x1 in N.LO_SPACERS] for y in YS], [])),
    dict(text='크랭크 덩이의 기운 구멍에 막대 왼쪽 끝을 넣고, 6칸 축(빨강)을 S 바깥에서 두 빔 가운데 구멍 → 크랭크 덩이 십자 구멍 차례로 꽂아요.',
         add=[printed('crank'), L.span('axle6', (N.AX6_X[0], 0, 0), (N.AX6_X[1], 0, 0))], view=dict(az=-68, el=18, zoom=1.2)),
    dict(text='S 바깥으로 나온 6칸 축 끝에 36이 기어(검정, 손잡이 · 플라이휠)를 끼워요. 손잡이를 돌리면 크랭크가 막대 끝을 끌고 돌아, '
              '원판이 27° 기운 채 기운 방향만 빙 돌며 두 원뿔 머리에 한 줄씩 닿아 굴러요.',
         add=[L.along('gear36', (sum(N.GEAR_X) / 2, 0, 0), '+x')]),
]

AFTER = [N.GUIDE['steps'][-1]]
