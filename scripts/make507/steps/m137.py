# -*- coding: utf-8 -*-
"""137 팽창 편심(프랑스식) — 그림으로 보는 조립 단계. 치수·자리는 items/n137.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 7×11 틀 [y 0, 8], 11칸 빔 [−8, 0](빔 1번 = 크랭크 축 (0, ·, 0), 11번 = 돌쩌귀 (80, ·, 0)).
그림 자세: 편심 각 90°(원판이 위로)."""
import ldraw as L
from ldraw import printed, mesh_of

import n137 as N

NO = 137
VIEW = dict(az=28, el=22)
F = N.FRAME
PX = N.PX
PHI = 90.0
PSI, TC, BC, EC = N.pose(PHI)
STUD = 8.0

PRINTS = {
    'ecc': dict(dat='mm507-137-eccentric.dat', title='MM507 137 Eccentric Disc (printed)', stl='137-eccentric.stl',
                label='편심 원판', icon='lego/print-137-eccentric.svg', make=lambda: mesh_of(N.ecc_at(PHI))),
    'roller': dict(dat='mm507-137-roller.dat', title='MM507 137 Roller (printed)', stl='137-roller.stl',
                   label='롤러(지름 12)', icon='lego/print-137-roller.svg', make=lambda: mesh_of(N.roller_at(TC))),
    'arm': dict(dat='mm507-137-fork-arm.dat', title='MM507 137 Fork Arm (printed)', stl='137-fork-arm.stl',
                label='갈라진 팔', icon='lego/print-137-fork-arm.svg', make=lambda: mesh_of(N.arm3d_at(PSI))),
}


def _y(a, b):
    return (a + b) / 2


STEPS = [
    dict(text='7×11 틀(자홍)을 세로로 세워요. 아랫변 구멍은 왼쪽부터 1~7번이에요. 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 윗변 1번·7번 구멍(앞뒤로 뚫린 구멍, 윗변은 왼쪽부터 1~7번)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '윗변', n, '-y') for n in (1, 7)]),
    dict(text='11칸 빔(자홍)을 틀 윗변 앞에 가로로 대고, 빔 3번·9번 구멍(빔 구멍은 왼쪽부터 1~11번)을 두 핀에 끼워요. 빔 1번(크랭크 축)과 11번(돌쩌귀)은 틀 양옆 밖으로 나와요.',
         add=[L.beam('beam11', (0, -4, 0), (PX, -4, 0), hole='y')]),
    dict(text='4칸 축(검정)을 빔 1번 구멍에 뒤에서 꽂고, 편심 원판의 십자 구멍을 끼워 빔 앞면까지 밀어요.',
         add=[L.span('axle4', (0, N.AX4_Y[1], 0), (0, N.AX4_Y[0], 0)), printed('ecc')]),
    dict(text='3칸 마찰 없는 핀(황갈색)을 빔 11번 구멍에 앞에서 끝까지 꽂아 두 칸이 앞으로 나오게 해요. 이 핀이 팔의 돌쩌귀예요.',
         add=[L.span('pin3_free', (PX, N.PIV_Y[1], 0), (PX, N.PIV_Y[0], 0))]),
    dict(text='롤러 두 개를 갈라진 팔의 위·아래 끝 구멍 뒤에 대고, 위 롤러는 마찰 없는 핀(연회색)으로, 아래 롤러는 3칸 마찰 없는 핀(황갈색)으로 팔과 함께 꿰어요. '
              '아래 핀은 팔 앞으로 한 칸 나와요. 팔의 오른쪽 눈 구멍을 돌쩌귀 핀에 끼우면서 두 롤러가 편심 원판을 위·아래에서 물게 해요.',
         add=[printed('arm'), printed('roller'), printed('roller', shift=(BC[0] - TC[0], 0.0, BC[1] - TC[1])),
              L.span('pin_free', (TC[0], N.TOP_PIN_Y[1], TC[1]), (TC[0], N.TOP_PIN_Y[0], TC[1])),
              L.span('pin3_free', (BC[0], N.BOT_PIN_Y[1], BC[1]), (BC[0], N.BOT_PIN_Y[0], BC[1]))]),
    dict(text='크랭크 축 앞 끝에 부시(연회색) → 12이 기어(검정, 손잡이) 차례로 끼워요.',
         add=[L.along('bush', (0, _y(*N.Y_BUSH), 0), '+y'), L.along('gear12', (0, _y(*N.Y_FRONT), 0), '+y')], view=dict(zoom=1.15, dx=0.08)),
    dict(text='7칸 빔(하늘색)의 1번 구멍을 아래 롤러 핀의 앞 끝에 끼워 밸브 막대로 매달아요. 손잡이를 돌리면 편심 원판이 팔을 흔들고, 밸브 막대가 오르내려요.',
         add=[L.beam('beam7', (BC[0], N.ROD_Y, BC[1]), (BC[0], N.ROD_Y, BC[1] - 6 * STUD), hole='y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
