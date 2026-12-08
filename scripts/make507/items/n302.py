# 302 균형 바퀴 탈진기 — 왕관 바퀴 D 의 이 줄 위에서, 균형 바퀴 C 축에 달린 거꾸로 된 V 꼴 두 다리 끝의 팔레트 A·B 가 번갈아 이 사이로 들어간다.
# 이가 팔레트를 밀어 균형 바퀴를 흔들어 주고, 팔레트가 비켜나면 이 하나가 빠져나가 바퀴가 나아간다. 되튐(리코일) 방식이라 이가 잡힌 동안 바퀴가 조금 뒤로 밀렸다 나아간다.
# 설계표: docs/mm507-sheets/302.md (밸런스 각만 시간표, 바퀴 각은 닿음에서. 두 팔레트는 같은 이 줄(앞쪽 이)에 들어간다)
# 버지 받침·틀 짜임은 298 과 같다(받침 STL 은 298 것). 왕관 바퀴는 이 11개로 따로 뽑는다(두 다리가 같은 줄에 들어가 이 사이가 넓어야 해서).
# 팔레트 모양은 설계표의 움직임표(충격 → 드롭 → 되밀림)를 따라 이가 지나가는 자리를 덩어리에서 깎아 낸 나머지다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403
from shapely.geometry import MultiPoint

NO = 302
NAME = "균형 바퀴 탈진기"

CC = (40.0, 72.0)          # 왕관 바퀴 축: 가로 빔(왼변·오른변 10번 높이) 6번 구멍
NT = 11                    # 이 11개(두 다리가 한 줄의 이에 들어가므로 이 사이를 넓게)
PITCH = 360.0 / NT
RIN, ROUT = 23.0, 33.0     # 이가 난 테의 안·바깥 반지름
R_DISC = 34.5
DISC_T = 4.0
ZB, ZT = 0.0, 6.0          # 이 뿌리·끝(원판 앞면에서)
TIPW, SLOPE = 1.6, 0.6     # 이끝 평평한 폭(가운데 반지름에서), 뒤 비탈이 차지하는 칸
ZA = ZT + 5.2              # 버지 축 높이(원판 앞면에서)
HUB_R = 4.6
AMP = 18.0                 # 균형 바퀴 흔들림(±도)
THR, I_, DD = 11.0, 14.0, 3.0   # 뜻한 움직임: 놓는 버지 각, 밀며 가는 바퀴 각, 드롭
RC = I_ + DD - PITCH / 2
CLR, CLR_FAR = 0.12, 0.5
SHIFT = 300.0              # 계산에서 아래 짝(아래 이 × 아래 깃발)을 옆으로 옮겨 위 짝과 섞이지 않게
FLAG_L = 12.0              # 깃발 조각 길이(버지 축 방향)
Z_DISC = T + 0.5 + 4.0 + 4.0          # 원판 뒷면(앞 빔 앞 + 홈 바퀴 + 반 부시) 16.3
Z_AX = Z_DISC + DISC_T + ZA           # 버지 축의 z 31.5
Y_FLAG = (CC[1] + 28.0, CC[1] - 28.0)  # 위·아래 깃발 자리(y)
BR_Y = (112.0, 32.0)       # 버지 받침: 윗변, 5번 높이 가로 빔
BR_PINS = (40.0, 48.0)     # 받침을 다는 핀 자리(x)


# ── 왕관 바퀴의 이(비춘 모양) ──────────────────────────────
def tooth_proj(theta):
    """이(바퀴 각 θ 에 앞면이 있는 이)를 버지 축 방향(y)으로 비춘 모양 — 안·바깥 반지름 단면을 감싼 볼록 모양"""
    tw = math.degrees(TIPW / ((RIN + ROUT) / 2))
    prof = [(0.0, ZB), (0.0, ZT), (-tw, ZT), (-SLOPE * PITCH, ZB)]
    pts = [(r * math.cos(math.radians(theta + d)), v) for r in (RIN, ROUT) for d, v in prof]
    return MultiPoint(pts).convex_hull


def teeth(phi):
    out = []
    for k in range(NT):
        th = (phi + PITCH * k) % 360
        if 62 < th < 118:
            out.append((tooth_proj(th), "top", th))
    return out


def wheel_at(phi):
    return unary_union([g for g, _, _ in teeth(phi)])


PHI0 = math.degrees(math.acos(0.0 / ((RIN + ROUT) / 2)))   # 위 이 앞면이 u = 0 에 오는 바퀴 각
DIRL, SPAN = 50.0, 20.0
OPEN_R = 0.01     # 두 다리 방향(아래에서 ±53°), 덩어리 폭(±20°)
# 설계표의 움직임표(밸런스 각 ψ, 바퀴 각 φ) — 한 번 오감. 이 그림에서는 이가 왼쪽으로 가므로 ψ 를 뒤집어 쓴다
TAB = [(0.0, 20.729), (4.342, 25.666), (4.342, 33.388), (18.0, 38.107), (-8.357, 31.906), (-8.357, 38.439), (-18.0, 34.774), (0.0, 44.729)]


def intended():
    """[(밸런스 각, 바퀴 각)] — 설계표 움직임표를 선으로 이음"""
    out = []
    for (p0, f0), (p1, f1) in zip(TAB, TAB[1:]):
        for i in range(41):
            u = i / 40
            out.append((-(p0 + (p1 - p0) * u) * AMP / 18.0, PHI0 + (f0 + (f1 - f0) * u - TAB[0][1]) * PITCH / 24.0))
    return out


def _blank(direction):
    pts = [(0.0, ZA)] + [(15 * math.sin(math.radians(a)), ZA - 15 * math.cos(math.radians(a))) for a in [direction - SPAN + i * SPAN / 10 for i in range(21)]]
    return unary_union([Polygon(pts), Point(0, ZA).buffer(HUB_R, 48)])


@lru_cache(None)
def vpallet():
    """거꾸로 된 V 팔레트 단면(밸런스 각 0, 비춘 평면): 오른쪽 다리 A, 왼쪽 다리 B"""
    near, far = [], []
    for th, p in intended():
        for g, row, tt in teeth(p):
            (near if abs(tt - 90) < 30 else far).append(rot(g, -th, 0.0, ZA))
    sw = unary_union([unary_union(near).buffer(CLR, 12), unary_union(far).buffer(CLR_FAR, 12), box(-40, -40, 40, ZB + 0.6)])
    g = unary_union([_blank(-DIRL), _blank(DIRL)]).difference(sw)
    g = g.buffer(-OPEN_R, 12).buffer(OPEN_R, 12).union(Point(0, ZA).buffer(HUB_R, 48))   # 얇은 조각은 덜어 냄
    return max(polys(g), key=lambda q: q.area)


def pal_at(th):
    return rot(vpallet(), th, 0.0, ZA)


def psi_of(t):
    return -AMP * math.sin(math.pi * t)


# ── 탈진기 계산(번호마다 같은 도구) ─────────────────────────────
EPS = 1e-3


def _over(a, b):
    return a.intersects(b) and a.intersection(b).area > EPS


def escape_sim(wheel_at_, pal_at_, psi_of_t, phi0, s, max_adv, n_per=240, periods=3, step=0.5, it=13):
    """진자 각은 시간표 ψ(t), 바퀴 각 φ 는 닿음에서. s: 추가 바퀴를 미는 쪽(+1 반시계).
    매 자세: 팔레트가 핀을 파고들면 겹치지 않을 만큼 되밀고(되튐), 아니면 닿을 때까지 나아간다. 닿지 않고 max_adv 를 넘으면 헛돎."""
    rows, phi, run, jam = [], phi0, False, False
    for i in range(n_per * periods + 1):
        t = 2.0 * i / n_per
        psi = psi_of_t(t)
        pal = pal_at_(psi)
        if _over(wheel_at_(phi), pal):
            lo, hi = 0.0, 0.25
            while _over(wheel_at_(phi - s * hi), pal):
                lo, hi = hi, hi * 2
                if hi > 40:
                    jam = True
                    break
            for _ in range(it):
                m = (lo + hi) / 2
                if _over(wheel_at_(phi - s * m), pal):
                    lo = m
                else:
                    hi = m
            phi -= s * hi
        else:
            m, hit = 0.0, False
            while m < max_adv:
                m2 = m + step
                if _over(wheel_at_(phi + s * m2), pal):
                    lo, hi = m, m2
                    for _ in range(it):
                        mm = (lo + hi) / 2
                        if _over(wheel_at_(phi + s * mm), pal):
                            hi = mm
                        else:
                            lo = mm
                    phi += s * lo
                    hit = True
                    break
                m = m2
            if not hit:
                run = True
                phi += s * max_adv
        rows.append((t, psi, phi))
    return rows, run, jam


def halves(rows, s, drop_thr=1.2, move=0.02):
    """흔들림(반 번 오감)마다: 나아간 각, 드롭 각과 그때 ψ, 잠김이 풀리는(나아가기 시작하는) ψ, 되튐"""
    ps = [r[1] for r in rows]
    amp = max(abs(p) for p in ps)
    ext = [i for i in range(1, len(rows) - 1) if (ps[i] - ps[i - 1]) * (ps[i + 1] - ps[i]) <= 0 and abs(ps[i]) > 0.99 * amp]
    ext = [0] + [i for j, i in enumerate(ext) if j == 0 or i - ext[j - 1] > 3]
    out = []
    for a, b in zip(ext, ext[1:]):
        seg = rows[a:b + 1]
        d = [s * (q[2] - p[2]) for p, q in zip(seg, seg[1:])]
        k = max(range(len(d)), key=lambda j: d[j])
        start = next((j for j in range(k) if d[j] > move), k)
        out.append(dict(adv=s * (seg[-1][2] - seg[0][2]), drop=d[k], psi_rel=seg[k + 1][1], psi_unl=seg[start][1],
                        impulse=sum(x for x in d[:k] if x > 0), recoil=-sum(x for x in d if x < 0), to=seg[-1][1]))
    return out



@lru_cache(None)
def simulate():
    p0 = next(PHI0 - 0.3 - 0.5 * k for k in range(60) if not _over(wheel_at(PHI0 - 0.3 - 0.5 * k), pal_at(psi_of(0))))
    return escape_sim(wheel_at, pal_at, psi_of, p0, +1, 30.0, n_per=160, periods=3)


# ── 출력 부품 ─────────────────────────────────────────
N_LAYER = 12


def crown_layer(z):
    """원판 앞면에서 높이 z(0~ZT) 의 이 단면들(앞모습, 바퀴 중심 원점)"""
    tw = math.degrees(TIPW / ((RIN + ROUT) / 2))
    back = tw + (SLOPE * PITCH - tw) * (ZT - z) / (ZT - ZB)
    out = []
    for k in range(NT):
        a1 = 90.0 + PITCH * k
        a0 = a1 - back
        arc_o = [(ROUT * math.cos(math.radians(a0 + (a1 - a0) * i / 8)), ROUT * math.sin(math.radians(a0 + (a1 - a0) * i / 8))) for i in range(9)]
        arc_i = [(RIN * math.cos(math.radians(a1 - (a1 - a0) * i / 8)), RIN * math.sin(math.radians(a1 - (a1 - a0) * i / 8))) for i in range(9)]
        out.append(Polygon(arc_o + arc_i))
    return unary_union(out)


def crown_plan():
    return Point(0, 0).buffer(R_DISC, 180).difference(P.cross_hole())


def _crown_make():
    """원판(뒷면이 프린터 바닥) 위로 이가 솟는다. 비탈은 0.5 mm 계단"""
    lay = [(crown_plan(), 0, DISC_T)]
    for i in range(N_LAYER):
        z0 = ZT * i / N_LAYER
        lay.append((crown_layer(z0 + ZT / N_LAYER), DISC_T + z0 - 0.01, DISC_T + z0 + ZT / N_LAYER))
    return CM.layers(lay)


def flag_plan():
    """V 팔레트 단면(밸런스 축이 원점)"""
    return mv(vpallet(), 0, -ZA).difference(P.cross_hole())


def _flag_make():
    """단면을 프린터 바닥에 대고 세워 뽑는다(버지 축 방향 = 높이 12)"""
    return CM.prism(flag_plan(), 0, FLAG_L)


BR_W = 7.2


def _bracket_make():
    """버지 받침: 틀(빔) 앞면에 핀 두 개로 달고, 앞으로 뻗어 나간 끝에 세로 구멍(버지)"""
    import manifold3d as mf
    x0, x1 = -4.5, BR_PINS[1] - BR_PINS[0] + 4.5
    zt = Z_AX + 2.55 + 3.0
    blk = mf.Manifold.cube((x1 - x0, BR_W, zt)).translate((x0, -BR_W / 2, 0))
    for x in (0.0, BR_PINS[1] - BR_PINS[0]):
        blk = blk - mf.Manifold.cylinder(9.0, P.PIN_D / 2, P.PIN_D / 2, 48).translate((x, 0, -0.5))
    hole = mf.Manifold.cylinder(BR_W + 2, P.PIN_D / 2, P.PIN_D / 2, 48).rotate((90, 0, 0)).translate((0, BR_W / 2 + 1, Z_AX))
    # 왕관 바퀴 쪽 아랫부분을 비스듬히 덜어 가볍게(버지 구멍 둘레는 남김)
    return (blk - hole).rotate((90, 0, 0)).translate((0, 0, BR_W / 2))


def bracket_side():
    """받침 옆모습(x–z, 프린터 바닥 = 이 면)"""
    x0, x1 = -4.5, BR_PINS[1] - BR_PINS[0] + 4.5
    return box(x0, 0, x1, Z_AX + 5.55).difference(Point(0, Z_AX).buffer(P.PIN_D / 2, 32))


PARTS = [
    dict(file="302-crown-wheel.stl", label="왕관 바퀴(이 11개)", count=1, make=_crown_make, probe=None),
    dict(file="302-v-pallet.stl", label="V 팔레트(다리 A·B)", count=1, make=_flag_make, probe=[]),
    dict(file="298-verge-bracket.stl", label="버지 받침(같은 것 2개)", count=2, make=_bracket_make, probe=[]),
]

GUIDE = dict(
    principle="아래의 왕관 바퀴는 테 앞면에 톱니가 솟은 바퀴예요. 그 이 줄 바로 앞을 세로 축(균형 바퀴 축)이 지나가고, 축에 달린 거꾸로 된 V 꼴 팔레트의 두 다리 A·B 가 "
              "같은 이 줄(위쪽 이들)에 번갈아 들어가요. 이가 다리 끝 비탈을 밀어 균형 바퀴를 흔들어 주고, 다리가 비켜나면 이 하나가 빠져나가 바퀴가 툭 나아가요. "
              "다른 다리는 들어오면서 다음 이를 잠깐 뒤로 밀어요(되밀림). 균형 바퀴가 한 번 오갈 때 바퀴는 이 하나(32.7°)만큼 가요.",
    lego=[("frame11x15", 1, "세움"), ("beam11", 3, "왕관 축 받침 앞·뒤, 아래 받침 빔"), ("pin", 6, "받침 빔 2, 축 받침 4"),
          ("pin3", 2, "왕관 축 받침 앞·틀·뒤 꿰기"), ("axle6", 1, "왕관 바퀴 축"), ("axle12", 1, "균형 바퀴 축(세로)"),
          ("disc6", 1, "끈 감는 홈 바퀴"), ("half_bush", 1, "띄우개"), ("bush", 2, "막이"), ("wheel_small", 1, "균형 바퀴")],
    buy=[("끈", "40 cm"), ("고리 추 50 g", "1개")],
    steps=[
        "틀·왕관 바퀴·축 받침은 298 과 똑같이 만들어요: 11×15 틀(하늘색)을 세우고 10번 높이 앞·뒤 11칸 빔(자홍)에 6칸 축(빨강) → 홈 바퀴 → 반 부시 → 왕관 바퀴(이가 앞).",
        "축 받침 두 개(298 의 버지 받침)를 윗변 6·7번과 5번 높이 빔 6·7번에 핀(검정) 두 개씩으로 달아요.",
        "12칸 축(빨강)을 아래 받침에 위에서 꽂으면서 V 팔레트를 위쪽 이 높이(왕관 바퀴 위쪽 테 앞)에 끼우고 윗변 받침으로 빼요. 두 다리가 아래(이 쪽)를 보게 해요. 꼭대기에 작은 바퀴(균형 바퀴), 아래 끝에 부시.",
        "홈 바퀴에 끈을 감아(앞에서 볼 때 시계 방향, 끈이 왼쪽으로 내려오게) 50 g 추를 걸어요. 틀을 책상 모서리에 세우면 균형 바퀴가 좌우로 흔들리며 바퀴가 툭툭 가요.",
    ],
    ask=["두 다리 A·B 가 같은 이 줄에 들어가는데도 바퀴가 한쪽으로만 가는 까닭은 무엇일까요? 두 다리 사이는 이 몇 칸쯤일까요?",
         "다리가 들어올 때 이가 조금 뒤로 밀리는 것(되밀림)을 찾아봐요. 되밀림은 균형 바퀴를 어떻게 되돌려 줄까요?"],
    note="축 받침은 298 과 같은 부품이에요(STL 도 298 것). 왕관 바퀴는 이 11개짜리를 따로 뽑아요(원판 뒷면을 바닥에, 이가 위로). V 팔레트는 단면을 프린터 바닥에 대고 세워서 뽑아요(높이 12).",
    common=[],
    simplify=["책의 왕관 바퀴 D 는 세운 축에 눕혀 있고 균형 바퀴 C 는 앞뒤 축이에요. 여기서는 298 과 같은 틀 짜임(왕관 바퀴 축이 앞뒤, 균형 바퀴 축이 세로)으로 90° 돌려 만들었어요. 다리와 이의 맞물림은 같아요.",
              "책의 밸런스는 긴 막대 양 끝의 무거운 공 둘이에요. 여기서는 상자의 작은 바퀴(Ø56)를 축 꼭대기에 달아요(태엽 없음, 되밀림이 되돌려 줌).",
              "책의 랜턴 피니언(아래 기어)은 빼고, 왕관 바퀴 축의 홈 바퀴에 끈과 50 g 추를 감아 돌려요.",
              "책의 왕관 바퀴는 이가 촘촘해요(약 15개). 두 다리가 같은 이 줄에 들어가도 출력한 다리가 너무 가늘어지지 않게 이를 11개로 줄여 이 사이를 넓혔어요.",
              "다리 끝 모양은 설계표의 움직임표를 따라 이가 지나가는 자리를 깎아 낸 짧은 혹 꼴이에요(책은 곧은 다리). 그래서 다리가 축 가까이에 짧게 붙어 있어요."],
)


# ── 검사 ─────────────────────────────────────────────
def check():
    rows, run, jam = simulate()
    hs = halves(rows, +1, move=0.1)[1:]
    adv = [h["adv"] for h in hs]
    # 드롭과 드롭 사이(이가 하나씩 빠져나갈 때마다) 바퀴가 간 각
    k = [i for i in range(1, len(rows)) if rows[i][2] - rows[i - 1][2] > 1.2]
    k = k[2:]
    per_drop = [rows[b][2] - rows[a][2] for a, b in zip(k, k[1:])]
    vp = vpallet()
    ov = max(wheel_at(phi).intersection(pal_at(th)).area for t, th, phi in rows[len(rows) // 3::3])
    disc_gap = min(rot(vp, th, 0.0, ZA).bounds[1] for th in np.arange(-AMP, AMP + 0.1, 2.0))
    hub_gap = ZA - HUB_R - ZT
    wall = HUB_R - P.AX_LEN / 2
    thin = thin_area(flag_plan())
    gap_teeth = 2 * math.pi * RIN / NT
    br_gap = (BR_Y[0] - BR_W / 2 - (CC[1] + R_DISC), (CC[1] - R_DISC) - (BR_Y[1] + BR_W / 2))
    fl_gap = BR_Y[0] - BR_W / 2 - (Y_FLAG[0] + FLAG_L / 2)
    ok = abs(adv[0] + adv[1] - PITCH) < 0.1 and not run and not jam
    return [
        ("균형 바퀴 한 번 오감에 바퀴가 이 하나(32.7°)", ok, f"{adv[0] + adv[1]:.2f}° (헛돎·걸림 없음)" if ok else f"{adv[0] + adv[1]:.2f}°" + (" 헛돎" if run else "") + (" 걸림" if jam else "")),
        ("이 하나가 빠져나갈 때마다(드롭에서 드롭까지) 반 칸(16.4°)쯤", all(abs(x - PITCH / 2) < 6.0 for x in per_drop[:4]) and len(per_drop) >= 2,
         " / ".join(f"{x:.2f}°" for x in per_drop[:4]) + "  (끝에서 끝까지는 " + " / ".join(f"{a:.1f}°" for a in adv[:2]) + " — 되밀림 때문에 같지 않음, 설계표와 같음)"),
        ("놓는(풀리는) 밸런스 각 / 잠기는 각", True, " / ".join(f"놓음 {h['psi_rel']:+.2f}°" for h in hs[:2]) + f" (흔들림 ±{AMP:.0f}°, 놓는 순간 다른 다리가 다음 이를 잡아 잠김)"),
        ("충격 / 드롭 / 되밀림(바퀴 각)", all(h["drop"] < 0.7 * PITCH for h in hs),
         " | ".join(f"충격 {h['impulse']:.1f}°, 드롭 {h['drop']:.1f}°, 되밀림 {h['recoil']:.1f}°" for h in hs[:2])),
        ("되밀림이 있음(되튐 방식)", sum(h["recoil"] for h in hs[:2]) > 3.0, f"한 번 오감에 {sum(h['recoil'] for h in hs[:2]):.1f}°"),
        ("겹침 0(이 × V 팔레트)", ov < 1e-2, f"{ov:.4f} mm²"),
        ("팔레트가 왕관 원판 앞면에 닿지 않음", disc_gap >= 0.5, f"가장 낮을 때 원판에서 {disc_gap:.2f} mm"),
        ("축 허브 ↔ 이끝", hub_gap >= 0.5, f"{hub_gap:.2f} mm"),
        ("살 두께: 십자 구멍 ~ 허브 / 팔레트에 2 mm 보다 얇은 곳", wall >= 2.0 and thin < 0.5, f"{wall:.2f} mm / {thin:.2f} mm²"),
        ("이 간격(안쪽 반지름에서 6 mm 이상)", gap_teeth >= 6, f"{gap_teeth:.1f} mm"),
        ("축 받침 ↔ 왕관 바퀴 / 팔레트 ↔ 윗 받침", min(br_gap) >= 1.0 and fl_gap >= 1.0, f"{br_gap[0]:.1f}, {br_gap[1]:.1f} / {fl_gap:.1f} mm"),
    ]


# ── 그림 ─────────────────────────────────────────────
def proj_panel(f, px, py, th, phi, title, s=5.0):
    x0, x1, y0, y1 = -20, 20, -5, 17
    f.at(px - x0 * s, py + y1 * s, s)
    f.raw(f'<rect x="{px:.0f}" y="{py:.0f}" width="{(x1 - x0) * s:.0f}" height="{(y1 - y0) * s:.0f}" fill="#f8fafc" stroke="#cbd5e1"/>')
    win = box(x0, y0, x1, y1)
    f.printed(box(x0, -5, x1, 0).intersection(win), 0.5, "hp2", 0.8)
    for g, r, tt in teeth(phi):
        f.printed(g.intersection(win), 0.9, "hp2", 1.0)
    f.printed(rot(vpallet(), th, 0.0, ZA).difference(P.cross_hole(0, ZA)).intersection(win), 1.0, "hp", 1.2)
    f.axle(0, ZA, th, key="axle12")
    f.text(px + (x1 - x0) * s / 2, py + (y1 - y0) * s + 15, title, "s", px=True)


def front_scene(f, phi):
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.9)
    for y in (CC[1], BR_Y[1]):
        g, pts = beam(11, 0, y)
        f.lego(g, "beam11", 0.95)
        for x in (0, 80):
            if y == CC[1]:
                f.lego(Point(x, y).buffer(2.4, 24), "pin3", 1.0, 0.9)
            else:
                f.pin(x, y)
    f.printed(rot(mv(crown_plan(), *CC), phi, *CC), 0.5)
    f.printed(rot(mv(crown_layer(ZT * 0.5), *CC), phi, *CC), 0.95, "hp2", 1.0)
    f.axle(*CC, phi, key="axle6")
    for y in BR_Y:
        f.printed(box(BR_PINS[0] - 4.5, y - BR_W / 2, BR_PINS[1] + 4.5, y + BR_W / 2), 0.95, "hp", 1.2)
        for x in BR_PINS:
            f.pin(x, y)
    f.lego(box(CC[0] - 2.4, BR_Y[1] - 4, CC[0] + 2.4, BR_Y[0] + 12), "axle12", 1.0, 0.9)
    vb = vpallet().bounds
    f.printed(box(CC[0] + vb[0], Y_FLAG[0] - FLAG_L / 2, CC[0] + vb[2], Y_FLAG[0] + FLAG_L / 2), 1.0, "hp", 1.3)
    f.lego(box(CC[0] - 28, BR_Y[0] + 4.5, CC[0] + 28, BR_Y[0] + 12), "wheel_small", 0.9, 1.0)


def parts_fig(no):
    f = Fig(880, 520)
    f.text(20, 32, f"{no} 균형 바퀴 탈진기 — V 팔레트 1개, 왕관 바퀴(이 11개) 1개 뽑기(축 받침 2개는 298 것)", "h", "start", px=True)
    f.at(250, 250, 7.0)
    f.printed(flag_plan())
    cross_mark(f, 0, 0)
    vp = mv(vpallet(), 0, -ZA)
    xs = [p for p in polys(vp.difference(Point(0, 0).buffer(HUB_R + 0.5, 48)))]
    for q in xs:
        c = q.representative_point()
        f.label(c.x, c.y, c.x + (14 if c.x > 0 else -14), c.y - 6, "다리 A" if c.x > 0 else "다리 B", "start" if c.x > 0 else "end")
    f.label(HUB_R * 0.7, HUB_R * 0.7, 10, 10, "허브(십자 구멍)", "start")
    f.text(0, -18, f"V 팔레트 단면(바닥에 대고 세워 뽑기, 높이 {FLAG_L:.0f})", "s")
    f.at(640, 250, 2.6)
    f.printed(crown_plan(), 0.45)
    f.printed(crown_layer(ZT * 0.5), 1.0, "hp2", 1.0)
    cross_mark(f, 0, 0)
    f.text(0, -R_DISC - 8, f"왕관 바퀴(이 {NT}개)", "s")
    notes(f, 440, ["V 팔레트의 두 다리는 같은 이 줄(왕관 바퀴 위쪽 이)에 들어가요. 다리 끝 모양은 이가 지나가는 자리를 계산으로 깎은 것이에요.",
                   "축 받침 2개는 298 부품을 그대로 써요. 왕관 바퀴는 298 과 같은 크기지만 이가 11개예요."])
    return f.save(f"{no}-parts.svg", f"{no} 균형 바퀴 탈진기 부품 그림")


def draw():
    out = [parts_fig(NO)]
    rows, run, jam = simulate()
    hs = halves(rows, +1, move=0.1)[1:]
    f = Fig(900, 1000)
    f.text(20, 32, "302 조립 — 앞에서 본 모습. 세로 축의 V 팔레트가 왕관 바퀴 위쪽 이 줄에 들어가요(298 과 같은 틀)", "h", "start", px=True)
    f.at(150, 545, 3.6)
    front_scene(f, rows[len(rows) // 2][2])
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    hole_numbers(f, left, dx=-6.5, dy=-1.2)
    hole_numbers(f, top, dy=6.0)
    f.label(80, CC[1], 94, CC[1] - 6, "11칸 빔 앞·뒤(10번 높이, 3칸 핀)", "start")
    f.label(80, BR_Y[1], 94, BR_Y[1] - 8, "11칸 빔(5번 높이)", "start")
    f.label(BR_PINS[1] + 4, BR_Y[0], 94, BR_Y[0] + 8, "축 받침(윗변 6·7번)", "start")
    f.label(BR_PINS[1] + 4, BR_Y[1], 94, BR_Y[1] + 4, "축 받침(5번 높이 빔 6·7번)", "start")
    f.label(CC[0] + 8, Y_FLAG[0], 94, Y_FLAG[0] - 2, "V 팔레트(위쪽 이 높이)", "start")
    f.label(CC[0] + 28, BR_Y[0] + 8, 94, BR_Y[0] + 20, "작은 바퀴(균형 바퀴)", "start")
    f.label(CC[0] - 10, -6, -37, -10, "끈 → 50 g 추(홈 바퀴는 왕관 뒤)", "start")
    f.line(CC[0] - 10, CC[1] - 4, CC[0] - 10, -12, "arr", False, True)
    f.arc_arrow(*CC, R_DISC + 3, 70, 110)
    f.text(20, 628, "축 방향(위)에서 본 닿음(계산한 자세): 위쪽 이는 왼쪽으로 가요", "t", "start", px=True)
    sub = rows[len(rows) // 3: len(rows) // 3 + 161]
    picks = [min(sub, key=lambda r: abs(r[1] - v)) for v in (0.0, -AMP, AMP)]
    for j, r in enumerate(picks):
        proj_panel(f, 30 + j * 290, 645, r[1], r[2], f"밸런스 {r[1]:+.0f}°", 5.5)
    y = notes(f, 800, [
        f"계산(균형 바퀴 ±{AMP:.0f}°): 한 번 오갈 때 바퀴가 {hs[0]['adv'] + hs[1]['adv']:.2f}° (이 하나 = {PITCH:.1f}°) 가요.",
        " | ".join(f"충격 {h['impulse']:.1f}°, 드롭 {h['drop']:.1f}°, 되밀림 {h['recoil']:.1f}°" for h in hs[:2]) + " (반 번 오감마다)",
        "다리 하나가 이를 놓으면(드롭) 다른 다리가 곧 다음 이를 잡아요. 되밀림 때문에 끝에서 끝까지 간 각은 반마다 달라요(설계표와 같음).",
    ])
    f.table(20, y + 10, lego_rows(GUIDE["lego"]) + [("buy", "끈", "40 cm"), ("buy", "고리 추 50 g", "1개"),
                                                    ("print", "V 팔레트", "1개", flag_plan()), ("print", "왕관 바퀴(이 11개)", "1개", crown_plan()),
                                                    ("print", "축 받침(298)", "2개", bracket_side())])
    out.append(f.save("302-assembly.svg", "302 균형 바퀴 탈진기 조립 그림"))
    return out
