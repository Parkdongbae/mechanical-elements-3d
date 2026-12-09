# -*- coding: utf-8 -*-
"""073 스프링 래칫 간헐 회전 — 그림으로 보는 조립 단계. 치수·자리는 items/n073.py 를 그대로 읽어 쓴다.
좌표: 틀 좌표 x 오른쪽, y 뒤(앞 = −y), z 위. 긴 변이 아래로 가게 세운 7×11 틀 [y 0, 8], 왼쪽 아래 구멍 (0, ·, 8), 축 O = 오른변 3번 (80, ·, 24).
층(y): 손잡이 2칸 빔 [8, 16] → 틀 [0, 8] → L1 원판 [−8, 0] → L2 멈치 팔·부시 [−16, −8] → L3 래칫·908·멈치 머리 [−24, −16] → 반 부시.
C 받침 = 윗변 3·5번 핀, 908 뿌리 = C 받침 앞면 핀 둘. 발: 아랫변 4번(앞으로 길게)·10번(뒤로만) 핀 + 7칸 빔. 그림 자세 = 쉬는 자세."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n073 as N

NO = 73
VIEW = dict(az=28, el=22)
F = N.FRAME
O, FT, STUD = N.O, N.FT, N.STUD
TH = N.rest_pose()[0]
PIV = N.turned(N.PIV, TH)
STP = N.turned(N.stop_pin(), TH)
HC = N.turned(N.pol(N.RH, N.AH), TH)
ARM_MID = ((PIV[0] + HC[0]) / 2, (PIV[1] + HC[1]) / 2)
_, RP = N.bracket_plan()
W = N.W
YL = N.Y_L

PRINTS = {
    'bracket': dict(dat='mm507-073-c-bracket.dat', title='MM507 073 C Bracket (printed)', stl='073-c-bracket.stl',
                    label='C 받침(908 뿌리를 L3 높이로)', icon='lego/print-073-c-bracket.svg', make=lambda: mesh_of(N.bracket_at())),
    'leaf': dict(dat='mm507-908-leaf-spring.dat', title='MM507 908 Leaf Spring (printed, common)', stl='908-leaf-spring.stl',
                 label='908 판 스프링(공용)', icon='lego/print-908-leaf-spring.svg', make=lambda: mesh_of(N.leaf_at())),
    'disc': dict(dat='mm507-073-disc.dat', title='MM507 073 Drive Disc D (printed)', stl='073-disc.stl',
                 label='구동 원판 D(십자 구멍 + 멈치 핀 구멍 + 멈춤 핀 구멍)', icon='lego/print-073-disc.svg', make=lambda: mesh_of(N.disc_at())),
    'pawl': dict(dat='mm507-073-pawl.dat', title='MM507 073 Pawl B (printed)', stl='073-pawl.stl',
                 label='멈치 B(팔 + 두 층에 걸친 머리)', icon='lego/print-073-pawl.svg', make=lambda: mesh_of(N.pawl_at())),
    'ratchet': dict(dat='mm507-073-ratchet.dat', title='MM507 073 Ratchet Wheel A 10T (printed)', stl='073-ratchet.stl',
                    label='래칫 바퀴 A(이 10, 둥근 구멍 — 축 위에서 헛돎)', icon='lego/print-073-ratchet.svg', make=lambda: mesh_of(N.ratchet_at())),
}


def _o(y):
    return W((0.0, 0.0), y)


STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 오른변은 아래부터 1~7번이에요. 홀수 번은 앞뒤로 뚫린 구멍, '
              '짝수 번은 옆으로 뚫린 구멍이에요. 아랫변 4번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in (4, 10)]),
    dict(text='7칸 빔(하늘색) 두 개를 눕혀 두 핀에 끼워 발로 써요. 왼발은 뒤에서 둘째 구멍에 끼워 앞으로 길게, 오른발은 앞 끝 구멍에 끼워 뒤로만 뻗어요'
              '(오른쪽 앞에는 원판이 틀 아래로 내려와요).',
         add=[L.beam('beam7', (x, y0, N.FOOT_Z), (x, y1, N.FOOT_Z), hole='z') for x, y0, y1 in N.FEET]),
    dict(text='윗변 3번·5번(앞뒤로 뚫린 구멍)에 핀(검정)을 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '윗변', n, '-y') for n in (3, 5)]),
    dict(text='C 받침의 아래 구멍 두 개를 두 핀에 끼워 틀 앞에 붙여요.',
         add=[printed('bracket')]),
    dict(text='C 받침 앞면 위쪽 구멍 두 개에 핀(검정)을 꽂아 반이 앞으로 나오게 해요.',
         add=[L.along('pin', (x, YL[1][0], z), '-y') for x, z in RP], view=dict(zoom=1.6, dx=-0.15, dy=0.25)),
    dict(text='908 판 스프링 뿌리의 두 구멍을 그 핀에 끼워요. 띠가 오른쪽으로 가로로 뻗어요.',
         add=[printed('leaf')]),
    dict(text='2칸 빔(하늘색)의 둥근 구멍에 핀(검정)을 꽂아 손잡이를 만들고, 틀 뒤에서 십자 구멍을 오른변 3번에 맞춰 대요. (그림은 뒤에서 본 모습)',
         add=[L.beam('beam2', _o(sum(N.Y_HANDLE) / 2), (O[0], sum(N.Y_HANDLE) / 2, O[1] - STUD), hole='y'),
              L.along('pin', (O[0], N.Y_HANDLE[1], O[1] - STUD), '+y')], view=dict(az=208, el=22)),
    dict(text='6칸 축(빨강)을 뒤에서 2칸 빔 십자 구멍 → 오른변 3번 차례로 꽂아 앞으로 내밀어요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle6', _o(N.AX6[1]), _o(N.AX6[0]))], view=dict(az=208, el=22)),
    dict(text='앞으로 나온 축에 원판 D 의 십자 구멍을 끼워 틀에 닿게 해요.',
         add=[printed('disc')]),
    dict(text='원판 D 의 둥근 구멍 두 개 가운데 축에 가까운 쪽에 마찰 없는 핀(연회색)을, 바깥쪽에 핀(검정)을 꽂아 반이 앞으로 나오게 해요.',
         add=[L.along('pin_free', W(PIV, YL[0][0]), '-y'), L.along('pin', W(STP, YL[0][0]), '-y')], view=dict(zoom=1.6, dx=0.15, dy=0.05)),
    dict(text='멈치 B 를 머리가 앞을 보게 들고 팔의 구멍을 마찰 없는 핀에 끼워요. 머리는 원판 바깥쪽, 팔은 검정 핀 옆에 와요.',
         add=[printed('pawl')], view=dict(zoom=1.6, dx=0.15, dy=0.05)),
    dict(text='흰 고무줄을 검정 핀과 멈치 팔에 함께 걸어, 팔이 핀 쪽(바깥)으로 붙어 있게 해요.',
         add=[L.band('band_white', [(W(STP, sum(YL[1]) / 2)), (W(ARM_MID, sum(YL[1]) / 2), N.ARM_W / 2)], normal='y')],
         view=dict(az=-30, el=40, zoom=1.8, dx=0.05, dy=0.12)),
    dict(text='축에 부시(연회색)를 끼워 원판에 닿게 해요.',
         add=[L.along('bush', _o(sum(YL[1]) / 2), '+y')], view=dict(zoom=1.6, dx=0.15, dy=0.05)),
    dict(text='래칫 A(둥근 구멍)를 축에 끼우고 반 부시(노랑)로 막아요. 908 띠 끝이 A 맨 위의 이 사이에 오게 해요. '
              '손잡이를 앞에서 보아 시계 방향으로 돌리면 멈치가 띠 밑으로 들어갈 때만 A 를 이 하나(36°)씩 끌고 가요.',
         add=[printed('ratchet'), L.along('half_bush', _o(sum(N.Y_HB) / 2), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
