# 108 역나사 홈 원통 — 원통 겉면에 오른나사 홈과 왼나사 홈이 한 줄씩 파여 한 바퀴에 두 번 엇갈리고, 양 끝에서 반 바퀴짜리 되돌이 홈으로 이어진다.
# 원통을 한쪽으로만 고르게 돌려도 홈 속의 따르개가 원통 끝에서 끝까지 고르게 오간다(실 감는 기계의 트래버스 캠).
# 설계표: docs/mm507-sheets/108.md (한 바퀴 두 번 교차, 끝은 반 바퀴 되돌이, 실물은 갈림길에서 길을 잃지 않게 긴 배 모양 따르개)
# 엇갈리는 홈이라 106 처럼 홈에서 원통을 둘로 나눌 수 없다 → 903 웜처럼 축을 지나는 면으로 반 갈라, 자른 면을 바닥에 대고 눕혀 뽑는다
# (홈 벽이 서 있는 면이 되어 지지대가 필요 없다). 따르개는 둥근 핀이면 갈림길에서 길을 잃으므로 「배 모양 따르개」를 뽑는다.
# 배의 날 모양은 원통이 한 왕복(3바퀴) 도는 동안의 모든 자세에서 홈 벽에 닿지 않는 가장 큰 모양으로 깎아 냈다(웜 기어를 웜 칼로 깎듯이).
# 짜임은 106 과 같다(5×7 틀 둘, 아래 토막이 안내 축 둘을 따라 미끄러짐). 틀 좌표: 옆에서 본 가로 z, 세로 y, 왼쪽 아래 구멍이 (-16, 0).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 108
NAME = "역나사 홈 원통"

DRUM_C = (0.0, 48.0)            # 원통 축 = 윗변 3번
RODS = [(-16.0, 16.0), (16.0, 16.0)]   # 안내 축 = 왼변·오른변 3번
GAP = 72.0
HB = 4.0
R = 16.0                        # 원통 반지름
RB = 12.0                       # 홈 바닥 반지름
H = GAP - 2 * HB - 0.6          # 원통 길이 63.4
LEAD = 40.0                     # 곧은 나선 한 바퀴에 40 mm
KK = LEAD / (2 * math.pi)       # 1 rad 에 6.37 mm
HALF = LEAD / 2                 # 곧은 나선 양 끝 ±20, 되돌이 꼭대기 ±25
HW = 2.65                       # 홈 반폭(폭 5.3)
RAMP = 0.3                      # 홈 벽 너비(가파른 벽을 0.3 mm 안에서 세움)
CLR = 0.25                      # 배와 홈 벽 사이 틈
NTH, DW = 960, 0.2              # 원통 겉면 격자(둘레 960 칸, 축 방향 0.2 mm)
W0 = -H / 2                     # 원통 왼쪽 끝 축 방향 자리(가운데가 0)
# ── 배 모양 따르개 ──
G_H = 1.5                       # 배 허브 윗면 ~ 원통 겉면
HUB_R, HUB_T = 6.0, T           # 허브 반지름·두께(십자 구멍)
BOAT_L, BOAT_W = 15.0, 2 * (HW - CLR)   # 날 처음 모양(길이 15, 폭 4.8) — 깎아 내면 끝이 줄어듦
TIP_GAP = 0.5                   # 날 끝 ~ 홈 바닥
# ── 토막 ──
BLK_W = 12.0
BLK_Y1 = DRUM_C[1] - (R + G_H + HUB_T) - 0.3       # 토막 윗면 22.4
BLK_Y0 = 16.0 - 2.65 - 2.0
BLK_Z = 21.0
ROD_HOLE = 2.65


# ═════════════ 홈 길 ═════════════
def path_z(psi):
    """원통 재료 각 누적 psi(0~6π, 3바퀴에 한 왕복) → 홈 가운데 축 방향 자리(가운데 0)"""
    psi = np.asarray(psi, dtype=float) % (6 * np.pi)
    out = np.empty_like(psi)
    a = psi < 2 * np.pi
    out[a] = -HALF + KK * psi[a]
    b = (psi >= 2 * np.pi) & (psi < 3 * np.pi)
    s = psi[b] - 2 * np.pi
    out[b] = HALF + KK * s - KK / np.pi * s * s
    c = (psi >= 3 * np.pi) & (psi < 5 * np.pi)
    out[c] = HALF - KK * (psi[c] - 3 * np.pi)
    d = psi >= 5 * np.pi
    s = psi[d] - 5 * np.pi
    out[d] = -HALF - KK * s + KK / np.pi * s * s
    return out


def path_slope(psi):
    """dz/dpsi"""
    e = 1e-6
    return (path_z(np.asarray(psi) + e) - path_z(np.asarray(psi) - e)) / (2 * e)


@lru_cache(None)
def _path_poly():
    """홈 가운데 선(펼친 좌표 u = R·psi, w) — 0.25 mm 마디"""
    n = int(6 * np.pi * R / 0.25)
    ps = np.linspace(0, 6 * np.pi, n + 1)
    return np.stack([R * ps, path_z(ps)], axis=1)


@lru_cache(None)
def dist_grid():
    """(θ 칸 NTH, w 칸) 마다 홈 가운데 선까지 거리(펼친 좌표, 반지름 R 기준). 홈 근처(4 mm 안)만 정확히, 그 밖은 4"""
    poly = _path_poly()
    C = 2 * np.pi * R
    ws = W0 + DW * np.arange(int(round(H / DW)) + 1)
    D = np.full((NTH, len(ws)), 4.0)
    a, b = poly[:-1], poly[1:]
    for i in range(NTH):
        u = C * i / NTH
        best = np.full(len(ws), 4.0)
        for m in range(-1, 4):
            uu = u + m * C
            sel = (np.minimum(a[:, 0], b[:, 0]) < uu + 4.2) & (np.maximum(a[:, 0], b[:, 0]) > uu - 4.2)
            if not sel.any():
                continue
            A, B = a[sel], b[sel]
            ab = B - A
            L2 = (ab ** 2).sum(1)
            # 점(uu, w) 과 선분들 사이 거리: w 마다 × 선분마다
            px = uu - A[:, 0]
            py = ws[:, None] - A[None, :, 1]
            t = np.clip((px[None, :] * ab[None, :, 0] + py * ab[None, :, 1]) / L2[None, :], 0, 1)
            dx = px[None, :] - t * ab[None, :, 0]
            dy = py - t * ab[None, :, 1]
            best = np.minimum(best, np.sqrt(dx * dx + dy * dy).min(1))
        D[i] = best
    return D, ws


def d_at(th, w):
    """임의 자리(θ rad, w mm)의 거리(격자에서 겹선형 보간)"""
    D, ws = dist_grid()
    x = (np.asarray(th) % (2 * np.pi)) / (2 * np.pi) * NTH
    y = (np.asarray(w) - W0) / DW
    i0 = np.floor(x).astype(int) % NTH
    i1 = (i0 + 1) % NTH
    fx = x - np.floor(x)
    y = np.clip(y, 0, D.shape[1] - 1.001)
    j0 = np.floor(y).astype(int)
    fy = y - j0
    return ((D[i0, j0] * (1 - fx) + D[i1, j0] * fx) * (1 - fy) + (D[i0, j0 + 1] * (1 - fx) + D[i1, j0 + 1] * fx) * fy)


def r_surf(d, shrink=0.0, floor=RB):
    """홈 거리 d 인 자리의 원통 겉 반지름: 홈 안이면 바닥(floor), 밖이면 R, 벽은 RAMP 너비로"""
    t = np.clip((d - (HW - shrink - RAMP / 2)) / RAMP, 0, 1)
    return floor + (R - floor) * t


# ═════════════ 원통 ═════════════
@lru_cache(None)
def drum_full():
    D, ws = dist_grid()
    rr = r_surf(D)
    ths = 2 * np.pi * np.arange(NTH) / NTH
    nw = len(ws)
    V = []
    for i in range(NTH):
        c, s = math.cos(ths[i]), math.sin(ths[i])
        for j in range(nw):
            V.append((rr[i, j] * c, rr[i, j] * s, ws[j] - W0))
    V.append((0, 0, 0))
    V.append((0, 0, H))
    V = np.asarray(V, dtype=np.float32)
    cb, ct = NTH * nw, NTH * nw + 1
    idx = lambda i, j: (i % NTH) * nw + j  # noqa: E731
    F = []
    for i in range(NTH):
        for j in range(nw - 1):
            a, b, c2, d2 = idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)
            F += [(a, b, c2), (a, c2, d2)]
        F.append((cb, idx(i + 1, 0), idx(i, 0)))
        F.append((ct, idx(i, nw - 1), idx(i + 1, nw - 1)))
    m = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=np.asarray(F, dtype=np.uint32)))
    return m - CM.prism(CM.cross_45(), -1, H + 1)


@lru_cache(None)
def drum_halves():
    """축을 지나는 면으로 반 갈라 자른 면이 바닥에 오게 나란히(903 웜과 같은 방법). 한쪽 끝에 맞춤 홈"""
    w = drum_full() - mf.Manifold.cube((1.2, 1.0, 1.6)).translate((-0.6, 5.2, -0.8))
    a, b = w.split_by_plane((1, 0, 0), 0.0)
    a = a.transform(CM.mat([[0, 0, -1], [0, 1, 0], [1, 0, 0]]))
    b = b.transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]]))
    ba = a.bounding_box()
    a = a.translate((-ba[0], -ba[1], -ba[2]))
    bb = b.bounding_box()
    b = b.translate((-bb[0], -bb[1] + (ba[4] - ba[1]) + 4.0, -bb[2]))
    return a + b


# ═════════════ 배 모양 따르개(깎아 내기) ═════════════
SG = np.arange(-BOAT_L / 2, BOAT_L / 2 + 1e-9, 0.2)
TG = np.arange(-BOAT_W / 2, BOAT_W / 2 + 1e-9, 0.2)
HG_ = np.arange(0, R + G_H - RB + 0.01, 0.2)     # 허브 윗면에서 원통 축 쪽으로 높이


def _foot():
    """처음 날 바닥 모양(경기장 꼴) 안의 격자 칸"""
    S, Tt = np.meshgrid(SG, TG, indexing="ij")
    rr = BOAT_W / 2
    sx = np.maximum(np.abs(S) - (BOAT_L / 2 - rr), 0)
    return (sx * sx + Tt * Tt) <= rr * rr + 1e-9, S, Tt


def boat_points(s, t, h, psi, dz=0.0, dbeta=0.0, beta=None):
    """배 좌표(s 길이, t 폭, h 높이) → 원통 재료 좌표(θ, w, r). 배는 원통 맨 아래, 홈 길 psi 자리에 홈 방향으로"""
    th_f = psi % (2 * np.pi)
    zf = float(path_z(psi)) + dz
    b = math.atan2(float(path_slope(psi)), R) if beta is None else beta
    b += dbeta
    uo = s * math.cos(b) - t * math.sin(b)
    wo = s * math.sin(b) + t * math.cos(b)
    rho = R + G_H - h
    r = np.sqrt(uo * uo + rho * rho)
    th = th_f + np.arctan2(uo, rho)
    return th, zf + wo, r


POSES = np.radians(np.arange(0, 1080, 2.0))


@lru_cache(None)
def boat_heights():
    """날 기둥마다 높이(허브 윗면에서): 모든 자세에서 홈 벽(틈 0.25 만큼 좁힌 홈)과 홈 바닥(0.5 띄움)에 닿지 않는 가장 높은 값"""
    inside, S, Tt = _foot()
    s, t = S[inside], Tt[inside]
    hmax = np.full(s.shape, HG_[-1])
    for psi in POSES:
        for k, h in enumerate(HG_):
            th, w, r = boat_points(s, t, np.full(s.shape, h), psi)
            bad = r < r_surf(d_at(th, w), shrink=CLR, floor=RB + TIP_GAP) - 1e-6
            hit = bad & (hmax > h - 1e-9)
            if hit.any():
                hmax[hit] = max(h - 0.2, 0.0)
    out = np.full(S.shape, -1.0)
    out[inside] = hmax
    return out


def blade_layers():
    """날 높이 격자 → 0.2 mm 층마다 평면 모양(허브 윗면이 0)"""
    Hh = boat_heights()
    lay = []
    for k in range(len(HG_) - 1):
        h0 = HG_[k]
        cells = []
        for i in range(len(SG)):
            row = Hh[i] >= h0 + 0.2 - 1e-9
            j = 0
            while j < len(TG):
                if row[j]:
                    j0 = j
                    while j < len(TG) and row[j]:
                        j += 1
                    cells.append(box(SG[i] - 0.1, TG[j0] - 0.1, SG[i] + 0.1, TG[j - 1] + 0.1))
                else:
                    j += 1
        if not cells:
            break
        g = unary_union(cells).buffer(0.02).buffer(-0.02).simplify(0.03)
        lay.append((g, h0, h0 + 0.2))
    return lay


@lru_cache(None)
def boat():
    """뽑는 자세: 허브가 바닥(십자 구멍 위아래), 날이 위로(깎인 날은 높이 격자 = 위를 보는 면뿐이라 지지대 없음)"""
    hub = Point(0, 0).buffer(HUB_R, 96).difference(P.cross_hole())
    lay = [(hub, 0.0, HUB_T)] + [(g, HUB_T + h0, HUB_T + h1) for g, h0, h1 in blade_layers()]
    return CM.layers(lay).simplify(0.002)


# ═════════════ 토막 ═════════════
def teardrop(cx, cy, r):
    c = Point(cx, cy).buffer(r, 64)
    return unary_union([c, Point(cx, cy + r * math.sqrt(2))]).convex_hull


def block_profile():
    g = box(-BLK_Z, BLK_Y0, BLK_Z, BLK_Y1).buffer(1.5, 8).intersection(box(-BLK_Z - 2, BLK_Y0, BLK_Z + 2, BLK_Y1))
    for z, y in RODS:
        g = g.difference(teardrop(z, y, ROD_HOLE))
    return g


@lru_cache(None)
def block_solid():
    prof = affinity.translate(block_profile(), BLK_Z, -BLK_Y0)
    m = CM.prism(prof, 0, BLK_W)
    m = m.transform([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    return m - mf.Manifold.cylinder(BLK_Y1 - BLK_Y0 + 2, P.PIN_D / 2, P.PIN_D / 2, 48).translate((BLK_W / 2, BLK_Z, -1))


from shapely import affinity  # noqa: E402

PARTS = [
    dict(file="108-drum-halves.stl", label="역나사 홈 원통 반쪽 두 조각(한 벌)", count=1, make=drum_halves, probe=[]),
    dict(file="108-boat-follower.stl", label="배 모양 따르개(허브 + 날)", count=1, make=boat, probe=[(0, 0)]),
    dict(file="108-slider-block.stl", label="미끄럼 토막", count=1, make=block_solid, probe=[(BLK_W / 2, BLK_Z)]),
]

GUIDE = dict(
    principle="원통에 오른나사 홈과 왼나사 홈이 한 줄씩 있고, 양 끝에서 반 바퀴짜리 홈으로 이어져 하나의 닫힌 길이 돼요. 원통을 한쪽으로만 돌려도 따르개는 오른나사 홈을 타고 한쪽 끝까지 갔다가, "
              "되돌이 홈을 돌아 왼나사 홈을 타고 돌아와요. 두 홈은 한 바퀴에 두 번 엇갈리는데, 따르개가 길쭉한 배 모양이라 갈림길에서도 원래 가던 홈을 따라가요.",
    lego=[("frame5x7", 2, "양쪽 받침"), ("axle_long", 1, "원통 축"), ("axle12", 2, "안내 축"), ("axle3", 1, "따르개 축"),
          ("half_bush", 7), ("bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "원통 반쪽 두 조각을 32칸 축(검정)에 끼워 맞대요. 한쪽 끝의 작은 홈이 같은 쪽에 와야 홈이 이어져요. 양 끝을 책상에 세워 가지런히 한 뒤 자른 면에만 순간접착제를 얇게 발라 붙여요.",
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 72 mm(9칸) 떨어지게 마주 놓아요. 윗변 3번 = 원통 축, 왼변·오른변 3번 = 안내 축이에요.",
        "따르개의 허브 십자 구멍에 3칸 축(노랑)을 아래로 꽂고, 그 축을 토막 윗면 가운데 구멍에 넣어 토막 아래에서 반 부시로 막아요(따르개가 제자리에서 돌 수 있어요).",
        "12칸 축(빨강) 두 개를 왼변·오른변 3번 → 토막의 물방울 구멍 → 다른 틀 같은 구멍으로 꿰고 양 끝에 반 부시를 끼워요. 원통 축을 앞 틀 윗변 3번 → 반 부시 → 원통 → 반 부시 → 뒤 틀 윗변 3번으로 꿰면서 따르개 날을 원통 아래 홈에 넣어요. 바깥에 부시와 12이 기어 손잡이를 끼워요.",
        "손잡이를 한쪽으로만 고르게 돌리며 토막이 끝에서 끝까지 오가는지, 홈이 엇갈리는 곳에서 따르개가 길을 잃지 않는지 봐요.",
    ],
    ask=["원통을 몇 바퀴 돌리면 토막이 한 번 왕복할까요? 곧은 홈을 지날 때 원통 한 바퀴에 토막은 몇 mm 갈까요?",
         "따르개가 둥근 핀이라면 홈이 엇갈리는 곳에서 어떤 일이 생길 수 있을까요? 배 모양이 길쭉한 까닭은?"],
    note="원통은 반쪽 두 조각을 자른 면이 바닥에 오게 눕혀 뽑아요(홈 벽이 서 있는 면이라 지지대가 필요 없어요). 따르개는 허브를 바닥에 대고 날이 위로 오게, 토막은 아랫면을 바닥에 놓고 뽑아요.",
    simplify=["판화의 세운 원통·옆 막대·뾰족한 팔 대신, 106 처럼 틀 위에 원통을 눕히고 아래 토막의 따르개가 홈에 들어가요.",
              "판화는 둥근 점이 홈에 꽂혀 있지만, 둥근 핀은 홈이 엇갈리는 곳에서 길을 잃어요. 설계표에 적힌 실물처럼 길쭉한 배 모양 따르개를 써요(따르개는 제 축으로 돌아 홈 방향을 따라요).",
              "판화의 곧은 나선 4바퀴 대신 1바퀴씩으로 줄였어요(원통 3바퀴에 한 왕복, 행정 50 mm). 그래야 두 홈이 크게(약 43°) 엇갈려 배가 짧아도 길을 잃지 않아요. 한 바퀴에 두 번 엇갈리는 것은 같아요.",
              "판화의 아래 끝 기어 대신 12이 기어를 손잡이로 돌려요."],
)


# ═════════════ 계산 ═════════════
def collide(s, t, h, psi, shrink=0.0, **kw):
    th, w, r = boat_points(s, t, h, psi, **kw)
    return int((r < r_surf(d_at(th, w), shrink=shrink, floor=RB) - 0.02).sum())


@lru_cache(None)
def boat_cloud():
    Hh = boat_heights()
    inside, S, Tt = _foot()
    pts = []
    for (i, j), hm in np.ndenumerate(Hh):
        if hm < 0:
            continue
        for h in HG_:
            if h <= hm + 1e-9:
                pts.append((S[i, j], Tt[i, j], h))
    a = np.asarray(pts)
    return a[:, 0], a[:, 1], a[:, 2]


def pin_cloud():
    """견줌용 둥근 핀(Ø4.8, 같은 높이)"""
    pts = []
    for s in np.arange(-2.4, 2.41, 0.2):
        for t in np.arange(-2.4, 2.41, 0.2):
            if s * s + t * t <= 2.4 ** 2:
                for h in np.arange(0, R + G_H - RB - TIP_GAP + 0.01, 0.2):
                    pts.append((s, t, h))
    a = np.asarray(pts)
    return a[:, 0], a[:, 1], a[:, 2]


def free_play(cloud, psi, lim=6.0, beta_fixed=None):
    """따르개를 축 방향으로 밀어 홈 벽에 닿을 때까지 갈 수 있는 거리(+쪽, −쪽). 배는 홈 방향에 맞춰 둔다"""
    s, t, h = cloud
    out = []
    for sg in (1, -1):
        lo, hi = 0.0, lim
        if collide(s, t, h, psi, dz=sg * lim, beta=beta_fixed) == 0:
            out.append(lim)
            continue
        for _ in range(14):
            mid = (lo + hi) / 2
            if collide(s, t, h, psi, dz=sg * mid, beta=beta_fixed):
                hi = mid
            else:
                lo = mid
        out.append(lo)
    return out


def lazy_follow(cloud, psi0, psi1, step_deg=0.25):
    """게으른 따르개: 홈 벽이 밀 때만 축 방향으로 움직이고, 안 밀면 그 자리에 머문다(마찰).
    psi0 에서 홈 길 가운데로 시작해 psi1 까지 원통을 돌린 뒤, 따르개 자리 − 옳은 홈 길 자리(mm)를 돌려준다"""
    s, t, h = cloud
    w = float(path_z(psi0))
    n = int(abs(math.degrees(psi1 - psi0)) / step_deg)
    for k in range(1, n + 1):
        psi = psi0 + (psi1 - psi0) * k / n
        zp = float(path_z(psi))
        if collide(s, t, h, psi, dz=w - zp):
            for o in np.arange(0.02, 3.0, 0.02):
                if not collide(s, t, h, psi, dz=w + o - zp):
                    w += o
                    break
                if not collide(s, t, h, psi, dz=w - o - zp):
                    w -= o
                    break
    return w - float(path_z(psi1))


def _thin(cloud, k=3):
    s, t, h = cloud
    sel = np.arange(len(s)) % k == 0
    return s[sel], t[sel], h[sel]


def crossings():
    """곧은 두 홈이 만나는 원통 각(재료 각, 도)과 그때의 홈 길 자리 psi(오르는 홈 쪽, 내리는 홈 쪽)"""
    out = []
    # 오르는 홈 z = −20 + k·θ (θ∈[0,2π)), 내리는 홈 z = 20 − k·(θ − π mod 2π)
    for th in (math.pi / 2, 3 * math.pi / 2):
        zu = -HALF + KK * th
        tdn = (th - math.pi) % (2 * math.pi)
        zd = HALF - KK * tdn
        out.append((math.degrees(th), zu, zd, th, 3 * math.pi + tdn))
    return out


# ═════════════ 그림 ═════════════
def _drum_front(f, phi):
    """앞에서 본 원통: 홈 벽 선(앞쪽 반)"""
    cy = DRUM_C[1]
    f.printed(box(-H / 2, cy - R, H / 2, cy + R), 0.9)
    poly = _path_poly()
    for off in (-HW, HW):
        seg = []
        for u, z in poly[::4]:
            ang = u / R + math.radians(phi)
            vis = math.sin(ang) < 0        # 앞쪽 반만
            if vis:
                seg.append((z + off, cy - R * math.cos(ang)))
            elif seg:
                f.polyline(seg, LC.PRINT_STROKE, 1.0)
                seg = []
        if seg:
            f.polyline(seg, LC.PRINT_STROKE, 1.0)


def _front_scene(f, psi, title):
    zf = float(path_z(psi))
    for sx in (-1, 1):
        x0 = sx * GAP / 2
        f.lego(box(min(x0, x0 + sx * T), -3.6, max(x0, x0 + sx * T), 51.6), "frame5x7", 0.95)
    f.lego(box(-GAP / 2 - T - 4, 16 - 2.4, GAP / 2 + T + 4, 16 + 2.4), "axle12", 1.0, 0.9)
    f.lego(box(-GAP / 2 - T - 8, 48 - 2.4, GAP / 2 + 2 * T + 8, 48 + 2.4), "axle_long", 1.0, 0.9)
    for x0 in (-GAP / 2, GAP / 2 - HB):
        f.lego(box(x0, 48 - 3.0, x0 + HB, 48 + 3.0), "half_bush", 1.0, 0.8)
    f.lego(box(GAP / 2 + T, 48 - 3.6, GAP / 2 + T + 8, 48 + 3.6), "bush", 1.0, 0.8)
    f.lego(box(GAP / 2 + T + 8, 48 - 7.5, GAP / 2 + 2 * T + 8, 48 + 7.5), "gear12", 1.0, 0.9)
    _drum_front(f, -math.degrees(psi))
    f.printed(box(zf - BLK_W / 2, BLK_Y0, zf + BLK_W / 2, BLK_Y1), 1.0, "hp2")
    hub_y0 = BLK_Y1 + 0.3
    f.printed(box(zf - HUB_R, hub_y0, zf + HUB_R, hub_y0 + HUB_T), 1.0)
    b = math.atan2(float(path_slope(psi)), R)
    half = BOAT_L / 2 * abs(math.sin(b)) + BOAT_W / 2 * abs(math.cos(b))
    f.printed(box(zf - half, hub_y0 + HUB_T, zf + half, DRUM_C[1] - RB - TIP_GAP), 1.0)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 14, title, "s", px=True)


def _side_scene(f):
    fr, bot, left, right, top = frame(5, 7, -16, 0)
    f.printed(Point(*DRUM_C).buffer(R, 128), 0.55)
    f.path(Point(*DRUM_C).buffer(RB, 96), "none", LC.PRINT_STROKE, 0.9, dash="3 2")
    f.printed(block_profile(), 1.0, "hp2")
    hub_y0 = BLK_Y1 + 0.3
    f.printed(box(-HUB_R, hub_y0, HUB_R, hub_y0 + HUB_T))
    prof = _boat_side()
    f.printed(affinity.translate(prof, 0, hub_y0 + HUB_T))
    f.lego(fr, "frame5x7", 0.95)
    hole_numbers(f, top, dy=6.0)
    hole_numbers(f, left, dx=-7.5, dy=-1.0)
    hole_numbers(f, right, dx=7.5, dy=-1.0)
    for z, y in RODS:
        f.axle(z, y, 45, key="axle12")
    f.axle(*DRUM_C, 0, key="axle_long")


def _boat_side():
    """날 옆모습(가로 s, 세로 h): 기둥 높이의 윗선"""
    Hh = boat_heights()
    top = Hh.max(axis=1)
    pts = [(SG[0] - 0.1, 0)] + [(s, max(h, 0)) for s, h in zip(SG, top)] + [(SG[-1] + 0.1, 0)]
    return Polygon(pts).buffer(0)


def draw():
    out = []
    f = Fig(860, 680)
    f.text(20, 32, "108 역나사 홈 원통(반쪽 두 조각) + 배 모양 따르개 + 미끄럼 토막", "h", "start", px=True)
    # 펼친 홈
    f.at(70, 250, 2.6)
    circ = 2 * math.pi * R
    D, ws = dist_grid()
    f.printed(box(0, W0, circ, -W0), 0.35)
    poly = _path_poly()
    for m in range(3):
        seg = poly[(poly[:, 0] >= m * circ - 1e-9) & (poly[:, 0] <= (m + 1) * circ + 1e-9)]
        if len(seg) > 1:
            pts = [(u - m * circ, z) for u, z in seg]
            band = LineString(pts).buffer(HW, 8, cap_style=2)
            f.path(band.intersection(box(0, W0, circ, -W0)), "#ffffff", LC.PRINT_STROKE, 0.9)
    for m in range(3):
        seg = poly[(poly[:, 0] >= m * circ) & (poly[:, 0] <= (m + 1) * circ)]
        f.polyline([(u - m * circ, z) for u, z in seg], C["red"], 0.8, dash="4 3")
    for deg, zu, zd, *_ in crossings():
        f.path(Point(circ * deg / 360, zu).buffer(1.6, 16), C["blue"], C["blue"], 0.5)
    f.text(0, W0 - 11, f"겉면을 펼친 그림(가로 = 둘레 {circ:.0f} mm, 세로 = 원통 길이 {H:.1f}): 한 길이 3바퀴를 돌고 닫혀요", "s", "start")
    for a_, s_ in ((0, "0°"), (0.5, "180°"), (1, "360°")):
        f.text(circ * a_, W0 - 5, s_, "s")
    f.label(circ * 0.25, float(path_z(math.pi / 2)) + 0.5, circ + 16, 18, "파란 점: 두 홈이 엇갈리는 곳(한 바퀴에 2곳)", "start")
    f.label(circ * 0.62, 24.5, circ + 16, 30, "되돌이 홈(반 바퀴)", "start")
    f.label(circ * 0.1, -HALF + KK * 0.1 * 2 * math.pi, circ + 16, 6, f"곧은 나선: 한 바퀴에 {LEAD:.0f} mm", "start")
    f.dimension(-4, -HALF - 5, -4, HALF + 5, "행정 50", (-24, 4))
    # 배 모양 따르개(위·옆)
    f.at(120, 520, 6.0)
    Hh = boat_heights()
    fp = unary_union([box(SG[i] - 0.11, TG[j] - 0.11, SG[i] + 0.11, TG[j] + 0.11) for (i, j), v in np.ndenumerate(Hh) if v > 0.4]).buffer(0.05).buffer(-0.05).simplify(0.05)
    f.path(Point(0, 0).buffer(HUB_R, 64), "#ffe8d6", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.printed(fp)
    f.text(0, -9.5, "배 모양 따르개(위에서 본 날, 점선 = 허브 Ø12)", "s")
    f.dimension(SG[0], 5, SG[-1], 5, f"{BOAT_L:.0f}", (0, -6))
    f.at(330, 540, 6.0)
    f.printed(box(-HUB_R, -HUB_T, HUB_R, 0))
    f.printed(_boat_side())
    f.text(0, -HUB_T - 4, "옆모습(아래 허브 + 위 날)", "s")
    f.label(0, -HUB_T / 2, -12, -HUB_T - 1, "십자 구멍(아래에서)", "end")
    # 원통 반쪽: 끝에서 본 모습(자른 면이 바닥)
    f.at(660, 560, 3.2)
    halfd = Point(0, 0).buffer(R, 96).intersection(box(-R, 0, R, R)).difference(affinity.rotate(P.cross_hole(), 45, origin=(0, 0)))
    f.printed(halfd)
    f.path(Point(0, 0).buffer(RB, 96).intersection(box(-RB, 0, RB, RB)).exterior, "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.line(-R - 4, 0, R + 4, 0, "dim")
    f.text(0, -4, "프린터 바닥(자른 면)", "s")
    f.text(0, R + 4, f"원통 반쪽(끝에서 본 모습, 길이 {H:.1f}) × 2", "s")
    f.label(RB * 0.7, RB * 0.7, R + 4, R - 2, "홈 바닥(점선, 깊이 4)", "start")
    notes(f, 640, ["홈 폭 5.3, 깊이 4. 홈 벽은 뽑을 때 서 있는 면이에요(원통을 축을 지나는 면으로 반 갈라 눕혀 뽑음).",
                   "따르개 날은 원통이 한 왕복(3바퀴) 도는 동안의 모든 자세에서 홈 벽과 0.25 mm 넘게 떨어지도록 깎은 모양이에요(끝이 조금 얇아요)."], x=20)
    out.append(f.save("108-parts.svg", "108 역나사 홈 원통 부품 그림"))

    f = Fig(900, 720)
    f.text(20, 32, "108 조립 — 위: 앞에서 본 모습(원통 1.25바퀴 차이 두 자세), 아래: 옆에서 본 모습", "h", "start", px=True)
    f.at(230, 290, 2.3)
    _front_scene(f, 0.0, "따르개가 왼쪽 끝 가까이")
    f.label(-H / 2 + 6, 48 + R, -50, 80, "역나사 홈 원통(반쪽 둘을 붙임)", "start")
    f.at(640, 290, 2.3)
    _front_scene(f, 2.5 * math.pi, "1.25바퀴 뒤: 오른쪽 끝 되돌이 홈")
    f.line(float(path_z(0.0)), 4, float(path_z(2.5 * math.pi)), 4, "arr", False, True)
    f.text(20, 400, "옆에서 본 모습(틀 정면) — 윗변 3번 = 원통 축, 왼변·오른변 3번 = 안내 축", "t", "start", px=True)
    f.at(250, 640, 3.0)
    _side_scene(f)
    f.label(0, DRUM_C[1] + R, 34, 76, "원통 축 = 윗변 3번(32칸)", "start")
    f.label(16, 16, 40, 30, "안내 축 = 오른변 3번(12칸)", "start")
    f.label(0, BLK_Y1 + HUB_T + 2, 40, 44, "배 모양 따르개(날이 홈 속, 허브가 토막 위에서 돎)", "start")
    f.label(-16, 16, -34, 30, "왼변 3번", "end")
    y = notes(f, 670, ["원통 축 차례: 앞 틀 → 반 부시 → 원통(반쪽 둘) → 반 부시 → 뒤 틀 → 부시 → 12이 기어. 따르개 축(3칸): 허브 → 토막 가운데 구멍 → 반 부시."])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "원통 반쪽", "2조각(한 벌)", Point(0, 0).buffer(R, 64).intersection(box(-R, 0, R, R))),
             ("print", "배 모양 따르개", "1개", fp), ("print", "미끄럼 토막", "1개", block_profile())])
    out.append(f.save("108-assembly.svg", "108 역나사 홈 원통 조립 그림"))
    return out


def check():
    zs = path_z(POSES)
    stroke = zs.max() - zs.min()
    lin = (path_z(1.5) - path_z(0.5))
    bc = boat_cloud()
    pc = pin_cloud()
    # 1) 배가 모든 자세(2° 마다, 3바퀴)에서 홈 벽·바닥에 닿지 않음(좁히지 않은 홈)
    hits = max(collide(*bc, psi) for psi in POSES)
    # 2) 갈림길에서 배가 옳은 길을 따름: 축 방향으로 밀 수 있는 거리(앞뒤)
    cr = crossings()
    plays, pin_plays, wrong, lazy_b, lazy_p = [], [], [], [], []
    bt, pt = _thin(bc), _thin(pc, 2)
    for deg, zu, zd, psi_up, psi_dn in cr:
        for psi in (psi_up, psi_dn):
            for dd in np.radians(np.arange(-12, 12.1, 2)):
                p = free_play(bc, psi + dd)
                plays.append(p[0] + p[1])
                pp = free_play(pc, psi + dd)
                pin_plays.append(pp[0] + pp[1])
            # 갈림길 한가운데에서 배를 다른 홈 쪽으로 반쯤 돌려 보기(돌 수 있으면 길을 바꿀 수 있음)
            b_here = math.atan2(float(path_slope(psi)), R)
            wrong.append(collide(*bc, psi, beta=0.5 * b_here))
            lazy_b.append(abs(lazy_follow(bt, psi - math.radians(20), psi + math.radians(20))))
            lazy_p.append(abs(lazy_follow(pt, psi - math.radians(20), psi + math.radians(20))))
    gen = []
    for psi in np.radians([30, 100, 200, 300, 470, 640, 800, 980]):
        p = free_play(bc, psi)
        gen.append(p[0] + p[1])
    # 3) 한 바퀴에 엇갈리는 곳 수(곧은 두 홈)
    ncross = len(cr)
    blk_room = GAP / 2 - (max(abs(zs)) + BLK_W / 2)
    Hh = boat_heights()
    blade_h = Hh.max()
    alpha = math.degrees(math.atan(KK / R))
    D, ws = dist_grid()
    end_wall = (-W0) - (HALF + LEAD / 8 + HW)
    return [
        ("원통 3바퀴에 한 번 왕복(닫힌 길)", abs(float(path_z(6 * math.pi - 1e-9)) - float(path_z(0.0))) < 1e-3, f"행정 {stroke:.1f} mm (곧은 나선 {LEAD:.0f} + 되돌이 2 × {LEAD / 8:.0f})"),
        ("곧은 홈에서 같은 빠르기(원통 1° 마다)", abs(lin - KK) < 1e-6, f"{KK * math.pi / 180:.3f} mm/° = 한 바퀴 {LEAD:.0f} mm, 홈 기울기 {alpha:.1f}°"),
        ("두 홈이 한 바퀴에 두 번 엇갈림", ncross == 2, ", ".join(f"{d:.0f}° (축 방향 {zu:+.1f})" for d, zu, *_ in cr) + f", 엇갈림 각 {2 * alpha:.0f}°"),
        ("끝에서 걸리지 않고 되돌아감: 배가 3바퀴 내내 홈 벽·바닥에 닿지 않음(2° 마다)", hits == 0, f"닿은 점 {hits}개(날 점 {len(bc[0])}개)"),
        ("갈림길(±12°)에서 배가 옳은 길을 따름: 축 방향 헐거움", max(plays) < 1.0, f"가장 클 때 {max(plays):.2f} mm (곧은 곳 {min(gen):.2f}~{max(gen):.2f} mm)"),
        ("견줌: 둥근 핀(Ø4.8)이면 갈림길에서 헐거움이 커짐", max(pin_plays) > 1.5 * max(plays), f"가장 클 때 {max(pin_plays):.2f} mm (배 {max(plays):.2f})"),
        ("갈림길 한가운데서 배를 반쯤(약 11°) 돌리면 홈 벽에 닿음(다른 홈으로 못 감)", min(wrong) > 50, f"닿는 점 {min(wrong)}개 이상"),
        ("게으른 따르개 흉내(벽이 밀 때만 움직임): 갈림길 ±20° 를 지나 옳은 홈에 있음", max(lazy_b) < 0.5, f"배: 옳은 길에서 벗어남 {max(lazy_b):.2f} mm, 둥근 핀: {max(lazy_p):.2f} mm"),
        ("배 날 크기", blade_h >= 3.0, f"날 높이 {blade_h:.1f} mm(홈 깊이 {R - RB:.0f}), 길이 {BOAT_L:.0f}, 폭 {BOAT_W:.1f}"),
        ("살 두께: 원통 끝 벽(홈 끝 ~ 원통 끝)", end_wall >= 2.0, f"{end_wall:.2f} mm"),
        ("살 두께: 홈 바닥 ~ 십자 구멍", RB - P.AX_LEN / 2 * math.sqrt(2) >= 2.0, f"{RB - P.AX_LEN / 2 * math.sqrt(2):.2f} mm"),
        ("살 두께: 허브 십자 구멍 둘레 / 토막 구멍 둘레", HUB_R - P.AX_LEN / 2 >= 2.0 and min_wall(block_profile()) >= 2.0, f"{HUB_R - P.AX_LEN / 2:.2f} / {min_wall(block_profile()):.2f} mm"),
        ("허브 윗면 ~ 원통 겉면", G_H >= 1.0, f"{G_H} mm"),
        ("반쪽을 눕혀 뽑을 때 홈 벽 기울기(45° 이내)", alpha < 45, f"홈 벽이 수직에서 {alpha:.0f}° 안쪽(홈 기울기만큼), 날은 높이 격자라 위를 보는 면뿐"),
        ("토막이 틀에 닿지 않음(행정 끝)", blk_room >= 2.0, f"남는 틈 {blk_room:.1f} mm"),
        ("원통이 두 틀 사이에 들어감", GAP - 2 * HB - H >= 0.4, f"남는 틈 {GAP - 2 * HB - H:.1f} mm"),
    ]
