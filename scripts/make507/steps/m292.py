# -*- coding: utf-8 -*-
"""292 스터드(핀 바퀴) 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n292.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
가로 11칸 빔 = 왼변·오른변 7번, 닻 축 F = 윗변 5번, 바퀴 축 = 가로 빔 5번, 고무줄 핀 = 윗변 1번(모두 앞뒤로 뚫린 구멍),
발 핀 = 아랫변 2번·10번(위아래로 뚫린 옆 구멍). 그림 자세: 진자가 가운데(ψ 0)를 지날 때(N.show_pose)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n292 as N

NO = 292
VIEW = dict(az=28, el=20)
F = N.FRAME
FX, FZ = N.FX, N.FZ
WX, WZ = N.WX, N.WZ
PSI, PHI = N.show_pose()
STUD = N.STUD
BACK = dict(az=208, el=20)
MESH = [('front_half', 'front'), ('back_half', 'back')]   # 팔레트가 핀에 닿아 있는 자세(겹침 0 은 n292 의 입체 검사가 확인)

PRINTS = {
    'back_half': dict(dat='mm507-292-pin-wheel-half-b.dat', title='MM507 292 Pin Wheel Half B (printed)', stl='292-pin-wheel-half.stl',
                      label='핀 바퀴 반쪽(뒤, 뒤집어 끼움)', icon='lego/print-292-pin-wheel-half.svg', make=lambda: mesh_of(N.back_half_at(PHI))),
    'front_half': dict(dat='mm507-292-pin-wheel-half-f.dat', title='MM507 292 Pin Wheel Half F (printed)', stl='292-pin-wheel-half.stl',
                       label='핀 바퀴 반쪽(앞)', icon='lego/print-292-pin-wheel-half.svg', make=lambda: mesh_of(N.front_half_at(PHI))),
    'back': dict(dat='mm507-292-back-anchor.dat', title='MM507 292 Back Anchor (printed)', stl='292-back-anchor.stl',
                 label='뒤 닻(팔레트 A, 두 층)', icon='lego/print-292-back-anchor.svg', make=lambda: mesh_of(N.back_anchor_at(PSI))),
    'front': dict(dat='mm507-292-front-anchor.dat', title='MM507 292 Front Anchor (printed)', stl='292-front-anchor.stl',
                  label='앞 닻(팔레트 B)', icon='lego/print-292-front-anchor.svg', make=lambda: mesh_of(N.front_anchor_at(PSI))),
    'pulley': dict(dat='mm507-292-901-pulley-big.dat', title='MM507 292 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at(PHI))),
}


def _y(a, b):
    return (a + b) / 2


def _rope():
    """끈(도르래 왼쪽에서 위로, 틀 안 빈칸) + 노랑 고무줄(매듭 → 윗변 1번 뒤 핀)"""
    r = 16.0 - 1.7
    yg = _y(*N.Y_PUL)
    knot = (WX - r, 12.0, 86.0)
    wrap = [(WX + r * math.cos(math.radians(a)), yg, WZ + r * math.sin(math.radians(a))) for a in range(330, 179, -15)]
    s = L.string(wrap + [(WX - r, yg, WZ + 10.0), knot], thick=1.2, color='갈색')
    band = L.band('band_yellow', [(knot, 0.6), (0.0, 12.0, 112.0)], normal='y', thick=1.2)
    return [s, band]


def _pend(key, n, y):
    return L.beam(key, (FX, y, FZ), (FX, y, FZ - (n - 1) * STUD), hole='y')


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞으로 길게 눕혀, 맨 뒤 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 추가 앞에 매달려도 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 왼변 7번·오른변 7번(앞뒤로 뚫린 구멍)에 핀을 뒤에서 꽂아 반이 앞으로 나오게 하고, 11칸 빔(자홍)의 1번·11번 구멍을 끼워 가로로 대요. 빔 구멍은 왼쪽부터 1~11번이에요.',
         add=[L.pin_at(F, '왼변', 7, '-y'), L.pin_at(F, '오른변', 7, '-y'), L.beam('beam11', (0, -4, N.BEAM_Z), (80, -4, N.BEAM_Z), hole='y')]),
    dict(text='5칸 축(연회색)에 부시(연회색)를 끼우고, 틀 뒤 빈칸에서 901 큰 도르래 → 가로 빔 5번 구멍 차례로 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (WX, _y(*N.Y_B), WZ), '+y'), printed('pulley'), L.span('axle5', (WX, N.AXW_Y[0], WZ), (WX, N.AXW_Y[1], WZ))], view=BACK),
    dict(text='앞으로 나온 축에 부시를 하나 끼워 빔 앞면에 붙여요.',
         add=[L.along('bush', (WX, _y(*N.Y_WB), WZ), '+y')], view=dict(zoom=1.6, dx=0.2, dy=-0.1)),
    dict(text='핀 바퀴 반쪽 하나를 뒤집어 핀이 뒤(틀 쪽)를 보게 축에 끼워요. 뒷 핀 12개는 빔 앞을 지나요.',
         add=[printed('back_half')]),
    dict(text='다른 반쪽을 핀이 앞을 보게 등을 맞대어 끼워요. 한 장이 뒤집혀 있어 앞 핀과 뒷 핀이 저절로 반 칸(15°) 엇갈려요.',
         add=[printed('front_half')]),
    dict(text='9칸 축(연회색)에 부시를 끼우고 뒤에서 틀 윗변 5번에 꽂아요. 앞으로 나온 축에 뒤 닻을 다리 층이 뒤, 팔레트 A 가 앞을 보게 끼워요. '
              '팔레트 A 가 바퀴 뒷면 핀 사이로 들어가요.',
         add=[L.along('bush', (FX, _y(*N.Y_B), FZ), '+y'), L.span('axle9', (FX, N.AXF_Y[0], FZ), (FX, N.AXF_Y[1], FZ)), printed('back')]),
    dict(text='닻 축에 부시 2개를 끼우고 앞 닻(팔레트 B)을 끼워요. 팔레트 B 가 바퀴 앞면 핀 사이로 들어가요.',
         add=[L.along('bush', (FX, _y(*b), FZ), '+y') for b in N.Y_FB] + [printed('front')]),
    dict(text='3칸 빔(노랑)과 7칸 빔(하늘색)을 1번 구멍이 닻 축에 오게 겹쳐 끼워 아래로 늘어뜨려요.',
         add=[_pend('beam3_yellow', 3, _y(*N.Y_B3)), _pend('beam7', 7, _y(*N.Y_B7))]),
    dict(text='두 빔의 2번 구멍에 3칸 핀(파랑)을 앞에서 꽂아 앞 닻의 둥근 구멍까지 꿰고, 축 앞 끝에 부시를 끼워요.',
         add=[L.span('pin3', (FX, N.Y_FA, FZ - STUD), (FX, N.Y_B7[1], FZ - STUD)), L.along('bush', (FX, _y(*N.Y_BF), FZ), '+y')],
         view=dict(zoom=1.5, dx=0.15, dy=0.3)),
    dict(text='틀 윗변 1번(앞뒤로 뚫린 구멍)에 핀을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), '
              '끝을 노랑 고무줄에 묶어 그 핀에 걸어요. 고무줄이 늘 바퀴를 시계 방향으로 돌리려 해요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '윗변', 1, '+y')] + _rope(), view=BACK),
]

AFTER = ['7칸 빔 7번 구멍(맨 아래)에 50 g 추를 걸어요. ' + N.GUIDE['steps'][-1]]
