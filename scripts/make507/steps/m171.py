# -*- coding: utf-8 -*-
"""171 진동식 선박 기관의 밸브 장치 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계). 치수·자리는 items/n171.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 세로, z 앞 — 틀 뒷면 z 0) → 단계 좌표(x, y 안쪽, z 위)는 돌림 하나로 바꾼다:
  (x, y, z) → (x, −z, y)        그래서 그림 앞쪽(−y)이 슬라이드·실린더 빔 쪽이다.
설계(n171): 세운 7×11 틀(짧은 변이 아래) 윗변 5번 = 주축, 아랫변 5번 = 트러니언, 오른변 3·5번 = 슬라이드 안내 핀,
아랫변 2·6번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 둘을 앞뒤로 눕혀 발로 쓴다. 그림은 슬라이드가 위 끝(주축 90°), 실린더 가운데."""
import holes as HO
import ldraw as L
from ldraw import printed, mesh_of

import n171 as N

NO = 171
VIEW = dict(az=30, el=24)

MAT = [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]     # n171 좌표 → 단계 좌표


def W(x, y, z):
    return (x, -z, y)


FS = HO.Frame('frame7x11', at=W(*N.FRAME.at), i='+x', j='+z')   # 세운 틀: 아랫변 = 아래, 구멍 축 y
S, LT = N.STUD, N.LT
PHI, EPS = 90.0, 0.0
YP = N.y_pin(PHI)
CPTS = N.cylinder_poly(EPS)[1]
RPTS = N.rocker_poly(YP, EPS)[1]
PP = tuple(N.pin_P(YP, EPS))
ZM = {k: (a + b) / 2 for k, (a, b) in N.LAYER.items()}

PRINTS = {
    'slide': dict(dat='mm507-171-curved-slide.dat', title='MM507 171 Curved Slide (printed)', stl='171-curved-slide.stl',
                  label='굽은 슬라이드(트러니언 둘레 원호 홈)', icon='lego/print-171-curved-slide.svg',
                  make=lambda: mesh_of(N._layer(N.slide_world(YP), 1).transform(MAT))),
    'sheave': dict(dat='mm507-171-sheave.dat', title='MM507 171 Eccentric Sheave (printed)', stl='171-sheave.stl',
                   label='편심 원판(십자 구멍이 6 mm 비켜 있음)', icon='lego/print-171-sheave.svg',
                   make=lambda: mesh_of(N._layer(N.sheave_world(PHI), 2).transform(MAT))),
    'rod': dict(dat='mm507-171-ecc-rod.dat', title='MM507 171 Eccentric Rod (printed)', stl='171-ecc-rod.stl',
                label='편심 막대(띠 + 막대)', icon='lego/print-171-ecc-rod.svg',
                make=lambda: mesh_of(N._layer(N.rod_world(PHI), 2).transform(MAT))),
}


def _cs(key, z0, z1):
    """주축(앞뒤) 위 부시·기어"""
    return L.along(key, W(*N.CS, (z0 + z1) / 2), '+y')


def _pin(key, xy, z0, z1):
    return L.span(key, W(*xy, z1), W(*xy, z0))


STEPS = [
    dict(text='7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번, 오른변 구멍은 아래부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(FS)] + [L.pin_at(FS, '아랫변', n, '-z') for n in (2, 6)]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 뒤에서 둘째 구멍을 아래로 나온 두 핀에 끼워 발로 써요.',
         add=[L.beam('beam7', W(x, N.FOOT_Y, N.FOOT_Z[0]), W(x, N.FOOT_Y, N.FOOT_Z[1]), hole='z') for x in N.FOOT_X]),
    dict(text='오른변 3번·5번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(FS, '오른변', n, '-y') for n in (3, 5)]),
    dict(text='굽은 슬라이드의 세로 홈을 두 핀에 걸어요(1층). 슬라이드는 위아래로만 미끄러져요.',
         add=[printed('slide')]),
    dict(text='5칸 축(연회색)에 부시(연회색)를 끼우고, 틀 뒤에서 윗변 5번(앞뒤로 뚫린 구멍)에 꽂아 앞으로 밀어요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle5', W(*N.CS, N.AX5_Z[0]), W(*N.CS, N.AX5_Z[1])), _cs('bush', -S, 0.0)],
         view=dict(az=212, el=24)),
    dict(text='앞으로 나온 축에 부시(연회색)를 끼워 틀 앞면에 붙여요(1층).',
         add=[_cs('bush', *N.LAYER[1])], view=dict(zoom=1.6, dy=0.25)),
    dict(text='이어서 편심 원판을 끼워요(2층). 십자 구멍이 원판 가운데에서 비켜 있어서, 축이 돌면 원판 가운데가 축 둘레로 원을 그려요.',
         add=[printed('sheave')]),
    dict(text='편심 막대의 띠를 편심 원판에 씌우고, 막대 아래 끝 구멍을 슬라이드 위 구멍에 대어 핀(마찰 없음, 연회색)으로 달아요.',
         add=[printed('rod'), _pin('pin_free', (N.CS[0], YP), LT, 3 * LT)]),
    dict(text='주축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요(3층). 손잡이를 돌리면 편심 막대가 슬라이드를 위아래로 움직여요.',
         add=[_cs('gear12', *N.LAYER[3])]),
    dict(text='황갈색 3칸 핀(마찰 없음)을 아랫변 5번에 뒤에서 꽂아 앞으로 두 칸 나오게 하고, 7칸 빔(하늘색, 실린더)의 1번 구멍을 끼워요(2층). 빔은 왼쪽 위를 향해요.',
         add=[_pin('pin3_free', N.TR, 0.0, 3 * LT),
              L.beam('beam7', W(*CPTS[0], ZM[2]), W(*CPTS[-1], ZM[2]), hole='y')]),
    dict(text='다른 7칸 빔(하늘색, 로커 팔)의 1번 구멍을 실린더 빔 6번 구멍에 대어 핀(마찰 없음, 연회색)으로 달아요(3층).',
         add=[_pin('pin_free', N.rocker_axle(EPS), 2 * LT, 4 * LT),
              L.beam('beam7', W(*RPTS[0], ZM[3]), W(*RPTS[-1], ZM[3]), hole='y')]),
    dict(text='로커 팔 6번 구멍에 황갈색 3칸 핀(마찰 없음)을 앞에서 꽂아, 뒤로 나온 끝을 슬라이드의 굽은 홈에 넣어요. '
              '손잡이를 돌리면 로커 팔이 오르내리고, 실린더 빔을 손으로 흔들어도 로커 팔은 실린더와 함께 돌 뿐 기울지 않아요.',
         add=[_pin('pin3_free', PP, LT, 4 * LT)]),
]

AFTER = [N.GUIDE['steps'][-1]]
