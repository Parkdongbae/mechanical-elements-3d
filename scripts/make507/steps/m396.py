# -*- coding: utf-8 -*-
"""396 리드의 앵커·레버 탈진기 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n396.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤, z 위, 틀 구멍 (0,0) = (0, 4, 0), 앞에서 본 2D 그림의 세로 = z).

설계(n396): 세운 11×15 틀(긴 변이 세로, 구멍 축 y). 왼변·오른변 7·11번(앞뒤로 뚫린 구멍)에 11칸 빔 둘을 핀으로.
아랫변 2·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 둘을 앞뒤로 눕혀 발. 고무줄 핀 = 윗변 3번(뒤로 반 나옴).
그림 자세: 진자가 가운데를 지날 때(n396.pose())."""
import ldraw as L
from ldraw import printed, mesh_of

import n396 as N

NO = 396
VIEW = dict(az=28, el=22)

F = N.FRAME
W, A, LV, PX, BANK = N.W, N.A, N.L, N.PX, N.BANK
PSI, PHI, LAM = N.pose()
H = N.pend_holes(PSI)
FT = N.FT

PRINTS = {
    'wheel': dict(dat='mm507-396-escape-wheel.dat', title='MM507 396 Escape Wheel 7T (printed)', stl='396-escape-wheel.stl',
                  label='탈진 바퀴(이 7)', icon='lego/print-396-escape-wheel.svg', make=lambda: mesh_of(N.wheel_at(PHI))),
    'roller': dict(dat='mm507-396-roller.dat', title='MM507 396 Roller with Pallet C and Pin (printed)', stl='396-roller.stl',
                   label='롤러(팔레트 C + 롤러 핀)', icon='lego/print-396-roller.svg', make=lambda: mesh_of(N.roller_at(PSI))),
    'lever': dict(dat='mm507-396-lever.dat', title='MM507 396 Lever with Fork and Pallets A B (printed)', stl='396-lever.stl',
                  label='레버(포크 + 위 팔레트 A + 아래 팔레트 B·충격 면)', icon='lego/print-396-lever.svg', make=lambda: mesh_of(N.lever_at(LAM))),
    'pulley': dict(dat='mm507-396-901-pulley-big.dat', title='MM507 396 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                   label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at())),
}
MESH = [('gear12', 'gear36')]
HOOK = [('band_yellow', 'pin')]


def on(key, c, y):
    """축(y 방향) 위 부품: 앞에서 본 자리 c = (x, z), 가운데 y"""
    return L.along(key, (c[0], y, c[1]), '+y')


def ax(key, c, ys):
    return L.span(key, (c[0], ys[0], c[1]), (c[0], ys[1], c[1]))


BP = N.band_pin_c()
SX = N.STR_PT[0]
STRING = L.string(L.arc((W[0], FT / 2, W[1]), N.CM.PUL_R['big'] - N.CM.PUL_DEPTH, '+y', -250, 90, n=40)
                  + [(SX, FT / 2, W[1] + 6), N.KNOT], color='갈색')

STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변 구멍은 아래부터 1~15번이고, '
              '홀수 번만 앞뒤로 뚫려 있어요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 맨 뒤(7번) 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.foot_x()]),
    dict(text='틀 왼변·오른변 7번과 11번 구멍(앞뒤로 뚫린 구멍)에 핀(검정) 네 개를 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, s, n, '-y') for s in ('왼변', '오른변') for n in (7, 11)]),
    dict(text='11칸 빔(자홍) 두 개를 가로로 대어, 아래 빔은 7번 핀에, 위 빔은 11번 핀에 양 끝 구멍을 끼워요. 빔 구멍은 왼쪽부터 1~11번이에요.',
         add=[L.beam('beam11', (0, -FT / 2, z), (80, -FT / 2, z), hole='y') for z in N.BEAM_Z]),
    dict(text='아래 빔 9번 구멍에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 해요. 레버를 막는 받침 핀이에요.',
         add=[ax('pin3', BANK, N.BANK_Y)]),
    dict(text='4칸 축(검정)에 부시(연회색) → 901 큰 도르래 차례로 끼우고, 틀 뒤에서 아래 빔 4번 구멍에 꽂아요. 도르래는 틀 안 빈칸에 들어가요. '
              '(그림은 뒤에서 본 모습)',
         add=[ax('axle4', W, N.AX_W), on('bush', W, N.BUSHES['W'][0]), printed('pulley')], view=dict(az=208, el=22)),
    dict(text='앞으로 나온 축 끝에 탈진 바퀴를 끼워요. 이끝이 시계 방향으로 앞서게(앞에서 보아) 해요.',
         add=[printed('wheel')], view=dict(zoom=1.4, dy=-0.05)),
    dict(text='다른 4칸 축(검정)을 뒤에서 아래 빔 8번 구멍에 꽂아 앞으로 내밀고, 부시(연회색)를 하나 끼워요.',
         add=[ax('axle4', LV, N.AX_L), on('bush', LV, N.BUSHES['L'][0])], view=dict(zoom=1.4, dy=-0.05)),
    dict(text='레버를 팔레트가 뒤(바퀴 쪽)를 보게 이 축에 끼워요. 꼬리 홈에 받침 핀이 들어가고, 위 팔레트 A·아래 팔레트 B 가 바퀴 오른쪽 이 사이로 들어가요. 앞에 부시를 하나 더 끼워요.',
         add=[printed('lever'), on('bush', LV, N.BUSHES['L'][1])], view=dict(zoom=1.4, dy=-0.05)),
    dict(text='5칸 축(연회색)을 뒤에서 위 빔 6번 구멍에 꽂고, 롤러를 원판이 뒤, 롤러 핀이 앞으로 서게 끼워요. 롤러 핀이 레버 포크 홈에 들어가요.',
         add=[ax('axle5', A, N.AX_A), printed('roller')], view=dict(zoom=1.4, dy=-0.05)),
    dict(text='밸런스 축(5칸 축)에 부시(연회색) → 12이 기어(검정) → 부시 차례로 끼워요.',
         add=[on('bush', A, N.BUSHES['A'][0]), on('gear12', A, N.Y_G), on('bush', A, N.BUSHES['A'][1])]),
    dict(text='6칸 축(빨강)을 뒤에서 위 빔 9번 구멍에 꽂고 부시(연회색) 두 개 → 36이 기어(검정) 차례로 끼워요. 36이 기어가 12이 기어와 물려요.',
         add=[ax('axle6', PX, N.AX_P)] + [on('bush', PX, y) for y in N.BUSHES['P']] + [on('gear36', PX, N.Y_G)]),
    dict(text='2칸 빔(하늘색)의 십자 구멍을 6칸 축에 끼우고, 7칸 빔(하늘색)의 1번 구멍을 축 끝에 끼워 아래로 늘어뜨려요. '
              '2칸 빔 둥근 구멍과 7칸 빔 2번 구멍을 핀(검정)으로 이어요. 7칸 빔 6번 구멍에 50 g 추를 걸어요(추는 그림에 없음, 발 위로 지나가요). (그림은 오른쪽 앞에서 본 모습)',
         add=[L.beam('beam2', (H[0][0], N.Y_B2, H[0][1]), (H[1][0], N.Y_B2, H[1][1]), hole='y'),
              L.beam('beam7', (H[0][0], N.Y_B7, H[0][1]), (H[6][0], N.Y_B7, H[6][1]), hole='y'),
              L.along('pin', (H[1][0], (N.Y_B2 + N.Y_B7) / 2, H[1][1]), '+y')],
         view=dict(az=62, el=18)),
    dict(text='틀 윗변 3번 구멍(앞뒤로 뚫림)에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈 한 끝을 도르래에 묶어 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), '
              '다른 끝을 노랑 고무줄에 묶어 그 핀에 걸어요. 진자를 ±25° 쯤 흔들면 바퀴가 이 하나씩 풀리며 진자에 힘을 줘요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, *N.BAND_PIN, '+y'), STRING,
              L.band('band_yellow', [(BP[0], 12.0, BP[2]), N.KNOT], normal='y')],
         view=dict(az=208, el=22)),
]

AFTER = [N.GUIDE['steps'][-1]]
