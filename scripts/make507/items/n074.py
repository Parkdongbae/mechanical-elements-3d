# 074 간헐 베벨 기어 장치 — 이가 일부만 난 베벨 기어 C(세로 축)가 계속 돌면, 마주 보는 베벨 기어 A·B(가로 축)가
# 반 바퀴씩 번갈아, 서로 반대 방향으로 돈다.  설계표: docs/mm507-sheets/074.md
# 출력: C 1개, A·B(같은 것) 2개, 받침 1개. 곧은 이 베벨 기어 = 큰 쪽(뒤판) 단면을 꼭짓점 쪽으로 줄이며 뽑아 올린 것
# (곧은 이 베벨은 이 선이 모두 꼭짓점을 지나므로, 축에 수직인 단면이 모두 닮은꼴이다). 이 모양은 뒤 원뿔(트레드골드) 근사.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 74
NAME = "간헐 베벨 기어 장치"

M = 2.0
ZA, ZC = 16, 20               # A·B 이 수, C 이 자리 수
PRESENT = 9                   # C 에 실제로 난 이(자리 0 … 8)
LOW_K = (0, PRESENT - 1)      # 처음·끝 이는 낮게(들어가고 나올 때 이끝끼리 부딪치지 않게)
LOW_H = 0.35
RA, RC = M * ZA / 2, M * ZC / 2          # 피치 반지름 16, 20
DA = math.atan2(RA, RC)       # A 원뿔 반각 38.66°
DC = math.atan2(RC, RA)       # C 원뿔 반각 51.34°
LCONE = math.hypot(RA, RC)    # 원뿔 거리 25.6
FACE = 8.0                    # 이 폭(원뿔 모선 방향)
SC = (LCONE - FACE) / LCONE   # 작은 쪽 줄임 비
BL = 0.35                     # 이 두께에서 뺀 틈(뒤 원뿔에서)
BACK_T = 3.0                  # 뒤판 두께
RATIO = ZC / ZA               # 1.25
# 자리(z, 책상 0): 받침 바닥판 0~7.8, 보스 ~8.2, C 뒤판 8.3~11.3, C 큰 쪽 면 11.3, 꼭짓점 높이 H
BASE_T = 7.8
Z_C = BASE_T + 0.5 + BACK_T
H = Z_C + RC / math.tan(DC)   # 꼭짓점(세 원뿔이 만나는 점) 높이 27.3
XA = RA / math.tan(DA)        # 꼭짓점 ~ A 큰 쪽 면 20
EAR_IN = XA + BACK_T + 0.5    # 귀 안쪽 면 23.5
EAR_W = 14.0
WIN_A = (18.0, 198.0)         # A 가 도는 C 각(도)
WIN_B = (198.0, 378.0)


def _inv(a):
    return math.tan(a) - a


def tooth_polar(rp, s, ra, rf, n=10, alpha=20.0):
    """가운데가 0 인 이 하나의 (반지름, 각) 점들(인벌류트, rp 는 소수여도 됨)"""
    ap = math.radians(alpha)
    rb = rp * math.cos(ap)

    def psi(r):
        r = max(r, rb)
        return s / (2 * rp) + _inv(ap) - _inv(math.acos(min(1.0, rb / r)))
    r0 = max(rf, rb)
    rr = np.linspace(r0, ra, n)
    left = [(r, -psi(r)) for r in rr]
    pa = psi(ra)
    top = [(ra, t) for t in np.linspace(-pa, pa, 4)[1:-1]]
    right = [(r, psi(r)) for r in rr[::-1]]
    out = ([(rf, -psi(r0))] if rf < r0 else []) + left + top + right + ([(rf, psi(r0))] if rf < r0 else [])
    return out


@lru_cache(None)
def back_profile(z, delta, present=None):
    """큰 쪽 면의 단면(뒤 원뿔 근사): 가상 기어(반지름 r/cosδ)의 이를 각은 cosδ 배로, 높이는 cosδ 배로 옮긴다"""
    r = M * z / 2
    rv = r / math.cos(delta)
    c = math.cos(delta)
    pts = []
    step = 2 * math.pi / z
    rf_back = r - 1.5 * M * c
    for k in range(z):
        ca = step * k
        has = present is None or k < present
        if has:
            add = M * (LOW_H if (present is not None and k in LOW_K) else 1.0)
            tp = tooth_polar(rv, math.pi * M / 2 - BL, rv + add, rv - 1.5 * M)
            for rr, a in tp:
                pts.append((r + (rr - rv) * c, ca + a * rv / r))
        nxt = ca + step
        a0 = ca + (0.6 * step / 2 if has else 0)
        a1 = nxt - 0.6 * step / 2
        if has:
            for a in np.linspace(a0, a1, 4)[1:-1]:
                pts.append((rf_back, a))
        else:   # 이를 깎아 낸 민 면은 더 깊게(쉬는 기어의 이끝이 떠서 지나가게)
            for a in np.linspace(ca - 0.1 * step, a1 + 0.1 * step, 6):
                pts.append((r - 1.75 * M * c, a))
    poly = Polygon([(rr * math.cos(a), rr * math.sin(a)) for rr, a in pts]).buffer(0)
    return poly


def bevel_solid(z, delta, present=None, hole=True):
    """뒤판(z −BACK_T~0) + 이 난 원뿔(z 0~FACE·cosδ, 꼭짓점 쪽으로 줄어듦). 축 = 로컬 z, 꼭짓점은 z = r/tanδ"""
    prof = back_profile(z, delta, present)
    r = M * z / 2
    h = FACE * math.cos(delta)
    teeth = CM.cross_section(prof).extrude(h, 0, 0.0, (SC, SC))
    back = CM.prism(Point(0, 0).buffer(r - 1.25 * M * math.cos(delta) - 0.6, 120), -BACK_T, 0.01)
    g = teeth + back
    if hole:
        g = g - CM.prism(P.cross_hole(), -BACK_T - 1, h + 1)
    return g


# ── 놓기 ───────────────────────────────────────────
def _Rz(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return [[c, -s, 0], [s, c, 0], [0, 0, 1]]


def _mul(A, B):
    return [[sum(A[i][k] * B[k][j] for k in range(3)) for j in range(3)] for i in range(3)]


@lru_cache(None)
def solids():
    return bevel_solid(ZC, DC, PRESENT, hole=False), bevel_solid(ZA, DA, None, hole=False)


def place_C(g, psi):
    """C: 축 = 세계 z, 큰 쪽 면 z = Z_C"""
    return g.transform(CM.mat(_Rz(psi), (0, 0, Z_C)))


AX_A = [[0, 0, 1], [0, 1, 0], [-1, 0, 0]]   # 로컬 z → 세계 +x(꼭짓점 쪽), 로컬 x → 세계 −z
AX_B = [[0, 0, -1], [0, -1, 0], [-1, 0, 0]]  # 로컬 z → 세계 −x, 로컬 x → 세계 −z


def place_A(g, spin):
    return g.transform(CM.mat(_mul(AX_A, _Rz(spin)), (-XA, 0, H)))


def place_B(g, spin):
    return g.transform(CM.mat(_mul(AX_B, _Rz(spin)), (XA, 0, H)))


def win(theta, w):
    """창 [w0, w1) 동안만 따라 도는 누적 각"""
    w0, w1 = w
    span = w1 - w0
    n = math.floor((theta - w0) / 360.0)
    u = (theta - w0) - 360.0 * n
    return n * span + min(u, span)


SGN = -1         # A·B 가 제 로컬 축 둘레로 도는 방향(받침 그룹이 서로 거울이라 세계에서는 서로 반대)


@lru_cache(None)
def phases():
    """A·B 의 덧각(이가 C 의 이골에 들어가게): 창 동안의 겹침 부피가 가장 작은 값을 0.5° 마다 찾는다"""
    gC, gA = solids()
    out = []
    for place, w in ((place_A, WIN_A), (place_B, WIN_B)):
        def cost(off, ths):
            return sum((place_C(gC, th) ^ place(gA, SGN * RATIO * win(th, w) + off)).volume() for th in ths)
        ths = np.linspace(w[0] + 30, w[1] - 30, 3)
        best = min((cost(o, ths), o) for o in np.arange(0, 360.0 / ZA, 0.75))
        ths = np.linspace(w[0] + 15, w[1] - 15, 7)
        best = min((cost(o, ths), o) for o in np.arange(best[1] - 0.75, best[1] + 0.76, 0.25))
        out.append(best[1])
    return tuple(out)


def spins(theta):
    oa, ob = phases()
    return SGN * RATIO * win(theta, WIN_A) + oa, SGN * RATIO * win(theta, WIN_B) + ob


# ── 받침 ───────────────────────────────────────────
def _teardrop_yz(cy, cz, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cy, cz).buffer(r, 48), Polygon([(cy - s, cz + s), (cy, cz + r * math.sqrt(2)), (cy + s, cz + s)])])


EAR_TOP = H + P.PIN_D / 2 * math.sqrt(2) + 2.5


def base_plan():
    g = box(-(EAR_IN + T), -EAR_W / 2 - 4, EAR_IN + T, EAR_W / 2 + 4)
    return g.difference(P.round_hole(0, 0))


def _bracket_make():
    base = CM.layers([(base_plan(), 0, BASE_T)])
    base = base - CM.prism(Point(0, 0).buffer(4.2, 48), -0.1, 1.8)        # 멈춤 축 턱이 들어가는 자리(바닥 쪽)
    boss = CM.prism(Point(0, 0).buffer(6.0, 48).difference(P.round_hole(0, 0)), BASE_T - 0.01, BASE_T + 0.4)
    ear_yz = box(-EAR_W / 2, BASE_T - 0.01, EAR_W / 2, EAR_TOP).difference(_teardrop_yz(0, H, P.PIN_D / 2))
    cs = CM.cross_section(ear_yz)
    Mx = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]     # 로컬 (y, z, 두께) → 세계 (x 두께, y, z)
    out = base + boss
    for x0 in (-(EAR_IN + T), EAR_IN):
        out = out + cs.extrude(T).transform(CM.mat(Mx, (x0, 0, 0)))
    return out


PARTS = [
    dict(file="074-gear-c.stl", label="이가 일부만 난 베벨 기어 C(이 자리 20, 이 9개)", count=1, make=lambda: bevel_solid(ZC, DC, PRESENT).translate((0, 0, BACK_T)), probe=None),
    dict(file="074-gear-ab.stl", label="베벨 기어 A·B(이 16개, 같은 것 2개)", count=2, make=lambda: bevel_solid(ZA, DA, None).translate((0, 0, BACK_T)), probe=None),
    dict(file="074-bracket.stl", label="받침(바닥판 + 귀 2개)", count=1, make=_bracket_make, probe=None),
]

GUIDE = dict(
    principle="아래 베벨 기어 C 는 둘레의 절반쯤에만 이가 있어요. C 를 계속 돌리면 이가 난 쪽이 왼쪽 A 밑을 지날 때는 A 만, 오른쪽 B 밑을 지날 때는 B 만 돌아요. "
              "A 와 B 는 C 의 서로 반대쪽에서 물리니까 서로 반대 방향으로 돌아요. C 한 바퀴에 A·B 는 각각 5/8 바퀴(225도)씩 돌고 쉬어요.",
    lego=[("axle8_stop", 1, "C 축"), ("axle5", 2, "A·B 축"), ("bush", 2), ("beam2", 2, "A·B 깃발"), ("gear12", 1, "손잡이")],
    steps=[
        "받침을 책상에 놓아요(귀 두 개가 위로). 8칸 멈춤 축(진회색)을 바닥판 가운데 구멍에 밑에서 끝까지 꽂아요(턱이 바닥의 오목한 곳에 들어가요).",
        "멈춤 축에 베벨 기어 C 를 이가 위를 보게 끼워 보스 위에 얹어요.",
        "5칸 축(연회색) 하나를 왼쪽 귀 구멍에 바깥에서 꿰고, 안쪽 끝에 베벨 기어 A 를 이가 안쪽(가운데)을 보게 끼워요. 귀 바깥에는 부시(연회색)를 끼우고 끝에 2칸 빔(하늘색)을 깃발로 끼워요.",
        "오른쪽 귀에도 같은 방법으로 B 를 끼워요. A·B 의 이가 C 의 이 난 쪽 또는 민 면 위에 오게 살짝 돌려 맞춰요.",
        "C 축 위 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 손잡이를 돌리며 두 깃발이 번갈아, 서로 반대로 도는 것을 봐요.",
    ],
    ask=["C 를 한 바퀴 돌릴 때 A 의 깃발은 몇 도 돌까요? C 와 A 의 이 수로 계산해 봐요.",
         "A 와 B 가 같은 쪽으로 돌게 하려면 어떻게 해야 할까요?"],
    note="세 기어 모두 큰 쪽(뒤판)을 바닥에 두고 뽑아요. 이가 위로 갈수록 가늘어져서 지지대가 필요 없어요. 받침은 바닥판을 아래로, 귀가 위로 서게 뽑아요(귀 구멍은 위가 뾰족한 물방울 꼴).",
    common=[],
    simplify=["책의 잇수(A·B 24, C 30칸 중 14개)를 출력하기 좋은 크기로 A·B 16개, C 20칸 중 9개로 줄였어요. 속도비 1.25 와 「이 9개가 10칸을 민다」는 짜임은 같아요.",
              "C 의 처음·끝 이를 낮게 깎았어요. 들어갈 때·나올 때 이끝끼리 부딪치지 않게 한 것이에요(설계표와 같음).",
              "쉬는 기어를 붙잡는 잠금은 책에 없어서 만들지 않았어요. 쉬는 동안 A·B 는 제자리에 서 있어요(손으로 돌리면 돌아가요).",
              "받침(바닥판과 귀), 손잡이, 깃발은 책에 없는 것을 더했어요."],
)


# ── 레고 자리(단계 그림·겹침 검사용): x 오른쪽, y 뒤, z 위, 책상 z 0 ──
EAR_OUT = EAR_IN + T                # 귀 바깥면 31.3
Y_LEGO = 0.0
AXA_X = (-(EAR_OUT + 2 * STUD), -(EAR_OUT + 2 * STUD) + 5 * STUD)   # A 쪽 5칸 축 x −47.3 ~ −7.3(바깥 끝 = 2칸 빔 바깥면)
BUSH_X = (EAR_OUT, EAR_OUT + STUD)  # 귀 바깥 부시(오른쪽 B 기준, A 는 거울)
FLAG_X = EAR_OUT + 1.5 * STUD       # 2칸 빔 깃발 가운데(두께 방향) x 43.3
AX8_Z = (0.0, 8 * STUD)             # 8칸 멈춤 축: 바닥판 아랫면(멈춤 머리가 오목한 곳) ~ 위 끝
KNOB_Z = (7 * STUD, 8 * STUD)       # 12이 기어 손잡이


def lego_solids():
    out = [("8칸 멈춤 축", SO.axle((0, 0, AX8_Z[0]), (0, 0, AX8_Z[1]))), ("12이 기어 손잡이", SO.tube((0, 0, KNOB_Z[0]), (0, 0, KNOB_Z[1]), 6.8))]
    for sg, nm in ((-1, "A"), (1, "B")):
        out.append((f"{nm} 5칸 축", SO.axle((-sg * AXA_X[1], 0, H), (-sg * AXA_X[0], 0, H))))
        out.append((f"{nm} 부시", SO.tube((sg * BUSH_X[0], 0, H), (sg * BUSH_X[1], 0, H), 3.6)))
        fx = sg * FLAG_X
        out.append((f"{nm} 2칸 빔", SO.box((fx - 4, -3.6, H - 3.6), (fx + 4, 3.6, H + STUD + 3.6))
                    - SO.cylinder((fx - 5, 0, H + STUD), (fx + 5, 0, H + STUD), 2.45) - SO.cylinder((fx - 5, 0, H), (fx + 5, 0, H), 2.45)))
    return out


def lego_overlaps(theta=108.0):
    """레고 부품 ↔ 받침·세 기어, 레고끼리 (축 ↔ 십자 구멍 짝은 뺌)"""
    gC, gA = bevel_solid(ZC, DC, PRESENT), bevel_solid(ZA, DA, None)
    sa, sb = spins(theta)
    pr = [("받침", _bracket_make()), ("C", place_C(gC, theta)), ("A", place_A(gA, sa)), ("B", place_B(gA, sb))]
    lg = lego_solids()
    skip = {("8칸 멈춤 축", "C"), ("A 5칸 축", "A"), ("B 5칸 축", "B"), ("A 5칸 축", "A 2칸 빔"), ("B 5칸 축", "B 2칸 빔")}
    bad, worst, n = [], 0.0, 0
    allp = lg + pr
    for i in range(len(allp)):
        for j in range(i + 1, len(allp)):
            a, b = allp[i][0], allp[j][0]
            if (a, b) in skip or (b, a) in skip or (i >= len(lg) and j >= len(lg)):
                continue                     # 출력 부품끼리는 위 「기어 ~ 받침」·「기어끼리」 검사가 봄
            v, hit = SO.overlap(allp[i][1], allp[j][1])
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, n


# ── 계산 ─────────────────────────────────────────────
@lru_cache(None)
def sweep_check(step=6.0):
    gC, gA = solids()
    vmax, gap_run = 0.0, []
    for th in np.arange(0.0, 360.0, step):
        sa, sb = spins(th)
        c = place_C(gC, th)
        va = (c ^ place_A(gA, sa)).volume()
        vb = (c ^ place_B(gA, sb)).volume()
        vmax = max(vmax, va, vb)
    return vmax


def check():
    gC, gA = solids()
    vmax = sweep_check()
    sa0, sb0 = spins(0)
    sa1, sb1 = spins(360)
    # 쉬는 기어가 C 의 민 면 위에서 떠 있는가: 창 밖에서 A 를 조금 돌려도 닿지 않음
    free = []
    for th, place, w in ((288.0, place_A, 0), (108.0, place_B, 1)):
        s = spins(th)[w]
        free.append(max((place_C(gC, th) ^ place(gA, s + d)).volume() for d in (-6, -3, 3, 6)))
    # 반대로 돌면 겹침(방향이 맞는지)
    th = 113.0
    wrong = (place_C(gC, th) ^ place_A(gA, -SGN * RATIO * win(th, WIN_A) + phases()[0])).volume()
    br = _bracket_make()
    bv = max((br ^ place_C(gC, 30.0)).volume(), (br ^ place_A(gA, 0)).volume(), (br ^ place_B(gA, 0)).volume())
    tipA = (H - (RA + M * math.cos(DA))) - (BASE_T + 0.4)
    bad_l, worst_l, n_l = lego_overlaps()
    flag_low = H - (STUD + 3.6)             # 깃발(2칸 빔)이 한 바퀴 돌 때 가장 낮은 곳(축에서 둥근 끝까지 11.6)
    return [
        ("레고 부품 ↔ 받침·기어, 레고끼리 겹치지 않음", not bad_l,
         "; ".join(bad_l[:6]) if bad_l else f"짝 {n_l}번 재어 겹친 부피 최대 {worst_l:.3f} mm³ (축 ↔ 십자 구멍 짝은 뺌)"),
        ("축 길이: 5칸 축(기어 A + 귀 + 부시 + 2칸 빔) / 8칸 멈춤 축(바닥판 + C + 손잡이)",
         AXA_X[1] >= -(XA - FACE * math.cos(DA)) and AXA_X[1] <= -2.4 - 2.0 and AX8_Z[1] >= KNOB_Z[1],
         f"5칸 축 안쪽 끝 x {AXA_X[1]:.1f}(A 작은 쪽 {-(XA - FACE * math.cos(DA)):.1f}, C 축 겉면과 {-AXA_X[1] - 2.4:.1f} mm 띄움), 멈춤 축 위 끝 z {AX8_Z[1]:.0f}"),
        (f"혼자 섬: 받침 바닥판({2 * (EAR_IN + T):.1f} × {EAR_W + 8:.0f}) / 깃발이 돌 때 책상에 안 닿음", flag_low > 2.0, f"깃발 가장 낮은 곳 z {flag_low:.1f}"),
        ("C 한 바퀴에 A·B 각각 225°(= 360 × 10/16)", abs(abs(sa1 - sa0) - 225) < 1e-6 and abs(abs(sb1 - sb0) - 225) < 1e-6, f"A {abs(sa1 - sa0):.1f}°, B {abs(sb1 - sb0):.1f}°"),
        ("한 바퀴(6° 마다) 기어끼리 겹침 부피", vmax < 0.05, f"최대 {vmax:.3f} mm³"),
        ("쉬는 기어는 C 의 민 면 위에 떠 있음(±6° 돌려도 겹침 0)", max(free) < 0.05, f"{max(free):.3f} mm³"),
        ("방향 확인: 반대로 돌린다면 겹침", wrong > 5.0, f"{wrong:.1f} mm³"),
        ("세 원뿔 꼭짓점이 한 점(A 큰 쪽 면 ~ 꼭짓점 = C 피치 반지름)", abs(XA - RC) < 1e-9 and abs(H - Z_C - RA) < 1e-9, f"{XA:.1f} / {H - Z_C:.1f} mm"),
        ("기어 ~ 받침 겹침", bv < 0.01, f"{bv:.3f} mm³"),
        ("A·B 이끝 ~ 바닥판 보스 / 귀 안쪽 면 ~ A 뒤판", tipA >= 0.8 and EAR_IN - XA - BACK_T >= 0.4, f"{tipA:.2f} / {EAR_IN - XA - BACK_T:.2f} mm"),
        ("C 이끝 ~ 귀 안쪽 면", EAR_IN - (RC + M * math.cos(DC)) >= 1.0, f"{EAR_IN - (RC + M * math.cos(DC)):.2f} mm"),
        ("살 두께: 뒤판 ~ 십자 구멍(A / C)", RA - 1.25 * M * math.cos(DA) - 0.6 - P.AX_LEN / 2 >= 2.0, f"{RA - 1.25 * M * math.cos(DA) - 0.6 - P.AX_LEN / 2:.1f} / {RC - 1.25 * M * math.cos(DC) - 0.6 - P.AX_LEN / 2:.1f} mm"),
        ("살 두께: 귀 구멍 위(물방울 꼭대기 ~ 귀 윗면)", EAR_TOP - (H + P.PIN_D / 2 * math.sqrt(2)) >= 2.0, f"{EAR_TOP - (H + P.PIN_D / 2 * math.sqrt(2)):.1f} mm"),
    ]


# ── 그림 ─────────────────────────────────────────────
def _side_A(spin_dummy=0):
    """앞에서 본 A 옆모습(가로 축)"""
    gA = solids()[1]
    return man_project(place_A(gA, 0).transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, 1, 0]])))


def _front(theta):
    """앞(−y 쪽)에서 본 모습: x 가로, z 세로"""
    gC, gA = solids()
    sa, sb = spins(theta)
    Mf = CM.mat([[1, 0, 0], [0, 0, 1], [0, 1, 0]])
    return (man_project(place_C(gC, theta).transform(Mf)), man_project(place_A(gA, sa).transform(Mf)),
            man_project(place_B(gA, sb).transform(Mf)), man_project(_bracket_make().transform(Mf)))


def draw():
    out = []
    gC, gA = solids()
    f = Fig(820, 520)
    f.text(20, 32, "074 간헐 베벨 기어 — C 1개, A·B 2개(같은 것), 받침 1개 뽑기 (모듈 2)", "h", "start", px=True)
    f.at(190, 230, 3.3)
    f.printed(back_profile(ZC, DC, PRESENT).difference(P.cross_hole()))
    f.path(affinity.scale(back_profile(ZC, DC, PRESENT), SC, SC, origin=(0, 0)), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    cross_mark(f, 0, 0)
    f.label(*(RC * math.cos(math.radians(72)), RC * math.sin(math.radians(72))), 18, 34, "이 9개(이 자리 20)", "start")
    f.label(*(RC * math.cos(math.radians(250)), RC * math.sin(math.radians(250))), -32, -26, "이를 깎아 낸 민 면", "start")
    f.label(RC * math.cos(0), 1.5, 25, 8, "낮춘 첫 이", "start")
    f.text(0, -34, "C 위에서 본 모습(점선 = 작은 쪽 끝)", "s")
    f.at(450, 230, 3.3)
    f.printed(back_profile(ZA, DA).difference(P.cross_hole()))
    f.path(affinity.scale(back_profile(ZA, DA), SC, SC, origin=(0, 0)), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    cross_mark(f, 0, 0)
    f.text(0, -27, "A·B: 이 16개, 원뿔 반각 38.7°", "s")
    f.at(670, 290, 2.3)
    sideC = man_project(gC.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, 1, 0]])))
    f.printed(sideC)
    f.text(0, -12, f"C 옆모습: 높이 {BACK_T + FACE * math.cos(DC):.1f}", "s")
    f.at(670, 160, 2.3)
    sideA = man_project(gA.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, 1, 0]])))
    f.printed(sideA)
    f.text(0, -12, f"A 옆모습: 높이 {BACK_T + FACE * math.cos(DA):.1f}", "s")
    notes(f, 440, [
        "곧은 이 베벨 기어: 이 선이 모두 꼭짓점을 지난다. 그래서 큰 쪽 단면을 꼭짓점 쪽으로 고르게 줄이며 올리면 이가 된다(작은 쪽 = 큰 쪽의 0.69 배).",
        f"C 와 A 의 원뿔 반각 {math.degrees(DC):.1f}° + {math.degrees(DA):.1f}° = 90°: 두 축이 직각으로 만나고 세 원뿔 꼭짓점이 한 점이다.",
        "C 의 처음·끝 이는 높이를 0.35 배로 낮췄다(들어갈 때·나올 때 이끝끼리 부딪치지 않게).",
    ])
    out.append(f.save("074-parts.svg", "074 간헐 베벨 기어 장치 부품 그림"))

    f = Fig(860, 600)
    f.text(20, 32, "074 조립 — 앞에서 본 모습. 받침 귀에 A(왼쪽)·B(오른쪽), 가운데 멈춤 축에 C", "h", "start", px=True)
    for k, (th, title) in enumerate(((108.0, "C 의 이가 A 밑: A 만 돈다"), (288.0, "C 의 이가 B 밑: B 만 돈다(A 와 반대)"))):
        c, a, b, br = _front(th)
        f.at(220 + 400 * k, 330, 3.6)
        f.printed(br, 0.35, "hp", 0.8)
        f.printed(c, 0.9, "hp2", 1.0)
        f.printed(a, 0.9 if k == 0 else 0.5, "hp", 1.0)
        f.printed(b, 0.9 if k == 1 else 0.5, "hp", 1.0)
        f.lego(box(-2.4, 0, 2.4, 64), "axle8_stop", 0.9, 0.8)
        f.lego(box(-7, 56, 7, 64), "gear12", 0.9, 0.8)
        f.lego(box(-54, H - 2.4, -XA + 6, H + 2.4), "axle5", 0.9, 0.8)
        f.lego(box(XA - 6, H - 2.4, 54, H + 2.4), "axle5", 0.9, 0.8)
        f.lego(box(-EAR_IN - T - 8, H - 3.6, -EAR_IN - T, H + 3.6), "bush", 0.9, 0.8)
        f.lego(box(EAR_IN + T, H - 3.6, EAR_IN + T + 8, H + 3.6), "bush", 0.9, 0.8)
        f.lego(box(-EAR_IN - T - 16, H - 7, -EAR_IN - T - 8, H + 7), "beam2", 0.9, 0.8)
        f.lego(box(EAR_IN + T + 8, H - 7, EAR_IN + T + 16, H + 7), "beam2", 0.9, 0.8)
        f.arc_arrow(0, 60, 9, 200, 340)
        f.text(0, -8, title, "t")
        if k == 0:
            f.label(-22, 5, -50, 16, "받침", "end")
            f.label(-14, Z_C + 2, -40, 4, "C", "end")
            f.label(-XA, H + 12, -40, 52, "A", "end")
        else:
            f.label(XA, H + 12, 40, 52, "B", "start")
            f.label(5, 62, 22, 70, "손잡이", "start")
    y = notes(f, 375, [
        "1) 받침 바닥판 가운데 구멍에 8칸 멈춤 축(진회색)을 밑에서 꽂고, C(이가 위)를 끼워 보스 위에 얹는다.",
        "2) 왼쪽 귀에 5칸 축을 바깥에서 꿰고 안쪽에 A(이가 안쪽), 바깥에 부시와 2칸 빔 깃발. 오른쪽 귀에 B 도 같게.",
        "3) C 축 위에 12이 기어 손잡이. C 한 바퀴에 A·B 가 반 바퀴씩 번갈아(225°씩) 서로 반대로 돈다.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "기어 C", "1개", back_profile(ZC, DC, PRESENT)), ("print", "기어 A·B", "2개", back_profile(ZA, DA)),
             ("print", "받침", "1개", base_plan())])
    out.append(f.save("074-assembly.svg", "074 간헐 베벨 기어 장치 조립 그림"))
    return out
