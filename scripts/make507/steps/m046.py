# -*- coding: utf-8 -*-
"""046 퓨지 체인과 태엽통 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n046.py 를 그대로 읽어 쓴다(눕힌 7×11 틀, 윗면 z 0, 왼쪽 앞 구멍 (0,0), x 오른쪽, y 뒤).

설계(n046): 퓨지 축 = 왼변 3번, 태엽통 축 = 왼변 9번(둘 다 위아래로 뚫린 구멍, 사이 48), 고무줄 기둥 = 오른변 1번(오른쪽 앞 모서리).
그림은 다 풀린 상태: 끈은 퓨지 맨 아래 홈에 한 바퀴만 걸리고 나머지는 태엽통 타이어에 감겨 있다."""
import math

import numpy as np

import ldraw as L
from ldraw import printed, mesh_of

import n046 as N

NO = 46
VIEW = dict(az=35, el=40)

F = N.FRAME
FX, FY = N.FUS
BX, BY = N.BAR
PX, PY = N.POST


def _fusee_view():
    """퓨지(보기용으로 면 수만 줄임) — n046.fusee_at() 과 같은 자리"""
    body = N.radial_solid(N.surface_r, 0.0, N.H, nphi=120, nz=126)
    m = body - N.CM.prism(N.P.cross_hole(), -1, N.H + 1)
    m = m - N.CM.prism(N.Point(N.R_MAX - N.ROPE_R + 0.3, 0).buffer(N.TIE_D / 2, 24), -1, N.Z_START)
    return m.translate((FX, FY, N.F_Z0))


def _flat(zs):
    """퓨지는 두 끝면(z 일정) 테두리만 선으로 — 나선 홈의 잔 면마다 선이 생기지 않게"""
    return lambda a, b: any(abs(a[2] - z) < 1e-3 and abs(b[2] - z) < 1e-3 for z in zs)


PRINTS = {
    'fusee': dict(dat='mm507-046-fusee.dat', title='MM507 046 Fusee (printed)', stl='046-fusee.stl',
                  label='퓨지(나선 홈 원뿔, 4바퀴)', icon='lego/print-046-fusee.svg', make=lambda: mesh_of(_fusee_view()),
                  edge=_flat((N.F_Z0, N.F_Z0 + N.H))),
}


def _arc_xy(cx, cy, r, a0, a1, z0, z1=None, n=24):
    """xy 면의 호(각은 +x 에서 반시계, 도). z 는 z0 → z1 로 고르게(나선 홈을 따라 감길 때)"""
    z1 = z0 if z1 is None else z1
    return [(cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a)), z0 + (z1 - z0) * k / (n - 1))
            for k, a in enumerate(np.linspace(a0, a1, n))]


def _chain():
    """체인 노릇 끈: 퓨지 아래 테 구멍 → 맨 아래 홈 한 바퀴 → 오른쪽 바깥 접선 → 태엽통 타이어에 감김"""
    b = math.degrees(math.asin((N.BAR_R - N.R_MAX) / N.CC))
    zg0 = N.F_Z0 + N.Z_START                       # 첫 홈 높이
    zt = sum(N.B_WHEEL) / 2                        # 타이어 가운데 높이
    groove = _arc_xy(FX, FY, N.R_MAX, 0.0, -360.0 - b, zg0, zg0 + N.PITCH * (1 + b / 360.0), n=60)
    tire = _arc_xy(BX, BY, N.BAR_R, -b, -b + 300.0, zt, zt, n=40)
    tie = [(FX + N.R_MAX - N.ROPE_R + 0.3, FY, N.F_Z0 + 1.0)]
    return L.string(tie + groove + tire, color='황갈색')


def _spring():
    """태엽 끈(태엽통 축 빈칸에서 감김) + 빨강 고무줄(끈 끝 ~ 고무줄 기둥)"""
    zs, zb = N.SPR_Z, N.BAND_Z
    end = (BX + 0.5 * (PX - BX), BY + 0.5 * (PY - BY), zb)                  # 끈 끝 고리(고무줄이 걸림)
    d = np.array([PX - BX, PY - BY]) / math.hypot(PX - BX, PY - BY)
    side = np.array([d[1], -d[0]]) * 2.6                                     # 축 옆에서 떠나는 곳
    wrap = _arc_xy(BX, BY, 2.6, math.degrees(math.atan2(side[1], side[0])) + 300, math.degrees(math.atan2(side[1], side[0])), zs, zs, n=16)
    cord = L.string(wrap + [(BX + side[0] + 6 * d[0], BY + side[1] + 6 * d[1], zs), end], color='하양')
    return [cord, L.band('band_red', [end, (PX, PY, zb)], normal='z')]


STEPS = [
    dict(text='7×11 틀(자홍)을 책상에 눕혀요. 짧은 변(아랫변·윗변) 구멍은 왼쪽부터 1~7번, 긴 변(왼변·오른변) 구멍은 앞쪽부터 1~11번이에요. '
              '네 변 모두 홀수 번만 위아래로 뚫린 구멍이에요. 왼변 3번에 6칸 축(빨강)을 꽂아 아래 끝이 틀 밑면과 맞게 하고, 반 부시(노랑)를 끼워 틀 위에 얹어요.',
         add=[L.frame(F), L.span('axle6', (FX, FY, N.AX6_Z[0]), (FX, FY, N.AX6_Z[1])),
              L.along('half_bush', (FX, FY, sum(N.F_HB) / 2), '+z')]),
    dict(text='퓨지를 아래 테가 밑으로 가게 6칸 축에 끼워 반 부시 위에 얹어요.',
         add=[printed('fusee')]),
    dict(text='6칸 축 위 끝에 2칸 빔(하늘색)의 십자 구멍을 끼워 열쇠 팔로 쓰고, 둥근 구멍에 3칸 핀(파랑)을 위로 꽂아 손잡이로 써요.',
         add=[L.beam('beam2', (FX, FY, sum(N.F_ARM) / 2), (FX + 8, FY, sum(N.F_ARM) / 2), hole='z'),
              L.span('pin3', (FX + 8, FY, N.F_ARM[1] - 8), (FX + 8, FY, N.F_ARM[1] - 8 + 24))],
         view=dict(zoom=1.4, dx=-0.2, dy=0.0)),
    dict(text='다른 6칸 축(빨강)을 왼변 9번에 꽂아 아래 끝을 틀 밑면과 맞추고, 부시(연회색) → 반 부시(노랑) 차례로 끼워요.',
         add=[L.span('axle6', (BX, BY, N.AX6_Z[0]), (BX, BY, N.AX6_Z[1])),
              L.along('bush', (BX, BY, sum(N.B_BUSH0) / 2), '+z'), L.along('half_bush', (BX, BY, sum(N.B_HB) / 2), '+z')]),
    dict(text='작은 바퀴 Ø56(태엽통)을 끼우고, 6 mm 빈칸을 남긴 채 위 끝에 부시(연회색)를 끼워요. 빈칸은 태엽 끈이 감기는 곳이에요.',
         add=[L.along('wheel_small', (BX, BY, sum(N.B_WHEEL) / 2), '+z'), L.along('bush', (BX, BY, sum(N.B_BUSH1) / 2), '+z')]),
    dict(text='오른변 1번(오른쪽 앞 모서리)에 5칸 축(연회색)을 꽂아 아래 끝을 틀 밑면과 맞추고, 위 끝에 반 부시(노랑)를 끼워 고무줄 기둥으로 써요.',
         add=[L.span('axle5', (PX, PY, N.AX5_Z[0]), (PX, PY, N.AX5_Z[1])), L.along('half_bush', (PX, PY, sum(N.P_HB) / 2), '+z')]),
    dict(text='체인 끈(45 cm) 한 끝을 퓨지 아래 테의 구멍에 묶고 맨 아래 홈에 한 바퀴 걸어, 다른 끝을 작은 바퀴 타이어에 다 감아요. '
              '태엽 끈(15 cm)은 태엽통 축의 빈칸에 묶고, 다른 끝에 빨강 고무줄을 걸어 고무줄 기둥에 걸어요. '
              '손잡이로 퓨지를 감으면 끈이 타이어에서 퓨지 홈으로 옮겨 감기고, 태엽통이 돌며 고무줄이 늘어나요.',
         add=[_chain()] + _spring()),
]

AFTER = [N.GUIDE['steps'][-1]]
