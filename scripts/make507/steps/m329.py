# -*- coding: utf-8 -*-
"""329 유성 기어 피스톤 안내 — 그림으로 보는 조립 단계. 치수·자리는 items/n329.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위, 고리 중심 (0, 0), 눕힌 7×11 틀 윗면 z 0(틀 구멍 y −48 ~ 32, 고리보다 한 칸 앞).
고리 귀 = 왼변·오른변 5·9번, 홈 판 핀 = 아랫변·윗변 3·5번, 기둥 = 왼변 3번·오른변 11번(대각선 11칸 빔), 발 = 모서리 셋 + 오른변 7번."""
import ldraw as L
from ldraw import printed, mesh_of

import n329 as N

NO = 329
F = N.FRAME
VIEW = dict(az=30, el=40)
UNDER = dict(az=30, el=-30)
PHI = N.SHOW_PHI
Q, PSI, WR = N.pose(PHI)
MESH = [('pinion', 'ring')]

PRINTS = {
    'plate': dict(dat='mm507-329-slot-plate.dat', title='MM507 329 Slot Plate (printed)', stl='329-slot-plate.stl',
                  label='곧은 홈 판(홈 길이 44)', icon='lego/print-329-slot-plate.svg', make=lambda: mesh_of(N.plate_at())),
    'ring': dict(dat='mm507-329-905-ring-gear.dat', title='MM507 329 905 Ring Gear 44T (printed)', stl='905-ring-gear.stl',
                 label='905 고리 기어(공용)', icon='lego/print-905-ring-gear.svg', make=lambda: mesh_of(N.ring_at())),
    'pinion': dict(dat='mm507-329-pinion22.dat', title='MM507 329 Pinion 22T with Wrist Lug (printed)', stl='329-pinion22.stl',
                   label='작은 기어 B(이 22, 밑에 손목 혹)', icon='lego/print-329-pinion22.svg', make=lambda: mesh_of(N.pinion_at(PHI))),
    'arm': dict(dat='mm507-329-crank-arm.dat', title='MM507 329 Crank Arm (printed)', stl='329-crank-arm.stl',
                label='크랭크 팔', icon='lego/print-329-crank-arm.svg', make=lambda: mesh_of(N.arm_at(PHI))),
}

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 앞뒤로 가게 눕혀요. 짧은 변(아랫변·윗변) 구멍은 왼쪽부터 1~7번, 긴 변(왼변·오른변)은 앞쪽부터 1~11번이고, '
              '홀수 번만 위아래로 뚫려 있어요. 아랫변 1번·7번, 윗변 1번, 오른변 7번에 3칸 핀(파랑)을 위에서 꽂아 두 칸이 밑으로 나오게 해 발로 써요.',
         add=[L.frame(F)] + [L.pin_at(F, s, n, '-z', key='pin3', depth=8.0) for s, n in N.FOOT_HOLES]),
    dict(text='곧은 홈 판을 틀 밑에 대요. 홈이 긴 변과 나란하고, 판의 긴 쪽이 앞이에요. 핀(검정) 4개를 위에서 아랫변 3번·5번, 윗변 3번·5번에 꽂아 판을 붙여요. '
              '(그림은 틀 아래에서 올려다본 모습)',
         add=[printed('plate')] + [L.pin_at(F, s, n, '-z', depth=4.0) for s, n in N.PLATE_PIN_HOLES], view=UNDER),
    dict(text='공용 905 고리 기어를 틀 위에 얹어 귀 구멍 네 개를 왼변·오른변 5번·9번에 맞추고, 핀(검정) 4개로 꽂아요. 고리 한가운데가 홈 판의 홈 가운데 위에 와요.',
         add=[printed('ring')] + [L.pin_at(F, s, n, '+z', depth=4.0) for s, n in N.EAR_HOLES]),
    dict(text='작은 기어 B 의 손목 혹 구멍에 마찰 없는 핀(연회색)을 아래로 꽂고, B 를 고리 안에 넣어 이를 물리면서 핀 끝이 홈 판의 홈에 들어가게 해요. '
              '(그림은 틀 아래에서 올려다본 모습 — 핀이 홈 속에 보여요)',
         add=[printed('pinion'), L.along('pin_free', (WR[0], WR[1], N.Z_LUG[0] - 0.9), '+z')], view=dict(UNDER, zoom=1.4)),
    dict(text='크랭크 팔의 둥근 구멍에 마찰 없는 핀(연회색)을 아래로 꽂고, 그 핀을 B 가운데 구멍에 끼워요. 팔의 십자 구멍은 고리 한가운데 위에 와요.',
         add=[printed('arm'), L.along('pin_free', (Q[0], Q[1], (N.Z_GEAR[0] + 0.4 + N.Z_ARM[1]) / 2), '+z')], view=dict(zoom=1.5)),
    dict(text='6칸 축(빨강) 두 개를 아래에서 왼변 3번과 오른변 11번(뒤 오른쪽 모서리)에 꽂고, 위로 나온 축에 부시(연회색) → 부시 → 반 부시(노랑)를 끼워요.',
         add=sum([[L.span('axle6', (x, y, N.AX_POST[0]), (x, y, N.AX_POST[1])), L.along('bush', (x, y, 4.0), '+z'),
                   L.along('bush', (x, y, 12.0), '+z'), L.along('half_bush', (x, y, 18.0), '+z')] for x, y in N.POSTS], [])),
    dict(text='11칸 빔(자홍)의 1번·11번 구멍을 두 기둥에 대각선으로 끼우고, 위에 부시를 하나씩 끼워 막아요. 빔 6번 구멍이 고리 한가운데 위에 와요.',
         add=[L.beam('beam11', (*N.POSTS[0], sum(N.Z_BRIDGE) / 2), (*N.POSTS[1], sum(N.Z_BRIDGE) / 2), hole='z')] +
             [L.along('bush', (x, y, sum(N.Z_TOPBUSH) / 2), '+z') for x, y in N.POSTS]),
    dict(text='5칸 축(연회색)을 위에서 빔 6번 구멍 → 크랭크 팔 십자 구멍에 꽂고(축 끝이 팔 밑면에서 멈춤), 위에 부시 → 12이 기어(검정, 손잡이)를 끼워요. '
              '손잡이를 돌리면 B 가 고리 안을 구르고, 손목 핀은 홈을 따라 곧게 앞뒤로 오가요.',
         add=[L.span('axle5', (0, 0, N.AX_MAIN[0]), (0, 0, N.AX_MAIN[1])), L.along('bush', (0, 0, sum(N.Z_TOPBUSH) / 2), '+z'),
              L.along('gear12', (0, 0, sum(N.Z_HANDLE) / 2), '+z')]),
]

AFTER = [N.GUIDE['steps'][-1]]
