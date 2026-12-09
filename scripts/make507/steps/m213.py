# -*- coding: utf-8 -*-
"""213 다른 종류의 멈추개 — 그림으로 보는 조립 단계. 치수·자리는 items/n213.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. A 축(15칸 빔 5번 구멍) = (0, 0, 0), B 축 = 빔 11번 (0, 0, 48).
15칸 빔 y −8~0, 그 뒤에 세운 11×15 틀(뒤판) y 0~8, 발 = 뒤판 아랫변 2번·10번에 7칸 빔 둘."""
import ldraw as L
from ldraw import printed, mesh_of

import n213 as N

NO = 213
VIEW = dict(az=30, el=20)
F = N.FRAME
D = N.D

PRINTS = {
    'a': dict(dat='mm507-213-wind-wheel.dat', title='MM507 213 Wind Wheel A (printed)', stl='213-wind-wheel.stl',
              label='감기 바퀴 A(핀 구멍)', icon='lego/print-213-wind-wheel.svg', make=lambda: mesh_of(N.a_at())),
    'b': dict(dat='mm507-213-stop-disc.dat', title='MM507 213 Stop Disc B (printed)', stl='213-stop-disc.stl',
              label='멈춤 원판 B(홈 6개)', icon='lego/print-213-stop-disc.svg', make=lambda: mesh_of(N.b_at())),
}


def _bush(stack, k, z):
    """stack 의 k 번째(0부터) 부시"""
    n, a, b = stack[k]
    assert n == '부시'
    return L.along('bush', (0.0, (a + b) / 2, z), '+y')


PX, PZ = N.pin_xyz()

STEPS = [
    dict(text='11×15 틀(하늘색)을 짧은 변이 아래로 가게 세워 뒤판으로 써요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - N.FRAME_BOT) for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='뒤판 아랫변 5번과 윗변 5번(앞뒤로 뚫린 구멍)에 핀(검정)을 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '아랫변', 5, '-y'), L.pin_at(F, '윗변', 5, '-y')]),
    dict(text=f'15칸 빔(검정)을 세로로 대고 1번·15번 구멍을 두 핀에 끼워요. 빔 구멍은 아래부터 1~15번이에요. '
              f'{N.HA}번 구멍이 감기 바퀴 A 의 축, {N.HB}번 구멍이 멈춤 원판 B 의 축 자리예요(6칸 = 48 mm 떨어짐).',
         add=[L.beam('beam15', (0, -N.FT / 2, N.HZ(1)), (0, -N.FT / 2, N.HZ(15)), hole='y')]),
    dict(text=f'6칸 축(빨강)에 부시(연회색)를 끼우고, 뒤판 빈칸 쪽에서 빔 {N.HA}번 구멍에 꽂아 앞으로 내요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle6', (0, N.AX_A[0], 0), (0, N.AX_A[1], 0)), _bush(N.A_STACK, 0, 0.0)],
         view=dict(az=210, el=20)),
    dict(text=f'5칸 축(연회색)에도 부시를 끼우고, 같은 쪽에서 빔 {N.HB}번 구멍에 꽂아요. 뒤 부시가 두 축이 앞으로 빠지지 않게 잡아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle5', (0, N.AX_B[0], D), (0, N.AX_B[1], D)), _bush(N.B_STACK, 0, D)],
         view=dict(az=210, el=20)),
    dict(text=f'감기 바퀴 A 의 가운데 가까운 둥근 구멍에 핀(검정)을 꽂아 반이 앞으로 나오게 해요. A 를 핀이 앞을 보게 {N.HA}번 축에 끼워 빔에 닿게 밀어요. '
              'A 의 톱니는 장식이라 어느 면이 앞이어도 돼요.',
         add=[printed('a'), L.along('pin', (PX, sum(N.PIN_Y) / 2, PZ), '+y')]),
    dict(text=f'{N.HB}번 축에 멈춤 원판 B 를 긴 허브가 빔 쪽을 보게(새긴 줄이 앞) 끼우고, 홈 6개가 아래(A 쪽)를 보게 해서 A 의 핀이 홈 하나에 들어가게 맞춰요. 앞에 부시를 끼워 막아요.',
         add=[printed('b'), _bush(N.B_STACK, 4, D)]),
    dict(text=f'{N.HA}번 축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 손잡이를 돌리면 A 가 한 바퀴 돌 때마다 핀이 B 의 홈 하나를 밀어 B 가 한 칸(18°) 돌고, '
              '홈 줄이 끝나면 핀이 홈 없는 테에 막혀 더 감기지 않아요.',
         add=[L.along('gear12', (0.0, sum(N._y(N.A_STACK, '12이 기어')) / 2, 0.0), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
