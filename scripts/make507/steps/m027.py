# -*- coding: utf-8 -*-
"""027 다중 기어 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계). 치수·자리는 items/n027.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 세로, z 앞 — 틀 뒷면 z 0) → 단계 좌표(x, y 안쪽, z 위)는 돌림 하나로 바꾼다:
  (x, y, z) → (x, −z, y)        그래서 그림 앞쪽(−y)이 바퀴·작은 판 쪽이다.
설계(n027): 세운 7×11 틀(긴 변이 아래) 윗변 5번 = 큰 바퀴 축, 아랫변 5번·7번 = 띄움 축, 그 앞에 L 빔(긴 팔 끝 = 작은 판 축).
아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 둘을 앞뒤로 눕혀 발로 쓴다.
그림은 작은 판 0° 자세(롤러 하나가 큰 바퀴 한가운데)."""
import holes as HO
import ldraw as L
from ldraw import printed, mesh_of

import n027 as N

NO = 27
VIEW = dict(az=32, el=24)

MAT = [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]     # n027 좌표 → 단계 좌표


def W(x, y, z):
    return (x, -z, y)


FS = HO.Frame('frame7x11', at=W(0, 0, N.FRAME.at[2]), i='+z', j='+x')   # 세운 틀: 아랫변 = 아래, 왼변 = 왼쪽, 구멍 축 y
WX, WY = N.W_XY
DX, DY = N.D_XY

PRINTS = {
    'wheel': dict(dat='mm507-027-slot-wheel.dat', title='MM507 027 Slotted Wheel (printed)', stl='027-slot-wheel.stl',
                  label='큰 바퀴(살 6개에 홈, 뒤층에 막힌 십자 구멍)', icon='lego/print-027-slot-wheel.svg',
                  make=lambda: mesh_of(N.wheel_at(0.0).transform(MAT))),
    'plate': dict(dat='mm507-027-roller-plate.dat', title='MM507 027 Roller Plate (printed)', stl='027-roller-plate.stl',
                  label='작은 삼각 판(롤러 핀 구멍 3개)', icon='lego/print-027-roller-plate.svg',
                  make=lambda: mesh_of(N.plate_at(0.0).transform(MAT))),
}


def _on(key, xy, z0, z1):
    """앞뒤 축(번호 파일 z 방향) 위 부시·기어: z 구간 z0~z1"""
    return L.along(key, W(*xy, (z0 + z1) / 2), '+y')


def _ax(key, xy, z0, z1):
    return L.span(key, W(*xy, z0), W(*xy, z1))


ST = N.ST_STACK      # 띄움 축 위 차례: (키, z0, z1) — 뒤 부시, 부시 3, 반 부시, 앞 부시

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이에요. 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(FS)] + [L.pin_at(FS, '아랫변', n, '-z') for n in (2, 10)]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', W(x, N.FOOT_Y, N.FOOT_Z[0]), W(x, N.FOOT_Y, N.FOOT_Z[1]), hole='z') for x in N.FOOT_X]),
    dict(text='3칸 축(노랑)에 부시(연회색)를 끼우고, 틀 뒤에서 윗변 5번(앞뒤로 뚫린 구멍)에 꽂아 앞으로 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[_ax('axle3', N.W_XY, *N.AX3_Z), _on('bush', N.W_XY, -8.0, 0.0)], view=dict(az=212, el=24)),
    dict(text='앞으로 나온 3칸 축에 큰 바퀴를 홈이 앞을 보게 끼워요. 축 끝은 바퀴 뒤층 속에서 멈춰요.',
         add=[printed('wheel')]),
    dict(text='8칸 축(검정) 두 개에 부시(연회색)를 하나씩 끼우고, 틀 뒤에서 아랫변 5번·7번(앞뒤로 뚫린 구멍)에 꽂아 앞으로 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[_ax('axle8', p, *N.AX8_Z) for p in N.STAND] + [_on(ST[0][0], p, ST[0][1], ST[0][2]) for p in N.STAND],
         view=dict(az=212, el=24)),
    dict(text='앞으로 나온 두 8칸 축에 부시(연회색) 3개 → 반 부시(노랑) 1개를 차례로 끼워요. 띄움 축이 L 빔을 큰 바퀴 앞에 띄워 받쳐요.',
         add=[_on(k, p, z0, z1) for p in N.STAND for k, z0, z1 in ST[1:5]]),
    dict(text='작은 삼각 판의 둥근 구멍 3개에 마찰 없는 핀(연회색)을 뒤로 나오게 꽂아 롤러로 써요. 작은 판을 큰 바퀴 앞에 대고, 롤러 3개를 큰 바퀴의 홈 3개에 넣어요.',
         add=[printed('plate')] + [_ax('pin_free', p, *N.PIN_Z) for p in N.rollers_xy(0.0)]),
    dict(text='L 빔(하늘색)을 덮어요: 모서리 구멍은 아랫변 5번 띄움 축에, 짧은 팔 끝 구멍은 7번 띄움 축에 끼워요. 5칸 축(연회색)을 긴 팔 끝 구멍으로 꽂아 작은 판의 십자 구멍까지 밀어요.',
         add=[L.place('lbeam_azure', W(DX, DY, N.Z_BEAM + N.LT / 2), z_to='-z', y_to='-y'), _ax('axle5', N.D_XY, *N.AX5_Z)]),
    dict(text='띄움 축 앞 끝에 부시(연회색)를 하나씩, 5칸 축 앞에 부시와 12이 기어(검정)를 끼워 손잡이로 써요. '
              '손잡이를 돌리면 롤러가 홈을 밀어 큰 바퀴가 같은 방향으로 절반 빠르기로 돌아요.',
         add=[_on(ST[5][0], p, ST[5][1], ST[5][2]) for p in N.STAND] + [_on('bush', N.D_XY, *N.D_BUSH), _on('gear12', N.D_XY, *N.D_G12)]),
]

AFTER = [N.GUIDE['steps'][-1]]
