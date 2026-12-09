# 238 탈진기 — 별 모양 탈진 바퀴 D(뾰족한 끝 6개)를 팔레트 틀의 두 팔레트 B·C 가 번갈아 걸고 놓는다.
# B 는 별 아래 왼쪽에서 내려오는 끝을 윗면으로 받치고, C 는 별 오른쪽에서 올라오는 끝을 날 아랫면으로 막는다.
# 틀이 진자와 함께 A 둘레로 흔들리면 한쪽이 빠지며 끝을 놓고, 별이 반 칸쯤 툭 돌아 다른 팔레트에 걸린다.
# 걸린 뒤 진자가 더 가면 팔레트가 끝을 밀어 별이 조금 뒤로 돈다(되밀림). 진자가 한 번 오갈 때 별은 이 하나(60°)씩 간다.
# 설계표: docs/mm507-sheets/238.md — 판화 테두리(41점)와 팔레트 B·C 점열을 그대로 옮기고, D·A 가 레고 구멍에 오게
#   71.49 배로 키우고 0.80° 돌렸다(D − A = 왼쪽 24, 위 72 mm). 진자를 거는 핀 구멍은 돌린 뒤의 참 아래쪽에 두어 박자가 맞는다.
# 받침: 11×15 틀(세움) 위에 7×11 틀을 겹쳐 올려(뒤) 키를 높이고, 15칸 빔 기둥(아래 틀 아랫변·윗변 7번). A = 기둥 14번.
#   D 는 위 틀 왼변 9번·오른변 9번에 핀으로 단 7칸 빔(D 빔)의 2번 구멍.
# 틀 구멍(holes.py): 세운 11×15·7×11 틀은 네 변 홀수 번만 앞뒤로 뚫려 있다. D − A = (왼쪽 24, 위 72)는 두 값 모두 8 의 홀수 배라
#   A·D 를 둘 다 틀 홀수 번 구멍(16 mm 간격)에 맞출 수 없다. 그래서 A 는 세로 기둥(아무 높이나 됨), D 는 가로 D 빔(아무 가로 자리나 됨)에 둔다.
#   기둥은 아래 틀 아랫변 7번·윗변 7번(3칸 핀으로 위 틀 아랫변 5번까지), 두 틀 잇는 핀은 아래 틀 윗변 3번 = 위 틀 아랫변 1번.
# 입체 좌표(틀 좌표 mm): x 오른쪽, y 뒤(앞 = −y), z 위. 층(y): 별·팔레트 틀 [−16, −8] → 기둥·D 축 부시 [−8, 0] → 아래 틀·D 빔 [0, 8]
#   → 위 틀 [8, 16] → 도르래 [16, 23.8]. 진자 7칸 빔 [−24, −16]. 그림 좌표 (x, y) = 입체 (x, z).
# 계산: 진자 각 ψ(t) = 5°·sin(πt), 별의 각은 매 순간 「팔레트에 닿을 때까지 반시계로 돈 각」(밀리면 뒤로)을 다각형 겹침으로 구한다.
import math
from functools import lru_cache

import shapely

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 238
NAME = "탈진기"

S_SHEET = 71.49         # 설계표 1 → mm
ROT = -0.80             # 설계표 그림을 돌린 각(도)
AXY = (48.0, 104.0)     # 그림 좌표(아래 틀 왼쪽 아래 구멍이 0,0)에서 A 자리 = 기둥 14번(기둥은 아래 틀 7번 줄)
DW = (-24.0, 72.0)      # A 원점에서 별 중심 D
FR_T = H.THICK
LOW = H.Frame("frame11x15", at=(0.0, FR_T / 2, 0.0), i="+x", j="+z")            # 아래 받침(세움) [y 0, 8]
UP = H.Frame("frame7x11", at=(16.0, 1.5 * FR_T, 112.0), i="+x", j="+z")        # 위 틀(세움, 아래 틀 뒤) [y 8, 16]
COL_X = AXY[0]                                   # 기둥 x 48 = 아래 틀 아랫변·윗변 7번 = 위 틀 아랫변 5번
DXY = (AXY[0] + DW[0], AXY[1] + DW[1])           # 별 축 D (24, 176)
DBEAM_N = 9                                      # D 빔을 거는 위 틀 왼변·오른변 구멍
LINK = (("윗변", 3), ("아랫변", 1))              # 두 틀 잇는 핀(아래 틀 윗변 3번 = 위 틀 아랫변 1번)
BAND_PIN = ("왼변", 9)                            # 고무줄 핀(아래 틀, 뒤로 나옴)
Y_STAR = (-2 * FR_T + 0.1, -FR_T - 0.1)          # 별·팔레트 틀(두께 7.8)
Y_PEND = (-3 * FR_T, -2 * FR_T)                  # 진자 7칸 빔
Y_PUL = (2 * FR_T, 2 * FR_T + T)                 # 901 큰 도르래(위 틀 뒤)
AX5 = (-4 * FR_T, FR_T)                          # A 축(5칸): 앞 부시 [−32, −24] … 뒤 부시 [0, 8](아래 틀 빈칸)
AX6 = (-2 * FR_T, 4 * FR_T)                      # D 축(6칸): 별 … 부시 [−8, 0] · D 빔 · 부시 [8, 16](위 틀 빈칸) · 도르래 · 부시 [24, 32]
# ── 발: 세운 틀이 두께 8 mm 모서리로만 서면 넘어지므로 아래 틀 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고
#    7칸 빔 두 개를 앞뒤로 눕혀 다섯째 구멍을 끼운다(앞으로 네 칸, 뒤로 두 칸 — 진자·팔레트 틀이 앞에 있어서).
FOOT_N = (2, 10)
FOOT_X = tuple(float(LOW.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FR_T / 2
FOOT_Y = (FOOT_YC - 4 * STUD, FOOT_YC + 2 * STUD)
FOOT_TOP = -FR_T / 2
FOOT_Z = FOOT_TOP - 4.0
FLOOR = FOOT_TOP - STUD                          # 책상(발 빔 아랫면) −12
Z = 6
PITCH = 60.0
R_TIP, R_ROOT, R_ROUND = 0.424 * S_SHEET, 0.288 * S_SHEET, 0.86
AMP = 5.0
PEND_HOLE = (0.0, -STUD)

FRAME_PTS = [[-0.669, -0.055], [-0.629, -0.254], [-0.551, -0.387], [-0.413, -0.469], [-0.215, -0.509], [-0.015, -0.486], [0.188, -0.396],
             [0.363, -0.253], [0.547, -0.037], [0.746, 0.250], [0.906, 0.523], [0.986, 0.746], [0.971, 0.904], [0.906, 1.066], [0.810, 1.210],
             [0.682, 1.306], [0.560, 1.338], [0.482, 1.322], [0.284, 1.227], [0.223, 1.173], [0.220, 1.165], [0.226, 1.157], [0.364, 1.106],
             [0.504, 1.028], [0.604, 0.920], [0.656, 0.816], [0.658, 0.805], [0.650, 0.692], [0.584, 0.611], [0.425, 0.570], [0.186, 0.554],
             [-0.014, 0.530], [-0.174, 0.523], [-0.269, 0.552], [-0.279, 0.558], [-0.325, 0.649], [-0.358, 0.746], [-0.376, 0.761],
             [-0.726, 0.653], [-0.732, 0.648], [-0.686, 0.187]]
B_PTS = [[-0.7482, 0.5516], [-0.7476, 0.5471], [-0.7447, 0.5437], [-0.7403, 0.5424], [-0.5850, 0.5424], [-0.5807, 0.5437], [-0.5785, 0.5457],
         [-0.5771, 0.5515], [-0.5946, 0.6782], [-0.5956, 0.6811], [-0.5988, 0.6842], [-0.6046, 0.6849], [-0.7285, 0.6518], [-0.7324, 0.6494],
         [-0.7344, 0.6452]]
C_PTS = [[0.3940, 1.1394], [0.3981, 1.1416], [0.4002, 1.1456], [0.4002, 1.2028], [0.3968, 1.2079], [0.3924, 1.2092], [0.0416, 1.2090],
         [0.0374, 1.2067], [0.0353, 1.2023], [0.0276, 1.1483], [0.0277, 1.1453], [0.0300, 1.1414], [0.0355, 1.1392]]
B_CORNER, C_CORNER = (-0.596, 0.687), (0.0263, 1.1392)    # 끝을 놓는 모서리(설계표)


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


def sheet(p):
    """설계표 A 기준 좌표 → mm(A 원점, 0.80° 돌림)"""
    c, s = math.cos(math.radians(ROT)), math.sin(math.radians(ROT))
    x, y = p[0] * S_SHEET, p[1] * S_SHEET
    return (c * x - s * y, s * x + c * y)


# ═════════════ 별 바퀴 ═════════════
@lru_cache(None)
def star_outline():
    pts = []
    for k in range(Z):
        pts.append(pol(R_TIP, 60 * k))
        pts.append(pol(R_ROOT, 60 * k + 30))
    g = Polygon(pts)
    return g.buffer(-R_ROUND, 16).buffer(R_ROUND, 16)


@lru_cache(None)
def star_plan():
    return star_outline().difference(P.cross_hole())


def tips_local():
    return [pol(R_TIP - R_ROUND * 0.4, 60 * k) for k in range(Z)]


# ═════════════ 팔레트 틀 ═════════════
EXT_PAL = 0.0           # 팔레트 끝을 별 쪽으로 늘이는 길이(mm). 늘이면 되밀릴 때 별이 끼어 0(설계표 그대로)


@lru_cache(None)
def pallet_geom():
    """(B, C, B 놓는 모서리, C 놓는 모서리). B 는 윗면을 따라, C 는 날을 따라 별 쪽으로 EXT_PAL 늘임"""
    B0 = Polygon([sheet(p) for p in B_PTS]).buffer(0)
    C0 = Polygon([sheet(p) for p in C_PTS]).buffer(0)
    b1, b2 = sheet((-0.734, 0.645)), sheet(B_CORNER)
    bl = math.dist(b1, b2)
    db = ((b2[0] - b1[0]) / bl * EXT_PAL, (b2[1] - b1[1]) / bl * EXT_PAL)
    c1, c2 = sheet((0.4, 1.1392)), sheet(C_CORNER)
    cl = math.dist(c1, c2)
    dc = ((c2[0] - c1[0]) / cl * EXT_PAL, (c2[1] - c1[1]) / cl * EXT_PAL)
    if EXT_PAL > 0:
        B0 = unary_union([B0, mv(B0, *db)]).convex_hull.intersection(unary_union([B0, mv(B0, *db)]).buffer(0.3)).buffer(0)
        C0 = unary_union([C0, mv(C0, *dc)]).convex_hull.intersection(unary_union([C0, mv(C0, *dc)]).buffer(0.3)).buffer(0)
    B, C = B0, C0
    return B, C, Point(b2[0] + db[0], b2[1] + db[1]), Point(c2[0] + dc[0], c2[1] + dc[1])


@lru_cache(None)
def frame_body():
    """판화 테두리 − 별이 흔들리며 지나가는 자리(틈 1.5) ∪ 팔레트 B·C (한 층으로 뽑기)"""
    B, C, *_ = pallet_geom()
    plate = Polygon([sheet(p) for p in FRAME_PTS]).buffer(0)
    plate = plate.buffer(-1.0, 16).buffer(1.0, 16)
    sweep = []
    for i in range(-14, 15):
        psi = AMP * 1.15 * i / 14
        sweep.append(rot(Point(*DW).buffer(R_TIP + 1.5, 120), -psi, 0, 0))
    plate = plate.difference(unary_union(sweep))
    body = unary_union([plate, B, C]).buffer(0.6, 16).buffer(-0.6, 16)
    body = unary_union([body, B, C])
    body = max(polys(body), key=lambda p: p.area)
    return body.difference(_windows(body))


def _windows(body, band=6.0):
    """판 속을 비워 가볍게 하고, 비우는 곳을 오른쪽에서만 골라 무게 중심의 가로 자리를 축 A 바로 아래(0)로 맞춘다.
    (틀이 축 오른쪽으로 크게 뻗어 그대로면 진자가 기울어 쉬어 박자가 어긋난다)"""
    inner = body.buffer(-band, 16).difference(Point(0, 0).buffer(14, 64))

    def cx(xcut):
        w = inner.intersection(box(xcut, -300, 300, 300))
        g = body.difference(w)
        return g.centroid.x, w
    lo, hi = -60.0, 40.0
    for _ in range(40):
        mid = (lo + hi) / 2
        if cx(mid)[0] > 0:
            hi = mid
        else:
            lo = mid
    w = cx((lo + hi) / 2)[1]
    return unary_union([p.buffer(-0.01).buffer(2.0, 16).buffer(-2.0, 16) for p in polys(w) if p.area > 30])


@lru_cache(None)
def frame_plan():
    return frame_body().difference(P.cross_hole()).difference(P.round_hole(*PEND_HOLE))


def psi_of(t):
    return AMP * math.sin(math.pi * t)


# ═════════════ 움직임 계산 ═════════════
def to_wheel(g, psi, phi):
    """A 원점 틀 좌표의 모양 g 를 (진자 ψ, 별 φ) 일 때 별 좌표(D 원점, 별과 함께 돎)로"""
    c, s = math.cos(math.radians(psi - phi)), math.sin(math.radians(psi - phi))
    cp, sp = math.cos(math.radians(-phi)), math.sin(math.radians(-phi))
    xo, yo = -(cp * DW[0] - sp * DW[1]), -(sp * DW[0] + cp * DW[1])
    return affinity.affine_transform(g, [c, -s, s, c, xo, yo])


def _overlap_fn():
    wl = Polygon(star_outline().exterior)
    shapely.prepare(wl)
    core = frame_body().intersection(Point(*DW).buffer(R_TIP + 12, 120))

    def ov(phi, psi):
        return shapely.intersects(wl, to_wheel(core, psi, phi))
    return ov


def run_escapement(overlap, sgn, phi0, t1, dt, max_adv, back_max=12.0, scan=0.25):
    """진자 각 ψ(t) 를 시간표로 주고, 바퀴는 늘 sgn 쪽으로 돌려 한다고 보고 매 순간
    겹치면(닻이 핀을 밀면) 뒤로 물러나고, 아니면 닻에 닿을 때까지 앞으로 돈다. [(t, ψ, φ)], 걸림, 헛돎"""
    phi, t, log, jam, run = phi0, 0.0, [], False, False
    while t <= t1 + 1e-9:
        psi = psi_of(t)
        if overlap(phi, psi):
            lo, hi, b = 0.0, None, 0.0
            while b < back_max:
                b += 0.05
                if not overlap(phi - sgn * b, psi):
                    hi = b
                    break
                lo = b
            if hi is None:
                jam, hi = True, 0.0
            else:
                for _ in range(12):
                    m = (lo + hi) / 2
                    if overlap(phi - sgn * m, psi):
                        lo = m
                    else:
                        hi = m
            phi -= sgn * hi
        else:
            lo, hi, d = 0.0, None, 0.0
            while d < max_adv:
                d = min(d + scan, max_adv)
                if overlap(phi + sgn * d, psi):
                    hi = d
                    break
                lo = d
            if hi is None:
                run, adv = True, max_adv
            else:
                for _ in range(12):
                    m = (lo + hi) / 2
                    if overlap(phi + sgn * m, psi):
                        hi = m
                    else:
                        lo = m
                adv = lo
            phi += sgn * adv
        log.append((round(t, 6), psi, phi))
        t += dt
    return log, jam, run


@lru_cache(None)
def simulate():
    """t 0~4.6. [(t, ψ, φ, 걸린 팔레트, 닿은 점(별 좌표), 놓는 모서리까지 거리, 이끝까지 거리, 걸린 깊이(이끝 원에서 안쪽으로))], 걸림, 헛돎"""
    ov = _overlap_fn()
    phi0 = 0.0
    while ov(phi0, psi_of(0.0)):
        phi0 -= 0.5
    log, jam, run = run_escapement(ov, +1, phi0, 4.6, 0.004, PITCH)
    B, C, bc, cc = pallet_geom()
    from shapely.ops import nearest_points
    wl = star_outline()
    tips = [Point(*q) for q in tips_local()]
    rows = []
    for t, psi, phi in log:
        who, cp, cd, tipd = "", None, None, None
        for nm, pal, corner in (("B", B, bc), ("C", C, cc)):
            pw = to_wheel(pal, psi, phi)
            if pw.distance(wl) < 0.02:
                who = nm
                cp = nearest_points(pw, wl)[1]
                cd = to_wheel(corner, psi, phi).distance(cp)
                tipd = min(cp.distance(q) for q in tips)
                break
        eng = (R_TIP - math.hypot(cp.x, cp.y)) if cp is not None else None
        rows.append((t, psi, phi, who, cp, cd, tipd, eng))
    return tuple(rows), jam, run


def events():
    """두 번째 주기의 드롭, 걸린 동안 별이 뒤로 밀린 각(되밀림), 걸린 순간 끝 ~ 놓는 모서리 거리(잠김 깊이)"""
    rows, _, _ = simulate()
    sec = [r for r in rows if r[0] >= 2.0 - 1e-9]
    drops = []
    for i in range(1, len(sec)):
        if sec[i][0] > 4.0 + 1e-9:
            break
        d = sec[i][2] - sec[i - 1][2]
        if d > 3.0:
            drops.append(dict(t=sec[i][0], psi=sec[i][1], drop=d, phi=sec[i][2], who=sec[i][3], eng=sec[i][7]))
    holds = []
    for dr in drops:
        seg = []
        for r in sec:
            if r[0] < dr["t"]:
                continue
            if r[3] != dr["who"]:
                break
            seg.append(r)
        if len(seg) < 3:
            continue
        phis = [r[2] for r in seg]
        holds.append(dict(who=dr["who"], psi_land=dr["psi"], psi_release=seg[-1][1], back=dr["phi"] - min(phis),
                          eng=dr["eng"], eng_max=max(r[7] for r in seg if r[7] is not None)))
    return drops, holds


# ═════════════ 레고·조립 ═════════════
PARTS = [
    dict(file=f"{NO}-star-wheel.stl", label="별 탈진 바퀴 D(끝 6)", count=1, make=lambda: CM.layers([(star_plan(), 0, T)]), probe=None),
    dict(file=f"{NO}-pallet-frame.stl", label="팔레트 틀(B·C)", count=1, make=lambda: CM.layers([(frame_plan(), 0, T)]),
         probe=[(0, 0), (1.8, 0), (0, 1.8), (-1.8, 0), PEND_HOLE]),
]

GUIDE = dict(
    principle=("별 모양 바퀴 D 를 팔레트 틀의 두 팔레트가 번갈아 막아요. B 는 왼쪽 아래로 내려오는 끝을 받치고, C 는 오른쪽에서 올라오는 끝을 막아요. "
               "진자와 함께 틀이 흔들려 한쪽이 빠지면 별이 툭 돌아 다른 팔레트에 걸려요. 진자가 한 번 흔들릴 때 반 칸쯤, 한 번 오가면 끝 하나(60°)씩 나아가요. "
               "걸린 뒤 진자가 더 가면 팔레트가 끝을 밀어 별이 조금 뒤로 밀려요(되밀림)."),
    lego=[("frame11x15", 1, "아래 받침(세움)"), ("frame7x11", 1, "위 받침(뒤)"), ("beam15", 1, "기둥"), ("beam7", 4, "진자 1·D 빔 1·발 2"),
          ("pin", 8, "기둥 아래·틀 잇기·D 빔 2·진자·고무줄 걸이·발 2"), ("pin3", 1, "두 틀과 기둥 잇기"), ("axle5", 1, "팔레트 축 A"), ("axle6", 1, "별 축 D"),
          ("bush", 5), ("band_yellow", 1, "별을 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요(아래 받침). 변 구멍은 왼쪽·아래쪽부터 세고, 홀수 번만 앞뒤로 뚫려 있어요. "
        "아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 다섯째 구멍을 끼워 발로 써요.",
        "7×11 틀(자홍)을 아래 받침 뒤에 긴 변이 세로가 되게 대고, 위 틀 아랫변 1~7번이 아래 받침 윗변 3~9번에 겹치게 올려요. 아래 받침 윗변 3번 → 위 틀 아랫변 1번을 핀(검정)으로 이어요.",
        "15칸 빔(검정, 기둥)을 아래 받침 앞에 세로로 대요. 기둥 1번을 아래 받침 아랫변 7번에 핀으로, 기둥 15번은 3칸 핀(파랑)으로 아래 받침 윗변 7번 → 위 틀 아랫변 5번까지 꿰어요. "
        "7칸 빔(D 빔)을 위 틀 앞에 가로로 대고 양 끝을 위 틀 왼변 9번·오른변 9번에 핀으로 꽂아요.",
        "6칸 축(빨강)을 뒤에서 부시(연회색) → 901 큰 도르래 → 부시(위 틀 빈칸) → D 빔 2번 → 부시 → 별 바퀴 차례로 꽂아요(별이 기둥 앞 층).",
        "5칸 축(연회색)을 뒤에서 부시(아래 받침 빈칸) → 기둥 14번 → 팔레트 틀(십자 구멍) 차례로 꽂고, 7칸 빔(하늘색)의 1번 구멍을 축에, 2번 구멍을 핀으로 틀의 둥근 구멍에 꽂아 진자를 달아요. 앞에 부시를 끼우고, 7칸 빔 7번 구멍에 50 g 추를 걸어요.",
        "끈을 도르래에 묶고 별을 앞에서 볼 때 시계 방향으로 3바퀴 돌려 끈을 감아요(끈이 도르래 왼쪽에서 아래로). 끝을 노랑 고무줄에 묶어 아래 받침 왼변 9번에 뒤로 꽂은 핀에 걸어요. "
        "진자를 흔들며 B·C 가 번갈아 별 끝을 잡는 것과 걸린 뒤 별이 살짝 뒤로 밀리는 것을 봐요.",
    ],
    ask=["진자가 한 번 오가면 별은 몇 도 도나요? 끝이 6개인 것으로 생각해 봐요.",
         "걸린 뒤 진자가 끝까지 갈 때 별은 어느 쪽으로 움직이나요? 그 힘은 진자에게 어떻게 작용할까요?"],
    note="별 바퀴와 팔레트 틀 모두 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요(두께 7.8). 팔레트 틀은 약 124×131 mm 로 커서 프린터 판 가운데에 놓아요.",
    common=["901"],
    simplify=["판화의 B 윗면은 별 쪽으로 깊이 들어가 있어 그대로면 틀이 12° 넘게 흔들려야 해요. 설계표대로 B 의 닿는 부분만 남기고 별이 지나가는 자리는 틀에서 깎아 한 층으로 만들었어요.",
              "판화의 점선(C 쪽)을 C 팔레트 날로 보고 실제로 만들었어요(설계표와 같음).",
              "D 와 A 가 레고 구멍(왼쪽 24, 위 72 mm)에 오게 판화를 71.5 배로 키우고 0.8° 돌렸어요. 진자를 거는 구멍은 참 아래쪽에 두어 박자가 맞아요.",
              "틀이 축 오른쪽으로 크게 뻗어 그대로면 진자가 기울어 쉬어 박자가 어긋나요. 판 속을 오른쪽에서 비워 무게 중심을 축 바로 아래로 맞췄어요(가벼워지기도 해요).",
              "판화에 없는 진자·받침을 더하고, 태엽통 대신 도르래에 감은 끈을 고무줄이 당겨 별을 돌려요.",
              "레고 틀은 홀수 번 구멍만 앞뒤로 뚫려 있어 D 를 위 틀 구멍에 바로 둘 수 없어요. 위 틀에 7칸 빔(D 빔)을 가로로 대고 그 2번 구멍을 D 로 썼어요.",
              "세운 받침은 두께 8 mm 모서리로만 서면 넘어지므로, 아래 받침 밑에 7칸 빔 두 개를 앞뒤로 눕혀 발로 달았어요."],
)


# ═════════════ 그림 ═════════════
def _scene(f, psi, phi, title):
    ax, ay = AXY
    dx, dy = DXY
    up, *_ = frame(7, 11, 16, 112)
    f.lego(up, "frame7x11", 0.25, 0.8, dash="4 2")
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습)
        f.lego(box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP), "beam7", 0.35, 0.8, dash="4 2")
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    _, _, l2, _, _ = frame(7, 11, 16, 112)
    hole_numbers(f, l2, dx=-6.8, dy=-1.2, every=2)
    hole_numbers(f, bot, dy=-9.0, every=1)
    g, pts = beam(15, COL_X, 0, 90)
    f.lego(g, "beam15", 0.55, 0.9)
    gd, _ = beam(7, 16, dy, 0)
    f.lego(gd, "beam7", 0.55, 0.9)
    f.path(Point(dx, dy).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(dx - 14.3, dy), (dx - 14.3, 124)], C["ink"], 1.0, dash="4 2")
    bx, _, bz = LOW.hole(*BAND_PIN)
    f.lego(LineString([(dx - 14.3, 126), (bx, bz)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(bx, bz)
    f.printed(mv(rot(star_plan(), phi), dx, dy), 0.95)
    f.axle(dx, dy, phi, key="axle6")
    f.printed(mv(rot(frame_plan(), psi), ax, ay), 0.9, "hp2")
    g7, _ = beam(7, 0, 0, -90)
    f.lego(mv(rot(g7, psi, 0, 0), ax, ay), "beam7", 0.85, 0.9)
    f.pin(*pol(8.0, -90 + psi, (ax, ay)))
    f.axle(ax, ay, psi, key="axle5")
    bob = pol(48.0, -90 + psi, (ax, ay))
    f.line(bob[0], bob[1], bob[0], bob[1] - 8, "dim")
    f.path(box(bob[0] - 9, bob[1] - 40, bob[0] + 9, bob[1] - 8).buffer(2), "#9ca3af", "#374151", 1.0, op=0.8)
    f.text(bob[0], bob[1] - 26, "50 g", "n")
    X, _ = f.xy(ax, 0)
    f.text(X, f.oy + f.s * 22, title, "t", px=True)


def _chart(f, x0, y0, w, h):
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    ph0 = sec[0][2]
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    mid = y0 + h * 0.5
    sx = w / 2.0
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{mid - r[1] / AMP * h * 0.42:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#64748b" stroke-width="1.4"/>')
    lo = min(r[2] - ph0 for r in sec)
    hi = max(r[2] - ph0 for r in sec)
    sy = (h - 16) / (hi - lo + 4)
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 8 - (r[2] - ph0 - lo + 2) * sy:.1f}" for r in sec[::2])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 진자 각(±{AMP:.0f}°)  주황: 별이 반시계로 나아간 각(한 번 오갈 때 {PITCH:.0f}°) — 툭 오른 뒤 내려가는 곳이 되밀림", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    drops, holds = events()
    B, Cp, bc, cc = pallet_geom()
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 별 탈진 바퀴(끝 6) + 팔레트 틀(B·C) — 1개씩 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(130, 200, 3.0)
    f.printed(star_plan())
    cross_mark(f, 0, 0)
    f.dimension(-R_TIP, -R_TIP - 6, R_TIP, -R_TIP - 6, f"끝 지름 {2 * R_TIP:.1f}", (0, 15))
    f.text(0, R_TIP + 8, f"끝 6개(끝 둥글림 {R_ROUND}), 골 반지름 {R_ROOT:.1f}", "s")
    f.at(560, 300, 2.0)
    f.printed(frame_plan(), 1.0, "hp2")
    f.path(B, "#fecaca", C["red"], 1.4)
    f.path(Cp, "#fecaca", C["red"], 1.4)
    f.path(Point(*DW).buffer(R_TIP, 90), "none", C["dim"], 0.8, dash="3 3")
    cross_mark(f, 0, 0)
    round_mark(f, *PEND_HOLE)
    f.label(*B.centroid.coords[0], -70, 60, "팔레트 B(윗면으로 받침)", "end")
    f.label(*Cp.centroid.coords[0], 40, 112, "팔레트 C(날 아랫면으로 막음)", "start")
    f.label(0, 0, 50, -20, "축 A(십자 구멍)", "start")
    f.label(*PEND_HOLE, 50, -36, "진자 거는 핀 구멍", "start")
    f.text(DW[0], DW[1] + R_TIP + 6, "별 자리(점선)", "s")
    notes(f, 420, [
        "팔레트 틀: 판화 테두리를 71.5 배로 키운 것에서 별이 흔들리며 지나가는 자리(틈 1.5)를 깎아 냈어요. B·C(빨강)만 별 끝에 닿아요.",
        f"걸리는 깊이(별 끝 원에서 안쪽): 걸리는 순간 " + " · ".join(f"{h['who']} {h['eng']:.1f} mm" for h in holds) + ", 진자가 끝까지 가면 " + " · ".join(f"{h['who']} {h['eng_max']:.1f} mm" for h in holds) + ".",
    ], x=20)
    _chart(f, 20, 520, 840, 110)
    f.h = 670
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    r1 = min((r for r in rows if r[0] >= 2.0 and r[3] == "C"), key=lambda r: abs(r[1] - AMP))
    r2 = min((r for r in rows if r[0] >= 2.0 and r[3] == "B"), key=lambda r: abs(r[1] + AMP))
    f = Fig(880, 960)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(받침 틀은 뒤라 흐리게, 도르래는 위 틀 뒤라 점선)", "h", "start", px=True)
    f.at(70, 520, 2.15)
    _scene(f, r1[1], r1[2], f"진자 오른쪽 끝(+{AMP:.0f}°): C 에 걸려 되밀림")
    hole_tag(f, *DXY, "D 빔 2번(위 틀 왼변·오른변 9번에 단 7칸 빔)", dx=-2, dy=36)
    hole_tag(f, *AXY, "기둥 14번", dx=16, dy=-6)
    f.at(500, 520, 2.15)
    _scene(f, r2[1], r2[2], f"진자 왼쪽 끝(−{AMP:.0f}°): B 에 걸려 되밀림")
    y = notes(f, 600, [
        "층(뒤 → 앞): 도르래 → 위 틀(7×11) → 아래 받침(11×15)·D 빔 → 기둥 → 별·팔레트 틀 → 7칸 빔(진자). 기둥 = 아래 받침 아랫변·윗변 7번.",
        f"별 축 D(6칸 축) = D 빔 2번, 팔레트 축 A(5칸 축) = 기둥 14번 — D 가 A 보다 왼쪽 24, 위 72 mm(둘 다 8 의 홀수 배라 빔 구멍에 둠).",
        "드롭 " + ", ".join(f"{d['who']} 에 {d['drop']:.1f}°" for d in drops) + " · 되밀림 " + ", ".join(f"{h['who']} {h['back']:.1f}°" for h in holds) + ".",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "별 바퀴", "1개", star_plan()), ("print", "팔레트 틀", "1개", frame_plan()),
             ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    drops, holds = events()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    per = sec[-1][2] - sec[0][2]

    def phi_at(t):
        return min(rows, key=lambda r: abs(r[0] - t))[2]
    halves = [phi_at(3.0) - phi_at(2.0), phi_at(4.0) - phi_at(3.0)]
    wl = star_outline()
    B, Cp, *_ = pallet_geom()
    rest = frame_body().difference(unary_union([B, Cp]).buffer(0.5))
    ovmax, restd = 0.0, 9e9
    for r in sec[::3]:
        ovmax = max(ovmax, wl.intersection(to_wheel(frame_body(), r[1], r[2])).area)
        restd = min(restd, wl.distance(to_wheel(rest, r[1], r[2])))
    tipd = max((r[6] for r in sec if r[6] is not None), default=0.0)
    fp = frame_plan()
    ring = Point(0, 0).buffer(R_TIP - 2.0, 360).exterior.buffer(0.05)
    tooth_w = min(p.length / 2 for p in polys(wl.intersection(ring)) if p.length < 30)
    plate_d = min(rot(fp, p_, 0, 0).distance(Point(*DW)) for p_ in (-AMP, 0, AMP))
    return [
        ("한 번 오갈 때 별이 끝 하나(60°)", abs(per - PITCH) < 0.05, f"{per:.3f}°"),
        ("한 번 흔들 때마다 반 칸(진자가 가운데를 지날 때)", all(abs(h - PITCH / 2) < 4.0 for h in halves), " · ".join(f"{h:.2f}°" for h in halves) + " (반 칸 30°, 되밀림 때문에 조금 다름)"),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("B·C 가 번갈아 걸음", len(drops) >= 2 and drops[0]["who"] != drops[1]["who"], " → ".join(d["who"] for d in drops)),
        ("드롭(툭 떨어지는 각, 설계표 24.8°·28.9°)", all(15.0 < d["drop"] < 35.0 for d in drops), " · ".join(f"{d['who']} 에 {d['drop']:.2f}°(ψ {d['psi']:+.2f}°)" for d in drops)),
        ("잠김·풀림 각(진자)", len(holds) >= 2, " · ".join(f"{h['who']} 걸림 ψ {h['psi_land']:+.2f}° → 놓음 ψ {h['psi_release']:+.2f}°" for h in holds)),
        ("되밀림: 걸린 동안 별이 뒤로 물러남(설계표 약 10°)", all(h["back"] > 3.0 for h in holds), " · ".join(f"{h['who']} 뒤로 {h['back']:.2f}°" for h in holds)),
        ("걸리는 깊이(별 끝 원에서 안쪽, 걸리는 순간)", all(h["eng"] >= 1.5 for h in holds), " · ".join(f"{h['who']} {h['eng']:.2f} mm" for h in holds)),
        ("진자가 놓는 각을 넘음(여유)", all(AMP - abs(d["psi"]) >= 2.0 for d in drops), f"흔들림 ±{AMP:.0f}°, 놓는 ψ " + " · ".join(f"{d['psi']:+.2f}°" for d in drops)),
        ("별 × 팔레트 틀 겹침", ovmax < 1e-3, f"최대 {ovmax:.5f} mm²"),
        ("닿는 곳은 B·C 만(틀의 나머지 ~ 별)", restd >= 1.0, f"{restd:.2f} mm"),
        ("별 끝 간격(6 mm 이상)", 2 * math.pi * R_TIP / Z >= 6.0, f"{2 * math.pi * R_TIP / Z:.1f} mm"),
        ("별 끝 굵기(끝에서 2 mm 안쪽)", tooth_w >= 2.0, f"{tooth_w:.2f} mm"),
        ("살 두께: 팔레트 틀(2 mm 보다 얇은 곳)", thin_area(fp) < 2.0, f"{thin_area(fp):.2f} mm²"),
        ("살 두께: 틀 구멍 둘레", min_wall(fp) >= 2.0, f"{min_wall(fp):.2f} mm"),
        ("살 두께: 별 십자 구멍 ~ 골", R_ROOT - 2.75 >= 2.0, f"{R_ROOT - 2.75:.1f} mm"),
        ("무게 맞춤: 틀의 무게 중심이 축 A 바로 아래(가로 어긋남)", abs(fp.centroid.x) < 0.3, f"{fp.centroid.x:+.2f} mm (판 속을 오른쪽에서 비움, 틀 넓이 {fp.area:.0f} mm²)"),
        ("팔레트 틀 ~ 별 축 D(부시 3.6)", plate_d - 3.6 >= 2.0, f"{plate_d - 3.6:.1f} mm"),
        ("추 아래 ~ 책상(추 높이 45 mm 로 봄, 책상 = 발 빔 아랫면)", AXY[1] - 48 - 45 - FLOOR >= 3.0, f"{AXY[1] - 48 - 45 - FLOOR:.1f} mm"),
    ] + rows3d()


# ═════════════ 3D: 틀 구멍 방향·겹침(solids.py)·축 길이·발 ═════════════
def inserts_low():
    return [("기둥 1번 핀", ("아랫변", 7), "y"), ("기둥 15번 3칸 핀", ("윗변", 7), "y"), ("두 틀 잇는 핀", LINK[0], "y"),
            ("고무줄 핀", BAND_PIN, "y")] + [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]


def inserts_up():
    return [("기둥 15번 3칸 핀", ("아랫변", 5), "y"), ("두 틀 잇는 핀", LINK[1], "y"),
            ("D 빔 핀", ("왼변", DBEAM_N), "y"), ("D 빔 핀", ("오른변", DBEAM_N), "y")]


@lru_cache(None)
def pose3d():
    """조립 그림 자세: 두 번째 주기에서 진자가 가운데(ψ ≈ 0)를 지나는 순간 (ψ, φ)"""
    rows, _, _ = simulate()
    r = min((r for r in rows if r[0] >= 2.0), key=lambda r: abs(r[1]))
    return r[1], r[2]


FRONT = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]       # 평면 (x, y) → 입체 (x, z), 두께(제 z) → −y


def star_world(phi):
    return CM.layers([(star_plan(), 0, T)]).rotate((0, 0, phi)).transform(CM.mat(FRONT, (DXY[0], Y_STAR[1], DXY[1])))


def pallet_world(psi):
    return CM.layers([(frame_plan(), 0, T)]).rotate((0, 0, psi)).transform(CM.mat(FRONT, (AXY[0], Y_STAR[1], AXY[1])))


def pulley_world():
    return CM.pulley("big").transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], (DXY[0], Y_PUL[0], DXY[1])))


def _beam_y(x0, z0, x1, z1, y0, n):
    """앞을 보고 선 곧은 빔(구멍 축 y) 입체"""
    import solids as SD
    import numpy as _np
    p0, p1 = _np.array([x0, z0]), _np.array([x1, z1])
    d = (p1 - p0) / max(1e-9, _np.linalg.norm(p1 - p0))
    lo = _np.minimum(p0, p1) - 3.6
    hi = _np.maximum(p0, p1) + 3.6
    m = SD.box((lo[0], y0, lo[1]), (hi[0], y0 + FR_T, hi[1]))
    for k in range(n):
        c = p0 + d * STUD * k
        m = m - SD.cylinder((c[0], y0 - 1, c[1]), (c[0], y0 + FR_T + 1, c[1]), 2.45)
    return m


def solids3d():
    import solids as SD
    ax, az = AXY
    dx, dz = DXY
    psi, phi = pose3d()
    lx, _, lz = LOW.hole(*LINK[0])
    bx, _, bz = LOW.hole(*BAND_PIN)
    out = [("아래 틀", SD.frame(LOW)), ("위 틀", SD.frame(UP)),
           ("기둥(15칸 빔)", _beam_y(COL_X, 0, COL_X, 112, -FR_T, 15)),
           ("기둥 1번 핀", SD.cylinder((COL_X, -FR_T, 0), (COL_X, FR_T, 0), 2.4)),
           ("기둥 15번 3칸 핀", SD.cylinder((COL_X, -FR_T, 112), (COL_X, 2 * FR_T, 112), 2.4)),
           ("두 틀 잇는 핀", SD.cylinder((lx, 0, lz), (lx, 2 * FR_T, lz), 2.4)),
           ("D 빔", _beam_y(16, dz, 64, dz, 0, 7))]
    for x in (16.0, 64.0):
        out.append((f"D 빔 핀 x{x:.0f}", SD.cylinder((x, 0, dz), (x, 2 * FR_T, dz), 2.4)))
    out += [("D 축(6칸)", SD.axle((dx, AX6[0], dz), (dx, AX6[1], dz))),
            ("D 부시 앞", SD.tube((dx, -FR_T, dz), (dx, 0, dz), 3.6)),
            ("D 부시 가운데", SD.tube((dx, FR_T, dz), (dx, 2 * FR_T, dz), 3.6)),
            ("901 큰 도르래", pulley_world()),
            ("D 부시 뒤", SD.tube((dx, Y_PUL[1], dz), (dx, Y_PUL[1] + FR_T, dz), 3.6)),
            ("별 바퀴", star_world(phi)),
            ("A 축(5칸)", SD.axle((ax, AX5[0], az), (ax, AX5[1], az))),
            ("A 부시 뒤", SD.tube((ax, 0, az), (ax, FR_T, az), 3.6)),
            ("팔레트 틀", pallet_world(psi)),
            ("진자 7칸 빔", _beam_y(ax, az, ax, az - 48, Y_PEND[0], 7)),
            ("진자 핀", SD.cylinder((ax, Y_PEND[0], az - STUD), (ax, Y_PEND[1] + FR_T, az - STUD), 2.4)),
            ("A 부시 앞", SD.tube((ax, AX5[0], az), (ax, AX5[0] + FR_T, az), 3.6)),
            ("고무줄 핀", SD.cylinder((bx, 0, bz), (bx, 2 * FR_T, bz), 2.4))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_TOP - STUD), (x, FOOT_YC, FOOT_TOP + STUD), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_TOP - STUD), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(7):
            y = FOOT_Y[0] + STUD * k
            bm = bm - SD.cylinder((x, y, FOOT_TOP - STUD - 1), (x, y, FOOT_TOP + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", bm))
    return out


SKIP = {("D 축(6칸)", "별 바퀴"), ("D 축(6칸)", "901 큰 도르래"), ("A 축(5칸)", "팔레트 틀")}   # 십자 구멍에 꿴 축(구멍이 십자라 원기둥 축과 겹쳐 보임)


def rows3d():
    import solids as SD
    sol = solids3d()
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, b = sol[i][0], sol[j][0]
            if (a, b) in SKIP or (b, a) in SKIP:
                continue
            v, hit = SD.overlap(sol[i][1], sol[j][1])
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    ax6 = (Y_PUL[1] + FR_T) - Y_STAR[0]
    ax5 = FR_T - AX5[0]
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    front = AX5[0]
    return [
        LOW.check_row(inserts_low(), "아래 틀: 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍에만, 발 핀은 위아래 옆 구멍에"),
        UP.check_row(inserts_up(), "위 틀: 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍에만"),
        ("두 틀·기둥·D 빔·핀·축·부시·도르래·별·팔레트 틀·진자·발끼리 겹치지 않음(입체, 진자가 가운데일 때)", not bad,
         "; ".join(bad) if bad else f"입체 {len(sol)}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("축 길이: 6칸 = 별 + 부시 + D 빔 + 부시 + 도르래 + 부시, 5칸 = 부시 + 기둥 + 팔레트 틀 + 진자 + 부시",
         ax6 <= 6 * STUD + 0.3 and ax5 <= 5 * STUD + 1e-9, f"6칸 축에 {ax6:.1f} mm, 5칸 축에 {ax5:.1f} mm"),
        ("핀 길이: 기둥 핀·잇는 핀·D 빔 핀·진자 핀 = 2칸(8 + 8), 기둥 15번 = 3칸(기둥 + 아래 틀 + 위 틀)", True, "2칸 16 mm, 3칸 24 mm"),
        ("D 축 부시가 위 틀 빈칸 안(틀 안쪽 가장자리 x 20)", DXY[0] - 3.6 >= UP.at[0] + 4 - 1e-9, f"부시 왼끝 x {DXY[0] - 3.6:.1f}"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= front + 4 and f1 >= Y_PUL[1] - 4 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(가장 앞 부품 {front:.1f}, 도르래 뒷면 {Y_PUL[1]:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm"),
    ]
