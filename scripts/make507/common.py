# 507 직접 만들기 — 여러 번호가 함께 쓰는 공용 출력 부품 901~908 의 모양(mm). 902 추는 사서 쓰기로 해 만들지 않는다.
# 평면 모양은 shapely, 입체는 manifold3d 로 만든다. STL 쓰기와 그림은 build.py 가 한다.
import math

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

import parts as P

T, STUD = P.T, P.STUD
DEG = math.pi / 180


# ═════════════════════════ 도우미 ═════════════════════════
def polys(geom):
    if geom.is_empty:
        return []
    return list(geom.geoms) if isinstance(geom, MultiPolygon) else [geom]


def cross_section(geom):
    contours = []
    for p in polys(geom):
        ext = np.asarray(p.exterior.coords)[:-1]
        if p.exterior.is_ccw is False:
            ext = ext[::-1]
        contours.append(ext)
        for r in p.interiors:
            c = np.asarray(r.coords)[:-1]
            if r.is_ccw:
                c = c[::-1]
            contours.append(c)
    return mf.CrossSection(contours, mf.FillRule.EvenOdd)


def prism(geom, z0, z1):
    return cross_section(geom).extrude(z1 - z0).translate((0.0, 0.0, z0))


def layers(lst):
    out = None
    for g, z0, z1 in lst:
        m = prism(g, z0, z1)
        out = m if out is None else out + m
    return out


def mat(rows, t=(0.0, 0.0, 0.0)):
    """3×3 회전(행 목록)과 옮김 → manifold 의 3×4 행렬"""
    return [[rows[i][0], rows[i][1], rows[i][2], t[i]] for i in range(3)]


def cross_45(x=0.0, y=0.0):
    """45° 돌린 십자 구멍: 눕혀 뽑을 때 구멍 천장이 모두 45° 비탈이 된다"""
    return affinity.rotate(P.cross_hole(x, y), 45, origin=(x, y))


def hull2(*gs):
    return unary_union(gs).convex_hull


# ═════════════════════════ 기어 이 모양(인벌류트) ═════════════════════════
def _inv(a):
    return math.tan(a) - a


def involute_gear(z, m=1.0, alpha=20.0, s=None, ra=None, rf=None, n_flank=14):
    """바깥 이 기어 윤곽. s=피치원 위 이 두께, ra=이끝 반지름, rf=이뿌리 반지름"""
    rp = m * z / 2
    ap = alpha * DEG
    rb = rp * math.cos(ap)
    s = math.pi * m / 2 if s is None else s
    ra = rp + m if ra is None else ra
    rf = rp - 1.25 * m if rf is None else rf

    def psi(r):
        r = max(r, rb)
        return s / (2 * rp) + _inv(ap) - _inv(math.acos(min(1.0, rb / r)))

    r0 = max(rf, rb)
    radii = np.linspace(r0, ra, n_flank)
    pol = lambda r, a: (r * math.cos(a), r * math.sin(a))  # noqa: E731
    pts = []
    step = 2 * math.pi / z
    for k in range(z):
        c = step * k
        if rf < rb:
            pts.append(pol(rf, c - psi(rb)))
        pts += [pol(r, c - psi(r)) for r in radii]
        pa = psi(ra)
        pts += [pol(ra, c + t) for t in np.linspace(-pa, pa, 5)[1:-1]]
        pts += [pol(r, c + psi(r)) for r in radii[::-1]]
        if rf < rb:
            pts.append(pol(rf, c + psi(rb)))
        a0, a1 = c + psi(r0), c + step - psi(r0)
        pts += [pol(rf, a) for a in np.linspace(a0, a1, 6)[1:-1]]
    return Polygon(pts).buffer(0)


def tip_thickness(z, m=1.0, alpha=20.0, s=None, ra=None):
    """이끝 두께(mm): 뾰족해지지 않았는지 본다"""
    rp = m * z / 2
    ap = alpha * DEG
    rb = rp * math.cos(ap)
    s = math.pi * m / 2 if s is None else s
    ra = rp + m if ra is None else ra
    return 2 * ra * (s / (2 * rp) + _inv(ap) - _inv(math.acos(rb / ra)))


# ═════════════════════════ 나사산(헬릭스) ═════════════════════════
def thread_solid(prof, pitch, height, n_sec=240, per_turn=40):
    """축 방향 단면 반지름 r = prof(u)(u 는 축 방향 위치, 주기 pitch)인 오른나사 기둥(z 축, 바닥 z=0).
    r(φ, z) = prof(z − pitch·φ/2π) 가 되도록 가로 단면을 비틀어 밀어 올린다."""
    phis = np.linspace(0, 2 * math.pi, n_sec, endpoint=False)
    pts = [(prof(-pitch * f / (2 * math.pi)) * math.cos(f), prof(-pitch * f / (2 * math.pi)) * math.sin(f)) for f in phis]
    turns = height / pitch
    return mf.CrossSection([np.asarray(pts)]).extrude(height, max(4, int(turns * per_turn)), 360.0 * turns)


def rack_prof(rp, s, add, ded, pitch, alpha=20.0):
    """기어 이 모양 톱니 막대(웜의 축 단면): 이 가운데가 u=0"""
    ta = math.tan(alpha * DEG)

    def f(u):
        u = abs((u + pitch / 2) % pitch - pitch / 2)
        return min(rp + add, max(rp - ded, rp + (s / 2 - u) / ta))
    return f


# ═════════════════════════ 901 도르래 ═════════════════════════
PUL_LIP, PUL_DEPTH, PUL_FLAT = 2.0, 1.7, 0.4   # 테 두께, 홈 깊이, 홈 바닥 폭
PUL_R = {"small": 8.0, "big": 16.0}


def pulley_profile(R):
    """반지름-높이 단면(x=반지름, y=높이). 홈 벽은 45°: 눕혀 뽑아도 지지대가 필요 없다"""
    a, d, w = PUL_LIP, PUL_DEPTH, PUL_FLAT
    return Polygon([(0, 0), (R, 0), (R, a), (R - d, a + d), (R - d, a + d + w), (R, T - a), (R, T), (0, T)])


def pulley_holes(kind):
    hs = [P.cross_hole()]
    if kind == "big":
        hs += [P.round_hole(x, y) for x, y in ((STUD, 0), (-STUD, 0), (0, STUD), (0, -STUD))]
    return unary_union(hs)


def pulley(kind):
    R = PUL_R[kind]
    body = cross_section(pulley_profile(R)).revolve(160)
    return body - prism(pulley_holes(kind), -1, T + 1)


def pulley_plan(kind):
    """위에서 본 모양(홈 바닥 원까지가 살)"""
    R = PUL_R[kind]
    return Point(0, 0).buffer(R - PUL_DEPTH, 128).difference(pulley_holes(kind))


# ═════════════════════════ 903 웜과 웜 기어 ═════════════════════════
WM_M, WM_Z = 1.0, 20          # 모듈, 웜 기어 이 수(웜 한 바퀴에 웜 기어 한 이)
WM_RP = 6.0                   # 웜 피치 반지름
WM_A = WM_RP + WM_M * WM_Z / 2   # 축 사이 거리 16 = 2칸
WM_LEN = 2 * T                # 웜 길이 15.6
WM_P = math.pi * WM_M         # 웜 피치(축 방향 이 간격)
WM_BL = 0.10                  # 이 두께에서 뺀 틈(웜 쪽 0.1, 웜 기어 쪽 0.1)
WM_LEAD_DEG = math.degrees(math.atan(WM_P / (2 * math.pi * WM_RP)))
WHEEL_RA = WM_M * WM_Z / 2 + WM_M        # 웜 기어 이끝 반지름 11


def worm_prof(hob=False):
    if hob:   # 웜 기어를 깎는 칼: 이가 조금 두껍고(틈) 조금 길다(이뿌리 틈)
        return rack_prof(WM_RP, WM_P / 2 + WM_BL, 1.25 * WM_M, 1.25 * WM_M, WM_P)
    return rack_prof(WM_RP, WM_P / 2 - WM_BL, WM_M, 1.25 * WM_M, WM_P)


def worm_full(length=WM_LEN, hob=False, with_hole=True):
    """z 축 위 웜(바닥 z=0)"""
    w = thread_solid(worm_prof(hob), WM_P, length, n_sec=200 if hob else 160, per_turn=36 if hob else 32)
    if with_hole:
        w = w - prism(cross_45(), -1, length + 1)
    return w


def worm_place(w, phi_deg, length=WM_LEN):
    """웜(z 축)을 제 축으로 phi 만큼 돌려, 축이 x 방향이고 (y=WM_A, z=T/2)를 지나게 놓는다"""
    # 가운데로 옮긴 만큼 나사산 자리가 밀리므로 그만큼 되돌려 돌린다(길이가 달라도 같은 자리)
    w = w.translate((0, 0, -length / 2)).rotate((0, 0, phi_deg - 180.0 * length / WM_P))
    return w.transform(mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], (0, WM_A, T / 2)))


WHEEL_LAYER = 0.2   # 웜 기어는 층 높이(0.2)마다 평면 모양을 구해 쌓는다(프린터도 이렇게 쌓는다)


def _evenodd(contours):
    g = Polygon()
    for c in contours:
        if len(c) >= 3:
            g = g.symmetric_difference(Polygon(c).buffer(0))
    return g


def worm_wheel(steps=24):
    """웜 모양 칼로 깎아 만든 웜 기어(웜이 φ 돌 때 웜 기어는 φ/20 돈다).
    칼이 한 이 간격을 지나는 동안의 자리 steps 개를 합친 뒤, 층마다 잘라 20번 돌려 빼고 쌓는다."""
    hob_len = 26.0
    hob = worm_full(hob_len, hob=True, with_hole=False)
    pieces = []
    for j in range(steps):
        psi = (360.0 / WM_Z) * j / steps
        pieces.append(worm_place(hob, WM_Z * psi, hob_len).rotate((0, 0, -psi)))
    cutter = mf.Manifold.batch_boolean(pieces, mf.OpType.Add)
    blank = Point(0, 0).buffer(WHEEL_RA, 160).difference(P.cross_hole())
    n = int(round(T / WHEEL_LAYER))
    lay = []
    for i in range(n):
        z0, z1 = T * i / n, T * (i + 1) / n
        cut = _evenodd(cutter.slice((z0 + z1) / 2).to_polygons()).buffer(0)
        allc = unary_union([affinity.rotate(cut, 360.0 / WM_Z * k, origin=(0, 0)) for k in range(WM_Z)])
        g = blank.difference(allc).simplify(0.02)
        lay.append((g, z0, z1))
    # 층을 쌓은 자리에 생기는 아주 짧은 모서리를 0.002mm 안에서 정리(그래야 STL 이 물 샐 틈 없다)
    return layers(lay).simplify(0.002)


def worm_halves():
    """웜을 축을 지나는 면으로 반 갈라, 자른 면이 바닥에 오게 나란히 놓은 두 조각"""
    w = worm_full()
    mark = mf.Manifold.cube((1.2, 1.0, 1.6)).translate((-0.6, 3.3, -0.8))   # 한쪽 끝 표시 홈(두 조각에 반씩)
    w = w - mark
    a, b = w.split_by_plane((1, 0, 0), 0.0)
    a = a.transform(mat([[0, 0, -1], [0, 1, 0], [1, 0, 0]]))    # x≥0 → z≥0 (회전만, 거울 아님)
    b = b.transform(mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]]))    # x≤0 → z≥0
    ba = a.bounding_box()
    a = a.translate((-ba[0], -ba[1], -ba[2]))
    bb = b.bounding_box()
    b = b.translate((-bb[0], -bb[1] + (ba[4] - ba[1]) + 4.0, -bb[2]))
    return a + b


# ═════════════════════════ 904 나사 막대와 너트 ═════════════════════════
SC_R, SC_P, SC_H, SC_FLAT = 6.0, 4.0, 1.2, 0.4   # 바깥 반지름, 피치, 산 높이, 산마루 반폭
SC_LEN = 6 * STUD    # 막대 길이 48
SC_CLEAR = 0.35      # 막대와 너트 사이 틈(단면에서 수직 거리)
NUT_EAR = 2 * STUD   # 너트 양옆 핀 구멍까지 16


def screw_prof(u):
    """산마루 0.8, 비탈 45°(높이 1.2), 골 바닥 0.8 → 피치 4"""
    u = abs((u + SC_P / 2) % SC_P - SC_P / 2)
    return max(SC_R - SC_H, min(SC_R, SC_R + SC_FLAT - u))


def nut_void_prof(u):
    """너트 구멍 = 막대 단면을 SC_CLEAR 만큼 바깥으로 키운 것(45° 비탈은 √2 배)"""
    u = abs((u + SC_P / 2) % SC_P - SC_P / 2)
    c = SC_CLEAR
    return max(SC_R - SC_H + c, min(SC_R + c, SC_R + SC_FLAT - u + c * math.sqrt(2)))


def screw_rod():
    rod = thread_solid(screw_prof, SC_P, SC_LEN, n_sec=144, per_turn=24)
    return rod - prism(P.cross_hole(), -1, SC_LEN + 1)


def nut_plan_outer():
    c0 = Point(0, 0).buffer(10.0, 96)
    ears = [hull2(c0, Point(x, 0).buffer(5.05, 48)) for x in (NUT_EAR, -NUT_EAR)]
    return unary_union([c0] + ears).difference(unary_union([P.round_hole(NUT_EAR, 0), P.round_hole(-NUT_EAR, 0)]))


def nut():
    void = thread_solid(nut_void_prof, SC_P, T + 2 * SC_P, n_sec=144, per_turn=24).translate((0, 0, -SC_P))
    return prism(nut_plan_outer(), 0, T) - void


def screw_axial_profiles(n=4):
    """축 단면(가로 u, 세로 r): 막대 살과 너트 살 — 틈 계산용"""
    us = np.linspace(-n * SC_P, n * SC_P, 1601)
    rod = Polygon([(us[0], 0)] + [(u, screw_prof(u)) for u in us] + [(us[-1], 0)])
    nutp = Polygon([(us[-1], 10), (us[0], 10)] + [(u, nut_void_prof(u)) for u in us])
    return rod.buffer(0), nutp.buffer(0)


# ═════════════════════════ 905 내접 고리 기어 ═════════════════════════
RG_Z, RG_M = 44, 1.0
RG_ADD, RG_DED = 1.2, 1.25    # 안쪽 이 길이: 이끝 반지름 20.8, 이뿌리 반지름 23.25
RG_BL = 0.30                  # 이 두께 틈(상자 기어는 정확한 인벌류트가 아니라 넉넉히)
RG_WALL = 3.0
RG_EARS = [(24, 16), (-24, 16), (-24, -16), (24, -16)]   # 핀 구멍(가운데에서 6×4칸 자리)
RG_PINIONS = {"gear12": (12, 16.0), "gear28": (28, 8.0)}   # 상자 기어: (이 수, 축 사이 거리)


def ring_teeth_hole():
    rp = RG_M * RG_Z / 2
    return involute_gear(RG_Z, RG_M, s=math.pi * RG_M / 2 + RG_BL, ra=rp + RG_DED, rf=rp - RG_ADD, n_flank=16)


def ring_gear_plan():
    rp = RG_M * RG_Z / 2
    ro = rp + RG_DED + RG_WALL
    disc = Point(0, 0).buffer(ro, 160)
    ears = [hull2(Point(x, y).buffer(5.05, 48), Point(x * 0.75, y * 0.75).buffer(5.05, 48)) for x, y in RG_EARS]
    holes = unary_union([P.round_hole(x, y) for x, y in RG_EARS])
    return unary_union([disc] + ears).difference(holes).difference(ring_teeth_hole())


def ring_gear():
    return prism(ring_gear_plan(), 0, T)


def pinion(z):
    """상자 기어를 곧은 이 기어(모듈 1, 압력각 20°)로 본 모양 — 맞물림 계산용"""
    return involute_gear(z, 1.0)


# ═════════════════════════ 906 맞물림 클러치 ═════════════════════════
CL_R, CL_RI = 10.5, 4.6       # 원판 반지름, 턱 안쪽 반지름
CL_BASE = 4.0                 # 바닥판 두께(턱 높이 3.8)
CL_N, CL_JAW = 3, 50.0        # 턱 수, 턱 폭(°) — 빈자리 70° 라 10° 씩 여유
CL_EAR = 2 * STUD             # 헛도는 쪽 옆 핀 구멍까지 16


def clutch_jaws():
    ring = Point(0, 0).buffer(CL_R, 128).difference(Point(0, 0).buffer(CL_RI, 64))
    secs = []
    for k in range(CL_N):
        a0 = 360.0 / CL_N * k - CL_JAW / 2
        pts = [(0, 0)] + [(30 * math.cos((a0 + CL_JAW * t) * DEG), 30 * math.sin((a0 + CL_JAW * t) * DEG)) for t in np.linspace(0, 1, 16)]
        secs.append(Polygon(pts))
    return ring.intersection(unary_union(secs))


def clutch_plans(kind):
    """(바닥판 모양, 턱 층 모양)"""
    disc = Point(0, 0).buffer(CL_R, 128)
    if kind == "drive":
        hole = P.cross_hole()
        return disc.difference(hole), clutch_jaws().difference(hole)
    ear = hull2(Point(0, 0).buffer(6.0, 48), Point(CL_EAR, 0).buffer(5.05, 48))
    holes = unary_union([P.round_hole(0, 0), P.round_hole(CL_EAR, 0)])
    base = disc.union(ear).difference(holes)
    # 턱 층의 귀: 맞은편 원판(반지름 10.5)이 돌 자리에서 0.9mm 띄워 x≥11.4 만 남긴다(구멍 둘레 살 2.05)
    ear_up = Point(CL_EAR, 0).buffer(5.05, 48).intersection(box(CL_R + 0.9, -10, 40, 10))
    upper = clutch_jaws().union(ear_up).difference(holes)
    return base, upper


def clutch(kind):
    b, u = clutch_plans(kind)
    return layers([(b, 0, CL_BASE), (u, CL_BASE, T)])


# ═════════════════════════ 907 유니버설 조인트 ═════════════════════════
UJ_GAP = 5.5        # 갈래 안쪽 면까지(가운데에서)
UJ_PRONG = 3.2      # 갈래 두께
UJ_W = 10.0         # 갈래 폭
UJ_HUB = T          # 십자 구멍 허브 높이
UJ_UP = 10.0        # 허브 윗면 ~ 핀 중심
UJ_SLOT = 4.0       # 갈래 끝 홈 폭(가운데 토막 핀의 납작한 두께 3.4 가 지나감)
SP_BODY, SP_TH, SP_PIN = 9.0, 3.4, 4.8   # 가운데 토막: 몸 한 변, 두께, 핀 지름
UJ_OUT = UJ_GAP + UJ_PRONG                 # 8.7


def yoke_hub_plan():
    g = unary_union([Point(0, 0).buffer(UJ_OUT, 96), box(UJ_GAP, -UJ_W / 2, UJ_OUT, UJ_W / 2),
                     box(-UJ_OUT, -UJ_W / 2, -UJ_GAP, UJ_W / 2)])
    return g.difference(P.cross_hole())


def prong_profile():
    """갈래 옆모습(가로 y, 세로 z). 위가 트인 홈으로 핀을 넣고 돌려 잠근다"""
    zc = UJ_HUB + UJ_UP
    g = box(-UJ_W / 2, UJ_HUB, UJ_W / 2, zc).union(Point(0, zc).buffer(UJ_W / 2, 64))
    return g.difference(Point(0, zc).buffer(P.PIN_D / 2, 64)).difference(box(-UJ_SLOT / 2, zc, UJ_SLOT / 2, zc + 10))


def yoke():
    hub = prism(yoke_hub_plan(), 0, UJ_HUB)
    pr = cross_section(prong_profile()).extrude(UJ_PRONG)
    M = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]      # (y, z, 두께) → (x, y, z)
    p1 = pr.transform(mat(M, (UJ_GAP, 0, 0)))
    p2 = pr.transform(mat(M, (-UJ_OUT, 0, 0)))
    return hub + p1 + p2


def spider():
    body = mf.Manifold.cube((SP_BODY, SP_BODY, SP_TH)).translate((-SP_BODY / 2, -SP_BODY / 2, 0))
    L = 2 * UJ_OUT
    cyl = mf.Manifold.cylinder(L, SP_PIN / 2, SP_PIN / 2, 64).translate((0, 0, -L / 2))
    px = cyl.rotate((0, 90, 0)).translate((0, 0, SP_TH / 2))
    py = cyl.rotate((90, 0, 0)).translate((0, 0, SP_TH / 2))
    slab = mf.Manifold.cube((L + 2, L + 2, SP_TH)).translate((-L / 2 - 1, -L / 2 - 1, 0))
    return body + ((px + py) ^ slab)


def ujoint_pose(alpha_deg, beta_deg):
    """조립 자세: 가운데 토막이 원점(두께 가운데). 아래 갈래는 x 축 둘레로 alpha, 위 갈래는 y 축 둘레로 beta 꺾임"""
    zc = UJ_HUB + UJ_UP
    y1 = yoke().translate((0, 0, -zc)).rotate((alpha_deg, 0, 0))
    y2 = yoke().translate((0, 0, -zc)).rotate((0, 0, 90)).rotate((180, 0, 0)).rotate((0, beta_deg, 0))
    sp = spider().translate((0, 0, -SP_TH / 2))
    return y1, y2, sp


def ujoint_parts():
    """한 파일: 갈래 2개 + 가운데 토막 1개를 바닥에 나란히"""
    y = yoke()
    return y.translate((-12, 0, 0)) + y.translate((12, 0, 0)) + spider().translate((0, 22, 0))


# ═════════════════════════ 908 판 스프링 ═════════════════════════
LS_T = 0.9          # 띠 두께
LS_FREE = 6 * STUD  # 띠 길이 48(뿌리 끝에서)


def leaf_spring_plan():
    root = hull2(Point(0, 0).buffer(5.0, 48), Point(STUD, 0).buffer(5.0, 48))
    x0 = STUD + 5.0
    taper = hull2(Point(STUD, 0).buffer(5.0, 48), box(x0 + 4.0, -LS_T / 2, x0 + 4.5, LS_T / 2))
    band = box(x0, -LS_T / 2, x0 + LS_FREE, LS_T / 2)
    tip = Point(x0 + LS_FREE, 0).buffer(1.5, 24)
    holes = unary_union([P.round_hole(0, 0), P.round_hole(STUD, 0)])
    return unary_union([root, taper, band, tip]).difference(holes)


def leaf_spring():
    return prism(leaf_spring_plan(), 0, T)


def leaf_numbers():
    """띠 힘 계산(PLA 탄성 3500 N/mm²): 끝을 1mm 밀 때 힘, 10mm 밀 때 굽힘 응력"""
    E, b, t, L = 3500.0, T, LS_T, LS_FREE
    I = b * t ** 3 / 12
    k = 3 * E * I / L ** 3
    s10 = 3 * E * t * 10 / (2 * L ** 2)
    return k, s10


# ═════════════════════════ 살 두께 검사 ═════════════════════════
def hole_walls(g):
    """평면 모양 g 의 구멍마다: 바깥 윤곽·다른 구멍까지 가장 가까운 거리"""
    out = []
    for p in polys(g):
        rings = [Polygon(r) for r in p.interiors]
        for i, r in enumerate(rings):
            d = p.exterior.distance(r.exterior)
            for j, q in enumerate(rings):
                if i != j:
                    d = min(d, r.exterior.distance(q.exterior))
            out.append(d)
    return min(out) if out else None


def thin_area(g, t=2.0):
    """두께 t 보다 얇은 곳 넓이(mm²): t/2 만큼 깎았다 되살려 잃은 넓이(뾰족한 볼록 모서리 몫은 빼려고 각진 이음)"""
    o = g.buffer(-t / 2, join_style=2, mitre_limit=10).buffer(t / 2, join_style=2, mitre_limit=10)
    return g.difference(o).area


def wall_rows():
    """(부품, 무엇, 값 mm) — 이·나사산·스프링 띠는 원래 얇으므로 빼고, 이뿌리 원을 바깥으로 본다"""
    rows = []
    ch = P.cross_hole()
    for kind, nm in (("small", "901 작은 도르래"), ("big", "901 큰 도르래")):
        R = PUL_R[kind]
        rows.append((nm, "구멍~홈 바닥 원", hole_walls(pulley_plan(kind))))
        prof = pulley_profile(R)
        rows.append((nm, "홈 양옆 테 두께", PUL_LIP))
        rows.append((nm, "단면에서 2mm 보다 얇은 넓이(mm²)", thin_area(prof)))
    rw = WM_RP - 1.25 * WM_M
    rows.append(("903 웜", "십자 구멍~이뿌리", Point(0, 0).buffer(rw, 128).exterior.distance(cross_45())))
    rows.append(("903 웜 기어", "십자 구멍~이뿌리(가운데 면)", Point(0, 0).buffer(WM_A - WM_RP - 1.25 * WM_M, 128).exterior.distance(ch)))
    rows.append(("904 나사 막대", "십자 구멍~골 바닥", Point(0, 0).buffer(SC_R - SC_H, 128).exterior.distance(ch)))
    nut_body = nut_plan_outer().difference(Point(0, 0).buffer(SC_R + SC_CLEAR, 128))
    rows.append(("904 너트", "나사 구멍·핀 구멍 둘레", hole_walls(nut_body)))
    rp = RG_M * RG_Z / 2
    ring_body = ring_gear_plan().union(ring_teeth_hole()).difference(Point(0, 0).buffer(rp + RG_DED, 160))
    rows.append(("905 고리 기어", "이뿌리 원~바깥·핀 구멍", hole_walls(ring_body)))
    rows.append(("905 고리 기어", "2mm 보다 얇은 넓이(mm², 이 빼고)", thin_area(ring_body)))
    for kind, nm in (("drive", "906 클러치(십자)"), ("idle", "906 클러치(헛돎)")):
        b, u = clutch_plans(kind)
        rows.append((nm, "바닥판 구멍 둘레", hole_walls(b)))
        rows.append((nm, "턱 층 2mm 보다 얇은 넓이(mm²)", thin_area(u)))
    rows.append(("907 갈래", "허브 십자 구멍 둘레", hole_walls(yoke_hub_plan())))
    pp = prong_profile()
    rows.append(("907 갈래", "핀 구멍 양옆 살(옆모습)", min((UJ_W - P.PIN_D) / 2, (UJ_W - UJ_SLOT) / 2)))
    rows.append(("907 갈래", "옆모습 2mm 보다 얇은 넓이(mm²)", thin_area(pp)))
    rows.append(("907 갈래", "갈래 두께", UJ_PRONG))
    rows.append(("907 가운데 토막", "두께", SP_TH))
    root = leaf_spring_plan().intersection(box(-6, -6, STUD + 5.0, 6))
    rows.append(("908 판 스프링 뿌리", "핀 구멍 둘레", hole_walls(root)))
    b, u = clutch_plans("idle")
    rows.append(("906 클러치(헛돎)", "귀 구멍~턱 층 끝", u.intersection(box(CL_R + 0.5, -10, 40, 10)).exterior.distance(Point(CL_EAR, 0)) - P.PIN_D / 2))
    return rows


# ═════════════════════════ 만들 STL 목록 ═════════════════════════
def stl_jobs():
    """(파일 이름, Manifold 만드는 함수, 구멍 확인 점들 또는 None)"""
    return [
        ("901-pulley-small.stl", lambda: pulley("small"), [(0, 0)]),
        ("901-pulley-big.stl", lambda: pulley("big"), [(0, 0), (STUD, 0), (0, STUD)]),
        ("903-worm-halves.stl", worm_halves, None),
        ("903-worm-wheel.stl", worm_wheel, [(0, 0)]),
        ("904-screw-rod.stl", screw_rod, [(0, 0)]),
        ("904-nut.stl", nut, [(0, 0), (NUT_EAR, 0), (-NUT_EAR, 0)]),
        ("905-ring-gear.stl", ring_gear, [(0, 0)] + RG_EARS),
        ("906-clutch-drive.stl", lambda: clutch("drive"), [(0, 0)]),
        ("906-clutch-idle.stl", lambda: clutch("idle"), [(0, 0), (CL_EAR, 0)]),
        ("907-ujoint.stl", ujoint_parts, None),
        ("908-leaf-spring.stl", leaf_spring, [(0, 0), (STUD, 0)]),
    ]
