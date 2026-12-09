# -*- coding: utf-8 -*-
"""110 양쪽 나사 안내 롤러 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n110.py 를 그대로 읽어 쓴다.
좌표(입체): x = 축 방향(앞 틀 안쪽 면 0, 오른쪽 +), y = 틀 가로(왼변 0, 뒤 +), z = 위(아랫변 구멍 0).

설계(n110): 세운 틀에서 틀 면을 좌우로 뚫는 구멍은 긴 변 1·3·5·7번뿐 → 롤러 축 = 오른변(뒤쪽 긴 변) 5번,
흔들 축 = 왼변(앞쪽 긴 변) 3번. 반너트 판은 흔들 축 둘레로 36.9° 돌려 꽂혀 롤러를 위왼쪽(A)·아래오른쪽(B)에서 감싼다."""
import ldraw as L
from ldraw import printed, mesh_of

import common as CM
import parts as P
import n110 as N

NO = 110
VIEW = dict(az=38, el=30)

F1, F2 = N.FRAMES                  # 왼쪽 틀(손잡이 쪽, 설계의 앞 틀), 오른쪽 틀
FT = N.FR_T
RY, RZ = N.ROLL                    # 롤러 축: y 32, z 32 (오른변 5번)
SY, SZ = N.SPIN                    # 흔들 축: y 0, z 16 (왼변 3번)
ZA = N.engaged_z()                 # 그림 자세: A 가 왼나사에 물린 처음 자리
ROCK = -N.DELTA

def _rod(hand):
    """보기용 나사 토막(면 수를 줄여 다시 만듦) — n110.roller_at 과 같은 자리. hand 'L' = 왼나사(거울), 'R' = 904"""
    rod = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=16) - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    if hand == 'L':
        return N.to3(rod.mirror((1, 0, 0)).translate((N.ROLL[0], N.ROLL[1], N.ROD_Z[0])))
    return N.to3(rod.translate((N.ROLL[0], N.ROLL[1], N.ROD_Z2[0])))


def _rod_edge(a, b):
    """나사 토막은 두 끝면 테두리만 선으로(비틀어 올린 산은 잔 모서리가 많아 까만 띠가 돼요)"""
    ends = (N.ROD_Z[0], N.ROD_Z[1], N.ROD_Z2[1])
    return any(abs(a[0] - x) < 1e-3 and abs(b[0] - x) < 1e-3 for x in ends)


PRINTS = {
    'rod_l': dict(dat='mm507-110-left-rod.dat', title='MM507 110 Left-hand Screw Rod (printed)', stl='110-left-rod.stl',
                  label='왼나사 롤러 토막', icon='lego/print-110-left-rod.svg', make=lambda: mesh_of(_rod('L')), edge=_rod_edge),
    'rod_r': dict(dat='mm507-110-904-screw-rod.dat', title='MM507 904 Screw Rod (printed, right-hand)', stl='904-screw-rod.stl',
                  label='904 나사 막대(오른나사)', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(_rod('R')), edge=_rod_edge),
    'plate_a': dict(dat='mm507-110-half-nut-a.dat', title='MM507 110 Half Nut Plate A (printed)', stl='110-half-nut-a.stl',
                    label='반너트 판 A(왼나사)', icon='lego/print-110-half-nut-a.svg',
                    make=lambda: mesh_of(N.plate3('A', ROCK, ZA).simplify(0.02))),
    'plate_b': dict(dat='mm507-110-half-nut-b.dat', title='MM507 110 Half Nut Plate B (printed)', stl='110-half-nut-b.stl',
                    label='반너트 판 B(오른나사)', icon='lego/print-110-half-nut-b.svg',
                    make=lambda: mesh_of(N.plate3('B', ROCK, ZA).simplify(0.02))),
}


def _on(key, c, x0, x1):
    """축(x 방향, 자리 c = (y, z)) 위 x0~x1 에 끼운 부시·반 부시·기어"""
    return L.along(key, ((x0 + x1) / 2, *c), '+x')


STACK = N.spin_stack(ZA)
ENDS = N.spin_ends(ZA)
SA = N.spin_axle(ZA)
assert [k for k, *_ in STACK] == ['half_bush', 'plate_A'] + ['bush'] * 5 + ['plate_B', 'half_bush']
assert [k for k, *_ in ENDS] == ['bush', 'bush', 'beam2']
XH = ENDS[2][1] + 4.0              # 2칸 빔 두께 가운데
SPIN_C = (SY, SZ)
ROLL_C = (RY, RZ)

STEPS = [
    dict(text='5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 105 mm 떨어지게 마주 놓아요. 긴 변 구멍은 아래에서부터 1~7번이에요. '
              '틀 면을 좌우로 뚫고 지나는 구멍은 긴 변 1·3·5·7번뿐이에요(짧은 변 2·3·4번은 위아래로 뚫린 옆 구멍). 앞쪽 긴 변이 왼변, 뒤쪽 긴 변이 오른변이에요.',
         add=[L.frame(F1), L.frame(F2)]),
    dict(text='32칸 축(검정)을 왼쪽 틀 오른변 5번 → 반 부시(노랑) → 왼나사 토막 → 904 나사 막대(오른나사) → 반 부시 → 오른쪽 틀 오른변 5번으로 꿰어요. '
              '두 토막을 꼭 붙여 한 롤러로 만들어요.',
         add=[L.span('axle_long', (N.AX_ROLL[0], *ROLL_C), (N.AX_ROLL[1], *ROLL_C)), _on('half_bush', ROLL_C, 0.0, N.HB),
              printed('rod_l'), printed('rod_r'), _on('half_bush', ROLL_C, N.GAP - N.HB, N.GAP)]),
    dict(text='롤러 축의 왼쪽 틀 바로 바깥에 12이 기어(검정)를 끼워 롤러 손잡이로 써요. (그림은 왼쪽 앞에서 본 모습)',
         add=[_on('gear12', ROLL_C, *N.GEAR_Z)], view=dict(az=-50, el=25)),
    dict(text='다른 32칸 축(흔들 축)을 왼쪽 틀 왼변 3번에 꽂고 반 부시(노랑) → 반너트 판 A 를 꿰어요. 판 A 의 반너트가 롤러 위왼쪽에서 왼나사 토막을 감싸게 해요.',
         add=[L.span('axle_long', (SA[0], *SPIN_C), (SA[1], *SPIN_C)), _on('half_bush', SPIN_C, *STACK[0][1:]), printed('plate_a')]),
    dict(text='이어서 부시(연회색) 5개 → 반너트 판 B → 반 부시(노랑)를 꿰고, 축을 오른쪽 틀 왼변 3번까지 밀어 넣어요. 판 B 의 반너트는 롤러 아래오른쪽(904 나사 막대)에 와요.',
         add=[_on('bush', SPIN_C, *st[1:]) for st in STACK[2:7]] + [printed('plate_b'), _on('half_bush', SPIN_C, *STACK[8][1:])]),
    dict(text='흔들 축의 양 바깥 끝 가까이에 부시(연회색)를 하나씩 끼워 막아요.',
         add=[_on('bush', SPIN_C, *ENDS[0][1:]), _on('bush', SPIN_C, *ENDS[1][1:])]),
    dict(text='흔들 축 오른쪽 끝에 2칸 빔(하늘색)의 십자 구멍을 끼우고, 다른 구멍에 핀(검정)을 꽂아 흔들 손잡이로 써요. 롤러를 한쪽으로 돌리며 흔들 손잡이를 한쪽으로 '
              '살짝 눌러 잡으면 판 A 가 물려 흔들 축이 오른쪽으로 가고, 반대로 누르면 판 B 가 물려 왼쪽으로 가요.',
         add=[L.beam('beam2', (XH, SY, SZ), (XH, SY, SZ + 8.0), hole='x'), L.along('pin', (XH + 4.0, SY, SZ + 8.0), '+x')]),
]

AFTER = [N.GUIDE['steps'][-1]]
