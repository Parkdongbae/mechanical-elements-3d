# -*- coding: utf-8 -*-
"""087 스스로 뒤집히는 운동 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n087.py 를 그대로 읽고, 053 에서 빌린 부품(헛도는 빗면 기어 · 작은 이중 클러치 · 클러치 미끄럼판)의 자리는 items/n053.py 의 것을 쓴다.
번호 파일 좌표(x 오른쪽, y 위, z 앞) → 단계 좌표(x, y 뒤, z 위) = (x, −z, y) — N.W.

설계(n087): 053 의 틀 짜임(7구멍 변이 앞뒤로 눕게 세운 5×7 틀 둘 + 7칸 빔 다리 넷)에 앞판을 단다.
앞 다리를 다는 핀 가운데 셋(왼쪽 틀 아랫변·윗변 1번, 오른쪽 틀 아랫변 1번)을 3칸 핀으로 바꿔 틀 밖으로 나온 한 칸에 앞판 귀를 끼운다.
그림 자세: F 가 오른쪽에 쉬고(클러치가 B 에 물림, 미끄럼판 +2.2), 스터드는 E 각 205°."""
import math

import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n053 as N53
import n087 as N

NO = 87
VIEW = dict(az=36, el=26)
BACK = dict(az=212, el=24)
FRONT = dict(az=20, el=18)

W = N.W
I2S = [[1.0, 0, 0, 0], [0, 0, -1.0, 0], [0, 1.0, 0, 0]]
FL, FR = N.FRAMES
OY, FI, FO, S = N.OY, N.FR_IN, N.FR_OUT, N.STUD
BY, BZ = N.BLK_AX
PHI = N.phi_rest()
PSI = N.psi_of_phi(PHI)
EPS = 205.0
SS = N.SL_STOP                       # 미끄럼판 자리(B 에 물림)


def _layer(g, z):
    return CM.prism(g, z[0], z[1]).transform(I2S)


def _e3d():
    return CM.prism(N.e_world(EPS), *N.L2) + CM.prism(N.stud_world(EPS), N.L2[1] - 0.01, N.L2[1] + N.STUD_LEN)


def _edge_axis(k):
    return lambda a, b: abs(a[k] - b[k]) < 1e-3


PRINTS = {
    'gear': dict(dat='mm507-087-053-loose-bevel.dat', title='MM507 087 053 Loose Bevel Gear 20T (printed)', stl='053-loose-bevel.stl',
                 label='53번의 헛도는 빗면 기어', icon='lego/print-053-loose-bevel.svg', make=lambda: mesh_of(N53.gear_A().transform(I2S))),
    'clutch': dict(dat='mm507-087-053-double-clutch.dat', title='MM507 087 053 Small Double Clutch (printed)', stl='053-double-clutch.stl',
                   label='53번의 작은 이중 클러치', icon='lego/print-053-double-clutch.svg', make=lambda: mesh_of(N53.clutch_world(SS).transform(I2S)),
                   edge=_edge_axis(0)),
    'slider': dict(dat='mm507-087-053-shift-slider.dat', title='MM507 087 053 Clutch Shift Slider (printed)', stl='053-shift-slider.stl',
                   label='53번의 클러치 미끄럼판', icon='lego/print-053-shift-slider.svg', make=lambda: mesh_of(N53.slider_world(SS).transform(I2S))),
    'plate': dict(dat='mm507-087-front-plate.dat', title='MM507 087 Front Plate (printed)', stl='087-front-plate.stl',
                  label='앞판(귀 둘, F·G·E 축 구멍)', icon='lego/print-087-front-plate.svg', make=lambda: mesh_of(N.plate_world().transform(I2S))),
    'flow': dict(dat='mm507-087-lever-f-window.dat', title='MM507 087 Lever F Window (printed)', stl='087-lever-f-window.stl',
                 label='추 지레 F 아래 조각(손잡이 창)', icon='lego/print-087-lever-f-window.svg', make=lambda: mesh_of(_layer(N.f_low_world(PHI), N.L1))),
    'ftop': dict(dat='mm507-087-lever-f-weights.dat', title='MM507 087 Lever F Weights (printed)', stl='087-lever-f-weights.stl',
                 label='추 지레 F 위 조각(추 걸이)', icon='lego/print-087-lever-f-weights.svg', make=lambda: mesh_of(_layer(N.f_top_world(PHI), N.L4))),
    'g': dict(dat='mm507-087-lever-g.dat', title='MM507 087 Lever G (printed)', stl='087-lever-g.stl',
              label='지레 G(스터드가 미는 위 팔)', icon='lego/print-087-lever-g.svg', make=lambda: mesh_of(_layer(N.g_world(PSI), N.L3))),
    'e': dict(dat='mm507-087-wheel-e.dat', title='MM507 087 Wheel E (printed)', stl='087-wheel-e.stl',
              label='바퀴 E(스터드 달림)', icon='lego/print-087-wheel-e.svg', make=lambda: mesh_of(_e3d().transform(I2S)), edge=_edge_axis(1)),
}
MESH = [('gear20_bevel', 'gear'), ('g12a', 'g12e')]


def side(s):
    return FL if s < 0 else FR


def leg_pins(s):
    """다리 핀 넷: 앞판 귀가 걸리는 자리는 3칸 핀(틀 가운데에 놓여 다리 쪽·귀 쪽으로 한 칸씩 나옴), 나머지는 핀(반이 안쪽으로)"""
    out = '+x' if s < 0 else '-x'
    pins = N.PIN_R if s > 0 else N.PIN_L
    res = []
    for e, y in (('아랫변', N.ROW_Y[0]), ('윗변', N.ROW_Y[1])):
        for n, z in ((1, N.LEG_Z[0]), (5, N.LEG_Z[1])):
            if (y, z) in pins:
                res.append(L.pin_at(side(s), e, n, out, key='pin3', depth=0.0))
            else:
                res.append(L.pin_at(side(s), e, n, out))
    return res


def legs(s):
    x = s * (N.LEG_X[0] + N.LEG_X[1]) / 2
    return [L.beam('beam7', W((x, 0.0, z)), W((x, 6 * S, z)), hole='x') for z in N.LEG_Z]


def on_x(key, x, y, z):
    return L.along(key, W((x, y, z)), '+x')


def on_z(key, x, y, z):
    return L.along(key, W((x, y, z)), '+y')


def hook_xy(k):
    hx, hy = N.HOOK[k]
    c, s = math.cos(math.radians(PHI)), math.sin(math.radians(PHI))
    return (N.PF[0] + hx * c + hy * s, N.PF[1] - hx * s + hy * c)


ZE = N.E_AX_Z
ZG = N.G_AX_Z
ZF = N.F_AX_Z
pf, pw = N.pin_f(PHI), N.pin_w(PSI)
ZROD = sum(N.L2) / 2

STEPS = [
    dict(text='053 처럼 5×7 틀(검정)을 7구멍 변이 앞뒤로 눕게 세워요(왼쪽 틀). 윗변·아랫변 구멍은 앞에서 1~7번이고 홀수 번만 틀 면을 좌우로 뚫어요. '
              '앞(1번) 위아래 모서리에는 3칸 핀(파랑)을 한가운데까지 꽂아 안팎으로 한 칸씩 나오게 하고, 뒤(5번) 위아래에는 핀(검정)을 반이 안쪽으로 나오게 꽂아요.',
         add=[L.frame(FL)] + leg_pins(-1)),
    dict(text='7칸 빔(하늘색) 두 개를 다리로 세워 다리의 3번·7번 구멍(아래에서 셈)을 안쪽으로 나온 핀에 끼워요. 다리 아래 끝이 책상에 닿아요.',
         add=legs(-1)),
    dict(text='4칸 축(검정) 두 개를 앞 다리 4번·5번 구멍에 안쪽에서 꽂고, 53번의 클러치 미끄럼판을 손잡이가 앞, 갈래가 뒤로 가게 끼워요.',
         add=[L.span('axle4', W((-FI, y, z)), W((FI, y, z))) for y, z in N.SL_AX] + [printed('slider')]),
    dict(text='오른쪽 틀도 세워 아랫변 1번에 3칸 핀(가운데까지), 윗변 1번과 아랫변·윗변 5번에 핀을 꽂고 다리 둘을 달아요. '
              '앞 다리 4·5번이 4칸 축 끝에 끼워지게 두 틀을 4칸(32 mm) 사이로 마주 대요.',
         add=[L.frame(FR)] + leg_pins(1) + legs(1)),
    dict(text='7칸 축(노랑)을 두 틀 아랫변 7번(맨 뒤)에 꿰어 틀을 이어요. 틀 사이에 부시(연회색) 4개, 바깥에 반 부시(노랑)를 하나씩 끼워요.',
         add=[L.span('axle7', W((-28.0, *N.TIE_AX[0])), W((28.0, *N.TIE_AX[0])))] +
             [on_x('bush', x, *N.TIE_AX[0]) for x in (-12, -4, 4, 12)] + [on_x('half_bush', s * 26, *N.TIE_AX[0]) for s in (-1, 1)]),
    dict(text='C 받침: 5칸 축(연회색)을 오른쪽 틀 가운데 빈 곳에서 오른쪽 뒤 다리 6번 → 반 부시 → 직각 이음(빨강, 십자 구멍이 아래) → 반 부시 → 왼쪽 뒤 다리 6번으로 꿰어요. '
              '(그림은 뒤에서 본 모습)',
         add=[L.span('axle5', W((-FI, BY, BZ)), W((FI + S, BY, BZ))), on_x('half_bush', -6, BY, BZ), on_x('half_bush', 6, BY, BZ),
              L.place('perp_red22', W((0.0, OY, BZ)), z_to='+y', y_to='+z')], view=BACK),
    dict(text='오른쪽 틀 가운데 빈 곳에서 2칸 빔(하늘색) 십자 구멍을 5칸 축 끝에 끼우고, 둥근 구멍을 핀(검정)으로 뒤 다리 5번에 붙여요. (그림은 오른쪽 뒤에서 본 모습)',
         add=[L.beam('beam2', W((FI + 4, BY, BZ)), W((FI + 4, N.LOCK_PIN[0], BZ)), hole='x'), on_x('pin', FI, *N.LOCK_PIN)],
         view=dict(az=118, el=22, zoom=1.2)),
    dict(text='가로축: 7칸 축(노랑)을 왼쪽 틀 윗변 3번 → 53번의 헛도는 빗면 기어 A(이가 오른쪽) → 작은 이중 클러치(갈래가 V 홈에) → 헛도는 빗면 기어 B(이가 왼쪽) → '
              '오른쪽 틀 윗변 3번 순으로 꿰고, 왼쪽 끝에 반 부시(노랑)를 끼워요.',
         add=[L.span('axle7', W((-28.0, OY, 0.0)), W((28.0, OY, 0.0))), on_x('half_bush', -26, OY, 0.0),
              printed('gear'), printed('clutch'), printed('gear', turn_to=('z', 180), about=W((0.0, OY, 0.0)))]),
    dict(text='오른쪽 틀 밖으로 나온 가로축 끝에 12이 빗면 기어(황갈색)를 이가 오른쪽을 보게 끼워 틀에 바짝 붙여요.',
         add=[L.tag(L.along('gear12_bevel', W((FO + 1.2, OY, 0.0)), '+x'), 'g12a')], view=dict(az=40, el=26, zoom=1.3)),
    dict(text='C: 3칸 축(노랑)을 직각 이음 위 둥근 구멍에 뒤에서 앞으로 꿰고 20이 빗면 기어(황갈색, 이가 앞)를 A·B 둘 다와 물리게 끼워요. (그림은 뒤 위에서 내려다본 모습)',
         add=[L.span('axle3', W((0.0, OY, N53.C_AX_Z[1])), W((0.0, OY, N53.C_AX_Z[0]))),
              L.along('gear20_bevel', W((0.0, OY, -N53.LEGO_BACK + 2.8)), '-y')], view=dict(az=150, el=58, zoom=1.2)),
    dict(text='3칸 축 뒤 끝에 반 부시(노랑) → 2칸 빔(하늘색) 손잡이를 끼우고 둥근 구멍에 3칸 핀(파랑)을 뒤로 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.along('half_bush', W((0.0, OY, BZ - 6)), '+y'), L.beam('beam2', W((0.0, OY, BZ - 12)), W((S, OY, BZ - 12)), hole='y'),
              L.along('pin3', W((S, OY, BZ - 20)), '+y')], view=BACK),
    dict(text='앞판: 귀 둘을 틀 바깥 면에 대고, 틀 밖으로 나온 3칸 핀 끝 셋(왼쪽 아랫변·윗변 1번, 오른쪽 아랫변 1번)을 귀 구멍에 끼워요. '
              '미끄럼판 손잡이가 앞판 가운데 빈 곳으로 나와요.',
         add=[printed('plate')]),
    dict(text='바퀴 E: 5칸 축(연회색) 앞 끝에 바퀴 E 를 스터드가 앞으로 오게 끼우고, 그 뒤에 부시(연회색)를 끼워 앞판 오른쪽 위 구멍에 앞에서 꿰어요.',
         add=[L.span('axle5', W((N.EC[0], N.EC[1], ZE[0])), W((N.EC[0], N.EC[1], ZE[1]))), printed('e'),
              on_z('bush', N.EC[0], N.EC[1], (N.PL_Z1 + N.L2[0]) / 2)], view=FRONT),
    dict(text='앞판 뒤로 나온 E 축에 반 부시(노랑) → 부시(연회색) → 12이 빗면 기어(황갈색, 이가 뒤)를 끼워 가로축 끝의 12이 빗면 기어와 물리게 해요. '
              '(그림은 오른쪽 위에서 본 모습)',
         add=[on_z('half_bush', N.EC[0], N.EC[1], N.PL_Z0 - 0.4 - 2), on_z('bush', N.EC[0], N.EC[1], N.PL_Z0 - 0.4 - 8),
              L.tag(L.along('gear12_bevel', W((N.EC[0], N.EC[1], N.B12_BACK - 1.2)), '+y'), 'g12e')], view=dict(az=95, el=40, zoom=1.4)),
    dict(text='G: 5칸 축(연회색)을 앞판 오른쪽 가운데 구멍에 앞에서 꿰어 뒤 끝이 귀에 닿게 하고, 부시 2개 → 지레 G(위 팔이 E 쪽, 아래 핀 구멍이 왼쪽 아래) → 부시를 끼워요.',
         add=[L.span('axle5', W((N.PG[0], N.PG[1], ZG[0])), W((N.PG[0], N.PG[1], ZG[1]))),
              on_z('bush', N.PG[0], N.PG[1], N.PL_Z1 + 4), on_z('bush', N.PG[0], N.PG[1], N.PL_Z1 + 12), printed('g'),
              on_z('bush', N.PG[0], N.PG[1], N.L3[1] + 4)], view=FRONT),
    dict(text='F: 6칸 축(빨강)을 앞판 아래 가운데 구멍에 뒤에서 꿰고(뒤 끝에 반 부시), 앞으로 나온 축에 F 아래 조각을 창이 미끄럼판 손잡이를 둘러싸게 끼워요.',
         add=[L.span('axle6', W((N.PF[0], N.PF[1], ZF[0])), W((N.PF[0], N.PF[1], ZF[1]))), on_z('half_bush', N.PF[0], N.PF[1], N.PL_Z0 - 2),
              printed('flow')], view=FRONT),
    dict(text='F 축에 부시 2개 → F 위 조각(F 아래 조각과 같은 쪽으로 서게) → 반 부시(노랑)를 끼워요.',
         add=[on_z('bush', N.PF[0], N.PF[1], N.L1[1] + 4), on_z('bush', N.PF[0], N.PF[1], N.L1[1] + 12), printed('ftop'),
              on_z('half_bush', N.PF[0], N.PF[1], N.L4[1] + 2)], view=FRONT),
    dict(text='연결 막대: 5칸 빔(자홍) 1번 구멍을 F 아래 조각의 핀 구멍에, 5번 구멍을 G 아래 핀 구멍에 마찰 없는 핀(연회색)으로 이어요(막대는 F 아래 조각과 G 사이 층).',
         add=[L.beam('beam5', W((pf[0], pf[1], ZROD)), W((pw[0], pw[1], ZROD)), hole='y'),
              on_z('pin_free', pf[0], pf[1], (N.L1[1] + N.L2[0]) / 2), on_z('pin_free', pw[0], pw[1], (N.L2[1] + N.L3[0]) / 2)],
         view=dict(az=20, el=18, zoom=1.2)),
    dict(text='F 위 조각의 두 십자 구멍에 4칸 축(검정)을 앞으로 꽂고, 50 g 고리 추를 하나씩 걸어 반 부시(노랑)로 막아요(추는 그림에 없음). '
              'C 손잡이를 앞에서 보아 반시계(뒤에서 보면 시계)로만 돌려요.',
         add=[L.span('axle4', W((*hook_xy(k), N.L4[0])), W((*hook_xy(k), N.L4[0] + 4 * S))) for k in (0, 1)] +
             [on_z('half_bush', *hook_xy(k), N.L4[0] + 4 * S - 2) for k in (0, 1)], view=FRONT),
]

AFTER = [N.GUIDE['steps'][-1]]
