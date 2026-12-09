# -*- coding: utf-8 -*-
"""266 피치가 다른 두 나사 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n266.py 를 그대로 읽어 쓴다.
좌표: n266 의 조립 좌표 mm (x = −(틀 가로), y = 축 방향(앞 틀 안쪽 면 y = 0, 손잡이 쪽 = 앞 = −y), z = 위(틀 아랫변 구멍 z = 0)).
n266 의 계산은 틀 좌표(가로, 위, 축 방향)로 하고 N.world() 로 바꾼다.

설계(n266): 5×7 틀 두 개를 짧은 변이 아래로 가게 세움(64 mm). 고정 904 너트 = 앞 틀 안쪽 면, 왼변·오른변 3번에 핀.
안내 빔(5칸) 두 개 = 두 틀 안쪽 면 맨 위, 양 끝을 왼변·오른변 7번에 핀. 안내 축(8칸) = 두 빔 3번 구멍(두 틀 사이에 갇힘).
묶는 축(11칸 둘) = 왼변·오른변 1번. 나사 축(12칸) = 틀 빈칸(창)을 지남."""
import math

import common as CM
import parts as P
import ldraw as L
from ldraw import printed, mesh_of

import n266 as N

NO = 266
VIEW = dict(az=-35, el=26)     # 앞(손잡이 쪽) 왼쪽 위에서

FA, FB = N.FRAMES["앞"], N.FRAMES["뒤"]
W = N.world
SH = N.SHAFT
A0, B0 = N.pose(0)
T = CM.T


def _rot(m, deg):
    """막대를 제 축(z) 둘레로 돌림 — 나사산 자리를 너트에 맞추려고(십자 구멍은 90°·180° 돌려도 같음)"""
    return m.rotate((0, 0, deg))


def _rod_a():
    """904 나사 막대 — 처음 자리. 막대 시작(−34)과 고정 너트(0)의 차 34 = 4 × 8.5 라 180° 돌리면 나사산이 맞음"""
    r = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12) - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    return N.to_world(_rot(r, 180).translate((*SH, A0)))


def _rod_b():
    """고운 나사 막대 — 904 막대 뒤에 맞댐. 움직이는 너트와 나사산 자리를 맞추려고 90° 돌림(남는 어긋남 0.25 mm, 틈 0.35 안)"""
    r = CM.thread_solid(N.screw_prof_b, N.PB, N.LB, n_sec=48, per_turn=12) - CM.prism(P.cross_hole(), -1, N.LB + 1)
    return N.to_world(_rot(r, 90).translate((*SH, A0 + CM.SC_LEN)))


def _nut_a():
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, T + 2 * CM.SC_P, n_sec=48, per_turn=12).translate((0, 0, -CM.SC_P))
    return N.to_world((CM.prism(CM.nut_plan_outer(), 0, T) - void).translate((*SH, N.NUT_A[0])))


def _nut_b():
    void = CM.thread_solid(N.nut_void_b, N.PB, T + 2 * N.PB, n_sec=48, per_turn=12).translate((0, 0, -N.PB))
    return N.to_world((CM.prism(N.nut_b_plan(), 0, T) - void).translate((*SH, B0)))


def _ends(*ys):
    """축이 y 방향인 부품: 정한 y 면의 테두리만 선으로"""
    return lambda a, b: any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in ys)


PRINTS = {
    'nut_a': dict(dat='mm507-266-nut-904.dat', title='MM507 904 Nut (printed, fixed)', stl='904-nut.stl',
                  label='904 너트(고정)', icon='lego/print-904-nut.svg', make=lambda: mesh_of(_nut_a()),
                  edge=_ends(N.NUT_A[0], N.NUT_A[0] + T)),
    'nut_b': dict(dat='mm507-266-moving-nut.dat', title='MM507 266 Moving Nut (printed)', stl='266-moving-nut.stl',
                  label='움직이는 너트(고운 나사, 팔 달림)', icon='lego/print-266-moving-nut.svg', make=lambda: mesh_of(_nut_b()),
                  edge=_ends(B0, B0 + T)),
    'rod_a': dict(dat='mm507-266-screw-rod.dat', title='MM507 904 Screw Rod (printed)', stl='904-screw-rod.stl',
                  label='904 나사 막대', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(_rod_a()),
                  edge=_ends(A0, A0 + CM.SC_LEN)),
    'rod_b': dict(dat='mm507-266-fine-rod.dat', title='MM507 266 Fine Screw Rod pitch 3 (printed)', stl='266-fine-rod.stl',
                  label='고운 나사 막대(피치 3)', icon='lego/print-266-fine-rod.svg', make=lambda: mesh_of(_rod_b()),
                  edge=_ends(A0 + CM.SC_LEN, A0 + CM.SC_LEN + N.LB)),
}


def _on(key, xy, a, b):
    """축 방향 축 위 고리 부품(반 부시·기어): 축 방향 구간 a~b"""
    return L.along(key, W((*xy, (a + b) / 2)), '+y')


def _axle(key, xy, a, b):
    return L.span(key, W((*xy, a)), W((*xy, b)))


def _pin(F, e, n, out):
    return L.pin_at(F, e, n, out)


BZ = [sum(z) / 2 for z in N.BEAM_Z]
STEPS = [
    dict(text='5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 64 mm(8칸) 떨어지게 마주 놓아요. 왼변·오른변 구멍은 아래에서부터 1~7번이고, '
              '1·3·5·7번이 틀 면을 곧게 꿰뚫는 구멍이에요(짧은 변 가운데 구멍은 위아래로 뚫린 옆 구멍). 손잡이 쪽(그림 앞)이 앞 틀이에요.',
         add=[L.frame(FA), L.frame(FB)]),
    dict(text='공용 904 너트를 앞 틀의 안쪽 면에 대고, 양 귀 구멍을 왼변 3번·오른변 3번 구멍에 맞춰 핀(검정)을 앞에서 꽂아요. 이 너트는 움직이지 않아요.',
         add=[printed('nut_a')] + [_pin(FA, e, 3, '+y') for e in ('왼변', '오른변')]),
    dict(text='두 틀 안쪽 면 맨 위에 5칸 빔(자홍)을 하나씩 가로로 대고, 양 끝 구멍을 왼변 7번·오른변 7번(모서리) 구멍에 맞춰 핀(검정)을 바깥에서 꽂아요(안내 빔).',
         add=[L.beam('beam5', W((0.0, N.GAX[1], z)), W((32.0, N.GAX[1], z)), hole='y') for z in BZ] +
             [_pin(FA, e, 7, '+y') for e in ('왼변', '오른변')] + [_pin(FB, e, 7, '-y') for e in ('왼변', '오른변')]),
    dict(text='8칸 축(검정)을 움직이는 너트의 팔 구멍에 꿰고(뾰족한 끝이 위), 축 양 끝을 두 안내 빔의 3번 구멍에 끼워요. 축 길이가 두 틀 사이와 같아 빠지지 않아요.',
         add=[printed('nut_b'), _axle('axle8', N.GAX, 0.0, N.GAP)]),
    dict(text='11칸 축(노랑) 두 개를 두 틀의 왼변 1번·오른변 1번(아래 모서리)에 꿰어 두 틀을 묶고, 축 끝마다 틀 바깥에 반 부시(노랑)를 끼워요.',
         add=[_axle('axle11', t, *N.TIE_Z) for t in N.TIES] +
             [_on('half_bush', t, z, z + 4.0) for t in N.TIES for z in (N.TIE_Z[0], N.TIE_Z[1] - 4.0)]),
    dict(text='고운 나사 막대를 뒤 틀의 빈칸으로 넣어 움직이는 너트에 돌려 넣고(고정 너트는 피치가 달라 지나가지 못해요), '
              '공용 904 나사 막대를 앞 틀의 빈칸으로 넣어 고정 너트에 돌려 넣어 두 막대 끝을 맞대요.',
         add=[printed('rod_b'), printed('rod_a')]),
    dict(text='12칸 축(빨강)에 12이 기어(검정) 손잡이를 끼워 앞에서 두 막대 속으로 끝까지 꽂고, 뒤로 나온 끝에 반 부시(노랑)를 끼워요(그림은 왼쪽 옆에서 본 모습). '
              '손잡이를 돌리면 축은 한 바퀴에 4 mm, 움직이는 너트는 4 − 3 = 1 mm 만 뒤로 가요.',
         add=[_axle('axle12', SH, A0 - T, A0 - T + 12 * 8), _on('gear12', SH, A0 - T, A0),
              _on('half_bush', SH, A0 + CM.SC_LEN + N.LB, A0 + CM.SC_LEN + N.LB + 4)],
         view=dict(az=-78, el=18)),
]

AFTER = [N.GUIDE['steps'][-1]]
