# -*- coding: utf-8 -*-
"""210 굽은 홈 팔과 직선 막대 — 그림으로 보는 조립 단계. 치수·자리는 items/n210.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 팔 축 = (0, 0, 0). 뒤 → 앞: 세운 11×15 틀 y 8~16(빈칸 안에 12이 기어 손잡이)
→ 틈 y 0~8(3칸 빔) → 15칸 빔 y −8~0(x 8) → 세로 막대 y −16~−8 → 굽은 홈 팔 y −24~−16. 그림 자세 = 막대 맨 위(팔 +6.5°)."""
import ldraw as L
from ldraw import printed, mesh_of

import n210 as N

NO = 210
VIEW = dict(az=28, el=22)
F = N.FRAME
DX = N.DX
VZ = N.VB_Z
YP = N.pin_y(N.TH_SHOW)

PRINTS = {
    'arm': dict(dat='mm507-210-curved-slot-arm.dat', title='MM507 210 Curved Slot Arm (printed)', stl='210-curved-slot-arm.stl',
                label='쉼표 모양 굽은 홈 팔', icon='lego/print-210-curved-slot-arm.svg', make=lambda: mesh_of(N.arm_3d())),
    'bar': dict(dat='mm507-210-slide-bar.dat', title='MM507 210 Slide Bar (printed)', stl='210-slide-bar.stl',
                label='세로 막대(핀 구멍 + 긴 구멍)', icon='lego/print-210-slide-bar.svg', make=lambda: mesh_of(N.bar_3d())),
}

STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 위아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~11번이고, 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. '
              '아랫변 2번·10번에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 아랫변 5번과 윗변 5번 구멍(앞뒤로 뚫린 구멍)에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '아랫변', 5, '-y', key='pin3', depth=8.0), L.pin_at(F, '윗변', 5, '-y', key='pin3', depth=8.0)]),
    dict(text='15칸 빔(검정)의 1번 구멍(아래 끝)과 15번 구멍(위 끝)을 두 3칸 핀 끝에 끼워요. 빔과 틀 사이가 한 칸 떠요. 빔 구멍은 아래부터 1~15번이에요.',
         add=[L.beam('beam15', (DX, -4, VZ[0]), (DX, -4, VZ[14]), hole='y')]),
    dict(text='3칸 빔(노랑)을 틀과 15칸 빔 사이 틈에 가로로 넣고(오른쪽 끝 구멍이 15칸 빔 5번 구멍 뒤), 앞에서 핀(검정)을 15칸 빔 5번 구멍 → 3칸 빔 3번 구멍으로 꽂아 이어요. '
              '3칸 빔 2번 구멍이 팔 축 자리(15칸 빔에서 왼쪽으로 한 칸)예요.',
         add=[L.beam('beam3_yellow', (-8, sum(N.Y_B3) / 2, 0), (8, sum(N.Y_B3) / 2, 0), hole='y'), L.along('pin', (DX, 0, 0), '-y')]),
    dict(text='5칸 축(연회색)에 12이 기어(검정, 손잡이)를 끼우고, 틀 뒤 빈칸에서 3칸 빔 2번 구멍으로 꽂아 앞으로 내요. 손잡이는 틀 빈칸 안에서 돌아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle5', (0, N.AX5[0], 0), (0, N.AX5[1], 0)), L.along('gear12', (0, sum(N.Y_HANDLE) / 2, 0), '+y')],
         view=dict(az=208, el=22)),
    dict(text='세로 막대 아래 끝 둥근 구멍에 핀(검정)을 앞으로 나오게 꽂고, 막대를 15칸 빔 앞에 대요.',
         add=[printed('bar'), L.span('pin', (DX, N.Y_BAR[1], YP), (DX, N.Y_BAR[1] - 16, YP))]),
    dict(text='긴 구멍 너머로 부시 달린 3칸 핀(연회색) 두 개를 15칸 빔 13번·14번 구멍에 꽂아요. 부시가 막대를 앞에서 눌러 막대가 곧게 오르내려요.',
         add=[L.span('pin3_bush', (DX, N.Y_ARM[0], g), (DX, N.Y_V[1], g)) for g in N.GUIDE_Y]),
    dict(text='굽은 홈 팔을 뽑을 때 위였던 면이 앞을 보게 축 끝에 끼우면서 막대의 핀을 홈에 넣어요. 막대가 맨 위일 때 핀이 홈 바깥 끝 가까이 와요. '
              '뒤의 손잡이를 약 100° 돌렸다 되돌리면 막대가 맨 위에서는 천천히, 가운데 아래에서는 빨리 오르내려요.',
         add=[printed('arm')]),
]

AFTER = [N.GUIDE['steps'][-1]]
