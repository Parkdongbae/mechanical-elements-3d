# -*- coding: utf-8 -*-
"""044 계단식 톱니 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n044.py 를 그대로 읽어 쓴다.
좌표: 틀 좌표 x 오른쪽, y 뒤(앞 = −y), z 위. 긴 변이 아래로 가게 세운 7×11 틀 [y 0, 8], 왼쪽 아래 구멍 (0, ·, 0).
11칸 빔 [y −8, 0] 을 왼변·오른변 5번(z 32)에 핀으로 달고, 16이 축 = 빔 3번(x 16), 24이 축 = 빔 8번(x 56).
발: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로, 7칸 빔 둘을 앞뒤로 눕혀 끼움."""
import ldraw as L
from ldraw import printed, mesh_of

import n044 as N

NO = 44
VIEW = dict(az=30, el=24)
F = N.FRAME
ZG, XA, XB, FT = N.ZG, N.XA, N.XB, N.FT
MESH = [('gear_a', 'gear_b')]

PRINTS = {
    'gear_a': dict(dat='mm507-044-stepped-16.dat', title='MM507 044 Stepped Gear 16T 4 layers (printed)', stl='044-stepped-16.stl',
                   label='계단 이 기어 16이(구동, 4층)', icon='lego/print-044-stepped-16.svg', make=lambda: mesh_of(N.gear_a_at())),
    'gear_b': dict(dat='mm507-044-stepped-24.dat', title='MM507 044 Stepped Gear 24T 4 layers (printed)', stl='044-stepped-24.stl',
                   label='계단 이 기어 24이(피동, 4층)', icon='lego/print-044-stepped-24.svg', make=lambda: mesh_of(N.gear_b_at())),
}

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변 구멍은 아래부터 1~7번이에요. '
              '홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in (2, 10)]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 뒤에서 둘째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text=f'왼변 {N.HROW}번과 오른변 {N.HROW}번(앞뒤로 뚫린 구멍)에 핀(검정)을 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, side, N.HROW, '-y') for side in ('왼변', '오른변')]),
    dict(text=f'11칸 빔(자홍)을 틀 앞에 가로로 대고 1번·11번 구멍을 두 핀에 끼워요. 빔 구멍은 왼쪽부터 1~11번이고, '
              f'빔 {N.HA}번이 16이, {N.HB}번이 24이 기어 자리예요(5칸 = 40 mm).',
         add=[L.beam('beam11', (0.0, -FT / 2, ZG), (10 * N.STUD, -FT / 2, ZG), hole='y')]),
    dict(text=f'16이 계단 기어에 6칸 축(빨강)을, 고리(작은 턱)가 뒤를 보게 꽂고, 축을 앞에서 빔 {N.HA}번에 꽂아요. 축 뒤 끝은 틀 빈칸으로 나와요.',
         add=[L.span('axle6', (XA, N.AX_A[1], ZG), (XA, N.AX_A[0], ZG)), printed('gear_a')]),
    dict(text=f'24이 계단 기어에 5칸 축(연회색)을 고리가 뒤를 보게 꽂고, 16이와 이를 맞물린 채 축을 빔 {N.HB}번에 꽂아요'
              '(계단 이는 한쪽만 밀어 넣으면 층끼리 걸려요).',
         add=[L.span('axle5', (XB, N.AX_B[1], ZG), (XB, N.AX_B[0], ZG)), printed('gear_b')]),
    dict(text='틀 뒤 빈칸으로 나온 두 축 끝에 부시(연회색)를 하나씩 끼워 빔 뒷면에 닿게 해요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (x, sum(N.Y_BUSH) / 2, ZG), '+y') for x in (XA, XB)], view=dict(az=212, el=24)),
    dict(text=f'빔 {N.HA}번 축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 손잡이를 돌리면 네 층의 이가 차례로 물려 24이 기어가 0.67배 빠르기로 거꾸로 돌아요.',
         add=[L.along('gear12', (XA, sum(N.Y_G12) / 2, ZG), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
