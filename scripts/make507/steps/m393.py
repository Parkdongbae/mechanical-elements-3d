# -*- coding: utf-8 -*-
"""393 렌즈 연마 장치 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n393.py 를 그대로 읽어 쓴다(N.FRAMES·rails·lens_holder·top_block·arm_at·solids·cup_axle_ends …).
좌표: x = 두 기둥 틀 사이(왼쪽 틀 x 0, 오른쪽 틀 x 72), y = 틀 가로(앞 0 → 뒤 48), z 위(아래 모서리 구멍 높이 0, 탁자 z −4).
세운 7×11 틀 둘의 아래 안내 축 = 왼변·오른변 1번(맨 아래 모서리 구멍), 위 안내 축 = 윗변 3·5번 — 모두 틀 면에 수직인 구멍.
그림은 팔이 오른쪽(φ = 0°)을 가리킨 자세. 컵부터 아래에서 위로 쌓아 올린다(그래야 부품이 떠 보이지 않는다)."""
import ldraw as L
from ldraw import printed, mesh_of

import n393 as N

NO = 393
VIEW = dict(az=22, el=24)

_S = N.solids(0.0)
_UJ = dict(stl='907-ujoint.stl', icon='lego/print-907-ujoint.svg')
PRINTS = {
    'holder': dict(dat='mm507-393-lens-holder.dat', title='MM507 393 Lens Holder (printed)', stl='393-lens-holder.stl',
                   label='렌즈 받침(구면 덮개 + 아래가 트인 안내 축 홈 2)', icon='lego/print-393-lens-holder.svg',
                   make=lambda: mesh_of(N.lens_holder()), edge_deg=40.0),
    'block': dict(dat='mm507-393-top-block.dat', title='MM507 393 Top Block (printed)', stl='393-top-block.stl',
                  label='축 받침(세로 구멍 + 안내 축 구멍 2)', icon='lego/print-393-top-block.svg', make=lambda: mesh_of(N.top_block())),
    'cup': dict(dat='mm507-393-cup.dat', title='MM507 393 Cup (printed)', stl='393-cup.stl',
                label='컵(구면 + 막힌 둥근 구멍)', icon='lego/print-393-cup.svg', make=lambda: mesh_of(_S['cup']), edge_deg=40.0),
    'arm': dict(dat='mm507-393-arm.dat', title='MM507 393 Arm (printed)', stl='393-arm.stl',
                label=f'굽은 팔(십자 구멍 둘, {N.E:.1f} mm)', icon='lego/print-393-arm.svg', make=lambda: mesh_of(N.arm_at(0.0))),
    'y_low': dict(dat='mm507-393-907-yoke-low.dat', title='MM507 393 907 U-joint Yoke lower (printed)', label='907 유니버설 조인트 갈래(아래)',
                  make=lambda: mesh_of(_S['y_low']), **_UJ),
    'spider': dict(dat='mm507-393-907-spider.dat', title='MM507 393 907 U-joint Cross (printed)', label='907 유니버설 조인트 가운데 토막',
                   make=lambda: mesh_of(_S['sp']), **_UJ),
    'y_up': dict(dat='mm507-393-907-yoke-up.dat', title='MM507 393 907 U-joint Yoke upper (printed)', label='907 유니버설 조인트 갈래(위)',
                 make=lambda: mesh_of(_S['y_up']), **_UJ),
}

F0, F1 = N.FRAMES
_R = N.rails()
_C0, _C1 = N.cup_axle_ends(0.0)
_OX = N.XC + N.E


def _rail(key, y, z):
    x0, x1 = N.RAIL_X[key]
    return L.span(key, (x0, y, z), (x1, y, z))


def _hbs(rs):
    return [L.along('half_bush', (hx, y, z), '+x') for _, (y, z) in rs for hx in N.HB_X]


_BOT = [r for r in _R if r[0] == 'axle12']
_TOP = [r for r in _R if r[0] == 'axle11']
_HZ = sum(N.HANDLE_Z) / 2

STEPS = [
    dict(text='7×11 틀(자홍) 두 개를 짧은 변이 아래로 가게 세워 72 mm 떨어지게 마주 놓아요(안쪽 면 사이 64 mm). '
              '윗변 구멍은 앞쪽부터 1~7번, 왼변·오른변은 아래부터 1~11번이에요. 홀수 번이 틀 면을 앞뒤로 뚫은 구멍이에요.',
         add=[L.frame(F0), L.frame(F1)]),
    dict(text='12칸 축(빨강) 두 개를 두 틀의 왼변 1번·오른변 1번(맨 아래 모서리 구멍)에 꿰어 두 틀을 잇고, 축 양 끝(틀 바깥)에 반 부시(노랑)를 끼워요.',
         add=[_rail(k, *r) for k, r in _BOT] + _hbs(_BOT)),
    dict(text='렌즈 받침을 두 틀 사이에 위에서 얹어, 바닥의 두 홈에 아래 안내 축이 들어가게 해요. 받침은 탁자에 닿아요.',
         add=[printed('holder')]),
    dict(text='축 받침을 두 틀 사이 위쪽에 들고, 11칸 축(노랑) 두 개를 윗변 3번·5번에 꿰면서 축 받침의 두 가로 구멍을 지나게 해요.',
         add=[printed('block')] + [_rail(k, *r) for k, r in _TOP]),
    dict(text='위 안내 축 양 끝(틀 바깥)에도 반 부시를 끼워요.',
         add=_hbs(_TOP)),
    dict(text='컵을 오목한 면이 아래로 가게 렌즈 위에 얹어요. 컵 윗면의 구멍이 렌즈 가운데에서 조금 오른쪽으로 기울어 있어요.',
         add=[printed('cup')], view=dict(zoom=1.3, dy=-0.06)),
    dict(text='2칸 축(빨강, 컵 축)을 공용 907 조인트의 아래 갈래 허브에 꽂고, 축 끝을 컵 윗면 구멍에 넣어요. 컵은 이 축 위에서 마음대로 돌아요.',
         add=[L.span('axle2', tuple(_C0), tuple(_C1)), printed('y_low')], view=dict(zoom=1.3, dy=-0.02)),
    dict(text='907 가운데 토막을 아래 갈래에 끼우고, 위 갈래를 그 위에 끼워 허브가 위를 보게 해요.',
         add=[printed('spider'), printed('y_up')], view=dict(zoom=1.3, dy=0.02)),
    dict(text='다른 2칸 축(비킨 축)을 위 갈래 허브에 꽂고, 굽은 팔의 한쪽 십자 구멍을 그 위에 끼워요. 팔은 축 받침 밑에서 왼쪽(가운데)으로 뻗어요.',
         add=[L.span('axle2', (_OX, N.YC, N.OFF_Z[0]), (_OX, N.YC, N.OFF_Z[1])), printed('arm')], view=dict(zoom=1.3, dy=0.04)),
    dict(text='2칸 빔(하늘색, 손잡이)의 둥근 구멍에 핀(검정)을 꽂아 반이 위로 나오게 해요. 4칸 축(검정)을 위에서 2칸 빔 십자 구멍 → 축 받침 가운데 구멍 → 굽은 팔의 다른 십자 구멍 차례로 꽂아요. '
              '손잡이를 돌리면 팔이 컵을 렌즈 둘레로 끌고 돌고, 컵은 바퀴마다 조금씩 비켜 가며 렌즈를 고르게 닦아요.',
         add=[L.beam('beam2', (N.XC, N.YC, _HZ), (N.XC + 8, N.YC, _HZ), hole='z'), L.along('pin', (N.XC + 8, N.YC, N.HANDLE_Z[1]), '+z'),
              L.span('axle4', (N.XC, N.YC, N.AX4_Z[0]), (N.XC, N.YC, N.AX4_Z[1]))]),
]

AFTER = [N.GUIDE['steps'][-1]]
