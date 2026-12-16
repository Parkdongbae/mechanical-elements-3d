# 075 왕복 운동 래칫(구멍판 방식) — 톱니 바퀴 · 흔들 막대 · 미는 폴 · 멈춤 폴 · 이음 막대
# 3D 모델 src/mm507/models/m075.ts(키트 kit/k074.ts), 설계표 docs/mm507-sheets/075.md. 좌표 mm = 모델 × 50(자리는 구멍으로 옮김).
#   x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 원리(모델과 같음): 이음 막대(손잡이 꼬치에 달림)가 위아래로 오가면 흔들 막대가 바퀴 축 둘레로 흔들려요.
#   흔들 막대 긴 팔 끝에 달린 미는 폴(톱니를 미는 갈고리)이 톱니 바퀴의 톱니 곧은 면을 밀어 바퀴가 한쪽으로만 돌아요(막대를 내릴 때).
#   막대를 올릴 때는 미는 폴이 톱니 등을 타 넘어 제자리로 돌아오고, 멈춤 폴이 바퀴가 거꾸로 돌지 못하게 붙잡아요.
# 출력으로 바꾼 곳(자세히는 GUIDE.simplify):
#   · 폴 둘은 모델처럼 제 무게로 이에 내려앉아요(스프링·고무줄 없음). 무게중심과 축 마찰로 여유 3배 이상을 계산해 확인해요.
#   · 톱니는 36개(한 왕복에 2칸) 대신 18개(한 왕복에 1칸)로 키웠어요(같은 20도). 36개는 이 깊이가 3.5 mm 라 출력이 안 돼요.
#   · 흔들 막대에 폴이 달린 곳(긴 팔 끝)을 바퀴에서 더 떼어(43 → 47 mm) 폴 허브가 이 끝에 걸리지 않게 했어요.
#   · 고리를 9개에서 4개로: 바퀴·멈춤 폴은 뒤 돋을(0~2 mm)이 뒤판에 닿고, 안내판은 뒤 받침 기둥으로 서고, 흔들 막대 짧은 팔 끝은 앞 돋을이 막대 앞을 받쳐요.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, unary_union

import core as K

NO = 75
NAME = "왕복 운동 래칫"
MODEL = "m075"

DEG = math.pi / 180

# ═════════════════ 자리와 치수 ═════════════════
# 3D 모델 값(m075.ts): 바퀴 중심 (0, 85), 긴 팔 43, 짧은 팔 19.5, 이음 막대 47.5, 안내 홈 x 17.2, 한 왕복 20°
WHEEL_H = "K8"                    # 톱니 바퀴·흔들 막대 축
HOLD_H = "L13"                    # 멈춤 폴 축
SUP_H = ("M1", "M4")              # 안내판을 받치는 꼬치 둘
O = K.hole(WHEEL_H)               # (0, 90)
HOLD_XY = K.hole(HOLD_H)          # (10, 140)
HOLD = (HOLD_XY[0] - O[0], HOLD_XY[1] - O[1])   # 바퀴 중심에서 본 자리 (10, 50)
SUP = [K.hole(h) for h in SUP_H]  # (20, 20), (20, 50)

# ── 톱니 바퀴(톱니 18개, 시계 방향으로만 돎: 가파른 곧은 면이 반시계 쪽을 봄) ──
NT = 18
PA = 360.0 / NT                   # 20° = 한 왕복에 도는 각
RO, RI = 39.0, 32.0               # 이끝·이뿌리 반지름(이 깊이 7)
FLAT = 3.5                        # 이끝 평평한 폭(각, 약 2.4 mm)
WIN = (13.0, 25.0, 5, 46.0)       # 바퀴살 창: 반지름 13~25, 5개, 각 46°
Z_WH = (2.0, 10.0)                # 바퀴 z (뒤 돋을 0~2 가 뒤판에 닿아 고리 대신)
Z_BK = (0.0, 2.0)                 # 바퀴·멈춤 폴의 뒤 돋을 z
BOSS_R = 4.9                      # 뒤 돋을·받침 기둥 반지름(구멍 둘레 살 2.2)
OM0 = 120.5                      # 처음 바퀴 로컬 0°(곧은 면 하나)가 가리키는 세계 각

# ── 흔들 막대(바퀴 앞에서 같은 축을 헐겁게 돎) ──
RA = 47.0                         # 긴 팔(미는 폴 핀까지)
RQ = 19.5                         # 짧은 팔(이음 막대 핀까지)
QANG = -174.0                     # 짧은 팔 방향(긴 팔에서 174° 돌아선 쪽)
A0 = 159.5                        # 쉬는 때 긴 팔 각(모델과 같음)
TSTROKE = 30.0                    # 안내판 홈이 정해 주는 한 번 왕복의 팔 각(모델 23° 에 여유 7°)
SLACK = 3.0                       # 헛걸음 각(모델과 같음 3°)
ARM_W = 9.0
HUB_R = 9.0
BOSS_P, BOSS_Q = 6.5, 7.0
Z_D = (12.0, 20.0)                # 흔들 막대 z (바퀴 앞 고리 10~12)

# ── 이음 막대와 안내판 ──
LC = 47.5                         # 이음 막대 길이(모델 0.95)
SX = 20.0                         # 손잡이 꼬치(미끄럼 핀)의 세로선 x(모델 17.2 → 구멍 줄 M)
ROD_W = 8.0
BOSS_C, BOSS_S = 6.5, 7.0
Z_QB = (20.0, 24.0)               # 흔들 막대 짧은 팔 끝 앞 돋을(막대 앞뒤로 기울어도 안내판에 안 닿게 막대를 앞으로 띄움, 고리 대신)
Z_C = (24.5, 31.5)                # 이음 막대 판 z
Z_CS = (24.5, 33.0)               # 손잡이 쪽 두꺼운 눈(꼬치 8.5 mm 물림)
SLOT_C = 1.2                      # 홈 폭 = 꼬치 + 1.2
PL_W = 12.0
Z_G = (12.0, 20.0)                # 안내판 z(뒤에 받침 기둥 0~12)

# ── 폴(톱니 바퀴와 같은 층) ──
Z_PW = (2.0, 10.0)
CLEAR = 1.5                       # 폴 안쪽 가장자리와 이끝 원 사이 틈
BEAK = 0.42                       # 부리 폭(피치의 비율)
W_BASE, W_TIP = 11.0, 5.0         # 폴 막대 폭(받침 쪽, 부리 쪽)
RND = 1.3                         # 부리 끝 둥글리기 반지름
HUB_PAWL = 6.0                    # 폴 핀 허브 반지름(구멍 Ø5.6 둘레 살 3.2)
TIPH = 40.5                       # 멈춤 폴 부리가 닿는 곧은 면의 세계 각(바퀴 처음 자리)

# ── 꼬치(길이 mm, 앞 끝 z) ──
SK_WHEEL = (30, 24.0)             # K8: 바퀴(뒤 돋을 포함) 0~10, 고리 10~12, 흔들 막대 12~20, 고리 20~22
SK_HOLD = (20, 14.0)              # L13: 멈춤 폴(뒤 돋을 포함) 0~10, 고리 10~12
SK_SUP = (25, 19.0)               # M1·M4: 안내판 받침 기둥 0~12, 안내판 12~20(안에 7 mm 물림)
SK_PIN = (20, 21.0)               # 미는 폴 핀: z 1~21(흔들 막대에 꼭 끼고 폴 둘레를 돎)
Z_PIN0 = 1.0
SK_Q = (25, 37.0)                 # 이음 막대 핀: z 12~37(흔들 막대에 꼭 끼고 막대는 둘레를 돎)
Z_Q0 = 12.0
SK_S = (45, 58.0)                 # 손잡이 꼬치: z 13~58(막대 눈에 꼭 끼고 안내판 홈 속을 오감)
Z_S0 = 13.0
GRIP_Z = 45.0                     # 손으로 잡는 곳(앞 13 mm)

RHO_PLA = 1.24e-3                 # g/mm³
FILL = 0.55                       # 채움 20 %·벽 3겹일 때 실제 무게 / 꽉 찬 무게(어림)
G_ACC = 9.81e-3                   # N/g
MU = 0.3                          # PLA 끼리·꼬치 마찰 계수(넉넉하게)


# ═════════════════ 도우미 ═════════════════
def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def sector(r0, r1, d0, d1, c=(0.0, 0.0), n=32):
    ds = np.linspace(d0, d1, n)
    return Polygon([pol(r1, d, c) for d in ds] + [pol(r0, d, c) for d in ds[::-1]])


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def vol(m):
    return float(m.volume())


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048·049 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    """출력 자세: 바닥 z = 0, 가운데를 원점 가까이"""
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _tr(g, p):
    return affinity.translate(g, p[0], p[1])


def _rot(g, deg, c=(0.0, 0.0)):
    return affinity.rotate(g, deg, origin=c)


def _hole_r(m, z, xy):
    """부품을 z 높이에서 잘라, 자리 xy 에서 가장 가까운 살까지 거리(= 구멍 반지름)"""
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


# ═════════════════ 톱니 바퀴 ═════════════════
@lru_cache(None)
def wheel_outline():
    """톱니 윤곽(바퀴 중심이 원점). 곧은 면은 로컬 각 −20k° 에서 뿌리 → 이끝으로 올라가고, 이끝에서 시계 쪽으로 평평한 끝 + 비탈이 다음 뿌리까지 내려가요."""
    pts = []
    for k in range(NT):
        g = -k * PA
        pts += [pol(RI, g), pol(RO, g), pol(RO, g - FLAT)]
    return Polygon(pts).buffer(0)


@lru_cache(None)
def wheel_plan_local():
    wins = [sector(WIN[0], WIN[1], 36 + 72 * k - WIN[3] / 2, 36 + 72 * k + WIN[3] / 2) for k in range(WIN[2])]
    return wheel_outline().difference(unary_union(wins)).difference(K.turn_hole()).buffer(0)


def wheel_rot(w):
    """바퀴 로컬 → 세계 각(도). w = 시계 방향으로 돈 누적 각"""
    return OM0 - w


def wheel_shape(w):
    """바퀴 바깥 윤곽(바퀴 중심 원점, 침범 검사용)"""
    return _rot(wheel_outline(), wheel_rot(w))


def boss_plan(c=(0.0, 0.0), fit=False):
    """뒤 돋을 윤곽(구멍 둘레 원판, 가운데는 도는 구멍 — 받침 기둥은 꼭 끼는 구멍)"""
    return circ(BOSS_R, c).difference(K.fit_hole(*c) if fit else K.turn_hole(*c)).buffer(0)


def wheel_asm_local():
    """바퀴 + 뒤 돋을(바퀴 중심 원점, 조립 z)"""
    return K.prism(wheel_plan_local(), *Z_WH) + K.prism(boss_plan(), *Z_BK)


def wheel_solid(w):
    m = wheel_asm_local().rotate((0.0, 0.0, wheel_rot(w)))
    return m.translate((O[0], O[1], 0.0))


def wheel_print():
    """앞면을 바닥에 놓고 뒤 돋을이 위로 오게(받침 없이)"""
    return _place(wheel_asm_local().rotate((180.0, 0.0, 0.0)))


# ═════════════════ 폴(미는 폴·멈춤 폴) ═════════════════
def pawl_design(P, tip_a):
    """바퀴 중심이 원점일 때, 핀 P(바퀴 중심에서 본 자리)에 달고 부리 앞면이 세계 각 tip_a 의 곧은 면 뿌리에 닿는 폴 윤곽(바퀴 좌표).
    kit/k074.ts 의 pawlShape 를 mm 로 옮긴 것: 안쪽 가장자리는 이끝 원(RO + CLEAR)을 따라가고 부리만 이 사이로 내려가요."""
    rP = math.hypot(*P)
    aP = math.degrees(math.atan2(P[1], P[0]))
    rC = RO + CLEAR
    bk = BEAK * PA
    tip = pol(RI, tip_a)
    n = 16
    rIn0 = max(rC, rP - W_BASE / 2)
    b0 = pol(rC, tip_a + bk)
    b1 = pol(rIn0, aP)
    inner, outer = [], []
    for i in range(n + 1):
        t = i / n
        x = b0[0] + (b1[0] - b0[0]) * t
        y = b0[1] + (b1[1] - b0[1]) * t
        rr = max(rC, math.hypot(x, y))
        a = math.degrees(math.atan2(y, x))
        inner.append(pol(rr, a))
        outer.append(pol(rr + W_TIP + (W_BASE - W_TIP) * t, a))
    world = [tip] + inner
    e0, e1 = inner[n], outer[n]
    cx, cy = (e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2
    rr = math.hypot(e1[0] - e0[0], e1[1] - e0[1]) / 2
    a0 = math.atan2(e0[1] - cy, e0[0] - cx)
    for k in range(1, 10):
        world.append((cx + rr * math.cos(a0 - math.pi * k / 10), cy + rr * math.sin(a0 - math.pi * k / 10)))
    for i in range(n, -1, -1):
        world.append(outer[i])
    world.append(pol(rC + W_TIP, tip_a))
    g = Polygon(world).buffer(0)
    g = g.buffer(-RND, join_style=1).buffer(RND, join_style=1)
    return unary_union([g, circ(HUB_PAWL, P)]).buffer(0)   # 핀 둘레 허브(구멍 둘레 살을 늘 같게)


def PB(alpha):
    """미는 폴 핀 자리(바퀴 중심에서) — 긴 팔 끝"""
    return pol(RA, alpha)


@lru_cache(None)
def pawl_b_local():
    """미는 폴(핀이 원점). 긴 팔이 닿기 직전(A0 − 헛걸음) 자세가 설계 자세"""
    P = PB(A0 - SLACK)
    return _tr(pawl_design(P, OM0), (-P[0], -P[1]))


@lru_cache(None)
def pawl_h_local():
    return _tr(pawl_design(HOLD, TIPH), (-HOLD[0], -HOLD[1]))


def pawl_at(local, P, beta):
    return _tr(_rot(local, beta), P)


def pawl_part(local):
    return local.difference(K.turn_hole()).buffer(0)


def pawl_b_solid(P, beta):
    return K.prism(_tr(_rot(pawl_part(pawl_b_local()), beta), (P[0] + O[0], P[1] + O[1])), *Z_PW)


def pawl_h_asm_local():
    """멈춤 폴 + 뒤 돋을(축이 원점, 조립 z)"""
    return K.prism(pawl_part(pawl_h_local()), *Z_PW) + K.prism(boss_plan(), *Z_BK)


def pawl_h_solid(beta):
    m = pawl_h_asm_local().rotate((0.0, 0.0, beta))
    return m.translate((HOLD[0] + O[0], HOLD[1] + O[1], 0.0))


def pawl_b_print():
    return _place(K.prism(pawl_part(pawl_b_local()), *Z_PW))


def pawl_h_print():
    """앞면을 바닥에 놓고 뒤 돋을이 위로 오게"""
    return _place(pawl_h_asm_local().rotate((180.0, 0.0, 0.0)))


# ═════════════════ 흔들 막대 · 이음 막대 · 안내판 ═════════════════
def q_local():
    return pol(RQ, QANG)


@lru_cache(None)
def rocker_local():
    """흔들 막대(바퀴 축이 원점, 긴 팔이 +x). 두 팔은 거의 일직선(174°)"""
    q = q_local()
    g = unary_union([circ(HUB_R), K.stadium((0.0, 0.0), (RA, 0.0), ARM_W), K.stadium((0.0, 0.0), q, ARM_W),
                     circ(BOSS_P, (RA, 0.0)), circ(BOSS_Q, q)])
    g = g.difference(K.turn_hole()).difference(K.fit_hole(RA, 0.0)).difference(K.fit_hole(*q))
    return g.buffer(0)


def q_of(alpha):
    """이음 막대 위쪽 핀(짧은 팔 끝) 자리(바퀴 중심에서)"""
    return pol(RQ, alpha + QANG)


def s_of(alpha):
    """손잡이 꼬치(미끄럼 핀) 자리(바퀴 중심에서): x 는 SX, y 는 이음 막대 길이로"""
    q = q_of(alpha)
    sx = SX - O[0]
    return (sx, q[1] - math.sqrt(LC * LC - (q[0] - sx) ** 2))


def alpha_of_s(sy):
    """손잡이 꼬치 높이(바퀴 중심에서 본 y) → 긴 팔 각(도). 이분법"""
    lo, hi = 100.0, 175.0          # s_of 는 이 범위에서 각이 클수록 높아져요
    for _ in range(50):
        mid = (lo + hi) / 2
        if s_of(mid)[1] < sy:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


A1 = A0 - TSTROKE                 # 한 번 다 내린 때 긴 팔 각


def rocker_asm_local():
    """흔들 막대 + 짧은 팔 끝 앞 돋을(바퀴 축이 원점, 긴 팔이 +x, 조립 z)"""
    q = q_local()
    return K.prism(rocker_local(), *Z_D) + K.prism(circ(BOSS_R, q).difference(K.fit_hole(*q)).buffer(0), *Z_QB)


def rocker_solid(alpha, shift=(0.0, 0.0)):
    m = rocker_asm_local().rotate((0.0, 0.0, alpha))
    return m.translate((O[0] + shift[0], O[1] + shift[1], 0.0))


def rocker_print():
    return _place(rocker_asm_local())


@lru_cache(None)
def rod_local():
    """이음 막대(위쪽 눈 Q 가 원점, 아래쪽 눈 S 가 +x 로 LC). 판 z 22.5~29.5, 아래 눈만 32.5 까지"""
    S = (LC, 0.0)
    body = unary_union([K.stadium((0.0, 0.0), S, ROD_W), circ(BOSS_C), circ(BOSS_S, S)])
    return body.difference(K.turn_hole()).difference(K.fit_hole(*S)).buffer(0)


def rod_asm_local():
    S = (LC, 0.0)
    boss = circ(BOSS_S - 0.6, S).difference(K.fit_hole(*S))        # 앞쪽 턱은 조금 가늘게(옆면이 겹치지 않게)
    return K.prism(rod_local(), *Z_C) + K.prism(boss, Z_C[1], Z_CS[1])


def rod_solid(alpha):
    q = q_of(alpha)
    s = s_of(alpha)
    ang = math.degrees(math.atan2(s[1] - q[1], s[0] - q[0]))
    m = rod_asm_local().rotate((0.0, 0.0, ang))
    return m.translate((q[0] + O[0], q[1] + O[1], 0.0))


def rod_print():
    return _place(rod_asm_local())


# 안내판 홈: 손잡이 꼬치 중심이 가는 구간(막대를 올린 자리 ~ 다 내린 자리)
S_TOP = s_of(A0)[1] + O[1]        # 쉴 때 손잡이 꼬치 높이(절대 y)
S_BOT = s_of(A1)[1] + O[1]        # 다 내린 때
SLOT_W = K.SKEWER_D + SLOT_C


@lru_cache(None)
def guide_plan():
    g = K.stadium(SUP[0], SUP[1], PL_W)
    slot = K.stadium((SX, S_BOT), (SX, S_TOP), SLOT_W)
    return g.difference(slot).difference(K.fit_hole(*SUP[0])).difference(K.fit_hole(*SUP[1])).buffer(0)


def guide_solid():
    """안내판 + 뒤 받침 기둥 둘(뒤판 앞면 z 0 까지, 고리 대신)"""
    m = K.prism(guide_plan(), *Z_G)
    for p in SUP:
        m = m + K.prism(boss_plan(p, True), 0.0, Z_G[0])
    return m


def guide_print():
    """앞면을 바닥에 놓고 받침 기둥이 위로 오게"""
    return _place(guide_solid().rotate((180.0, 0.0, 0.0)))


# ═════════════════ 움직임 흉내(평면 윤곽을 실제로 움직여 닿음을 풀어요) ═════════════════
# 바퀴 중심이 원점. 상태: 긴 팔 각 alpha, 바퀴가 시계로 돈 누적 w, 두 폴이 핀 둘레로 돈 각(설계 자세 기준, 반시계 +).
# 폴은 제 무게로 내려앉고(각이 줄어듦, 닿을 때까지), 윤곽에 막히면 들려요(각이 늘어남).
# 내리는 쪽(alpha 가 줄어듦): 미는 폴 부리가 곧은 면에 막혀 바퀴를 시계로 밀어요. 올리는 쪽: 미는 폴이 이 등에 얹혀 들려요.
# slip=1 이면 올릴 때·쉴 때 바퀴가 폴(제 무게)에 눌려 곧은 면에 닿을 때까지 거꾸로 밀리는 것까지 따라가요(가장 나쁜 경우),
# slip=0 이면 바퀴가 마찰로 그 자리에 멈춰 있어요(다른 쪽 가장 나쁜 경우). 실제는 그 사이예요.
def _ov(a, b):
    return a.intersection(b).area > 1e-6


def _fall(local, P, b, Wp, maxd=70.0):
    if _ov(pawl_at(local, P, b), Wp):
        return None
    d, step = 0.0, 1.0
    while d < maxd and not _ov(pawl_at(local, P, b - d - step), Wp):
        d += step
    if d >= maxd:
        return b - maxd
    lo, hi = d, d + step
    for _ in range(16):
        m = (lo + hi) / 2
        if _ov(pawl_at(local, P, b - m), Wp):
            hi = m
        else:
            lo = m
    return b - lo


def _lift(local, P, b, Wp, maxd=90.0):
    if not _ov(pawl_at(local, P, b), Wp):
        return b
    d, step = 0.0, 0.5
    while d < maxd and _ov(pawl_at(local, P, b + d + step), Wp):
        d += step
    if d >= maxd:
        return None
    lo, hi = d, d + step
    for _ in range(16):
        m = (lo + hi) / 2
        if _ov(pawl_at(local, P, b + m), Wp):
            lo = m
        else:
            hi = m
    return b + hi


class Mech:
    def __init__(self, slip=1, w0=0.0, play=None):
        self.slip = slip
        self.w = w0
        self.alpha = A0
        self.play = play or {}
        self.pb = (self.play.get("bx", 0.0), self.play.get("by", 0.0))
        self.ph = (HOLD[0] + self.play.get("hx", 0.0), HOLD[1] + self.play.get("hy", 0.0))
        self.bad = []
        Wp = wheel_shape(self.w)
        self.bB = _lift(pawl_b_local(), self.P(A0), 0.0, Wp)
        self.bH = _lift(pawl_h_local(), self.ph, 0.0, Wp)
        self.settle()

    def P(self, alpha):
        p = PB(alpha)
        return (p[0] + self.pb[0], p[1] + self.pb[1])

    def _poly(self, k):
        if k == "B":
            return pawl_at(pawl_b_local(), self.P(self.alpha), self.bB)
        return pawl_at(pawl_h_local(), self.ph, self.bH)

    def settle(self):
        Wp = wheel_shape(self.w)
        nb = _fall(pawl_b_local(), self.P(self.alpha), self.bB, Wp)
        if nb is None:
            self.bad.append(("미는 폴이 바퀴에 박힘", self.alpha, self.w))
        else:
            self.bB = nb
        nh = _fall(pawl_h_local(), self.ph, self.bH, Wp)
        if nh is None:
            self.bad.append(("멈춤 폴이 바퀴에 박힘", self.alpha, self.w))
        else:
            self.bH = nh

    def hold_lift(self):
        r = _lift(pawl_h_local(), self.ph, self.bH, wheel_shape(self.w))
        if r is None:
            self.bad.append(("멈춤 폴이 걸려 안 들림", self.alpha, self.w))
        else:
            self.bH = r

    def relax(self):
        """바퀴가 두 폴 중 먼저 닿는 곧은 면에 막힐 때까지 거꾸로 밀려요(slip=1)"""
        if self.slip != 1:
            return
        n = 0
        while n < 800:
            w2 = self.w - 0.05
            Wp = wheel_shape(w2)
            if _ov(self._poly("B"), Wp) or _ov(self._poly("H"), Wp):
                break
            self.w = w2
            self.settle()
            n += 1

    def move(self, alpha):
        d = alpha - self.alpha
        self.alpha = alpha
        P = self.P(alpha)
        if d < 0:
            m = 0
            while _ov(pawl_at(pawl_b_local(), P, self.bB), wheel_shape(self.w)) and m < 600:
                self.w += 0.02
                m += 1
            if m >= 599:
                self.bad.append(("미는 폴이 바퀴를 못 밂", alpha, self.w))
            elif m > 0:
                self.hold_lift()
            self.settle()
        else:
            r = _lift(pawl_b_local(), P, self.bB, wheel_shape(self.w))
            if r is None:
                self.bad.append(("미는 폴이 이 등을 못 탐", alpha, self.w))
                return
            self.bB = r
            self.settle()
            self.relax()
        self.hold_lift()

    def snap(self):
        return dict(alpha=self.alpha, w=self.w, bB=self.bB, bH=self.bH)


def run_cycles(slip=1, n=4, w0=0.0, play=None, step=0.5, stroke=TSTROKE, a0=A0):
    """긴 팔을 a0 에서 stroke 만큼 내렸다 올리기를 n 번. (기록, 장치)를 돌려줘요. 기록은 매 걸음의 상태"""
    M = Mech(slip, w0, play)
    log = [M.snap()]
    ns = int(round(stroke / step))
    for _ in range(n):
        for i in range(1, ns + 1):
            M.move(a0 - stroke * i / ns)
            log.append(M.snap())
        for i in range(1, ns + 1):
            M.move(a0 - stroke + stroke * i / ns)
            log.append(M.snap())
    return log, M


@lru_cache(None)
def _cycles(slip, n, w0=0.0, step=0.5, stroke=TSTROKE, play=None):
    pl = dict(play) if play else None
    log, M = run_cycles(slip, n, w0, pl, step, stroke)
    return log, tuple(M.bad)


def _ns(step=0.5, stroke=TSTROKE):
    return int(round(stroke / step))


def per_cycle(log, step=0.5, stroke=TSTROKE):
    """한 왕복이 끝날 때마다 바퀴가 도는 누적 각"""
    k = 2 * _ns(step, stroke)
    return [log[i * k]["w"] for i in range(0, (len(log) - 1) // k + 1)]


# ═════════════════ 입체(조립 좌표) ═════════════════
def _abs(p):
    return (p[0] + O[0], p[1] + O[1])


def sk_wheel():
    return _sk(*O, -K.BOARD_T, SK_WHEEL[1])


def sk_hold():
    return _sk(*HOLD_XY, -K.BOARD_T, SK_HOLD[1])


def sk_sup(i):
    return _sk(*SUP[i], -K.BOARD_T, SK_SUP[1])


def sk_pin(alpha):
    p = _abs(PB(alpha))
    return _sk(p[0], p[1], Z_PIN0, SK_PIN[1])


def sk_q(alpha):
    q = _abs(q_of(alpha))
    return _sk(q[0], q[1], Z_Q0, SK_Q[1])


def sk_handle(alpha):
    s = _abs(s_of(alpha))
    return _sk(s[0], s[1], Z_S0, SK_S[1])


Z_RING_Q = Z_C[1] + 0.5           # 이음 막대 핀 앞 고리 z 시작(막대 앞 0.5 mm 놀음)


def rings_wheel():
    return [_ring(*O, 10.0), _ring(*O, 20.0)]


def rings_hold():
    return [_ring(*HOLD_XY, 10.0)]


def rings_q(alpha):
    q = _abs(q_of(alpha))
    return [_ring(q[0], q[1], Z_RING_Q)]


def back_plate():
    holes = None
    for h in (WHEEL_H, HOLD_H, *SUP_H):
        c = _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
        holes = c if holes is None else holes + c
    bx = K.BOARD_X
    by = K.BOARD_Y
    return mf.Manifold.cube((bx[1] - bx[0], by[1] - by[0], K.BOARD_T)).translate((bx[0], by[0], -K.BOARD_T)) - holes


def base_plate():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0] + 10, K.BASE_TOP, 63.0 + K.BOARD_T)).translate((K.BOARD_X[0] - 5, 0.0, -K.BOARD_T))


def statics():
    s = [("안내판", guide_solid()), ("바퀴 축 꼬치", sk_wheel()), ("멈춤 폴 축 꼬치", sk_hold()),
         ("안내판 받침 꼬치 M1", sk_sup(0)), ("안내판 받침 꼬치 M4", sk_sup(1)), ("뒤판", back_plate()), ("바닥판", base_plate())]
    for i, r in enumerate(rings_wheel()):
        s.append((f"바퀴 축 고리{i + 1}", r))
    for i, r in enumerate(rings_hold()):
        s.append((f"멈춤 폴 축 고리{i + 1}", r))
    return s


def movers(st, shift_b=(0.0, 0.0)):
    a, w, bB, bH = st["alpha"], st["w"], st["bB"], st["bH"]
    qr = rings_q(a)
    return [("톱니 바퀴", wheel_solid(w)), ("미는 폴", pawl_b_solid(PB(a), bB)), ("멈춤 폴", pawl_h_solid(bH)),
            ("흔들 막대", rocker_solid(a)), ("이음 막대", rod_solid(a)), ("미는 폴 핀", sk_pin(a)), ("이음 막대 핀", sk_q(a)),
            ("핀 고리", qr[0]), ("손잡이 꼬치", sk_handle(a))]


def _bb_hit(a, b, pad=0.2):
    A, B = a.bounding_box(), b.bounding_box()
    return not (A[3] < B[0] - pad or B[3] < A[0] - pad or A[4] < B[1] - pad or B[4] < A[1] - pad or A[5] < B[2] - pad or B[5] < A[2] - pad)


def overlaps(states):
    st = statics()
    worst, bad, n = 0.0, [], 0
    for r in states:
        mv = movers(r)
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                if not _bb_hit(mv[i][1], mv[j][1]):
                    continue
                v = vol(mv[i][1] ^ mv[j][1])
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {mv[j][0]}(긴 팔 {r['alpha']:.1f}°) {v:.2f}")
            for sn, sm in st:
                if not _bb_hit(mv[i][1], sm):
                    continue
                v = vol(mv[i][1] ^ sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {sn}(긴 팔 {r['alpha']:.1f}°) {v:.2f}")
    return bad, worst, n


def sample_states():
    """두 번째 왕복에서: 내릴 때·올릴 때 긴 팔 2.5° 마다 + 미는 폴·멈춤 폴이 가장 많이 들린 때"""
    log, _ = _cycles(1, 2)
    k = 2 * _ns()
    cyc = log[k:2 * k + 1]
    pick = [cyc[i] for i in range(0, len(cyc), 5)]
    pick.append(max(cyc, key=lambda r: r["bB"]))
    pick.append(min(cyc, key=lambda r: r["bB"]))
    pick.append(max(cyc, key=lambda r: r["bH"]))
    return pick


# ═════════════════ 검사에 쓰는 계산 ═════════════════
def _com(local, P, b):
    g = pawl_at(pawl_part(local), P, b)
    return g.centroid.x, g.centroid.y


def _mass(local, z):
    return pawl_part(local).area * (z[1] - z[0]) * RHO_PLA * FILL


def back_room(st):
    """그 자세에서 바퀴가 거꾸로 얼마나(도) 돌 수 있나: 두 폴(제 무게로 내려앉으며)이 곧은 면에 막힐 때까지"""
    M = Mech(1)
    M.alpha, M.w, M.bB, M.bH = st["alpha"], st["w"], st["bB"], st["bH"]
    w0 = M.w
    M.relax()
    return w0 - M.w


def _play_key(d):
    return tuple(sorted(d.items()))


def _incr(slip, n, w0=0.0, play=None, step=1.0, stroke=TSTROKE):
    log, bad = _cycles(slip, n, w0, step, stroke, _play_key(play) if play else None)
    ws = per_cycle(log, step, stroke)
    return [b - a for a, b in zip(ws, ws[1:])], bad, ws


def _falls(log, key, push, thr=5.0):
    """두 번째 왕복에서 폴이 이끝을 넘어 떨어진 횟수(한 걸음에 thr° 넘게 내려감). push=True 면 내리는 반, False 면 올리는 반만 셈"""
    k = 2 * _ns()
    cyc = log[k:2 * k + 1]
    n = 0
    for a, b in zip(cyc, cyc[1:]):
        if (b["alpha"] < a["alpha"]) == push and a[key] - b[key] > thr:
            n += 1
    return n


def _sep3(circle_xy, r, z0, z1, parts):
    """손잡이 꼬치(원기둥 z0~z1)와 다른 입체 사이 가장 짧은 거리(위에서 본 모양과 높이 범위로 어림, 모자라게 잼)"""
    out = []
    for name, m in parts:
        b = m.bounding_box()
        poly = K.D.man_project(m)
        dxy = max(0.0, poly.distance(Point(*circle_xy)) - r)
        dz = max(0.0, b[2] - z1, z0 - b[5])
        out.append((math.hypot(dxy, dz), name))
    return min(out)


MU_C = 0.3                        # 폴과 톱니 사이 마찰 계수(PLA 끼리, 넉넉하게)


def _wheel_inertia():
    """바퀴가 축 둘레로 도는 데 드는 관성(g·mm²) — 윤곽 안을 0.5 mm 격자로 쌓아 잼"""
    from shapely import contains_xy
    g = wheel_plan_local()
    x0, y0, x1, y1 = g.bounds
    X, Y = np.meshgrid(np.arange(x0, x1, 0.5) + 0.25, np.arange(y0, y1, 0.5) + 0.25)
    m = contains_xy(g, X, Y)
    return float((X ** 2 + Y ** 2)[m].sum() * 0.25 * (Z_WH[1] - Z_WH[0]) * RHO_PLA * FILL)


def hand_arm():
    """손잡이 1 mm 에 긴 팔(그리고 바퀴, 밀 때는 같이 돎)이 도는 각(rad/mm)의 거꾸로: 손잡이 높이 mm / 팔 rad"""
    return abs(s_of(A0)[1] - s_of(A1)[1]) / (TSTROKE * DEG)


def coast_limit():
    """밀기가 끝난 자리(바퀴가 마찰로 그 자리에 서 있는 쪽, 한 칸 지나 7° 앞)에서 바퀴가 기세로 더 돌아 다음 칸으로 넘어가려면
    두 폴을 들어 올리고 축 마찰을 이겨야 해요. 그 가장 높은 문턱 에너지(N·mm)와, 그만큼의 운동에너지를 주는 손잡이 빠르기(mm/s)"""
    log, _ = _cycles(0, 2)
    st = log[2 * _ns() + _ns()]
    M = Mech(0)
    M.alpha, M.w, M.bB, M.bH = st["alpha"], st["w"], st["bB"], st["bH"]
    P = M.P(M.alpha)
    mB, mH = _mass(pawl_b_local(), Z_PW), _mass(pawl_h_local(), Z_PW)
    cb0, ch0 = _com(pawl_b_local(), P, M.bB)[1], _com(pawl_h_local(), HOLD, M.bH)[1]
    m_w = wheel_plan_local().area * (Z_WH[1] - Z_WH[0]) * RHO_PLA * FILL
    e_fr = MU * m_w * G_ACC * K.TURN_D / 2                 # 축 마찰이 1 rad 돌 때 먹는 일(N·mm)
    w0 = st["w"]
    room = PA - (w0 % PA)                                  # 다음 칸에 닿기까지 남은 각
    best, k = 0.0, 1
    while k * 0.1 < room:
        M.w = w0 + k * 0.1
        Wp = wheel_shape(M.w)
        r = _lift(pawl_b_local(), P, M.bB, Wp)
        M.bB = r if r is not None else M.bB
        M.settle()
        M.hold_lift()
        e = e_fr * (k * 0.1 * DEG) + mB * G_ACC * (_com(pawl_b_local(), P, M.bB)[1] - cb0) + mH * G_ACC * (_com(pawl_h_local(), HOLD, M.bH)[1] - ch0)
        best = max(best, e)
        k += 1
    inertia = _wheel_inertia() * 1e-9                      # kg·m²
    omega = math.sqrt(2 * best * 1e-3 / inertia)           # rad/s (문턱 에너지 N·mm → J)
    return best, omega, omega * hand_arm()


def _outward_normal(wg, c):
    """바퀴 윤곽 wg 위(가까운) 점 c 에서 바깥으로 향한 단위 법선과 가까운 선 위의 점"""
    ring = wg.exterior
    pt = nearest_points(ring, Point(c))[0]
    d0 = ring.project(pt)
    a, b = ring.interpolate(d0 - 0.3), ring.interpolate(d0 + 0.3)
    tx, ty = b.x - a.x, b.y - a.y
    ln = math.hypot(tx, ty)
    nx, ny = ty / ln, -tx / ln
    if wg.contains(Point(pt.x + nx * 0.4, pt.y + ny * 0.4)):
        nx, ny = -nx, -ny
    return (nx, ny), (pt.x, pt.y)


def back_drag(states):
    """미는 폴이 이 등을 타고 올라갈 때(손잡이를 올림) 바퀴를 거꾸로(반시계) 끄는 돌림힘(N·mm)의 가장 큰 값.
    미는 폴은 폴 핀에 매달려 있으니 이 등이 받치는 힘 N 은 폴 무게 돌림힘 ÷ (핀에서 닿는 곳까지 N 의 팔 길이)이고,
    바퀴는 그 N 의 접선 몫과 마찰(μ·N, 폴이 도는 쪽으로)에 끌려요. 가장 나쁘게 N 의 팔은 2 mm 아래로 내려가지 않게 잡아요."""
    worst, nmax = 0.0, 0.0
    for a_, b_ in zip(states, states[1:]):
        if b_["alpha"] <= a_["alpha"] or b_["bB"] <= -20:
            continue
        P = PB(b_["alpha"])
        poly = pawl_at(pawl_b_local(), P, b_["bB"])
        wg = wheel_shape(b_["w"])
        it = poly.buffer(0.05).intersection(wg)
        if it.is_empty or it.area < 0.02:
            continue
        c = (it.centroid.x, it.centroid.y)
        (nx, ny), pc = _outward_normal(wg, c)
        mBw = _mass(pawl_b_local(), Z_PW) * G_ACC
        tau_g = mBw * (_com(pawl_b_local(), P, b_["bB"])[0] - P[0])
        arm = abs((c[0] - P[0]) * ny - (c[1] - P[1]) * nx)
        N = max(tau_g, 0.0) / max(arm, 2.0)
        rc = math.hypot(*c)
        ccw = (-c[1] / rc, c[0] / rc)
        fw = (-N * nx + MU_C * N * ccw[0], -N * ny + MU_C * N * ccw[1])        # 바퀴가 받는 힘
        tq = c[0] * fw[1] - c[1] * fw[0]                                          # 반시계(+) = 거꾸로 끄는 돌림힘
        worst = max(worst, tq)
        nmax = max(nmax, N)
    return worst, nmax


def hold_drag(states):
    """미는 폴이 물러나며 바퀴를 거꾸로 끄는 돌림힘(back_drag)이 멈춤 폴의 곧은 면에 걸릴 때, 폴을 들어 빼려는 돌림힘과
    폴 무게가 눌러 내리는 돌림힘의 비(가장 나쁜 자세·놀음·면 마찰 방향)"""
    tq_drag, n_max = back_drag(states)
    mH = _mass(pawl_h_local(), Z_PW)
    worst, e_max, n = 1e9, 0.0, 0
    for stt in states:
        for d in ((0.0, 0.0), (0.3, 0.3), (-0.3, -0.3), (0.3, -0.3), (-0.3, 0.3)):
            M = Mech(1, play=dict(hx=d[0], hy=d[1]))
            M.alpha, M.w, M.bB, M.bH = stt["alpha"], stt["w"], stt["bB"], stt["bH"]
            M.relax()
            Pp = M.ph
            hp = pawl_at(pawl_h_local(), Pp, M.bH)
            it = hp.buffer(0.05).intersection(wheel_shape(M.w))
            if it.is_empty or it.area < 0.02:
                continue
            c = it.centroid
            rc = math.hypot(c.x, c.y)
            f_h = tq_drag / rc                             # 그 돌림힘이 멈춤 폴 곧은 면에 걸리는 힘
            t = (-c.y / rc, c.x / rc)                      # 바퀴 면이 거꾸로(반시계) 움직이는 방향
            rad = (c.x / rc, c.y / rc)
            lever = (c.x - Pp[0], c.y - Pp[1])
            tau_g = mH * G_ACC * (_com(pawl_h_local(), Pp, M.bH)[0] - Pp[0])        # 무게가 폴을 시계 쪽(톱니 쪽)으로 내리는 돌림힘
            worst_up = 0.0
            for mu_s in (-MU_C, MU_C):                     # 면 마찰이 어느 쪽이든
                fv = (f_h * (t[0] + mu_s * rad[0]), f_h * (t[1] + mu_s * rad[1]))
                tau = lever[0] * fv[1] - lever[1] * fv[0]  # 반시계(+) 이면 폴을 들어 빼는 쪽
                worst_up = max(worst_up, tau)
            e_max = max(e_max, abs(lever[0] * t[1] - lever[1] * t[0]))
            ratio = tau_g / worst_up if worst_up > 1e-12 else 1e9
            worst = min(worst, ratio)
            n += 1
    return worst, e_max, tq_drag, n_max, n


def _tf(axis, deg, pivot):
    """pivot 을 지나는 axis 둘레로 deg 돌리는 3x4 변환"""
    a = np.array(axis, float)
    a /= np.linalg.norm(a)
    th = deg * DEG
    Kx = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    R = np.eye(3) + math.sin(th) * Kx + (1 - math.cos(th)) * (Kx @ Kx)
    p = np.array(pivot, float)
    return np.hstack([R, (p - R @ p).reshape(3, 1)])


def tilt_report():
    """이음 막대 위 눈이 핀 둘레로 놀음만큼 통째로 기울어도 막대가 안내판·앞 돋을·고리에 안 닿는지(입체로 기울여 겹친 부피를 잼).
    기울기 한계 = 눈 구멍과 핀 사이 놀음 / 눈 두께(atan). 막대 길이에 수직인 축(앞뒤로 눕는 쪽)과 길이 방향 축(옆으로 눕는 쪽) 둘 다 재고,
    안내판과는 앞뒤 놀음 0.5 mm 까지 더해 재요."""
    th = math.degrees(math.atan((K.TURN_D - K.SKEWER_D) / (Z_C[1] - Z_C[0])))
    zmid = (Z_C[0] + Z_C[1]) / 2
    worst_near, worst_guide, gap_min = 0.0, 0.0, 9e9
    for alpha in (A0, A1):
        q = _abs(q_of(alpha))
        s_ = _abs(s_of(alpha))
        d = np.array([s_[0] - q[0], s_[1] - q[1], 0.0])
        d /= np.linalg.norm(d)
        perp = np.array([-d[1], d[0], 0.0])
        rod = rod_solid(alpha)
        near = [rocker_solid(alpha), sk_q(alpha)] + rings_q(alpha)
        gd = guide_solid()
        for ax in (perp, d):
            for sg in (-1, 1):
                T = _tf(ax, sg * th, (q[0], q[1], zmid))
                r2 = rod.transform(T)
                for om in near:
                    worst_near = max(worst_near, vol(r2 ^ om))
                for dz in (-0.5, 0.0, 0.5):
                    worst_guide = max(worst_guide, vol(r2.translate((0, 0, dz)) ^ gd))
                gap_min = min(gap_min, r2.bounding_box()[2] - Z_G[1])
    sin = math.sin(th * DEG)
    return th, worst_near, worst_guide, gap_min, (zmid - Z_S0) * sin, (zmid - Z_G[1]) * sin


def order_report():
    """조립 순서를 입체로: 단계마다 새 부품이 끼워질 자리까지 앞(또는 뒤)에서 곧게 밀어 넣을 때 이미 끼운 부품·뒤판·바닥판에 걸리는지.
    z 방향으로 2.5 mm 씩 옮기며 겹친 부피를 재요. 흔들 막대 + 폴 핀 + 미는 폴은 한 덩어리로 끼워요(5단계)."""
    sd = steps3d()
    installed = [m for n_, m in statics() if n_ in ("뒤판", "바닥판")]
    bad, n_tests = [], 0
    for si, stp in enumerate(sd["steps"]):
        adds = stp["add"]
        groups = [[0, 1, 2], [3]] if si == 4 else [[i] for i in range(len(adds))]
        for grp in groups:
            items = [adds[i] for i in grp]
            back = len(items) == 1 and items[0]["kind"] == "skewer" and items[0].get("at") == WHEEL_H     # K8 꼬치만 뒤에서
            union = None
            for m in installed:
                union = m if union is None else union + m
            for dz in np.arange(0.0, 80.0 + 1e-9, 2.5):
                sh = -dz if back else dz
                for it in items:
                    n_tests += 1
                    v = vol(it["solid"].translate((0, 0, sh)) ^ union)
                    if v > 0.01:
                        bad.append(f"{si + 1}단계 {it.get('file') or it.get('at') or it['kind']} 를 {dz:g} mm 앞에서 밀어 넣을 때 {v:.2f}")
                        break
            for it in items:
                installed.append(it["solid"])
    return bad, n_tests


def check():
    rows = []
    cyc2, bad2, _ = _incr(1, 4, step=0.5)
    cyc0, bad0, _ = _incr(0, 4, step=0.5)
    # 1. 자리
    names = [K.name_of(*p) for p in (O, HOLD_XY, *SUP)]
    d_w = math.hypot(O[0] - 0.0, O[1] - 85.0)
    d_h = math.hypot(HOLD_XY[0] - 31.6, HOLD_XY[1] - 122.4)
    d_s = abs(SX - 17.2)
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위", all(names),
                      f"바퀴·흔들 막대 축 {WHEEL_H}, 멈춤 폴 축 {HOLD_H}, 안내판 받침 {SUP_H[0]}·{SUP_H[1]}. 모델 자리에서 바퀴 {d_w:.0f} mm, "
                      f"멈춤 폴 {d_h:.0f} mm(폴 허브가 이끝에 걸리지 않게 바퀴 위쪽으로), 손잡이 꼬치 줄 {d_s:.1f} mm 옮김"))
    # 2. 한 왕복에 몇 칸(손잡이 높이로 움직임)
    s_top, s_bot = s_of(A0)[1], s_of(A1)[1]
    drive_ok = abs(alpha_of_s(s_top) - A0) < 1e-3 and abs(alpha_of_s(s_bot) - A1) < 1e-3
    all_inc = cyc2[1:] + cyc0[1:]
    ok2 = not bad2 and not bad0 and all(abs(x - PA) < 0.15 for x in all_inc) and drive_ok
    rows.append(K.row("손잡이 한 왕복에 바퀴가 정확히 한 칸(20°)씩 돎(톱니 18개)", ok2,
                      f"손잡이 꼬치를 {s_top - s_bot:.1f} mm 내렸다 올리기를 4번(윤곽을 0.5° 씩 움직이며 풀이): 바퀴가 도는 각 "
                      f"{', '.join(f'{x:.2f}°' for x in cyc2)}(바퀴가 곧은 면에 거꾸로 밀리는 가장 나쁜 경우), "
                      f"{', '.join(f'{x:.2f}°' for x in cyc0)}(바퀴가 마찰로 그 자리에 멈춰 있는 다른 쪽 경우). 첫 왕복만 마찰 쪽에서 {cyc0[0] - PA:.0f}° 더 가고 그 뒤로는 늘 {PA:g}°(= 360 ÷ 톱니 {NT}개). "
                      f"실제는 그 사이예요" + (f". 풀이 중 문제: {bad2[:2]}{bad0[:2]}" if (bad2 or bad0) else "")))
    # 3. 바퀴를 어디서 시작해도 / 손잡이가 덜 내려가거나 더 내려가도 / 꼬치 놀음
    sweeps, ok3 = [], True
    for w0 in (0.0, 5.0, 10.0, 15.0):
        for slip in (0, 1):
            inc, bd, _ = _incr(slip, 3, w0=w0)
            ok3 &= not bd and all(abs(x - PA) < 0.2 for x in inc[1:])
            sweeps.append(f"처음 {w0:g}° {'마찰' if slip == 0 else '밀림'}:{inc[1]:.2f}°")
    dsd = (alpha_of_s(s_top + (SLOT_W - K.SKEWER_D) / 2) - A0)       # 홈 끝에서 꼬치가 더 가는 몫(각)
    st_lo, st_hi = TSTROKE - 2 * abs(dsd), TSTROKE + 2 * abs(dsd)
    for stk in (st_lo, st_hi):
        for slip in (0, 1):
            inc, bd, _ = _incr(slip, 3, stroke=stk)
            ok3 &= not bd and all(abs(x - PA) < 0.2 for x in inc[1:])
            sweeps.append(f"팔 {stk:.1f}° {'마찰' if slip == 0 else '밀림'}:{inc[1]:.2f}°")
    rows.append(K.row("바퀴를 어느 자리에서 시작해도, 손잡이를 덜·더 내려도(홈 끝 여유 포함) 한 칸씩", ok3,
                      f"홈은 꼬치 둘레 {(SLOT_W - K.SKEWER_D) / 2:.1f} mm 여유라 팔이 {st_lo:.1f}°~{st_hi:.1f}° 까지 갈 수 있어요(기준 {TSTROKE:g}° = 헛걸음 {SLACK:g}° + 한 칸 {PA:g}° + 여유 {TSTROKE - SLACK - PA:g}°). "
                      + ", ".join(sweeps)))
    # 4. 꼬치 놀음
    ok4, worst, txt = True, 0.0, []
    for i, (b, h) in enumerate([((0.4, 0.4), (0.3, 0.3)), ((-0.4, -0.4), (-0.3, -0.3)), ((0.4, -0.4), (0.3, -0.3)), ((-0.4, 0.4), (-0.3, 0.3)),
                                ((0.4, 0.4), (-0.3, -0.3)), ((-0.4, -0.4), (0.3, 0.3)), ((0.4, -0.4), (-0.3, 0.3)), ((-0.4, 0.4), (0.3, -0.3))]):
        pl = dict(bx=b[0], by=b[1], hx=h[0], hy=h[1])
        for slip in ((1,) if i >= 4 else (0, 1)):
            inc, bd, _ = _incr(slip, 3, play=pl)
            ok4 &= not bd and all(abs(x - PA) < 0.2 for x in inc[1:])
            worst = max(worst, max(abs(x - PA) for x in inc[1:]))
        txt.append(f"({b[0]:+.1f},{b[1]:+.1f})/({h[0]:+.1f},{h[1]:+.1f})")
    rows.append(K.row("꼬치·구멍 놀음 ±0.3 mm(미는 폴 축 ±0.4, 멈춤 폴 축 ±0.3)에서도 한 칸씩", ok4,
                      f"미는 폴 축과 멈춤 폴 축을 바퀴에 대해 {len(txt)}가지(모서리 조합)로 옮겨 3왕복씩 풀이: 한 왕복마다 도는 각이 {PA:g}° 에서 가장 많이 벗어난 값 {worst:.2f}°. 조합 {' '.join(txt)}"))
    # 5. 되돌릴 때 거꾸로 안 돎
    log1, _ = _cycles(1, 3)
    log0, _ = _cycles(0, 3)
    k = 2 * _ns()
    rooms = [back_room(s) for s in (log0[k:3 * k + 1][::6] + log1[k:3 * k + 1][::6])]
    gaps_ok = _falls(log1, "bB", False) == 1 and _falls(log1, "bH", True) == 1 and _falls(log1, "bH", False) == 0
    rows.append(K.row("올릴 때 바퀴가 거꾸로 끌려가지 않음(멈춤 폴), 폴 둘이 이 하나씩 타 넘음", max(rooms) < PA / 2 and gaps_ok,
                      f"왕복 내내 {len(rooms)}개 자세에서 바퀴를 거꾸로 돌려 보면 두 폴 중 하나의 곧은 면에 막힐 때까지 가장 많아야 {max(rooms):.1f}°(한 칸 {PA:g}° 의 절반 {PA / 2:g}° 아래). "
                      f"한 왕복에 미는 폴이 이끝을 넘어 떨어진 횟수 {_falls(log1, 'bB', False)}번(올릴 때), 멈춤 폴 {_falls(log1, 'bH', True)}번(바퀴가 돌 때)(톱니 하나씩)"))
    # 5b. 물러나는 미는 폴이 바퀴를 거꾸로 끌 때 멈춤 폴이 힘으로 붙잡는지, 그리고 바퀴가 기세로 넘쳐 도는 문턱
    ratio_d, e_h, tq_d, n_B, n_d = hold_drag(log1[k:3 * k + 1][::2])
    e_bar, om_c, v_c = coast_limit()
    rows.append(K.row("물러나는 미는 폴이 바퀴를 거꾸로 끌어도 멈춤 폴이 붙잡고 안 빠짐(힘)", n_d >= 5 and ratio_d >= 3,
                      f"미는 폴이 이 등 위로 올라갈 때 폴 무게를 비탈이 받치는 힘은 가장 큰 때 {n_B * 1000:.1f} mN, 그 힘의 접선 몫과 마찰 {MU_C:g} 이 바퀴를 거꾸로 끄는 돌림힘은 가장 큰 때 {tq_d:.3f} N·mm(바퀴 축 마찰은 막아 주니 빼고 잼). "
                      f"이 돌림힘이 멈춤 폴의 곧은 면에 걸리는 {n_d}가지 자세·놀음·면 마찰 방향에서 폴을 들어 빼려는 돌림힘보다 폴 무게가 눌러 내리는 돌림힘이 가장 작을 때 {min(ratio_d, 999):.0f}배(곧은 면이 미는 줄은 폴 축에서 가장 많아야 {e_h:.1f} mm 비껴 있어요). "
                      f"참고: 바퀴가 기세로 한 칸 더 넘어가려면 두 폴을 들고 축 마찰을 이겨야 하는 문턱 {e_bar:.3f} N·mm 를 넘는 운동에너지가 필요해요 = 바퀴가 {om_c:.1f} rad/s 보다 빠를 때 = 손잡이를 {v_c:.0f} mm/s 보다 빨리"
                      f"({S_TOP - S_BOT:.1f} mm 를 {(S_TOP - S_BOT) / v_c:.2f} 초보다 짧게) 밀 때. 천천히 밀라고 안내 글에 적었어요"))
    # 6. 폴 무게로 내려앉음
    mB, mH = _mass(pawl_b_local(), Z_PW), _mass(pawl_h_local(), Z_PW)
    dxs_b, dxs_h = [], []
    for s in log1[k:2 * k + 1]:
        P = PB(s["alpha"])
        dxs_b.append(_com(pawl_b_local(), P, s["bB"])[0] - P[0])
        dxs_h.append(_com(pawl_h_local(), HOLD, s["bH"])[0] - HOLD[0])
    fr_arm = MU * K.TURN_D / 2           # 축 마찰이 막는 팔 길이(mm): 마찰 돌림힘 = μ·무게·반지름
    ratio_b, ratio_h = min(dxs_b) / fr_arm, min(dxs_h) / fr_arm
    rows.append(K.row("폴 둘이 제 무게로 이에 내려앉음(무게중심·축 마찰, 여유 3배 이상)", ratio_b >= 3 and ratio_h >= 3,
                      f"폴이 한 왕복 내내 축 둘레로 도는 돌림힘 = 무게 × 무게중심이 축에서 옆으로 나간 길이. 미는 폴 {mB:.1f} g: 그 길이 {min(dxs_b):.1f}~{max(dxs_b):.1f} mm, "
                      f"멈춤 폴 {mH:.1f} g: {min(dxs_h):.1f}~{max(dxs_h):.1f} mm. 축 마찰(μ {MU:g}, 구멍 반지름 {K.TURN_D / 2:.2f})이 막는 길이는 {fr_arm:.2f} mm 라서 "
                      f"가장 작은 때 미는 폴 {ratio_b:.1f}배, 멈춤 폴 {ratio_h:.1f}배(3배 이상). 폴 위로 이 등이 밀어 올리는 힘은 이 무게의 몇 분의 일뿐이에요"))
    # 7. 미는 힘(손잡이)과 폴이 빠져나가지 않음
    m_w = wheel_plan_local().area * (Z_WH[1] - Z_WH[0]) * RHO_PLA * FILL
    m_d = rocker_local().area * (Z_D[1] - Z_D[0]) * RHO_PLA * FILL
    hs = [_com(pawl_h_local(), HOLD, s["bH"])[1] for s in log1[k:2 * k + 1]]
    work_h = mH * G_ACC * (max(hs) - min(hs))
    t_load = MU * m_w * G_ACC * K.TURN_D / 2 + 3.0 * work_h / (PA * DEG)       # 바퀴 축 마찰 + 멈춤 폴을 들어 올리는 몫(평균의 3배)
    n_req = t_load / 35.0
    e_max = 0.0
    for i in range(1, len(log1[k:2 * k + 1])):
        s1 = log1[k + i]
        s0 = log1[k + i - 1]
        if s1["alpha"] >= s0["alpha"] or s1["w"] <= s0["w"] + 1e-6:
            continue
        P = PB(s1["alpha"])
        it = pawl_at(pawl_b_local(), P, s1["bB"]).buffer(0.05).intersection(wheel_shape(s1["w"]))
        if it.is_empty or it.area < 0.02:
            continue
        c = it.centroid
        ang = math.atan2(c.y, c.x)
        t = (-math.sin(ang), math.cos(ang))
        e_max = max(e_max, abs((c.x - P[0]) * t[1] - (c.y - P[1]) * t[0]))
    tau_g = mB * G_ACC * min(dxs_b)
    ratio7 = tau_g / (n_req * (e_max + 0.4) + 1e-12)
    ds_da = abs(s_of(A0)[1] - s_of(A1)[1]) / (TSTROKE * DEG)
    f_hand = (t_load + MU * m_d * G_ACC * K.TURN_D / 2) / ds_da / G_ACC
    rows.append(K.row("미는 폴이 톱니를 밀 때 빠져나가지 않음, 손잡이 미는 힘", ratio7 >= 3,
                      f"바퀴(약 {m_w:.0f} g) 축 마찰과 멈춤 폴을 들어 올리는 몫으로 바퀴를 돌리는 데 {t_load:.2f} N·mm, 폴 끝이 닿는 곳(축에서 약 35 mm)에서 미는 힘 {n_req * 1000:.1f} mN. "
                      f"곧은 면이 폴을 미는 힘의 줄이 폴 축에서 가장 많아야 {e_max:.2f} mm(축 놀음 0.4 포함 {e_max + 0.4:.2f}) 비켜 있어서 폴이 들리는 돌림힘은 {n_req * (e_max + 0.4):.4f} N·mm, "
                      f"폴 무게가 눌러 내리는 돌림힘은 {tau_g:.3f} N·mm = {ratio7:.0f}배. 손잡이를 미는 힘은 약 {f_hand:.0f} g(손가락 하나로 충분)"))
    # 8. 손잡이
    sts = sample_states()
    parts_xy = []
    allm = statics()
    sep = (9e9, "")
    for st_ in sts[::3] + [sts[0], sts[-1]]:
        mv = [(n_, m_) for n_, m_ in movers(st_) if n_ not in ("손잡이 꼬치",)]
        sp = _abs(s_of(st_["alpha"]))
        d = _sep3(sp, K.SKEWER_D / 2, GRIP_Z, SK_S[1], mv + allm)
        sep = min(sep, d)
    y_low = S_BOT - K.SKEWER_D / 2 - K.BASE_TOP
    # 세게 밀어도(손가락 하나에 필요한 약 30 mN 의 300배, 10 N) 꼬치 뿌리가 버티는지: 눈 앞면에서 잡는 곳 가운데까지의 굽힘, 눈 구멍 둘레 눌림
    f_hard = 10.0
    arm_g = (GRIP_Z + SK_S[1]) / 2 - Z_CS[1]
    sig_b = 32 * f_hard * arm_g / (math.pi * K.SKEWER_D ** 3)
    dep = Z_CS[1] - Z_CS[0]
    r_end = f_hard * ((GRIP_Z + SK_S[1]) / 2 - (Z_CS[0] + Z_CS[1]) / 2) / dep         # 눈 앞·뒤 끝이 서로 반대로 받는 힘(짝)
    p_end = r_end / (K.SKEWER_D * dep / 2)
    ok_bend = sig_b <= 25.0 and p_end <= 5.0
    ok8 = (ok_bend and Z_CS[1] - Z_CS[0] >= 8 and LC >= 18 and SK_S[1] <= 60 and sep[0] >= 12 and GRIP_Z >= 12 and y_low >= 12
           and SK_S[1] > max(SK_Q[1], SK_WHEEL[1]))
    rows.append(K.row("손잡이(이음 막대 아래 눈의 꼬치): 8 mm 이상 물림, 받침점에서 18 mm 이상, 끝 60 mm 이내, 손가락 자리 12 mm", ok8,
                      f"꼬치 {SK_S[0]} mm 가 막대 눈에 {Z_CS[1] - Z_CS[0]:g} mm 꼭 끼고, 눈은 위 핀(받침점)에서 {LC:g} mm 떨어져 있어요(바퀴 축에서는 {math.hypot(*s_of(A0)):.0f} mm). "
                      f"꼬치 끝 z {SK_S[1]:g}(뒤판 앞 60 mm 이내, 가장 앞), 잡는 곳 z {GRIP_Z:g}~{SK_S[1]:g}. 잡는 곳과 다른 부품·바닥판·뒤판 사이 가장 짧은 거리 {sep[0]:.0f} mm({sep[1]}), "
                      f"바닥판까지 {y_low:.0f} mm, 뒤판까지 {GRIP_Z:g} mm. 세게 10 N 으로 밀어도 눈 앞면에서 잡는 곳 가운데({arm_g:.1f} mm)까지 꼬치 굽힘 {sig_b:.0f} MPa(대나무는 60 MPa 이상, 기준 25 이하), "
                      f"눈 구멍 앞뒤 끝이 받는 눌림 {p_end:.1f} MPa(PLA 30 MPa 이상, 기준 5 이하)"))
    # 9. 입체 겹침
    bad, worstv, n = overlaps(sts)
    rows.append(K.row(f"한 왕복 입체로 움직여 겹침 0({len(sts)} 자세, 부품 쌍마다 따로)", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍(바퀴·폴 둘·흔들 막대·이음 막대·꼬치·고리·안내판·뒤판·바닥판)을 잰 겹친 부피 최대 {worstv:.4f} 세제곱 mm"))
    # 9b. 이음 막대가 눈 놀음만큼 기울어도 안내판에 안 끼임
    th, v_near, v_guide, gap_min, lat_tip, lat_mouth = tilt_report()
    rows.append(K.row("이음 막대가 핀 놀음만큼 기울어도(앞뒤·옆) 안내판·돋을·고리에 안 닿고 홈에서 안 끼임", v_near < 0.01 and v_guide < 0.01 and lat_mouth < (SLOT_W - K.SKEWER_D) / 2,
                      f"눈 구멍과 핀 사이 놀음 {K.TURN_D - K.SKEWER_D:.2f} mm ÷ 눈 두께 {Z_C[1] - Z_C[0]:g} mm 로 기울 수 있는 한계 {th:.1f}°. 그만큼 앞뒤·옆으로 기울이고(앞뒤 놀음 0.5 mm 도 더해) 입체로 재면 "
                      f"막대와 안내판 겹침 {v_guide:.3f}, 앞 돋을·고리·핀 겹침 {v_near:.3f} 세제곱 mm(안내판과 가장 가까울 때 {gap_min:.1f} mm 띄움). "
                      f"옆으로 기울면 손잡이 꼬치 끝은 홈 가운데에서 {lat_tip:.2f} mm, 홈 입구에서는 {lat_mouth:.2f} mm 비켜요(홈 한쪽 여유 {(SLOT_W - K.SKEWER_D) / 2:.1f} mm). "
                      f"끝만 한쪽 벽에 닿고 입구는 닿지 않아 양쪽 벽에 동시에 끼는 일은 없어요"))
    # 9c. 조립 순서
    bad_o, n_o = order_report()
    rows.append(K.row("조립 순서를 입체로: 단계마다 새 부품을 앞(K8 꼬치만 뒤)에서 곧게 밀어 넣어도 이미 끼운 부품에 안 걸림", not bad_o,
                      "; ".join(bad_o[:4]) if bad_o else f"7단계의 모든 부품·꼬치·고리를 최종 자리에서 80 mm 앞까지 2.5 mm 씩 옮기며 {n_o}번 겹침을 잼(최대 0.01 세제곱 mm 이하). 흔들 막대 + 폴 핀 + 미는 폴은 한 덩어리로"))
    # 10. 꼬치 구멍 크기
    r0 = A0
    qa, pa = _abs(q_of(r0)), _abs(PB(r0))
    hr = {}
    hr["바퀴 축(도는)"] = (_hole_r(wheel_solid(0.0), 6.0, O), K.TURN_D / 2)
    hr["미는 폴(도는)"] = (_hole_r(pawl_b_solid(PB(r0), 0.0), 6.0, pa), K.TURN_D / 2)
    hr["멈춤 폴(도는)"] = (_hole_r(pawl_h_solid(0.0), 6.0, HOLD_XY), K.TURN_D / 2)
    hr["흔들 막대 허브(도는)"] = (_hole_r(rocker_solid(r0), 16.0, O), K.TURN_D / 2)
    hr["흔들 막대 폴 핀 구멍(꼭 낌)"] = (_hole_r(rocker_solid(r0), 16.0, pa), K.FIT_D / 2)
    hr["흔들 막대 이음 핀 구멍(꼭 낌)"] = (_hole_r(rocker_solid(r0), 16.0, qa), K.FIT_D / 2)
    hr["이음 막대 위 눈(도는)"] = (_hole_r(rod_solid(r0), 25.0, qa), K.TURN_D / 2)
    hr["이음 막대 아래 눈(꼭 낌)"] = (_hole_r(rod_solid(r0), 25.0, _abs(s_of(r0))), K.FIT_D / 2)
    hr["안내판 받침 구멍(꼭 낌)"] = (_hole_r(guide_solid(), 16.0, SUP[0]), K.FIT_D / 2)
    ok10 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    rows.append(K.row("꼬치가 구멍에 들어감(부품을 잘라 구멍 크기를 잼)", ok10,
                      ", ".join(f"{k_} Ø{2 * a:.2f}" for k_, (a, b) in hr.items()) + f" — 꼬치 Ø{K.SKEWER_D:g}"))
    # 11. 앞뒤 쌓기
    stacks = [("바퀴 축 K8", [(Z_BK[0], Z_WH[1], "바퀴(뒤 돋을 포함)"), (Z_WH[1], 12, "고리"), (*Z_D, "흔들 막대"), (Z_D[1], 22, "고리")], SK_WHEEL[1]),
              ("멈춤 폴 축 L13", [(Z_BK[0], Z_PW[1], "멈춤 폴(뒤 돋을 포함)"), (Z_PW[1], 12, "고리")], SK_HOLD[1]),
              ("이음 막대 핀", [(*Z_D, "흔들 막대"), (Z_D[1], Z_QB[1], "앞 돋을"), (*Z_C, "이음 막대"), (Z_RING_Q, Z_RING_Q + 2, "고리")], SK_Q[1]),
              ("안내판 받침 M1·M4", [(Z_BK[0], Z_G[0], "받침 기둥"), (*Z_G, "안내판")], SK_SUP[1])]
    ok11, txt = True, []
    for nm, lst, zend in stacks:
        for (a0_, a1_, _), (b0_, b1_, _) in zip(lst, lst[1:]):
            ok11 &= -1e-9 <= b0_ - a1_ <= 1.0 + 1e-9
        if nm.startswith("안내판"):
            ok11 &= 0.0 < Z_G[1] - zend <= 1.0 + 1e-9        # 받침 꼬치 끝이 안내판 안에 묻힘(앞으로 안 나옴)
        else:
            ok11 &= zend - lst[-1][1] >= 1.0
        txt.append(f"{nm}: " + " · ".join(f"{c} {a:g}~{b:g}" for a, b, c in lst) + f", 꼬치 끝 {zend:g}")
    ok11 &= abs(Z_BK[0]) < 1e-9 and Z_BK[1] == Z_WH[0]                       # 맨 뒤 부품의 뒤 돋을이 뒤판 앞면에 닿음(뒤 고리 대신)
    ok11 &= Z_PW[0] == Z_WH[0] and Z_PW[1] == Z_WH[1] and Z_PIN0 < Z_PW[0] < Z_PW[1] < Z_D[0] and SK_PIN[1] > Z_D[1] and Z_PIN0 + 0.0 >= 0.5
    ok11 &= Z_Q0 == Z_D[0] and Z_S0 > Z_G[0] + 0.5 and Z_S0 < Z_G[1] - 5 and Z_C[0] - Z_G[1] >= 3.5 and Z_C[0] - Z_QB[1] >= 0.5 and Z_QB[0] == Z_D[1]
    ok11 &= SK_SUP[1] < Z_G[1] and SK_SUP[1] - Z_G[0] >= 5 and (SK_SUP[1] + K.BOARD_T) % 5 == 0
    ok11 &= SK_Q[1] - (Z_RING_Q + 2) >= 1.0
    rows.append(K.row("앞뒤(z) 쌓기: 폴과 바퀴는 같은 높이, 막대는 바퀴·폴 앞, 꼬치가 고리 앞으로 나옴", ok11,
                      "; ".join(txt) + f"; 폴 둘과 바퀴 z {Z_WH[0]:g}~{Z_WH[1]:g}(같은 높이), 미는 폴 핀 z {Z_PIN0:g}~{SK_PIN[1]:g}(폴 뒤로 {Z_PW[0] - Z_PIN0:g} mm, "
                      f"흔들 막대에 {Z_D[1] - Z_D[0]:g} mm 물림), 이음 막대 {Z_C[0]:g}~{Z_C[1]:g}(앞뒤로 0.5 mm 놀음, 안내판과 {Z_C[0] - Z_G[1]:g} mm 띄움), 안내판 {Z_G[0]:g}~{Z_G[1]:g} 에 받침 꼬치 "
                      f"{SK_SUP[1] - Z_G[0]:g} mm 물림, 손잡이 꼬치 z {Z_S0:g}~{SK_S[1]:g}(안내판 홈에 {Z_G[1] - Z_S0:g} mm 들어가고 이음 막대 눈과 {Z_CS[0]:g} 에서 만남)"))
    # 12. 꼬치
    sk_list = [(SK_WHEEL, -K.BOARD_T), (SK_HOLD, -K.BOARD_T), (SK_SUP, -K.BOARD_T), (SK_PIN, Z_PIN0), (SK_Q, Z_Q0), (SK_S, Z_S0)]
    ok12 = all(s_["len"] % 5 == 0 for s_ in SKEWERS) and all(abs((z1 - z0) - L) < 1e-9 for (L, z1), z0 in sk_list) and max(z1 for (L, z1), z0 in sk_list) <= 60
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 앞으로 60 mm 이내", ok12,
                      f"{WHEEL_H} {SK_WHEEL[0]}(앞 {SK_WHEEL[1]:g}), {HOLD_H} {SK_HOLD[0]}(앞 {SK_HOLD[1]:g}), 받침 {SK_SUP[0]}×2(앞 {SK_SUP[1]:g}), 폴 핀 {SK_PIN[0]}(z {SK_PIN[1]:g}), "
                      f"막대 핀 {SK_Q[0]}(z {SK_Q[1]:g}), 손잡이 {SK_S[0]}(z {SK_S[1]:g}). 뒤판 앞으로 가장 많이 나온 곳은 손잡이 꼬치 끝 {SK_S[1]:g} mm"))
    # 13. 살 두께
    walls = {"바퀴": K.min_wall(wheel_plan_local()), "미는 폴": K.min_wall(pawl_part(pawl_b_local())), "멈춤 폴": K.min_wall(pawl_part(pawl_h_local())),
             "흔들 막대": K.min_wall(rocker_local()), "이음 막대": K.min_wall(rod_local()), "안내판": K.min_wall(guide_plan())}
    thin = {"바퀴": K.D.thin_area(wheel_plan_local()), "미는 폴": K.D.thin_area(pawl_part(pawl_b_local())), "멈춤 폴": K.D.thin_area(pawl_part(pawl_h_local())),
            "흔들 막대": K.D.thin_area(rocker_local()), "이음 막대": K.D.thin_area(rod_local()), "안내판": K.D.thin_area(guide_plan())}
    wmin = min(v for v in walls.values() if v is not None)
    rows.append(K.row("살 두께 2 mm 이상(구멍 둘레·창 사이, 그리고 2 mm 보다 얇은 곳 없음)", wmin >= K.MIN_WALL - 1e-6 and max(thin.values()) < 3.0,
                      "구멍 둘레 " + ", ".join(f"{k_} {v:.1f}" for k_, v in walls.items() if v is not None) + "; 2 mm 보다 얇은 곳 넓이(제곱 mm) " + ", ".join(f"{k_} {v:.1f}" for k_, v in thin.items())))
    # 14. 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a_ = float(ar[badf].sum())
        ok_ov &= a_ < 40.0
        rep.append(f"{p['file'][4:-4]} {a_:.0f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 가파른 면이 거의 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k_} {'예' if v else '아니오'}" for k_, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, _ in sizes) + " mm"))
    # 15. 무대 안
    xs, ys_hi, ys_lo = [], [], []
    for st_ in sts:
        for nm, m in movers(st_):
            b = m.bounding_box()
            xs += [b[0], b[3]]
            ys_hi.append(b[4])
            ys_lo.append(b[1])
    rows.append(K.row("무대 안(바닥판 위·뒤판 안)", min(ys_lo) > K.BASE_TOP + 5 and max(ys_hi) < K.BOARD_Y[1] - 5 and min(xs) > K.BOARD_X[0] and max(xs) < K.BOARD_X[1],
                      f"움직이는 부품이 바닥판 위 {min(ys_lo) - K.BASE_TOP:.0f} mm 에서 {max(ys_hi):.0f} mm 높이까지, 가로 {min(xs):.0f} ~ {max(xs):.0f}(뒤판 {K.BOARD_X[0]:.0f} ~ {K.BOARD_X[1]:.0f}, 위 {K.BOARD_Y[1]:.0f})"))
    return rows


# ═════════════════ 부품 · 꼬치 표 ═════════════════
PARTS = [
    dict(file="075-wheel.stl", label="톱니 바퀴(톱니 18개, 바퀴살 창 5개, 뒤 돋을)", count=1, make=wheel_print, pose="평평한 앞면을 바닥에 놓고 가운데 돋을이 위로 오게 뽑아요(서포트 없음)"),
    dict(file="075-rocker.stl", label="흔들 막대(긴 팔·짧은 팔이 한 몸, 짧은 팔 끝 앞 돋을)", count=1, make=rocker_print, pose="뒤판 쪽 면을 바닥에 놓고 돋을이 위로 오게 뽑아요(서포트 없음)"),
    dict(file="075-pawl-push.stl", label="미는 폴(톱니를 미는 갈고리)", count=1, make=pawl_b_print, pose="납작하게 눕혀 뽑아요(서포트 없음)"),
    dict(file="075-pawl-hold.stl", label="멈춤 폴(바퀴가 거꾸로 못 돌게 잡는 갈고리, 뒤 돋을)", count=1, make=pawl_h_print, pose="평평한 앞면을 바닥에 놓고 돋을이 위로 오게 뽑아요(서포트 없음)"),
    dict(file="075-rod.stl", label="이음 막대(아래 눈이 두꺼워요)", count=1, make=rod_print, pose="뒤판 쪽 면을 바닥에 놓고 두꺼운 눈이 위로 오게 뽑아요(서포트 없음)"),
    dict(file="075-guide.stl", label="안내판(손잡이 꼬치가 오가는 홈, 뒤 받침 기둥 둘)", count=1, make=guide_print, pose="평평한 앞면을 바닥에 놓고 받침 기둥이 위로 오게 뽑아요(서포트 없음)"),
]
SKEWERS = [
    dict(len=SK_WHEEL[0], count=1, use="바퀴·흔들 막대 축(바퀴와 흔들 막대가 이 둘레를 돌아요)", at=[WHEEL_H]),
    dict(len=SK_HOLD[0], count=1, use="멈춤 폴 축(폴이 이 둘레를 돌아요)", at=[HOLD_H]),
    dict(len=SK_SUP[0], count=2, use="안내판 받침(안내판 기둥 구멍에 꼭 끼워요)", at=list(SUP_H)),
    dict(len=SK_PIN[0], count=1, use="미는 폴 핀(흔들 막대 긴 팔 끝에 꼭 끼우고 폴이 둘레를 돌아요)", at=[]),
    dict(len=SK_Q[0], count=1, use="이음 막대 핀(흔들 막대 짧은 팔 끝에 꼭 끼우고 막대가 둘레를 돌아요)", at=[]),
    dict(len=SK_S[0], count=1, use="손잡이 꼬치(이음 막대 아래 눈에 꼭 끼우고 안내판 홈을 지나요)", at=[]),
]
RINGS = {2: 4}      # K8 둘(바퀴·흔들 막대 사이, 맨 앞), L13 하나, 이음 막대 핀 하나
BUY = []


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="손잡이 꼬치를 위아래로 오가게 하면(왕복 운동) 이음 막대가 흔들 막대를 시소처럼 흔들어요. "
              "흔들 막대 긴 팔 끝에는 미는 폴(톱니를 미는 갈고리)이 달려 있어서, 손잡이를 내릴 때 폴이 톱니 바퀴의 톱니를 밀어 바퀴를 시계 방향으로 한 칸(20도) 돌려요. "
              "손잡이를 올릴 때는 폴이 톱니 등을 타고 넘어 제자리로 돌아와요. 그때 멈춤 폴이 톱니를 붙잡아 바퀴가 거꾸로 돌지 못하게 해요. "
              "이렇게 한쪽으로만 돌게 하는 톱니 바퀴를 래칫이라고 해요. 위아래로 오가는 움직임이 한 방향의 뚝뚝 끊어지는 회전으로 바뀌어요.",
    steps=[
        "꼬치를 표대로 잘라요. 45 mm 1개, 30 mm 1개, 25 mm 3개, 20 mm 2개예요. 자른 끝은 사포로 매끈하게 다듬어요.",
        "K8 구멍에 30 mm 꼬치를 뒤에서 꼭 끼워요(앞으로 24 mm 나와요). 톱니 바퀴를 가운데 돋을(구멍 둘레에 낮게 튀어나온 둥근 곳)이 뒤판 쪽으로 가게 끼워 뒤판까지 밀고, 바퀴 앞에 얇은 고리 1개를 끼워요. 바퀴 위쪽에서 톱니의 가파른 면이 왼쪽을 보게 해요.",
        "L13 구멍에 20 mm 꼬치를 꽂아요. 멈춤 폴을 돋을이 뒤판 쪽으로 가게 끼워 뒤판까지 밀고, 얇은 고리 1개를 앞에 끼워요. 폴 부리가 톱니 사이로 내려앉아야 해요. 폴이 가볍게 돌아야 해요.",
        "M1 과 M4 구멍에 25 mm 꼬치를 하나씩 꽂아요. 안내판을 뒤쪽의 기둥 두 개가 뒤판 쪽으로 가게 두 꼬치에 끼워 뒤판까지 밀어요. 홈이 두 꼬치 사이에 길게 오도록 해요.",
        "흔들 막대의 긴 팔 끝 구멍에 20 mm 꼬치를 앞에서 꽂아 뒤로 나오게 하고, 뒤로 나온 꼬치에 미는 폴을 끼워요(흔들 막대는 짧은 팔 끝의 돋을이 앞으로 가게). 이 덩어리를 K8 꼬치에 끼워요(바퀴 앞 고리 바로 앞). 폴 부리를 톱니 위로 살짝 들었다가 내려놓아요. 앞에 얇은 고리 1개를 끼워요.",
        "흔들 막대 짧은 팔 끝 구멍에 25 mm 꼬치를 앞에서 꽂아 흔들 막대 뒷면과 같아질 때까지 밀어요. 이음 막대(위쪽 눈이 이 꼬치에, 두꺼운 눈이 아래로), 얇은 고리 1개 차례로 끼워요.",
        "45 mm 꼬치(손잡이)를 이음 막대 아래 두꺼운 눈에 앞에서 꽂아, 뒤끝이 안내판 홈 속으로 들어가게 해요.",
        "손잡이를 안내판 홈 끝까지 천천히 내렸다가 끝까지 올려요. 한 번 왕복할 때마다 바퀴가 톱니 한 칸(20도) 시계 방향으로 돌아요.",
    ],
    ask=["손잡이를 5번 오르내리면 바퀴는 몇 도, 톱니 몇 칸 돌까요? 바퀴가 한 바퀴 돌려면 몇 번 오르내려야 할까요?",
         "멈춤 폴을 빼고 손잡이를 올리면 바퀴가 어떻게 될까요? 미는 폴이 톱니를 밀지 못하고 타 넘는 때는 언제일까요?",
         "손잡이를 조금만 내렸다 올리면 어떻게 될까요? 톱니 한 칸이 넘도록 내려야 하는 까닭을 생각해 봐요."],
    simplify=[
        "판화의 바퀴는 이가 36개쯤이고 3D 모델은 한 왕복에 2칸(20도) 돌아요. 몇 칸 도는지는 책에 없고 모델이 정한 값이에요. 36개는 이 깊이가 3.5 mm 라 출력으로는 폴 부리가 안 서요. "
        "그래서 이를 18개로 줄여 이 깊이 7 mm 로 키우고 한 왕복에 한 칸으로 했어요. 도는 각은 모델과 같은 20도이고, 왕복 한 번이 톱니를 밀어 끊어지게 한쪽으로 돌린다는 원리는 같아요.",
        "바퀴 축 자리를 모델보다 5 mm 위인 K8 구멍으로 옮겼어요. 흔들 막대 긴 팔은 폴 허브가 이 끝에 걸리지 않게 43 mm 에서 47 mm 로 늘렸어요.",
        "모델의 멈춤 폴은 뒤판 기둥에 박힌 핀에 달려요. 여기서는 L13 구멍의 꼬치에 달았어요. 모델 자리에서 28 mm 옮긴 자리예요. 두 폴은 모델처럼 제 무게로 톱니에 얹혀요(스프링·고무줄 없음).",
        "이음 막대 아래 끝은 모델에서도 안내 홈을 오르내리는 핀이에요. 여기서는 그 핀이 손으로 잡는 손잡이 꼬치(45 mm)예요. 홈 줄은 모델의 17.2 mm 에서 M 줄(M1~M4 가 있는 세로줄, 20 mm)로 옮겼어요. "
        "손잡이를 오가는 폭은 모델의 7 mm 와 거의 같은 8.4 mm 예요.",
        "손잡이가 가는 폭은 팔 30도예요(모델 23도). 바퀴를 20도 돌리는 데 헛걸음(폴이 아직 톱니를 못 미는 구간) 3도와 여유 7도를 더했어요. 꼬치 굵기나 홈 놀음으로 폭이 3도쯤 달라도 늘 한 칸씩 돌아요.",
        "모델의 안내판은 판화에 없는 보충 부품이에요. 여기서도 같은 쓰임이에요. 손으로 막대 끝을 그냥 밀면 옆으로 새고 너무 많이 내려가서, 홈이 손잡이를 세로로만 오가게 하고 끝에서 멈추게 해요. 안내판은 뒤의 기둥 두 개를 M1·M4 꼬치에 끼워 세워요.",
        "고리를 줄이려고 바퀴·멈춤 폴 뒤에는 돋을을, 흔들 막대 짧은 팔 끝 앞에도 돋을을 붙였어요. 모델에는 없는 작은 덧붙임이고 움직임은 같아요.",
    ],
    note="모든 부품은 납작하게 눕혀 뽑아요(서포트 없음). 바퀴·멈춤 폴·안내판은 돋을이 위로 오게 앞면을 바닥에 놓아요. 채움 20% 이상, 벽 3겹으로 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. "
         "폴 둘이 꼬치에서 가볍게 돌아야 제 무게로 톱니에 내려앉아요. 구멍이 빡빡하면 꼬치를 사포로 문지르지 말고 부품 구멍을 가는 줄로 살짝 다듬어요. "
         "손잡이는 천천히 밀어요. 세게 밀면 바퀴가 한 칸 넘게 돌 수 있어요.",
)


# ═════════════════ 그림 ═════════════════
def _state(kind):
    """그림에 쓰는 자세: rest = 쉬는 때(긴 팔이 맨 위), end = 다 내린 때(미는 폴이 막 밀기를 끝냄)"""
    log, _ = _cycles(1, 2)
    k = 2 * _ns()
    return log[k] if kind == "rest" else log[k + _ns()]


def _shapes(st):
    """바퀴 중심에서 본 평면 모양들을 절대 좌표로(그림용). 이름 → 모양"""
    a = st["alpha"]
    q, s = _abs(q_of(a)), _abs(s_of(a))
    ang = math.degrees(math.atan2(s[1] - q[1], s[0] - q[0]))
    wheel = _tr(_rot(wheel_plan_local(), wheel_rot(st["w"])), O)
    pb = _tr(_rot(pawl_part(pawl_b_local()), st["bB"]), _abs(PB(a)))
    ph = _tr(_rot(pawl_part(pawl_h_local()), st["bH"]), _abs(HOLD))
    rocker = _tr(_rot(rocker_local(), a), O)
    rod = _tr(_rot(rod_local(), ang), q)
    return dict(wheel=wheel, pb=pb, ph=ph, rocker=rocker, rod=rod, guide=guide_plan(), q=q, s=s, p=_abs(PB(a)))


def draw():
    C_ = K.D.C
    r0, r1 = _state("rest"), _state("end")
    sh0, sh1 = _shapes(r0), _shapes(r1)
    # ───── 조립 그림 ─────
    f = K.Fig(1120, 800)
    f.at(520, 762, 4.7)
    f.text(20, 28, f"{NO:03d} 왕복 운동 래칫 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=("E", "P"), rows=(1, 13))
    f.printed(sh0["guide"], 0.9)
    f.printed(sh0["wheel"], 0.95)
    f.printed(sh0["ph"], 0.95)
    f.printed(sh0["pb"], 0.95)
    f.path(sh1["rocker"], "none", C_["part_s"], 1.0, 1.0, "5 3")
    f.path(sh1["pb"], "none", C_["part_s"], 1.0, 1.0, "5 3")
    f.printed(sh0["rocker"], 0.82)
    f.printed(sh0["rod"], 0.82)
    for nm, p in ((WHEEL_H, O), (HOLD_H, HOLD_XY), (SUP_H[0], SUP[0]), (SUP_H[1], SUP[1])):
        if nm == SUP_H[0]:
            f.skewer_end(*p, name="")
            f.text(p[0] + 10, p[1] - 1, nm, "hn", "start")
        else:
            f.skewer_end(*p, name=nm, dy=-12)
    for p in (sh0["p"], sh0["q"], sh0["s"]):
        f.skewer_end(*p, name="")
    f.arc_arrow(O[0], O[1], 18.0, 60, 15)
    xh = SX + 15
    f.line(xh, S_TOP + 7, xh, S_BOT - 7, "arr", True, True)
    f.text(xh + 3, (S_TOP + S_BOT) / 2 - 1, "손잡이", "s", "start")
    f.text(xh + 3, (S_TOP + S_BOT) / 2 - 7, "위아래로", "s", "start")
    f.label(*pol(RO - 4, 195, O), -73, 65, "톱니 바퀴", "end")
    f.label(*pol(RA - 2, A0 + 4, O), -73, 115, "흔들 막대", "end")
    pbtip = _abs(PB(A0))
    f.label(pbtip[0] + 8, pbtip[1] + 6, -73, 145, "미는 폴(톱니를 밀어요)", "end")
    f.label(HOLD_XY[0] + 5, HOLD_XY[1] + 3, 66, 148, "멈춤 폴(거꾸로 못 돌게)", "start")
    f.label(sh0["q"][0] + 2, sh0["q"][1] - 12, 66, 108, "이음 막대", "start")
    f.label(SUP[0][0] - 3, SUP[0][1] + 6, 66, 24, "안내판(홈)", "start")
    f.label(sh0["s"][0] + 1, sh0["s"][1], 66, 58, "손잡이 꼬치(앞으로 나와요)", "start")
    f.label(*pol(8, 100, O), -73, 95, "바퀴 축 꼬치", "end")
    f.text(-73, 163, "점선 = 손잡이를 다 내렸을 때", "s", "end")
    K.notes(f, 726, [
        "● 파란 글자 = 꼬치를 꽂는 구멍. 주황 빗금 = 출력 부품. 흔들 막대와 이음 막대는 바퀴·폴 앞에 있어요(비쳐 보이게 그렸어요).",
        f"● {WHEEL_H}(30 mm), {HOLD_H}(20 mm), {SUP_H[0]}·{SUP_H[1]}(25 mm). 미는 폴 핀 20 mm, 이음 막대 핀 25 mm, 손잡이 45 mm 는 구멍이 아니라 막대 끝에 꽂아요. 얇은 고리는 모두 4개예요.",
        f"● 손잡이를 {S_TOP - S_BOT:.1f} mm 내렸다 올릴 때마다 바퀴가 20°(톱니 한 칸) 시계 방향으로 돌아요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 왕복 운동 래칫 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(1120, 920)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 6가지 + 꼬치 자르기 표", "h", "start", px=True)
    # 톱니 바퀴
    g.at(180, 200, 2.1)
    g.printed(wheel_plan_local(), 1.0)
    g.dimension(-RO, -RO - 7, RO, -RO - 7, f"지름 {2 * RO:.0f}", (0, 14))
    g.text(0, RO + 6, f"톱니 바퀴 1개 — 두께 {Z_WH[1] - Z_WH[0]:g}(뒤 돋을 {Z_BK[1] - Z_BK[0]:g} 더), 톱니 {NT}개(깊이 {RO - RI:g})", "s")
    g.text(0, -RO - 28, f"가운데 구멍 지름 {K.TURN_D:g}(도는 구멍)", "s")
    # 흔들 막대
    g.at(650, 150, 2.1)
    g.printed(rocker_local(), 1.0)
    q = q_local()
    g.dimension(0, 14, RA, 14, f"{RA:g}", (0, -6))
    g.dimension(0, 14, q[0], 14, f"{RQ:g}", (0, -6))
    g.text(RA / 2, 28, f"흔들 막대 1개 — 두께 {Z_D[1] - Z_D[0]:g}(짧은 팔 끝 앞 돋을 {Z_QB[1] - Z_QB[0]:g} 더)", "s")
    g.text(RA + 12, -14, f"꼭 끼는 구멍 지름 {K.FIT_D:g}", "s", "end")
    g.text(q[0] + 8, -14, f"꼭 끼는 구멍 지름 {K.FIT_D:g}", "s", "end")
    g.text(0, -22, f"도는 구멍 지름 {K.TURN_D:g}", "s", "middle")
    # 폴 둘
    g.at(150, 480, 3.1)
    g.printed(pawl_part(pawl_b_local()), 1.0)
    g.text(10, -9, f"미는 폴 1개 — 두께 {Z_PW[1] - Z_PW[0]:g}", "s")
    g.text(10, -13.5, f"축 구멍 지름 {K.TURN_D:g}(도는 구멍)", "s")
    g.at(430, 480, 3.1)
    g.printed(pawl_part(pawl_h_local()), 1.0)
    g.text(2, 10, f"멈춤 폴 1개 — 두께 {Z_PW[1] - Z_PW[0]:g}(뒤 돋을 {Z_BK[1] - Z_BK[0]:g} 더)", "s")
    g.text(2, -34, f"축 구멍 지름 {K.TURN_D:g}", "s")
    # 이음 막대
    g.at(560, 390, 2.2)
    g.printed(rod_local(), 1.0)
    g.dimension(0, -33, LC, -33, f"{LC:g}", (0, 12))
    g.text(LC / 2, 12, f"이음 막대 1개 — 판 두께 {Z_C[1] - Z_C[0]:g}, 아래 눈만 {Z_CS[1] - Z_CS[0]:g}", "s")
    g.text(-6, -12, f"도는 구멍 지름 {K.TURN_D:g}", "s", "start")
    g.text(LC + 8, -20, f"꼭 끼는 구멍 지름 {K.FIT_D:g}", "s", "end")
    # 안내판
    g.at(960, 470, 2.6)
    gp = affinity.translate(guide_plan(), -SX, -(SUP[0][1] + SUP[1][1]) / 2)
    g.printed(gp, 1.0)
    g.text(0, 28, f"안내판 1개 — 두께 {Z_G[1] - Z_G[0]:g}(뒤 기둥 {Z_G[0]:g} 더)", "s")
    g.text(8, 4, f"홈 폭 {SLOT_W:.1f}", "s", "start")
    g.text(9, -15, f"꼭 끼는 구멍 지름 {K.FIT_D:g}", "s", "start")
    # 꼬치 표
    y0 = 650
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows_ = [f"{s_['len']} mm {s_['count']}개 — {s_['use']}" + (f"  ({', '.join(s_['at'])})" if s_["at"] else "") for s_ in SKEWERS]
    K.notes(g, y0 + 22, rows_)
    K.notes(g, y0 + 22 + 18 * len(rows_) + 6, [f"얇은 멈춤 고리(2 mm) {RINGS[2]}개(공용 부품 000-ring2). 사서 쓸 것은 꼬치뿐이에요(고무줄·끈·동전 없음).",
                                                 "돋을 = 구멍 둘레에 낮게 튀어나온 둥근 곳(뒤판에 닿아 고리 대신 부품을 받쳐요)."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 왕복 운동 래칫 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    r0 = _state("rest")
    sh = _shapes(r0)
    wheel, ph, pb, rocker, rod, guide = sh["wheel"], sh["ph"], sh["pb"], sh["rocker"], sh["rod"], sh["guide"]
    steps = [
        dict(cap="꼬치를 표대로 잘라요: 45 mm 1개, 30 mm 1개, 25 mm 3개, 20 mm 2개. 무대는 똑바로 세워요."),
        dict(cap="K8 에 30 mm 꼬치(앞으로 24 mm), 톱니 바퀴(돋을이 뒤판 쪽), 얇은 고리. 바퀴 위쪽에서 가파른 면이 왼쪽을 보게 해요.",
             new=[wheel], sk=[WHEEL_H], stack=[("뒤판", K.BOARD_T, "board"), ("바퀴·돋을", 10, "new"), ("고리2", 2, "ring")], stack_title="K8 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="L13 에 20 mm 꼬치, 멈춤 폴(돋을이 뒤판 쪽), 얇은 고리. 폴 부리가 톱니 사이로 내려앉아요.",
             new=[ph], old=[wheel], sk=[HOLD_H], sk_old=[WHEEL_H],
             stack=[("뒤판", K.BOARD_T, "board"), ("멈춤 폴·돋을", 10, "new"), ("고리2", 2, "ring")], stack_title="L13 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="M1 과 M4 에 25 mm 꼬치를 하나씩 꽂고, 안내판의 뒤 기둥 둘을 두 꼬치에 끼워 뒤판까지 밀어요(홈이 위아래로 길게).",
             new=[guide], old=[wheel, ph], sk=list(SUP_H), sk_old=[WHEEL_H, HOLD_H],
             stack=[("뒤판", K.BOARD_T, "board"), ("받침 기둥", 12, "new"), ("안내판", 8, "new")], stack_title="M1·M4 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="흔들 막대 긴 팔 끝에 20 mm 꼬치를 꽂아 미는 폴을 달고, K8 꼬치에 끼워요. 폴 부리가 톱니 사이로 내려앉아요. 앞에 얇은 고리.",
             new=[rocker, pb], old=[wheel, ph, guide], sk_old=[WHEEL_H, HOLD_H, *SUP_H],
             stack=[("뒤판", K.BOARD_T, "board"), ("바퀴·폴", 10, "old"), ("고리2", 2, "ring"), ("흔들 막대", 8, "new"), ("고리2", 2, "ring")], stack_title="K8 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="짧은 팔 끝에 25 mm 꼬치, 이음 막대, 얇은 고리. 이음 막대 아래 눈에 45 mm 손잡이 꼬치를 앞에서 꽂아요.",
             new=[rod], old=[wheel, ph, pb, rocker, guide], sk_old=[WHEEL_H, HOLD_H, *SUP_H],
             stack=[("흔들 막대·돋을", 12, "old"), ("틈", 0.5, "gap"), ("이음 막대", 7, "new"), ("틈", 0.5, "gap"), ("고리2", 2, "ring")], stack_title="이음 막대 핀 옆모습(왼쪽이 뒤)"),
        dict(cap="손잡이를 홈 끝까지 천천히 내렸다 올려요. 한 번 왕복에 바퀴가 톱니 한 칸(20°) 시계 방향으로 돌아요.",
             old=[wheel, ph, pb, rocker, rod, guide], sk_old=[WHEEL_H, HOLD_H, *SUP_H],
             arrows=[(sh["s"][0] + 12, S_TOP + 6, sh["s"][0] + 12, S_BOT - 6), (sh["s"][0] + 12, S_BOT - 6, sh["s"][0] + 12, S_TOP + 6)],
             spin=[(O[0], O[1], 18.0, 60, 15)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 왕복 운동 래칫 — 만드는 순서", steps,
                        cols=("E", "P"), rows=(1, 13), per_row=4, pw=280,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    r0 = _state("rest")
    a, w, bB, bH = r0["alpha"], r0["w"], r0["bB"], r0["bH"]
    qr = rings_q(a)
    return dict(
        turn=0,
        view=dict(az=-22, el=14, zoom=1.0),
        steps=[
            dict(text="꼬치를 표대로 잘라요(45 mm 1개, 30 mm 1개, 25 mm 3개, 20 mm 2개). 무대는 똑바로 세워요.", add=[]),
            dict(text="K8 구멍에 30 mm 꼬치를 뒤에서 꼭 끼워 앞으로 24 mm 나오게 해요. 톱니 바퀴를 가운데 돋을이 뒤판 쪽으로 가게 끼워 뒤판까지 밀고, 바퀴 앞에 얇은 고리 1개를 끼워요. "
                      "바퀴 위쪽에서 톱니의 가파른 면이 왼쪽을 보게 해요.",
                 add=[dict(kind="skewer", len=SK_WHEEL[0], at=WHEEL_H, solid=sk_wheel()),
                      dict(kind="print", file="075-wheel.stl", solid=wheel_solid(w)),
                      dict(kind="ring", t=2, solid=rings_wheel()[0])]),
            dict(text="L13 구멍에 20 mm 꼬치를 꽂고, 멈춤 폴을 돋을이 뒤판 쪽으로 가게 끼워 뒤판까지 밀어요. 앞에 얇은 고리 1개를 끼워요. 폴 부리가 톱니 사이로 내려앉아요. 폴이 가볍게 돌아야 해요.",
                 add=[dict(kind="skewer", len=SK_HOLD[0], at=HOLD_H, solid=sk_hold()),
                      dict(kind="print", file="075-pawl-hold.stl", solid=pawl_h_solid(bH)),
                      dict(kind="ring", t=2, solid=rings_hold()[0])]),
            dict(text="M1 과 M4 구멍에 25 mm 꼬치를 하나씩 꽂아요. 안내판의 뒤쪽 기둥 두 개를 두 꼬치에 끼워 뒤판까지 밀어요. 홈이 위아래로 길어요.",
                 add=[dict(kind="skewer", len=SK_SUP[0], at=SUP_H[0], solid=sk_sup(0)),
                      dict(kind="skewer", len=SK_SUP[0], at=SUP_H[1], solid=sk_sup(1)),
                      dict(kind="print", file="075-guide.stl", solid=guide_solid())]),
            dict(text="흔들 막대 긴 팔 끝 구멍에 20 mm 꼬치를 앞에서 꽂아 뒤로 나오게 하고, 뒤로 나온 꼬치에 미는 폴을 끼워요. 이 덩어리를 K8 꼬치에 끼워 바퀴 앞 고리에 닿게 해요. "
                      "폴 부리는 톱니 사이로 내려앉아요. 앞에 얇은 고리 1개를 끼워요.",
                 add=[dict(kind="print", file="075-rocker.stl", solid=rocker_solid(a)),
                      dict(kind="skewer", len=SK_PIN[0], at="폴 핀", solid=sk_pin(a)),
                      dict(kind="print", file="075-pawl-push.stl", solid=pawl_b_solid(PB(a), bB)),
                      dict(kind="ring", t=2, solid=rings_wheel()[1])]),
            dict(text="흔들 막대 짧은 팔 끝 구멍에 25 mm 꼬치를 앞에서 꽂아 흔들 막대 뒷면과 같아질 때까지 밀어요. 이음 막대(위쪽 눈이 이 꼬치에, 두꺼운 눈이 아래로), 얇은 고리 1개 차례로 끼워요.",
                 add=[dict(kind="skewer", len=SK_Q[0], at="막대 핀", solid=sk_q(a)),
                      dict(kind="print", file="075-rod.stl", solid=rod_solid(a)),
                      dict(kind="ring", t=2, solid=qr[0])]),
            dict(text="45 mm 꼬치(손잡이)를 이음 막대 아래 두꺼운 눈에 앞에서 꽂아요. 뒤끝이 안내판 홈 속으로 들어가 7 mm 걸리게 해요.",
                 add=[dict(kind="skewer", len=SK_S[0], at="손잡이", solid=sk_handle(a))]),
            dict(text="손잡이를 안내판 홈 끝까지 천천히 내렸다가 끝까지 올려요. 한 번 왕복할 때마다 바퀴가 톱니 한 칸(20도) 시계 방향으로 돌아요.", add=[]),
        ])
