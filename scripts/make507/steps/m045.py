# -*- coding: utf-8 -*-
"""045 마찰 홈 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n045.py 를 그대로 읽어 쓴다.
좌표: 틀 좌표 x 오른쪽, y 뒤(앞 = −y), z 위. 긴 변이 아래로 가게 세운 7×11 틀 [y 0, 8], 왼쪽 아래 구멍 (0, ·, 0) — n045 의 2D (x, y) = (x, z).
작은 바퀴 축 = 윗변 3번, 흔들 팔(5칸 빔, [y −8, 0]) 받침 = 윗변 9번, 큰 바퀴 = 팔 3번, 고무줄 = 틀 뒤(y 12)에서 팔 5번 3칸 핀 ↔ 아랫변 3번 핀.
발: 아랫변 4번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로, 7칸 빔 둘을 앞뒤로 눕혀 끼움."""
import ldraw as L
from ldraw import printed, mesh_of

import n045 as N

NO = 45
VIEW = dict(az=30, el=22)
F = N.FRAME
FT = N.FT
(AX, AZ), (PX, PZ) = N.A_XY, N.P_XY
_pts = N.arm_pts()
BX, BZ = _pts[N.ARM_B]
KX, KZ = _pts[N.ARM_K]
NX, NZ = N.ANCHOR

PRINTS = {
    'small': dict(dat='mm507-045-groove-wheel-small.dat', title='MM507 045 V-Groove Wheel small (printed)', stl='045-groove-wheel-small.stl',
                  label='V 홈 바퀴(작은 것, 구동 — 양 끝이 능선, 홈 5줄)', icon='lego/print-045-groove-wheel-small.svg',
                  make=lambda: mesh_of(N.wheel_at('A'))),
    'big': dict(dat='mm507-045-ridge-wheel-big.dat', title='MM507 045 V-Ridge Wheel big (printed)', stl='045-ridge-wheel-big.stl',
                label='V 테 바퀴(큰 것, 피동 — 능선 5줄)', icon='lego/print-045-ridge-wheel-big.svg', make=lambda: mesh_of(N.wheel_at('B'))),
}
MESH = [('small', 'big')]          # V 테가 V 홈에 눌려 맞닿음

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이에요. 홀수 번은 앞뒤로 뚫린 구멍, '
              '짝수 번은 옆으로 뚫린 구멍이에요. 아랫변 4번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in (4, 10)]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 뒤에서 둘째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text=f'아랫변 {N.HN}번(앞뒤로 뚫린 구멍)에 핀(검정)을 앞에서 꽂아 반이 틀 뒤로 나오게 해요. 고무줄을 걸 곳이에요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '아랫변', N.HN, '+y')], view=dict(az=212, el=22)),
    dict(text=f'윗변 {N.HP}번에 마찰 없는 핀(연회색)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '윗변', N.HP, '-y', key='pin_free')]),
    dict(text=f'5칸 빔(자홍, 흔들 팔)의 1번 구멍을 그 핀에 끼우고 아래로 늘어뜨려요. 팔 5번 구멍(아래 끝)에 3칸 핀(파랑)을 앞에서 꽂아 두 칸이 뒤로 나오게 해요. '
              '팔은 핀 둘레로 흔들 수 있어요.',
         add=[L.beam('beam5', (PX, -FT / 2, PZ), (KX, -FT / 2, KZ), hole='y'), L.along('pin3', (KX, -FT + 1.5 * N.T, KZ), '+y')]),
    dict(text=f'8칸 축(검정)에 부시(연회색)를 끼우고, 뒤에서 윗변 {N.HA}번에 꽂아 앞으로 내밀어요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle8', (AX, N.AX_A[1], AZ), (AX, N.AX_A[0], AZ)), L.along('bush', (AX, sum(N.A_BUSH[0]) / 2, AZ), '+y')],
         view=dict(az=212, el=22)),
    dict(text='앞으로 나온 8칸 축에 부시(연회색)를 끼워 틀 앞면에 닿게 해요.',
         add=[L.along('bush', (AX, sum(N.A_BUSH[1]) / 2, AZ), '+y')], view=dict(zoom=1.5, dx=-0.2, dy=0.2)),
    dict(text='그 앞에 작은 바퀴(V 홈)를 끼워요.',
         add=[printed('small')]),
    dict(text='7칸 축(노랑)에 부시(연회색)를 끼우고, 틀 뒤 빈칸에서 팔 3번 구멍에 꽂아 앞으로 내밀어요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle7', (BX, N.AX_B[1], BZ), (BX, N.AX_B[0], BZ)), L.along('bush', (BX, sum(N.B_BUSH[0]) / 2, BZ), '+y')],
         view=dict(az=212, el=22)),
    dict(text='앞으로 나온 7칸 축에 큰 바퀴(V 테) → 부시(연회색) 차례로 끼워요. 팔을 왼쪽으로 밀어 큰 바퀴의 테 다섯 줄이 작은 바퀴의 홈에 끼게 해요.',
         add=[printed('big'), L.along('bush', (BX, sum(N.B_BUSH[1]) / 2, BZ), '+y')]),
    dict(text=f'틀 뒤에서 빨강 고무줄을 팔 5번 3칸 핀 끝과 아랫변 {N.HN}번 핀에 걸어요. 고무줄이 팔 아래 끝을 왼쪽 아래로 당겨 큰 바퀴를 작은 바퀴에 눌러요. '
              '(그림은 뒤에서 본 모습)',
         add=[L.band('band_red', [(KX, N.Y_BAND, KZ), (NX, N.Y_BAND, NZ)], normal='y')], view=dict(az=212, el=22)),
    dict(text='작은 바퀴 축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 손잡이를 돌리면 이가 없는데도 V 테와 V 홈의 비탈면이 눌려 큰 바퀴가 거꾸로 돌아요.',
         add=[L.along('gear12', (AX, sum(N.Y_G12) / 2, AZ), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
