# -*- coding: utf-8 -*-
"""285 선반 심압대 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n285.py 를 그대로 읽어 쓴다.
좌표: n285 의 조립 좌표 mm (x = 틀 가로, y = −(축 방향): 뒤 틀 바깥 면 y = 0, 앞(센터 쪽) = −y, z = 위(틀 아랫변 구멍 z = 0)).
n285 의 계산은 틀 좌표(가로, 위, 축 방향)로 하고 N.world() 로 바꾼다.

설계(n285): 5×7 틀 두 개를 짧은 변이 아래로 가게 세움. 안내 축(11칸 축 둘) = 두 틀 왼변·오른변 3번, 뒤 틀 안쪽에 댄 5칸 빔(가로대)의 1·5번도 꿴다.
나사 축(7칸 축) = 가로대 3번(뒤 틀 빈칸), 손바퀴(28이 기어)는 뒤 틀 바깥."""
import math

import common as CM
import parts as P
import ldraw as L
from ldraw import printed, mesh_of

import n285 as N

NO = 285
VIEW = dict(az=-40, el=28)     # 앞 왼쪽 위에서(센터가 앞, 손바퀴는 뒤)

FB, FF = N.FRAMES["뒤"], N.FRAMES["앞"]
W = N.world
AX = N.AXIS


def _rod():
    """904 나사 막대(보기용으로 면 수를 줄임) — n285.rod_at() 과 같은 자리"""
    r = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12)
    r = r - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    return N.to_world(r.translate((AX[0], AX[1], N.ROD_Z[0])))


def _spindle():
    """스핀들 — 보기용으로 암나사 면 수를 줄임, n285.spindle_at(0) 과 같은 자리"""
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, CM.T + 2 * CM.SC_P, n_sec=48, per_turn=12).translate((0, 0, -CM.SC_P))
    nut = CM.prism(CM.nut_plan_outer(), 0, CM.T) - void
    tube = CM.cross_section(N.spindle_profile()).revolve(64)
    return N.to_world((nut + tube).translate((AX[0], AX[1], N.spindle_z(0))))


def _ends(*ys):
    """축이 y 방향인 부품: 정한 y 면의 테두리만 선으로"""
    return lambda a, b: any(abs(a[1] - y) < 1e-3 and abs(b[1] - y) < 1e-3 for y in ys)


def _crest():
    """나사산 마루 가운데 나선(선): 막대 제 좌표 (r cos φ, r sin φ, p φ/2π + kp) → 조립 자리"""
    out = []
    p, r = CM.SC_P, CM.SC_R + 0.02
    for k in range(int(CM.SC_LEN / p) + 1):
        pts = []
        for i in range(49):
            f = 2 * math.pi * i / 48
            z = p * f / (2 * math.pi) + k * p
            if z > CM.SC_LEN:
                break
            pts.append(W((AX[0] + r * math.cos(f), AX[1] + r * math.sin(f), N.ROD_Z[0] + z)))
        out += list(zip(pts[:-1], pts[1:]))
    return out


S0 = N.spindle_z(0)
PRINTS = {
    'rod': dict(dat='mm507-285-screw-rod.dat', title='MM507 904 Screw Rod (printed)', stl='904-screw-rod.stl',
                label='904 나사 막대', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(_rod()),
                edge=_ends(-N.ROD_Z[0], -N.ROD_Z[1]), lines=_crest),
    'spindle': dict(dat='mm507-285-spindle.dat', title='MM507 285 Tailstock Spindle (printed)', stl='285-spindle.stl',
                    label='스핀들(뒤 끝 암나사·귀 + 속 빈 관 + 센터)', icon='lego/print-285-spindle.svg', make=lambda: mesh_of(_spindle()),
                    edge=_ends(-S0, -(S0 + CM.T), -(S0 + CM.T - 0.5), -(S0 + N.SP_CONE0))),
}


def _on(key, a, b, xy=AX):
    """축 방향 축 위 고리 부품(부시·반 부시·기어): 축 방향 구간 a~b"""
    return L.along(key, W((*xy, (a + b) / 2)), '-y')


def _axle(key, xy, a, b):
    return L.span(key, W((*xy, a)), W((*xy, b)))


G0, G1 = N.GUIDES
CBZ = sum(N.CB_Z) / 2
STEPS = [
    dict(text='5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 64 mm(8칸) 떨어지게 마주 놓아요. 긴 변(왼변·오른변) 구멍은 아래부터 1~7번이고, '
              '1·3·5·7번이 틀 면을 곧게 꿰뚫는 구멍, 2·4·6번은 옆으로 뚫린 구멍이에요. 손바퀴 쪽(그림 뒤)이 뒤 틀이에요.',
         add=[L.frame(FB), L.frame(FF)]),
    dict(text='공용 904 나사 막대를 스핀들 뒤 끝 너트에 끝까지 돌려 넣어(막대는 스핀들 관 속으로 들어가요), 센터가 앞 틀 빈칸을 보게 두 틀 사이에 놓아요. (그림은 뒤에서 본 모습 — 너트 속에 막대 끝이 보여요)',
         add=[printed('rod'), printed('spindle')], view=dict(az=172, el=14, zoom=1.2)),
    dict(text='5칸 빔(자홍, 가로대)을 뒤 틀 안쪽 면에 가로로 대요. 11칸 축(노랑) 두 개를 뒤 틀 왼변·오른변 3번 → 가로대 1번·5번 → 스핀들의 두 귀 → 앞 틀 왼변·오른변 3번으로 꿰어요.',
         add=[L.beam('beam5', W((0.0, AX[1], CBZ)), W((32.0, AX[1], CBZ)), hole='y')] +
             [_axle('axle11', g, N.GUIDE_Z0, N.GUIDE_Z0 + 11 * 8) for g in (G0, G1)]),
    dict(text='두 안내 축의 양 끝, 두 틀 바깥에 반 부시(노랑)를 하나씩 모두 4개 끼워 축이 빠지지 않게 해요.',
         add=[_on('half_bush', z, z + N.HB, g) for g in (G0, G1) for z in (N.GUIDE_Z0, N.F_Z[1])]),
    dict(text='7칸 축(노랑)에 28이 기어(연회색, 손바퀴)와 부시(연회색)를 끼우고, 뒤 틀 바깥에서 틀 빈칸 → 가로대 3번 구멍 → 부시 → 904 나사 막대 속으로 꽂아요. '
              '두 부시가 가로대를 앞뒤에서 물어 나사가 앞뒤로 움직이지 않아요. 손바퀴를 뒤에서 볼 때 시계로 돌리면 스핀들이 곧게 밀려 센터가 앞으로 나와요. (그림은 뒤에서 본 모습)',
         add=[_axle('axle7', AX, *N.AX_Z), _on('gear28', *N.HW_Z), _on('bush', *N.RB_Z), _on('bush', *N.SB_Z)],
         view=dict(az=140, el=26)),
]

AFTER = [N.GUIDE['steps'][-1]]
