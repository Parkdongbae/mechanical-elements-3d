# -*- coding: utf-8 -*-
"""208 핀 휠과 홈 피니언 — 그림으로 보는 조립 단계. 치수·자리는 items/n208.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위(그림의 (x, y) = 3D 의 (x, z)), 원판 축 = 원점.
세운 11×15 틀(긴 변이 아래, 구멍 x −64 ~ 48) y 0~8 — 원판 축이 지나는 세로 11칸 빔 = 아랫변·윗변 9번, 기둥 = 왼변·오른변 5·7번.
층(뒤 → 앞): 틀(가운데 빈 곳에 20이 기어) → 세로 빔 → 반 부시 → 핀 휠(핀 54개) → 피니언 축(y −39.3, 기둥 위 구멍).
그림 자세: 원판 0°, 피니언이 바깥 핀 원에 물림."""
import ldraw as L
from ldraw import printed, mesh_of

import n208 as N

NO = 208
VIEW = dict(az=26, el=24)
F = N.FRAME
YP = N.Y_PAX
XC = -N.RING[0]

PRINTS = {
    'wheel': dict(dat='mm507-208-pin-wheel.dat', title='MM507 208 Pin Wheel (printed)', stl='208-pin-wheel.stl',
                  label='핀 휠(핀 구멍 54개)', icon='lego/print-208-pin-wheel.svg', make=lambda: mesh_of(N.wheel_at())),
    'pinion': dict(dat='mm507-208-slotted-pinion.dat', title='MM507 208 Slotted Pinion (printed)', stl='208-slotted-pinion.stl',
                   label='홈 피니언(홈 10개)', icon='lego/print-208-slotted-pinion.svg', make=lambda: mesh_of(N.pinion_at(0))),
    'post': dict(dat='mm507-208-post.dat', title='MM507 208 Axle Post (printed)', stl='208-post.stl',
                 label='축 받침 기둥', icon='lego/print-208-post.svg', make=lambda: mesh_of(N.post_at(0))),
}
MESH = [('pinion', 'pin')]          # 원판 핀이 피니언 홈에 물림

STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~15번, 왼변·오른변은 아래부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·14번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 아랫변 9번과 윗변 9번 구멍(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '아랫변', 9, '-y'), L.pin_at(F, '윗변', 9, '-y')]),
    dict(text='11칸 빔(자홍)을 세로로 대고 1번·11번 구멍을 두 핀에 끼워요. 빔 가운데(6번) 구멍이 원판 축 자리예요.',
         add=[L.beam('beam11', (0, -4.0, -40.0), (0, -4.0, 40.0), hole='y')]),
    dict(text='틀 뒤 가운데 빈 곳에 20이 기어(황갈색, 손잡이)를 대고, 4칸 축(검정)을 뒤에서 20이 기어 → 빔 6번 구멍 순으로 앞으로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle4', (0, N.AX4_Y[1], 0), (0, N.AX4_Y[0], 0)), L.along('gear20', (0, sum(N.Y_G20) / 2, 0), '+y')],
         view=dict(az=206, el=24)),
    dict(text='앞으로 나온 4칸 축에 반 부시(노랑)를 끼워 빔 앞면에 대요.',
         add=[L.along('half_bush', (0, sum(N.Y_HB) / 2, 0), '+y')], view=dict(zoom=1.5)),
    dict(text='핀 휠을 4칸 축에 끼워 반 부시 앞에 대요.',
         add=[printed('wheel')]),
    dict(text='핀 휠의 구멍 54개에 핀(검정)을 모두 앞에서 꽂아요(목이 원판 앞면에 닿을 때까지). 세 겹 원(바깥 24개·가운데 18개·안 12개)이 생겨요.',
         add=[L.along('pin', (x, N.Y_WHEEL[0], z), '+y') for i in range(3) for k in range(N.NPIN[i]) for x, z in [N.pin_xy(i, k, 0.0)]]),
    dict(text='틀 왼변·오른변의 5번·7번 구멍(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, s, n, '-y') for s in ('왼변', '오른변') for n in (5, 7)]),
    dict(text='받침 기둥 둘의 핀 구멍을 그 핀에 끼워 틀 앞면에 대요. 기둥 위 구멍이 앞으로 가요.',
         add=[printed('post'), printed('post', shift=(N.POST_XS[1] - N.POST_XS[0], 0.0, 0.0))]),
    dict(text='홈 피니언 양옆에 반 부시(노랑)를 대고, 피니언을 바깥 핀 원 왼쪽(원판 가운데에서 왼쪽으로 36 mm)에 물려 들고 있어요.',
         add=[printed('pinion')] + [L.along('half_bush', (XC + s * (N.WP / 2 + 2.0), YP, 0.0), '+x') for s in (-1, 1)],
         view=dict(zoom=1.4, dx=-0.15)),
    dict(text='9칸 축(연회색)과 8칸 축(검정)을 축 이음 2칸(하양)으로 이어 한 줄로 만들고, 왼쪽 기둥 → 반 부시 → 홈 피니언 → 반 부시 → 오른쪽 기둥 순으로 꿰어요.',
         add=[L.span('axle9', (N.AX9_X[0], YP, 0.0), (N.AX9_X[1], YP, 0.0)), L.along('joint_white76', (N.AX9_X[1], YP, 0.0), '+x'),
              L.span('axle8', (N.AX8_X[0], YP, 0.0), (N.AX8_X[1], YP, 0.0))]),
    dict(text='오른쪽 기둥 밖으로 나온 축 끝에 12이 기어(검정)를 깃발로 끼워요. 손잡이를 돌리면 원판 핀이 피니언 홈을 하나씩 밀어 깃발이 돌아요. '
              '원판을 60° 마다 세운 자리에서 피니언과 반 부시를 가운데 원·안 원으로 밀어 옮기면 깃발 빠르기가 바뀌어요.',
         add=[L.along('gear12', (N.FLAG_X, YP, 0.0), '+x')]),
]

AFTER = [N.GUIDE['steps'][-1]]
