# -*- coding: utf-8 -*-
"""054 맹글 스타 휠 — 그림으로 보는 조립 단계. 치수·자리는 items/n054.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위, 책상 z 0. 세운 11×15 틀(y 8~16, 긴 변이 아래) 앞에 15칸 빔(y 0~8, x 0)을 세로로 댄다.
빔 1번 = 틀 아랫변 7번, 빔 11번 = 틀 윗변 7번(핀). 바퀴 축 = 빔 15번(틀 위), 받침 토막 = 빔 6번·7번.
그림 자세: 피니언이 바퀴 앞면 살을 무는 자세(n054 조립 그림과 같음)."""
import ldraw as L
from ldraw import printed, mesh_of

import n054 as N

NO = 54
VIEW = dict(az=32, el=22)
F = N.FRAME
ZC = N.ZC
PY = N.pinion_y()
MESH = [('pinion', 'wheel')]

PRINTS = {
    'wheel': dict(dat='mm507-054-mangle-star-wheel.dat', title='MM507 054 Mangle Star Wheel (printed)', stl='054-mangle-star-wheel.stl',
                  label='맹글 스타 휠(살 36개)', icon='lego/print-054-mangle-star-wheel.svg', make=lambda: mesh_of(N.wheel_at())),
    'pinion': dict(dat='mm507-054-pinion-m2.dat', title='MM507 054 Pinion 12T Module 2 (printed)', stl='054-pinion-m2.stl',
                   label='피니언(12이, 모듈 2)', icon='lego/print-054-pinion-m2.svg', make=lambda: mesh_of(N.pinion_at())),
    'guide': dict(dat='mm507-054-pinion-guide.dat', title='MM507 054 Pinion Axle Guide Block (printed)', stl='054-pinion-guide.stl',
                  label='피니언 축 받침 토막(앞뒤 홈)', icon='lego/print-054-pinion-guide.svg', make=lambda: mesh_of(N.guide_at())),
}


def _y(key, z, y01):
    return L.along(key, (0, sum(y01) / 2, z), '+y')


def _zp(key, z01):
    return L.along(key, (0, PY, sum(z01) / 2), '+z')


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~15번이고, 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. '
              '아랫변 2번·14번에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=4.0) for n in N.FOOT_K]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='15칸 빔(검정)을 틀 앞에 세로로 대요. 빔 구멍은 아래부터 1~15번이에요. 빔 1번을 틀 아랫변 7번에, 빔 11번을 윗변 7번에 맞추고 '
              '핀(검정) 두 개를 앞에서 꽂아 이어요. 15번 구멍(틀 위)이 바퀴 축, 6번·7번이 받침 토막 자리예요.',
         add=[L.beam('beam15', (0, 4, N.beam_z(1)), (0, 4, N.beam_z(15)), hole='y')] +
             [L.pin_at(F, side, 7, '-y', depth=4.0) for side in ('아랫변', '윗변')]),
    dict(text='빔 6번·7번 구멍에 핀(검정)을 앞에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.along('pin', (0, 0, N.beam_z(k)), '+y') for k in (N.HB, N.HB + 1)], view=dict(az=32, el=22, zoom=1.6, dy=-0.1)),
    dict(text='받침 토막의 뒷면(핀 구멍 둘)을 두 핀에 끼워 빔 앞에 달아요. 앞뒤로 긴 홈이 위아래로 뚫려 있어야 해요.',
         add=[printed('guide')]),
    dict(text='7칸 축(노랑) 뒤 끝에 부시(연회색)를 끼우고, 빔 뒤에서 15번 구멍에 꽂아 앞으로 내밀어요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle7', (0, N.AX_W[0], ZC), (0, N.AX_W[1], ZC)), _y('bush', ZC, (2 * N.STUD, N.STUD))],
         view=dict(az=212, el=22)),
    dict(text='앞으로 나온 7칸 축에 부시(연회색) 3개를 끼워 빔에 닿게 해요.',
         add=[_y('bush', ZC, (-N.STUD * k, -N.STUD * (k + 1))) for k in range(3)], view=dict(az=32, el=22, zoom=1.5, dy=0.25)),
    dict(text=f'별 바퀴를 허브가 앞을 보게 7칸 축에 끼우고 부시(연회색)로 막아요. 바퀴 가운데 면이 빔에서 {N.ZW:.0f} mm 앞에 와요. 살 줄이 끊긴 틈 A 는 피니언 자리(6시)에서 비켜 둬요.',
         add=[printed('wheel'), _y('bush', ZC, N.Y_FBUSH)]),
    dict(text='다른 7칸 축(노랑)을 받침 토막의 홈에 아래에서 꽂아 올리고, 위로 나온 끝에 부시(연회색)를 끼워 토막 윗면에 얹어요.',
         add=[L.span('axle7', (0, PY, N.AX_P[1]), (0, PY, N.AX_P[0])), _zp('bush', N.Z_PBUSH)], view=dict(az=32, el=22, zoom=1.4, dy=-0.15)),
    dict(text='축 위 끝에 피니언 B 를 끼워 바퀴 6시 자리 살에 앞쪽에서 물려요.',
         add=[printed('pinion')], view=dict(az=32, el=22, zoom=1.4, dy=-0.15)),
    dict(text='토막 아래로 나온 축 끝에 20이 기어(황갈색, 손잡이)를 끼워요. 손잡이를 한 방향으로 돌리면 바퀴가 한쪽으로 돌다가, '
              '틈 A 에서 피니언이 끝 살을 돌아 뒷면으로 넘어가 바퀴가 거꾸로 돌아요.',
         add=[_zp('gear20', N.Z_G20)]),
]

AFTER = [N.GUIDE['steps'][-1]]
