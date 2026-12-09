# -*- coding: utf-8 -*-
"""505 내접·외접 유성 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n505.py 를 그대로 읽어 쓴다.
번호 파일 좌표(x 오른쪽, y 위, z 앞) → 단계 좌표(x 오른쪽, y 뒤, z 위): N.W(x, y, z) = (x, −z, y).

설계(n505): 세운 7×11 틀(뒤판)의 윗변 5번 = 가운데 축(A), 7번 = C 잠금 축(앞뒤로 뚫린 구멍). 뒤판 뒤에 9칸 빔(윗변 1·9번에 핀).
A 잠금 = 가운데 축 뒤 끝 2칸 빔의 둥근 구멍 → 핀 → 9칸 빔 4번. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 발로 단다.
고리 묶음은 뒤판 쪽부터 T 빔 → 5×7 틀(긴 변이 세로) → 905 고리(앞), 1/4 돌려 T 빔 가로대가 오른쪽(C 잠금 축 자리)에 온다."""
import ldraw as L
from ldraw import printed, mesh_of

import n505 as N

NO = 505
VIEW = dict(az=30, el=24)
BACK = dict(az=215, el=24)
W = N.W
F = N.FRAME
F5 = N.FRAME5
MESH = [('gear12', 'ring'), ('gear12', 'gear20')]

PRINTS = {
    'ring': dict(dat='mm507-505-905-ring-gear.dat', title='MM507 505 905 Ring Gear 44T (printed)', stl='905-ring-gear.stl',
                 label='905 고리 기어(공용)', icon='lego/print-905-ring-gear.svg', make=lambda: mesh_of(N.ring_at())),
}


def on_c(key, z0, z1, x=0.0):
    return L.along(key, W(x, 0, (z0 + z1) / 2), '+y')


ZB9 = sum(N.Z_B9) / 2
ZLB = sum(N.Z_LOCKBEAM) / 2

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변·아랫변 구멍은 왼쪽부터 1~11번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. '
              '아랫변 2번·10번에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=4.0) for n in N.FOOT_K]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 뒤에서 둘째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', W(x, N.FOOT_Y, N.FOOT_Z[0]), W(x, N.FOOT_Y, N.FOOT_Z[1]), hole='z') for x in N.FOOT_X]),
    dict(text='틀 뒤에서 윗변 1번·9번 구멍에 핀(검정)을 꽂아 반이 뒤로 나오게 하고, 9칸 빔(검정)의 1번·9번 구멍을 끼워 틀 뒤에 덧대요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, '윗변', n, '+y') for n in (1, 9)] +
             [L.beam('beam9', W(N.B9_X[0], 0, ZB9), W(N.B9_X[8], 0, ZB9), hole='y')],
         view=BACK),
    dict(text='9칸 축(연회색) 뒤 끝에 2칸 빔(하늘색)의 십자 구멍을 끼우고, 뒤에서 9칸 빔 5번 → 윗변 5번 구멍에 꽂아요(가운데 축). (그림은 뒤에서 본 모습)',
         add=[L.span('axle9', W(0, 0, N.AX_C[0]), W(0, 0, N.AX_C[1])),
              L.beam('beam2', W(0, 0, ZLB), W(N.LOCK_A[0], 0, ZLB), hole='y')],
         view=BACK),
    dict(text='A 잠금: 2칸 빔의 둥근 구멍에 핀(검정)을 꽂아 9칸 빔 4번 구멍에 끼워요. 이 핀을 빼면 A 가 풀려요. (그림은 뒤에서 본 모습)',
         add=[L.along('pin', W(*N.LOCK_A, N.Z_B9[0]), '+y')], view=BACK),
    dict(text='앞으로 나온 가운데 축에 반 부시(노랑) → T 빔(노랑, 기둥 끝 구멍)을 끼워요. T 빔 가로대가 오른쪽에 세로로 서게 해요.',
         add=[on_c('half_bush', *N.Z_HB), L.place('tbeam_yellow', W(0, 0, sum(N.Z_TB) / 2), z_to='+x', y_to='-y')]),
    dict(text='T 빔 가로대 양 끝 구멍에 핀(검정)을 앞으로 꽂고, 5×7 틀(검정)을 긴 변이 세로로 가게 대어 오른쪽 긴 변 3번·5번 구멍(틀 면에 수직)을 두 핀에 끼워요.',
         add=[L.along('pin', W(x, y, N.Z_TB[1]), '+y') for x, y in N.TB_PINS] + [L.frame(F5)]),
    dict(text='905 고리 기어(C, 이가 안쪽)를 틀 앞에 대고, 고리 귀 구멍 네 개와 틀 네 모서리 구멍을 핀(검정) 4개로 이어요. 고리가 앞, T 빔이 뒤예요.',
         add=[printed('ring')] + [L.along('pin', W(x, y, N.Z_FR[1]), '+y') for x, y in N.EARS]),
    dict(text='가운데 축에 부시(연회색) → 20이 기어(황갈색, 가운데 기어 A)를 끼워요.',
         add=[on_c('bush', *N.Z_SBUSH), on_c('gear20', *N.Z_GEAR)]),
    dict(text='팔 D: 7칸 빔(하늘색) 3번 구멍에 2칸 축(빨강)을 뒤로 꽂고 12이 기어(검정, B)를 끼워요. 7칸 빔 1번 구멍을 가운데 축에 끼우면 B 가 A 와 고리에 함께 물려요. (그림은 위에서 내려다본 모습)',
         add=[L.beam('beam7', W(0, 0, sum(N.Z_ARM) / 2), W(N.HANDLE_R, 0, sum(N.Z_ARM) / 2), hole='y'),
              L.span('axle2', W(N.D, 0, N.AX_B[0]), W(N.D, 0, N.AX_B[1])), on_c('gear12', *N.Z_GEAR, x=N.D)],
         view=dict(az=15, el=55)),
    dict(text='가운데 축 앞 끝에 부시(연회색)를 끼워 팔을 막고, 팔 7번 구멍에 3칸 핀(파랑)을 앞으로 꽂아 손잡이로 써요.',
         add=[on_c('bush', *N.Z_FB), L.along('pin3', W(N.HANDLE_R, 0, N.Z_PIN3), '+y')]),
    dict(text='C 잠금: T 빔 가로대가 오른쪽에 오게 고리를 맞추고, 5칸 축(연회색)을 뒤에서 9칸 빔 7번 → 윗변 7번에 꽂아 T 빔 가로대 가운데 구멍까지 밀어 넣어요. '
              '뒤로 8 mm 넘게 빼면 풀려요. A 잠금과 C 잠금은 하나만 해요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle5', W(N.LOCK_C[0], 0, N.AX_LC[0]), W(N.LOCK_C[0], 0, N.AX_LC[1]))], view=BACK),
]

AFTER = [N.GUIDE['steps'][-1]]
