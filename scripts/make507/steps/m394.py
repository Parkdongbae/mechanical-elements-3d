# -*- coding: utf-8 -*-
"""394 파슨스의 끝없는 랙 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n394.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤, z 위, 빔 줄 높이 z 0, 출력 부품은 N.rack_at·cylinder_at·flanges_at 자리).

설계(n394): 세운 11×15 틀(긴 변이 x, 구멍 축 y)의 왼변·오른변 7번(앞뒤로 뚫린 구멍)에 15칸 빔 1번·15번을 핀으로 단다.
틀 아랫변 2번·14번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 두 개를 앞뒤로 눕혀 발로 쓴다.
피니언 축(5칸 축) = 빔 4번, 트러니언 핀 = 빔 13번. 그림은 피니언이 랙 오른쪽 끝 반원 가운데를 무는 자세(기울기 0)."""
import ldraw as L
from ldraw import printed, mesh_of

import n394 as N

NO = 394
VIEW = dict(az=28, el=22)

F = N.FRAME
BX = N.BEAM_X
GX, TX = N.GX, N.TX

PRINTS = {
    'rack': dict(dat='mm507-394-endless-rack.dat', title='MM507 394 Endless Rack (printed)', stl='394-endless-rack.stl',
                 label='끝없는 랙(안쪽 이·옆 홈 테·섬·막대)', icon='lego/print-394-endless-rack.svg', make=lambda: mesh_of(N.rack_at())),
    'cyl': dict(dat='mm507-394-cylinder.dat', title='MM507 394 Oscillating Cylinder (printed)', stl='394-cylinder.stl',
                label='요동 실린더(턱 둘 + 트러니언 구멍)', icon='lego/print-394-cylinder.svg', make=lambda: mesh_of(N.cylinder_at())),
    'flanges': dict(dat='mm507-394-flanges.dat', title='MM507 394 Two Flanges (printed)', stl='394-flanges.stl',
                    label='두 플랜지(피니언 축에)', icon='lego/print-394-flanges.svg', make=lambda: mesh_of(N.flanges_at())),
}

STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~15번, 왼변·오른변 구멍은 아래부터 1~11번이에요. '
              '홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. 아랫변 2번·14번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=4.0) for n in (2, 14)]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 왼변 7번과 오른변 7번 구멍(앞뒤로 뚫린 구멍)에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '왼변', 7, '-y', key='pin3', depth=8.0), L.pin_at(F, '오른변', 7, '-y', key='pin3', depth=8.0)]),
    dict(text='15칸 빔(검정)의 1번 구멍(왼쪽 끝)과 15번 구멍(오른쪽 끝)을 두 3칸 핀 끝에 끼워요. 빔과 틀 사이가 한 칸 떠요. 빔 구멍은 왼쪽부터 1~15번이에요.',
         add=[L.beam('beam15', (BX[0], -4, 0), (BX[14], -4, 0), hole='y')]),
    dict(text='빔 13번 구멍에 핀(검정)을 꽂아 앞으로 반 나오게 해요. 이 핀이 실린더가 기우는 축(트러니언)이에요.',
         add=[L.along('pin', (TX, N.Y_CYL, 0), '-y')]),
    dict(text='요동 실린더 뒤판의 둥근 구멍을 13번 핀에 끼워요. 두 턱이 앞으로, 턱 사이가 왼쪽을 보게 해요. 실린더는 이 핀 둘레로 기울 수 있어요.',
         add=[printed('cyl')]),
    dict(text='20이 기어(황갈색, 손잡이)를 틀과 빔 사이 틈에 넣고, 5칸 축(연회색)을 틀 뒤 빈 곳에서 20이 기어 → 빔 4번 구멍 차례로 앞으로 꽂아요. '
              '(그림은 뒤에서 본 모습)',
         add=[L.span('axle5', (GX, N.AX5_Y[0], 0), (GX, N.AX5_Y[1], 0)), L.along('gear20', (GX, sum(N.Y_G20) / 2, 0), '+y')],
         view=dict(az=210, el=22)),
    dict(text='앞으로 나온 5칸 축에 부시(연회색) → 12이 기어(검정, 피니언) 차례로 끼워요.',
         add=[L.along('bush', (GX, sum(N.Y_BUSH) / 2, 0), '+y'), L.along('gear12', (GX, sum(N.Y_G12) / 2, 0), '+y')]),
    dict(text='두 플랜지를 큰 쪽이 기어 쪽(뒤)을 보게 5칸 축 끝에 끼워요. 축 앞 끝이 작은 플랜지 앞면과 거의 맞아요.',
         add=[printed('flanges')]),
    dict(text='랙을 이 층이 뒤(빔 쪽)를 보게 들고, 피니언·플랜지가 랙 안에 들어가게 씌우면서 막대를 실린더의 두 턱 사이에 끼워요. '
              '뒤의 손잡이를 돌리면 피니언이 랙 안쪽 이를 따라 돌며 랙을 왼쪽·오른쪽으로 밀고, 랙 끝에서는 실린더가 기울며 따라가요.',
         add=[printed('rack')]),
]

AFTER = [N.GUIDE['steps'][-1]]
