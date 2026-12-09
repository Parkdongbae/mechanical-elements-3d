# -*- coding: utf-8 -*-
"""398 삼각 캠으로 간헐 회전 — 그림으로 보는 조립 단계. 치수·자리는 items/n398.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 미끄럼 틀 가운데 높이 z 0, 원판 축·바퀴 축 z 8(= 틀 왼변·오른변 5번 높이).
층(뒤 → 앞): 큰 바퀴 → 11칸 빔 A·C [0, 8] → 안내 빔·미끄럼 틀·부시 [−8, 0] → 원판 [−18.6, −8]·크랭크 [−16, −8] → 연결 막대 [−24, −16].
A·C 1번 구멍의 8칸 축(앞뒤로)이 발. 그림 자세: 원판 ψ 36°(핀이 밖으로 밀리는 중)."""
import ldraw as L
from ldraw import printed, mesh_of

import n398 as N

NO = 398
VIEW = dict(az=30, el=24)

PSI = 36.0
_row = min(N.wheel_track(), key=lambda r: abs(r[0] - PSI))
PSI, PHI = _row[0], _row[2]
F = N.frame_at(PSI)
AZ, MX = N.AZ, N.MX
XP = N.pin_x(PSI)
XS = XP + N.FW
PC = N.crank_pin(PHI)
FZ = N.FOOT_Z


def _mid(a):
    return (a[0] + a[1]) / 2


PRINTS = {
    'cam': dict(dat='mm507-398-three-lobe-groove-cam.dat', title='MM507 398 Three-Lobe Groove Cam (printed)',
                stl='398-three-lobe-groove-cam.stl', label='세 잎 홈 캠', icon='lego/print-398-three-lobe-groove-cam.svg',
                make=lambda: mesh_of(N.disc_at(PSI))),
}

STEPS = [
    dict(text='11칸 빔(자홍) 두 개를 세로로 세워 9칸(72 mm) 떨어지게 놓아요. 왼쪽이 A, 오른쪽이 C 예요. 빔 구멍은 아래부터 1~11번이에요. '
              '두 빔의 1번 구멍에 8칸 축(검정)을 앞뒤로 꿰어 가운데가 빔에 오게 해요.',
         add=[L.beam('beam11', (x, _mid(N.Y_AC), N.AC_Z0), (x, _mid(N.Y_AC), N.AC_Z0 + 80), hole='y') for x in (0.0, MX)]
             + [L.span('axle8', (x, N.FOOT_Y[0], FZ), (x, N.FOOT_Y[1], FZ)) for x in (0.0, MX)]),
    dict(text='8칸 축마다 빔 앞뒤에 부시(연회색)를 하나씩 끼워 축이 빠지지 않게 해요. 앞뒤로 뻗은 축이 발이 되어 받침이 넘어지지 않아요.',
         add=[L.along('bush', (x, _mid(b), FZ), '+y') for x in (0.0, MX) for b in N.FOOT_BUSH]),
    dict(text='A·C 의 3번·11번 구멍에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.along('pin', (x, 0.0, g), '+y') for x in (0.0, MX) for g in N.GZ]),
    dict(text='15칸 빔(검정) 두 개를 가로로 A·C 앞의 핀에 끼워요. 위 빔은 6번 구멍을 A 의 11번에, 15번 구멍을 C 의 11번에, '
              '아래 빔은 6번을 A 의 3번에, 15번을 C 의 3번에 끼워요. 두 빔이 안내 빔이에요.',
         add=[L.beam('beam15', (-40.0, _mid(N.Y_G), g), (MX, _mid(N.Y_G), g), hole='y') for g in N.GZ]),
    dict(text='7×11 틀(자홍)을 가로로 두 안내 빔 사이에 끼워요(왼쪽·오른쪽으로만 미끄러져요). 틀 왼변 구멍은 아래부터 1~7번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '왼변 5번 구멍에 마찰 없는 핀(연회색)을 꽂아 반이 앞으로 나오게 해요.',
         add=[L.frame(F), L.pin_at(F, '왼변', 5, '-y', key='pin_free')]),
    dict(text='6칸 축(빨강)에 반 부시(노랑)를 끼우고, A 의 8번 구멍에 뒤에서 꽂아요. 반 부시가 빔 뒤에 닿아요. (그림은 뒤에서 본 모습)',
         add=[L.along('half_bush', (0.0, _mid(N.Y_HB), AZ), '+y'), L.span('axle6', (0.0, N.AX_A[0], AZ), (0.0, N.AX_A[1], AZ))],
         view=dict(az=210, el=24)),
    dict(text='앞으로 나온 6칸 축에 부시(연회색)를 끼워요. 부시는 틀 안 빈칸에 들어가요.',
         add=[L.along('bush', (0.0, _mid(N.Y_G), AZ), '+y')]),
    dict(text='원판을 홈이 뒤(틀 쪽)를 보게 들고 6칸 축에 끼우면서, 틀 왼변 5번의 핀을 홈에 넣어요.',
         add=[printed('cam')]),
    dict(text='축 앞 끝에 부시(연회색) → 12이 기어(검정, 손잡이) 차례로 끼워요.',
         add=[L.along('bush', (0.0, _mid(N.Y_ABUSH), AZ), '+y'), L.along('gear12', (0.0, _mid(N.Y_GEAR), AZ), '+y')]),
    dict(text='다른 6칸 축(빨강)에 큰 바퀴를 끼우고, C 의 8번 구멍에 뒤에서 꽂아요. 큰 바퀴가 C 뒤에 와요. (그림은 뒤에서 본 모습)',
         add=[L.along('wheel_big', (MX, _mid(N.Y_WHEEL), AZ), '+y'), L.span('axle6', (MX, N.AX_C[0], AZ), (MX, N.AX_C[1], AZ))],
         view=dict(az=210, el=24)),
    dict(text='앞으로 나온 축에 부시(연회색)를 끼우고, 2칸 빔(하늘색)의 십자 구멍을 끼워 크랭크로 써요. 축 앞 끝이 2칸 빔 앞면과 맞아요.',
         add=[L.along('bush', (MX, _mid(N.Y_G), AZ), '+y'),
              L.beam('beam2', (MX, _mid(N.Y_CRANK), AZ), (PC[0], _mid(N.Y_CRANK), PC[1]), hole='y')], view=dict(zoom=1.3, dx=0.2)),
    dict(text='틀 오른변 5번 구멍에 3칸 마찰 없는 핀(황갈색)을 꽂아 두 칸이 앞으로 나오게 해요. 핀이 크랭크 옆을 지나가요.',
         add=[L.pin_at(F, '오른변', 5, '-y', key='pin3_free', depth=8.0)], view=dict(zoom=1.3, dx=0.2)),
    dict(text='3칸 빔(노랑, 연결 막대)의 1번 구멍을 3칸 핀 끝에, 3번 구멍을 크랭크의 둥근 구멍에 대고 마찰 없는 핀(연회색)으로 이어요. '
              '손잡이를 시계 방향으로 돌리면 원판 홈이 핀을 밀고 당겨 틀이 오가고, 연결 막대가 크랭크와 큰 바퀴를 돌려요. 핀이 홈 가장 안쪽을 지날 때는 바퀴가 쉬어요.',
         add=[L.beam('beam3_yellow', (XS, _mid(N.Y_ROD), AZ), (PC[0], _mid(N.Y_ROD), PC[1]), hole='y'),
              L.along('pin_free', (PC[0], N.Y_CRANK[0], PC[1]), '+y')], view=dict(zoom=1.3, dx=0.2)),
]

AFTER = ['손잡이를 고르게 한 바퀴 돌리며 큰 바퀴가 몇 바퀴 돌고 몇 번 쉬는지 세어 봐요. 쉬었다 다시 돌 때 바퀴가 거꾸로 돌면, 손잡이를 조금 빠르게 돌려 바퀴의 무게로 넘어가게 해요.']
