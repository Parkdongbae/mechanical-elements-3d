# 234 버지 탈진기 — 왕관 모양 바퀴(크라운 휠, 테 위에 톱날 이 13개)를 가로지르는 막대(스핀들)에 깃발 같은 팔레트 두 개가
# 100° 벌어져 붙어 있다. 바퀴 지름 양 끝의 이는 서로 반대로 움직이므로, 스핀들이 흔들릴 때마다 두 팔레트가 번갈아 이를 막고 놓아
# 바퀴가 한 칸씩 끊어지며 돈다. 이가 홀수라 한쪽 팔레트가 이에 닿을 때 다른 쪽은 이 사이에 온다. 놓은 직후 다른 팔레트에 걸린 이는
# 스핀들이 끝까지 가는 동안 조금 뒤로 밀린다(되밀림 — 버지의 특징).
# 설계표: docs/mm507-sheets/234.md (이 13, 팔레트 ±50°, 스핀들 ±40°, 흔드는 것은 판화에 없음 → 여기서는 레고 진자)
# 받침: 7×11 틀을 책상에 눕히고(진자 쪽 짧은 변 = 아랫변(앞)이 책상 끝) 7칸 빔 세 개를 가로로 얹는다. 바퀴 축은 가운데 빔 4번(세로),
#   출력 받침 기둥 두 개를 앞·뒤 빔에 핀으로 세우고 그 위에 12칸 축(스핀들)을 앞뒤로 걸친다. 진자는 스핀들 앞끝(책상 밖)에 달려 아래로 늘어진다.
# 틀 구멍(holes.py): 눕힌 7×11 틀은 네 변 홀수 번만 위아래로 뚫려 있다. 그래서 가로 빔 세 개는 왼변·오른변 1번·5번·9번(위아래 구멍)에
#   핀으로 꽂는다(앞 빔은 아랫변 위에 겹침). 뒤 빔 오른쪽 끝(오른변 9번)만 3칸 핀이라 빔 위로 나와 고무줄을 건다.
# 입체 좌표(틀 좌표 mm): x 오른쪽, y 뒤(앞 = −y), z 위, 틀 윗면 z 0(책상 z −8). 아래의 Z_… 높이는 책상에서 잰 값(입체 z = 높이 − 8).
# 계산(설계표처럼): 팔레트가 있는 두 자리에서, 스핀들에 수직인 면(가로 x, 높이 z)에 테 위의 이를 펼쳐 놓고
#   스핀들 각 σ(t) = 40°·sin(πt), 바퀴 각은 매 순간 「팔레트에 닿을 때까지 돈 각」(밀리면 뒤로)을 다각형 겹침으로 구한다(테 안쪽~바깥 반지름 여러 개).
import math
from functools import lru_cache

import manifold3d as mf
import shapely

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 234
NAME = "버지 탈진기"

# ── 크라운 휠(바퀴 좌표: 가운데 원점, z 는 바퀴 바닥에서 위로) ──
Z = 13
PITCH = 360.0 / Z       # 27.69°
R_IN, R_OUT = 21.0, 25.0
R_MID = (R_IN + R_OUT) / 2
DISC_T = 3.0            # 원판 두께
RIM_H = 4.0             # 테 높이(원판 위)
H_T = 6.5               # 이 높이(테 위)
FLAT = 0.15             # 이 사이 평평한 몫
BOSS_R, BOSS_H = 6.5, T  # 축 둘레 보스(십자 구멍)
Z_RIM = DISC_T + RIM_H  # 테 윗면 7
Z_TIP = Z_RIM + H_T     # 이끝 13.5

# ── 받침과 스핀들(책상 위 높이 z: 틀 0~8, 가로 빔 8~16, 도르래 16~23.8, 바퀴 바닥 23.8) ──
FR_T = H.THICK          # 레고 틀·빔 두께 8
Z_WHEEL = 2 * FR_T + T  # 바퀴 바닥(틀 + 가로 빔 + 도르래)
GAP_S = 6.0             # 이끝 ~ 스핀들 축
Z_S = Z_WHEEL + Z_TIP + GAP_S        # 스핀들 축 높이(책상 위)
FRAME = H.Frame("frame7x11")   # 눕힌 7×11 틀: 짧은 변 x 0~48(아랫변 = 앞), 긴 변 y 0~80, 윗면 z 0
BEAM_N = (1, 5, 9)      # 가로 빔을 꽂는 왼변·오른변 구멍(위아래 구멍)
BEAM_Y = tuple(float(FRAME.hole("왼변", n)[1]) for n in BEAM_N)    # 0, 32, 64
CXY = (24.0, BEAM_Y[1]) # 위에서 본 바퀴 축 자리(틀 왼쪽 아래 구멍이 0,0) = 가운데 가로 빔 4번
BRK_Y = (BEAM_Y[0], BEAM_Y[2])   # 받침 기둥이 서는 가로 빔(앞·뒤)
BAND_PIN = ("오른변", 9)   # 뒤 빔 오른쪽 끝 핀을 3칸 핀으로 — 빔 위로 8 mm 나와 고무줄 걸이
FLAG_L, FLAG_T, FLAG_W = 10.0, 3.0, 8.0   # 팔레트 깃발: 축에서 길이, 두께, 폭(스핀들 방향)
HUB_R = 5.5
SPREAD = -50.0          # 팔레트가 아래에서 벌어진 각(둘 사이 100°) — 깃발 1 이 −x 쪽으로 기움
AMP = 40.0
NR = (21.0, 22.0, 23.0, 24.0, 24.7)   # 계산에 쓰는 테 반지름들


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


def h_of(alpha):
    """테 위 이 높이(바퀴 로컬 각 α, 도). 이 k 의 곧은 면이 α = k·p 에 있고 그 앞(+α 쪽)이 바퀴가 도는 쪽"""
    u = (alpha % PITCH) / PITCH        # 곧은 면 바로 뒤가 0
    if u < FLAT:
        return 0.0
    return H_T * (u - FLAT) / (1 - FLAT)


# ═════════════ 크라운 휠 입체 ═════════════
NTH = Z * 160
TH = np.linspace(0, 360, NTH, endpoint=False)


def _ring_hf(rs, zb, zt):
    """반지름 rs(목록) × 둘레 NTH 격자의 고리. zb, zt: (NTH,) 아래·위 높이"""
    M = len(rs)
    c, s = np.cos(np.radians(TH)), np.sin(np.radians(TH))
    V = []
    for zz in (zt, zb):
        for i in range(NTH):
            for j in range(M):
                V.append((rs[j] * c[i], rs[j] * s[i], zz[i]))
    V = np.asarray(V, dtype=np.float32)
    off = NTH * M
    Ti = lambda i, j: (i % NTH) * M + j  # noqa: E731
    F = []
    for i in range(NTH):
        for j in range(M - 1):
            a, b, cc, d = Ti(i, j), Ti(i, j + 1), Ti(i + 1, j + 1), Ti(i + 1, j)
            F += [(a, b, cc), (a, cc, d)]
            F += [(a + off, cc + off, b + off), (a + off, d + off, cc + off)]
        for j, sg in ((M - 1, 1), (0, -1)):
            b0, b1, t0, t1 = Ti(i, j) + off, Ti(i + 1, j) + off, Ti(i, j), Ti(i + 1, j)
            if sg > 0:
                F += [(b0, b1, t1), (b0, t1, t0)]
            else:
                F += [(b0, t1, b1), (b0, t0, t1)]
    return mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=np.asarray(F, dtype=np.uint32)))


@lru_cache(None)
def crown_solid():
    disc = Point(0, 0).buffer(R_OUT, 180)
    holes = []
    for j in range(5):
        holes.append(Point(*pol(13.5, 72 * j + 36)).buffer(4.0, 32))
    base = CM.layers([(disc.difference(unary_union(holes)).difference(P.cross_hole()), 0, DISC_T),
                      (Point(0, 0).buffer(BOSS_R, 64).difference(P.cross_hole()), DISC_T, BOSS_H)])
    zt = np.array([Z_RIM + h_of(a) for a in TH])
    rim = _ring_hf([R_IN, R_OUT - 0.3], np.full(NTH, DISC_T - 0.5), zt)   # 원판 끝과 면이 겹치지 않게 0.3 안쪽
    return base + rim


def crown_plan():
    """위에서 본 모습: 원판(구멍 5) + 테"""
    holes = unary_union([Point(*pol(13.5, 72 * j + 36)).buffer(4.0, 32) for j in range(5)])
    return Point(0, 0).buffer(R_OUT, 180).difference(holes).difference(P.cross_hole())


# ═════════════ 팔레트 깃발(스핀들에 수직인 면: 가로 x, 높이 z, 스핀들 축 원점) ═════════════
@lru_cache(None)
def flag_body():
    """깃발 하나(σ = 0 일 때 아래로 내려가 +x 쪽으로 SPREAD 기운 것). 십자 구멍은 깃발에 대해 SPREAD 돌아 있어
    같은 부품을 뒤집어 끼우면 −SPREAD 쪽 깃발이 된다"""
    hub = Point(0, 0).buffer(HUB_R, 64)
    plate = LineString([(0, 0), pol(FLAG_L - FLAG_T / 2, -90 + SPREAD)]).buffer(FLAG_T / 2, 16)
    return unary_union([hub, plate])


def flag_plan():
    return flag_body().difference(rot(P.cross_hole(), SPREAD, 0, 0))


def flags_world(sig):
    """(깃발 1, 깃발 2) — 1 은 바퀴 로컬 각 90° 자리(+x 쪽으로 기움), 2 는 270° 자리(−x 쪽으로 기움, 뒤집은 것)"""
    f1 = rot(flag_body(), sig, 0, 0)
    f2 = rot(affinity.scale(flag_body(), -1, 1, origin=(0, 0)), sig, 0, 0)
    return f1, f2


# ═════════════ 받침 기둥(출력) ═════════════
BRK_W, BRK_BASE = 24.0, 10.0
BRK_HOLE_Z = Z_S - 2 * FR_T    # 기둥 바닥(가로 빔 윗면) ~ 스핀들 축(틀·빔 8 로 셈 — 23.8 + 19.5 − 16 = 27.3, 전과 같은 기둥)
# 스핀들 위 차례(y, 앞 = −): 반 부시 → 7칸 빔(진자) → 2칸 빔 → 앞 기둥 → 깃발(앞) … 깃발(뒤) → 뒤 기둥 → 반 부시
Y_B2 = (BRK_Y[0] - T / 2 - 0.1 - FR_T, BRK_Y[0] - T / 2 - 0.1)   # 2칸 빔 −12 ~ −4 (책상 끝 y −4 바로 밖)
Y_PEND = (Y_B2[0] - FR_T, Y_B2[0])                              # 7칸 빔(진자) −20 ~ −12
Y_HBF = (Y_PEND[0] - 4.0, Y_PEND[0])                            # 앞 반 부시
Y_HBB = (BRK_Y[1] + T / 2, BRK_Y[1] + T / 2 + 4.0)              # 뒤 반 부시
SPIN_Y = (Y_HBF[0], Y_HBF[0] + 12 * STUD)                       # 12칸 축 −24 ~ 72
FLAG_Y = (CXY[1] - R_MID - FLAG_W / 2, CXY[1] + R_MID - FLAG_W / 2)   # 깃발 1(앞)·2(뒤) 앞면 y


def zw(h):
    """책상에서 잰 높이 → 입체 z(틀 윗면 0)"""
    return h - FR_T


def bracket_profile():
    """옆(스핀들 방향)에서 본 기둥: 아래 폭 24, 위로 좁아져 스핀들 구멍(물방울 꼴, 뾰족한 쪽이 위)"""
    top = BRK_HOLE_Z + 6.0
    g = Polygon([(-BRK_W / 2, 0), (BRK_W / 2, 0), (BRK_W / 2, BRK_BASE), (6.5, top - 4), (6.5, top), (-6.5, top), (-6.5, top - 4), (-BRK_W / 2, BRK_BASE)])
    c = Point(0, BRK_HOLE_Z).buffer(P.PIN_D / 2, 48)
    tear = unary_union([c, Point(0, BRK_HOLE_Z + P.PIN_D / 2 * math.sqrt(2))]).convex_hull
    return g.buffer(1.0, 8).buffer(-1.0, 8).difference(tear)


def bracket_solid():
    m = CM.prism(bracket_profile(), 0, T)                      # 평면 (x, z) → (X, Y), 두께 Z
    m = m.transform([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])  # 세워서: 높이가 Z
    for x in (-STUD, STUD):
        m = m - mf.Manifold.cylinder(BRK_BASE - 1.0 + 1, P.PIN_D / 2, P.PIN_D / 2, 48).translate((x, T / 2, -1))
    return m


# ═════════════ 움직임 계산(펼친 면) ═════════════
XG = np.linspace(-15.0, 15.0, 301)         # 펼친 면의 가로 격자(0.1 mm) — 깃발이 닿을 수 있는 폭만


def rack(side, phi):
    """바퀴가 φ 돌았을 때 팔레트 자리(side 1: 바퀴 각 90°, 2: 270°)에서 스핀들에 수직인 면(x, z)에 비친 이의 윗선.
    깃발 폭(스핀들 방향 FLAG_W) 안에 드는 테 반지름들 가운데 가장 높은 이를 x 마다 골라 하나의 다각형으로"""
    z0 = Z_WHEEL + Z_RIM - Z_S
    zmax = np.full(XG.shape, -1e9)
    for r in NR:
        ok = np.abs(XG) < r
        a = np.degrees(np.arccos(np.clip(XG / r, -1, 1)))     # 0~180
        if side == 2:
            a = -a
        y = r * np.sin(np.radians(a))
        ok &= np.abs(np.abs(y) - R_MID) <= FLAG_W / 2
        u = np.mod(a - phi, PITCH) / PITCH
        h = np.where(u < FLAG_FLAT, 0.0, H_T * (u - FLAG_FLAT) / (1 - FLAG_FLAT))
        zmax = np.where(ok, np.maximum(zmax, z0 + h), zmax)
    idx = np.where(zmax > -1e8)[0]
    if len(idx) < 3:
        return Polygon()
    xs, zs = XG[idx], zmax[idx]
    pts = list(zip(xs, zs)) + [(xs[-1], z0 - 3), (xs[0], z0 - 3)]
    return Polygon(pts)


FLAG_FLAT = FLAT


def sig_of(t):
    return AMP * math.sin(math.pi * t)


psi_of = sig_of


def _overlap_fn():
    cache = {}

    def ov(phi, sig):
        if sig not in cache:
            cache.clear()
            f1, f2 = flags_world(sig)
            shapely.prepare(f1)
            shapely.prepare(f2)
            cache[sig] = (f1, f2)
        f1, f2 = cache[sig]
        return shapely.intersects(f1, rack(1, phi)) or shapely.intersects(f2, rack(2, phi))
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
    """t 0~4.6. [(t, σ, φ, 막는 팔레트 1/2/'')], 걸림, 헛돎. 바퀴는 +α(위에서 볼 때 반시계)로 돈다"""
    ov = _overlap_fn()
    phi0 = 0.0
    while ov(phi0, sig_of(0.0)):
        phi0 -= 0.5
    log, jam, run = run_escapement(ov, +1, phi0, 4.6, 0.006, PITCH, back_max=6.0, scan=0.3)
    rows = []
    for t, sig, phi in log:
        f1, f2 = flags_world(sig)
        who = ""
        d1, d2 = f1.distance(rack(1, phi)), f2.distance(rack(2, phi))
        if min(d1, d2) < 0.2:          # 펼친 면을 0.1 mm 격자로 그려서 닿아도 0.05 쯤 남는다
            who = "1" if d1 <= d2 else "2"
        rows.append((t, sig, phi, who))
    return tuple(rows), jam, run


def events():
    """두 번째 주기의 드롭(툭), 막는 팔레트, 걸린 동안 뒤로 밀린 각(되밀림), 놓는 스핀들 각"""
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    drops = []
    for i in range(1, len(sec)):
        d = sec[i][2] - sec[i - 1][2]
        if d > 3.0:
            later = sec[min(i + 6, len(sec) - 1)]
            drops.append(dict(t=sec[i][0], sig=sec[i][1], drop=d, phi=sec[i][2], who=later[3]))
    holds = []
    allr = [r for r in rows if r[0] >= 2.0 - 1e-9]
    for i, dr in enumerate(drops):
        t_end = drops[i + 1]["t"] if i + 1 < len(drops) else dr["t"] + 1.0
        seg = [r for r in allr if dr["t"] <= r[0] < t_end - 1e-9]
        if len(seg) < 3:
            continue
        holds.append(dict(who=dr["who"], sig_land=dr["sig"], sig_release=seg[-1][1], back=dr["phi"] - min(r[2] for r in seg)))
    return drops, holds


# ═════════════ 레고·조립 ═════════════
PARTS = [
    dict(file=f"{NO}-crown-wheel.stl", label="크라운 휠(톱날 이 13)", count=1, make=crown_solid, probe=None),
    dict(file=f"{NO}-pallet-flag.stl", label="팔레트 깃발", count=2, make=lambda: CM.layers([(flag_plan(), 0, FLAG_W)]), probe=[]),
    dict(file=f"{NO}-spindle-post.stl", label="스핀들 받침 기둥", count=2, make=bracket_solid, probe=[]),
]

GUIDE = dict(
    principle=("가로 막대(스핀들)에 깃발 같은 팔레트 두 개가 100° 벌어져 붙어 있고, 그 밑에서 왕관 모양 바퀴가 돌아요. 바퀴 지름 양 끝의 이는 서로 반대쪽으로 움직여요. "
               "진자가 흔들리면 두 팔레트가 번갈아 이를 막고 놓아서, 바퀴가 한 칸씩 끊어지며 돌아요(진자가 한 번 오가면 이 하나). "
               "이가 13개(홀수)라 한쪽 팔레트가 이에 걸릴 때 다른 쪽은 이 사이에 와요. 걸린 이는 진자가 끝까지 가는 동안 조금 뒤로 밀려요(되밀림)."),
    lego=[("frame7x11", 1, "책상에 눕힌 받침"), ("beam7", 4, "가로 빔 3·진자 1"), ("pin", 10, "가로 빔 5·기둥 4·진자 1"), ("pin3", 1, "뒤 빔 오른쪽 끝(고무줄 걸이)"),
          ("axle4", 1, "바퀴 축(세로)"), ("axle12", 1, "스핀들"), ("bush", 1), ("half_bush", 2), ("beam2", 1, "진자를 스핀들에 묶음"),
          ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "7×11 틀(자홍)을 책상에 눕혀요. 짧은 변 하나(아랫변, 앞)를 책상 끝에 맞춰요. 긴 변(왼변·오른변) 구멍은 앞에서부터 1~11번이고, 홀수 번만 위아래로 뚫려 있어요. "
        "7칸 빔(하늘색) 세 개를 틀 위에 가로로 얹어 양 끝을 왼변·오른변의 1번, 5번, 9번 구멍에 핀(검정)으로 꽂아요(앞 빔은 아랫변 위에 겹쳐요). 오른변 9번에만 3칸 핀(파랑)을 꽂아 빔 위로 나오게 해요(고무줄 걸이).",
        "4칸 축(검정)을 아래에서 부시(연회색, 틀 안 빈칸) → 가운데 가로 빔 4번 → 901 큰 도르래 → 크라운 휠(이가 위) 차례로 꽂아요.",
        "받침 기둥 두 개를 앞·뒤 가로 빔 위에 세워, 기둥 밑 구멍 두 개를 빔 3번·5번 구멍에 핀으로 꽂아요. 12칸 축(빨강, 스핀들)을 뒤에서 반 부시(노랑) → 뒤 기둥 → 깃발(뒤, 뒤집어 끼움) → 깃발(앞) → 앞 기둥 → 2칸 빔(십자 구멍) → 7칸 빔(1번 구멍) → 반 부시 차례로 꿰어요. 깃발은 바퀴 테 바로 위, 하나는 왼쪽으로, 하나는 오른쪽으로 기울게(조립 그림).",
        "2칸 빔의 둥근 구멍과 7칸 빔 2번 구멍을 핀으로 이어 진자를 스핀들에 고정하고, 7칸 빔 7번 구멍에 50 g 추를 걸어요(진자가 책상 밖으로 늘어져요). 틀 뒤쪽을 손으로 눌러요.",
        "끈을 도르래에 묶고 바퀴를 위에서 볼 때 시계 방향으로 3바퀴 돌려 끈을 감은 뒤, 끝을 노랑 고무줄에 묶어 뒤 빔 오른쪽 끝에서 위로 나온 3칸 핀에 걸어요(고무줄이 바퀴를 반시계로 돌려요). 진자를 크게(±40°) 흔들어 바퀴가 한 칸씩 돌고 걸린 뒤 살짝 뒤로 밀리는 것을 봐요.",
    ],
    ask=["진자가 한 번 오가면 크라운 휠은 몇 도 도나요? 이가 13개인 것으로 셈해 봐요.",
         "이가 14개(짝수)라면 두 팔레트가 동시에 이에 닿을까요, 동시에 이 사이에 올까요?"],
    note="크라운 휠은 원판을 바닥에, 이가 위로 서게 뽑아요(테와 톱날이 위로 올라가 지지대가 필요 없어요). 깃발은 넓은 면을 바닥에(같은 파일 2개). 받침 기둥은 밑면을 바닥에 세워 뽑아요(스핀들 구멍 위가 뾰족해 처지지 않아요).",
    common=["901"],
    simplify=["판화에는 스핀들을 흔드는 것이 없어요. 레고 진자를 스핀들 끝에 달았어요(설계표는 흔들이 막대). 진자가 책상 밖으로 늘어지게 틀을 책상 끝에 눕혀요.",
              "판화의 바퀴 축 밑 태엽 대신, 도르래에 감은 끈을 고무줄이 당겨 바퀴를 돌려요.",
              "판화에 없는 스핀들 받침 기둥 둘을 더했어요. 바퀴는 지름 50 mm 로 만들었어요(이 간격 12 mm)."],
)


# ═════════════ 그림 ═════════════
def _top(f, phi, sig):
    """위에서 본 모습(위쪽 = 뒤, 아래쪽 = 앞·책상 끝)"""
    cx, cy = CXY
    fr, bot, left, right, top = frame(7, 11, 0, 0)
    f.lego(fr, "frame7x11", 0.35, 0.8, dash="4 2")
    hole_numbers(f, left, dx=-7.0, dy=-1.2)
    for yy in BEAM_Y:
        g, _ = beam(7, 0, yy)
        f.lego(g, "beam7", 0.5, 0.8)
    f.path(Point(cx, cy).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.printed(mv(rot(crown_plan(), phi), cx, cy), 0.95)
    for k in range(Z):
        a = k * PITCH + phi
        f.line(*pol(R_IN, a, (cx, cy)), *pol(R_OUT, a, (cx, cy)), "dim")
    for yy in BRK_Y:
        f.printed(box(cx - BRK_W / 2, yy - T / 2, cx + BRK_W / 2, yy + T / 2), 1.0, "hp2")
    f.lego(box(cx - 2.4, SPIN_Y[0], cx + 2.4, SPIN_Y[1]), "axle12", 1.0, 0.8)
    for yy in (cy + R_MID, cy - R_MID):
        f.printed(box(cx - 9, yy - FLAG_W / 2, cx + 9, yy + FLAG_W / 2), 1.0)
    f.lego(box(cx - 3.6, Y_B2[0], cx + 3.6, Y_B2[1]), "beam2", 1.0, 0.8)
    f.lego(box(cx - 3.6, Y_PEND[0], cx + 3.6, Y_PEND[1]), "beam7", 1.0, 0.8)
    bx, by, _ = FRAME.hole(*BAND_PIN)
    f.pin(bx, by)
    f.line(-4, -3.6, 52, -3.6, "dim")
    f.text(52, -10, "책상 끝", "s", "end")
    f.axle(cx, cy, phi, key="axle4")


def _side(f, phi, sig, title):
    """스핀들 방향으로(뒤에서 앞으로) 본 두 팔레트 자리: 왼쪽 = 앞 깃발(깃발 1), 오른쪽 = 뒤 깃발(깃발 2, 뒤집은 것)"""
    f1, f2 = flags_world(sig)
    for ox, rk, fl, nm in ((-18, rack(1, phi), f1, "앞 깃발"), (18, rack(2, phi), f2, "뒤 깃발")):
        f.printed(mv(rk, ox, 0), 0.9)
        f.printed(mv(fl.difference(rot(P.cross_hole(), sig, 0, 0)), ox, 0), 1.0, "hp2")
        f.text(ox, -22, nm, "s")
    pend = LineString([(0, 0), pol(30, -90 + sig)]).buffer(3.6)
    f.lego(pend, "beam7", 0.6, 0.8, dash="3 2")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 30, title, "t", px=True)


def draw():
    out = []
    drops, holds = events()
    f = Fig(880, 640)
    f.text(20, 32, f"{NO} 크라운 휠(이 13) + 팔레트 깃발 2(같은 것) + 받침 기둥 2(같은 것)", "h", "start", px=True)
    f.at(150, 210, 3.2)
    f.printed(crown_plan())
    for k in range(Z):
        f.line(*pol(R_IN, k * PITCH), *pol(R_OUT, k * PITCH), "dim")
    cross_mark(f, 0, 0)
    f.dimension(-R_OUT, -R_OUT - 6, R_OUT, -R_OUT - 6, f"지름 {2 * R_OUT:.0f}", (0, 15))
    f.text(0, R_OUT + 6, "위에서 본 모습(선 = 이의 곧은 면)", "s")
    # 테를 펼친 그림
    f.at(330, 130, 1.5)
    L = 2 * math.pi * R_MID
    xs = np.linspace(0, 360, 721)
    pts = [(a / 360 * L, Z_RIM + h_of(a)) for a in xs]
    f.printed(Polygon(pts + [(L, 0), (0, 0)]), 0.9)
    f.text(L / 2, -12, f"테를 펼친 그림: 원판 {DISC_T:.0f} + 테 {RIM_H:.0f} + 이 {H_T} (높이), 곧은 면이 도는 쪽 앞", "s")
    f.at(450, 330, 4.0)
    f.printed(flag_plan(), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.text(0, 9, f"깃발: 길이 {FLAG_L:.0f}, 두께 {FLAG_T:.0f}, 폭 {FLAG_W:.0f}", "s")
    f.at(700, 360, 2.6)
    f.printed(bracket_profile(), 1.0)
    f.text(0, -8, "받침 기둥(옆모습, 두께 7.8)", "s")
    f.dimension(18, 0, 18, BRK_HOLE_Z, f"{BRK_HOLE_Z:.1f}", (16, 4))
    notes(f, 450, [
        "깃발은 같은 것 2개: 십자 구멍이 깃발에 대해 50° 돌아 있어서, 하나를 뒤집어 끼우면 반대쪽으로 기운 깃발이 돼요(둘 사이 100°).",
        f"스핀들은 이끝보다 {GAP_S:.0f} mm 위. 진자가 ±{AMP:.0f}° 흔들 때 깃발 끝이 이 사이로 들어갔다 나와요.",
        "드롭 " + ", ".join(f"{d['drop']:.1f}°" for d in drops) + " · 되밀림 " + ", ".join(f"{h['back']:.1f}°" for h in holds) + ".",
    ], x=20)
    f.h = 520
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    r1 = min((r for r in rows if r[0] >= 2.0), key=lambda r: abs(r[1] - AMP))
    f = Fig(880, 760)
    f.text(20, 32, f"{NO} 조립 — 왼쪽: 위에서 본 모습(책상에 눕힘), 오른쪽: 스핀들 방향으로 본 두 팔레트 자리", "h", "start", px=True)
    f.at(70, 390, 3.6)
    _top(f, r1[2], r1[1])
    hole_tag(f, *CXY, "가운데 빔 4번", dx=14, dy=-9)
    f.at(620, 230, 5.0)
    _side(f, r1[2], r1[1], f"진자 끝(+{AMP:.0f}°)")
    y = notes(f, 500, [
        "높이(책상 위): 틀 → 가로 빔 → 도르래 → 크라운 휠(바닥 23.4) → 스핀들(받침 기둥 위, 책상에서 " + f"{Z_S:.1f} mm).",
        "스핀들(12칸 축)은 바퀴 축 바로 위를 앞뒤로 지나고, 깃발 둘은 바퀴 테 위 지름 양 끝(앞·뒤)에 와요. 가로 빔은 왼변·오른변 1·5·9번(위아래 구멍)에.",
        "진자는 스핀들 앞끝(책상 밖)에서 아래로 늘어지고, 스핀들에 수직인 면에서 흔들려요.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "크라운 휠", "1개", crown_plan()), ("print", "팔레트 깃발", "2개", flag_plan()), ("print", "받침 기둥", "2개", bracket_profile()),
             ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    drops, holds = events()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    def phi_at(t):
        return min(rows, key=lambda r: abs(r[0] - t))[2]
    per = phi_at(4.5) - phi_at(2.5)
    halves = [phi_at(3.5) - phi_at(2.5), phi_at(4.5) - phi_at(3.5)]
    ovmax = 0.0
    for r in sec[::4]:
        f1, f2 = flags_world(r[1])
        ovmax = max(ovmax, f1.intersection(rack(1, r[2])).area, f2.intersection(rack(2, r[2])).area)
    hubgap = -(Z_WHEEL + Z_TIP - Z_S) - HUB_R
    tip_w = 2 * math.pi * R_OUT / Z * (FLAT + (1 - FLAT) * 0.0)
    flag_y = [CXY[1] + R_MID - FLAG_W / 2, CXY[1] - R_MID + FLAG_W / 2]
    brk_gap = min(flag_y[1] - (BRK_Y[0] + T / 2), (BRK_Y[1] - T / 2) - flag_y[0])
    staff_len = Y_HBB[1] - Y_HBF[0]
    return [
        ("한 번 오갈 때 바퀴가 이 하나", abs(per - PITCH) < 0.1, f"{per:.2f}° (이 간격 {PITCH:.2f}°)"),
        ("한 번 흔들 때마다 반 칸(진자가 끝에 있을 때)", all(abs(h - PITCH / 2) < 4.0 for h in halves), " · ".join(f"{h:.2f}°" for h in halves) + f" (반 칸 {PITCH / 2:.2f}°)"),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("두 팔레트가 번갈아 막음", len(drops) >= 2 and drops[0]["who"] != drops[1]["who"], " → ".join(d["who"] or "?" for d in drops)),
        ("드롭(툭 떨어지는 각)", all(3.0 < d["drop"] < 20.0 for d in drops), " · ".join(f"{d['drop']:.2f}°(σ {d['sig']:+.1f}°)" for d in drops)),
        ("잠김·풀림 각(스핀들)", len(holds) >= 2, " · ".join(f"깃발 {h['who']} 걸림 σ {h['sig_land']:+.1f}° → 놓음 σ {h['sig_release']:+.1f}°" for h in holds)),
        ("되밀림: 걸린 뒤 바퀴가 뒤로 밀림(버지의 특징)", all(h["back"] > 1.0 for h in holds), " · ".join(f"깃발 {h['who']} {h['back']:.2f}°" for h in holds)),
        ("깃발 × 이 겹침", ovmax < 0.01, f"최대 {ovmax:.4f} mm²"),
        ("깃발 허브 ~ 이끝(닿지 않음)", hubgap >= 0.4, f"{hubgap:.2f} mm"),
        ("이 간격(이끝, 6 mm 이상)", 2 * math.pi * R_OUT / Z >= 6.0, f"{2 * math.pi * R_OUT / Z:.1f} mm"),
        ("살 두께: 테·깃발", R_OUT - R_IN >= 3.0 and FLAG_T >= 2.0, f"테 {R_OUT - R_IN:.0f}, 깃발 {FLAG_T:.0f} mm"),
        ("살 두께: 깃발 십자 구멍 둘레", HUB_R - 2.45 >= 2.0, f"{HUB_R - 2.45:.2f} mm"),
        ("살 두께: 받침 기둥(2 mm 보다 얇은 곳)", thin_area(bracket_profile()) < 1.0, f"{thin_area(bracket_profile()):.2f} mm²"),
        ("깃발 ~ 받침 기둥(스핀들 방향)", brk_gap >= 2.0, f"{brk_gap:.1f} mm"),
        ("바퀴 ~ 받침 기둥", min(CXY[1] - R_OUT - (BRK_Y[0] + T / 2), (BRK_Y[1] - T / 2) - (CXY[1] + R_OUT)) >= 2.0,
         f"{min(CXY[1] - R_OUT - (BRK_Y[0] + T / 2), (BRK_Y[1] - T / 2) - (CXY[1] + R_OUT)):.1f} mm"),
        ("스핀들 길이 ≤ 12칸 축", staff_len <= 96.0 + 1e-6, f"반 부시 ~ 반 부시 {staff_len:.1f} mm"),
        ("이 굵기(뿌리 쪽, 곧은 면 ~ 비탈)", 2 * math.pi * R_IN / Z * (1 - FLAT) >= 4.0, f"{2 * math.pi * R_IN / Z * (1 - FLAT):.1f} mm, 테 위 높이 {H_T}"),
    ] + rows3d()


# ═════════════ 3D: 틀 구멍 방향·겹침(solids.py) ═════════════
def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    out = []
    for n in BEAM_N:
        out += [(f"가로 빔 핀 왼변 {n}번", ("왼변", n), "z"), (f"가로 빔 핀 오른변 {n}번", ("오른변", n), "z")]
    return out


@lru_cache(None)
def pose3d():
    """조립 그림 자세: 두 번째 주기에서 진자가 가운데(σ ≈ 0)를 지나는 순간 (φ, σ)"""
    rows, _, _ = simulate()
    r = min((r for r in rows if r[0] >= 2.0), key=lambda r: abs(r[1]))
    return r[2], r[1]


def wheel_world(phi):
    """크라운 휠 입체(틀 좌표). 바퀴 로컬 각 α 는 틀에서 α + 180°(로컬 90° = 깃발 1 = 앞)"""
    return crown_solid().rotate((0, 0, phi + 180.0)).translate((CXY[0], CXY[1], zw(Z_WHEEL)))


def flag_world(k, sig):
    """깃발 k(1 = 앞, 2 = 뒤집어 끼운 뒤) 입체(틀 좌표). 스핀들에 수직인 면의 가로 x_s 는 틀에서 x = CX − x_s"""
    m = CM.layers([(flag_plan(), 0, FLAG_W)])
    zs = zw(Z_S)
    if k == 1:
        return m.rotate((0, 0, sig)).transform(CM.mat([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], (CXY[0], FLAG_Y[0], zs)))
    return m.rotate((0, 0, -sig)).transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (CXY[0], FLAG_Y[1] + FLAG_W, zs)))


def post_world(y):
    return bracket_solid().translate((CXY[0], y - T / 2, FR_T))


def solids3d():
    import solids as SD
    cx, cy = CXY
    zs = zw(Z_S)
    phi, sig = pose3d()
    out = [("틀", SD.frame(FRAME))]
    for yy in BEAM_Y:
        bm = SD.box((-3.6, yy - 3.6, 0), (48 + 3.6, yy + 3.6, FR_T))
        for k in range(7):
            bm = bm - SD.cylinder((8 * k, yy, -1), (8 * k, yy, FR_T + 1), 2.45)
        out.append((f"가로 빔 y{yy:.0f}", bm))
        for x in (0.0, 48.0):
            top = 2 * FR_T if (x, yy) == tuple(FRAME.hole(*BAND_PIN)[:2]) else FR_T      # 3칸 핀은 빔 위로 8 mm
            out.append((f"가로 빔 핀 ({x:.0f}, {yy:.0f})", SD.cylinder((x, yy, -FR_T), (x, yy, top), 2.4)))
    out += [("4칸 축", SD.axle((cx, cy, -FR_T), (cx, cy, 3 * FR_T))),
            ("부시", SD.tube((cx, cy, -FR_T), (cx, cy, 0), 3.6)),
            ("901 큰 도르래", SD.tube((cx, cy, FR_T), (cx, cy, FR_T + T), 16.0)),
            ("크라운 휠", wheel_world(phi))]
    for yy in BRK_Y:
        out.append((f"받침 기둥 y{yy:.0f}", post_world(yy)))
        for x in (cx - STUD, cx + STUD):
            out.append((f"기둥 핀 ({x:.0f}, {yy:.0f})", SD.cylinder((x, yy, 0), (x, yy, 2 * FR_T), 2.4)))
    out += [("12칸 축(스핀들)", SD.axle((cx, SPIN_Y[0], zs), (cx, SPIN_Y[1], zs))),
            ("깃발 1(앞)", flag_world(1, sig)), ("깃발 2(뒤)", flag_world(2, sig)),
            ("반 부시(앞)", SD.tube((cx, Y_HBF[0], zs), (cx, Y_HBF[1], zs), 3.6)),
            ("반 부시(뒤)", SD.tube((cx, Y_HBB[0], zs), (cx, Y_HBB[1], zs), 3.6))]
    b2 = SD.box((cx - 3.6, Y_B2[0], zs - STUD - 3.6), (cx + 3.6, Y_B2[1], zs + 3.6))
    pend = SD.box((cx - 3.6, Y_PEND[0], zs - 6 * STUD - 3.6), (cx + 3.6, Y_PEND[1], zs + 3.6))
    for k in range(7):
        pend = pend - SD.cylinder((cx, Y_PEND[0] - 1, zs - STUD * k), (cx, Y_PEND[1] + 1, zs - STUD * k), 2.45)
    for k in range(2):
        b2 = b2 - SD.cylinder((cx, Y_B2[0] - 1, zs - STUD * k), (cx, Y_B2[1] + 1, zs - STUD * k), 2.45)
    bx, by, _ = FRAME.hole(*BAND_PIN)
    out += [("2칸 빔", b2), ("7칸 빔(진자)", pend),
            ("진자 핀", SD.cylinder((cx, Y_PEND[0], zs - STUD), (cx, Y_B2[1], zs - STUD), 2.4))]
    return out


SKIP = {("12칸 축(스핀들)", "깃발 1(앞)"), ("12칸 축(스핀들)", "깃발 2(뒤)"), ("4칸 축", "크라운 휠")}   # 십자 구멍에 꿴 축(구멍 모양이 십자라 원기둥 축과 겹쳐 보임)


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
    desk_edge = -FR_T / 2
    return [
        FRAME.check_row(inserts()),
        ("틀·빔·핀·축·도르래·바퀴·기둥·깃발·진자끼리 겹치지 않음(입체, 진자가 가운데일 때)", not bad,
         "; ".join(bad) if bad else f"입체 {len(sol)}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("핀 길이: 가로 빔 핀 = 틀 8 + 빔 8, 기둥 핀 = 빔 8 + 기둥 밑 구멍 8, 진자 핀 = 2칸 빔 8 + 7칸 빔 8", BRK_BASE - 1.0 >= STUD - 0.5,
         f"2칸 핀 16 mm 모두(기둥 밑 구멍 깊이 {BRK_BASE - 1.0:.0f})"),
        ("4칸 축 = 부시 + 가로 빔 + 도르래 + 바퀴 보스", FR_T + FR_T + T + BOSS_H <= 4 * STUD + 0.5, f"{FR_T + FR_T + T + BOSS_H:.1f} mm ≤ 32"),
        ("진자가 책상 밖에 매달림", Y_B2[1] <= desk_edge + 0.1, f"2칸 빔 뒷면 y {Y_B2[1]:.1f} ≤ 책상 끝(틀 앞 끝) {desk_edge:.0f}, 진자 아래 끝 z {zw(Z_S) - 6 * STUD - 3.6:.1f}(책상 면 −8 아래로 늘어짐)"),
    ]
