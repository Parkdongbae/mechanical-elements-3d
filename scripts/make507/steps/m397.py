# -*- coding: utf-8 -*-
"""397 연속 회전을 간헐 왕복으로 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n397.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤, z 위, 틀 y 0~8, 층 k 는 y −8k ~ −8k+8).

설계(n397): 11×15 틀을 가로로 길게 세움(아랫변·윗변 15칸, 홀수 번만 앞뒤로 뚫림).
세로 11칸 빔을 아랫변 3번·윗변 3번에, 5칸 빔을 윗변 9·11번에 핀으로 달고(1 층), 세로 빔 2번 = 지레 받침 P, 8번 = 크랭크 축 C,
5칸 빔 3·5번 = 막대 안내 축. 발 = 아랫변 2·14번(위아래로 뚫린 옆 구멍) 핀 + 7칸 빔 둘. 그림 자세: 크랭크 180°(쉬는 중)."""
import ldraw as L
from ldraw import printed, mesh_of

import n397 as N

NO = 397
VIEW = dict(az=30, el=24)

F = N.FRAME
PX, PZ = N.PV
CX, CZ = N.CC
ZB = N.BAR_Y
LY = N.layer_y
YB = sum(N.Y_BEAM) / 2

PRINTS = {
    'disc': dict(dat='mm507-397-crank-disc.dat', title='MM507 397 Crank Disc (printed)', stl='397-crank-disc.stl',
                 label='크랭크 원판(핀 구멍 반지름 10.4)', icon='lego/print-397-crank-disc.svg', make=lambda: mesh_of(N.disc_at())),
    'lever': dict(dat='mm507-397-semicircle-slot-lever.dat', title='MM507 397 Semicircle Slot Lever (printed)',
                  stl='397-semicircle-slot-lever.stl', label='반원 홈 흔들 지레', icon='lego/print-397-semicircle-slot-lever.svg',
                  make=lambda: mesh_of(N.lever_3d())),
    'bar': dict(dat='mm507-397-slide-bar.dat', title='MM507 397 Slide Bar (printed)', stl='397-slide-bar.stl',
                label='미끄럼 막대(긴 구멍 둘)', icon='lego/print-397-slide-bar.svg', make=lambda: mesh_of(N.bar_at())),
}

STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~15번이고, 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. '
              '아랫변 2번·14번에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in (2, 14)]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='아랫변 3번, 윗변 3번·9번·11번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, e, n, '-y') for e, n in (('아랫변', 3), ('윗변', 3), ('윗변', 9), ('윗변', 11))]),
    dict(text='11칸 빔(자홍)을 세로로 세워 1번·11번 구멍을 왼쪽 두 핀(아랫변·윗변 3번)에 끼워요. 세로 빔 아래에서 2번 구멍이 지레 받침 P, 8번 구멍이 크랭크 축 C 예요. '
              '5칸 빔(자홍)은 2번·4번 구멍(왼쪽부터 센 번호)을 윗변 9번·11번 핀에 끼워 가로로 달아요.',
         add=[L.beam('beam11', (N.BEAM11_X, YB, 0.0), (N.BEAM11_X, YB, ZB), hole='y'),
              L.beam('beam5', (N.BEAM5_X[0], YB, ZB), (N.BEAM5_X[1], YB, ZB), hole='y')]),
    dict(text='12이 기어(검정, 손잡이)를 틀 안 빈칸에 들고, 3칸 축(노랑)을 뒤에서 12이 기어 → 세로 빔 8번(C) 차례로 꽂아 앞으로 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[L.along('gear12', (CX, sum(N.Y_G12) / 2, CZ), '+y'), L.span('axle3', (CX, N.AX3_Y[0], CZ), (CX, N.AX3_Y[1], CZ))],
         view=dict(az=205, el=24)),
    dict(text='크랭크 원판의 십자 구멍을 3칸 축 앞 끝에 끼우고, 원판의 둥근 구멍에 핀(검정)을 꽂아 반이 앞으로 나오게 해요(크랭크 핀).',
         add=[printed('disc'), L.along('pin', N.crank_pin_c(), '-y')]),
    dict(text='4칸 축(검정)을 세로 빔 2번(P)에 뒤에서 꽂고, 앞으로 나온 축에 부시(연회색)를 끼워 빔에 붙여요.',
         add=[L.span('axle4', (PX, N.AX4_Y[0], PZ), (PX, N.AX4_Y[1], PZ)), L.along('bush', (PX, sum(LY(2)) / 2, PZ), '+y')]),
    dict(text='지레 꼭대기 구멍에 핀(검정)을 꽂아 반이 앞으로 나오게 하고, 지레 아래 구멍을 P 축에 끼우면서 크랭크 핀을 반원 홈에 넣어요. 앞에 반 부시(노랑)를 끼워요.',
         add=[printed('lever'), L.along('pin', N.t_pin_c(), '-y'), L.along('half_bush', (PX, LY(4)[1] - N.HB / 2, PZ), '+y')]),
    dict(text='5칸 축(연회색) 두 개를 5칸 빔의 3번·5번 구멍에 뒤에서 꽂고, 부시(연회색)를 두 개씩 끼워요.',
         add=[L.span('axle5', (g, N.AX5_Y[0], ZB), (g, N.AX5_Y[1], ZB)) for g in N.GUIDES]
             + [L.along('bush', (g, sum(LY(k)) / 2, ZB), '+y') for g in N.GUIDES for k in (2, 3)]),
    dict(text='미끄럼 막대의 가로 긴 구멍을 두 축에, 세로 긴 구멍을 지레 꼭대기 핀에 끼우고 반 부시(노랑)로 막아요. '
              '뒤의 손잡이를 돌리면 반 바퀴는 핀이 반원 홈을 미끄러져 막대가 쉬고, 나머지 반 바퀴에 지레가 젖혀져 막대가 오른쪽으로 나갔다 돌아와요.',
         add=[printed('bar')] + [L.along('half_bush', (g, LY(4)[0] - N.HB / 2, ZB), '+y') for g in N.GUIDES]),
]

AFTER = [N.GUIDE['steps'][-1]]
