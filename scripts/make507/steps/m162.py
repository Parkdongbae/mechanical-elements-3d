# -*- coding: utf-8 -*-
"""162 물레방아 조속기 1 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
162 는 053 양방향 이중 클러치의 짜임(부품·자리)을 그대로 빌린다: 053 의 「가로축 표시」가 스핀들 손잡이, 053 의 「C 손잡이」가 수문 표시.
치수·자리는 items/n053.py 를 그대로 읽어 쓴다(053 파일은 고치지 않음). 번호 파일 좌표(x 오른쪽, y 위, z 앞) → 단계 좌표(x, y 뒤, z 위) = (x, −z, y) — N.W.

설계(n053): 5×7 틀 둘을 7구멍 변이 앞뒤로 눕게 세우고(가로축 = 윗변 3번), 틀 안쪽 면마다 7칸 빔 다리 둘을 핀으로 단다.
앞 다리 4·5번 = 미끄럼판 축(4칸), 뒤 다리 6번 = C 받침 축(5칸, 직각 이음), 오른쪽 뒤 다리 5번 = 받침 축 멈춤 2칸 빔의 핀."""
import ldraw as L
from ldraw import printed, mesh_of

import n053 as N
import n162 as N162

NO = 162
VIEW = dict(az=36, el=26)
BACK = dict(az=212, el=24)        # 뒤에서(C 쪽)

W = N.W
I2S = [[1.0, 0, 0, 0], [0, 0, -1.0, 0], [0, 1.0, 0, 0]]     # 번호 파일 좌표 입체 → 단계 좌표
FL, FR = N.FRAMES
OY, FI, TH, S = N.OY, N.FR_IN, 8.0, N.STUD
BY, BZ = N.BLK_AX


def _edge_axis(k):
    """돌린 면(기어·클러치)의 잔 모서리는 빼고, 축 방향(k)으로 같은 높이인 테두리만 선으로"""
    return lambda a, b: abs(a[k] - b[k]) < 1e-3


PRINTS = {
    'gear': dict(dat='mm507-162-053-loose-bevel.dat', title='MM507 162 053 Loose Bevel Gear 20T (printed)', stl='053-loose-bevel.stl',
                 label='53번의 헛도는 빗면 기어', icon='lego/print-053-loose-bevel.svg', make=lambda: mesh_of(N.gear_A().transform(I2S))),
    'clutch': dict(dat='mm507-162-053-double-clutch.dat', title='MM507 162 053 Small Double Clutch (printed)', stl='053-double-clutch.stl',
                   label='53번의 작은 이중 클러치', icon='lego/print-053-double-clutch.svg', make=lambda: mesh_of(N.clutch_world(0.0).transform(I2S)),
                   edge=_edge_axis(0)),
    'slider': dict(dat='mm507-162-053-shift-slider.dat', title='MM507 162 053 Clutch Shift Slider (printed)', stl='053-shift-slider.stl',
                   label='53번의 클러치 미끄럼판', icon='lego/print-053-shift-slider.svg', make=lambda: mesh_of(N.slider_world(0.0).transform(I2S))),
}
MESH = [('gear20_bevel', 'gear')]


def side(s):
    return FL if s < 0 else FR


def leg_pins(s):
    """틀 s 의 다리 핀 넷 — 반이 틀 안쪽(다리 쪽)으로 나옴"""
    out = '+x' if s < 0 else '-x'
    return [L.pin_at(side(s), e, n, out) for e in ('아랫변', '윗변') for n in (1, 5)]


def legs(s):
    x = s * (N.LEG_X[0] + N.LEG_X[1]) / 2
    return [L.beam('beam7', W((x, 0.0, z)), W((x, 6 * S, z)), hole='x') for z in N.LEG_Z]


def on_x(key, x, y, z):
    return L.along(key, W((x, y, z)), '+x')


def tie(y, z):
    return ([L.span('axle7', W((N.TIE_X[0], y, z)), W((N.TIE_X[1], y, z)))] +
            [on_x('bush', x, y, z) for x in (-12, -4, 4, 12)] + [on_x('half_bush', s * 26, y, z) for s in (-1, 1)])


STEPS = [
    dict(text='5×7 틀(검정)을 7구멍 변이 앞뒤로 눕게(5구멍 변이 세로) 세워요. 윗변·아랫변 구멍은 앞에서 1~7번이고, 홀수 번만 틀 면을 좌우로 뚫은 구멍이에요. '
              '이 틀이 왼쪽 틀이에요. 아랫변·윗변 1번과 5번에 핀(검정) 넷을 바깥에서 꽂아 반이 안쪽(오른쪽)으로 나오게 해요.',
         add=[L.frame(FL)] + leg_pins(-1)),
    dict(text='7칸 빔(하늘색) 두 개를 다리로 세워요. 다리 구멍은 아래에서 1~7번이에요. 다리의 3번·7번 구멍을 앞(1번)과 뒤(5번)의 핀에 끼우면 다리 아래 끝이 책상에 닿아요.',
         add=legs(-1)),
    dict(text='4칸 축(검정) 두 개를 앞 다리 4번·5번 구멍에 안쪽에서 꽂고, 클러치 미끄럼판을 손잡이가 앞, 갈래가 뒤로 가게 두 축에 끼워요.',
         add=[L.span('axle4', W((N.SLA_X[0], y, z)), W((N.SLA_X[1], y, z))) for y, z in N.SL_AX] + [printed('slider')]),
    dict(text='오른쪽 틀도 똑같이 세워 핀 넷을 꽂고(반이 왼쪽으로) 7칸 빔 다리 둘을 달아요. 앞 다리 4번·5번 구멍이 4칸 축 끝에 끼워지게 두 틀을 4칸(32 mm) 사이로 마주 대요.',
         add=[L.frame(FR)] + leg_pins(1) + legs(1)),
    dict(text='7칸 축(노랑) 두 개를 두 틀의 아랫변 3번·7번에 꿰어 틀을 이어요. 틀 사이에 부시(연회색) 4개씩, 틀 바깥에 반 부시(노랑)를 하나씩 끼워요.',
         add=tie(*N.TIE_AX[0]) + tie(*N.TIE_AX[1])),
    dict(text='C 받침: 5칸 축(연회색)을 오른쪽 틀 가운데 빈 곳에서 오른쪽 뒤 다리 6번 → 반 부시(노랑) → 직각 이음(빨강, 길이가 위아래로) → 반 부시 → 왼쪽 뒤 다리 6번으로 꿰어요. '
              '직각 이음의 십자 구멍이 아래, 둥근 구멍 둘이 위로 가요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle5', W((N.BLK_X[0], BY, BZ)), W((N.BLK_X[1], BY, BZ))), on_x('half_bush', -6, BY, BZ), on_x('half_bush', 6, BY, BZ),
              L.place('perp_red22', W((0.0, OY, BZ)), z_to='+y', y_to='+z')], view=BACK),
    dict(text='오른쪽 틀 가운데 빈 곳에서 2칸 빔(하늘색)의 십자 구멍을 5칸 축 끝에 끼우고, 둥근 구멍에 핀(검정)을 꽂아 뒤 다리 5번에 붙여요. 이제 C 받침 축이 돌지 않아요. '
              '(그림은 오른쪽 뒤에서 본 모습)',
         add=[L.beam('beam2', W((FI + 4, BY, BZ)), W((FI + 4, N.LOCK_PIN[0], BZ)), hole='x'), on_x('pin', FI, *N.LOCK_PIN)], view=dict(az=118, el=22, zoom=1.2)),
    dict(text='스핀들(가로축): 8칸 축(검정)을 왼쪽 틀 윗변 3번 → 헛도는 빗면 기어 A(이가 오른쪽) → 작은 이중 클러치(미끄럼판 갈래가 V 홈에 들어가게) → 헛도는 빗면 기어 B(이가 왼쪽) → '
              '오른쪽 틀 윗변 3번 순으로 꿰고, 왼쪽 끝에 반 부시(노랑)를 끼워요. A·B 의 뒤 받침이 틀 안쪽 면에 닿아요.',
         add=[L.span('axle8', W((-28.0, OY, 0.0)), W((36.0, OY, 0.0))), on_x('half_bush', -26, OY, 0.0),
              printed('gear'), printed('clutch'), printed('gear', turn_to=('z', 180), about=W((0.0, OY, 0.0)))]),
    dict(text='가로축(이것이 책의 스핀들) 오른쪽 끝(틀 바깥)에 2칸 빔(하늘색) 십자 구멍을 끼우고, 둥근 구멍에 3칸 핀(파랑)을 바깥으로 꽂아 손잡이로 써요.',
         add=[L.beam('beam2', W((FI + TH + 4, OY, 0.0)), W((FI + TH + 4, OY + S, 0.0)), hole='x'), on_x('pin3', FI + TH + 12, OY + S, 0.0)]),
    dict(text='C(수문 축): 3칸 축(노랑)을 직각 이음 위 둥근 구멍에 뒤에서 앞으로 꿰고, 앞으로 나온 끝에 20이 빗면 기어(황갈색, 이가 앞)를 끼워 A·B 둘 다와 물리게 밀어요. '
              '(그림은 뒤 위에서 내려다본 모습)',
         add=[L.span('axle3', W((0.0, OY, N.C_AX_Z[1])), W((0.0, OY, N.C_AX_Z[0]))),
              L.along('gear20_bevel', W((0.0, OY, -N.LEGO_BACK + 2.8)), '-y')], view=dict(az=150, el=58, zoom=1.2)),
    dict(text='3칸 축 뒤 끝에 반 부시(노랑) → 2칸 빔(하늘색)을 끼우고 둥근 구멍에 3칸 핀(파랑)을 뒤로 꽂아 「수문」 표시로 써요. 스핀들 손잡이를 늘 같은 쪽으로 돌리면서 '
              '미끄럼판을 왼쪽(빨라졌다)·가운데(알맞다)·오른쪽(느려졌다)으로 밀면 수문 표시가 올림·멈춤·내림으로 돌아요. (그림은 뒤에서 본 모습)',
         add=[L.along('half_bush', W((0.0, OY, BZ - 6)), '+y'), L.beam('beam2', W((0.0, OY, BZ - 12)), W((S, OY, BZ - 12)), hole='y'),
              L.along('pin3', W((S, OY, BZ - 20)), '+y')], view=BACK),
]

AFTER = [N162.GUIDE['steps'][-1]]
