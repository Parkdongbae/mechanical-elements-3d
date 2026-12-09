# -*- coding: utf-8 -*-
"""371 양면 톱니 맹글 바퀴 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n371.py 를 그대로 읽어 쓴다(세상 좌표 x 오른쪽, y 뒤, z 위 — n371.to_world·wheel_at·pinion_at·guide_at).

설계(n371): 눕힌 5×7 틀 윗변 2·4번 옆 구멍에 핀으로 T 빔 가로대, T 빔 기둥 구멍 둘(z 4·12)에 15칸 빔 1·2번을 핀으로(15칸 빔 x 16, y 60~68).
바퀴 축 = 15칸 빔 15번(z 116), 받침 토막 = 빔 5·6번. 그림은 가운데 살이 6시, 피니언이 앞면을 무는 자세."""
import ldraw as L
from ldraw import printed, mesh_of

import n371 as N

NO = 371
VIEW = dict(az=35, el=18)
F = N.FRAME
W = N.to_world
X0 = N.X0
ZF = N.ZW + N.RP             # 피니언 축 자리(바퀴 좌표 z, 앞면 물림)
S8 = N.STUD

PRINTS = {
    'guide': dict(dat='mm507-371-pinion-guide.dat', title='MM507 371 Pinion Axle Guide Block (printed)', stl='371-pinion-guide.stl',
                  label='피니언 축 받침 토막(앞뒤 홈)', icon='lego/print-371-pinion-guide.svg', make=lambda: mesh_of(N.guide_at())),
    'wheel': dict(dat='mm507-371-double-face-stave-wheel.dat', title='MM507 371 Double Face Stave Wheel (printed)',
                  stl='371-double-face-stave-wheel.stl', label='양면 살 맹글 바퀴', icon='lego/print-371-double-face-stave-wheel.svg',
                  make=lambda: mesh_of(N.wheel_at())),
    'pinion': dict(dat='mm507-371-pinion-m2.dat', title='MM507 371 Pinion 12T m2 (printed)', stl='371-pinion-m2.stl',
                   label='피니언(12이, 모듈 2)', icon='lego/print-371-pinion-m2.svg', make=lambda: mesh_of(N.pinion_at(True))),
}
MESH = [('wheel', 'pinion')]   # 피니언 이가 바퀴 살 사이에 물림(n371 의 단면 검사로 겹침 없음을 봄)


def _hole_z(k):
    """15칸 빔 k 번 구멍 높이"""
    return 4.0 + S8 * (k - 1)


LOW = dict(zoom=2.6, dy=-0.36)            # 바닥(틀·T 빔) 단계: 아래쪽을 크게
LOW_BACK = dict(az=215, el=18, zoom=2.6, dy=-0.36)
MID = dict(zoom=1.8, dy=-0.12)

STEPS = [
    dict(text='5×7 틀(검정)을 탁자에 눕혀요. 짧은 변 구멍은 왼쪽부터 1~5번이고, 뒤 짧은 변(윗변) 2·3·4번은 앞뒤로 뚫린 옆 구멍이에요.',
         add=[L.frame(F)], view=LOW),
    dict(text='윗변 2번·4번 옆 구멍에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '윗변', n, '+y') for n in N.T_PINS], view=LOW_BACK),
    dict(text='T 빔(검정)의 가로대 양 끝 구멍을 두 핀에 끼워 기둥이 위로 서게 해요. (그림은 뒤에서 본 모습)',
         add=[L.place('tbeam_dark', (X0, 56, 12), z_to='-z', y_to='+y')], view=LOW_BACK),
    dict(text='T 빔 기둥의 구멍 둘에 핀(검정)을 꽂아 반이 뒤로 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[L.along('pin', (X0, 60, z), '+y') for z in (4.0, 12.0)], view=LOW_BACK),
    dict(text='15칸 빔(검정)을 세로로 세워 1번·2번 구멍(아래부터 센 번호)을 T 빔 기둥의 두 핀에 끼워요.',
         add=[L.beam('beam15', (X0, 64, _hole_z(1)), (X0, 64, _hole_z(15)), hole='y')]),
    dict(text=f'15칸 빔 {N.HB}번·{N.HB + 1}번 구멍에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.along('pin', (X0, 60, _hole_z(k)), '+y') for k in (N.HB, N.HB + 1)], view=MID),
    dict(text='받침 토막의 뒷면 핀 구멍 둘을 그 핀에 끼워요. 앞뒤로 긴 홈이 위아래로 뚫려 있어요.',
         add=[printed('guide')], view=MID),
    dict(text='7칸 축(노랑)에 부시(연회색)를 끼워 뒤에서 15칸 빔 15번(맨 위) 구멍에 꽂고, 앞으로 나온 축에 부시 3개를 끼워요.',
         add=[L.span('axle7', W((0, 0, N.WAX[0])), W((0, 0, N.WAX[1]))), L.along('bush', W((0, 0, -1.5 * S8)), '+y')] +
             [L.along('bush', W((0, 0, S8 * (k + 0.5))), '+y') for k in range(3)]),
    dict(text='바퀴를 허브가 앞으로 오게 축에 끼우고, 앞에 부시(연회색)를 하나 더 끼워 막아요. 바퀴의 살은 두 테 사이에 떠 있어 앞에서도 뒤에서도 물 수 있어요.',
         add=[printed('wheel'), L.along('bush', W((0, 0, N.ZW - N.HZ + N.T_HUB + S8 / 2)), '+y')]),
    dict(text='다른 7칸 축(노랑)을 위에서 피니언 → 부시(연회색) → 받침 토막의 홈 차례로 꽂아, 부시가 토막 윗면에 얹히게 해요. 피니언은 바퀴 6시 자리 살을 앞쪽에서 물어요.',
         add=[L.span('axle7', W((0, N.PIN_AX[0], ZF)), W((0, N.PIN_AX[1], ZF))), printed('pinion'),
              L.along('bush', W((0, sum(N.PB_Y) / 2, ZF)), '+z')], view=dict(zoom=1.6, dy=-0.05)),
    dict(text='토막 바로 아래로 나온 축에 20이 기어(황갈색)를 끼워 손잡이로 써요. 손잡이를 한 방향으로 돌리면 바퀴가 돌다가, 피니언이 틈에 오면 끝 살을 돌아 '
              '뒤로 넘어가고 바퀴가 거꾸로 돌아요.',
         add=[L.along('gear20', W((0, sum(N.G20_Y) / 2, ZF)), '+z')], view=dict(zoom=1.6, dy=-0.2)),
]

AFTER = [N.GUIDE['steps'][-1]]
