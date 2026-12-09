# -*- coding: utf-8 -*-
"""042 엇각 기어 (1) — 그림으로 보는 조립 단계. 치수·자리는 items/n042.py 를 그대로 읽어 쓴다.
좌표: 틀 좌표(x 오른쪽, y 뒤 — 앞 = −y, z 위). n042 의 계산 좌표 (x, y 위, z 앞) 은 N.W() 로 바꾼다.
세운 7×11 틀(y −8~0) 윗변 앞에 7칸 빔(y −16~−8)을 윗변 1번·7번 핀으로 덧대고, 받침은 빔 4번·6번 핀, A 축은 윗변 5번 + 빔 5번.
발: 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀을 아래로, 7칸 빔 둘을 앞뒤로 눕혀 끼움."""
import ldraw as L
from ldraw import printed, mesh_of

import n042 as N

NO = 42
VIEW = dict(az=32, el=24)
F = N.FRAME
W = N.W
PA, FT = N.PA, N.FT
MESH = [('gear_a', 'gear_b')]

PRINTS = {
    'gear_a': dict(dat='mm507-042-helical-14.dat', title='MM507 042 Helical Gear 14T 30deg (printed)', stl='042-helical-14.stl',
                   label='비스듬한 이 기어 14이(30°, 구동)', icon='lego/print-042-helical-14.svg', make=lambda: mesh_of(N.gear_a_at())),
    'gear_b': dict(dat='mm507-042-spur-16.dat', title='MM507 042 Spur Gear 16T (printed)', stl='042-spur-16.stl',
                   label='곧은 이 기어 16이(피동)', icon='lego/print-042-spur-16.svg', make=lambda: mesh_of(N.gear_b_at())),
    'block': dict(dat='mm507-042-skew-block.dat', title='MM507 042 Skew Block (printed)', stl='042-skew-block.stl',
                  label='엇각 받침(곧은 구멍 + 30° 기운 구멍)', icon='lego/print-042-skew-block.svg', make=lambda: mesh_of(N.block_at())),
}


def _a(z):
    """A 축 위 자리(계산 좌표 z)"""
    return W((PA[0], PA[1], z))


def _b(t):
    return W(N.b_pt(t))


UBW = W(N.UB)                                      # B 축 방향(틀 좌표, 앞쪽으로 갈수록 +x)

STEPS = [
    dict(text='7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이에요. 홀수 번은 앞뒤로 뚫린 구멍, '
              '짝수 번은 옆으로 뚫린 구멍이에요. 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in (2, 6)]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 뒤에서 셋째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, -N.FOOT_Z[1], N.FOOT_Y), (x, -N.FOOT_Z[0], N.FOOT_Y), hole='z') for x in N.FOOT_X]),
    dict(text='윗변 1번과 7번(양쪽 위 모서리, 앞뒤로 뚫린 구멍)에 핀(검정)을 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '윗변', n, '-y') for n in (1, 7)]),
    dict(text='7칸 빔(하늘색)을 틀 윗변 앞에 대고 1번·7번 구멍을 두 핀에 끼워요. 빔 구멍도 왼쪽부터 1~7번이에요.',
         add=[L.beam('beam7', W((0.0, PA[1], sum(N.Z_BM) / 2)), W((6 * N.STUD, PA[1], sum(N.Z_BM) / 2)), hole='y')]),
    dict(text=f'빔 {N.HA - 1}번·{N.HA + 1}번 구멍에 핀(검정)을 꽂아 반이 앞으로 나오게 해요.',
         add=[L.along('pin', W((x, y, N.Z0)), '-y') for x, y in N.PINS], view=dict(zoom=1.6, dy=0.3)),
    dict(text=f'엇각 받침을 넓은 면이 빔에 닿게 대고 두 핀에 끼워요. 받침의 가운데 구멍이 빔 {N.HA}번과 겹치고, 기운 구멍은 아래쪽에 있어요.',
         add=[printed('block')]),
    dict(text=f'8칸 축(검정)에 부시(연회색)를 끼우고, 뒤에서 윗변 {N.HA}번 → 빔 {N.HA}번 → 받침 가운데 구멍 차례로 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle8', _a(N.A_AX[0]), _a(N.A_AX[1])), L.along('bush', _a(sum(N.A_BUSH[0]) / 2), '+y')],
         view=dict(az=212, el=24)),
    dict(text='앞으로 나온 8칸 축에 부시(연회색) → 비스듬한 이 기어(14이) 차례로 끼워요.',
         add=[L.along('bush', _a(sum(N.A_BUSH[1]) / 2), '+y'), printed('gear_a')]),
    dict(text='축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요.',
         add=[L.along('gear12', _a(sum(N.G12_Z) / 2), '+y')]),
    dict(text='6칸 축(빨강)에 부시(연회색)를 끼우고, 틀 빈칸 쪽(뒤)에서 받침의 기운 구멍에 꽂아요. 축이 30° 기울어 앞쪽 끝이 오른쪽으로 가요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle6', _b(N.B_AX[0]), _b(N.B_AX[1])), L.along('bush', _b(sum(N.B_BUSH[0]) / 2), UBW)],
         view=dict(az=200, el=30)),
    dict(text='앞으로 나온 6칸 축에 부시(연회색) → 곧은 이 기어(16이) 차례로 끼우고, 곧은 이 기어를 살살 돌려 위 기어에 물려요. '
              '손잡이를 돌리면 비스듬한 이가 곧은 이를 밀어, 30° 엇갈린 아래 축이 돌아요.',
         add=[L.along('bush', _b(sum(N.B_BUSH[1]) / 2), UBW), printed('gear_b')]),
]

AFTER = [N.GUIDE['steps'][-1]]
