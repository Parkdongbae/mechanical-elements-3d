# -*- coding: utf-8 -*-
"""234 버지 탈진기 — 그림으로 보는 조립 단계. 치수·자리는 items/n234.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y, 아랫변 쪽이 책상 끝), z 위, 눕힌 7×11 틀 윗면 z 0.
가로 빔 셋 = 왼변·오른변 1·5·9번(위아래 구멍), 바퀴 축 = 가운데 빔 4번, 스핀들(12칸 축)은 받침 기둥 위를 앞뒤로 지나고
진자는 스핀들 앞끝(책상 밖)에 매달린다. 그림 자세: 진자가 가운데를 지나는 순간(n234.pose3d)."""
import math

import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n234 as N

NO = 234
VIEW = dict(az=35, el=28)
F = N.FRAME
CX, CY = N.CXY
FT = N.FR_T
ZS = N.zw(N.Z_S)                  # 스핀들 높이(입체 z)
PHI, SIG = N.pose3d()
ZP = FT + CM.T / 2                # 도르래 홈 높이


def _ym(r):
    return (r[0] + r[1]) / 2


PRINTS = {
    'wheel': dict(dat='mm507-234-crown-wheel.dat', title='MM507 234 Crown Wheel 13T (printed)', stl='234-crown-wheel.stl',
                  label='크라운 휠(톱날 이 13)', icon='lego/print-234-crown-wheel.svg', make=lambda: mesh_of(N.wheel_world(PHI))),
    'flag1': dict(dat='mm507-234-pallet-flag-1.dat', title='MM507 234 Pallet Flag front (printed)', stl='234-pallet-flag.stl',
                  label='팔레트 깃발', icon='lego/print-234-pallet-flag.svg', make=lambda: mesh_of(N.flag_world(1, SIG))),
    'flag2': dict(dat='mm507-234-pallet-flag-2.dat', title='MM507 234 Pallet Flag back, flipped (printed)', stl='234-pallet-flag.stl',
                  label='팔레트 깃발', icon='lego/print-234-pallet-flag.svg', make=lambda: mesh_of(N.flag_world(2, SIG))),
    'post': dict(dat='mm507-234-spindle-post.dat', title='MM507 234 Spindle Post (printed)', stl='234-spindle-post.stl',
                 label='스핀들 받침 기둥', icon='lego/print-234-spindle-post.svg', make=lambda: mesh_of(N.post_world(N.BRK_Y[0]))),
    'pulley': dict(dat='mm507-234-901-pulley-big.dat', title='MM507 234 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg',
                   make=lambda: mesh_of(CM.pulley('big').translate((CX, CY, FT)))),
}


def _string_and_band():
    """끈: 도르래 홈에 감긴 호 → 당기는 쪽 접점 → 고무줄 매듭. 당기면 바퀴가 위에서 볼 때 반시계로 돌도록 접점을 고름."""
    r = CM.PUL_R['big'] - CM.PUL_DEPTH + 0.5
    qx, qy, _ = F.hole(*N.BAND_PIN)
    dx, dy = qx - CX, qy - CY
    Lq = math.hypot(dx, dy)
    base = math.atan2(dy, dx)
    best = None
    for s in (+1, -1):
        a = base + s * math.acos(r / Lq)
        px, py = CX + r * math.cos(a), CY + r * math.sin(a)
        tq = (px - CX) * (qy - py) - (py - CY) * (qx - px)        # 당기는 힘의 돌림(+ = 반시계)
        if tq > 0:
            best = a
    a1 = best
    arc = [(CX + r * math.cos(a1 - math.radians(d)), CY + r * math.sin(a1 - math.radians(d)), ZP) for d in range(300, -1, -15)]
    p = arc[-1]
    zk = ZP                                                        # 3칸 핀이 빔 위로 나온 높이(8~16)의 가운데쯤
    k = (p[0] + 0.55 * (qx - p[0]), p[1] + 0.55 * (qy - p[1]), zk)
    return [L.string(arc + [k], color='갈색'), L.band('band_yellow', [k, (qx, qy, zk)], normal='z')]


STEPS = [
    dict(text='7×11 틀(자홍)을 책상에 눕히고 아랫변(앞)을 책상 끝에 맞춰요. 긴 변(왼변·오른변) 구멍은 앞에서부터 1~11번이고, 홀수 번만 위아래로 뚫려 있어요. '
              '왼변·오른변의 1번·5번·9번 구멍에 핀(검정)을 위에서 꽂아요. 핀의 반은 위로 나와 있어요. 오른변 9번에만 3칸 핀(파랑)을 꽂아요(나중에 고무줄 걸이).',
         add=[L.frame(F)] + [L.pin_at(F, e, n, '+z') for n in N.BEAM_N for e in ('왼변', '오른변') if (e, n) != N.BAND_PIN]
             + [L.pin_at(F, *N.BAND_PIN, '+z', key='pin3', depth=FT)]),
    dict(text='7칸 빔(하늘색) 세 개를 가로로 얹어 양 끝 구멍을 핀에 끼워요. 앞 빔은 아랫변 위에 겹쳐요.',
         add=[L.beam('beam7', (0, y, FT / 2), (48, y, FT / 2), hole='z') for y in N.BEAM_Y]),
    dict(text='4칸 축(검정)에 부시(연회색)를 끼우고, 틀 아래 빈칸에서 가운데 빔 4번 구멍에 위로 꽂아요. 부시가 빔 밑에 닿아요. (그림은 아래에서 올려다본 모습)',
         add=[L.span('axle4', (CX, CY, -FT), (CX, CY, 3 * FT)), L.along('bush', (CX, CY, -FT / 2), '+z')],
         view=dict(az=35, el=-30)),
    dict(text='위로 솟은 4칸 축에 901 큰 도르래를 끼우고, 크라운 휠을 이가 위로 오게 끼워 도르래 위에 얹어요.',
         add=[printed('pulley'), printed('wheel')], view=dict(zoom=1.3)),
    dict(text='앞 빔과 뒤 빔의 3번·5번 구멍에 핀(검정)을 하나씩 위에서 꽂아요. 핀의 반은 위로 나와 있어요.',
         add=[L.along('pin', (x, y, FT), '+z') for y in N.BRK_Y for x in (CX - 8, CX + 8)]),
    dict(text='받침 기둥 두 개를 밑 구멍 두 개가 핀에 끼이게 세워요. 기둥 위의 스핀들 구멍이 앞뒤로 한 줄이 돼요.',
         add=[printed('post'), printed('post', shift=(0, N.BRK_Y[1] - N.BRK_Y[0], 0))]),
    dict(text='12칸 축(빨강, 스핀들)을 뒤에서 반 부시(노랑) → 뒤 기둥 → 깃발(뒤, 뒤집어 끼움) → 깃발(앞) → 앞 기둥 차례로 꿰어요. '
              '깃발 둘은 바퀴 테 바로 위에서 하나는 왼쪽으로, 하나는 오른쪽으로 기울어요.',
         add=[L.span('axle12', (CX, N.SPIN_Y[0], ZS), (CX, N.SPIN_Y[1], ZS)), L.along('half_bush', (CX, _ym(N.Y_HBB), ZS), '+y'),
              printed('flag2'), printed('flag1')], view=dict(az=90, el=14, zoom=1.5)),
    dict(text='앞으로 나온 스핀들에 2칸 빔(하늘색)의 십자 구멍 → 7칸 빔(하늘색)의 1번 구멍 → 반 부시(노랑) 차례로 끼워요. 7칸 빔은 아래로 늘어뜨려요(진자).',
         add=[L.beam('beam2', (CX, _ym(N.Y_B2), ZS), (CX, _ym(N.Y_B2), ZS - 8), hole='y'),
              L.beam('beam7', (CX, _ym(N.Y_PEND), ZS), (CX, _ym(N.Y_PEND), ZS - 48), hole='y'),
              L.along('half_bush', (CX, _ym(N.Y_HBF), ZS), '+y')]),
    dict(text='핀(검정)으로 2칸 빔의 둥근 구멍과 7칸 빔 2번 구멍을 이어 진자가 스핀들과 함께 흔들리게 해요. 7칸 빔 7번 구멍에 50 g 추를 걸어요(진자가 책상 밖으로 늘어져요).',
         add=[L.along('pin', (CX, N.Y_PEND[1], ZS - 8), '+y')], view=dict(az=20, el=20, zoom=1.3, dx=0.15)),
    dict(text='끈을 도르래에 묶고 바퀴를 위에서 볼 때 시계 방향으로 3바퀴 돌려 끈을 감은 뒤, 끈 끝을 노랑 고무줄에 묶어 뒤 빔 오른쪽 끝에서 위로 나온 3칸 핀에 걸어요. '
              '고무줄이 끈을 당겨 바퀴가 반시계로 돌려 하고, 진자를 흔들면 두 깃발이 번갈아 이를 막고 놓아 바퀴가 한 칸씩 돌아요.',
         add=_string_and_band()),
]

AFTER = [N.GUIDE['steps'][-1]]
