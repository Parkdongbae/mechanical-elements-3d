# -*- coding: utf-8 -*-
"""301 쌍바퀴 탈진기(옆모습) — 300 과 같은 장치라 조립 단계도 같다. 치수·자리는 items/n301.py(300 과 같은 치수)를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 11×15 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
바퀴 축 빔은 왼변·오른변 13번(3칸 핀으로 앞·틀·뒤), 팔레트 빔은 7번, 고무줄 핀은 아랫변 5번(모두 앞뒤로 뚫린 구멍), 발 핀은 아랫변 2번·10번(위아래로 뚫린 옆 구멍).
그림 자세: 진자가 가운데(ψ 0)를 지날 때 — 바퀴 각은 n301 의 계산 그대로(N.show_pose)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n301 as N

NO = 301
VIEW = dict(az=28, el=20)
BACK = dict(az=208, el=20)
F = N.FRAME
STUD = N.STUD
PSI, PHI = N.show_pose()
WX, WZ = N.WC
YP, Z0 = N.YP, N.Z0
BX, BZ = N.BAND_PIN
MESH = [('wheel_f', 'head'), ('wheel_b', 'head')]     # 머리가 바퀴 이에 닿아 있는 자세(겹침 0 은 n300 의 단면·입체 검사가 확인)

PRINTS = {
    'wheel_b': dict(dat='mm507-301-escape-wheel-back.dat', title='MM507 301 Escape Wheel, back (printed)', stl='300-escape-wheel.stl',
                    label='탈진 바퀴(뒤, 북이 틀 쪽)', icon='lego/print-300-escape-wheel.svg', make=lambda: mesh_of(N.wheel3d(PHI, 'b'))),
    'wheel_f': dict(dat='mm507-301-escape-wheel-front.dat', title='MM507 301 Escape Wheel, front flipped (printed)', stl='300-escape-wheel.stl',
                    label='탈진 바퀴(앞, 뒤집어 북이 앞)', icon='lego/print-300-escape-wheel.svg', make=lambda: mesh_of(N.wheel3d(PHI, 'f'))),
    'head': dict(dat='mm507-301-pallet-head.dat', title='MM507 301 Pallet Head (printed)', stl='300-pallet-head.stl',
                 label='팔레트 머리', icon='lego/print-300-pallet-head.svg', make=lambda: mesh_of(N.head_at(PSI))),
    'bracket': dict(dat='mm507-301-pallet-bracket.dat', title='MM507 301 Pallet Axle Bracket (printed)', stl='300-pallet-bracket.stl',
                    label='팔레트 축 받침', icon='lego/print-300-pallet-bracket.svg', make=lambda: mesh_of(N.bracket_at(0))),
}


def _y(a, b):
    return (a + b) / 2


def _rope():
    """끈(뒤 바퀴 북에 감겨 왼쪽으로 내려옴) + 노랑 고무줄(매듭 → 아랫변 5번 앞 핀)"""
    r = N.DRUM_R + 0.6
    yd = -_y(N.LAY['b'][0] - N.DRUM_L, N.LAY['b'][0])      # 뒤 바퀴 북 가운데 y
    knot = (WX - r, yd, N.KNOT_Z)
    wrap = [(WX + r * math.cos(math.radians(a)), yd, WZ + r * math.sin(math.radians(a))) for a in range(-60, 181, 15)]
    s = L.string(wrap + [knot], thick=1.2, color='갈색')
    band = L.band('band_yellow', [(knot, 0.6), (BX, -4.0, BZ)], normal='y', thick=1.2)
    return [s, band]


STEPS = [
    dict(text='300 과 똑같이 만들어요(부품·구멍 번호 모두 같아요). 11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 바퀴·진자 쪽으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='왼변·오른변 13번(앞뒤로 뚫린 구멍)에 3칸 핀(파랑)을 꽂아 앞과 뒤로 한 칸씩 나오게 해요.',
         add=[L.span('pin3', (x, -8.0, WZ), (x, 16.0, WZ)) for x in (0.0, 80.0)]),
    dict(text='11칸 빔(자홍) 두 개를 틀 앞과 뒤에 가로로 대고 1번·11번 구멍을 3칸 핀에 끼워요. 빔 6번 구멍이 바퀴 축 자리예요.',
         add=[L.beam('beam11', (0, y, WZ), (80, y, WZ), hole='y') for y in (-4.0, 12.0)]),
    dict(text='왼변·오른변 7번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 하고, 다른 11칸 빔을 틀 앞에 가로로 대고 두 핀에 끼워요.',
         add=[L.pin_at(F, '왼변', 7, '-y'), L.pin_at(F, '오른변', 7, '-y'), L.beam('beam11', (0, -4.0, YP), (80, -4.0, YP), hole='y')]),
    dict(text='8칸 축(검정)에 부시(연회색)를 끼우고, 뒤에서 13번 높이 뒤 빔 → 틀 빈칸 → 앞 빔의 6번 구멍으로 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (WX, _y(*N.Y_RB), WZ), '+y'), L.span('axle8', (WX, N.AX8_Y[0], WZ), (WX, N.AX8_Y[1], WZ))],
         view=BACK),
    dict(text='앞으로 나온 8칸 축에 탈진 바퀴 하나를 북이 뒤(틀 쪽)를 보게 끼워요. 이것이 뒤 바퀴예요.',
         add=[printed('wheel_b')]),
    dict(text='부시(띄우개)를 끼우고, 다른 탈진 바퀴를 뒤집어서(북이 앞) 끼워요. 두 바퀴의 이가 반 칸 엇갈려요.',
         add=[L.along('bush', (WX, _y(*N.Y_SP), WZ), '+y'), printed('wheel_f')]),
    dict(text='7번 높이 빔의 2·3번, 9·10번 구멍에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.span('pin', (x, -16.0, YP), (x, 0.0, YP)) for xs in N.BR_PINS for x in xs], view=dict(zoom=1.4, dy=-0.1)),
    dict(text='팔레트 축 받침 두 개를 핀 두 개씩에 끼워 달아요. 받침 끝의 가로 구멍이 앞에 와요.',
         add=[printed('bracket'), printed('bracket', shift=(N.BR_PINS[1][0] - N.BR_PINS[0][0], 0.0, 0.0))]),
    dict(text='11칸 축(노랑)을 왼쪽 받침 → 팔레트 머리(머리가 위, 바퀴 이 사이로) → 오른쪽 받침 차례로 가로로 꽂아요.',
         add=[L.span('axle11', (N.AX11_X[0], -Z0, YP), (N.AX11_X[1], -Z0, YP)), printed('head')]),
    dict(text='5칸 빔(자홍, 진자)을 팔레트 머리 오른쪽 옆에 세로로 대고, 1번·2번 구멍을 머리의 핀 구멍 둘에 핀(검정)으로 꽂아요. (그림은 왼쪽 앞에서 본 모습 — 핀 끝이 머리 왼쪽 면에 보여요)',
         add=[L.beam('beam5', (N.PEN_X, -Z0, YP - 8), (N.PEN_X, -Z0, YP - 40), hole='x')]
             + [L.span('pin', (N.WEB[0], -Z0, YP + yp), (N.WEB[1] + 8, -Z0, YP + yp)) for yp in N.PEN_HOLES],
         view=dict(az=-35, el=20, zoom=1.5, dy=-0.15)),
    dict(text='진자 4번 구멍에 3칸 축(노랑)을 꽂고 오른쪽에 20이 기어(황갈색) 두 개를 끼워 추로 써요.',
         add=[L.span('axle3', (N.AX3_X[0], -Z0, N.BOB_Y), (N.AX3_X[1], -Z0, N.BOB_Y))]
             + [L.along('gear20', (gx, -Z0, N.BOB_Y), '+x') for gx in N.GEAR_X],
         view=dict(zoom=1.5, dy=-0.3)),
    dict(text='틀 아랫변 5번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요. 뒤 바퀴의 북에 끈을 감아(앞에서 볼 때 시계 방향, 끈이 왼쪽으로 내려오게) '
              '끝을 노랑 고무줄에 묶어 그 핀에 걸어요. 고무줄이 늘 바퀴를 반시계로 돌리려 해요. (그림은 왼쪽 앞에서 본 모습)',
         add=[L.pin_at(F, '아랫변', 5, '-y')] + _rope(), view=dict(az=-30, el=15)),
]

AFTER = [N.GUIDE['steps'][-1]]   # 옆에서 보며 흔들어 보기
