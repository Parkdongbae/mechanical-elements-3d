# -*- coding: utf-8 -*-
"""190 나사 클램프 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n190.py 를 그대로 읽어 쓴다.
좌표: n190 의 틀 좌표 mm (왼쪽 앞 구멍 (0,0), x 0~48 = 긴 변, y 0~32 = 짧은 변, z 위, 탁자 z = 0. 아래 틀 z 0~8, 작업대 z 72~80).

설계(n190): 두 틀을 가로로 길게 눕힘. 기둥(12칸 축 둘) = 아랫변 1·5번, 나사 축(11칸 축 + 904 나사 막대) = 아랫변 3번(모두 위아래 구멍).
904 너트의 두 귀가 기둥에 꿰여 부시로 고정. 받침점 = 작업대 왼변·오른변 2·4번 옆 구멍(x 방향)에 핀으로 단 T 빔 둘의 맨 위 구멍 + 9칸 축.
지레(5칸 빔) 3번 구멍이 받침점(y 16), 1번 쪽 끝이 나사 끝 부시 위, 5번 쪽 끝 아래에 나무 조각(5칸 빔)."""
import math

import common as CM
import parts as P
import ldraw as L
from common import T
from ldraw import printed, mesh_of

import n190 as N

NO = 190
VIEW = dict(az=28, el=30)      # 오른쪽 앞에서(지레·나사·나무 조각이 함께 보이게)

FB, FW = N.FRAME_B, N.FRAME_W
SX, SY = N.SCREW
PY, PZ = N.PIVOT


def _rod():
    """904 나사 막대(보기용으로 면 수를 줄임) — 가장 내린 자리 z 16~64"""
    r = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12)
    r = r - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    return r.translate((SX, SY, N.ROD_Z0[0]))


def _nut():
    """904 너트 — 귀 x 방향(기둥 둘에). 너트 아랫면 40 − 막대 아랫면 16 = 24 = 피치의 6배라 나사산이 맞물린 자리"""
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, T + 2 * CM.SC_P, n_sec=48, per_turn=12).translate((0, 0, -CM.SC_P))
    n = CM.prism(CM.nut_plan_outer(), 0, T) - void
    return n.translate((SX, SY, N.NUT_Z[0]))


assert abs(((N.NUT_Z[0] - N.ROD_Z0[0]) / CM.SC_P) % 1) < 1e-9


def _ends(z0, z1):
    return lambda a, b: any(abs(a[2] - z) < 1e-3 and abs(b[2] - z) < 1e-3 for z in (z0, z1))


def _crest():
    out = []
    p, r = CM.SC_P, CM.SC_R + 0.02
    for k in range(int(CM.SC_LEN / p) + 1):
        pts = []
        for i in range(49):
            f = 2 * math.pi * i / 48
            z = p * f / (2 * math.pi) + k * p
            if z > CM.SC_LEN:
                break
            pts.append((SX + r * math.cos(f), SY + r * math.sin(f), N.ROD_Z0[0] + z))
        out += list(zip(pts[:-1], pts[1:]))
    return out


PRINTS = {
    'rod': dict(dat='mm507-190-screw-rod.dat', title='MM507 904 Screw Rod (printed)', stl='904-screw-rod.stl',
                label='904 나사 막대', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(_rod()),
                edge=_ends(*N.ROD_Z0), lines=_crest),
    'nut': dict(dat='mm507-190-nut.dat', title='MM507 904 Nut (printed)', stl='904-nut.stl',
                label='904 너트', icon='lego/print-904-nut.svg', make=lambda: mesh_of(_nut()),
                edge=_ends(*N.NUT_Z)),
}


def _z(key, xy, a, b):
    """세운 축 위 고리 부품(부시·기어): z 구간 a~b"""
    return L.along(key, (*xy, (a + b) / 2), '+z')


def _x(key, a, b):
    """받침점 축(x 방향) 위 부시: x 구간 a~b"""
    return L.along(key, ((a + b) / 2, PY, PZ), '+x')


def _tbeam(side):
    """T 빔(60484): 제 원점 = 기둥 끝 구멍, 기둥 = 제 +Z, 구멍 축 = 제 Y. 기둥 끝 구멍을 받침점에, 기둥이 아래로, 구멍이 x 방향"""
    return L.place('tbeam_dark', (N.TB_X[side], PY, PZ), z_to='-z', y_to='+x')


def _tb_pins(side):
    out = '-x' if side == '왼변' else '+x'
    return [L.pin_at(FW, side, n, out) for n in (2, 4)]


CB = N.COL_BUSH
STEPS = [
    dict(text='5×7 틀(검정) 하나를 긴 변이 앞뒤에 오게(가로로 길게) 탁자에 눕혀요(아래 틀). 앞쪽 긴 변(아랫변) 구멍은 왼쪽부터 1~7번이고, 1·3·5·7번이 위아래로 뚫린 구멍이에요.',
         add=[L.frame(FB)]),
    dict(text='12칸 축(빨강) 두 개를 아랫변 1번·5번 구멍에 끝까지 꽂아 세워요(기둥). 축 끝이 탁자에 닿아요.',
         add=[L.span('axle12', (x, y, 0.0), (x, y, 12 * 8.0)) for x, y in N.COLS]),
    dict(text='두 기둥에 부시(연회색)를 하나씩 끼워 높이 32~40 mm(아래 틀 윗면에서 3칸 위)까지 내려요.',
         add=[_z('bush', c, *CB[0]) for c in N.COLS]),
    dict(text='공용 904 너트의 두 귀 구멍을 두 기둥에 꿰어 부시 위에 얹고, 부시를 하나씩 더 끼워 너트를 눌러 고정해요.',
         add=[printed('nut')] + [_z('bush', c, *CB[1]) for c in N.COLS]),
    dict(text='공용 904 나사 막대를 너트에 위에서 돌려 넣어요. 막대 위 끝이 너트 위로 두 칸(16 mm)쯤 남을 때까지 내려요.',
         add=[printed('rod')]),
    dict(text='11칸 축(노랑)을 막대 가운데 구멍에 위에서 꿰어 내리면서, 막대 아래로 나온 축에 20이 기어(황갈색)를 끼워요. '
              '축 끝을 아래 틀 아랫변 3번 구멍(위아래로 뚫린 구멍)에 꽂아요. 20이 기어가 손잡이예요.',
         add=[L.span('axle11', (SX, SY, 0.0), (SX, SY, N.AXLE_LEN)), _z('gear20', N.SCREW, *N.GEAR_Z0)]),
    dict(text='막대 위로 나온 11칸 축에 반 부시(노랑)를 끼워 막대에 붙여요. 두 기둥에는 부시(연회색)를 하나씩 끼워 높이 64~72 mm 에 둬요.',
         add=[_z('half_bush', N.SCREW, *N.CAP_Z0)] + [_z('bush', c, *CB[2]) for c in N.COLS]),
    dict(text='다른 5×7 틀(작업대)도 가로로 길게 놓고, 아랫변 1·3·5번 구멍을 두 기둥과 나사 축에 꿰어 부시 위에 얹어요.',
         add=[L.frame(FW)]),
    dict(text='작업대 위로 나온 두 기둥과 나사 축 꼭대기에 부시(연회색)를 하나씩 끼워요. 나사 축 꼭대기의 부시가 지레를 밀어 올릴 거예요.',
         add=[_z('bush', c, *CB[3]) for c in N.COLS] + [_z('bush', N.SCREW, N.TIP_TOP0 - N.BUSH, N.TIP_TOP0)]),
    dict(text='작업대 왼변·오른변(짧은 변)의 2번·4번은 옆으로 뚫린 구멍이에요. 이 네 구멍에 핀(검정)을 틀 바깥쪽에서 꽂아요. 핀의 반은 밖으로 나와 있어요.',
         add=_tb_pins('왼변') + _tb_pins('오른변')),
    dict(text='양쪽에 나온 두 핀에 T 빔(검정)의 가로대 양끝 구멍을 끼워 기둥이 위로 서게 해요. 두 T 빔 맨 위 구멍이 마주 봐요.',
         add=[_tbeam('왼쪽'), _tbeam('오른쪽')]),
    dict(text='9칸 축(연회색)을 왼쪽 T 빔 맨 위 구멍에 꽂고, 부시(연회색) 2개 → 5칸 빔(자홍, 지레)의 3번 구멍 → 부시 4개 차례로 꿰어 오른쪽 T 빔 맨 위 구멍까지 밀어요. '
              '지레 1번 구멍 쪽 끝이 나사 끝 부시 바로 위에 와요.',
         add=[L.span('axle9', (N.PIV_AX[0], PY, PZ), (N.PIV_AX[1], PY, PZ))] + [_x('bush', a, b) for a, b in N.PIV_BUSH] +
             [L.beam('beam5', (SX, N.LEVER_Y[0], PZ), (SX, N.LEVER_Y[1], PZ), hole='x')]),
    dict(text='지레 5번 구멍 쪽 끝 아래, 작업대 윗변 위에 나무 조각(다른 5칸 빔, 자홍)을 놓아요. 손잡이를 위에서 볼 때 반시계로 돌리면 '
              '나사가 올라가 지레 꼬리를 밀고, 지레 반대쪽 끝이 나무 조각을 꽉 눌러요.',
         add=[L.beam('beam5', (0.0, N.WOOD_Y, N.W_TOP + 4.0), (32.0, N.WOOD_Y, N.W_TOP + 4.0), hole='z')],
         view=dict(az=28, el=40)),
]

AFTER = []
