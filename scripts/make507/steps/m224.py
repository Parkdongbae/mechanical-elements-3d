# -*- coding: utf-8 -*-
"""224 지름이 변하는 풀리 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n224.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤, z 위 — 받침 9칸 빔 아랫면 z 0, c 축 = 받침 5번 (0, 0)).

설계(n224): 받침 9칸 빔을 앞뒤로 눕히고(1번 = 뒤 끝 y 32 = 피니언 축, 5번 = c 축, 9번 = 거미판 받침 축) 2번·8번 밑에 7칸 빔 다리 둘을 가로로 핀으로.
층(아래 → 위): 받침 빔 → c·12이 기어(피니언) → 거미판 → 팔 6개(3칸 빔) → 고무줄 → 손잡이(2칸 빔). 그림은 c 가 가운데(Δ 0, 팔 핀 반지름 14)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n224 as N

NO = 224
VIEW = dict(az=28, el=40)
DELTA = 0.0
BY = N.BEAM_Y
UPX, UPY = N.PIN_UP
DNX, DNY = N.PIN_DN
PINS = N.arm_pins(DELTA)

PRINTS = {
    'c': dict(dat='mm507-224-slotted-gear.dat', title='MM507 224 Slotted Gear c 52T (printed)', stl='224-slotted-gear.stl',
              label='굽은 홈 6개 기어 c(이 52)', icon='lego/print-224-slotted-gear.svg', make=lambda: mesh_of(N.c_at(DELTA))),
    'spider': dict(dat='mm507-224-spider.dat', title='MM507 224 Spider Plate (printed)', stl='224-spider.stl',
                   label='거미판(곧은 홈 6개, 고정)', icon='lego/print-224-spider.svg', make=lambda: mesh_of(N.spider_at())),
}


def _arm(pi, a):
    ar = math.radians(a)
    z = sum(N.Z_ARM) / 2
    return L.beam('beam3_yellow', (*pi, z), (pi[0] + 16 * math.cos(ar), pi[1] + 16 * math.sin(ar), z), hole='z')


STEPS = [
    dict(text='7칸 빔(하늘색) 두 개를 좌우로 눕혀 앞뒤로 48 mm(6칸) 떨어지게 놓아요(다리).',
         add=[L.beam('beam7', (-24, y, -N.FT / 2), (24, y, -N.FT / 2), hole='z') for y in N.LEG_Y]),
    dict(text='9칸 빔(검정, 받침)을 다리 위에 앞뒤로 눕혀 놓고, 2번·8번 구멍에 핀(검정)을 꽂아 다리 가운데(4번) 구멍과 이어요. '
              '받침 구멍은 뒤 끝부터 1~9번이에요: 1번 = 피니언 축, 5번 = c 축, 9번 = 거미판 받침 축.',
         add=[L.beam('beam9', (0, BY[0], N.FT / 2), (0, BY[-1], N.FT / 2), hole='z')] +
             [L.along('pin', (0, y, 0), '+z') for y in N.LEG_Y]),
    dict(text='3칸 축(노랑)을 받침 5번에 세우고 굽은 홈 기어 c 를 끼워 받침 위에 얹어요.',
         add=[L.span('axle3', (0, 0, 0), (0, 0, 3 * N.STUD)), printed('c')]),
    dict(text='6칸 축(빨강)을 받침 1번에 세우고 12이 기어(검정, 피니언)를 c 와 맞물리게 끼워 받침 위에 얹어요.',
         add=[L.span('axle6', (UPX, UPY, N.AX6_Z[0]), (UPX, UPY, N.AX6_Z[1])), L.along('gear12', (UPX, UPY, N.Z_C[0] + N.FT / 2), '+z')]),
    dict(text='3칸 축(노랑)을 받침 9번에 세우고 부시(연회색)를 끼워 받침 위에 얹어요.',
         add=[L.span('axle3', (DNX, DNY, 0), (DNX, DNY, 3 * N.STUD)), L.along('bush', (DNX, DNY, 1.5 * N.FT), '+z')]),
    dict(text='거미판을 얹어요: 가운데 구멍에 c 축, 뒤 둥근 구멍에 피니언 축, 앞 십자 구멍에 받침 축이 들어가요. 곧은 홈 6개가 c 의 굽은 홈 6개와 겹쳐 보여요.',
         add=[printed('spider')]),
    dict(text='3칸 빔(노랑) 팔 6개를 곧은 홈 위에 반지름 방향으로 놓고, 안쪽 구멍에 3칸 핀(파랑)을 끝까지 꽂아요(팔 → 거미판 홈 → c 의 굽은 홈).',
         add=[_arm(pi, a) for pi, _, a in PINS] + [L.along('pin3', (*pi, sum(N.PIN_IN_Z) / 2), '+z') for pi, _, _ in PINS]),
    dict(text='팔의 가운데 구멍에도 3칸 핀(파랑)을 아래에서 위로(거미판 홈 → 팔) 꽂아 팔 위로 8 mm 나오게 해요.',
         add=[L.along('pin3', (*po, sum(N.PIN_OUT_Z) / 2), '+z') for _, po, _ in PINS], view=dict(zoom=1.3)),
    dict(text='피니언 축 위 끝에 부시(연회색)와 2칸 빔(하늘색)의 십자 구멍을 끼우고, 2칸 빔의 둥근 구멍에 마찰 없는 핀(연회색)을 꽂아 손잡이로 써요.',
         add=[L.along('bush', (UPX, UPY, sum(N.BUSH_UP_Z) / 2), '+z'),
              L.beam('beam2', (UPX, UPY, sum(N.BEAM2_Z) / 2), (UPX + N.STUD, UPY, sum(N.BEAM2_Z) / 2), hole='z'),
              L.along('pin_free', (UPX + N.STUD, UPY, N.BEAM2_Z[0] + N.STUD), '+z')]),
    dict(text='바깥 핀 6개에 빨강 고무줄을 둘러요(풀리 테). 손잡이를 돌리면 c 가 돌고, 굽은 홈이 팔 6개를 한꺼번에 바깥·안으로 밀어 고무줄 둘레가 커지고 작아져요.',
         add=[L.band('band_red', [(*po, N.BAND_Z) for _, po, _ in PINS], normal='z')], view=dict(zoom=1.15, dy=0.08)),
]

AFTER = [N.GUIDE['steps'][-1]]
