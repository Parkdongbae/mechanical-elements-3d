# -*- coding: utf-8 -*-
"""143 웜 축으로 왕복시키는 장치 — 그림으로 보는 조립 단계. 치수·자리는 items/n143.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위 — n143 좌표 그대로(오른손 좌표). 앞(−y)에 손목·연결 막대, 뒤(+y)에 웜 기어.
세운 5×7 틀 둘(x 0 · 67, 구멍 축 x, 아랫면 z 4 = 책상): 안내 축 = 앞 세로 변(왼변) 3·5번, 왼쪽 틀 바깥 면의 L 빔 3×5 = 뒤 세로 변(오른변) 3·5번 핀.
웜 축(y 16, z 48)은 L 빔 짧은 팔 끝 구멍 → 틀 빈칸 → 이동 틀 귀. 그림 자세: 손목 60°."""
import ldraw as L
from ldraw import printed, mesh_of

import n143 as N

NO = 143
VIEW = dict(az=-38, el=24)
BACK = dict(az=200, el=24)
FL, FR = N.FL, N.FR
PSI = N.PSI_SHOW
XC = N.frame_x(PSI)
PHI, BETA = N.phases(PSI)
WX, WZ = N.wrist(PSI, XC)
WY, WZW = N.WORM_Y, N.WORM_Z
MESH = [('worm', 'wheel')]


def _mid(a):
    return (a[0] + a[1]) / 2


PRINTS = {
    'trav': dict(dat='mm507-143-traverse-frame.dat', title='MM507 143 Traverse Frame (printed)', stl='143-traverse-frame.stl',
                 label='이동 틀', icon='lego/print-143-traverse-frame.svg', make=lambda: mesh_of(N.frame_solid(XC))),
    'worm': dict(dat='mm507-143-903-worm.dat', title='MM507 143 903 Worm (printed, two halves glued)', stl='903-worm-halves.stl',
                 label='903 웜(반쪽 두 조각을 붙인 것)', icon='lego/print-903-worm-halves.svg', make=lambda: mesh_of(N.worm_at(XC, PHI))),
    'wheel': dict(dat='mm507-143-903-worm-wheel.dat', title='MM507 143 903 Worm Wheel 20T (printed)', stl='903-worm-wheel.stl',
                  label='903 웜 기어', icon='lego/print-903-worm-wheel.svg', make=lambda: mesh_of(N.wheel_at(XC, BETA))),
}

STEPS = [
    dict(text='5×7 틀(검정)을 짧은 변이 아래로 가게 세워 왼쪽 기둥으로 써요. 틀의 앞쪽 세로 변(왼변)·뒤쪽 세로 변(오른변) 구멍은 아래부터 1~7번이고, '
              '홀수 번만 틀 면을 좌우로 뚫은 구멍이에요. 뒤쪽 세로 변 3번·5번에 핀(검정)을 바깥(왼쪽)에서 꽂아 반이 바깥으로 나오게 해요.',
         add=[L.frame(FL)] + [L.pin_at(FL, '오른변', n, '-x') for n in N.LB_PIN_N]),
    dict(text='L 빔 3×5(하양)를 긴 팔이 뒤쪽 세로 변을 따라 서고 짧은 팔이 위에서 앞으로 나오게 대고, 긴 팔의 둘째·넷째 구멍(아래부터)을 두 핀에 끼워요. '
              '짧은 팔 끝 구멍이 웜 축 자리예요.',
         add=[L.place('lbeam_white', (_mid(N.LB_X), N.LB_HOLES[0][0], N.LB_HOLES[0][1]), z_to='+z', y_to='+x')]),
    dict(text='12칸 축(빨강) 두 개를 왼쪽 틀 앞쪽 세로 변 3번·5번에 안에서 바깥으로 꿰어 두고, 틀 안쪽에서 이동 틀의 두 안내 구멍(귀가 위) → '
              '직각 이음 3칸(하양)의 두 십자 구멍(가운데 구멍이 앞뒤로 뚫리게) 차례로 꿰어요.',
         add=[L.span('axle12', (N.AX12[0], y, z), (N.AX12[1], y, z)) for y, z in N.RAILS]
             + [printed('trav'), L.place('perp_white18', (N.XF, 0.0, N.ZF), z_to='+y', y_to='+z')]),
    dict(text='다른 5×7 틀을 같은 자세로 세워 앞쪽 세로 변 3번·5번을 두 축 끝에 끼워 오른쪽 기둥으로 써요. 두 축 양 끝(틀 바깥)에 반 부시(노랑)를 끼우고, '
              '직각 이음은 오른쪽 틀 안쪽 면에 붙여 둬요.',
         add=[L.frame(FR)] + [L.along('half_bush', (_mid(x01), y, z), '+x') for y, z in N.RAILS for x01 in N.RAIL_HB]),
    dict(text='11칸 축(노랑)을 바깥에서 L 빔 짧은 팔 끝 구멍에 꽂아, 반 부시(노랑, 왼쪽 틀 빈칸 안) → 이동 틀의 왼쪽 귀 → 903 웜 → 오른쪽 귀 차례로 꿰어요. '
              '축은 틀 빈칸을 지나가고, 오른쪽 끝은 이동 틀의 두 귀가 받쳐요.',
         add=[L.span('axle11', (N.AX11[0], WY, WZW), (N.AX11[1], WY, WZW)), L.along('half_bush', (_mid(N.WHB_X), WY, WZW), '+x'), printed('worm')]),
    dict(text='웜 축 바깥 끝에 2칸 빔(하늘색)의 십자 구멍을 끼우고, 둥근 구멍에 핀(검정)을 바깥으로 꽂아 손잡이로 해요.',
         add=[L.beam('beam2', (_mid(N.HANDLE_X), WY, WZW), (_mid(N.HANDLE_X), WY, WZW + N.STUD), hole='x'),
              L.along('pin', (N.HANDLE_X[0], WY, WZW + N.STUD), '+x')]),
    dict(text='4칸 축(검정)에 2칸 빔(하늘색, 손목)의 십자 구멍을 끼우고, 앞에서 이동 틀 몸의 가운데 구멍에 꽂아 뒤로 내보내요. (그림은 왼쪽에서 본 모습)',
         add=[L.span('axle4', (XC, N.AX4_Y[0], N.WZ), (XC, N.AX4_Y[1], N.WZ)),
              L.beam('beam2', (XC, _mid(N.CRANK_Y), N.WZ), (WX, _mid(N.CRANK_Y), WZ), hole='y')],
         view=dict(az=-80, el=14)),
    dict(text='뒤로 나온 축에 부시(연회색) → 903 웜 기어 차례로 끼워 웜 기어를 웜 아래쪽에 물려요. (그림은 뒤에서 본 모습)',
         add=[L.along('bush', (XC, _mid(N.BUSH_WY), N.WZ), '+y'), printed('wheel')], view=BACK),
    dict(text='직각 이음 가운데 구멍에 3칸 핀(파랑)을 앞에서 꽂아요. 5칸 빔(자홍)의 한쪽 끝 구멍을 손목 2칸 빔의 둥근 구멍에 핀(검정)으로, '
              '다른 끝 구멍을 3칸 핀에 끼워요. 손잡이를 한쪽으로 돌리면 웜 기어가 천천히 돌고, 연결 막대가 이동 틀을 밀고 당겨 웜 축을 따라 16 mm 오가요.',
         add=[L.along('pin3', (N.XF, _mid(N.PIN3_Y), N.ZF), '+y'), L.along('pin', (WX, N.CRANK_Y[0], WZ), '+y'),
              L.beam('beam5', (WX, _mid(N.ROD_Y), WZ), (N.XF, _mid(N.ROD_Y), N.ZF), hole='y')]),
]

AFTER = []
