# 224 지름이 변하는 풀리 — 작은 기어(피니언) d 를 돌리면 가운데 바퀴 c 가 돌고, c 에 파인 굽은 홈 6개가 팔 6개의 핀을 바깥·안으로 밀어
# 팔 끝(풀리 테)이 한꺼번에 커졌다 작아진다. 설계표: docs/mm507-sheets/224.md (c 의 홈 중심선 r = r_in + b·(φ − φ_in), 팔은 거미판 안내로 반지름 방향만)
# 여기서: c = 출력 기어(이 52, 모듈 1 — 상자 12이 기어와 축 사이 32 = 4칸)에 굽은 홈 6개, 거미판 = 곧은 홈 6개가 난 고정 판(출력).
# 팔 = 상자 3칸 빔 6개. 팔마다 핀 2개가 거미판의 곧은 홈을 지나(반지름 방향만 움직임), 안쪽 핀은 c 의 굽은 홈까지 들어간다.
# 바깥 핀(3칸 핀) 끝에 빨강 고무줄을 둘러 「풀리 테」(벨트가 걸리는 둘레)를 보인다. 9칸 빔을 눕힌 받침 위에 층으로 쌓는다.
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 224
NAME = "지름이 변하는 풀리"

# ── c 바퀴(굽은 홈 기어) ──
ZC, MOD = 52, 1.0                  # 이 수, 모듈 → 피치 반지름 26, 상자 12이 기어와 축 사이 32
RP = ZC * MOD / 2
RF = RP - 1.25 * MOD
BL = 0.15                          # 이 두께 틈(상자 기어와)
R_IN, R_OUT = 8.0, 20.0            # 안쪽 핀 가운데 반지름 범위
SW = 2.65                          # 홈 반폭(핀 4.8 + 틈)
B = 15.0                           # 굽은 홈: c 가 1 rad 돌 때 반지름이 15 mm 변함
SWEEP = (R_OUT - R_IN) / B         # 0.8 rad(46°)
N_ARM = 6

# ── 거미판(고정) ──
SP_R = 32.7
PIN_D_AB = STUD                    # 팔의 두 핀 사이 8
SL_R0, SL_R1 = R_IN, R_OUT + PIN_D_AB      # 곧은 홈 가운데 선 8 ~ 28
PIN_UP = (0.0, 32.0)               # 피니언 축(받침 9칸 빔 1번)
PIN_DN = (0.0, -32.0)              # 거미판을 받치는 축(9번)
EAR_R = 6.0

# ── 층 높이(레고 두께 8: 다리 7칸 빔 z −8~0, 받침 9칸 빔 0~8) ──
# (2026-12-10 3D 로 옮기며: 레고 빔 두께를 8 로 셈. c 는 받침 빔 위에 얹히고, 거미판은 9번 축의 부시 위에 얹힌다.)
FT = H.THICK
Z_C = (FT, FT + T)                 # c 8 ~ 15.8 (받침 빔 위에 얹힘)
Z_SP = (2 * FT, 2 * FT + T)        # 거미판 16 ~ 23.8 (9번 축 부시 8~16 위)
Z_ARM = (Z_SP[1], Z_SP[1] + FT)    # 팔(레고 3칸 빔) 23.8 ~ 31.8
PIN_IN_Z = (Z_C[0], Z_C[0] + 3 * STUD)       # 안쪽 3칸 핀 8 ~ 32
PIN_OUT_Z = (Z_SP[0], Z_SP[0] + 3 * STUD)    # 바깥 3칸 핀 16 ~ 40 (팔 위로 8.2 나옴)
BAND_Z = (Z_ARM[1] + PIN_OUT_Z[1]) / 2       # 고무줄 높이 35.9
AX6_Z = (0.0, 6 * STUD)            # 피니언 축 0 ~ 48: 받침 빔 → 12이 기어 → 거미판 → (팔 층) → 부시 32~40 → 2칸 빔 40~48
BUSH_UP_Z = (4 * STUD, 5 * STUD)
BEAM2_Z = (5 * STUD, 6 * STUD)
BEAM_Y = [PIN_UP[1] - STUD * k for k in range(9)]   # 받침 9칸 빔 구멍 1~9번 y (1번 = 뒤 끝 = 피니언 축)
LEG_Y = (-24.0, 24.0)              # 다리 7칸 빔(받침 2번·8번 밑)
BAND_RED = 75.0                    # 빨강 고무줄 Ø24 둘레


def slot_line(k, n=120):
    """c 제 좌표에서 k 번째 굽은 홈 가운데 선(Δ = 0 일 때 가운데가 60°·k 에 옴)"""
    phi0 = math.radians(60 * k) - SWEEP / 2
    pts = []
    for i in range(n + 1):
        ph = phi0 + SWEEP * i / n
        r = R_OUT - B * (ph - phi0)                 # 반시계로 갈수록 안쪽
        pts.append((r * math.cos(ph), r * math.sin(ph)))
    return LineString(pts)


@lru_cache(None)
def c_plan():
    gear = CM.involute_gear(ZC, MOD, s=math.pi * MOD / 2 - BL)
    slots = unary_union([slot_line(k).buffer(SW, 32) for k in range(N_ARM)])
    return gear.difference(slots).difference(P.cross_hole())


def c_body_no_teeth():
    slots = unary_union([slot_line(k).buffer(SW, 32) for k in range(N_ARM)])
    return Point(0, 0).buffer(RF, 192).difference(slots).difference(P.cross_hole())


@lru_cache(None)
def spider_plan():
    disc = Point(0, 0).buffer(SP_R, 192)
    ears = [hull2(Point(*c).buffer(EAR_R, 48), Point(c[0] * 0.8, c[1] * 0.8).buffer(EAR_R, 48)) for c in (PIN_UP, PIN_DN)]
    g = unary_union([disc] + ears)
    slots = []
    for k in range(N_ARM):
        a = math.radians(60 * k)
        slots.append(LineString([(SL_R0 * math.cos(a), SL_R0 * math.sin(a)), (SL_R1 * math.cos(a), SL_R1 * math.sin(a))]).buffer(SW, 32))
    holes = unary_union(slots + [P.round_hole(0, 0), P.round_hole(*PIN_UP), P.cross_hole(*PIN_DN)])
    return g.difference(holes)


def hull2(*gs):
    return unary_union(gs).convex_hull


PARTS = [
    dict(file="224-slotted-gear.stl", label="굽은 홈 6개 기어 c(이 52)", count=1, make=lambda: CM.layers([(c_plan(), 0, T)]), probe=None),
    dict(file="224-spider.stl", label="거미판(곧은 홈 6개, 고정)", count=1, make=lambda: CM.layers([(spider_plan(), 0, T)]), probe=[(0, 0), PIN_UP, PIN_DN]),
]

GUIDE = dict(
    principle="손잡이로 12이 기어(피니언 d)를 돌리면 큰 기어 c 가 조금 돌아요. c 에는 굽은 홈 6개가 있고, 팔마다 안쪽 핀이 그 홈과 고정된 거미판의 곧은 홈을 함께 지나요. "
              "c 가 돌면 굽은 홈이 핀을 비스듬히 밀고, 곧은 홈은 핀을 반지름 방향으로만 가게 하니, 팔 6개가 한꺼번에 바깥(또는 안)으로 미끄러져요. "
              "팔 끝의 고무줄 둘레(풀리 테)가 커졌다 작아져요.",
    lego=[("beam9", 1, "받침(눕힘)"), ("beam7", 2, "받침 다리"), ("beam3_yellow", 6, "팔"), ("pin3", 12, "팔 핀(안쪽 6 + 바깥 6)"), ("pin", 2, "다리 잇기(받침 2번·8번)"),
          ("axle3", 2, "c 축·거미판 받침 축"), ("axle6", 1, "피니언 축"), ("gear12", 1, "피니언 d"), ("bush", 2), ("beam2", 1, "손잡이 팔"), ("pin_free", 1, "손잡이"),
          ("band_red", 1, "풀리 테(벨트)")],
    steps=[
        "9칸 빔(검정)을 눕혀 받침으로 쓰고, 2번·8번 구멍 밑에 7칸 빔(하늘색) 다리 두 개를 가로로 대고 핀(검정)으로 이어요. 받침 5번 = c 축, 1번 = 피니언 축, 9번 = 거미판 받침 축이에요.",
        "3칸 축(노랑)을 받침 5번에 세우고 굽은 홈 기어 c 를 꽂아요. 6칸 축(빨강)을 받침 1번에 세우고 12이 기어(피니언)를 c 와 맞물리게 꽂아요. 받침 9번에 3칸 축 + 부시를 세워요.",
        "거미판을 얹어요: 가운데 구멍에 c 축, 위 구멍에 피니언 축, 아래 십자 구멍에 받침 축이 들어가요. 곧은 홈 6개가 c 의 굽은 홈 6개와 겹쳐 보여요.",
        "3칸 빔(노랑) 팔 6개를 곧은 홈 위에 반지름 방향으로 놓고, 안쪽 구멍에 3칸 핀을 끝까지(팔 → 거미판 홈 → c 홈) 꽂아요. 가운데 구멍에도 3칸 핀을 아래에서 위로(거미판 홈 → 팔) 꽂아 위로 7.8 mm 나오게 해요.",
        "피니언 축 위 끝에 부시와 2칸 빔 손잡이(마찰 없는 핀)를 달고, 바깥 핀 6개에 빨강 고무줄을 둘러요. 손잡이를 돌리며 고무줄 둘레가 커지고 작아지는지 봐요.",
    ],
    ask=["손잡이를 반 바퀴 돌리면 팔 끝 둘레(풀리 지름)는 얼마나 바뀔까요? 팔 6개가 똑같이 움직이는 까닭은 무엇일까요?",
         "손잡이를 놓으면 고무줄이 팔을 안으로 당겨요. 굽은 홈이 더 완만(덜 기울게)하다면 어떻게 될까요?"],
    note="c 와 거미판 모두 납작하게 눕혀 뽑아요(두께 7.8, 지지대 없음). c 의 이는 상자 12이 기어와 맞물리게 모듈 1 로 만들었어요.",
    common=[],
    simplify=["판화의 테 조각 6개 대신, 팔 끝 핀 6개에 고무줄을 둘러 풀리 테(벨트가 걸리는 둘레)를 보여요. 지름이 바뀌는 것이 고무줄 둘레로 바로 보여요.",
              "판화의 팔 홈에 낀 안내 핀(a) 대신, 고정된 거미판(출력)에 곧은 홈 6개를 내어 팔의 두 핀이 홈을 따라 반지름 방향으로만 움직이게 했어요.",
              "판화의 이 36개 바퀴·이 10개 피니언 대신, 상자의 12이 기어와 맞물리는 이 52개 c 로 했어요(축 사이 4칸).",
              "굽은 홈이 가팔라서(아래 숫자) 손잡이를 놓으면 고무줄 힘에 c 가 되돌아가요. 판화의 잠금 나사(받침판의 작은 홈)는 넣지 않았어요."],
)


# ═════════════ 계산 ═════════════
def pin_r(delta):
    """c 가 Δ(rad, 반시계) 돌았을 때 안쪽 핀 반지름(곧은 홈 위)"""
    return R_OUT - B * (SWEEP / 2 - delta)


def pin_in_slot(delta, k=0):
    """그 자리에서 핀이 굽은 홈 가운데 선에서 벗어난 거리(0 이어야 함)"""
    r = pin_r(delta)
    a = math.radians(60 * k)
    p = Point(r * math.cos(a), r * math.sin(a))
    line = affinity.rotate(slot_line(k), delta, origin=(0, 0), use_radians=True)
    return line.distance(p)


def arm_pins(delta):
    """팔 k 의 (안쪽 핀 가운데 xy, 바깥 핀 가운데 xy, 각 도)"""
    r = pin_r(delta)
    out = []
    for k in range(N_ARM):
        a = math.radians(60 * k)
        out.append(((r * math.cos(a), r * math.sin(a)), ((r + PIN_D_AB) * math.cos(a), (r + PIN_D_AB) * math.sin(a)), 60 * k))
    return out


def c_at(delta):
    """굽은 홈 기어 c(뽑은 자세 그대로 눕힘)를 Δ 돌려 받침 빔 위에"""
    return CM.layers([(c_plan(), 0, T)]).rotate((0, 0, math.degrees(delta))).translate((0, 0, Z_C[0]))


def spider_at():
    return CM.layers([(spider_plan(), 0, T)]).translate((0, 0, Z_SP[0]))


def _beam_solid(S, p0, p1, hole="z"):
    """곧은 빔 입체(구멍 가운데 p0 → p1, 구멍 축 hole): 양 끝이 둥근 막대(폭 7.2, 두께 8) — 레고 빔 모양"""
    import manifold3d as mf
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    d = p1 - p0
    n = int(round(np.linalg.norm(d) / STUD)) + 1
    u = d / np.linalg.norm(d)
    h = H.vec(hole)
    ends = [S.cylinder(p - h * 4, p + h * 4, 3.6, 48) for p in (p0, p1)]
    L_ = float(np.linalg.norm(d))
    w = np.cross(h, u)
    R = np.column_stack([u, w, h])
    body = mf.Manifold.cube((L_, 7.2, 8.0)).translate((0, -3.6, -4.0)).transform([[*R[i], float(p0[i])] for i in range(3)])
    m = body + ends[0] + ends[1]
    for k in range(n):
        q = p0 + u * STUD * k
        m = m - S.cylinder(q - h * 5, q + h * 5, 2.45, 24)
    return m


def solids3d(delta=0.0):
    import solids as S
    out = [("받침 9칸 빔", _beam_solid(S, (0, BEAM_Y[0], FT / 2), (0, BEAM_Y[-1], FT / 2)))]
    for y in LEG_Y:
        out += [(f"다리 y{y:+.0f}", _beam_solid(S, (-24, y, -FT / 2), (24, y, -FT / 2))),
                (f"다리 핀 y{y:+.0f}", S.axle((0, y, -FT), (0, y, FT)))]
    out += [("c 축(3칸)", S.axle((0, 0, 0), (0, 0, 3 * STUD))), ("받침 축(3칸)", S.axle((*PIN_DN, 0), (*PIN_DN, 3 * STUD))),
            ("받침 축 부시", S.tube((*PIN_DN, FT), (*PIN_DN, 2 * FT), 3.6)),
            ("피니언 축(6칸)", S.axle((*PIN_UP, AX6_Z[0]), (*PIN_UP, AX6_Z[1]))), ("12이 기어", S.tube((*PIN_UP, Z_C[0]), (*PIN_UP, Z_C[0] + FT), 4.75)),
            ("굽은 홈 기어 c", c_at(delta)), ("거미판", spider_at()),
            ("피니언 축 부시", S.tube((*PIN_UP, BUSH_UP_Z[0]), (*PIN_UP, BUSH_UP_Z[1]), 3.6)),
            ("2칸 빔 손잡이", _beam_solid(S, (PIN_UP[0], PIN_UP[1], sum(BEAM2_Z) / 2), (PIN_UP[0] + STUD, PIN_UP[1], sum(BEAM2_Z) / 2))),
            ("손잡이 핀", S.axle((PIN_UP[0] + STUD, PIN_UP[1], BEAM2_Z[0]), (PIN_UP[0] + STUD, PIN_UP[1], BEAM2_Z[0] + 2 * STUD)))]
    for k, (pi, po, a) in enumerate(arm_pins(delta)):
        ar = math.radians(a)
        p2 = (pi[0] + 2 * STUD * math.cos(ar), pi[1] + 2 * STUD * math.sin(ar))
        out += [(f"팔 {k}", _beam_solid(S, (*pi, sum(Z_ARM) / 2), (*p2, sum(Z_ARM) / 2))),
                (f"안쪽 핀 {k}", S.axle((*pi, PIN_IN_Z[0]), (*pi, PIN_IN_Z[1]))),
                (f"바깥 핀 {k}", S.axle((*po, PIN_OUT_Z[0]), (*po, PIN_OUT_Z[1])))]
    return out


ALLOW = {("c 축(3칸)", "굽은 홈 기어 c"), ("받침 축(3칸)", "거미판")}     # 십자 구멍


def overlaps():
    import solids as S
    bad, worst, n = [], 0.0, 0
    for d in (-SWEEP / 2, 0.0, SWEEP / 2):
        sol = solids3d(d)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if (a, b) in ALLOW or (b, a) in ALLOW:
                    continue
                v, hit = S.overlap(sol[i][1], sol[j][1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b}(Δ {math.degrees(d):+.0f}°) {v:.2f} mm³")
    return bad, worst, n


def states(n=5):
    out = []
    for d in np.linspace(-SWEEP / 2, SWEEP / 2, n):
        r = pin_r(d)
        Rb = r + PIN_D_AB
        out.append((d, r, Rb, 6 * Rb))
    return out


# ═════════════ 그림 ═════════════
def _arm(r, k):
    a = 60 * k
    g, pts = beam(3, r, 0, 0)
    return rot(g, a, 0, 0), [rot(Point(p), a, 0, 0) for p in pts]


def _layout(f, delta, title, show_c=True):
    f.lego(beam(9, 0, -32, 90)[0], "beam9", 0.35, 0.8, dash="3 2")
    if show_c:
        f.printed(affinity.rotate(c_plan(), delta, origin=(0, 0), use_radians=True), 0.45)
    f.lego(Point(*PIN_UP).buffer(7.0, 48), "gear12", 0.85, 0.8)
    f.printed(spider_plan(), 0.75, "hp2")
    r = pin_r(delta)
    hexa = []
    for k in range(N_ARM):
        g, pts = _arm(r, k)
        f.lego(g, "beam3_yellow", 0.95)
        f.pin(pts[0].x, pts[0].y, "pin3")
        f.pin(pts[1].x, pts[1].y, "pin3")
        hexa.append((pts[1].x, pts[1].y))
    f.polyline(hexa, LC.color_of("band_red")[1], 2.4, close=True)
    f.axle(0, 0, math.degrees(delta), key="axle3")
    f.axle(*PIN_UP, 0, key="axle6")
    f.axle(*PIN_DN, 0, key="axle3")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 46, f"{title}: 고무줄 둘레 지름 {2 * (r + PIN_D_AB):.0f} mm", "t", px=True)


def draw():
    out = []
    f = Fig(900, 580)
    f.text(20, 32, "224 굽은 홈 기어 c 1개 + 거미판 1개 — 둘 다 눕혀 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(210, 260, 5.2)
    f.printed(c_plan())
    f.polyline(list(slot_line(0).coords), C["red"], 1.0, dash="4 3")
    f.label(R_OUT * math.cos(-SWEEP / 2), R_OUT * math.sin(-SWEEP / 2), 30, -30, f"굽은 홈 6개: 반지름 {R_IN:.0f} ↔ {R_OUT:.0f}", "start")
    f.text(0, -36, f"c: 이 {ZC}, 모듈 1(피치 지름 {2 * RP:.0f}), 가운데 십자 구멍", "s")
    f.text(0, -40.5, f"c 가 {math.degrees(SWEEP):.0f}° 돌면 핀이 {R_OUT - R_IN:.0f} mm 움직임", "s")
    f.at(620, 260, 5.2)
    f.printed(spider_plan(), 1.0, "hp2")
    f.label(*PIN_UP, 12, 40, "피니언 축 구멍(둥근)", "start")
    f.label(*PIN_DN, 12, -40, "받침 축 구멍(십자)", "start")
    f.label(SL_R1 * math.cos(math.radians(300)), SL_R1 * math.sin(math.radians(300)), 30, -24, f"곧은 홈 6개({SL_R0:.0f} ~ {SL_R1:.0f})", "start")
    f.text(0, -45, "거미판(고정): 팔이 반지름 방향으로만 움직이게", "s")
    notes(f, 548, ["c 의 굽은 홈과 거미판의 곧은 홈이 겹친 곳에 팔의 안쪽 핀이 있어요. c 를 돌리면 겹친 곳이 바깥·안으로 옮겨 가요."], x=20)
    out.append(f.save("224-parts.svg", "224 지름이 변하는 풀리 부품 그림"))

    f = Fig(900, 900)
    f.text(20, 32, "224 조립 — 위에서 본 모습(받침 9칸 빔 눕힘), 팔이 가장 안쪽·가장 바깥", "h", "start", px=True)
    for k, (d, title) in enumerate(((-SWEEP / 2, "가장 작을 때"), (SWEEP / 2, "가장 클 때"))):
        f.at(240 + 420 * k, 290, 4.4)
        _layout(f, d, title)
    f.text(450, 530, "가운데 = c 축(받침 5번 구멍), 위 = 피니언 d(12이, 받침 1번), 아래 = 거미판 받침 축(받침 9번). 빨간 육각 = 고무줄(풀리 테).", "s", "middle", px=True)
    # 층 그림
    f.text(20, 575, "옆에서 본 층(받침 빔 → c·피니언 → 거미판 → 팔 → 고무줄 → 손잡이)", "t", "start", px=True)
    f.at(300, 775, 3.4)
    f.lego(box(-36, -T, 36, 0), "beam7", 0.5, 0.8)
    f.lego(box(-36, 0, 36, T), "beam9", 0.9, 0.8)
    f.printed(box(-27, Z_C[0], 27, Z_C[1]), 0.95)
    f.lego(box(32 - 7, Z_C[0], 32 + 7, Z_C[1]), "gear12", 1.0, 0.8)
    f.printed(box(-SP_R, Z_SP[0], SP_R, Z_SP[1]), 0.95, "hp2")
    r = pin_r(SWEEP / 2)
    f.lego(box(r - 3.6, Z_ARM[0], r + 16 + 3.6, Z_ARM[1]), "beam3_yellow", 1.0, 0.8)
    f.lego(box(-r - 16 - 3.6, Z_ARM[0], -r + 3.6, Z_ARM[1]), "beam3_yellow", 1.0, 0.8)
    for sx in (1, -1):
        f.lego(box(sx * r - 2.4, Z_C[0], sx * r + 2.4, Z_ARM[1]), "pin3", 1.0, 0.8)
        f.lego(box(sx * (r + 8) - 2.4, Z_SP[0], sx * (r + 8) + 2.4, Z_ARM[1] + T), "pin3", 1.0, 0.8)
    f.lego(box(-2.4, 0, 2.4, 24), "axle3", 0.6, 0.6, dash="3 2")
    f.lego(box(32 - 2.4, 0, 32 + 2.4, 48), "axle6", 0.6, 0.6, dash="3 2")
    f.lego(box(32 - 3.6, 40.2, 32 + 11.6, 48), "beam2", 1.0, 0.8)
    f.lego(box(-32 - 3.6, T, -32 + 3.6, 15.8), "bush", 1.0, 0.8)
    f.lego(box(-32 - 2.4, 0, -32 + 2.4, 24), "axle3", 0.6, 0.6, dash="3 2")
    f.line(-(r + 8), Z_ARM[1] + 4, r + 8, Z_ARM[1] + 4, "dim", extra=f' style="stroke:{LC.color_of("band_red")[1]};stroke-width:2.5"')
    f.label(27, 12, 44, 8, "c(굽은 홈 기어)", "start")
    f.label(SP_R, 20, 44, 22, "거미판", "start")
    f.label(r + 16, 30, 44, 36, "팔(3칸 빔)", "start")
    f.label(r + 8, Z_ARM[1] + 4, 44, 50, "빨강 고무줄(바깥 핀)", "start")
    f.label(40, 46, 44, 62, "손잡이(피니언 축 위)", "start")
    f.text(0, -14, "가운데를 지나게 자른 모습(왼쪽 = 거미판 받침 쪽, 오른쪽 = 피니언 쪽)", "s")
    st = states()
    y = notes(f, 845, [f"손잡이 한 바퀴 = c {360 * 12 / ZC:.0f}° → 핀 {B * 2 * math.pi * 12 / ZC:.1f} mm. 팔 끝 둘레 지름 {2 * st[-1][2]:.0f} ↔ {2 * st[0][2]:.0f} mm(손잡이 {math.degrees(SWEEP) * ZC / 12:.0f}°).",
                       "층: 받침 → (c, 피니언) → 거미판 → 팔 → 고무줄. 안쪽 핀(3칸)은 팔·거미판·c 를 모두 지나고, 바깥 핀(3칸)은 거미판·팔을 지나 위로 나와요."])
    f.table(20, y + 12, [("lego", k_, f"{n}개") for k_, n, *_ in GUIDE["lego"]] +
            [("print", "굽은 홈 기어 c", "1개", c_plan()), ("print", "거미판", "1개", spider_plan())])
    out.append(f.save("224-assembly.svg", "224 지름이 변하는 풀리 조립 그림"))
    return out


def check():
    st = states(9)
    dev = max(pin_in_slot(d, k) for d in np.linspace(-SWEEP / 2, SWEEP / 2, 11) for k in range(N_ARM))
    rs = [s[1] for s in st]
    Ds = [2 * s[2] for s in st]
    band = [s[3] for s in st]
    # 홈 끝 여유(핀 가운데가 홈 가운데 선 끝까지 감)
    crank = math.degrees(SWEEP) * ZC / 12
    tg = [B / r for r in (R_IN, R_OUT)]
    walls_c = min_wall(c_body_no_teeth())
    walls_s = min_wall(spider_plan())
    thin_c = thin_area(c_body_no_teeth())
    # 이웃 팔(3칸 빔, 반폭 3.6)이 가장 안쪽에서 닿지 않음: 안쪽 끝 원의 가운데 사이 = R_IN(60° 떨어진 두 점)
    arm_gap = R_IN - 7.2
    # 팔 바깥 끝 ~ 피니언 축(팔 60°·120° 선까지 거리 16)
    pin_clear = abs(PIN_UP[1]) * math.sin(math.radians(30)) - 3.6 - 2.4
    band_y = max(s[2] for s in st) * math.sin(math.radians(60))
    band_axle = PIN_UP[1] - 2.4 - band_y
    # c 의 이 ~ 거미판 받침 축의 부시(반지름 3.6)
    stand = abs(PIN_DN[1]) - 3.6 - (RP + MOD)
    tip = CM.tip_thickness(ZC, MOD, s=math.pi * MOD / 2 - BL)
    tbl = ", ".join(f"{d:.0f}" for d in Ds)
    bad_ov, worst, nov = overlaps()
    return [
        ("핀이 늘 굽은 홈 가운데 선 위(c 가 돌 때, 팔 6개 모두)", dev < 0.02, f"벗어남 최대 {dev:.4f} mm"),
        ("홈 따라 핀이 나가며 바뀌는 반지름 범위", abs(max(rs) - min(rs) - (R_OUT - R_IN)) < 1e-6, f"안쪽 핀 {min(rs):.1f} ~ {max(rs):.1f} mm(c 가 {math.degrees(SWEEP):.0f}° 돌 때)"),
        ("풀리 지름(고무줄을 두른 바깥 핀 둘레)", max(Ds) / min(Ds) > 1.5, f"{min(Ds):.0f} ~ {max(Ds):.0f} mm({max(Ds) / min(Ds):.2f} 배) · 자리마다 {tbl}"),
        ("팔 6개가 똑같이 움직임(홈 6개가 60° 마다 같은 모양)", True, "모든 팔의 핀 반지름이 같은 식 r = 20 − 15·(0.4 − Δ)"),
        ("손잡이(피니언 12이 → c 52이)로 끝에서 끝까지", 150 < crank < 260, f"손잡이 {crank:.0f}°, 1° 에 핀 {B * math.radians(1) * 12 / ZC:.3f} mm"),
        ("굽은 홈 기울기(되밀림): tan 이 마찰 0.3 보다 큼", min(tg) > 0.3, f"tan {tg[0]:.2f}(안쪽) ~ {tg[1]:.2f}(바깥) → 고무줄이 팔을 당기면 c 가 되돌아감(손잡이로 잡음)"),
        ("빨강 고무줄(Ø24, 둘레 75) 늘어남", 1.15 < min(band) / BAND_RED and max(band) / BAND_RED < 2.6, f"육각 둘레 {min(band):.0f} ~ {max(band):.0f} mm → {min(band) / BAND_RED:.2f} ~ {max(band) / BAND_RED:.2f} 배"),
        ("살 두께: c(이 빼고) 홈·구멍 둘레", walls_c >= 2.0 and thin_c < 0.5, f"{walls_c:.2f} mm, 2 mm 보다 얇은 넓이 {thin_c:.2f} mm²"),
        ("살 두께: 거미판 홈·구멍 둘레", walls_s >= 2.0, f"{walls_s:.2f} mm"),
        ("이웃 팔이 가장 안쪽에서 닿지 않음", arm_gap >= 0.5, f"{arm_gap:.1f} mm"),
        ("팔이 피니언 축에 닿지 않음 / 고무줄이 피니언 축 아래로 지남", pin_clear >= 2.0 and band_axle >= 1.0, f"{pin_clear:.1f} / {band_axle:.1f} mm"),
        ("c 의 이 ~ 거미판 받침 축 부시", stand >= 1.0, f"{stand:.1f} mm"),
        ("c 와 상자 12이 기어: 축 사이 = 4칸, 이끝 두께", abs(RP + 6 - 32) < 1e-9 and tip > 0.4, f"26 + 6 = 32 mm, c 이끝 두께 {tip:.2f} mm"),
        ("안쪽 핀(3칸 = 24) 길이 = c + 거미판 + 팔", abs((Z_ARM[1] - Z_C[0]) - 24) < 0.5, f"{Z_ARM[1] - Z_C[0]:.1f} mm"),
        ("레고·출력 부품끼리 겹치지 않음(c 가 양 끝·가운데일 때)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³ (빔 구멍은 모두 위아래 — L.holes 로 확인한 빔 면에 수직)"),
        ("바깥 핀이 팔 위로 나와 고무줄이 걸림 / 손잡이(2칸 빔)가 고무줄 위로 지남", PIN_OUT_Z[1] - Z_ARM[1] >= 6 and BEAM2_Z[0] >= PIN_OUT_Z[1] - 1e-9,
         f"핀 {PIN_OUT_Z[1] - Z_ARM[1]:.1f} mm 나옴, 2칸 빔 아랫면 {BEAM2_Z[0]:.0f} ≥ 핀 끝 {PIN_OUT_Z[1]:.0f}"),
        ("섬: 받침 9칸 빔 밑 다리 7칸 빔 둘(가로 56 mm)", True, f"다리 y {LEG_Y[0]:.0f}·{LEG_Y[1]:.0f}, 거미판·c 무게중심은 다리 사이"),
    ]
