# -*- coding: utf-8 -*-
"""083 톱니 부채꼴 두 개로 돌리기 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계). 치수·자리는 items/n083.py 를 그대로 읽는다.

번호 파일 좌표 그대로(x 오른쪽, y 안쪽, z 위, 틀 밑면 z 0·윗면 7.8). 눕힌 7×11 틀은 긴 변이 x(앞 긴 변 = 아랫변 y 0).
설계(n083): 아랫변 5·7번에 핀으로 얹은 3칸 빔 가운데 구멍 = 바퀴 축, 왼변·오른변 1·3번 = 받침 핀(모두 위아래로 뚫린 구멍).
그림은 쉬는 자세(흔들기 0°): 두 부채꼴이 바퀴 톱니에 얹혀 있다."""
import ldraw as L
from ldraw import printed, mesh_of

import n083 as N

NO = 83
VIEW = dict(az=28, el=28)

F = N.FRAME
T = N.T
S = 8.0
WC = N.WC
ZB = N.ZB
ZH = ZB + N.LEVER[1]          # 지레 위 구멍 높이

PRINTS = {
    'wheel': dict(dat='mm507-083-wheel.dat', title='MM507 083 Face Ratchet Wheel 30T (printed)', stl='083-wheel.stl',
                  label='윗면 톱니 바퀴 D(톱니 30)', icon='lego/print-083-wheel.svg', make=lambda: mesh_of(N.wheel_world())),
    'sector_r': dict(dat='mm507-083-sector-right.dat', title='MM507 083 Toothed Sector Right (printed)', stl='083-sector-right.stl',
                     label='톱니 부채꼴 C(오른쪽)', icon='lego/print-083-sector-right.svg', make=lambda: mesh_of(N.sector_world3(0))),
    'sector_l': dict(dat='mm507-083-sector-left.dat', title='MM507 083 Toothed Sector Left (printed)', stl='083-sector-left.stl',
                     label='톱니 부채꼴 C(왼쪽)', icon='lego/print-083-sector-left.svg', make=lambda: mesh_of(N.sector_world3(1))),
    'bracket': dict(dat='mm507-083-bracket.dat', title='MM507 083 Rocking Shaft Bracket (printed)', stl='083-bracket.stl',
                    label='흔들 축 받침', icon='lego/print-083-bracket.svg', make=lambda: mesh_of(N.bracket_world(N.BR_X[0]))),
    'lever': dict(dat='mm507-083-lever.dat', title='MM507 083 Rocking Lever (printed)', stl='083-lever.stl',
                  label='흔들 지레', icon='lego/print-083-lever.svg', make=lambda: mesh_of(N.lever_world())),
}
MESH = [('sector_r', 'wheel'), ('sector_l', 'wheel')]


def _band(side):
    """흰 고무줄: 뿔 홈 ↔ 흔들 축(부채꼴 안쪽 옆) — 부채꼴 안쪽 면 바로 옆에 그림"""
    inward = 1.0 if N.XS[side] < WC[0] else -1.0
    x = N.XS[side] + inward * (N.TS / 2 + 1.2)
    y, z = N.horn_notch(side)
    return L.band('band_white', [(x, y, z), (x, 0.0, ZB)], normal='x')


STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 앞으로 오게 바닥에 눕혀요. 앞 긴 변(아랫변) 구멍은 왼쪽부터 1~11번, 양 끝 짧은 변(왼변·오른변) 구멍은 앞쪽부터 1~7번이에요. '
              '홀수 번만 위아래로 뚫린 구멍이에요.',
         add=[L.frame(F)]),
    dict(text='3칸 빔(노랑)을 아랫변 5~7번 위에 얹고, 양 끝 구멍에 핀(검정)을 위에서 꽂아 아랫변 5번·7번에 붙여요.',
         add=[L.beam('beam3_yellow', (N.BEAM_X[0], 0.0, N.Z_BEAM + 4), (N.BEAM_X[1], 0.0, N.Z_BEAM + 4), hole='z')]
             + [L.along('pin', (x, 0.0, T), '+z') for x in N.BEAM_X],
         view=dict(zoom=1.7, dx=0.12, dy=-0.3)),
    dict(text='3칸 축(노랑)을 3칸 빔 가운데 구멍에 위에서 꽂고, 반 부시(노랑)를 끼워 빔 위에 내려요.',
         add=[L.span('axle3', (*WC, N.Z_BEAM), (*WC, N.Z_BEAM + 3 * S)), L.along('half_bush', (*WC, N.Z_BEAM + S + N.HB / 2), '+z')],
         view=dict(zoom=1.7, dx=0.12, dy=-0.27)),
    dict(text='바퀴 D 를 톱니가 위로 오게 3칸 축에 끼워 반 부시 위에 얹어요.',
         add=[printed('wheel')], view=dict(zoom=1.4, dx=0.1, dy=-0.22)),
    dict(text='핀(검정) 4개를 왼변 1·3번, 오른변 1·3번 구멍에 틀 아래에서 꽂아, 반이 틀 위로 나오게 해요.',
         add=[L.along('pin', (bx, py, T), '+z') for bx in N.BR_X for py in N.BR_PINS_Y], view=dict(zoom=1.4, dx=0.1, dy=-0.22)),
    dict(text='흔들 축 받침 두 개를 왼쪽·오른쪽 핀 두 개씩에 끼워 세워요. 두 받침의 위 구멍이 바퀴 위 한 줄에 와요.',
         add=[printed('bracket'), printed('bracket', shift=(N.BR_X[1] - N.BR_X[0], 0.0, 0.0))]),
    dict(text='12칸 축(빨강)을 왼쪽 받침 밖에서 지레 → 왼쪽 받침 → 반 부시(노랑) → 왼쪽 부채꼴 → 오른쪽 부채꼴 → 반 부시 → 오른쪽 받침 차례로 꿰어요. '
              '두 부채꼴의 긴 홈이 축 위에서 미끄러져 내려와 바퀴 톱니 위에 얹혀요.',
         add=[L.span('axle12', (N.AX12_X[0], 0.0, ZB), (N.AX12_X[1], 0.0, ZB)), printed('lever')]
             + [L.along('half_bush', ((x0 + x1) / 2, 0.0, ZB), '+x') for x0, x1 in N.HB_X]
             + [printed('sector_l'), printed('sector_r')]),
    dict(text='흰 고무줄 하나를 왼쪽 부채꼴 뿔의 홈과 흔들 축(부채꼴 안쪽 옆)에 걸어요. 고무줄이 부채꼴을 바퀴 쪽으로 눌러 줘요.',
         add=[_band(1)]),
    dict(text='다른 흰 고무줄을 오른쪽 부채꼴에도 똑같이 걸어요(그림은 왼쪽 앞에서 본 모습).',
         add=[_band(0)], view=dict(az=-28, el=28)),
    dict(text='9칸 빔(검정, 막대 A)의 끝 구멍을 지레 위 구멍에 대고 핀(마찰 없음, 연회색)으로 달아요. 막대를 앞뒤로 밀고 당기면 지레가 흔들리고, 바퀴는 어느 쪽으로 흔들어도 한 방향으로만 돌아요.',
         add=[L.beam('beam9', (N.BEAM9_X, 0.0, ZH), (N.BEAM9_X, -N.ROD_LEN, ZH), hole='x'),
              L.along('pin_free', (N.LEVER_X[0], 0.0, ZH), '+x')]),
]

AFTER = [N.GUIDE['steps'][-1]]
