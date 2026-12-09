# -*- coding: utf-8 -*-
"""062 가변 두 단 속도 — 그림으로 보는 조립 단계. 치수·자리는 items/n062.py 를 그대로 읽는다.

좌표: x 오른쪽, y 뒤(앞 틀 안쪽 면 0), z 위(아랫변 구멍 줄 0). 두 11×15 틀은 짧은 변이 아래로 서고(구멍 축 y, y −8~0 과 44~52),
아래 축 = 왼변 7번(z 48, 앞 5칸 축 + 뒤 4칸 축), 위 축 = 왼변 13번(z 96, 11칸 축). 그림은 큰 벨트를 M 에, 작은 벨트를 열린 것으로 건 자세."""
import ldraw as L
from ldraw import printed, mesh_of

import common as CM
import n062 as N

NO = 62
VIEW = dict(az=35, el=24)

F, FB = N.FRAME, N.FRAME_B
ZL, ZU = N.LOW[1], N.UP[1]
HB, FT, GAP, ST = N.HB, N.FT, N.GAP, N.STUD
MESH = [('A', 'P'), ('C', 'P')]


def _edge(a, b):
    """도르래는 축(y)에 수직인 면의 테두리 원만"""
    return abs(a[1] - b[1]) < 1e-3


PRINTS = {
    'loose': dict(dat='mm507-062-060-pulley-loose.dat', title='MM507 060 Loose Big Pulley (printed, for 062)', stl='060-pulley-loose.stl',
                  label='헐거운 큰 풀리(060 빌림)', icon='lego/print-060-pulley-loose.svg',
                  make=lambda: mesh_of(N.pulley_at('loose', ZL, N.Z_L)), edge=_edge),
    'big': dict(dat='mm507-062-901-pulley-big.dat', title='MM507 062 901 Big Pulley (printed)', stl='901-pulley-big.stl',
                label='901 큰 도르래', icon='lego/print-901-pulley-big.svg',
                make=lambda: mesh_of(N.pulley_at('big', ZL, N.Z_M)), edge=_edge),
    'small': dict(dat='mm507-062-901-pulley-small.dat', title='MM507 062 901 Small Pulley (printed)', stl='901-pulley-small.stl',
                  label='901 작은 도르래', icon='lego/print-901-pulley-small.svg',
                  make=lambda: mesh_of(N.pulley_at('small', ZU, N.Z_DRUM)), edge=_edge),
    'carrier': dict(dat='mm507-062-061-carrier.dat', title='MM507 061 Carrier Pulley R (printed, for 062)', stl='061-carrier.stl',
                    label='운반 풀리 R(061 빌림)', icon='lego/print-061-carrier.svg',
                    make=lambda: mesh_of(N.pulley_at('carrier', ZL, N.Z_R))),
}


def _on(key, x, z, yy, d='+y'):
    return L.along(key, (x, sum(yy) / 2, z), d)


def _ax(key, x, z, yy):
    return L.span(key, (x, yy[0], z), (x, yy[1], z))


def _arm(z):
    return L.beam('beam2', (0.0, -1.5 * FT, z), (ST, -1.5 * FT, z), hole='y')


def _pin3(z):
    return L.span('pin3', (ST, -2 * FT - 2 * ST, z), (ST, -FT, z))


def _bevel(name, y_back, toward):
    """12이 빗면 기어(6589): 원점이 뒷면에서 1.2 mm 안쪽, 원뿔 이가 제 +Z 쪽"""
    s = 1.0 if toward == '+y' else -1.0
    return L.tag(L.along('gear12_bevel', (0.0, y_back + s * 1.2, ZL), toward), name)


def _upper_dy(k):
    """901 큰 도르래 첫째 자리(아래 M)에서 위 축 k 째 자리로"""
    return (0.0, N.Z_U[k][0] - N.Z_M[0], ZU - ZL)


STEPS = [
    dict(text='11×15 틀(하늘색) 하나를 짧은 변이 아래로 가게 세워요(앞 틀). 아랫변 구멍은 왼쪽부터 1~11번, 왼변 구멍은 아래부터 1~15번이고, '
              '홀수 번만 앞뒤로 뚫려 있어요. 9칸 축(연회색) 두 개에 반 부시(노랑)를 끼워 아랫변 1번·11번에 앞에서 꽂아요.',
         add=[L.frame(F)] + [_on('half_bush', x, 0.0, (-FT - HB, -FT)) for x in N.FOOT_X]
             + [_ax('axle9', x, 0.0, N.Y_FOOT_AX) for x in N.FOOT_X]),
    dict(text='두 축에 틀 안쪽에서 부시(연회색) 다섯 개 → 반 부시 하나씩 끼워요(= 44 mm).',
         add=[_on('bush', x, 0.0, (k * FT, (k + 1) * FT)) for x in N.FOOT_X for k in range(5)]
             + [_on('half_bush', x, 0.0, (5 * FT, GAP)) for x in N.FOOT_X]),
    dict(text='다른 11×15 틀(뒤 틀)을 두 축 끝에 끼우고 바깥에 반 부시를 끼워요. 두 틀이 묶여 바닥이 넓어지니 넘어지지 않아요.',
         add=[L.frame(FB)] + [_on('half_bush', x, 0.0, N.Y_HB_BACK) for x in N.FOOT_X]),
    dict(text='위 축: 11칸 축(노랑)에 2칸 빔(하늘색, 십자 구멍)을 끼우고 앞 틀 왼변 13번에 앞에서 꽂아, 안쪽에 반 부시를 끼워요.',
         add=[_ax('axle11', 0.0, ZU, N.UP_AX), _arm(ZU), _on('half_bush', 0.0, ZU, (0.0, HB))]),
    dict(text='위 축에 901 큰 도르래 둘 → 부시 둘 → 901 큰 도르래 하나를 끼우고, 축 끝을 뒤 틀 왼변 13번에 꽂아 바깥에 반 부시를 끼워요. (그림은 오른쪽에서 본 모습)',
         add=[printed('big', shift=_upper_dy(k)) for k in range(3)] + [_on('bush', 0.0, ZU, (N.Y_UBUSH[0] + k * FT, N.Y_UBUSH[0] + (k + 1) * FT)) for k in range(2)]
             + [_on('half_bush', 0.0, ZU, N.Y_HB_BACK)],
         view=dict(az=75, el=18)),
    dict(text='앞 아래 축: 5칸 축(연회색)에 2칸 빔을 끼우고 앞 틀 왼변 7번에 앞에서 꽂아, 안쪽에 반 부시를 끼워요.',
         add=[_ax('axle5', 0.0, ZL, N.FRONT_AX), _arm(ZL), _on('half_bush', 0.0, ZL, (0.0, HB))]),
    dict(text='5칸 축에 헐거운 큰 풀리 L(060 출력, 둥근 구멍이라 헛돎) → 901 큰 도르래 M(축과 함께 돎)을 끼워요.',
         add=[printed('loose'), printed('big')]),
    dict(text='5칸 축 끝에 12이 빗면 기어 A(황갈색)를 이가 뒤를 보게 끼워요. 축 끝이 A 속에 들어가요. (그림은 왼쪽 뒤에서 본 모습)',
         add=[_bevel('A', N.Z_A[0], '+y')], view=dict(az=-105, el=20, zoom=1.7)),
    dict(text='뒤 아래 축: 4칸 축(검정)에 12이 빗면 기어 C(이가 앞을 봄) → 운반 풀리 R(출력, 팔이 앞) 차례로 끼우고, 뒤 틀 왼변 7번에 안쪽에서 꽂아요.',
         add=[_ax('axle4', 0.0, ZL, N.BACK_AX), _bevel('C', N.Z_C[1], '-y'), printed('carrier')],
         view=dict(zoom=1.3, dx=0.1)),
    dict(text='뒤 틀 바깥에서 아래 축에 반 부시 → 901 큰 도르래(넷째 풀리, C 와 한 몸으로 돎)를 끼우고, 위 축에 901 작은 도르래 → 반 부시를 끼워요. (그림은 뒤에서 본 모습)',
         add=[_on('half_bush', 0.0, ZL, N.Y_HB_BACK), printed('big', shift=(0.0, N.Z_DRUM[0] - N.Z_M[0], 0.0)), printed('small'),
              _on('half_bush', 0.0, ZU, (N.Z_DRUM[1], N.Z_DRUM[1] + HB))], view=dict(az=215, el=24)),
    dict(text='R 팔의 가로 구멍에 축 핀(황갈색, 핀 쪽 마찰 없음)을 위에서 꽂아 축 쪽이 아래로 나오게 하고, 그 축 쪽에 12이 빗면 기어 P 를 이가 아래를 보게 끼워 A·C 와 함께 물려요. (그림은 왼쪽에서 본 모습)',
         add=[L.along('axle_pin_free', (0.0, N.Z_O, ZL + N.ARM_R[0]), '-z'),
              L.tag(L.along('gear12_bevel', (0.0, N.Z_O, ZL + N.BV_BACK - 1.2), '-z'), 'P')],
         view=dict(az=-70, el=18, zoom=1.7)),
    dict(text='두 2칸 빔의 둥근 구멍에 3칸 핀(파랑)을 앞으로 꽂아요. 위는 손잡이, 아래는 표시예요.',
         add=[_pin3(ZU), _pin3(ZL)]),
    dict(text='큰 벨트(노랑 고무줄)를 위 둘째 도르래 ↔ M 에, 작은 벨트(노랑 고무줄)를 뒤 틀 바깥의 위 작은 도르래 ↔ 넷째 풀리에 열린 채 걸어요. '
              '손잡이를 돌리면 표시가 같은 빠르기로 돌아요. 큰 벨트를 R 로 옮기면 약 1.5 배, 작은 벨트를 8 자로 꼬아 걸면 약 2.5 배가 돼요.',
         add=[L.band('band_yellow', [((0.0, sum(N.Z_M) / 2, ZU), N.R16 - CM.PUL_DEPTH), ((0.0, sum(N.Z_M) / 2, ZL), N.R16 - CM.PUL_DEPTH)], normal='y'),
              L.band('band_yellow', [((0.0, sum(N.Z_DRUM) / 2, ZU), N.R8 - CM.PUL_DEPTH), ((0.0, sum(N.Z_DRUM) / 2, ZL), N.R16 - CM.PUL_DEPTH)], normal='y')],
         view=dict(az=325, el=22)),
]

AFTER = [N.GUIDE['steps'][-1]]
