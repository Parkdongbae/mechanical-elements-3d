# -*- coding: utf-8 -*-
"""276 세 갈래 정폭 캠 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n276.py 를 그대로 읽어 쓴다.
좌표: n276 의 조립 좌표 mm (x 오른쪽, y 뒤(앞 = −y), z 위, 뒤 틀 아랫변 구멍 z 0, 캠 축 (0, ·, 48)).

설계(n276): 뒤 틀(7×11, 짧은 변이 아래로 세움)에 발(7칸 빔 둘, 아랫변 2·6번 옆 구멍에 핀) → 가로대(7칸 빔 둘, 왼변·오른변 5·9번)
→ 뒤 받침 9칸 빔(가로대 4번에 3·7번) → 안내 빔 둘(뒤 받침 2·8번)·오가는 5×7 틀(긴 변이 가로) → 롤러 빔 5칸 둘(틀 모서리 구멍에 핀)
→ 롤러(5칸 빔 3번에 마찰 없는 핀)·캠 → 부시 → 12이 기어 손잡이. 그림은 캠 0°(틀이 가장 오른쪽)."""
import ldraw as L
from ldraw import printed, mesh_of

import n276 as N

NO = 276
VIEW = dict(az=-32, el=22)     # 앞 왼쪽 위에서

R = N.REAR
F = N.mframe(0.0)
X = N.bar_x(0.0)
CZ = N.CAM_Z
XR = (X - N.D / 2, X + N.D / 2)


def _flat(y0, y1):
    """판 모양 출력 부품: 앞면·뒷면(y 면)의 테두리만 선으로"""
    return lambda a, b: any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in (y0, y1))


Y0, Y1 = N.Y_CAM[1] - N.T, N.Y_CAM[1]
PRINTS = {
    'cam': dict(dat='mm507-276-three-lobe-cam.dat', title='MM507 276 Three-lobe Constant-width Cam (printed)', stl='276-three-lobe-cam.stl',
                label='세 갈래 정폭 캠', icon='lego/print-276-three-lobe-cam.svg', make=lambda: mesh_of(N.cam_at(0.0)), edge=_flat(Y0, Y1)),
    'roller': dict(dat='mm507-276-roller.dat', title='MM507 276 Roller D10 (printed)', stl='276-roller.stl',
                   label='롤러(지름 10)', icon='lego/print-276-roller.svg', make=lambda: mesh_of(N.roller_at(XR[1])), edge=_flat(Y0, Y1)),
}


def _ycen(r):
    return sum(r) / 2


STEPS = [
    dict(text='7×11 틀(자홍)을 짧은 변이 아래로 가게 세워 뒤 틀로 써요. 아랫변 구멍은 왼쪽부터 1~7번, 왼변·오른변 구멍은 아래부터 1~11번이에요. '
              '아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(R)] + [L.pin_at(R, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 맨 뒤 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞으로 길게 나와 틀이 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='뒤 틀 왼변·오른변 5번·9번 구멍(앞뒤로 꿰뚫는 구멍)에 핀(검정)을 꽂고, 7칸 빔(하늘색) 두 개를 가로로 대어 양 끝 구멍을 끼워요(가로대).',
         add=[L.pin_at(R, e, n, '-y') for e in ('왼변', '오른변') for n in N.CROSS_N] +
             [L.beam('beam7', (-24, _ycen(N.Y_CROSS), z), (24, _ycen(N.Y_CROSS), z), hole='y') for z in N.CROSS_Z]),
    dict(text='두 가로대의 가운데(4번) 구멍에 핀(검정)을 꽂고, 9칸 빔(검정, 뒤 받침)을 세로로 대어 3번·7번 구멍을 끼워요. 뒤 받침 5번 구멍이 캠 축 자리예요.',
         add=[L.along('pin', (0, N.Y_SUP[1], z), '+y') for z in N.CROSS_Z] +
             [L.beam('beam9', (0, _ycen(N.Y_SUP), N.SUP_Z[0]), (0, _ycen(N.Y_SUP), N.SUP_Z[-1]), hole='y')]),
    dict(text='뒤 받침의 2번·8번 구멍에 핀(검정)을 앞에서 꽂고, 9칸 빔(검정) 두 개를 가로로 놓아 가운데 5번 구멍을 끼워요(안내 빔).',
         add=[L.along('pin', (0, N.Y_GUIDE[1], z), '+y') for z in N.GUIDE_Z] +
             [L.beam('beam9', (-32, _ycen(N.Y_GUIDE), z), (32, _ycen(N.Y_GUIDE), z), hole='y') for z in N.GUIDE_Z]),
    dict(text='5×7 틀(검정)을 긴 변이 위아래로 가게 세워 두 안내 빔 사이에 끼워요. 틀은 좌우로만 미끄러져요. 짧은 변(왼변·오른변) 구멍은 아래부터 1~5번이고, '
              '1번·5번(모서리)만 앞뒤로 꿰뚫는 구멍이에요.',
         add=[L.frame(F)]),
    dict(text='틀 왼변·오른변의 1번·5번(모서리) 구멍에 핀(검정)을 꽂고, 5칸 빔(자홍) 두 개를 세로로 대어 양 끝 구멍을 끼워요(롤러 빔). '
              '5칸 빔의 3번 구멍이 틀 짧은 변 가운데 높이에 와요.',
         add=[L.pin_at(F, e, n, '-y') for e in ('왼변', '오른변') for n in (1, 5)] +
             [L.beam('beam5', (x, _ycen(N.Y_RB), CZ - 16), (x, _ycen(N.Y_RB), CZ + 16), hole='y') for x in XR]),
    dict(text='두 5칸 빔의 3번 구멍에 마찰 없는 핀(연회색)을 꽂아 반이 앞으로 나오게 하고, 롤러를 하나씩 끼워요.',
         add=[L.along('pin_free', (x, N.Y_CAM[1], CZ), '+y') for x in XR] + [printed('roller'), printed('roller', shift=(-N.D, 0, 0))],
         view=dict(zoom=1.3)),
    dict(text='6칸 축(빨강)에 부시(연회색) 2개를 끼우고 뒤 받침 5번 구멍에 앞에서 꽂아요. 부시 하나는 틀 안 빈칸에, 하나는 두 5칸 빔 사이에 들어가요.',
         add=[L.span('axle6', (0, N.AX6[1], CZ), (0, N.AX6[0], CZ))] + [L.along('bush', (0, _ycen(r), CZ), '+y') for r in N.Y_BUSH[:2]]),
    dict(text='캠을 6칸 축에 끼워 두 롤러 사이에 넣어요. 두 롤러가 캠의 양쪽에 함께 닿아요.',
         add=[printed('cam')], view=dict(zoom=1.3)),
    dict(text='앞에 부시(연회색)와 12이 기어(검정) 손잡이를 끼워요. 앞에서 보아 반시계로 돌리면 캠의 갈래가 롤러를 번갈아 밀어, 틀이 한 바퀴에 3번 좌우로 오가요.',
         add=[L.along('bush', (0, _ycen(N.Y_BUSH[2]), CZ), '+y'), L.along('gear12', (0, _ycen(N.Y_GEAR), CZ), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
