# -*- coding: utf-8 -*-
"""007 풀리 3개와 빗면 기어로 정회전·정지·역회전 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n007.py 를 그대로 읽는다(헐거운 풀리 L 은 items/n060.py 의 것, 도르래는 common 의 901).
번호 파일 좌표(x 오른쪽, y 위, z 앞) → 단계 좌표(x, y 뒤, z 위) = (x, −z, y) — N.W.

설계(n007): 5×7 틀 둘을 7구멍 변이 앞뒤로 눕게 세우고(축 a = 윗변 3번, 아래 잇는 축 = 아랫변 3번), 7칸 빔 다리 넷으로 세운다
(L 틀은 안쪽 면, R 틀은 바깥 면). 아래 통 축 = 뒤 다리 4번, C 받침 축(외팔) = L 틀 뒤 다리 6번, 멈춤 핀 = 5번. 그림의 벨트는 F1 에 건 자세."""
import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n007 as N
import n060 as N60

NO = 7
VIEW = dict(az=36, el=26)
BACK = dict(az=212, el=24)

W = N.W
I2S = [[1.0, 0, 0, 0], [0, 0, -1.0, 0], [0, 1.0, 0, 0]]
TO_X = [[0, 0, 1.0, 0], [0, 1.0, 0, 0], [-1.0, 0, 0, 0]]     # 제 축 z → 이 파일 +x
FL, FR = N.FRAMES
OY, S, TH, T = N.OY, N.STUD, 8.0, N.T
BY, BZ = N.BLK_AX
DY, DZ = N.DRUM
TY, TZ = N.TIE


def _on_x(m, x0, y, z):
    """제 축 z, 0~T 인 도르래 입체를 x0 부터 이 파일 x 방향 축 (y, z) 에 → 단계 좌표"""
    return m.transform(TO_X).translate((x0, y, z)).transform(I2S)


def _edge_x(a, b):
    return abs(a[0] - b[0]) < 1e-3


PRINTS = {
    'bp': dict(dat='mm507-007-bevel-pulley.dat', title='MM507 007 Bevel Gear B + Pulley F1 (printed)', stl='007-bevel-pulley.stl',
               label='빗면 기어 B + 속 빈 축 + 풀리 F1 한 몸', icon='lego/print-007-bevel-pulley.svg', make=lambda: mesh_of(N.gear_B().transform(I2S))),
    'loose': dict(dat='mm507-007-060-pulley-loose.dat', title='MM507 007 060 Loose Big Pulley (printed)', stl='060-pulley-loose.stl',
                  label='60번의 헐거운 큰 풀리', icon='lego/print-060-pulley-loose.svg',
                  make=lambda: mesh_of(_on_x(N60.loose_pulley(), N.X_L[0], OY, 0.0)), edge=_edge_x),
    'big': dict(dat='mm507-007-901-pulley-big.dat', title='MM507 007 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                label='901 큰 도르래', icon='lego/print-901-pulley-big.svg',
                make=lambda: mesh_of(_on_x(CM.pulley('big'), N.X_F2[0], OY, 0.0)), edge=_edge_x),
    'small': dict(dat='mm507-007-901-pulley-small.dat', title='MM507 007 901 Small Pulley (printed)', stl='901-pulley-small.stl',
                  label='901 작은 도르래', icon='lego/print-901-pulley-small.svg',
                  make=lambda: mesh_of(_on_x(CM.pulley('small'), N.X_F1[0], DY, DZ)), edge=_edge_x),
}
MESH = [('gear20_bevel', 'gear20_bevel'), ('gear20_bevel', 'bp')]


def leg_pins(k):
    F = (FL, FR)[k]
    out = '+x' if k == 0 else '+x'        # L 틀: 반이 안쪽(+x, 다리 쪽), R 틀: 반이 바깥(+x, 다리 쪽)
    return [L.pin_at(F, e, n, out) for e in ('아랫변', '윗변') for n in (1, 5)]


def legs(k):
    x0, x1 = (N.LEG_XL, N.LEG_XR)[k]
    x = (x0 + x1) / 2
    return [L.beam('beam7', W((x, 0.0, z)), W((x, 6 * S, z)), hole='x') for z in N.LEG_Z]


def on_x(key, x, y, z):
    return L.along(key, W((x, y, z)), '+x')


XB = sum(N.X_F1) / 2          # 벨트가 걸린 홈(F1) x
STEPS = [
    dict(text='5×7 틀(검정)을 7구멍 변이 앞뒤로 눕게(5구멍 변이 세로) 세워요(왼쪽 = L 틀). 윗변·아랫변 구멍은 앞에서 1~7번이고, 홀수 번만 틀 면을 좌우로 뚫은 구멍이에요. '
              '아랫변·윗변 1번과 5번에 핀(검정) 넷을 바깥에서 꽂아 반이 안쪽(오른쪽)으로 나오게 해요.',
         add=[L.frame(FL)] + leg_pins(0)),
    dict(text='7칸 빔(하늘색) 두 개를 다리로 세워 다리의 3번·7번 구멍(아래에서 셈)을 핀에 끼워요. 다리 아래 끝이 책상에 닿아요.',
         add=legs(0)),
    dict(text='R 틀을 L 틀에서 7칸(56 mm) 떨어지게 똑같이 세우고, 아랫변·윗변 1번과 5번에 핀 넷을 안에서 꽂아 반이 바깥(오른쪽)으로 나오게 해요.',
         add=[L.frame(FR)] + leg_pins(1)),
    dict(text='R 틀 바깥 면에 7칸 빔 다리 둘을 핀에 끼워 세워요(R 틀 안쪽은 풀리가 돌 자리라 다리를 바깥에 달아요).',
         add=legs(1)),
    dict(text='12칸 축(빨강)을 두 틀의 아랫변 3번에 꿰어 틀을 이어요. 틀 사이에 부시(연회색) 7개, 틀 바깥에 반 부시(노랑)를 하나씩 끼워요.',
         add=[L.span('axle12', W((N.TIE_X[0], TY, TZ)), W((N.TIE_X[1], TY, TZ)))] +
             [on_x('bush', -12 + 8 * k, TY, TZ) for k in range(7)] + [on_x('half_bush', x, TY, TZ) for x in (-26, 50)]),
    dict(text='아래 통: 11칸 축(노랑)을 R 틀 뒤 다리 4번에 바깥에서 꿰면서 부시(R 틀 가운데 빈 곳) → 901 작은 도르래 3개 → 부시 3개 → L 틀 뒤 다리 4번 → '
              '반 부시(L 틀 빈 곳) 순으로 끼워요.',
         add=[L.span('axle11', W((N.DRUM_X[0], DY, DZ)), W((N.DRUM_X[1], DY, DZ))), on_x('bush', N.X_F2[1] + 4, DY, DZ),
              printed('small'), printed('small', shift=(T, 0, 0)), printed('small', shift=(2 * T, 0, 0))] +
             [on_x('bush', x, DY, DZ) for x in (-4, 4, 12)] + [on_x('half_bush', N.FL_IN - 2, DY, DZ)]),
    dict(text='아래 통 축 오른쪽 끝(R 틀 다리 바깥)에 2칸 빔(하늘색) 십자 구멍을 끼워 손잡이로 쓰고, 둥근 구멍에 3칸 핀(파랑)을 바깥으로 꽂아요.',
         add=[L.beam('beam2', W((N.LEG_XR[1] + 4, DY, DZ)), W((N.LEG_XR[1] + 4, DY + S, DZ)), hole='x'), on_x('pin3', N.LEG_XR[1] + 12, DY + S, DZ)]),
    dict(text='축 a: 11칸 축(노랑)을 반 부시 → L 틀 윗변 3번 → 반 부시 → 20이 빗면 기어 A(황갈색, 이가 오른쪽) → 빗면 기어 B + 풀리 F1(이가 왼쪽) 순으로 꿰어요.',
         add=[L.span('axle11', W((N.AXA_X[0], OY, 0.0)), W((N.AXA_X[1], OY, 0.0))), on_x('half_bush', -26, OY, 0.0), on_x('half_bush', -14, OY, 0.0),
              L.along('gear20_bevel', W((-N.LEGO_BACK + 2.8, OY, 0.0)), '+x'), printed('bp')]),
    dict(text='이어서 60번의 헐거운 풀리 L → 901 큰 도르래 F2 를 끼우고, 축 끝을 R 틀 윗변 3번에 꿰어 바깥에 반 부시를 끼워요. 세 풀리의 홈이 아래 통의 세 홈과 한 줄로 서요.',
         add=[printed('loose'), printed('big'), on_x('half_bush', 50, OY, 0.0)]),
    dict(text='C 받침: 4칸 축(검정)을 L 틀 가운데 빈 곳에서 L 틀 뒤 다리 6번 → 반 부시(노랑) → 직각 이음(빨강, 십자 구멍이 아래) → 반 부시 순으로 꿰어요. '
              '(그림은 뒤에서 본 모습)',
         add=[L.span('axle4', W((N.BLK_X[0], BY, BZ)), W((N.BLK_X[1], BY, BZ))), on_x('half_bush', -6, BY, BZ), on_x('half_bush', 6, BY, BZ),
              L.place('perp_red22', W((0.0, OY, BZ)), z_to='+y', y_to='+z')], view=BACK),
    dict(text='L 틀 가운데 빈 곳에서 2칸 빔(하늘색) 십자 구멍을 4칸 축 끝에 끼우고, 둥근 구멍을 핀(검정)으로 뒤 다리 5번에 붙여요. 이제 C 받침 축이 돌지 않아요. '
              '(그림은 왼쪽 뒤에서 본 모습)',
         add=[L.beam('beam2', W((N.FL_IN - 4, BY, BZ)), W((N.FL_IN - 4, N.LOCK_PIN[0], BZ)), hole='x'), on_x('pin', N.FL_IN, *N.LOCK_PIN)],
         view=dict(az=-118, el=22, zoom=1.2)),
    dict(text='C: 3칸 축(노랑)을 직각 이음 위 둥근 구멍에 뒤에서 앞으로 꿰고, 20이 빗면 기어 C(황갈색, 이가 앞)를 끼워 A·B 와 물리게 밀어요. (그림은 뒤 위에서 내려다본 모습)',
         add=[L.span('axle3', W((0.0, OY, -(N.RC - N.FACE_L) * N.math.cos(N.DL) - 3 * S)), W((0.0, OY, -(N.RC - N.FACE_L) * N.math.cos(N.DL)))),
              L.along('gear20_bevel', W((0.0, OY, -N.LEGO_BACK + 2.8)), '-y')], view=dict(az=150, el=58, zoom=1.2)),
    dict(text='3칸 축 뒤 끝에 반 부시(노랑) → 2칸 빔(하늘색) 표시를 끼우고, 둥근 구멍에 3칸 핀(파랑)을 뒤로 꽂아요. C 가 도는 쪽을 이 표시로 봐요. (그림은 뒤에서 본 모습)',
         add=[L.along('half_bush', W((0.0, OY, BZ - 6)), '+y'), L.beam('beam2', W((0.0, OY, BZ - 12)), W((S, OY, BZ - 12)), hole='y'),
              L.along('pin3', W((S, OY, BZ - 20)), '+y')], view=BACK),
    dict(text='노랑 고무줄을 아래 통 왼쪽 홈과 풀리 F1 에 걸어요. 손잡이를 돌리면 F1 → B → C 가 돌아요. 고무줄을 L · F2 홈으로 옮겨 걸어 C 가 멈추고 거꾸로 도는 것을 봐요.',
         add=[L.band('band_yellow', [(W((XB, DY, DZ)), CM.PUL_R['small'] - CM.PUL_DEPTH), (W((XB, OY, 0.0)), CM.PUL_R['big'] - CM.PUL_DEPTH)],
                     normal='x')]),
]

AFTER = [N.GUIDE['steps'][-1]]
