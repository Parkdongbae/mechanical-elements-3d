# -*- coding: utf-8 -*-
"""262 편심 원뿔(끝면) — 그림으로 보는 조립 단계(모델: 부품 자리와 단계). 263 도 같은 장치라 steps/m263.py 가 이 파일을 그대로 쓴다.
치수·자리는 items/n262.py(263 은 n263.py, 같은 치수)를 읽어 쓴다.
좌표: 조립 좌표 mm (x 오른쪽, y = 앞뒤(틀 앞면 y 0, 앞 = −y), z = 위(나사 축 높이 0)). 번호 파일의 계산은 앞에서 본 좌표(x, 위, 앞으로)로 하고 world() 로 바꾼다.

설계: 11×15 틀을 짧은 변이 아래로 세우고 아랫변 2·10번 옆 구멍에 핀을 아래로 꽂아 9칸 빔 발 둘. 너트 받침 11칸 빔 둘 = 왼변·오른변 3·7번에 핀.
904 너트 둘(빔 앞·틀 안쪽 빈칸)을 3칸 핀이 빔 6번과 함께 꿴다. 12칸 축 = 904 나사 막대 + 편심 원뿔 + 12이 기어. 지레 축(8칸) = 왼변 9번.
그림은 처음 자리(원뿔 비킨 쪽이 위, 원뿔 작은 끝이 앞 너트 바로 앞)."""
import math

import common as CM
import parts as P
import ldraw as L
from ldraw import printed, mesh_of

import n262 as N

NO = 262
VIEW = dict(az=-35, el=22)     # 앞 왼쪽 위에서

F = N.FRAME
W = N.world
C0 = N.C0
S0 = C0 - CM.SC_LEN             # 나사 막대 뒤 끝
G = N.lever_at(0.0, C0)
TIP = (N.PIV[0] + N.LEVER_LEN * math.cos(math.radians(G)), N.PIV[1] + N.LEVER_LEN * math.sin(math.radians(G)))
ZL = sum(N.LEVER_Z) / 2


def _nut(z0):
    """904 너트(귀가 위아래) — 보기용으로 면 수를 줄임"""
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, CM.T + 2 * CM.SC_P, n_sec=48, per_turn=12).translate((0, 0, -CM.SC_P))
    n = (CM.prism(CM.nut_plan_outer(), 0, CM.T) - void).rotate((0, 0, 90))
    return N.to_world(n.translate((0, 0, z0)))


def _rod():
    r = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12) - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    return N.to_world(r.translate((0, 0, S0)))


def _ends(*zs):
    """앞뒤(조립 y) 축 부품: 정한 앞에서 본 z 면의 테두리만 선으로"""
    ys = [-z for z in zs]
    return lambda a, b: any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in ys)


PRINTS = {
    'cone': dict(dat='mm507-262-eccentric-cone.dat', title='MM507 262 Eccentric Cone (printed)', stl='262-eccentric-cone.stl',
                 label='편심 원뿔(십자 구멍이 4 mm 비킴)', icon='lego/print-262-eccentric-cone.svg',
                 make=lambda: mesh_of(N.cone_at(0.0, C0)), edge=_ends(C0, C0 + N.L)),
    'nut': dict(dat='mm507-262-nut.dat', title='MM507 904 Nut (printed)', stl='904-nut.stl',
                label='904 너트', icon='lego/print-904-nut.svg', make=lambda: mesh_of(_nut(-CM.T)), edge=_ends(-CM.T, 0.0)),
    'rod': dict(dat='mm507-262-screw-rod.dat', title='MM507 904 Screw Rod (printed)', stl='904-screw-rod.stl',
                label='904 나사 막대', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(_rod()), edge=_ends(S0, C0)),
}


def _on(key, xy, z0, z1):
    """앞뒤 축 위 고리 부품: 앞에서 본 z 구간 z0~z1"""
    return L.along(key, W((*xy, (z0 + z1) / 2)), '-y')


def _axle(key, xy, z0, z1):
    return L.span(key, W((*xy, z0)), W((*xy, z1)))


STEPS = [
    dict(text='11×15 틀(하늘색)을 짧은 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변 구멍은 아래부터 1~15번이고, 홀수 번만 앞뒤로 꿰뚫는 구멍이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='9칸 빔(검정) 두 개를 앞뒤로 눕혀, 뒤에서 둘째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞으로 길게 나와 틀이 넘어지지 않아요.',
         add=[L.beam('beam9', W((x, N.FRAME0[1] - 4.0 - N.FT / 2, N.FOOT_Z[0])), W((x, N.FRAME0[1] - 4.0 - N.FT / 2, N.FOOT_Z[1])), hole='z')
              for x in N.FOOT_X]),
    dict(text='왼변·오른변 3번과 7번 구멍에 핀(검정)을 꽂고, 11칸 빔(자홍) 두 개를 틀 앞에 가로로 대어 1번·11번 구멍을 끼워요(너트 받침).',
         add=[L.pin_at(F, e, n, '-y') for e in ('왼변', '오른변') for n in (3, 7)] +
             [L.beam('beam11', W((-40, y, N.FT / 2)), W((40, y, N.FT / 2)), hole='y') for y in (-16, 16)]),
    dict(text='904 너트 하나는 두 빔 앞에, 하나는 빔 뒤(틀 안쪽 빈칸)에 귀가 위아래로 오게 대요. 3칸 핀(파랑)으로 앞 너트 귀 → 빔 6번 구멍 → 뒤 너트 귀를 위·아래 두 곳 꿰어요.',
         add=[printed('nut'), printed('nut', shift=(0.0, -(N.NUT1_Z[0] + CM.T), 0.0))] + [_axle('pin3', (0, y), -N.FT, 2 * N.FT) for y in (-16, 16)],
         view=dict(zoom=1.3)),
    dict(text='공용 904 나사 막대를 뒤에서 앞으로 두 너트에 돌려 넣어, 막대 앞 끝이 앞 너트에서 조금 나오면 멈춰요.',
         add=[printed('rod')], view=dict(az=-60, el=18, zoom=1.3)),
    dict(text='12칸 축(빨강)을 앞에서 나사 막대 속으로 꽂고, 앞에 편심 원뿔을 작은 끝이 막대에 닿게 끼운 뒤 12이 기어(검정) 손잡이를 끼워요.',
         add=[_axle('axle12', (0, 0), S0, S0 + N.AX12_LEN), printed('cone'), _on('gear12', (0, 0), C0 + N.L, C0 + N.L + CM.T)]),
    dict(text='8칸 축(검정)을 왼변 9번 구멍에 뒤에서 꽂고, 앞으로 나온 축에 부시(연회색) 4개를 끼워요.',
         add=[_axle('axle8', N.PIV, *N.LEVER_AX)] + [_on('bush', N.PIV, z + 0.1, z + 7.9) for z in (0, 8, 16, 24)]),
    dict(text='11칸 빔(자홍, 지레)의 1번 구멍을 8칸 축에 끼워 원뿔 위에 얹고, 부시(연회색) 1개로 막아요. 손잡이를 돌리면 원뿔 꼭대기가 한 바퀴에 한 번 오르내려 지레 끝도 따라 오르내려요.',
         add=[L.beam('beam11', W((*N.PIV, ZL)), W((*TIP, ZL)), hole='y'), _on('bush', N.PIV, N.LEVER_Z[1] + 0.2, N.LEVER_Z[1] + 8.0)]),
]

AFTER = [N.GUIDE['steps'][-1]]
