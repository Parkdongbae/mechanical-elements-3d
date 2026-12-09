# -*- coding: utf-8 -*-
"""004 같은 평면의 직각 전동 — 그림으로 보는 조립 단계. 치수·자리는 items/n004.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위)는 N.W 로 바꾼다(돌림, 거울 아님).
세운 11×15 틀 둘(앞 틀 y −8~0, 뒤 틀 y 40~48). 앞뒤로 뚫린 홀수 번 구멍만 쓴다: T = 윗변 7번, L·R = 왼변·오른변 3번,
G 받침 = 아랫변 5번, 아래 9칸 축 = 아랫변 1번·11번. G 는 직각 이음 3칸(42003)의 먼 끝 핀 구멍(x 48, T 바로 아래)에 세운 축 핀 위의 작은 바퀴.
직각 이음 3칸: 제 Y 가 길이(원점 = 가운데 핀 구멍, 십자 구멍은 제 −Y 8 mm, 먼 핀 구멍은 +Y 8 mm), 십자 구멍 축 = 제 X, 핀 구멍 축 = 제 Z."""
import ldraw as L
from ldraw import printed, mesh_of

import n004 as N

NO = 4
VIEW = dict(az=30, el=22)

W = N.W
F, FB = N.FRAME, N.FRAME_B
TH, STUD, GAP = N.TH, N.STUD, N.GAP
TX, TY = N.T_C
BX = N.BLK_X
PZ, PT = N.PUL_Z, N.T
BACK = dict(az=208, el=22)


def _on(key, x, y, z0, z1):
    return L.along(key, W(x, y, (z0 + z1) / 2), '+y')


def _axle(key, x, y, z0, z1):
    return L.span(key, W(x, y, z0), W(x, y, z1))


def _belt():
    """끈(고무줄 이은 곳에서 끊어 열린 줄) + 노랑 고무줄(L → G 아랫가닥 가운데)"""
    pts = N.belt_points()
    i = next(k for k, p in enumerate(pts) if abs(p[0] - N.G_X) < 1e-6 and abs(p[1] - N.Y_IN) < 1e-6 and p[2] != N.ZB)   # 바퀴에 닿는 곳
    seq = pts[i:] + pts[1:i]
    a, b = N.BAND_X
    rope = [(b, N.Y_IN, N.ZB)] + seq + [(a, N.Y_IN, N.ZB)]
    s = L.string([W(*p) for p in rope], thick=1.2, color='갈색')
    band = L.band('band_yellow', [(W(a, N.Y_IN, N.ZB), 0.6), (W(b, N.Y_IN, N.ZB), 0.6)], normal='y', thick=1.2)
    return [s, band]


PRINTS = {
    'tb': dict(dat='mm507-004-901-pulley-big.dat', title='MM507 004 901 Big Pulley T (printed)', stl='901-pulley-big.stl',
               label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at('big', N.T_C))),
    'ls': dict(dat='mm507-004-901-pulley-small.dat', title='MM507 004 901 Small Pulley (printed)', stl='901-pulley-small.stl',
               label='901 작은 도르래', icon='lego/print-901-pulley-small.svg', make=lambda: mesh_of(N.pulley_at('small', N.L_C))),
}

LR = (N.L_C, N.R_C)

STEPS = [
    dict(text='11×15 틀(하늘색) 하나를 짧은 변이 아래로 가게 세워요(앞 틀). 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이고, '
              '홀수 번이 앞뒤로 뚫린 구멍이에요. 9칸 축(연회색) 두 개에 부시(연회색)를 끼우고 앞에서 아랫변 1번·11번에 꽂아요.',
         add=[L.frame(F)] + [_on('bush', x, 0, -2 * TH, -TH) for x in N.FOOT_X] + [_axle('axle9', x, 0, *N.AX9_Z) for x in N.FOOT_X]),
    dict(text='T 축: 9칸 축(연회색)을 2칸 빔(하늘색, 손잡이 팔)의 십자 구멍에 끼우고 앞 틀 윗변 7번에 앞에서 꽂아요. 틀 뒤로 나온 축에 부시를 하나 끼워요.',
         add=[L.beam('beam2', W(TX, TY, -1.5 * TH), W(TX + STUD, TY, -1.5 * TH), hole='y'), _axle('axle9', TX, TY, *N.AXT_Z),
              _on('bush', TX, TY, 0, STUD)]),
    dict(text='T 축에 901 큰 도르래(T)를 끼우고 부시 3개를 더 끼워요.',
         add=[printed('tb')] + [_on('bush', TX, TY, PZ + PT + k * STUD, PZ + PT + (k + 1) * STUD) for k in range(3)]),
    dict(text='L·R 축: 8칸 축(검정) 두 개에 반 부시(노랑)를 끼우고 앞 틀 왼변 3번·오른변 3번에 앞에서 꽂아요. 틀 뒤로 나온 축에 부시를 하나씩 끼워요.',
         add=[_on('half_bush', x, y, -TH - 4, -TH) for x, y in LR] + [_axle('axle8', x, y, *N.AX8_Z) for x, y in LR]
             + [_on('bush', x, y, 0, STUD) for x, y in LR]),
    dict(text='두 축에 901 작은 도르래(L·R)를 끼우고 부시를 3개씩 더 끼워요. T·L·R 세 도르래의 홈이 한 면에 놓여요.',
         add=[printed('ls'), printed('ls', shift=(N.R_C[0] - N.L_C[0], 0.0, N.R_C[1] - N.L_C[1]))]
             + [_on('bush', x, y, PZ + PT + k * STUD, PZ + PT + (k + 1) * STUD) for x, y in LR for k in range(3)]),
    dict(text='G 받침 축: 남은 8칸 축에 반 부시를 끼우고 앞 틀 아랫변 5번에 앞에서 꽂아요. 틀 뒤로 나온 축에 부시 2개 → 반 부시를 끼워요.',
         add=[_on('half_bush', BX, 0, -TH - 4, -TH), _axle('axle8', BX, 0, *N.AX8_Z)]
             + [_on(k, BX, 0, z0, z1) for k, z0, z1 in N.G_STACK[:3]]),
    dict(text='직각 이음 3칸(빨강)은 한쪽 끝이 십자 구멍, 가운데와 다른 끝이 핀 구멍이에요. 끝 십자 구멍을 G 받침 축에 끼워 오른쪽으로 눕히고(핀 구멍이 위아래를 봄), '
              '축에 부시 → 반 부시를 더 끼워요.',
         add=[L.place('perp_red22', W(BX + STUD, 0, N.G_Z), z_to='+z', y_to='+x')] + [_on(k, BX, 0, z0, z1) for k, z0, z1 in N.G_STACK[3:]]),
    dict(text='다른 11×15 틀(뒤 틀)을 여섯 축 끝에 끼워요(아랫변 1·5·11번, 왼변·오른변 3번, 윗변 7번). 9칸 축 끝에는 부시, 8칸 축과 T 축 끝에는 반 부시를 끼워요. '
              '(그림은 뒤에서 본 모습)',
         add=[L.frame(FB)] + [_on('bush', x, 0, GAP + TH, GAP + 2 * TH) for x in N.FOOT_X]
             + [_on('half_bush', x, y, GAP + TH, GAP + TH + 4) for x, y in (N.T_C, N.L_C, N.R_C, (BX, 0))], view=BACK),
    dict(text='축 핀(황갈색)을 핀 쪽부터 이음의 먼 끝 핀 구멍(T 바로 아래)에 위에서 꽂아요. 축 쪽이 위로 나와요.',
         add=[L.along('axle_pin_free', W(N.G_X, N.PIN_G[1], N.G_Z), '+z')], view=dict(az=30, el=30, zoom=1.8, dy=-0.3)),
    dict(text='위로 나온 축에 작은 바퀴(흰 테 + 검정 타이어)를 끼워요. 이 바퀴가 G 예요.',
         add=[L.along('tire_small', W(N.G_X, N.G_Y0 + N.GW / 2, N.G_Z), '+z')]),
    dict(text='2칸 빔의 둥근 구멍에 3칸 핀(파랑)을 꽂아 두 칸이 앞으로 나오게 해요. 이것이 T 를 돌리는 손잡이예요.',
         add=[L.span('pin3', W(*N.HANDLE, -2 * TH - 16), W(*N.HANDLE, -TH))]),
    dict(text='끈과 노랑 고무줄을 이어 고리를 만들어요. T 위 → 왼쪽으로 내려 L 바깥 → L 밑 → 오른쪽으로 G 앞에 닿아 G 를 뒤로 한 바퀴 감고 → R 밑 → R 바깥 → T 로 걸어요. '
              '손잡이로 T 를 돌리면 아랫가닥이 G 를 끌어 G 가 누운 채로 돌아요.',
         add=_belt()),
]

AFTER = [N.GUIDE['steps'][-1]]
