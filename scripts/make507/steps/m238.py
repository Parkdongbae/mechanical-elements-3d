# -*- coding: utf-8 -*-
"""238 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n238.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 아래 받침 11×15 틀 [y 0, 8], 위 틀 7×11 [8, 16](아래 받침 뒤, 윗변에 겹쳐 올림),
기둥(15칸 빔) [−8, 0] = 아래 받침 아랫변·윗변 7번, D 빔(7칸) [0, 8] = 위 틀 왼변·오른변 9번, 별·팔레트 틀 [−16, −8], 진자 [−24, −16].
그림 자세: 진자가 가운데를 지나는 순간(n238.pose3d)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n238 as N

NO = 238
VIEW = dict(az=30, el=18)
G1, G2 = N.LOW, N.UP
FT = N.FR_T
AX, AZ = N.AXY
DX, DZ = N.DXY
PSI, PHI = N.pose3d()


def _ym(r):
    return (r[0] + r[1]) / 2


PRINTS = {
    'star': dict(dat='mm507-238-star-wheel.dat', title='MM507 238 Star Escape Wheel (printed)', stl='238-star-wheel.stl',
                 label='별 탈진 바퀴 D(끝 6)', icon='lego/print-238-star-wheel.svg', make=lambda: mesh_of(N.star_world(PHI))),
    'pallet': dict(dat='mm507-238-pallet-frame.dat', title='MM507 238 Pallet Frame B-C (printed)', stl='238-pallet-frame.stl',
                   label='팔레트 틀(B·C)', icon='lego/print-238-pallet-frame.svg', make=lambda: mesh_of(N.pallet_world(PSI))),
    'pulley': dict(dat='mm507-238-901-pulley-big.dat', title='MM507 238 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_world())),
}


def _string_and_band():
    """끈: 도르래 홈(앞에서 볼 때 도르래 왼쪽)에서 아래로 → 매듭 → 노랑 고무줄 → 아래 받침 왼변 9번에 뒤로 꽂은 핀"""
    import common as CM
    r = CM.PUL_R['big'] - CM.PUL_DEPTH + 0.5
    yp = _ym(N.Y_PUL)
    bx, _, bz = G1.hole(*N.BAND_PIN)
    yb = 1.5 * FT                                    # 핀이 틀 뒤로 나온 곳의 가운데
    arc = [(DX + r * math.cos(math.radians(a)), yp, DZ + r * math.sin(math.radians(a))) for a in range(-60, 181, 15)]
    knot = (DX - r, yb, 126.0)
    return [L.string(arc + [(DX - r, yp, 150.0), knot], color='갈색'), L.band('band_yellow', [knot, (bx, yb, bz)], normal='y')]


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요(아래 받침). 변 구멍은 왼쪽·아래쪽부터 세고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아요.',
         add=[L.frame(G1)] + [L.pin_at(G1, '아랫변', n, '-z') for n in N.FOOT_N], view=dict(zoom=1.3, dy=-0.2)),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 다섯째 구멍을 두 핀에 끼워 발로 써요(앞으로 길게 나와요).',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X], view=dict(zoom=1.3, dy=-0.2)),
    dict(text='아래 받침 윗변 3번에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 하고, 7×11 틀(자홍, 위 틀)을 받침 뒤에 세워 아랫변 1번을 그 핀에 끼워요. '
              '위 틀 아랫변 1~7번이 받침 윗변 3~9번에 겹쳐요. (그림은 뒤에서 본 모습)',
         add=[L.along('pin', (G1.hole(*N.LINK[0])[0], FT, G1.hole(*N.LINK[0])[2]), '+y'), L.frame(G2)],
         view=dict(az=210, el=18)),
    dict(text='15칸 빔(검정, 기둥)을 아래 받침 앞에 세로로 대고, 기둥 1번을 아랫변 7번에 핀(검정)으로, 기둥 15번은 3칸 핀(파랑)으로 받침 윗변 7번 → 위 틀 아랫변 5번까지 꿰어요.',
         add=[L.beam('beam15', (AX, -FT / 2, 0), (AX, -FT / 2, 112), hole='y'),
              L.along('pin', (AX, 0, 0), '+y'), L.along('pin3', (AX, FT / 2, 112), '+y')]),
    dict(text='위 틀 왼변 9번·오른변 9번에 핀(검정)을 앞에서 꽂고, 7칸 빔(하늘색, D 빔)을 가로로 대어 양 끝 구멍을 끼워요.',
         add=[L.along('pin', (x, FT, DZ), '+y') for x in (16.0, 64.0)] + [L.beam('beam7', (16, FT / 2, DZ), (64, FT / 2, DZ), hole='y')]),
    dict(text='6칸 축(빨강)에 부시(연회색) → 901 큰 도르래 → 부시 차례로 끼우고, 뒤에서 위 틀 빈칸을 지나 D 빔 2번 구멍에 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle6', (DX, N.AX6[0], DZ), (DX, N.AX6[1], DZ)), L.along('bush', (DX, N.Y_PUL[1] + FT / 2, DZ), '+y'), printed('pulley'),
              L.along('bush', (DX, 1.5 * FT, DZ), '+y')],
         view=dict(az=210, el=18)),
    dict(text='앞으로 나온 6칸 축에 부시(연회색) → 별 바퀴 차례로 끼워요.',
         add=[L.along('bush', (DX, -FT / 2, DZ), '+y'), printed('star')]),
    dict(text='5칸 축(연회색)에 부시를 끼우고, 뒤에서 받침 빈칸을 지나 기둥 14번에 꽂아요. 앞으로 나온 축에 팔레트 틀의 십자 구멍을 끼워요. '
              'B·C 두 팔레트가 별 끝을 번갈아 막아요.',
         add=[L.span('axle5', (AX, N.AX5[0], AZ), (AX, N.AX5[1], AZ)), L.along('bush', (AX, FT / 2, AZ), '+y'), printed('pallet')]),
    dict(text='7칸 빔(하늘색, 진자)의 1번 구멍을 5칸 축에 끼우고, 2번 구멍을 핀(검정)으로 팔레트 틀의 둥근 구멍에 꽂아요. 앞에 부시(연회색)를 끼우고, 7칸 빔 7번 구멍에 50 g 추를 걸어요.',
         add=[L.beam('beam7', (AX, _ym(N.Y_PEND), AZ), (AX, _ym(N.Y_PEND), AZ - 48), hole='y'),
              L.along('pin', (AX, N.Y_PEND[1], AZ - 8), '+y'), L.along('bush', (AX, N.AX5[0] + FT / 2, AZ), '+y')]),
    dict(text='아래 받침 왼변 9번에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈을 도르래에 묶고 별을 앞에서 볼 때 시계 방향으로 3바퀴 돌려 감은 뒤(끈이 도르래 왼쪽에서 아래로), '
              '끝을 노랑 고무줄에 묶어 그 핀에 걸어요. 고무줄이 별을 반시계로 돌려 하고, 진자를 흔들면 B·C 가 번갈아 별 끝을 잡고 놓아요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(G1, *N.BAND_PIN, '+y')] + _string_and_band(), view=dict(az=210, el=18)),
]

AFTER = [N.GUIDE['steps'][-1]]
