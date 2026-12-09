# 167 끝없는 나선 홈 원통 — 원통 겉면에 한 바퀴로 닫힌 홈(반은 한쪽으로, 반은 반대쪽으로 기운 급한 나선)이 파여 있다.
# 피스톤 막대(레고 긴 축)에 박힌 토막의 핀이 홈 속에 있어, 막대를 밀었다 당기면(왕복) 원통이 한쪽으로만 돈다(크랭크 대신).
# 설계표: docs/mm507-sheets/167.md (홈 가운데 높이 = tri(ψ), 막대 한 왕복에 원통 한 바퀴, 같은 방향)
# 짜임은 106 과 같다(틀·안내 축·토막·두 조각 원통). 다른 점: 홈이 아주 급해서(45° 넘게) 막대를 밀어 원통을 돌릴 수 있고,
# 토막이 피스톤 막대에 십자 구멍으로 박혀 있으며, 양 끝(사점)을 넘기려고 원통 축에 바퀴(플라이휠)를 단다.
# 원통은 세워서 뽑는다. 홈 천장이 생기지 않게 원통을 홈에서 둘로 나눴다(아래 조각 = 홈 아래 벽 + 심, 위 조각 = 홈 위 벽 + 뚜껑).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 167
NAME = "끝없는 나선 홈 원통"

# ── 배치(옆에서 본 5×7 틀 좌표: 가로 z, 세로 y, 왼쪽 아래 구멍이 (-16, 0)) ──
DRUM_C = (0.0, 48.0)            # 단면 설계 좌표의 원통 축(틀에서는 오른변 5번 — 아래 「틀에 놓기」)
ROD_P = (-16.0, 16.0)           # 단면 설계 좌표의 피스톤 막대(틀에서는 왼변 7번, 토막이 십자 구멍으로 박힘)
ROD_G = (16.0, 16.0)            # 단면 설계 좌표의 안내 축(틀에서는 왼변 3번, 토막이 미끄러짐)
GAP = 72.0                      # 두 틀 안쪽 면 사이
HB = 4.0

# ── 원통 ──
R = 16.0
H = GAP - 2 * HB - 0.6          # 63.4
AMP = 26.0                      # 홈 가운데 선 ±26 (오감 52)
ROUND = 0.3                     # 반 바퀴의 가운데 70% 는 곧은 나선, 양 끝 15% 씩 둥글게 되돌기
M_LIN = 2.0 / (1 - ROUND / 2)
PIN_R = 2.4
HG = 2.65                       # 홈 반폭(핀 + 틈 0.25, 106 과 같음)
FACE = 17.0                     # 원통 축 ~ 토막 윗면
RB = FACE - 7.9 - 0.5           # 홈 바닥 반지름 8.6(핀 끝과 0.5)
H_CORE = 61.0
BORE_CL = 0.2
KEY = (6.3, 0.0)
NTH = 1440

# ── 토막 ──
BLK_W = 12.0
BLK_Y0, BLK_Y1 = 16.0 - 2.65 - 2.0, DRUM_C[1] - FACE    # 11.35 ~ 31
BLK_Z = 21.0
ROD_HOLE = 2.65
MU = 0.3                        # PLA 끼리 마찰 계수(어림)


def half_wave(u):
    u = np.clip(u, 0, 1)
    e = ROUND / 2
    a = M_LIN / (2 * e)
    return np.where(u < e, -1 + a * u * u, np.where(u > 1 - e, 1 - a * (1 - u) ** 2, -1 + a * e * e + M_LIN * (u - e)))


def wave(th):
    """한 바퀴에 한 번 오르내리는 닫힌 홈: th=0 에서 −1(아래 끝), π 에서 +1"""
    p = (np.asarray(th) / (2 * np.pi)) % 1.0
    return np.where(p < 0.5, half_wave(2 * p), -half_wave(2 * p - 1))


def centre(th):
    return H / 2 + AMP * wave(th)


TH = np.linspace(0, 2 * np.pi, NTH, endpoint=False)
SLOPE = AMP * M_LIN / math.pi    # 곧은 나선 구간에서 원통 1 rad 에 홈이 축 방향으로 가는 거리(mm)


@lru_cache(None)
def envelope(r):
    """반지름 r 에서 홈 아래 벽·위 벽(축 방향 자리). 핀 둘레(반지름 HG)를 홈 길을 따라 쓸어 낸 넓이의 끝(106 과 같은 셈)"""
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


RS = [RB - 0.5] + list(np.linspace(RB, R, 11))


def _hf_solid(rs, zb, zt):
    M = len(rs)
    c, s = np.cos(TH), np.sin(TH)
    V = []
    for zz in (zt, zb):
        for i in range(NTH):
            for j in range(M):
                V.append((rs[j] * c[i], rs[j] * s[i], zz[i, j]))
    V = np.asarray(V, dtype=np.float32)
    off = NTH * M
    Tt = lambda i, j: (i % NTH) * M + j  # noqa: E731
    F = []
    for i in range(NTH):
        for j in range(M - 1):
            a, b, cc, d = Tt(i, j), Tt(i, j + 1), Tt(i + 1, j + 1), Tt(i + 1, j)
            F += [(a, b, cc), (a, cc, d)]
            F += [(a + off, cc + off, b + off), (a + off, d + off, cc + off)]
        for j, sg in ((M - 1, 1), (0, -1)):
            b0, b1, t0, t1 = Tt(i, j) + off, Tt(i + 1, j) + off, Tt(i, j), Tt(i + 1, j)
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
    rs = [2.0, RB - 0.01] + list(np.linspace(RB, R, 11))
    lo = np.stack([envelope(max(r, RB))[0] for r in rs], axis=1)
    lo[:, 0] = lo[:, 1] = H_CORE
    body = _hf_solid(rs, np.zeros_like(lo), lo) + _cyl(1.5, H_CORE - 0.5, H_CORE + 1.6, *KEY, n=32)
    return body - _cross(-1, H + 1)


@lru_cache(None)
def drum_b_placed():
    rs = [2.0, RB + BORE_CL - 0.01] + list(np.linspace(RB + BORE_CL, R, 11))
    hi = np.stack([envelope(max(r, RB))[1] for r in rs], axis=1)
    hi[:, 0] = hi[:, 1] = H_CORE
    body = _hf_solid(rs, hi, np.full_like(hi, H))
    return body - _cross(-1, H + 1) - _cyl(1.75, H_CORE - 1, H + 1, *KEY, n=32)


def drum_b():
    return drum_b_placed().mirror((0, 0, 1)).translate((0, 0, H))


def teardrop(cx, cy, r):
    c = Point(cx, cy).buffer(r, 64)
    return unary_union([c, Point(cx, cy + r * math.sqrt(2))]).convex_hull


def block_profile():
    """토막 옆모습: 왼쪽 = 피스톤 막대 십자 구멍(45° 돌려 지붕이 비탈), 오른쪽 = 안내 축 구멍(물방울 꼴)"""
    g = box(-BLK_Z, BLK_Y0, BLK_Z, BLK_Y1).buffer(1.5, 8).intersection(box(-BLK_Z - 2, BLK_Y0, BLK_Z + 2, BLK_Y1))
    g = g.difference(CM.cross_45(*ROD_P))
    return g.difference(teardrop(*ROD_G, ROD_HOLE))


@lru_cache(None)
def block_solid():
    prof = affinity.translate(block_profile(), BLK_Z, -BLK_Y0)
    m = CM.prism(prof, 0, BLK_W)
    m = m.transform([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    return m - _cyl(P.PIN_D / 2, -1, BLK_Y1 - BLK_Y0 + 1, BLK_W / 2, BLK_Z, n=48)


from shapely import affinity  # noqa: E402
import holes as HL  # noqa: E402

# ═════════════ 틀에 놓기(틀 구멍 방향) ═════════════
# 위의 DRUM_C·ROD_P·ROD_G·BLK_* 는 「단면 설계 좌표」(원통이 위, 토막이 아래)다. 그런데 세운 5×7 틀(짧은 변이 아래)에서 틀 면을
# 앞뒤로 뚫고 지나는 구멍은 긴 변(왼변·오른변) 1·3·5·7번뿐이고, 윗변 3번은 위아래로 뚫린 옆 구멍이라 원통 축을 꽂을 수 없다.
# 그래서 단면 전체를 원통 축 둘레로 시계 방향 90° 돌려 놓는다(106 과 같음) → 원통 축 = 오른변 5번,
# 피스톤 막대 = 왼변 7번, 안내 축 = 왼변 3번. 토막은 원통 앞쪽에 서고 핀이 옆으로(뒤로) 홈에 들어간다. 부품 모양·거리는 그대로다.
FR_T = 8.0                      # 틀 두께(LDraw 20 LDU)
DRUM_AT = (16.0, 32.0)          # 원통 축 = 오른변 5번 (옆에서 본 틀 좌표: 가로 z, 세로 y, 왼쪽 아래 구멍 (-16, 0))
FLOOR_Y = -4.0                  # 틀 밑변 = 책상
WHEEL_R = 28.0                  # 작은 바퀴(플라이휠) 반지름


def to_fr(p):
    """단면 설계 좌표 (z, y) → 틀 좌표 (z, y)"""
    return (DRUM_AT[0] + (p[1] - DRUM_C[1]), DRUM_AT[1] - (p[0] - DRUM_C[0]))


def fr_geom(g):
    """단면 설계 평면 모양 → 틀 좌표"""
    return affinity.translate(affinity.rotate(g, -90, origin=DRUM_C), DRUM_AT[0] - DRUM_C[0], DRUM_AT[1] - DRUM_C[1])


# 입체 좌표: X = 축 방향(플라이휠 쪽 +), Y = 틀 가로 z(앞 −), Z = 틀 세로 y(위 +).
FX = GAP / 2 + FR_T / 2
FRAMES = [HL.Frame("frame5x7", at=(s * FX, -16.0, 0.0), i="+y", j="+z") for s in (-1, 1)]   # 왼쪽 틀(−x)·오른쪽 틀(+x, 플라이휠 쪽)
FRAME_NAMES = ("왼쪽 틀", "오른쪽 틀")
ROD_P_AT, ROD_G_AT = to_fr(ROD_P), to_fr(ROD_G)   # 피스톤 막대 = 왼변 7번, 안내 축 = 왼변 3번
XI, XO = GAP / 2, GAP / 2 + FR_T
AX_GUIDE = (-XO - HB, XO + HB)                    # 12칸 축(96): 반 부시 → 틀 → 토막 → 틀 → 반 부시
WHEEL_X = (XO + 1.0, XO + 15.0)                   # 작은 바퀴(폭 14) — 오른쪽 틀 바깥
AX_DRUM = (-XO - 8.0, -XO - 8.0 + 256.0)          # 32칸 축: 앞 부시부터, 남는 길이는 플라이휠 바깥으로


def p3(x, p):
    return (float(x), float(p[0]), float(p[1]))


def to3(m):
    """단면 설계 입체(x, z, y) → 입체 좌표(틀에 놓인 자리)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], (0.0, DRUM_AT[0] - DRUM_C[1], DRUM_AT[1] + DRUM_C[0])))


def drum_pose(m, phi=0.0):
    m = m.rotate((0, 0, phi)).transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], (-H / 2, DRUM_C[0], DRUM_C[1])))
    return to3(m)


def drum_a_at(phi=0.0):
    return drum_pose(drum_a(), phi)


def drum_b_at(phi=0.0):
    return drum_pose(drum_b_placed(), phi)


def block_at(phi=0.0):
    return to3(block_solid().translate((block_z(phi) - BLK_W / 2, -BLK_Z, BLK_Y0)))


def pin_center(phi=0.0):
    """핀(16 mm): 7.9 mm 가 토막 밖(홈 속)으로 나옴"""
    return p3(block_z(phi), to_fr((DRUM_C[0], BLK_Y1 + 7.9 - 8.0)))


def inserts(F):
    x = F.at[0]
    return [("원통 축(32칸)", p3(x, DRUM_AT), "x"), ("피스톤 막대(32칸)", p3(x, ROD_P_AT), "x"), ("안내 축(12칸)", p3(x, ROD_G_AT), "x")]


def _cyl3(c, d, a0, a1, r, r_in=0.0, n=48):
    m = mf.Manifold.cylinder(a1 - a0, r, r, n)
    if r_in > 0:
        m = m - mf.Manifold.cylinder(a1 - a0, r_in, r_in, 32)
    m = m.translate((0, 0, a0))
    M = {"z": [[1, 0, 0], [0, 1, 0], [0, 0, 1]], "x": [[0, 0, 1], [1, 0, 0], [0, 1, 0]], "y": [[0, 1, 0], [0, 0, 1], [1, 0, 0]]}[d]
    m = m.transform(CM.mat(M))
    p = list(c)
    p["xyz".index(d)] = 0.0
    return m.translate(tuple(p))


def _box3(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def frame_solid(F):
    """세운 5×7 틀(64179) — 구멍은 holes.py 의 실제 방향대로만 뚫는다"""
    x = F.at[0]
    m = _box3(x - 4, x + 4, -20, 20, -4, 52) - _box3(x - 5, x + 5, -12, 12, 4, 44)
    for i in range(F.nx):
        for j in range(F.ny):
            d = F.dir(i, j)
            if d:
                c = F.xyz(i, j)
                k = "xyz".index(d)
                m = m - _cyl3(c, d, c[k] - 5, c[k] + 5, 2.45)
    return m


R_RING = {"bush": 3.6, "half_bush": 3.6, "wheel_small": WHEEL_R}


@lru_cache(None)
def lego_solids():
    out = [(n, frame_solid(F)) for n, F in zip(FRAME_NAMES, FRAMES)]
    g = p3(0, ROD_G_AT)
    out.append(("안내 축", _cyl3(g, "x", *AX_GUIDE, 2.4)))
    for a0 in (-XO - HB, XO):
        out.append((f"안내 축 반 부시 x{a0:.0f}", _cyl3(g, "x", a0, a0 + HB, R_RING["half_bush"], 2.45)))
    c = p3(0, DRUM_AT)
    out.append(("원통 축", _cyl3(c, "x", *AX_DRUM, 2.4)))
    for key, a0, a1 in (("bush", -XO - 8, -XO), ("half_bush", -XI, -XI + HB), ("half_bush", XI - HB, XI),
                        ("wheel_small", *WHEEL_X), ("bush", WHEEL_X[1], WHEEL_X[1] + 8)):
        out.append((f"원통 축 {key} x{a0:.0f}", _cyl3(c, "x", a0, a1, R_RING[key], 2.45)))
    return out


def overlaps(phi=0.0):
    xb = block_z(phi)
    pc = pin_center(phi)
    sol = lego_solids() + [("피스톤 막대", _cyl3(p3(0, ROD_P_AT), "x", xb - 128, xb + 128, 2.4)),
                           ("핀", _cyl3(pc, "y", pc[1] - 8, pc[1] + 8, 2.4)),
                           ("원통 아래 조각", drum_a_at(phi)), ("원통 위 조각", drum_b_at(phi)), ("피스톤 토막", block_at(phi))]
    allowed = {("원통 축", "원통 아래 조각"), ("원통 축", "원통 위 조각"), ("피스톤 막대", "피스톤 토막")}   # 축이 제 십자 구멍에 들어간 것
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in allowed or (b, a) in allowed:
                continue
            v = (ma ^ mb).volume()
            worst = max(worst, v)
            if v > 0.05:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, len(sol)


PARTS = [
    dict(file="167-drum-a.stl", label="나선 홈 원통 아래 조각(심 달림)", count=1, make=drum_a, probe=None),
    dict(file="167-drum-b.stl", label="나선 홈 원통 위 조각(뚜껑)", count=1, make=drum_b, probe=None),
    dict(file="167-piston-block.stl", label="피스톤 토막(십자 구멍·물방울 구멍)", count=1, make=block_solid, probe=[(BLK_W / 2, BLK_Z)]),
]

GUIDE = dict(
    principle="원통의 홈은 한 바퀴로 닫혀 있고, 반 바퀴는 한쪽으로, 반 바퀴는 반대쪽으로 급하게 기운 나선이에요. 피스톤 막대를 밀면 핀이 홈 벽을 비스듬히 밀어 원통이 돌고, "
              "끝에 가면 홈이 되돌아 나오므로 막대를 당길 때도 원통은 같은 쪽으로 계속 돌아요. 막대 한 번 왕복에 원통이 한 바퀴 돌아요. 증기 기관에서 크랭크 대신 쓰였어요.",
    lego=[("frame5x7", 2, "양쪽 받침"), ("axle_long", 2, "원통 축·피스톤 막대"), ("axle12", 1, "안내 축"), ("half_bush", 4), ("bush", 2),
          ("pin", 1, "따라가는 핀"), ("wheel_small", 1, "플라이휠")],
    steps=[
        "원통 두 조각을 32칸 축(검정)에 끼워 맞대요. 아래 조각의 작은 돌기가 위 조각의 작은 구멍에 들어가는 방향이 하나뿐이에요. 두 조각 사이 틈이 나선 홈이에요.",
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 72 mm(9칸) 떨어지게 마주 놓아요. 긴 변 구멍은 아래에서부터 1~7번이에요. 틀 면을 앞뒤로 뚫고 지나는 구멍은 긴 변 1·3·5·7번뿐이에요(짧은 변 2·3·4번은 위아래로 뚫린 옆 구멍). 앞쪽 긴 변(왼변) 7번 = 피스톤 막대, 왼변 3번 = 안내 축, 뒤쪽 긴 변(오른변) 5번 = 원통 축이에요.",
        "토막의 핀 구멍에 핀(검정)을 반만 꽂아요. 다른 32칸 축(피스톤 막대)을 왼쪽 틀 왼변 7번 → 토막의 십자 구멍 → 오른쪽 틀 왼변 7번으로, 12칸 축(빨강)을 왼변 3번 → 토막의 물방울 구멍 → 왼변 3번으로 꿰고, 12칸 축 양 끝에 반 부시를 끼워요. 핀이 뒤(원통 쪽)를 보게 해요.",
        "원통 축을 왼쪽 틀 오른변 5번 → 반 부시 → 원통 → 반 부시 → 오른쪽 틀 오른변 5번으로 꿰면서 핀을 원통 앞쪽 홈에 넣어요. 왼쪽 틀 바깥에 부시, 오른쪽 틀 바깥에 작은 바퀴(플라이휠)와 부시를 끼워요.",
        "플라이휠을 손으로 한 번 돌려 움직임을 본 뒤, 피스톤 막대를 앞뒤로 밀고 당겨 원통이 한쪽으로 계속 도는지 봐요. 끝에서는 플라이휠이 넘겨 줘요.",
    ],
    ask=["피스톤 막대를 한 번 밀고 당기면 원통은 몇 바퀴 돌까요? 당길 때 원통은 어느 쪽으로 돌까요?",
         "106 의 홈(완만한 홈)이었다면 막대를 밀어서 원통을 돌릴 수 있을까요? 왜 이 원통의 홈은 이렇게 급할까요?"],
    note="원통 두 조각은 세워서 뽑아요: 아래 조각은 바닥 판이 아래(높이 63 mm), 위 조각은 뚜껑이 아래. 두 조각 모두 홈 벽이 위를 보므로 지지대가 필요 없어요. 토막은 아랫면을 바닥에 놓고 뽑아요(십자 구멍은 45° 돌려 지붕이 비탈).",
    simplify=["판화의 세운 원통·옆 막대 대신, 106 처럼 두 틀 사이에 원통을 눕히고 앞에 선 토막의 핀이 옆으로 홈에 들어가요(세운 틀에서 앞뒤로 뚫린 구멍이 긴 변에만 있어서).",
              "판화의 막대 스터드(네모 덩이) 대신 레고 핀이 홈 속을 미끄러져요.",
              "홈 양 끝(사점)에서 막대 힘으로는 원통을 돌릴 수 없어서, 원통 축에 작은 바퀴를 플라이휠로 달았어요(크랭크와 같아요). 끝은 조금 둥글게 이어 핀이 부드럽게 되돌게 했어요.",
              "막대 행정을 52 mm 로 키워 홈 기울기를 45° 넘게 했어요. 그래야 막대를 밀어 원통을 돌릴 수 있어요."],
)


# ═════════════ 계산 ═════════════
def block_z(phi_deg):
    th = math.radians(-phi_deg)
    return float(centre(th)) - H / 2


def _pin_margins(phi_deg, r):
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


def helix_deg(r):
    return math.degrees(math.atan(SLOPE / r))


def push_eff(r):
    """막대로 밀어 원통을 돌릴 때 효율(곧은 나선 구간, 둥근 핀이 곧은 벽을 밂)"""
    lam = math.atan(SLOPE / r)
    phi = math.atan(MU)
    return math.tan(lam - phi) / math.tan(lam)


# ═════════════ 그림 ═════════════
def _drum_front(f, phi, xc=0.0):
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


def _front_scene(f, phi, title):
    xb = block_z(phi)
    for sx in (-1, 1):
        x0 = sx * GAP / 2
        f.lego(box(min(x0, x0 + sx * T), 12.4, max(x0, x0 + sx * T), 51.6), "frame5x7", 0.95)   # 위에서 본 틀(앞 = 아래)
    f.lego(box(-GAP / 2 - T - 4, 16 - 2.4, GAP / 2 + T + 4, 16 + 2.4), "axle12", 1.0, 0.9)
    f.lego(box(-GAP / 2 - T - 30 + xb, 16 - 2.6, GAP / 2 + T + 30 + xb, 16 + 2.6), "axle_long", 0.55, 0.6, dash="4 3")
    f.lego(box(-GAP / 2 - T - 8, 48 - 2.4, GAP / 2 + T + 30, 48 + 2.4), "axle_long", 1.0, 0.9)
    for x0 in (-GAP / 2, GAP / 2 - HB):
        f.lego(box(x0, 48 - 3.0, x0 + HB, 48 + 3.0), "half_bush", 1.0, 0.8)
    f.lego(box(-GAP / 2 - T - 8, 48 - 3.6, -GAP / 2 - T, 48 + 3.6), "bush", 1.0, 0.8)
    f.lego(box(GAP / 2 + T + 1, 48 - 28, GAP / 2 + T + 15, 48 + 28), "wheel_small", 1.0, 0.9)
    f.lego(box(GAP / 2 + T + 15, 48 - 3.6, GAP / 2 + T + 23, 48 + 3.6), "bush", 1.0, 0.8)
    _drum_front(f, phi)
    f.printed(box(xb - BLK_W / 2, BLK_Y0, xb + BLK_W / 2, BLK_Y1), 1.0, "hp2")
    f.lego(box(xb - 2.4, BLK_Y1, xb + 2.4, BLK_Y1 + 7.9), "pin", 1.0, 0.9)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 14, title, "s", px=True)


def _side_scene(f):
    """오른쪽 틀을 바깥에서 본 모습(가로 = 틀 z, 앞이 왼쪽). 원통·토막은 틀 사이에 있어 틀 뒤로 비치고, 플라이휠은 점선"""
    fr, bot, left, right, top = frame(5, 7, -16, 0)
    f.lego(Point(*DRUM_AT).buffer(WHEEL_R, 96), "wheel_small", 0.25, 0.8, dash="4 3")
    f.printed(Point(*DRUM_AT).buffer(R, 128), 0.55)
    f.path(Point(*DRUM_AT).buffer(RB, 96), "none", LC.PRINT_STROKE, 0.9, dash="3 2")
    f.printed(fr_geom(block_profile()), 1.0, "hp2")
    f.lego(fr_geom(box(-2.4, BLK_Y1, 2.4, BLK_Y1 + 7.9)), "pin", 1.0, 0.9)
    f.lego(fr, "frame5x7", 0.95)
    hole_numbers(f, top, dy=6.0)
    hole_numbers(f, left, dx=-7.5, dy=-1.0)
    hole_numbers(f, right, dx=7.5, dy=-1.0)
    f.axle(*ROD_P_AT, 0, key="axle_long")
    f.axle(*ROD_G_AT, 45, key="axle12")
    f.axle(*DRUM_AT, 0, key="axle_long")


def draw():
    out = []
    f = Fig(840, 640)
    f.text(20, 32, "167 끝없는 나선 홈 원통 두 조각 + 피스톤 토막 — 1개씩 뽑기", "h", "start", px=True)
    f.at(70, 250, 2.4)
    circ = 2 * math.pi * R
    lo, hi = envelope(R)
    u = TH * R
    f.printed(box(0, 0, circ, H), 0.35)
    grv = Polygon(list(zip(u, lo)) + list(zip(u[::-1], hi[::-1])))
    f.path(grv, "#ffffff", LC.PRINT_STROKE, 1.0)
    f.polyline(list(zip(u, centre(TH))), C["red"], 0.9, dash="4 3")
    f.text(circ / 2, -12, f"겉면을 펼친 그림(가로 = 둘레 {circ:.0f} mm, 세로 = 원통 길이 {H:.1f}): 닫힌 홈 한 바퀴", "s")
    for a_, s_ in ((0, "0°"), (0.5, "180°"), (1, "360°")):
        f.text(circ * a_, -6, s_, "s")
    f.dimension(circ + 4, H / 2 - AMP, circ + 4, H / 2 + AMP, f"오감 {2 * AMP:.0f}", (26, 4))
    f.label(circ * 0.25 + 3, float(centre(np.pi / 2)), circ + 22, H * 0.25, f"곧은 나선: 겉면에서 {helix_deg(R):.0f}°", "start")
    f.text(circ + 24, H * 0.25 - 8, "(급해서 막대로 밀면 돌아요)", "s", "start")
    f.label(circ * 0.5, H / 2 + AMP + HG, circ + 22, H * 0.85, "끝은 둥글게 되돌아요", "start")
    f.at(640, 480, 2.4)
    secA = unary_union([box(-R, 0, -RB, float(lo[NTH // 2])), box(-RB, 0, RB, H_CORE), box(RB, 0, R, float(lo[0]))])
    secB = unary_union([box(-R, float(hi[NTH // 2]), -RB - BORE_CL, H), box(RB + BORE_CL, float(hi[0]), R, H), box(-R, H_CORE, R, H)])
    cut = box(-P.AX_W / 2, -1, P.AX_W / 2, H + 1)
    f.printed(secA.difference(cut))
    f.printed(secB.difference(cut), 0.45, "hp2", 1.6)
    f.text(0, -16, "축을 지나게 자른 모습(세운 자세)", "s")
    f.label(R - 1, 4, R + 8, 2, "아래 조각(심 달림)", "start")
    f.label(R - 1, H - 1, R + 8, H + 3, "위 조각(뚜껑)", "start")
    f.dimension(-R - 3, 0, -R - 3, H, f"{H:.1f}", (-16, 4))
    f.dimension(-R, -3, R, -3, f"지름 {2 * R:.0f}", (0, 14))
    f.at(260, 480, 3.0)
    f.printed(block_profile())
    f.line(-2.55, BLK_Y0, -2.55, BLK_Y1, "dim")
    f.line(2.55, BLK_Y0, 2.55, BLK_Y1, "dim")
    f.label(0, BLK_Y1, 8, BLK_Y1 + 10, "핀 구멍 Ø5.1(위아래로 뚫림)", "start")
    f.label(-16, 16 - 3.6, -20, 2, "십자 구멍(피스톤 막대)", "end")
    f.label(16, 16 - 3.0, 20, 2, "물방울 구멍(안내 축)", "start")
    f.text(0, BLK_Y0 - 13, f"피스톤 토막: 옆모습, 두께 {BLK_W:.0f}", "s")
    notes(f, 590, [f"곧은 나선 구간: 원통 1° 에 홈이 {SLOPE * math.pi / 180:.2f} mm 축 방향으로 감 → 겉면 {helix_deg(R):.0f}°, 홈 가운데 깊이 {helix_deg((R + RB) / 2):.0f}° (45° 넘어야 밀어서 돌아요).",
                   "뽑기: 원통 아래 조각은 바닥 판이 아래, 위 조각은 뚜껑이 아래(세워서). 토막은 아랫면이 아래."], x=20)
    out.append(f.save("167-parts.svg", "167 끝없는 나선 홈 원통 부품 그림"))

    f = Fig(900, 720)
    f.text(20, 32, "167 조립 — 위: 위에서 본 모습(아래쪽이 앞, 원통 반 바퀴 차이 두 자세), 아래: 옆에서 본 모습", "h", "start", px=True)
    f.at(250, 280, 2.3)
    _front_scene(f, 0, "핀이 홈 맨 왼쪽: 막대가 가장 왼쪽")
    f.label(GAP / 2 + T + 8, 48 + 28, GAP / 2 + 26, 80, "플라이휠(작은 바퀴)", "start")
    f.label(-GAP / 2 - T - 24, 16, -GAP / 2 - T - 30, 74, "피스톤 막대(밀고 당김)", "start")
    f.at(650, 280, 2.3)
    _front_scene(f, 180, "반 바퀴 뒤: 막대가 52 mm 오른쪽으로")
    f.line(block_z(0), 4, block_z(180), 4, "arr", False, True)
    f.text(20, 400, "옆에서 본 모습(틀 정면, 앞이 왼쪽) — 오른변 5번 = 원통 축, 왼변 7번 = 피스톤 막대, 왼변 3번 = 안내 축", "t", "start", px=True)
    f.at(280, 640, 3.0)
    _side_scene(f)
    f.label(DRUM_AT[0] + 2, DRUM_AT[1] + 2, 50, 70, "원통 축 = 오른변 5번", "start")
    f.label(-16, 48, -34, 64, "피스톤 막대 = 왼변 7번", "end")
    f.label(-16, 16, -34, 6, "안내 축 = 왼변 3번", "end")
    f.label(*to_fr((0, BLK_Y1 + 5)), 50, 6, "핀(뒤 반쪽이 홈 속)", "start")
    y = notes(f, 670, ["원통 축 차례: 부시 → 왼쪽 틀 → 반 부시 → 원통(두 조각) → 반 부시 → 오른쪽 틀 → 작은 바퀴(플라이휠) → 부시.",
                       "피스톤 막대(32칸)는 토막의 십자 구멍에 박혀 함께 오가요. 안내 축(12칸)은 토막의 물방울 구멍을 지나요."])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "원통 아래 조각", "1개", Point(0, 0).buffer(R, 64)), ("print", "원통 위 조각", "1개", Point(0, 0).buffer(R, 64).difference(Point(0, 0).buffer(RB, 64))),
             ("print", "피스톤 토막", "1개", block_profile())])
    out.append(f.save("167-assembly.svg", "167 끝없는 나선 홈 원통 조립 그림"))
    return out


def check():
    zs = [block_z(p) for p in range(0, 361, 2)]
    ups, dns = [], []
    for p in range(0, 360, 2):
        for r in (RB + 0.6, (RB + R) / 2, R):
            u_, d_ = _pin_margins(p, r)
            ups.append(u_)
            dns.append(d_)
    # 끝(사점) 부근: 0° 와 180° 둘레를 0.5° 마다 따로 본다
    end_m = []
    for c in (0.0, 180.0):
        for k in range(-60, 61):
            for r in (RB + 0.6, R):
                end_m.append(min(_pin_margins(c + 0.5 * k, r)))
    lo, hi = _walls()
    ov = (drum_a() ^ drum_b_placed()).volume()
    # 한 바퀴 동안 막대가 한 번만 왕복하는가(방향이 두 번만 바뀜)
    zc = [block_z(p + 0.5) for p in range(0, 360)]          # 한 바퀴를 고리로(끝점 피함)
    d = np.diff(zc + zc[:1])
    sg = np.sign(d[np.abs(d) > 1e-9])
    turns = int(np.sum(sg != np.roll(sg, 1)))
    dead = ROUND / 2 * 180
    prof = block_profile()
    xmax = max(abs(z) for z in zs)
    fly_gap = min(math.hypot(DRUM_AT[0] - q[0], DRUM_AT[1] - q[1]) for q in (ROD_P_AT, ROD_G_AT)) - WHEEL_R - 3.6
    bad_ov, worst, nsol = [], 0.0, 0
    for ph in (0.0, 90.0, 180.0):
        b_, w_, nsol = overlaps(ph)
        bad_ov += b_
        worst = max(worst, w_)
    blk_low = fr_geom(prof).bounds[1]
    return [
        ("막대 한 왕복 = 원통 한 바퀴(방향 바뀜 2번)", turns == 2 and abs(max(zs) - min(zs) - 2 * AMP) < 0.01, f"오감 {max(zs) - min(zs):.1f} mm, 방향 바뀜 {turns}번"),
        ("밀어서 돌릴 수 있음: 홈 기울기 45° 넘음(핀이 닿는 반지름 전부)", helix_deg(R) > 45, f"겉면 {helix_deg(R):.1f}°, 가운데 {helix_deg((R + RB) / 2):.1f}°, 바닥 {helix_deg(RB + 0.5):.1f}°"),
        ("밀어서 돌릴 때 효율(마찰 0.3)", push_eff((R + RB) / 2) > 0.4, f"홈 가운데 깊이 {push_eff((R + RB) / 2):.2f}, 겉면 {push_eff(R):.2f} (106 의 홈이면 {math.degrees(math.atan(12 * 2 / math.pi / 19)):.0f}° 라 밀어도 안 돎)"),
        ("곧은 나선: 원통 1° 에 막대가 가는 거리(같은 빠르기)", True, f"{SLOPE * math.pi / 180:.3f} mm/°"),
        ("핀이 늘 홈 안(2° 마다, 반지름 3곳)", min(min(ups), min(dns)) > 0.1, f"벽까지 가장 가까운 거리 {min(min(ups), min(dns)):.2f} mm"),
        ("끝(사점 ±30°)에서 핀이 걸리지 않고 되돌아감(0.5° 마다)", min(end_m) > 0.1, f"벽까지 가장 가까운 거리 {min(end_m):.2f} mm, 둥근 되돌이 구간 ±{dead:.0f}° 는 플라이휠이 넘김"),
        ("헐거움: 홈에 수직으로는 0.5(106 과 같음), 축 방향으로는 기울기만큼 큼", max(u + d_ for u, d_ in zip(ups, dns)) < 2 * (HG - PIN_R) / math.cos(math.radians(helix_deg(RB + 0.6))) + 0.05,
         f"축 방향 {min(u + d_ for u, d_ in zip(ups, dns)):.2f}~{max(u + d_ for u, d_ in zip(ups, dns)):.2f} mm (0.5 ÷ cos {helix_deg(RB + 0.6):.0f}° = {2 * (HG - PIN_R) / math.cos(math.radians(helix_deg(RB + 0.6))):.2f})"),
        ("두 조각이 겹치지 않음", ov < 1e-3, f"겹친 부피 {ov:.4f} mm³"),
        ("살 두께: 원통 양 끝 판", lo.min() >= 2.0 and H - hi.max() >= 2.0, f"아래 {lo.min():.2f} / 위 {H - hi.max():.2f} mm"),
        ("살 두께: 위 조각 뚜껑", H - H_CORE >= 2.0, f"{H - H_CORE:.1f} mm"),
        ("심이 홈보다 높음", H_CORE > hi.max(), f"심 {H_CORE} > 홈 위 끝 {hi.max():.2f}"),
        ("살 두께: 심의 십자 구멍 둘레 / 맞춤 구멍 ~ 십자 구멍", RB - 2.75 >= 2.0 and KEY[0] - 1.75 - 2.45 >= 2.0, f"{RB - 2.75:.2f} / {KEY[0] - 1.75 - 2.45:.2f} mm"),
        ("핀 끝 ~ 홈 바닥", 0.4 <= FACE - 7.9 - RB <= 1.0, f"{FACE - 7.9 - RB:.1f} mm"),
        ("토막 원통 쪽 면 ~ 원통", FACE - R >= 0.8, f"{FACE - R:.1f} mm"),
        ("토막이 틀에 닿지 않음(오감 끝)", GAP / 2 - (xmax + BLK_W / 2) >= 2.0, f"남는 틈 {GAP / 2 - (xmax + BLK_W / 2):.1f} mm"),
        ("살 두께: 토막(구멍 둘레)", min_wall(prof) >= 2.0, f"{min_wall(prof):.2f} mm"),
        ("플라이휠(Ø56)이 안내 축 반 부시·막대와 닿지 않음", fly_gap >= 1.0, f"{fly_gap:.1f} mm"),
        ("원통이 두 틀 사이에 들어감", GAP - 2 * HB - H >= 0.4, f"남는 틈 {GAP - 2 * HB - H:.1f} mm"),
        ("원통·플라이휠이 책상에 닿지 않음", DRUM_AT[1] - WHEEL_R - FLOOR_Y > 1, f"플라이휠 아래 끝 y {DRUM_AT[1] - WHEEL_R:.0f} (책상 {FLOOR_Y:.0f})"),
        *[F.check_row(inserts(F), f"{n}: 축은 틀 면을 앞뒤로 뚫은 구멍에만") for n, F in zip(FRAME_NAMES, FRAMES)],
        ("틀·축·부시·반 부시·바퀴·핀·원통·토막끼리 겹치지 않음(세 자세)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("토막이 책상에 닿지 않음", blk_low - FLOOR_Y > 1, f"토막 아래 끝 y {blk_low:.1f} (책상 {FLOOR_Y:.0f})"),
    ]
