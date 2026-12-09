# -*- coding: utf-8 -*-
"""417 굽은 축으로 왕복 운동 — 그림으로 보는 조립 단계. 치수·자리는 items/n417.py 를 그대로 읽어 쓴다.

좌표: 눕힌 7×11 틀(긴 변이 x 0~80, 짧은 변이 y 0~48), 틀 윗면 z 0. 아랫변(앞, 11구멍)·오른변(7구멍)은 홀수 번만 위아래 구멍.
안내 긴 축 핀 = 아랫변 3·5번, 받침 기둥 핀 = 오른변 1·3번. 그림 속 자세 = 축 A 의 각 TH(굽은 끝이 아래 → 미끄럼쇠 오른쪽 끝).
꺾인 이음 #3(32016): 제 −Z 팔·(0, −sin 22.5°, cos 22.5°) 팔에 십자 구멍, 원점 = 허브(굽는 점), 제 X = 허브 구멍.
직각 이음(6536): 원점 = 십자 구멍(제 X 축), 둥근 구멍은 제 +Y 8 mm 에서 제 Z 축."""
import numpy as np

import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n417 as N

NO = 417
VIEW = dict(az=30, el=24)
TH = 0.0

F = N.FRAME
J, PP, D, R, NV, Q, TQ = N.pose(TH)
K = N.K()
X = np.array((1.0, 0, 0))
S = N.solids(TH)
YS, ZK = N.YS, N.ZK
STUD, T = N.STUD, N.T


def _spider():
    z = np.array((0, 0, 1.0))
    p_low = N._unit(np.cross(z, D))
    return N.place_spider(J, p_low, D)


PRINTS = {
    'post': dict(dat='mm507-417-post.dat', title='MM507 417 Shaft Post D (printed)', stl='417-post.stl',
                 label='받침 기둥 D', icon='lego/print-417-post.svg', make=lambda: mesh_of(N.post_solid())),
    'slide': dict(dat='mm507-417-slide.dat', title='MM507 417 Slide C (printed)', stl='417-slide.stl',
                  label='미끄럼쇠 C', icon='lego/print-417-slide.svg',
                  make=lambda: mesh_of(N.slide_solid().translate((J[0] - N.XM, 0, 0)))),
    'yoke_low': dict(dat='mm507-417-907-yoke-low.dat', title='MM507 417 907 U-joint Yoke lower (printed)', stl='907-ujoint.stl',
                     label='907 갈래', icon='lego/print-907-ujoint.svg', make=lambda: mesh_of(S['y_low'])),
    'yoke_up': dict(dat='mm507-417-907-yoke-up.dat', title='MM507 417 907 U-joint Yoke upper (printed)', stl='907-ujoint.stl',
                    label='907 갈래', icon='lego/print-907-ujoint.svg', make=lambda: mesh_of(S['y_up'])),
    'spider': dict(dat='mm507-417-907-spider.dat', title='MM507 417 907 U-joint Cross (printed)', stl='907-ujoint.stl',
                   label='907 가운데 토막', icon='lego/print-907-ujoint.svg', make=lambda: mesh_of(_spider())),
}

# 축이 출력 부품의 구멍을 지나는 짝(출력 부품 구멍은 겹침 검사가 모름)
MESH = [('axle7', 'post'), ('axle2', 'slide'), ('axle2', 'yoke_low'), ('axle5', 'yoke_up'), ('axle_pin_long', 'slide'),
        ('pin', 'post'),
        # 기운 부품의 테두리 상자 오탐(실제 틈은 n417.check 의 입체 검사: 막대 ~ 축 A·꺾인 이음 3.4 mm, 막대는 굽은 끝 축선에서 8 mm 비켜 지남,
        # 반 부시 ~ 막대 1.7 mm). 꺾인 이음 팔에는 7칸 축·3칸 축이 8 mm 꽂히고, 직각 이음은 팔 끝면에 0.1 mm 띄워 얹힘.
        ('axle5', 'joint_azure82'), ('axle5', 'axle3'), ('axle5', 'half_bush'), ('axle7', 'joint_azure82'),
        ('joint_azure82', 'axle3'), ('joint_azure82', 'perp_dark20')]

ZB = N.PL_T + 0.2 + N.BUSH / 2           # 안내 부시 가운데 높이
ROD0 = J + R * (N.CM.UJ_UP + 0.1)        # 막대 B 아래 끝(위 갈래 허브 안)
XB = N.POST_X[1] + 0.2 + T / 2           # 손잡이 2칸 빔 가운데 x

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 앞으로 가게 바닥에 눕혀요. 아랫변(앞) 구멍은 왼쪽부터 1~11번, 오른변 구멍은 앞에서부터 1~7번이고, '
              '홀수 번만 위아래로 뚫려 있어요.',
         add=[L.frame(F)]),
    dict(text='받침 기둥 D 를 오른변 1·3번 위에 세우고, 핀(검정) 두 개를 틀 아래에서 꽂아 기둥 밑 구멍에 붙여요. (그림은 틀 아래에서 올려다본 모습)',
         add=[printed('post')] + [L.pin_at(F, '오른변', n, '+z', depth=4.0) for n in (1, 3)],
         view=dict(az=30, el=-30)),
    dict(text='긴 축 핀(검정) 두 개를 아랫변 3·5번 구멍에 핀 쪽으로 꽂아요. 긴 축 쪽이 위로 나와요.',
         add=[L.span('axle_pin_long', (x, y, -8.0), (x, y, 16.0)) for x, y in N.GUIDES]),
    dict(text='미끄럼쇠 C 의 긴 홈을 두 축 핀에 위에서 끼우고(혀가 뒤로), 축 핀 끝에 부시(연회색)를 하나씩 끼워 눌러 둬요. 미끄럼쇠는 좌우로만 미끄러져요.',
         add=[printed('slide')] + [L.along('bush', (x, y, ZB), '+z') for x, y in N.GUIDES]),
    dict(text='2칸 축(빨강)을 미끄럼쇠 혀의 둥근 구멍에 끝까지(6 mm) 꽂고, 907 갈래 하나를 허브의 십자 구멍으로 끼워요.',
         add=[L.along('axle2', (J[0], YS, N.PL_T - 6.0 + STUD), '+z'), printed('yoke_low')], view=dict(zoom=1.5, dx=0.08)),
    dict(text='907 가운데 토막의 핀을 갈래 끝 홈으로 넣고 돌려 잠가요. 다른 907 갈래를 가운데 토막에 걸어 잠그고, 그 허브에 5칸 축(연회색, 막대 B)을 꽂아요.',
         add=[printed('spider'), printed('yoke_up'), L.span('axle5', ROD0, ROD0 + R * 40.0)], view=dict(zoom=1.5, dx=0.08)),
    dict(text='7칸 축(노랑)을 받침 기둥의 가로 구멍에 꿰고, 기둥 왼쪽에 부시(연회색)를, 오른쪽에 2칸 빔(하늘색, 손잡이)의 십자 구멍을 끼워요. '
              '2칸 빔의 둥근 구멍에 핀(검정)을 꽂아 손잡이로 써요.',
         add=[L.span('axle7', K + X * N.AX_IN, K + X * (N.AX_IN + 7 * STUD)),
              L.along('bush', (N.POST_X[0] - 0.2 - N.BUSH / 2, YS, ZK), '+x'),
              L.beam('beam2', (XB, YS, ZK), (XB, YS, ZK + STUD), hole='x'),
              L.along('pin', (XB + 4.0, YS, ZK + STUD), '+x')]),
    dict(text='7칸 축 왼쪽 끝에 꺾인 이음 #3(하늘색)의 한 팔을 끼우고, 다른 팔에 3칸 축(노랑)을 꽂아 굽은 끝을 만들어요. 굽은 끝이 아래를 보게 돌려 둬요. (그림은 앞 왼쪽에서 본 모습)',
         add=[L.place('joint_azure82', K, z_to=-X, y_to=(0.0, -np.sin(np.radians(TH)), np.cos(np.radians(TH)))),
              L.span('axle3', K + D * N.AX_IN, K + D * (N.AX_IN + 3 * STUD))], view=dict(az=-40, el=18, zoom=1.4, dx=0.05)),
    dict(text='직각 이음(검정)의 둥근 구멍을 굽은 끝 3칸 축에 끼우면서 막대 B 윗부분을 직각 이음의 십자 구멍에 아래에서 밀어 넣고, 3칸 축 끝에 반 부시(노랑)를 끼워요. '
              '손잡이를 돌리면 굽은 끝이 고개를 돌리고, 막대 B 가 기울며 미끄럼쇠를 좌우로 밀고 당겨요. (그림은 앞 왼쪽에서 본 모습)',
         add=[L.place('perp_dark20', Q, z_to=-D, y_to=-NV),
              L.along('half_bush', K + D * (N.A_SOCK + T / 2 + 0.1 + 2.0), D)], view=dict(az=-40, el=18, zoom=1.4, dx=0.05)),
]

AFTER = [f'손잡이를 한 바퀴 돌리며 미끄럼쇠가 얼마나 오가는지 재 봐요(계산으로는 {N.STROKE:.1f} mm). 굽은 끝이 아래를 볼 때와 위를 볼 때 미끄럼쇠는 어디에 있나요?']
