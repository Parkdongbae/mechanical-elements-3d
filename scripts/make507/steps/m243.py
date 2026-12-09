# -*- coding: utf-8 -*-
"""243 수평 축에서 수직 축 둘로 — 그림으로 보는 조립 단계. 치수·자리는 items/n243.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. n243 의 글 좌표 (x, 높이, 앞 틀 안쪽 면에서 뒤로) = 입체 (x, 그 값, 높이) — n243.w3.
앞 틀 [y −8, 0], 뒤 틀 [40, 48]. 11칸 빔 둘 = 왼변·오른변 7번, 안내 풀리 = 앞 틀 윗변 3·9번, 드럼 받침 9칸 축 = 윗변 1·11번,
멈춤 이음(32184)의 2칸 축 = 왼변·오른변 13번."""
import math

import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n243 as N

NO = 243
VIEW = dict(az=30, el=24)
F1, F2 = N.FRONT, N.BACK
FT = N.FR_T
HB = N.HB
CX, CZ = N.C
TOP = N.TOP

FRONT_FACE = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]      # 도르래 제 z(축) → −y


def _pul(kind, x, y0, z):
    """세운 도르래(축 y): y0 = 앞면"""
    return CM.pulley(kind).transform(CM.mat(FRONT_FACE, (x, y0 + CM.T, z)))


def _drum(d):
    return CM.pulley('big').translate((d[0], N.Z_D, N.DRUM_Z0))


PRINTS = {
    'pc': dict(dat='mm507-243-901-pulley-big-c.dat', title='MM507 243 901 Big Pulley C (printed)', stl='901-pulley-big.stl',
               label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(_pul('big', CX, N.Z_C - CM.T / 2, CZ))),
    'pg': dict(dat='mm507-243-901-pulley-small.dat', title='MM507 243 901 Small Pulley GL (printed)', stl='901-pulley-small.stl',
               label='901 작은 도르래', icon='lego/print-901-pulley-small.svg', make=lambda: mesh_of(_pul('small', N.GL[0], N.Z_G - CM.T / 2, N.GL[1]))),
    'pd': dict(dat='mm507-243-901-pulley-big-d.dat', title='MM507 243 901 Big Pulley drum DL (printed)', stl='901-pulley-big.stl',
               label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(_drum(N.DL))),
}


def _ym(r):
    return (r[0] + r[1]) / 2


def _joint(sup):
    """직각 이음 3칸(42003): 원점 = 가운데 핀 구멍, 제 Y = 길이(−Y 끝이 십자 구멍 → 9칸 축), 제 X = 십자 구멍 축, 제 Z = 핀 구멍 축(위아래)"""
    sg = -1 if sup[0] < 40 else 1
    return L.place('perp_red22', (sup[0] + sg * 8, N.Z_D, sup[1]), z_to='+z', y_to='+x' if sg > 0 else '-x')


def _lock(sup):
    """직각 이음 3칸(32184, 축 2 + 가운데 핀): 원점 = 가운데, 제 Y = 길이(두 끝 십자 구멍 ±8), 제 X = 십자 구멍 축 → y, 길이는 위아래"""
    return L.place('perp_white18', (sup[0], _ym(N.Y_LOCK), (N.LOCK_Z + TOP) / 2), z_to='+x', y_to='+z')


def _belt():
    """끈 고리(갈색) + 뒤 가닥에 묶은 노랑 고무줄. n243.path3d 의 접점을 그대로 잇고, 바퀴에 감긴 곳은 호로."""
    S, _ = N.path3d()

    def arc_front(c, r, z_d, p, q, s, n=14):
        """앞에서 본 면(x, 높이)의 호: 가운데 c, 점 p → q, s = +1 반시계 / −1 시계"""
        a0 = math.atan2(p[1] - c[1], p[0] - c[0])
        a1 = math.atan2(q[1] - c[1], q[0] - c[0])
        d = (a1 - a0) % (2 * math.pi) if s > 0 else -((a0 - a1) % (2 * math.pi))
        return [(c[0] + r * math.cos(a0 + d * k / n), z_d, c[1] + r * math.sin(a0 + d * k / n)) for k in range(n + 1)]

    def arc_top(c, r, h, p, q, n=16):
        """위에서 본 면(x, 뒤)의 호, 반시계: 가운데 c=(x, 뒤), 점 p → q (위 글 (x, 뒤))"""
        a0 = math.atan2(p[1] - c[1], p[0] - c[0])
        a1 = math.atan2(q[1] - c[1], q[0] - c[0])
        d = (a1 - a0) % (2 * math.pi)
        return [(c[0] + r * math.cos(a0 + d * k / n), c[1] + r * math.sin(a0 + d * k / n), h) for k in range(n + 1)]

    c_r, gr_in = S[0][1], S[0][2]
    top_r, qr = S[1][1], S[1][2]
    back_r, back_l = S[2][1], S[2][2]
    ql, top_l = S[3][1], S[3][2]
    gl_in, c_l = S[4][1], S[4][2]
    h = N.DL[1]
    pts = arc_front(N.C, N.RB, N.Z_C, c_l, c_r, +1)
    pts += arc_front(N.GR, N.RS, N.Z_G, gr_in, top_r, -1)
    pts += arc_top((N.DR[0], N.Z_D), N.RB, h, (qr[0], qr[2]), (back_r[0], back_r[2]))
    a = (back_r[0] + (back_l[0] - back_r[0]) * 0.32, back_r[2], h)
    b = (back_r[0] + (back_l[0] - back_r[0]) * 0.68, back_r[2], h)
    loop1 = pts + [a]
    pts2 = [b] + arc_top((N.DL[0], N.Z_D), N.RB, h, (back_l[0], back_l[2]), (ql[0], ql[2]))
    pts2 += arc_front(N.GL, N.RS, N.Z_G, top_l, gl_in, -1)
    # arc_front / arc_top 은 이미 입체 좌표(x, 뒤, 위)로 냄. GL 호 끝(gl_in) 다음은 C 호 첫 점(c_l)
    rope = L.string(pts2 + loop1, color='갈색')
    band = L.band('band_yellow', [a, b], normal='z', thick=1.6)
    return [rope, band]


STEPS = [
    dict(text='11×15 틀(하늘색) 두 개를 짧은 변이 아래로 가게 세워 40 mm(5칸) 떨어지게 마주 놓아요. 변 구멍은 왼쪽·아래쪽부터 세고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '9칸 축(연회색) 두 개에 부시(연회색)를 끼워 앞에서 아랫변 1번·11번 → 뒤 틀 아랫변 1번·11번까지 꿰고, 뒤에도 부시를 끼워요.',
         add=[L.frame(F1), L.frame(F2)]
             + [L.span('axle9', (x, N.AXL[0], 0), (x, N.AXL[1], 0)) for x in (0.0, 80.0)]
             + [L.along('bush', (x, y, 0), '+y') for x in (0.0, 80.0) for y in (-1.5 * FT, N.GAP + 1.5 * FT)]),
    dict(text='11칸 빔(자홍) 두 개를 앞 틀 앞에 겹쳐 가로로 대고, 양 끝을 3칸 핀(파랑)으로 왼변 7번·오른변 7번에 꽂아요.',
         add=[L.beam('beam11', (0, y, N.YB), (80, y, N.YB), hole='y') for y in (_ym(N.Y_BEAMS) - FT / 2, _ym(N.Y_BEAMS) + FT / 2)]
             + [L.along('pin3', (x, _ym((N.Y_BEAMS[0], 0)), N.YB), '+y') for x in (0.0, 80.0)]),
    dict(text='C: 7칸 축(노랑)을 앞에서 반 부시(노랑) → 2칸 빔(하늘색, 손잡이 팔, 십자 구멍) → 빔 둘의 6번 구멍 → (틀 안쪽 빈칸) → 부시 → 반 부시 차례로 꿰어요. 2칸 빔 둥근 구멍에 3칸 핀(파랑, 손잡이)을 앞으로 꽂아요.',
         add=[L.span('axle7', (CX, N.AXC[0], CZ), (CX, N.AXC[1], CZ)),
              L.along('half_bush', (CX, N.Y_CRANK[0] - HB / 2, CZ), '+y'),
              L.beam('beam2', (CX, _ym(N.Y_CRANK), CZ), (CX, _ym(N.Y_CRANK), CZ - 8), hole='y'),
              L.along('pin3', (CX, N.Y_CRANK[1] - 12, CZ - 8), '+y'),
              L.along('bush', (CX, -FT / 2, CZ), '+y'), L.along('half_bush', (CX, HB / 2, CZ), '+y')]),
    dict(text='틀 안쪽으로 나온 7칸 축에 901 큰 도르래(C) → 반 부시(노랑)를 끼워요. (그림은 뒤에서 본 모습)',
         add=[printed('pc'), L.along('half_bush', (CX, N.Z_C + CM.T / 2 + HB / 2, CZ), '+y')], view=dict(az=210, el=24)),
    dict(text='안내 풀리: 3칸 축(노랑) 두 개에 반 부시(노랑)를 끼워 앞에서 앞 틀 윗변 3번·9번에 꽂고, 틀 안쪽에 반 부시 → 901 작은 도르래(GL·GR) 차례로 끼워요.',
         add=[L.span('axle3', (g[0], N.AXG[0], g[1]), (g[0], N.AXG[1], g[1])) for g in (N.GL, N.GR)]
             + [L.along('half_bush', (g[0], y, g[1]), '+y') for g in (N.GL, N.GR) for y in (-FT - HB / 2, HB / 2)]
             + [printed('pg'), printed('pg', shift=(N.GR[0] - N.GL[0], 0, 0))]),
    dict(text='드럼 받침: 9칸 축(연회색) 두 개를 직각 이음 3칸(하양, 축 2 + 가운데 핀)의 한 끝 십자 구멍에 꿰고 앞에서 윗변 1번·11번에 꽂아요. '
              '하양 이음의 다른 끝 십자 구멍에 2칸 축(빨강)을 꿰어 왼변 13번·오른변 13번에 꽂아요 — 두 축이 한 이음을 지나 9칸 축이 돌지 않아요.',
         add=[L.span('axle9', (s[0], N.AXD[0], s[1]), (s[0], N.AXD[1], s[1])) for s in (N.SUP_L, N.SUP_R)]
             + [_lock(s) for s in (N.SUP_L, N.SUP_R)]
             + [L.span('axle2', (s[0], N.Y_LOCK[0], N.LOCK_Z), (s[0], 0.0, N.LOCK_Z)) for s in (N.SUP_L, N.SUP_R)],
         view=dict(zoom=1.2)),
    dict(text='틀 안쪽으로 나온 9칸 축에 부시 2개 → 반 부시 → 직각 이음 3칸(빨강, 십자 구멍 끝을 축에, 핀 구멍 둘이 바깥으로 위아래로 뚫리게) → 부시 → 반 부시 차례로 끼우고, '
              '뒤 틀 윗변 1번·11번에 꿴 뒤 반 부시로 막아요. (그림은 뒤에서 본 모습)',
         add=[L.along(k, (s[0], y, s[1]), '+y') for s in (N.SUP_L, N.SUP_R)
              for k, y in (('bush', 4.0), ('bush', 12.0), ('half_bush', 18.0), ('bush', N.Z_BLK0 + N.BLK + 4), ('half_bush', N.Z_BLK0 + N.BLK + 10),
                           ('half_bush', N.GAP + FT + HB / 2))]
             + [_joint(s) for s in (N.SUP_L, N.SUP_R)],
         view=dict(az=215, el=30)),
    dict(text='빨강 이음의 가운데 핀 구멍에 축 핀(황갈색)을 아래에서 꽂고, 위로 나온 축에 901 큰 도르래(드럼 DL·DR)를 눕혀 끼워요. 드럼 구멍 하나에 3칸 핀(파랑)을 꽂아 도는 것이 보이게 해요.',
         add=[L.span('axle_pin_free', (d[0], N.Z_D, TOP - N.BLK / 2), (d[0], N.Z_D, TOP + N.BLK / 2 + 8)) for d in (N.DL, N.DR)]
             + [printed('pd'), printed('pd', shift=(N.DR[0] - N.DL[0], 0, 0))]
             + [L.along('pin3', (d[0] + 8, N.Z_D, N.DRUM_Z0 + 12), '+z') for d in (N.DL, N.DR)],
         view=dict(zoom=1.2)),
    dict(text='끈 고리에 노랑 고무줄을 이어 벨트를 걸어요: C 밑 → GR 왼쪽으로 올라 꼭대기 → 오른쪽으로 곧게 DR 앞 → DR 바깥 → DR 뒤 → 뒤 가닥으로 곧게 DL 뒤 → DL 바깥 → DL 앞 → GL 꼭대기 → GL 오른쪽으로 내려 C 밑. '
              '손잡이로 C 를 돌리면 벨트가 4분의 1 바퀴 비틀려 두 드럼이 위에서 볼 때 같은 쪽으로 돌아요.',
         add=_belt()),
]

AFTER = [N.GUIDE['steps'][-1]]
