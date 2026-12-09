# -*- coding: utf-8 -*-
"""159 줄과 도르래 발판 — 그림으로 보는 조립 단계. 치수·자리는 items/n159.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위)는 N.W 로 바꾼다(돌림, 거울 아님).
세운 11×15 틀 둘(앞 틀 y −8~0, 뒤 틀 y 40~48). 앞뒤로 뚫린 홀수 번 구멍만 쓴다: 크랭크 = 앞 틀 왼변 9번(5칸 빔은 왼변 7번·11번에 핀),
위 도르래 = 윗변 3번, 발판 받침 = 오른변 5번, 아래 9칸 축 = 아랫변 1번·11번. 그림 자세: 핀 315°(N.th_show())."""
import ldraw as L
from ldraw import printed, mesh_of

import n159 as N

NO = 159
VIEW = dict(az=30, el=22)
BACK = dict(az=208, el=22)

W = N.W
F, FB = N.FRAME, N.FRAME_B
TH, STUD, GAP, ZR = N.TH, N.STUD, N.GAP, N.ZR
O, C, Q = N.O, N.C, N.Q
TS = N.th_show()
D = N.d_of(TS)
PIN = N.pin_at(TS)


def _on(key, x, y, z0, z1):
    return L.along(key, W(x, y, (z0 + z1) / 2), '+y')


def _axle(key, x, y, z0, z1):
    return L.span(key, W(x, y, z0), W(x, y, z1))


def _rope():
    """끈: 크랭크 핀 → 도르래 왼쪽으로 올라 위를 넘어 → 발판 7번 구멍(줄 면 z 20)"""
    pts = N.cord(PIN, D)[3]            # [핀, 접점, 호 25점(첫 점 = 접점), 눈]
    pts = [pts[0]] + pts[2:]           # 같은 점이 잇달아 들어가지 않게 접점 한 번만
    return L.string([W(x, y, ZR) for x, y in pts], thick=1.2, color='갈색')


PRINTS = {
    'disc': dict(dat='mm507-159-901-pulley-disc.dat', title='MM507 159 901 Big Pulley as Crank Disc (printed)', stl='901-pulley-big.stl',
                 label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.disc_at(TS))),
    'pul': dict(dat='mm507-159-901-pulley-top.dat', title='MM507 159 901 Big Pulley Top (printed)', stl='901-pulley-big.stl',
                label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.top_pulley())),
}

TWO = (C, Q)

STEPS = [
    dict(text='11×15 틀(하늘색) 하나를 짧은 변이 아래로 가게 세워요(앞 틀). 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이고, '
              '홀수 번이 앞뒤로 뚫린 구멍이에요. 9칸 축(연회색) 두 개에 부시(연회색)를 끼우고 앞에서 아랫변 1번·11번에 꽂아요.',
         add=[L.frame(F)] + [_on('bush', x, 0, -2 * TH, -TH) for x in N.FOOT_X] + [_axle('axle9', x, 0, *N.AX9_Z) for x in N.FOOT_X]),
    dict(text='앞 틀 왼변 7번·11번에 핀(검정)을 앞에서 꽂아 반이 앞으로 나오게 하고, 5칸 빔(자홍)을 세로로 대어 1번·5번 구멍을 두 핀에 끼워요. '
              '빔 가운데(3번) 구멍이 틀 왼변 9번과 겹쳐요.',
         add=[L.pin_at(F, '왼변', n, '-y', depth=TH / 2) for n in (7, 11)]
             + [L.beam('beam5', W(O[0], N.B5_Y[0], sum(N.Z_B5) / 2), W(O[0], N.B5_Y[1], sum(N.Z_B5) / 2), hole='y')]),
    dict(text='6칸 축(빨강)을 큰 바퀴(검정·하늘색)에 끼우고, 앞에서 5칸 빔 가운데 구멍 → 앞 틀 왼변 9번으로 꽂아요. 축이 틀 뒤로 나와요.',
         add=[_axle('axle6', O[0], O[1], *N.AX6_Z), _on('wheel_big', O[0], O[1], *N.Z_WHEEL)]),
    dict(text='틀 뒤로 나온 6칸 축에 부시(연회색)를 끼워 앞 틀 뒷면에 붙여요. (그림은 뒤에서 본 모습)',
         add=[_on('bush', O[0], O[1], 0.0, TH)], view=dict(BACK, zoom=1.3)),
    dict(text='901 큰 도르래(크랭크 원판)의 둥근 구멍 하나에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 해요(크랭크 핀). '
              '원판을 6칸 축에 끼워 축 끝이 원판 뒷면과 맞게 해요. (그림은 뒤에서 본 모습)',
         add=[printed('disc'), L.along('pin', W(PIN[0], PIN[1], sum(N.Z_PIN) / 2), '+y')],
         view=BACK),
    dict(text='8칸 축(검정) 두 개에 반 부시(노랑)를 끼우고 앞 틀 윗변 3번과 오른변 5번에 앞에서 꽂아요. 틀 뒤로 나온 두 축에 부시(연회색)를 2개씩 끼워요.',
         add=[_on('half_bush', x, y, -TH - 4, -TH) for x, y in TWO] + [_axle('axle8', x, y, *N.AX8_Z) for x, y in TWO]
             + [_on('bush', x, y, k * TH, (k + 1) * TH) for x, y in TWO for k in range(2)]),
    dict(text='윗변 3번 축에 901 큰 도르래(위 도르래)를, 오른변 5번 축에 15칸 빔(검정, 발판)의 1번 구멍을 끼워요. 발판은 왼쪽으로 뻗어 끝이 틀 밖으로 나와요.',
         add=[printed('pul'), L.beam('beam15', W(Q[0], Q[1], ZR), W(*N.bar_pt(D, N.BAR), ZR), hole='y')]),
    dict(text='두 8칸 축에 부시(연회색)를 2개씩 더 끼워 도르래와 발판이 앞뒤로 흔들리지 않게 해요.',
         add=[_on('bush', x, y, N.Z_MID[1] + k * TH, N.Z_MID[1] + (k + 1) * TH) for x, y in TWO for k in range(2)]),
    dict(text='다른 11×15 틀(뒤 틀)의 아랫변 1번·11번, 윗변 3번, 오른변 5번을 네 축 끝에 끼워요. 8칸 축 끝에는 반 부시(노랑), 9칸 축 끝에는 부시(연회색)를 끼워요. '
              '(그림은 뒤에서 본 모습)',
         add=[L.frame(FB)] + [_on('half_bush', x, y, GAP + TH, GAP + TH + 4) for x, y in TWO]
             + [_on('bush', x, 0, GAP + TH, GAP + 2 * TH) for x in N.FOOT_X], view=BACK),
    dict(text='끈(갈색) 한 끝을 크랭크 핀에 고리로 걸고, 위 도르래 왼쪽으로 올려 위를 넘긴 뒤 오른쪽으로 내려 발판 7번 구멍에 묶어요. '
              '큰 바퀴를 한 번 돌려 주고, 크랭크 핀이 올라갈 때마다 발판 끝을 눌러 줄이 핀을 당기게 하면 바퀴가 계속 돌아요.',
         add=[_rope()]),
]

AFTER = [N.GUIDE['steps'][-1]]
