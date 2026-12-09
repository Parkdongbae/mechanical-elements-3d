# -*- coding: utf-8 -*-
"""148 교대 회전 기어 장치 — 그림으로 보는 조립 단계. 치수·자리는 items/n148.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 큰 기어 축 = x 0, z 0. 세운 7×11 틀 y 0~8(왼변·오른변 5번 = 11칸 빔 3번·9번),
빔 −8~0, 피니언·큰 기어 이 층 −16~−8, 홈 층 ~−23.8, 지레 −32~−24. 그림 자세: 지레가 가장 위."""
import ldraw as L
from ldraw import printed, mesh_of

import n148 as N

NO = 148
VIEW = dict(az=-28, el=22)
F = N.FRAME
PHI = N.phi_show()
BX = N.BEAM_X
YB = (N.Y_BEAM[0] + N.Y_BEAM[1]) / 2
H1, HE, H7 = N.lever_holes(PHI)
EX, EZ = N.E
MESH = [('gear12', 'gear')]

PRINTS = {
    'gear': dict(dat='mm507-148-ellipse-groove-gear.dat', title='MM507 148 Ellipse Groove Gear (printed)', stl='148-ellipse-groove-gear.stl',
                 label='타원 홈 큰 기어', icon='lego/print-148-ellipse-groove-gear.svg', make=lambda: mesh_of(N.gear3d(PHI))),
}


def _y(key, x, z, y01):
    return L.along(key, (x, sum(y01) / 2, z), '+y')


STEPS = [
    dict(text='7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~7번, 왼변·오른변은 아래부터 1~11번이에요. '
              '아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 아래로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 왼변 5번·오른변 5번(앞뒤로 뚫린 구멍)에 핀(검정)을 앞에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, s, 5, '-y') for s in ('왼변', '오른변')]),
    dict(text='11칸 빔(자홍)을 가로로 대고 3번·9번 구멍을 두 핀에 끼워요. 빔 구멍은 왼쪽부터 1~11번이에요. '
              '1번 구멍 = 피니언, 5번 구멍 = 큰 기어, 10번 구멍 = 지레 눈 E 예요.',
         add=[L.beam('beam11', (BX[0], YB, 0.0), (BX[-1], YB, 0.0), hole='y')]),
    dict(text='3칸 축(노랑)에 12이 기어(검정, 손잡이)를 뒤 끝에 맞춰 끼우고 빔 1번 구멍에 뒤에서 꽂아요. 손잡이는 틀 왼쪽 바깥에서 돌아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle3', (-N.A_GP, N.AX_P[0], 0), (-N.A_GP, N.AX_P[1], 0)), _y('gear12', -N.A_GP, 0, N.Y_HANDLE)],
         view=dict(az=150, el=22)),
    dict(text='앞으로 나온 축에 12이 기어(검정, 피니언)를 끼워 빔에 붙여요.',
         add=[_y('gear12', -N.A_GP, 0, N.Y_PINION)]),
    dict(text='다른 3칸 축(노랑)을 빔 5번 구멍에 꽂고, 큰 기어를 이 난 쪽이 빔을 보게(타원 홈이 앞) 끼워 피니언과 물려요. 축 끝이 홈 층 앞면보다 나오지 않게 해요.',
         add=[L.span('axle3', (0, N.AX_G[0], 0), (0, N.AX_G[1], 0)), printed('gear')]),
    dict(text='5칸 축(연회색)을 빔 10번 구멍에 꽂고 부시(연회색) 2개를 끼워요.',
         add=[L.span('axle5', (EX, N.AX_E[0], EZ), (EX, N.AX_E[1], EZ))]
             + [L.along('bush', (EX, N.Y_BUSHES[0] + 4 + 8 * k, EZ), '+y') for k in (0, 1)]),
    dict(text='7칸 빔(하늘색) 7번 구멍에 핀(검정)을 뒤로 나오게 꽂고, 2번 구멍을 5칸 축에 끼우면서(1번 구멍은 오른쪽으로 나옴) 핀을 타원 홈 위쪽에 넣어요. '
              '앞에 반 부시(노랑)를 끼워요. 손잡이를 한 방향으로 돌리면 큰 기어 한 바퀴에 지레가 한 번 올라갔다 내려와요.',
         add=[L.beam('beam7', (H1[0], (N.Y_LEVER[0] + N.Y_LEVER[1]) / 2, H1[1]), (H7[0], (N.Y_LEVER[0] + N.Y_LEVER[1]) / 2, H7[1]), hole='y'),
              L.along('pin', (H7[0], (N.Y_ROLLER[0] + N.Y_ROLLER[1]) / 2, H7[1]), '+y'), _y('half_bush', EX, EZ, N.Y_HB)]),
]

AFTER = [N.GUIDE['steps'][-1]]
