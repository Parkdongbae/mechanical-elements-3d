# 107 물결 홈 드럼 — 원통 겉면에 물결 6개짜리 닫힌 홈이 파여, 원통 한 바퀴에 미끄럼 토막이 6번 오간다.
# 물결은 곧은 비탈(같은 빠르기) + 둥근 꼭대기(끝에서 부드럽게 방향을 바꿈).  설계표: docs/mm507-sheets/107.md
# 짜임(틀·안내 축·토막·두 조각 원통)은 106 과 같다(번호 파일끼리 불러 쓰지 않아서 여기에 다시 적음).
# 원통은 세워서 뽑는다. 홈 천장이 생기지 않게 원통을 홈에서 둘로 나눴다(아래 조각 = 홈 아래 벽, 위 조각 = 홈 위 벽).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 107
NAME = "물결 홈 드럼"

# ── 배치(옆에서 본 5×7 틀 좌표: 가로 z, 세로 y, 왼쪽 아래 구멍이 (-16, 0)) ──
DRUM_C = (0.0, 48.0)            # 원통 축 = 틀 윗변 3번(가운데) 구멍
RODS = [(-16.0, 16.0), (16.0, 16.0)]   # 안내 축 2개 = 왼변·오른변 아래에서 3번 구멍
GAP = 32.0                      # 두 틀 안쪽 면 사이(앞에서 본 가로 x)
HB = 4.0                        # 반 부시 두께(원통 양옆)

# ── 원통 ──
R = 24.0                        # 원통 반지름(물결이 촘촘해 106 보다 크게)
H = GAP - 2 * HB - 0.6          # 원통 길이 23.4
AMP = 3.0                       # 홈 가운데 선이 좌우로 ±3(오감 6)
WAVES = 6                       # 한 바퀴 물결 수
ROUND = 0.5                     # 반 물결 가운데 50% 는 곧은 비탈, 양 끝 25% 씩 둥근 꼭대기
M_LIN = 2.0 / (1 - ROUND / 2)   # 곧은 비탈 기울기(반 물결을 1로 볼 때)
PIN_R = 2.4                     # 레고 핀 반지름
HG = 2.65                       # 홈 반폭(핀 + 틈 0.25)
FACE = 25.0                     # 원통 축 ~ 토막 윗면
RB = FACE - 8.0 - 0.6           # 홈 바닥 반지름 11.4 (핀 끝과 0.6)
H_CORE = 21.0                   # 아래 조각 심(가운데 기둥) 높이
BORE_CL = 0.2                   # 위 조각 구멍과 심 사이
KEY = (6.0, 0.0)                # 두 조각을 맞추는 작은 돌기 자리
NTH = 1440                      # 둘레 나눔

# ── 미끄럼 토막(출력) ──
BLK_W = 12.0                    # 앞에서 본 가로(안내 축 방향)
BLK_Y0, BLK_Y1 = 16.0 - 2.65 - 2.0, DRUM_C[1] - FACE   # 11.35 ~ 23
BLK_Z = 21.0                    # 옆에서 본 반폭
ROD_HOLE = 2.65                 # 안내 축 구멍 반지름(물방울 꼴, 뾰족한 쪽이 위)


def half_wave(u):
    """반 물결(u 0→1)에서 -1 → +1: 가운데는 곧은 선, 양 끝은 포물선(둥근 꼭대기)"""
    u = np.clip(u, 0, 1)
    e = ROUND / 2
    a = M_LIN / (2 * e)
    return np.where(u < e, -1 + a * u * u, np.where(u > 1 - e, 1 - a * (1 - u) ** 2, -1 + a * e * e + M_LIN * (u - e)))


def wave(th):
    """둥근 세모 물결: 한 바퀴에 WAVES 번, th=0 에서 -1"""
    p = (np.asarray(th) * WAVES / (2 * np.pi)) % 1.0
    return np.where(p < 0.5, half_wave(2 * p), -half_wave(2 * p - 1))


def centre(th):
    """홈 가운데 선의 축 방향 자리(원통 왼쪽 끝에서)"""
    return H / 2 + AMP * wave(th)


TH = np.linspace(0, 2 * np.pi, NTH, endpoint=False)


@lru_cache(None)
def envelope(r):
    """반지름 r 에서 홈 아래 벽·위 벽(축 방향 자리). 핀 둘레(반지름 HG)를 홈 길을 따라 쓸어 낸 넓이의 끝"""
    ac = centre(TH)
    dth = 2 * np.pi / NTH
    lo, hi = ac - HG, ac + HG
    K = int(math.ceil(HG / (r * dth)))
    for k in range(-K, K + 1):
        du = r * k * dth
        if abs(du) >= HG:
            continue
        s = math.sqrt(HG * HG - du * du)
        sh = np.roll(ac, -k)
        lo = np.minimum(lo, sh - s)
        hi = np.maximum(hi, sh + s)
    return lo, hi


RS = [RB - 0.5] + list(np.linspace(RB, R, 9))


def _hf_solid(rs, zb, zt):
    """둘레 NTH × 반지름 len(rs) 격자로 만든 고리(아래 zb, 위 zt) — 물 샐 틈 없는 겉면"""
    M = len(rs)
    c, s = np.cos(TH), np.sin(TH)
    V = []
    for zz in (zt, zb):
        for i in range(NTH):
            for j in range(M):
                V.append((rs[j] * c[i], rs[j] * s[i], zz[i, j]))
    V = np.asarray(V, dtype=np.float32)
    off = NTH * M
    T = lambda i, j: (i % NTH) * M + j  # noqa: E731
    F = []
    for i in range(NTH):
        for j in range(M - 1):
            a, b, cc, d = T(i, j), T(i, j + 1), T(i + 1, j + 1), T(i + 1, j)
            F += [(a, b, cc), (a, cc, d)]
            F += [(a + off, cc + off, b + off), (a + off, d + off, cc + off)]
        for j, sg in ((M - 1, 1), (0, -1)):
            b0, b1, t0, t1 = T(i, j) + off, T(i + 1, j) + off, T(i, j), T(i + 1, j)
            if sg > 0:
                F += [(b0, b1, t1), (b0, t1, t0)]
            else:
                F += [(b0, t1, b1), (b0, t0, t1)]
    return mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=np.asarray(F, dtype=np.uint32)))


def _walls():
    lo = np.stack([envelope(max(r, RB))[0] for r in RS], axis=1)
    hi = np.stack([envelope(max(r, RB))[1] for r in RS], axis=1)
    return lo, hi


def _cyl(r, z0, z1, x=0.0, y=0.0, n=128):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cross(z0, z1):
    return CM.prism(P.cross_hole(), z0, z1)


@lru_cache(None)
def drum_a():
    """아래 조각(조립하면 왼쪽): 바닥 판 + 홈 아래 벽 + 가운데 심(홈 바닥) + 맞춤 돌기 — 한 겉면으로"""
    rs = [2.0, RB - 0.01] + list(np.linspace(RB, R, 9))
    lo = np.stack([envelope(max(r, RB))[0] for r in rs], axis=1)
    lo[:, 0] = lo[:, 1] = H_CORE
    body = _hf_solid(rs, np.zeros_like(lo), lo) + _cyl(1.5, H_CORE - 0.5, H_CORE + 2.0, *KEY, n=32)
    return body - _cross(-1, H + 1)


@lru_cache(None)
def drum_b_placed():
    """위 조각을 조립 자리(아래 조각과 같은 좌표)에 둔 것: 홈 위 벽 + 뚜껑"""
    rs = [2.0, RB + BORE_CL - 0.01] + list(np.linspace(RB + BORE_CL, R, 9))
    hi = np.stack([envelope(max(r, RB))[1] for r in rs], axis=1)
    hi[:, 0] = hi[:, 1] = H_CORE
    body = _hf_solid(rs, hi, np.full_like(hi, H))
    return body - _cross(-1, H + 1) - _cyl(1.75, H_CORE - 1, H + 1, *KEY, n=32)


def drum_b():
    """뽑는 자세: 뒤집어 뚜껑이 바닥"""
    return drum_b_placed().mirror((0, 0, 1)).translate((0, 0, H))


def teardrop(cx, cy, r):
    c = Point(cx, cy).buffer(r, 64)
    return unary_union([c, Point(cx, cy + r * math.sqrt(2))]).convex_hull


def block_profile():
    """토막을 옆에서 본 모양(가로 z, 세로 y): 안내 축 구멍 2개(물방울 꼴)"""
    g = box(-BLK_Z, BLK_Y0, BLK_Z, BLK_Y1).buffer(1.5, 8).intersection(box(-BLK_Z - 2, BLK_Y0, BLK_Z + 2, BLK_Y1))
    for z, y in RODS:
        g = g.difference(teardrop(z, y, ROD_HOLE))
    return g


@lru_cache(None)
def block_solid():
    """뽑는 자세: 바닥 = 토막 아랫면, 위로 = 조립의 위(y). X = 안내 축 방향, Y = z + BLK_Z"""
    prof = affinity.translate(block_profile(), BLK_Z, -BLK_Y0)
    m = CM.prism(prof, 0, BLK_W)    # (p, q, s) → (X=s, Y=p, Z=q)
    m = m.transform([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    return m - _cyl(P.PIN_D / 2, -1, BLK_Y1 - BLK_Y0 + 1, BLK_W / 2, BLK_Z, n=48)


from shapely import affinity  # noqa: E402

PARTS = [
    dict(file="107-drum-a.stl", label="홈 원통 아래 조각(심 달림)", count=1, make=drum_a, probe=None),
    dict(file="107-drum-b.stl", label="홈 원통 위 조각(뚜껑)", count=1, make=drum_b, probe=None),
    dict(file="107-slider-block.stl", label="미끄럼 토막(106 보다 5 mm 낮음)", count=1, make=block_solid, probe=[(BLK_W / 2, BLK_Z)]),
]

GUIDE = dict(
    principle="원통 겉면에 물결 6개짜리 홈이 한 바퀴 이어져 있어요. 원통을 한 바퀴 돌리면 홈 속 핀이 물결을 6번 넘으며 토막이 6번 오가요. 물결 비탈의 가운데는 곧아서 토막이 같은 빠르기로 가고, 꼭대기는 둥글어서 끝에서 부드럽게 되돌아와요.",
    lego=[("frame5x7", 2, "양쪽 받침"), ("axle9", 1, "원통 축"), ("axle8", 2, "안내 축"), ("bush", 6), ("half_bush", 2), ("pin", 1, "따라가는 핀"), ("gear12", 1, "손잡이")],
    steps=[
        "원통 두 조각을 9칸 축(연회색)에 끼워 맞대요. 아래 조각의 작은 돌기가 위 조각의 작은 구멍에 들어가는 방향이 하나뿐이에요. 두 조각 사이 틈이 물결 홈이에요.",
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 32 mm(4칸) 떨어지게 마주 놓아요. 틀마다 윗변 가운데(3번) 구멍이 원통 축 자리, 왼변·오른변의 아래에서 3번째 구멍이 안내 축 자리예요(106 과 같아요).",
        "미끄럼 토막의 윗면 가운데 구멍에 핀(검정)을 반만 꽂아 위로 나오게 해요. 8칸 축(검정) 두 개를 틀 왼변·오른변 3번 구멍 → 토막의 물방울 구멍 → 다른 틀의 같은 구멍으로 꿰고, 바깥 끝마다 부시(연회색)를 끼워요.",
        "원통 축을 틀 윗변 3번 구멍 → 반 부시(노랑) → 원통 → 반 부시 → 다른 틀 윗변 3번 구멍으로 꿰면서, 토막의 핀을 원통 아래쪽 홈에 넣어요. 바깥에 부시와 12이 기어(검정) 손잡이를 달아요.",
        "손잡이를 천천히 한 바퀴 돌리며 토막이 몇 번 오가는지 세어 봐요.",
    ],
    ask=["물결을 12개로 늘리면 한 바퀴에 토막이 몇 번 오갈까요? 그때 비탈은 어떻게 되고, 돌리기는 쉬워질까요 어려워질까요?",
         "106 의 홈(한 바퀴 한 번)과 견주어, 손잡이를 같은 빠르기로 돌릴 때 토막은 어느 쪽이 더 빠를까요?"],
    note="원통 두 조각은 세워서 뽑아요: 아래 조각은 바닥 판이 아래, 위 조각은 뚜껑이 아래. 홈 벽이 위를 보므로 지지대가 필요 없어요. 토막은 106 것보다 5 mm 낮아서(원통이 더 커서) 따로 뽑아요.",
    common=[],
    simplify=["책 그림의 천장 걸이와 둥근 막대 대신, 두 틀에 꿴 안내 축 두 개 위를 토막이 미끄러져요.",
              "책 그림은 막대가 드럼 위에 있지만, 여기서는 토막이 원통 아래에 있고 핀이 위로 들어가요(틀 위에 원통을 올려야 바닥에 닿지 않아서).",
              "책 그림의 물결은 아주 촘촘하고 가팔라서 그대로면 핀이 끼어요. 한 바퀴 6개로 줄이고 오감을 6 mm 로 해 비탈이 45° 를 넘지 않게 했어요(설계표와 같은 생각).",
              "홈 천장이 생기면 지지대 없이 뽑을 수 없어서, 원통을 홈에서 두 조각으로 나눠 뽑아 맞대요. 맞댄 틈이 그대로 홈이 돼요."],
)


# ═════════════ 계산 ═════════════
def slider_x(phi_deg):
    """원통이 phi 도 돌았을 때 토막(핀) 가로 자리(가운데가 0). 핀은 원통 맨 아래 — 원통의 로컬 각 0° 가 phi=0 일 때 맨 아래"""
    th = math.radians(-phi_deg)
    return float(centre(th)) - H / 2


def _pin_margins(phi_deg, r):
    """반지름 r 에서 핀 둘레가 홈 벽과 떨어진 거리(위로 밀 수 있는 양, 아래로 밀 수 있는 양)"""
    lo, hi = envelope(r)
    th0 = (math.radians(-phi_deg)) % (2 * math.pi)
    a0 = float(centre(th0))
    up, dn = 9e9, 9e9
    for t in np.linspace(0, 2 * math.pi, 72, endpoint=False):
        du, da = PIN_R * math.cos(t), PIN_R * math.sin(t)
        th = (th0 + du / r) % (2 * math.pi)
        zl = np.interp(th, TH, lo, period=2 * math.pi)
        zh = np.interp(th, TH, hi, period=2 * math.pi)
        up = min(up, zh - (a0 + da))
        dn = min(dn, (a0 + da) - zl)
    return up, dn


# ═════════════ 그림 ═════════════
def _drum_front(f, phi, xc=0.0):
    """앞에서 본 원통(가로 = 축). 홈은 앞쪽 반만 보인다"""
    cy = DRUM_C[1]
    f.printed(box(xc - H / 2, cy - R, xc + H / 2, cy + R), 0.9)
    lo, hi = envelope(R)
    for arr in (lo, hi):
        seg = []
        for i in range(0, NTH, 4):
            psi = TH[i] + math.radians(phi) - math.pi / 2
            if math.cos(psi) > 0:
                seg.append((xc + arr[i] - H / 2, cy + R * math.sin(psi)))
            elif seg:
                f.polyline(seg, LC.PRINT_STROKE, 1.3)
                seg = []
        if seg:
            f.polyline(seg, LC.PRINT_STROKE, 1.3)
    seg = []
    for i in range(0, NTH, 4):
        psi = TH[i] + math.radians(phi) - math.pi / 2
        if math.cos(psi) > 0:
            seg.append((xc + float(centre(TH[i])) - H / 2, cy + R * math.sin(psi)))
        elif seg:
            f.polyline(seg, C["red"], 0.8, dash="3 2")
            seg = []
    if seg:
        f.polyline(seg, C["red"], 0.8, dash="3 2")


def _front_scene(f, phi, title):
    xb = slider_x(phi)
    for sx in (-1, 1):
        x0 = sx * GAP / 2
        f.lego(box(min(x0, x0 + sx * T), -3.6, max(x0, x0 + sx * T), 51.6), "frame5x7", 0.95)
    for x0 in (-GAP / 2 - T - T, GAP / 2 + T):
        f.lego(box(x0, 16 - 3.6, x0 + T, 16 + 3.6), "bush", 1.0, 0.8)
    axle_side(f, -GAP / 2 - 2 * T, 14.4 + 1.2, 8, "axle8")
    f.lego(box(-GAP / 2 - 2 * T, 16 - 2.4, GAP / 2 + 2 * T, 16 + 2.4), "axle8", 1.0, 0.9)
    f.lego(box(-GAP / 2 - 2 * T, 48 - 2.4, GAP / 2 + 3 * T + 0.6, 48 + 2.4), "axle9", 1.0, 0.9)
    for x0 in (-GAP / 2, GAP / 2 - HB):
        f.lego(box(x0, 48 - 3.0, x0 + HB, 48 + 3.0), "half_bush", 1.0, 0.8)
    f.lego(box(-GAP / 2 - 2 * T, 48 - 3.6, -GAP / 2 - T, 48 + 3.6), "bush", 1.0, 0.8)
    f.lego(box(GAP / 2 + T, 48 - 3.6, GAP / 2 + 2 * T, 48 + 3.6), "bush", 1.0, 0.8)
    f.lego(box(GAP / 2 + 2 * T, 48 - 7.5, GAP / 2 + 3 * T, 48 + 7.5), "gear12", 1.0, 0.9)
    _drum_front(f, phi)
    f.printed(box(xb - BLK_W / 2, BLK_Y0, xb + BLK_W / 2, BLK_Y1), 1.0, "hp2")
    f.lego(box(xb - 2.4, BLK_Y1, xb + 2.4, BLK_Y1 + 8.0), "pin", 1.0, 0.9)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 22, title, "t", px=True)


def _side_scene(f):
    fr, bot, left, right, top = frame(5, 7, -16, 0)
    disc = Point(*DRUM_C).buffer(R, 128)
    f.printed(disc, 0.55)
    f.path(Point(*DRUM_C).buffer(RB, 96), "none", LC.PRINT_STROKE, 0.9, dash="3 2")
    f.printed(block_profile(), 1.0, "hp2")
    f.lego(box(-2.4, BLK_Y1, 2.4, BLK_Y1 + 8.0), "pin", 1.0, 0.9)
    f.lego(fr, "frame5x7", 0.95)
    hole_numbers(f, top, dy=6.0)
    hole_numbers(f, left, dx=-7.5, dy=-1.0)
    hole_numbers(f, right, dx=7.5, dy=-1.0)
    for z, y in RODS:
        f.axle(z, y, 45, key="axle8")
    f.axle(*DRUM_C, 0, key="axle9")


def draw():
    out = []
    # ── 부품 그림 ──
    f = Fig(820, 620)
    f.text(20, 32, "107 물결 홈 드럼 두 조각 + 미끄럼 토막 — 1개씩 뽑기", "h", "start", px=True)
    # 펼친 홈
    f.at(60, 190, 2.2)
    circ = 2 * math.pi * R
    lo, hi = envelope(R)
    u = TH * R
    f.printed(box(0, 0, circ, H), 0.35)
    grv = Polygon(list(zip(u, lo)) + list(zip(u[::-1], hi[::-1])))
    f.path(grv, "#ffffff", LC.PRINT_STROKE, 1.0)
    f.polyline(list(zip(u, centre(TH))), C["red"], 0.9, dash="4 3")
    f.text(circ / 2, -13, f"겉면을 펼친 그림(가로 = 둘레 {circ:.0f} mm, 세로 = 원통 길이 {H})", "s")
    f.text(0, -6, "0°", "s")
    f.text(circ / 2, -6, "180°", "s")
    f.text(circ, -6, "360°", "s")
    f.label(circ * 0.25, float(centre(np.pi / 2)) + HG, circ * 0.25 + 6, H + 12, "홈(물결 6개, 비탈은 곧고 꼭대기는 둥긂)", "start")
    f.dimension(circ + 4, H / 2 - AMP, circ + 4, H / 2 + AMP, f"오감 {2 * AMP:.0f}", (26, 4))
    # 자른 모습
    f.at(200, 430, 3.4)
    secA = unary_union([box(-R, 0, -RB, float(lo[0])), box(-RB, 0, RB, H_CORE), box(RB, 0, R, float(lo[NTH // 2]))])
    secB = unary_union([box(-R, float(hi[0]), -RB - BORE_CL, H), box(RB + BORE_CL, float(hi[NTH // 2]), R, H), box(-R, H_CORE, R, H)])
    cut = box(-P.AX_W / 2, -1, P.AX_W / 2, H + 1)
    f.printed(secA.difference(cut))
    f.printed(secB.difference(cut), 0.45, "hp2", 1.6)
    f.text(0, H + 6, "축을 지나게 자른 모습(세운 자세)", "s")
    f.label(R - 1, float(lo[NTH // 2]) / 2, R + 10, 4, "아래 조각(심 달림)", "start")
    f.label(R - 1, H - 1, R + 10, H + 2, "위 조각(뚜껑)", "start")
    f.label(R - 1, float(lo[NTH // 2]) + HG, R + 10, 15, "홈(두 조각 사이 틈)", "start")
    f.dimension(-R - 3, 0, -R - 3, H, f"{H}", (-14, 4))
    f.dimension(-R, -3, R, -3, f"지름 {2 * R:.0f}", (0, 14))
    # 토막
    f.at(560, 430, 3.0)
    f.printed(block_profile())
    f.line(-2.55, BLK_Y0, -2.55, BLK_Y1, "dim")
    f.line(2.55, BLK_Y0, 2.55, BLK_Y1, "dim")
    f.label(0, BLK_Y1, -8, BLK_Y1 + 16, "핀 구멍 Ø5.1(위아래로 뚫림)", "end")
    f.label(16, 16 + 3.7, 8, BLK_Y1 + 8, "안내 축 구멍(물방울 꼴)", "start")
    f.text(0, BLK_Y0 - 11, f"미끄럼 토막: 옆에서 본 모양, 두께 {BLK_W:.0f}", "s")
    f.dimension(-BLK_Z, BLK_Y0 - 3, BLK_Z, BLK_Y0 - 3, f"{2 * BLK_Z:.0f}", (0, 13))
    notes(f, 548, ["홈 가운데 선(빨간 점선): 물결 하나(60°)마다 6 mm 오르내림. 비탈 가운데는 곧아 같은 빠르기, 꼭대기는 둥글어 부드럽게 되돌아온다.",
                   "아래 조각의 심(가운데 기둥) 겉면이 홈 바닥(지름 32.8)이다. 위 조각은 심에 끼우고 작은 돌기·구멍으로 방향을 맞춘다.",
                   "뽑기: 아래 조각은 바닥 판이 아래, 위 조각은 뚜껑이 아래(둘 다 세워서). 토막은 아랫면이 아래."], x=20)
    out.append(f.save("107-parts.svg", "107 물결 홈 드럼 부품 그림"))

    # ── 조립 그림 ──
    f = Fig(860, 640)
    f.text(20, 32, "107 조립 — 왼쪽: 앞에서 본 모습, 오른쪽: 옆에서 본 모습(틀 정면)", "h", "start", px=True)
    f.at(230, 340, 3.3)
    _front_scene(f, 0, "핀이 물결 맨 왼쪽: 토막이 가장 왼쪽")
    f.line(slider_x(0), 7, slider_x(30), 7, "arr", True, True)
    f.text(0, -11, "한 바퀴에 6번, 6 mm 씩 오감", "s")
    f.label(GAP / 2 + T / 2, 2, 30, -15, "5×7 틀(검정, 세움)", "start")
    f.label(GAP / 2 + 2.5 * T, 48 + 6, 40, 78, "12이 기어 손잡이", "start")
    f.label(-14, 48 + 3, -60, 80, "반 부시(노랑)", "start")
    f.label(-H / 2, 60, -60, 70, "원통(두 조각)", "start")
    f.at(650, 340, 3.3)
    _side_scene(f)
    f.label(0, DRUM_C[1] + R, 12, 78, "원통 축 = 윗변 3번", "start")
    f.label(16, 16, 22, -12, "안내 축 = 오른변 3번", "start")
    f.label(-16, 16, -22, -12, "왼변 3번", "end")
    f.label(0, BLK_Y1 + 6, -34, 36, "핀(위 반쪽이 홈 속)", "end")
    y = notes(f, 490, [
        "앞뒤 차례(손잡이 반대쪽 → 손잡이 쪽): 부시 → 틀 → 반 부시 → 원통(두 조각) → 반 부시 → 틀 → 부시 → 12이 기어. 원통 축은 9칸 축(연회색).",
        "안내 축 8칸 축(검정) 두 개: 틀 → 토막 → 틀, 바깥에 부시. 토막은 두 틀 사이 32 mm 안에서 6 mm 만 오가요.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "원통 아래 조각", "1개", Point(0, 0).buffer(R, 64)), ("print", "원통 위 조각", "1개", Point(0, 0).buffer(R, 64).difference(Point(0, 0).buffer(RB, 64))),
             ("print", "미끄럼 토막", "1개", block_profile())])
    out.append(f.save("107-assembly.svg", "107 물결 홈 드럼 조립 그림"))
    return out


def _slope(r):
    """반지름 r 에서 홈 가운데 선의 가장 가파른 비탈(도)"""
    dcdth = AMP * M_LIN / (np.pi / WAVES)
    return math.degrees(math.atan(dcdth / r))


def check():
    per = 360.0 / WAVES
    lin = [slider_x(per * (0.5 * ROUND / 2) + per / 2 * (1 - ROUND) * k / 10) for k in range(11)]
    steps = [lin[i + 1] - lin[i] for i in range(10)]
    xs = [slider_x(p / 4) for p in range(0, 1440)]
    ups, dns = [], []
    for p in np.arange(0, 360, 1.0):
        for r in (RB + 0.6, (RB + R) / 2, R):
            u_, d_ = _pin_margins(p, r)
            ups.append(u_)
            dns.append(d_)
    lo, hi = _walls()
    ov = (drum_a() ^ drum_b_placed()).volume()
    xmax = max(abs(x) for x in xs)
    prof = block_profile()
    turns = sum(1 for i in range(len(xs)) if xs[i - 1] < 0 <= xs[i])
    play = [u + d for u, d in zip(ups, dns)]
    return [
        ("핀이 늘 홈 안(한 바퀴 1° 마다, 반지름 3곳)", min(min(ups), min(dns)) > 0.1, f"벽까지 가장 가까운 거리 {min(min(ups), min(dns)):.2f} mm"),
        ("축 방향 헐거움", max(play) < 1.0, f"{min(play):.2f}~{max(play):.2f} mm"),
        ("한 바퀴에 6번 오감", turns == WAVES, f"{turns}번, 오감 {max(xs) - min(xs):.2f} mm"),
        ("비탈 가운데는 같은 빠르기", max(steps) - min(steps) < 1e-6, f"{steps[0]:.3f} mm / {per / 2 * (1 - ROUND) / 10:.1f}°"),
        ("홈 비탈(홈 바닥 / 겉면)", _slope(RB) <= 45.0, f"{_slope(RB):.1f}° / {_slope(R):.1f}°"),
        ("두 조각이 겹치지 않음", ov < 1e-3, f"겹친 부피 {ov:.4f} mm³"),
        ("살 두께: 원통 양 끝 판", lo.min() >= 2.0 and H - hi.max() >= 2.0, f"아래 {lo.min():.2f} / 위 {H - hi.max():.2f} mm"),
        ("살 두께: 위 조각 뚜껑", H - H_CORE >= 2.0, f"{H - H_CORE:.1f} mm"),
        ("심이 홈보다 높음", H_CORE > hi.max(), f"심 {H_CORE} > 홈 위 끝 {hi.max():.2f}"),
        ("핀 끝 ~ 홈 바닥", 0.4 <= FACE - 8.0 - RB <= 1.0, f"{FACE - 8.0 - RB:.1f} mm"),
        ("토막 윗면 ~ 원통", FACE - R >= 0.8, f"{FACE - R:.1f} mm"),
        ("토막이 틀에 닿지 않음", GAP / 2 - (xmax + BLK_W / 2) >= 2.0, f"남는 틈 {GAP / 2 - (xmax + BLK_W / 2):.1f} mm"),
        ("살 두께: 토막(물방울 구멍 둘레)", min_wall(prof) >= 2.0 and BLK_Y1 - (16 + ROD_HOLE * math.sqrt(2)) >= 2.0,
         f"{min_wall(prof):.2f} mm, 구멍 꼭지~윗면 {BLK_Y1 - (16 + ROD_HOLE * math.sqrt(2)):.2f} mm"),
        ("원통이 안내 축에 닿지 않음", DRUM_C[1] - R - (16 + 2.4) > 1, f"{DRUM_C[1] - R - 18.4:.1f} mm"),
    ]
