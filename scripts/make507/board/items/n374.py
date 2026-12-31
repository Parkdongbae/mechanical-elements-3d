# 374 발판에서 축 돌리기 — 출력만으로 만들기
# 발판에 단 작은 바퀴(롤러)와 축에서 비켜 달린 둥근 판(편심)에 끝을 묶은 고리 끈을 두 겹으로 걸어요.
# 발판을 손가락으로 누르면 끈이 편심의 가운데를 당겨 편심이 돌고, 발판이 돌아오는 반 바퀴는 편심 뒤에 한 몸으로 붙은 큰 플라이휠의 기세로 넘어가요.
# 뒤판은 바닥판에서 빼 책상에 눕혀 써요(세워 쓰면 편심과 발판의 무게가 기세보다 훨씬 커서 돌지 않음).
# 끈은 늘지 않으므로 편심 가운데 E 와 롤러 가운데 P 의 거리 D 가 늘 같아요(원본과 같음).
# 원본(src/mm507/models/m374.ts, docs/mm507-sheets/374.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위(뒤판의 1줄에서 15줄 쪽)가 +y. 편심 각 a(도, 반시계 +)는 축 S 에서 E 쪽 방향.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 374
NAME = "발판에서 축 돌리기"
MODEL = "m374"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_S, H_O = "L15", "Q2"                                 # 축, 발판 축
S, O = K.hole(H_S), K.hole(H_O)                        # (10, 170), (60, 30)
H_PEG = ["E1", "I1", "N1", "R1", "E11", "R11", "E15", "I15", "N15", "R15"]
FRAME_Y0, FRAME_Y1 = K.BASE_TOP, 210.0                       # 받침틀 아래·위(눕혀 쓰므로 뒤판 위로 37 mm, 아래는 바닥판 윗면(y 8)까지)
# 플라이휠(편심 원판 뒤에 한 몸, 축 S 둘레)
FW_R, FW_IN, FW_Z = 74.0, 62.0, 18.5
SPOKE_W, N_SPOKE = 18.0, 4
K_FINGER, RPS_NIP = 5.0, 3.0                           # 끈 물림 셈: 손가락이 눌리는 굳기(N/mm, 제가 정함), 플라이휠 1초 바퀴(필요한 값의 두 배)
ECC = 13.5                                             # 축에서 편심 가운데까지(원본 0.27 = 13.5)
D0 = 116.0                                             # 편심 가운데 ~ 롤러 가운데(원본 82)
PA, PH = 105.0, 22.0                                    # 롤러 굴대: 발판 축에서 왼쪽, 막대 가운데 줄에서 위
LEN = 132.0                                            # 발판 축에서 누르는 끝까지
# 끈 가운데가 도는 반지름
RE, RR = 27.5, 9.75
ROPE_D = 1.5

# 편심 원판
FL = 29.5                                              # 테 반지름
FLOOR_E = RE - ROPE_D / 2                              # 홈 바닥
BORE_S = 13.4
POST_S = 6.5
Z_RING = 9.45                                          # 눕혔을 때 편심과 발판을 받치는 둥근 턱의 윗면
RING_S, RING_O = 8.2, 10.0
NOTCH_R, NOTCH_DEG = 25.0, 30.0
# 롤러
FL_R, FLOOR_R = 11.75, RR - ROPE_D / 2
BORE_R = 11.4
POST_P = 5.5
# 발판
BH, BH_ROOT = 8.0, 12.0                               # 막대 반 높이(끝 쪽, 발판 축 쪽)
BORE_O = 13.4
POST_O = 6.5
CAP_R_S, CAP_R_O, CAP_R_P = 11.0, 11.0, 8.0

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_PL = 8.9                                             # 받침틀 판 앞면
ZB = 9.5                                               # 움직이는 것의 뒷면
Z_BAR = 24.5                                           # 발판 막대 앞면
Z_LUG = 18.0                                           # 롤러를 받치는 혀 앞면
Z_PAD = 32.0                                           # 손가락 자리 앞 끝
Z_C = 22.75                                            # 홈 가운데
Z_DISK = 28.0
Z_ROLL0, Z_ROLL1 = 18.2, 27.5
Z_POST_S, Z_POST_O, Z_POST_P = 28.1, 24.55, 27.6
CAPS = {"S": (28.2, 35.0), "O": (24.7, 31.5), "P": (27.8, 34.0)}
SK_S, SK_O, SK_P, SK_PEG = 40, 35, 20, 15
Z_P0 = 12.6                                            # 롤러 꼬치의 뒤 끝

RHO, G9 = 1.24e-3, 9.81e-3
R_FR_R = 8.7                                           # 롤러 뒷면이 혀에 닿는 평균 반지름


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def rounded(x0, y0, x1, y1, r=1.5):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 16)


def revolve(prof, bore, c=(0.0, 0.0)):
    """[(반지름, z)] 옆모습을 z 축 둘레로 돌린 입체(가운데 구멍 지름 bore)"""
    pts = [(0.0, prof[0][1]), *prof, (0.0, prof[-1][1])]
    cs = mf.CrossSection([[(float(r), float(z)) for r, z in pts]], mf.FillRule.NonZero)
    m = mf.Manifold.revolve(cs, 128)
    if bore:
        m -= cyl(bore / 2, prof[0][1] - 1, prof[-1][1] + 1)
    return m.translate((c[0], c[1], 0))


# ═════════════════ 끈과 움직임 ═════════════════
def belt_len(D, R=RE, r=RR):
    b = math.asin((R - r) / D)
    return 2 * math.sqrt(D * D - (R - r) ** 2) + R * (math.pi + 2 * b) + r * (math.pi - 2 * b)


L0 = belt_len(D0)


@lru_cache(None)
def dist_ep(e=0.0, extra=0.0):
    """끈 길이가 L0 + extra 이고 두 바퀴 반지름이 e 통통할 때 두 가운데의 거리"""
    lo, hi = D0 - 15.0, D0 + 15.0
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if belt_len(m, RE + e, RR + e) < L0 + extra else (lo, m)
    return (lo + hi) / 2


def kin(a, e=0.0, extra=0.0, o=O, s=S):
    """편심 각 a(도) → E, P, 발판 각 phi(도), 끈 방향 psi(도)"""
    t = a * DEG
    E = np.array((s[0] + ECC * math.cos(t), s[1] + ECC * math.sin(t)))
    o = np.array(o, float)
    rho, D = math.hypot(PA, PH), dist_ep(e, extra)
    d = float(np.linalg.norm(E - o))
    x = (rho ** 2 - D ** 2 + d ** 2) / (2 * d)
    h = math.sqrt(rho ** 2 - x ** 2)
    u = (E - o) / d
    n = np.array((-u[1], u[0]))
    P = min((o + x * u + h * n, o + x * u - h * n), key=lambda p: p[0])
    phi = math.atan2(P[1] - o[1], P[0] - o[0]) - math.atan2(PH, -PA)
    phi = (phi + math.pi) % (2 * math.pi) - math.pi
    psi = math.atan2(P[1] - E[1], P[0] - E[0])
    return dict(E=(float(E[0]), float(E[1])), P=(float(P[0]), float(P[1])), phi=phi / DEG, psi=psi / DEG, D=D)


def tq_arm(a, e=0.0):
    """끈이 1 N 으로 E 를 P 쪽으로 당길 때 축 둘레 돌림힘(N mm, 반시계 +)"""
    k = kin(a, e)
    E, P = np.array(k["E"]), np.array(k["P"])
    u = (P - E) / np.linalg.norm(P - E)
    r = E - np.array(S)
    return float(r[0] * u[1] - r[1] * u[0])


@lru_cache(None)
def dead():
    """사점 두 각(도): 끈 당김이 축을 지나는 곳 (맨 위, 맨 아래)"""
    a = np.arange(0.0, 360.001, 0.25)
    v = [tq_arm(float(q)) for q in a]
    out = []
    for i in range(len(a) - 1):
        if v[i] * v[i + 1] <= 0:
            out.append(float(a[i] - v[i] * (a[i + 1] - a[i]) / (v[i + 1] - v[i])))
    if len(out) != 2:
        raise ValueError(f"사점이 둘이 아님 {out}")
    return tuple(out)


def belt_ring(D, R=RE, r=RR, w=ROPE_D):
    """끈 고리(원점 = E, P 가 +x 쪽)"""
    hull = unary_union([circ(R, (0, 0), 192), circ(r, (D, 0), 96)]).convex_hull
    return LineString(hull.exterior.coords).buffer(w / 2, 8)


def belt_band(k, z0=Z_C - 1.2, z1=Z_C + 1.2):
    return K.prism(belt_ring(k["D"], w=ROPE_D - 0.08), z0, z1).rotate((0, 0, k["psi"])).translate((k["E"][0], k["E"][1], 0))


# ═════════════════ 평면 윤곽 ═════════════════
# 편심: 원점 = 축, E 가 +x. 발판: 원점 = 발판 축, 누르는 끝이 -x.
E_L = (ECC, 0.0)


@lru_cache(None)
def disk_outline():
    return circ(FL, E_L, 192)


@lru_cache(None)
def wheel_outline():
    """플라이휠: 테 + 살 넷(원점 = 축). 가운데는 편심 원판이 바퀴통"""
    g = [circ(FW_R, n=256).difference(circ(FW_IN, n=256))]
    for i in range(N_SPOKE):
        g.append(affinity.rotate(box(8.0, -SPOKE_W / 2, FW_IN + 0.5, SPOKE_W / 2), 45.0 + 360.0 * i / N_SPOKE, origin=(0, 0)))
    return unary_union(g).difference(circ(BORE_S / 2))


@lru_cache(None)
def core_holes():
    """편심 원판 속을 비움(플라이휠 무게가 테에 몰리게)"""
    g = circ(20.0, E_L).difference(circ(11.0)).difference(circ(5.0, E_L))
    return g.difference(unary_union([affinity.rotate(box(0, -4, 45, 4), a, origin=E_L) for a in (-60, 60, 180)]))


@lru_cache(None)
def notches():
    """앞 테의 창 여덟: 홈 속의 끈과 매듭이 앞에서 보이게"""
    ring = circ(FL + 1.0, E_L, 192).difference(circ(NOTCH_R, E_L, 192))
    fan = [Polygon([E_L, *((ECC + 60 * math.cos(t * DEG), 60 * math.sin(t * DEG)) for t in np.linspace(a, a + NOTCH_DEG, 9))]) for a in range(10, 370, 45)]
    return ring.intersection(unary_union(fan))


@lru_cache(None)
def bar_outline():
    bar = Polygon([(-LEN, -BH), (-60.0, -BH), (-45.0, -BH_ROOT), (0.0, -BH_ROOT), (0.0, BH_ROOT), (-45.0, BH_ROOT), (-60.0, BH), (-LEN, BH)])
    return unary_union([bar, circ(BH_ROOT)])


@lru_cache(None)
def lug_outline():
    return unary_union([box(-PA - 9.0, 0.0, -PA + 9.0, PH), circ(9.0, (-PA, PH))])


@lru_cache(None)
def pad_outline():
    return rounded(-LEN, BH - 3.0, -LEN + 14.0, BH + 5.0, 2.0)


@lru_cache(None)
def frame_outline():
    return rounded(-77.0, FRAME_Y0, 76.0, FRAME_Y1, 6.0)


def holes_xy():
    return [K.hole(h) for h in (H_S, H_O, *H_PEG)]


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def frame_asm():
    m = K.prism(frame_outline(), 0.0, Z_PL) + cyl(POST_S, Z_PL - 0.01, Z_POST_S, S) + cyl(POST_O, Z_PL - 0.01, Z_POST_O, O)
    m += cyl(RING_S, Z_PL - 0.01, Z_RING, S) + cyl(RING_O, Z_PL - 0.01, Z_RING, O)
    for c in holes_xy():
        m -= cyl(K.FIT_D / 2, -1.0, 45.0, c, 64)
    return m


@lru_cache(None)
def ecc_local():
    """편심 원판(홈 바퀴). 원점 = 축, E 가 +x. 앞면에 편심 가운데 표시 홈"""
    d = FL - FLOOR_E                                      # 홈 깊이(45도)
    prof = [(FL, ZB), (FL, Z_C - 1.5 - d), (FLOOR_E, Z_C - 1.5), (FLOOR_E, Z_C + 1.5), (FL, Z_C + 1.5 + d), (FL, Z_DISK)]
    m = revolve(prof, 0.0, E_L) + K.prism(wheel_outline(), ZB, FW_Z) - cyl(BORE_S / 2, ZB - 1, Z_DISK + 1)
    m -= K.prism(core_holes(), ZB - 1, Z_DISK + 1)
    m -= K.prism(notches(), Z_C + 1.5, Z_DISK + 1)
    return m - cyl(2.5, Z_DISK - 1.0, Z_DISK + 1, E_L, 48)


@lru_cache(None)
def treadle_local():
    """발판: 막대 + 롤러 혀 + 손가락 자리 + 롤러 굴대(한 몸)"""
    m = K.prism(bar_outline(), ZB, Z_BAR) + K.prism(lug_outline(), ZB, Z_LUG) + K.prism(pad_outline(), ZB, Z_PAD)
    m += cyl(POST_P, Z_LUG - 0.01, Z_POST_P, (-PA, PH))
    return m - cyl(BORE_O / 2, ZB - 1, Z_PAD + 1) - cyl(K.FIT_D / 2, ZB - 1, 45.0, (-PA, PH), 64)


@lru_cache(None)
def roller_local():
    d = FL_R - FLOOR_R
    prof = [(FL_R, Z_ROLL0), (FL_R, Z_C - 1.5 - d), (FLOOR_R, Z_C - 1.5), (FLOOR_R, Z_C + 1.5), (FL_R, Z_C + 1.5 + d), (FL_R, Z_ROLL1)]
    return revolve(prof, BORE_R)


def cap_local(r, z0, z1, hole_to):
    """앞이 막힌 마개. 뒷면이 z = 0 (z0 자리), hole_to = 막힌 구멍 바닥의 세계 z"""
    return cyl(r, 0.0, z1 - z0) - cyl(K.FIT_D / 2, -1.0, hole_to - z0, n=64)


Z_IN_S = -K.BOARD_T + SK_S + 0.2
Z_IN_O = -K.BOARD_T + SK_O + 0.2
Z_IN_P = Z_P0 + SK_P + 0.2


@lru_cache(None)
def cap_solid(key):
    r, hole = {"S": (CAP_R_S, Z_IN_S), "O": (CAP_R_O, Z_IN_O), "P": (CAP_R_P, Z_IN_P)}[key]
    z0, z1 = CAPS[key]
    return cap_local(r, z0, z1, hole)


def pinxy(k):
    return k["P"]


def movers(a, e=0.0):
    k = kin(a, e)

    def E_(m):
        return m.rotate((0, 0, a)).translate((S[0], S[1], 0))

    def T_(m):
        return m.rotate((0, 0, k["phi"])).translate((O[0], O[1], 0))
    P = k["P"]
    d = {"편심 원판": E_(ecc_local())}
    d.update({"발판": T_(treadle_local()), "롤러": roller_local().translate((P[0], P[1], 0)),
              "롤러 마개": cap_solid("P").translate((P[0], P[1], CAPS["P"][0])), "롤러 꼬치": sk(P, Z_P0, Z_P0 + SK_P), "끈": belt_band(k)})
    return d


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in holes_xy()])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "받침틀": frame_asm(), "축 꼬치": sk(S, -K.BOARD_T, -K.BOARD_T + SK_S), "발판 축 꼬치": sk(O, -K.BOARD_T, -K.BOARD_T + SK_O),
         "축 마개": cap_solid("S").translate((S[0], S[1], CAPS["S"][0])), "발판 축 마개": cap_solid("O").translate((O[0], O[1], CAPS["O"][0]))}
    for h in H_PEG:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


POSES = [float(v) for v in range(0, 360, 6)]
ASM = 180.0                                            # 조립 그림의 자세(원본 판화와 같은 자세: 편심이 왼쪽)


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="374-frame.stl", label="받침틀(넓은 판 + 축 기둥 둘, 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="평평한 뒷면을 바닥에 놓고 기둥 둘이 위로 서게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="374-eccentric.stl", label="편심 원판과 플라이휠(큰 바퀴가 뒤, 한 몸)", count=1, make=lambda: flat_make(ecc_local()),
         pose="큰 바퀴의 평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이). 무거워야 하니 채움 100퍼센트, 파란색"),
    dict(file="374-treadle.stl", label="발판(막대 + 손가락 자리 + 롤러 굴대, 한 몸)", count=1, make=lambda: flat_make(treadle_local()),
         pose="평평한 뒷면을 바닥에 놓고 눕혀 뽑아요(서포트 없이). 벽 4겹, 밝은 색"),
    dict(file="374-roller.stl", label="롤러(홈이 있는 작은 바퀴)", count=1, make=lambda: flat_make(roller_local()),
         pose="평평한 면을 바닥에 놓고 뽑아요(서포트 없이). 벽 4겹, 빨간색"),
    dict(file="374-cap-axle.stl", label="큰 마개(축)", count=1, make=lambda: flat_make(cap_solid("S").rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
    dict(file="374-cap-pivot.stl", label="큰 마개(발판 축)", count=1, make=lambda: flat_make(cap_solid("O").rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
    dict(file="374-cap-roller.stl", label="작은 마개(롤러)", count=1, make=lambda: flat_make(cap_solid("P").rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_S, count=1, use="편심 원판의 축(받침틀 기둥 속)", at=[H_S]),
    dict(len=SK_O, count=1, use="발판의 축(받침틀 기둥 속)", at=[H_O]),
    dict(len=SK_P, count=1, use="롤러 굴대 속(발판에 꽂음)", at=[]),
    dict(len=SK_PEG, count=len(H_PEG), use="받침틀을 뒤판에", at=list(H_PEG)),
]
RINGS = {2: 0}
CORD_CM = int(math.ceil((2 * L0 + 100.0) / 50.0) * 5)
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 늘어나는 끈이나 고무줄은 안 돼요)", f"{CORD_CM} cm 1줄")]


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))


# ═════════════════ 무게와 힘 ═════════════════
def mass_props(m, full=False):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 (무게 g, x, y, 관성 g mm2(원점 z 축))"""
    b = m.bounding_box()
    tot = mx = my = jj = 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if g.is_empty:
            continue
        parts = [(g, 1.0)]
        if not full and min(z - b[2], b[5] - z) >= 1.0:
            inner = g.buffer(-X.WALL)
            if not inner.is_empty:
                parts.append((inner, -0.85))
        for q, w in parts:
            for p in getattr(q, "geoms", [q]):
                c = np.array(p.exterior.coords)
                for ring, sign in [(c, 1.0)] + [(np.array(i.coords), -1.0) for i in p.interiors]:
                    x0, y0, x1, y1 = ring[:-1, 0], ring[:-1, 1], ring[1:, 0], ring[1:, 1]
                    cr = x0 * y1 - x1 * y0
                    s = sign * (1.0 if cr.sum() > 0 else -1.0) * w * 0.5 * RHO
                    tot += s * cr.sum() / 2
                    mx += s * ((x0 + x1) * cr).sum() / 6
                    my += s * ((y0 + y1) * cr).sum() / 6
                    jj += s * (cr * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1)).sum() / 12
    return tot, mx / tot, my / tot, jj


@lru_cache(None)
def weights():
    """편심(축 기준), 발판(발판 축 기준), 롤러 자리에 달린 것(g)"""
    ge, ex, ey, je = mass_props(ecc_local(), full=True)
    gt, tx, ty, jt = mass_props(treadle_local())
    gr = mass_props(roller_local())[0]
    gp = gr + mass_props(cap_solid("P"))[0] + 0.25
    return dict(ge=ge, ex=ex, ey=ey, je=je, gt=gt, tx=tx, ty=ty, jt=jt, gp=gp, gr=gr)


def rates(a):
    """편심 1 도에 발판·끈 방향이 도는 각(도), 롤러가 도는 각"""
    k0, k1 = kin(a - 0.5), kin(a + 0.5)
    dphi, dpsi = k1["phi"] - k0["phi"], (k1["psi"] - k0["psi"] + 180.0) % 360.0 - 180.0
    return dphi, dpsi, abs(dpsi + RE / RR * (1.0 - dpsi))


def friction_tq(a, mu):
    """눕혀 놓고 돌릴 때 마찰이 편심 축에 거는 (돌림힘 N mm, 끈 당김 N): 편심과 발판의 무게가 받침 턱을 누르는 마찰, 끈 당김이 세 굴대를 누르는 마찰"""
    w, k = weights(), kin(a)
    dphi, _, roll = rates(a)
    ft = mu * G9 * w["gt"] * RING_O * 0.85 * abs(dphi)         # 발판이 받침 턱에서 쓸림(평균 반지름)
    fe = mu * G9 * w["ge"] * RING_S * 0.85
    fr = mu * G9 * w["gr"] * R_FR_R * roll
    # 끈 당김: 발판이 돌아오는 길에서 끈이 발판을 끌어당기는 힘(발판 마찰 / 끈의 팔)
    u = np.array(k["E"]) - np.array(k["P"])
    u = u / np.linalg.norm(u)
    q = np.array(k["P"]) - np.array(O)
    arm = max(abs(float(q[0] * u[1] - q[1] * u[0])), 20.0)
    T = mu * G9 * w["gt"] * RING_O * 0.85 / arm
    fj = mu * T * (BORE_S / 2 + BORE_O / 2 * abs(dphi) + BORE_R / 2 * roll)
    return ft + fe + fr + fj, T


def inertia():
    """편심 축 관성(g mm2)"""
    return weights()["je"]


@lru_cache(None)
def momentum():
    """손가락이 못 미는 반 바퀴(발판이 돌아오는 길)를 기세로 넘는 데 필요한 1초당 바퀴 {마찰: 값}"""
    d_hi, d_lo = dead()
    arc = np.arange(d_lo, d_hi + 360.0, 2.0)
    out = {}
    J = inertia() * 1e-9                                 # kg m2
    for mu in X.MUS:
        work = sum(friction_tq(float(a), mu)[0] for a in arc) * 2.0 * DEG * 1e-3      # J
        out[mu] = math.sqrt(2 * work / J) / (2 * math.pi)
    return out


@lru_cache(None)
def push_need(mu):
    """발판을 누르는 반 바퀴에서 손가락 끝에 필요한 힘(N): (가운데에서 가장 큰 값, 6.67 N 아래인 각 몫). 마찰만 이기는 힘(빠르기를 키우는 힘은 따로)"""
    d_hi, d_lo = dead()
    span = (d_lo - d_hi) % 360.0
    F = []
    for i in range(1, 100):
        a = d_hi + span * i / 100
        dy = LEN * abs(rates(a)[0]) * DEG                 # 편심 1 도에 손가락이 가는 거리
        F.append(friction_tq(a, mu)[0] * DEG / max(dy, 1e-9))
    return max(F[20:80]), float(np.mean([f <= X.HAND_LIM for f in F]))


def zin(h, b):
    """눕혀 뽑는 판의 판 안 굽힘 단면 계수: 높이 h, 앞뒤 b, 옆벽 4겹과 위아래 껍데기만 mm3"""
    hi, bi = max(h - 2 * X.WALL, 0.0), max(b - 2 * X.SKIN, 0.0)
    return (b * h ** 3 - bi * hi ** 3) / (6 * h)


@lru_cache(None)
def arm_min():
    """발판 축에서 끈 줄까지의 거리(끈의 팔)의 가장 작은 값: 편심 한 바퀴, 끈 길이 6 mm 안팎"""
    out = []
    for x in (-6.0, 0.0, 6.0):
        for a in range(0, 360, 2):
            k = kin(a, 0.0, x)
            E, P = np.array(k["E"]), np.array(k["P"])
            u, q = (E - P) / np.linalg.norm(E - P), P - np.array(O)
            out.append(abs(float(q[0] * u[1] - q[1] * u[0])))
    return min(out)


def rope_tension(F):
    """손가락 F 로 발판 끝을 누를 때 끈 고리가 E-P 사이에 받는 힘의 가장 큰 값"""
    return F * LEN / arm_min()


def nip_force(rps):
    """끈이 감겨 드는 자리에 낀 손가락이 받는 힘의 윗값(N). 발판 손은 10 N 으로 그대로 버티고(움직이지 않는다고 보고) 1초 rps 바퀴로 돌던
    플라이휠의 운동 에너지가 모두 손가락(굳기 K_FINGER 의 용수철)에 들어간다고 봄: F^2 = T^2 + 2 k E"""
    energy = 0.5 * inertia() * (2 * math.pi * rps) ** 2 * 1e-6      # g mm2/s2 → N mm
    return math.sqrt(rope_tension(10.0) ** 2 + 2 * K_FINGER * energy), energy


def stress_rows():
    H = X.HOLD
    T = rope_tension(H)
    tb = Z_BAR - ZB
    zP = (Z_C - Z_LUG)
    return [("발판 판 안 굽힘(끝을 50 뉴턴으로 누를 때, 롤러 혀 자리)", H * (LEN - PA) / zin(2 * BH, tb), X.LIM_P),
            ("발판 앞뒤 굽힘(끝을 앞으로 50 뉴턴으로 당길 때, 축 둘레 통 가장자리)", H * (LEN - BH_ROOT) / zin(tb, 2 * BH_ROOT), X.LIM_P),
            ("발판 앞뒤 굽힘(같은 힘, 가늘어지는 곳 60 mm 자리)", H * (LEN - 60.0) / zin(tb, 2 * BH), X.LIM_P),
            ("손가락 자리(앞 끝을 50 뉴턴으로 누를 때)", H * (Z_PAD - Z_BAR) / zin(8.0, 20.0), X.LIM_P),
            ("롤러 혀(롤러를 앞뒤로 50 뉴턴)", H * (PH - BH) / zin(Z_LUG - ZB, 18.0), X.LIM_P),
            (f"롤러 굴대 뿌리(발판 끝 50 뉴턴일 때 끈 당김 {T:.0f} 뉴턴)", X.post_stress(T * zP, POST_P, K.FIT_D / 2), X.LIM_X),
            ("롤러 굴대 뿌리(롤러를 옆으로 50 뉴턴으로 밀 때)", X.post_stress(H * zP, POST_P, K.FIT_D / 2), X.LIM_X),
            ("축 기둥 뿌리(같은 끈 당김이 편심에서 받침틀로)", X.post_stress(T * (Z_C - Z_PL), POST_S, K.FIT_D / 2), X.LIM_X),
            ("축 기둥 뿌리(편심 원판을 옆으로 50 뉴턴으로 밀 때)", X.post_stress(H * (Z_DISK - Z_PL), POST_S, K.FIT_D / 2), X.LIM_X),
            ("발판 축 기둥 뿌리(끈 당김에서 손 힘을 뺀 것과 손 힘 중 큰 값)", X.post_stress(max(H, T - H) * ((ZB + Z_BAR) / 2 - Z_PL), POST_O, K.FIT_D / 2), X.LIM_X),
            ("발판 축 구멍 둘레(끈 당김과 손 힘의 차)", X.KT_HOLE * max(H, T - H) / ((2 * BH_ROOT - BORE_O) * tb), X.LIM_P),
            ("플라이휠 살 뿌리(테를 앞뒤로 50 뉴턴으로 밀 때, 받침 없이 살 하나가 다 받는다고 봄, 채움 100퍼센트)", H * (FW_R - (FL - ECC)) / (SPOKE_W * (FW_Z - ZB) ** 2 / 6), X.LIM_P),
            ("플라이휠 테(살 사이 가운데를 앞뒤로 50 뉴턴)", H * (math.pi / 2 * (FW_R + FW_IN) / 2) / 8 / ((FW_R - FW_IN) * (FW_Z - ZB) ** 2 / 6), X.LIM_P)]


def pull():
    pegs = holes_xy()
    tips = []
    for a in range(0, 360, 45):
        k = kin(a)
        q = affinity.rotate(Point(-LEN, BH + 5), k["phi"], origin=(0, 0))
        tips.append((O[0] + q.x, O[1] + q.y, Z_PAD))
    disk = [(S[0] + FW_R * math.cos(a), S[1] + FW_R * math.sin(a), FW_Z) for a in np.arange(0, 6.3, 0.8)]
    return X.anchor_pull(frame_outline(), pegs, {"발판 끝": tips, "플라이휠 테": disk, "축 마개": [(S[0], S[1], CAPS["S"][1])]})


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """손가락이 만나는 것 모두. 틀 꼬치는 끝이 판 앞면에서 0.1 mm 밖에 안 나와 받침틀 판과 한 덩어리로 넣음"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    base = unary_union([frame_outline(), *(circ(K.SKEWER_D / 2, K.hole(h)) for h in H_PEG)])
    pin = (-PA, PH)
    return {"편심 원판": ("E", fat(disk_outline().simplify(0.03)), Z_DISK),
            "플라이휠": ("E", fat(wheel_outline().simplify(0.05)), FW_Z),
            "발판 막대": ("T", fat(bar_outline()), Z_BAR),
            "롤러 혀": ("T", fat(lug_outline()), Z_LUG),
            "손가락 자리": ("T", fat(pad_outline()), Z_PAD),
            "롤러": ("T", fat(circ(FL_R, pin)), Z_ROLL1),
            "롤러 마개": ("T", fat(circ(CAP_R_P, pin)), CAPS["P"][1]),
            "롤러 꼬치": ("T", fat(circ(K.SKEWER_D / 2, pin)), Z_P0 + SK_P),
            "받침틀 판": ("fix", fat(base), Z_PL),
            "축 턱": ("fix", fat(circ(RING_S, S)), Z_RING),
            "발판 축 턱": ("fix", fat(circ(RING_O, O)), Z_RING),
            "축 기둥": ("fix", fat(circ(POST_S, S)), Z_POST_S),
            "발판 축 기둥": ("fix", fat(circ(POST_O, O)), Z_POST_O),
            "축 마개": ("fix", fat(circ(CAP_R_S, S)), CAPS["S"][1]),
            "발판 축 마개": ("fix", fat(circ(CAP_R_O, O)), CAPS["O"][1]),
            "축 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, S)), -K.BOARD_T + SK_S),
            "발판 축 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, O)), -K.BOARD_T + SK_O),
            "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0)}


def turn_path():
    def fn(a, e):
        k = kin(a, e)
        return {"E": (a, S), "T": (k["phi"], O)}
    return X.Path("편심 한 바퀴(발판이 내려갔다 올라옴)", fn, 0.0, 360.0, "loop")


def plays():
    g1, g2 = (BORE_S - 2 * POST_S) / 2, (BORE_O - 2 * POST_O) / 2
    four = lambda g: [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]     # noqa: E731
    return {"E": four(g1), "T": four(g2)}


def finger_solids(path, a, e):
    return [*statics().values(), *movers(a, e).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [turn_path()], plays=plays(), rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def band(a):
        k = kin(a)
        ring = belt_ring(k["D"], w=0.01).exterior if belt_ring(k["D"], w=0.01).geom_type == "Polygon" else None
        pts = [ring.interpolate(t, normalized=True) for t in np.linspace(0, 1, 60)]
        out = []
        for p in pts:
            q = affinity.rotate(p, k["psi"], origin=(0, 0))
            out.append(np.array([k["E"][0] + q.x, k["E"][1] + q.y, Z_C + 1.3]))
        return out

    def pad_(a):
        k = kin(a)
        out = []
        for x in (-LEN + 3, -LEN + 7, -LEN + 11):
            q = affinity.rotate(Point(x, BH + 2), k["phi"], origin=(0, 0))
            out.append(np.array([O[0] + q.x, O[1] + q.y, Z_PAD + 0.05]))
        return out

    def disk_(a):
        E = kin(a)["E"]
        return [np.array([E[0] + r * math.cos(t), E[1] + r * math.sin(t), Z_DISK + 0.05]) for r in (18.0, 24.0, 28.5) for t in np.arange(0.0, 6.2, 0.5)]

    def solids(a):
        return [m for n, m in {**statics(), **movers(a)}.items() if n not in ("뒤판", "끈")]
    eye = X.model_eye((-0.3, 1.8, 5.8), (-0.2, 1.75, 0.0), (0.0, 90.0, 16.0), 50.0)
    return X.seen({"끈 고리": band, "손가락 자리": pad_, "편심 원판": disk_}, solids, [float(v) for v in range(0, 360, 60)], eye)


def clearances(extra=0.0):
    """끈 길이가 extra 만큼 다를 때 (편심 ~ 발판 틈, 편심 ~ 롤러 틈, 발판 끝이 가는 거리, 발판이 뒤판 안에 있는 여유)"""
    bar = unary_union([bar_outline(), lug_outline(), pad_outline()])
    disk, roll, ys, edge = 99.0, 99.0, [], 99.0
    for a in range(0, 360, 4):
        k = kin(a, 0.0, extra)
        b = affinity.translate(affinity.rotate(bar, k["phi"], origin=(0, 0)), *O)
        dk = unary_union([affinity.translate(affinity.rotate(disk_outline(), a, origin=(0, 0)), *S), affinity.translate(circ(FW_R, n=192), *S)])
        disk = min(disk, dk.distance(b))
        roll = min(roll, k["D"] - FL - FL_R)
        x0, y0, x1, y1 = b.bounds
        edge = min(edge, x0 + 77.0, y0 - FRAME_Y0, 76.0 - x1, FRAME_Y1 - y1)
        ys.append(O[1] - LEN * math.sin(k["phi"] * DEG))
    return disk, roll, max(ys) - min(ys), edge


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    rows.add("자리: 축과 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 편심과 발판은 받침틀 판 테 안(플라이휠 윗부분은 판 밖으로, 받침틀은 뒤판 위아래로 나옴)",
             all(K.name_of(*K.hole(h)) == h for h in (H_S, H_O, *H_PEG))
             and all(frame_outline().buffer(0.01).contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in holes_xy())
             and all(frame_outline().contains(affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *S)) for a in range(0, 360, 5) for g in (disk_outline(),))
             and all(frame_outline().contains(affinity.translate(affinity.rotate(unary_union([bar_outline(), lug_outline(), pad_outline()]), kin(a)["phi"], origin=(0, 0)), *O)) for a in range(0, 360, 5)),
             f"축 {H_S}, 발판 축 {H_O}, 틀 꼬치 {', '.join(H_PEG)}")
    d_hi, d_lo = dead()
    disk, roll, sw, edge = clearances()
    phis = [kin(a)["phi"] for a in range(0, 360, 2)]
    gap_ep = max(abs(math.dist(kin(a)["E"], kin(a)["P"]) - D0) for a in range(0, 360, 2))
    arms = [tq_arm(a) for a in range(0, 360, 2)]
    half = (d_lo - d_hi) % 360.0
    rows.add("요점: 끈 고리가 늘지 않아 편심과 롤러 사이가 늘 같고, 발판을 누르는 반 바퀴 동안 끈이 편심을 같은 쪽(반시계)으로 돌림",
             gap_ep < 0.01 and 150.0 < half < 210.0 and max(arms) > 8.0 and all(tq_arm((d_hi + half * i / 20) % 360) > 0 for i in range(1, 20)),
             f"두 가운데 거리 {D0:g}(끈 고리 둘레 {L0:.1f}, 원본 82)에서 벗어남 {gap_ep:.3f}. 발판이 맨 위인 편심 각 {d_hi:.0f}도, 맨 아래 {d_lo:.0f}도: 누르는 구간 {half:.0f}도, 올라오는 구간 {360 - half:.0f}도(원본 사점 83, 261도). "
             f"발판 각 {min(phis):.1f}에서 {max(phis):.1f}도(흔들림 {max(phis) - min(phis):.1f}도, 원본 28.6), 끝이 {sw:.0f} mm 오르내림")
    cl = {x: clearances(x) for x in (-6.0, 6.0)}
    rows.add("플라이휠·편심과 발판, 편심과 롤러 사이에 지름 16 손가락보다 넓은 틈, 발판이 받침틀 판 밖으로 1 mm 넘게 안 나감(끈 고리를 6 mm 길거나 짧게 묶어도)",
             min(disk, roll) >= 16.0 and edge >= 2.0 and all(min(v[0], v[1]) >= 13.0 and v[3] >= -1.0 for v in cl.values()),
             f"그린 길이: 플라이휠·편심과 발판 {disk:.1f}, 편심과 롤러 {roll:.1f}, 발판과 받침틀 판 가장자리 {edge:.1f}. "
             + ", ".join(f"끈 {'길게' if x > 0 else '짧게'} {abs(x):g} mm: {v[0]:.1f}·{v[1]:.1f}·{v[3]:.1f}" for x, v in cl.items()))
    w, mom = weights(), momentum()
    rows.add("눕혀 놓아 무게가 도는 것을 방해하지 않고, 플라이휠 기세로 죽은점을 넘는 빠르기가 손으로 낼 만함(마찰 0.5 에서 1초에 1.5바퀴 아래)", mom[0.5] <= 1.5,
             f"편심과 플라이휠 {w['ge']:.0f} g(채움 100퍼센트), 발판 {w['gt']:.0f} g. 발판이 돌아오는 반 바퀴를 손 없이 넘는 데 필요한 1초 바퀴: " + ", ".join(f"마찰 {m:g} 에서 {v:.1f}" for m, v in mom.items()) + f"(편심 관성 {inertia():.0f} g mm 제곱)")
    need = {m: push_need(m) for m in X.MUS}
    rows.add("손 힘: 누르는 구간 가운데(양쪽 사점에서 20퍼센트 넘게 떨어진 곳)에서 마찰 0.5 여도 손가락 힘 6.67 뉴턴 아래(사점 곁은 기세로 넘음)", need[0.5][0] <= X.HAND_LIM,
             "가운데의 가장 큰 힘(마찰만 이기는 힘): " + ", ".join(f"마찰 {m:g} 에서 {v[0]:.2f}" for m, v in need.items()) + f". 누르는 구간 가운데 6.67 뉴턴 아래인 몫 {100 * need[0.5][1]:.0f}퍼센트(마찰 0.5)")
    J_, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J_[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임(끈은 다음 줄): 발판(막대, 손가락 자리, 롤러, 마개), 편심 원판, 받침틀 판(틀 꼬치 합침), 받침 턱, 기둥, 마개, 꼬치, 뒤판, 플라이휠")
    T10 = rope_tension(10.0)
    F, energy = nip_force(RPS_NIP)
    rows.add(f"끈이 바퀴를 무는 자리: 손 10 뉴턴 당김에 1초 {RPS_NIP:g}바퀴로 돌던 플라이휠의 기세까지 넣어도 손가락 힘 윗값이 {X.PINCH_LIM:.1f} 뉴턴 아래(끈은 휘어서 굳은 몸으로 셈하지 않음)", F <= X.PINCH_LIM,
             f"끈 당김 {T10:.1f} 뉴턴(끈의 팔 가장 작은 값 {arm_min():.0f} mm, 양옆 가닥 합), 플라이휠 운동 에너지 {energy:.0f} 뉴턴 mm, 손가락이 1 mm 눌릴 때 {K_FINGER:g} 뉴턴으로 보면 윗값 {F:.1f} 뉴턴. "
             f"1초 {momentum()[0.5]:.1f}바퀴면 {nip_force(momentum()[0.5])[0]:.1f} 뉴턴. 발판 손이 물러나면(보통의 손) 바퀴가 끈 밑에서 계속 돌고 손가락 힘은 당김 {T10:.1f} 뉴턴을 넘지 않음. 손 50 뉴턴이면 끈 당김 {rope_tension(50.0):.0f} 뉴턴")
    rows.stress(stress_rows(), note=f"잡고 누르거나 미는 힘은 모두 50 뉴턴. 끈은 손가락 10 뉴턴이면 당김 {rope_tension(10.0):.0f} 뉴턴(네 가닥이 나눔), 50 뉴턴이면 {rope_tension(50.0):.0f} 뉴턴이라 면실 끈이 먼저 끊어질 수 있음(부품은 버팀)")
    rows.pegs(pull(), len(holes_xy()))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("실제 입체끼리 겹침 0(끈 고리 포함)", v <= X.TOL_V, f"{n}자세(6도마다), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S_, m = statics(), movers(ASM)
    stop = {"편심 앞": X.first_stop(m["편심 원판"], [S_["축 마개"]], (0, 0, 1)), "편심 뒤": X.first_stop(m["편심 원판"], [S_["받침틀"]], (0, 0, -1)),
            "발판 앞": X.first_stop(m["발판"], [S_["발판 축 마개"]], (0, 0, 1)), "발판 뒤": X.first_stop(m["발판"], [S_["받침틀"]], (0, 0, -1)),
            "롤러 앞": X.first_stop(m["롤러"], [m["롤러 마개"]], (0, 0, 1)), "롤러 뒤": X.first_stop(m["롤러"], [m["발판"]], (0, 0, -1))}
    rows.add("안 빠짐: 마개와 받침 턱이 앞뒤를 막음(0.05 mm 씩 옮겨 봄)", all(w_ > 0.02 and t < 1.7 for t, w_ in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w_) in stop.items()) + ". 마개는 꼬치에 끼운 마찰로 버팀")
    z = (0, 0, 1)
    order = [("받침틀", S_["받침틀"], z, 40), *((f"틀 꼬치 {h}", S_[f"틀 꼬치 {h}"], z, 40) for h in H_PEG), ("축 꼬치", S_["축 꼬치"], z, 45), ("발판 축 꼬치", S_["발판 축 꼬치"], z, 40),
             ("편심 원판", m["편심 원판"], z, 40), ("축 마개", S_["축 마개"], z, 20),
             ("발판", m["발판"], z, 40), ("발판 축 마개", S_["발판 축 마개"], z, 20),
             ("롤러 꼬치", m["롤러 꼬치"], z, 40), ("롤러", m["롤러"], z, 30), ("롤러 마개", m["롤러 마개"], z, 20)]
    od = X.assembly([S_["뒤판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음(끈은 마지막에 묶음)", bad_[1] <= X.TOL_V,
             f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
              and CAPS["S"][0] + 4.0 <= -K.BOARD_T + SK_S <= Z_IN_S <= CAPS["S"][1] - 0.6 and CAPS["O"][0] + 4.0 <= -K.BOARD_T + SK_O <= Z_IN_O <= CAPS["O"][1] - 0.6
              and CAPS["P"][0] + 4.0 <= Z_P0 + SK_P <= Z_IN_P <= CAPS["P"][1] - 0.6 and Z_P0 >= ZB)
    rows.add("꼬치 길이 5 mm 단위, 마개에 4 mm 넘게 물리고 끝이 마개 속", ok_len, f"{CUT_TXT}. 축 {-K.BOARD_T + SK_S:g}, 발판 축 {-K.BOARD_T + SK_O:g}, 롤러 {Z_P0 + SK_P:g}(앞 끝 z)")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_by = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used_by[int(x_)] = used_by.get(int(x_), 0) + int(y_)
    used_ = sorted(used_by.items())
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS] + [b_[0] for b_ in BUY]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == used_ == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == {H_S, H_O, *H_PEG} and f"{CORD_CM} cm" in " ".join(T)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 끈 길이, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used_} {named}")
    rows.build(cpu)
    return rows.rows


GUIDE = dict(
    principle="발판을 손가락으로 누르면, 발판에 단 작은 바퀴(롤러)가 고리 끈을 끌어당겨요. 끈의 다른 쪽은 둥근 판에 걸려 있는데, 이 판의 가운데는 축에서 비켜 있어요(편심). "
              "그래서 끈이 당기면 판이 축 둘레로 돌아요. 반 바퀴 돌고 나면 발판을 누르던 손가락을 살짝 떼요. 둥근 판 뒤의 큰 바퀴(플라이휠)가 기세로 계속 돌면서 끈으로 발판을 다시 끌어와요. "
              "발판은 왔다 갔다만 하는데 축은 빙글빙글 도는 거예요. 끈은 늘지 않아서 판 가운데와 롤러 가운데 사이가 늘 같아요. 끈은 당길 수만 있고 밀 수는 없어요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 끈 {CORD_CM} cm도 준비해요.",
        f"받침틀을 뒤판에 대요. {SK_PEG} mm 꼬치 10개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요. 끝이 판보다 튀어나오면 사포로 갈아요.",
        f"{SK_S} mm 꼬치 1개를 위 기둥 속으로 {H_S} 구멍에, {SK_O} mm 꼬치 1개를 아래 기둥 속으로 {H_O} 구멍에 뒤판 뒷면까지 꽂아요.",
        "편심 원판의 큰 구멍을 위 기둥에 끼워요(큰 바퀴가 뒤, 작은 원판이 앞). 큰 마개를 꼬치 끝에 눌러 끼워요.",
        "발판의 큰 구멍을 아래 기둥에 끼우고(손가락 자리가 왼쪽, 롤러 굴대가 위) 큰 마개를 눌러 끼워요.",
        f"{SK_P} mm 꼬치 1개를 발판의 롤러 굴대 속에 뒤에서 끝이 굴대 앞으로 나오게 끼우고, 롤러를 끼운 뒤 작은 마개를 눌러 끼워요.",
        f"끈을 편심 원판의 홈 위쪽에 걸고 롤러 홈 아래쪽을 돌아 두 바퀴 감은 뒤, 팽팽하게 당겨 두 번 매듭지어요. 남는 끝은 매듭에서 1 cm 남기고 잘라요. 끈은 {CORD_CM} cm예요.",
        "뒤판을 바닥판에서 빼 책상에 눕혀요(받침틀과 큰 바퀴가 뒤판 위로 조금 나와요). 큰 바퀴를 손으로 살짝 돌려 주고, 손가락 자리를 내 몸 쪽으로 눌렀다 떼기를 박자에 맞춰 되풀이해요.",
    ],
    ask=["발판은 왔다 갔다만 하는데 축은 왜 한 바퀴를 돌 수 있을까요? 발판이 가장 멀리 갔을 때나 가장 가까이 왔을 때 눌러 보면 어떤가요?",
         "끈을 고무줄로 바꾸면 어떻게 될까요? 왜 늘지 않는 끈을 쓸까요?",
         "큰 바퀴가 없다면 편심 원판은 어떻게 될까요?"],
    simplify=[
        "책과 3D 모델의 납작한 띠 대신, 끝을 묶은 고리 끈을 두 겹으로 썼어요. 그래서 바퀴 테에 홈을 파 끈이 벗어나지 않게 했어요. 매듭이 도는 것을 보면 끈이 돌아가는 것을 알 수 있어요.",
        "3D 모델과 책은 세워서 쓰지만, 이 모형은 뒤판을 책상에 눕혀서 써요. 세우면 편심 원판과 발판의 무게가 기세보다 훨씬 커서 돌지 않아요. 눕히면 '발판을 밟는 것'이 손가락으로 내 몸 쪽으로 누르는 것이 돼요.",
        "3D 모델은 축을 일정한 빠르기로 돌리지만, 여기서는 발판을 누르는 힘과 판의 기세로 돌려요. 그래서 뒤에 무거운 큰 바퀴(플라이휠)를 달았어요(책과 3D 모델에는 없어요). 1초에 한두 바퀴쯤 돌 만큼 누르면 돌고, 아주 천천히 누르면 멈춰요.",
        "발판이 가장 멀리 갔을 때와 가장 가까이 왔을 때는 끈이 축을 지나가서 아무리 눌러도 돌지 않아요(죽은점). 처음에 판을 손으로 살짝 돌려 주면 좋아요.",
        "3D 모델보다 축은 구멍에 맞춰 옮겼어요. 편심 원판 반지름과 축에서 비킨 거리는 3D 모델 그대로이고, 편심 가운데와 롤러 가운데 사이(원본 82 mm)는 116 mm로, 발판 길이(원본 115 mm)는 132 mm로, 롤러는 발판 막대 위에 세운 혀에 달았어요.",
        "손가락이 끼지 않게 넓은 받침판을 뒤에 깔았어요. 발판 축은 3D 모델의 낮은 축 받이 대신 받침판의 기둥이에요.",
    ],
    note="일곱 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑아요. 벽 4겹, 채움(속을 채우는 정도) 15퍼센트로 해요. 편심 원판과 큰 바퀴만 채움 100퍼센트예요. 발판을 세게(한 손으로) 누르면 끈이 끊어질 수 있어요. 손가락으로만 살짝 눌러요. "
         "돌아가는 바퀴와 끈 사이에는 손가락을 넣지 않아요. 큰 바퀴를 세게 돌리지 않아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#e9d9bd", "#a08660"), "휠": ("#4f86b8", "#1f4a7a"), "편심": ("#7fb2dd", "#1f4a7a"), "발판": ("#f2cd8a", "#8a5a14"), "롤러": ("#e0705a", "#8f2f1f"), "마개": ("#cbd5e1", "#475569")}
ROPE_COL = "#7a5a2a"


def front(a):
    """앞에서 본 모양(세계 좌표)"""
    k = kin(a)
    E_ = lambda g: affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *S)                  # noqa: E731
    T_ = lambda g: affinity.translate(affinity.rotate(g, k["phi"], origin=(0, 0)), *O)           # noqa: E731
    L_ = lambda g: affinity.translate(affinity.rotate(g, k["psi"], origin=(0, 0)), *k["E"])      # noqa: E731
    holes = unary_union([K.fit_hole(*c) for c in holes_xy()])
    return {"틀": frame_outline().difference(holes),
            "휠": E_(wheel_outline().difference(core_holes())),
            "편심": E_(disk_outline().difference(circ(BORE_S / 2)).difference(circ(2.5, E_L)).difference(core_holes())),
            "발판": T_(unary_union([bar_outline(), lug_outline(), pad_outline()]).difference(circ(BORE_O / 2))),
            "롤러": circ(FL_R, k["P"]), "끈": L_(belt_ring(k["D"], w=2.2)),
            "마개S": circ(CAP_R_S, S), "마개O": circ(CAP_R_O, O), "마개P": circ(CAP_R_P, k["P"])}


def draw_assembly():
    f = K.Fig(1660, 1250)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(책상에 눕혀 놓고 써요)", "h", "start", px=True)
    f.text(20, 48, "발판의 손가락 자리를 누르면 고리 끈이 편심 원판을 돌려요. 발판이 돌아오는 반 바퀴는 큰 바퀴의 기세예요", "s", "start", px=True)
    s = 4.2
    f.at(660, 1180, s)
    f.board(cols=("A", "U"), rows=(1, 15))
    g = front(ASM)
    f.path(g["틀"], *COL["틀"], 1.0, 1.0)
    f.path(front(0.0)["발판"], "none", "#8a5a14", 0.7, 0.5)
    for k_ in ("휠", "편심", "발판"):
        f.path(g[k_], *COL[k_], 1.0, 0.95)
    f.path(g["롤러"], *COL["롤러"], 1.0, 1.0)
    f.path(g["끈"], ROPE_COL, ROPE_COL, 0.4, 1.0)
    for k_ in ("마개S", "마개O", "마개P"):
        f.path(g[k_], *COL["마개"], 1.0, 1.0)
    for h in H_PEG:
        f.skewer_end(*K.hole(h), name="")
        f.text(K.hole(h)[0], K.hole(h)[1] + 5.0, h, "hn", "middle")
    E = kin(ASM)["E"]
    f.arc_arrow(S[0], S[1], FW_R + 4.0, 20, 60)
    f.label(E[0] - 16, E[1] + 10, -90, 190, "편심 원판", "end")
    f.label(S[0] - 47, S[1] + 47, -90, 228, "플라이휠(큰 바퀴)", "end")
    f.label(S[0] + 3, S[1] + 8, 95, 212, f"축 마개({H_S})", "start")
    f.label((E[0] + kin(ASM)["P"][0]) / 2 - 8, (E[1] + kin(ASM)["P"][1]) / 2, -90, 100, "고리 끈", "end")
    P = kin(ASM)["P"]
    f.label(P[0] - 6, P[1] - 5, -90, 62, "롤러", "end")
    q = affinity.rotate(Point(-LEN + 7, 0.0), kin(ASM)["phi"], origin=(0, 0))
    f.label(O[0] + q.x, O[1] + q.y, -90, 8, "발판(손가락 자리)", "end")
    f.label(O[0] + 6, O[1], 95, 45, f"발판 축({H_O})", "start")
    f.label(60, 100, 95, 100, "받침틀", "start")
    f.text(1240, 90, "옆에서 본 앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k, x0, y = 7.0, 1250, 190
    fx = lambda z: x0 + (z + 6) * k                                                             # noqa: E731
    for i, (a, b, lab, hh) in enumerate(((-6, 0, "뒤판", 40), (0, Z_PL, "받침틀", 46), (ZB, FW_Z, "큰 바퀴", 50), (FW_Z, Z_DISK, "편심", 34), (Z_DISK, CAPS["S"][1], "마개", 22))):
        f.raw(f'<rect x="{fx(a):.1f}" y="{y - hh}" width="{(b - a) * k:.1f}" height="{2 * hh}" fill="#e2e8f0" fill-opacity="0.75" stroke="#475569"/>')
        f.raw(f'<text x="{fx((a + b) / 2):.1f}" y="{y + 66 + 16 * (i % 2)}" text-anchor="middle" font-size="12" fill="#334155">{lab}</text>')
    for i, t_ in enumerate((f"꼬치: {CUT_TXT}", f"끈: {CORD_CM} cm", "흐린 선은 발판이 다른 쪽 자세일 때")):
        f.text(1240, 320 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1700, 1150)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (330, 430, 3.0), "eccentric": (890, 340, 3.0), "treadle": (940, 760, 3.4), "roller": (1350, 220, 5.0),
          "cap-axle": (1530, 220, 4.0), "cap-pivot": (1350, 470, 4.0), "cap-roller": (1530, 470, 4.0)}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 30, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        g.text(cx, cy + hh * s + 36, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(g, 1050, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", f"일곱 가지를 하나씩 뽑아요. 더 살 것: 끈 {CORD_CM} cm."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    cut = box(-200.0, -40.0, 200.0, 177.0)                      # 단계 칸 위로 넘치는 받침틀·큰 바퀴 윗부분은 잘라 그림
    fr, ecc, tr, rl, rope = (g.intersection(cut) for g in (q["틀"], unary_union([q["휠"], q["편심"]]), q["발판"], q["롤러"], q["끈"]))
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=[fr], sk=H_PEG),
        dict(cap=T[2], old=[fr], sk=[H_S, H_O], sk_old=H_PEG),
        dict(cap=T[3], new=[ecc, q["마개S"]], old=[fr]),
        dict(cap=T[4], new=[tr, q["마개O"]], old=[fr, ecc]),
        dict(cap=T[5], new=[rl, q["마개P"]], old=[fr, ecc, tr]),
        dict(cap=T[6], new=[rope], old=[fr, ecc, tr, rl]),
        dict(cap=T[7], old=[fr, ecc, tr, rl, rope], arrows=[(-70, 90, -70, 55)], spin=[(S[0], S[1], 46, 200, 270)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=4, pw=350,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 큰 바퀴와 받침틀의 윗부분은 잘라 그렸어요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    return dict(turn=0, view=dict(az=28, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S_["받침틀"]), *(sk_(SK_PEG, h, S_[f"틀 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[2], add=[sk_(SK_S, H_S, S_["축 꼬치"]), sk_(SK_O, H_O, S_["발판 축 꼬치"])]),
        dict(text=T[3], add=[pr("eccentric", m["편심 원판"]), pr("cap-axle", S_["축 마개"])]),
        dict(text=T[4], add=[pr("treadle", m["발판"]), pr("cap-pivot", S_["발판 축 마개"])]),
        dict(text=T[5], add=[dict(kind="skewer", len=SK_P, solid=m["롤러 꼬치"]), pr("roller", m["롤러"]), pr("cap-roller", m["롤러 마개"])]),
        dict(text=T[6], add=[dict(kind="buy", label=f"끈 {CORD_CM} cm", solid=m["끈"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
