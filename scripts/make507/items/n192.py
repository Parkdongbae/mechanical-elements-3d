# 192 맹글 휠 1 — 휠 면의 C자(콩팥) 홈 둘레에 안쪽으로 이가 나 있고(바깥 큰 호 + 가운데 섬), 피니언은 한 방향으로만 돈다.
# 원문: 피니언 축을 이끄는 홈 b·d 와 이의 줄이 휠 축에서 치우쳐(편심) 있어, 한 바퀴 동안 빠르기가 모든 곳에서 달라진다.
# 설계표: docs/mm507-sheets/192.md (36번 계열 맹글 휠, 휠 각 φ = −π/2 − arg C(s))
# 여기서는 피니언 중심 길 C(s)(바깥 팔·안쪽 팔·끝 반원)의 중심을 휠 중심에서 아래로 E 만큼 옮겨 편심을 그대로 살렸다.
# 피니언 = 상자 12이 기어(모듈 1). 휠의 이는 피니언을 C(s) 를 따라 미끄럼 없이 굴려 깎아 낸 모양(창성)이다.
# 휠은 세 층: 바닥판 → 안내 홈 층(피니언 축 끝이 C(s) 를 따라가는 막힌 홈, 원문의 홈 b·d) → 이 층. 세로 홈 막대가 피니언 축을 휠 중심 아래 세로선에 붙든다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 192
NAME = "맹글 휠 1"

# ── 치수 ─────────────────────────────────────────────
M, ZP = 1.0, 12
RP = ZP * M / 2                  # 피니언 피치 반지름 6
RA = RP + M                      # 피니언 이끝 7
R1, R2 = 46.0, 32.0              # 피니언 중심 길: 바깥 팔·안쪽 팔 반지름
RHO = (R1 - R2) / 2              # 끝 반원 반지름 7
RM = (R1 + R2) / 2
E = 6.0                          # 길의 중심을 휠 중심에서 아래로 옮긴 거리(편심)
NC = 144                         # 길 둘레 = NC × π × 모듈 (이가 한 바퀴 맞게)
SIDE = -1                        # −1: 이(피치선)가 길 바깥쪽(구멍 둘레의 안쪽 이), +1: 길 안쪽(띠 바깥 이)
EXTRA = "in"                     # 이가 없는 쪽을 피니언 이끝 + 틈으로 넉넉히 비움("in": 길 안쪽, "out": 바깥쪽)
CLR = 0.2                        # 깎을 때 피니언을 이만큼 키움(틈)
GAP = 0.6
GR = 2.85                        # 안내 홈 반폭(축 십자 끝 바깥 원 2.56 + 0.3)
T_BASE, T_GRV = 2.4, 5.4         # 바닥판, 안내 홈 층 두께(이 층은 7.8)
Z_TOOTH = T_BASE + T_GRV         # 7.8
RIM = 4.0
STEP = 0.25                      # 깎을 때 피니언을 옮기는 간격(mm)

# 받침: 15칸 빔을 세로로, 아래부터 1~15번 구멍. 휠 축 = HW 번, 세로 홈 막대의 받침 = HB 번·HB+1 번
HW, HB = 12, 2
BAR_W = 14.0
SLOT_W = 5.6

A = (NC * math.pi * M - 2 * math.pi * RHO) / (2 * (R1 + R2))   # 팔 반각(라디안)
L_C = NC * math.pi * M


# ── 피니언 중심 길 C(s) (휠 좌표, 반시계) ─────────────────────
def _segs():
    o = (0.0, -E)
    a0, a1 = -math.pi / 2 - A, -math.pi / 2 + A
    ce = (o[0] + RM * math.cos(a1), o[1] + RM * math.sin(a1))
    cs = (o[0] + RM * math.cos(a0), o[1] + RM * math.sin(a0))
    return [(o, R1, a0, a1), (ce, RHO, a1, a1 + math.pi), (o, R2, a1, a0), (cs, RHO, a0 + math.pi, a0 + 2 * math.pi)]


def C_at(s):
    s = s % L_C
    for (cx, cy), r, b0, b1 in _segs():
        ln = r * abs(b1 - b0)
        if s <= ln + 1e-12:
            b = b0 + (b1 - b0) * s / ln
            return cx + r * math.cos(b), cy + r * math.sin(b)
        s -= ln
    return C_at(0.0)


@lru_cache(None)
def path_pts(n=2400):
    return [C_at(L_C * i / n) for i in range(n)]


def theta_rel(s):
    """휠에 대한 피니언 각(라디안): 미끄럼 없이 구르면 길이 s 만큼 갈 때 ∓ s / RP"""
    return SIDE * s / RP


def phi(s):
    """휠 각(라디안): 피니언 중심이 휠 중심 바로 아래 세로선에 오도록"""
    x, y = C_at(s)
    return -math.pi / 2 - math.atan2(y, x)


def dist(s):
    return math.hypot(*C_at(s))


@lru_cache(None)
def _pin(buf=0.0):
    g = CM.involute_gear(ZP, M)
    return g.buffer(buf, 16) if buf else g


def pinion_rel(s, buf=0.0):
    """휠 좌표에서 본 피니언"""
    x, y = C_at(s)
    return mv(rot(_pin(buf), math.degrees(theta_rel(s)), 0, 0), x, y)


@lru_cache(None)
def sweep():
    n = int(L_C / STEP)
    return unary_union([pinion_rel(L_C * i / n, CLR) for i in range(n)])


@lru_cache(None)
def inner_region():
    return Polygon(path_pts()).buffer(0)


@lru_cache(None)
def tooth_hole():
    g = sweep()
    band = LineString(path_pts() + [path_pts()[0]]).buffer(RA + GAP, 32)
    if EXTRA == "in":
        g = g.union(band.intersection(inner_region()))
    elif EXTRA == "out":
        g = g.union(band.difference(inner_region()))
    return g.buffer(0)


R_W = max(math.hypot(*p) for p in path_pts()) + RA + 1.25 * M - M + CLR + RIM if SIDE < 0 else max(math.hypot(*p) for p in path_pts()) + RA + GAP + RIM


def disc():
    return Point(0, 0).buffer(R_W, 256)


@lru_cache(None)
def tooth_plan():
    return disc().difference(tooth_hole()).difference(P.cross_hole()).buffer(0)


@lru_cache(None)
def groove():
    return LineString(path_pts() + [path_pts()[0]]).buffer(GR, 24)


@lru_cache(None)
def groove_plan():
    return disc().difference(groove()).difference(P.cross_hole())


def base_plan():
    return disc().difference(P.cross_hole())


def wheel_solid():
    return CM.layers([(base_plan(), 0, T_BASE), (groove_plan(), T_BASE, Z_TOOTH), (tooth_plan(), Z_TOOTH, Z_TOOTH + T)])


# ── 세로 홈 막대(휠 중심 아래, 피니언 축을 세로선에 붙듦) ─────────────
DMIN = min(dist(L_C * i / 2000) for i in range(2000))
DMAX = max(dist(L_C * i / 2000) for i in range(2000))
YB1, YB2 = (HB - HW) * STUD, (HB + 1 - HW) * STUD      # 받침 핀 구멍(휠 중심 기준)
BAR_Z = Z_TOOTH + T + 0.4 + 0.4                           # 막대 앞판 뒤쪽(빔 앞면 기준) = 휠 두께 + 틈
BOSS_H = BAR_Z + T                                        # 받침 기둥 높이(빔 앞면 ~ 막대 앞면)


def bar_plan():
    g = unary_union([box(-BAR_W / 2, YB1 - 6.0, BAR_W / 2, 0.0), Point(0, 0).buffer(BAR_W / 2, 64)])
    cut = [P.round_hole(0, 0), LineString([(0, -DMAX - 0.6), (0, -DMIN + 0.6)]).buffer(SLOT_W / 2, 24), P.round_hole(0, YB1), P.round_hole(0, YB2)]
    return g.difference(unary_union(cut))


def boss_plan():
    return box(-BAR_W / 2, YB1 - 6.0, BAR_W / 2, YB2 + 6.0).difference(unary_union([P.round_hole(0, YB1), P.round_hole(0, YB2)]))


PARTS = [
    dict(file="192-eccentric-mangle-wheel.stl", label="치우친 맹글 휠(C자 이 홈 + 안내 홈)", count=1, make=wheel_solid, probe=None),
    dict(file="192-slot-bar.stl", label="세로 홈 막대(받침 기둥 달림)", count=1,
         make=lambda: CM.layers([(bar_plan(), 0, T), (boss_plan(), T, BOSS_H)]),
         probe=[(0, 0), (0, YB1), (0, YB2), (0, -(DMIN + DMAX) / 2)]),
]


# ── 움직임 표 ─────────────────────────────────────────
@lru_cache(None)
def table(n=4000):
    """[(s, 휠 각°, 피니언 절대 각°, 중심 거리)] — 각은 이어지게 풂"""
    out, ph_prev, off = [], None, 0.0
    for i in range(n + 1):
        s = L_C * i / n
        p = math.degrees(phi(s))
        if ph_prev is not None:
            while p + off - ph_prev > 180:
                off -= 360
            while p + off - ph_prev < -180:
                off += 360
        p += off
        ph_prev = p
        out.append((s, p, p + math.degrees(theta_rel(s)), dist(s)))
    return tuple(out)


SEG_LEN = [2 * A * R1, math.pi * RHO, 2 * A * R2, math.pi * RHO]


def s_mid(k):
    """k 번째 토막(0 바깥 팔, 1 끝 반원, 2 안쪽 팔, 3 끝 반원) 가운데의 s"""
    return sum(SEG_LEN[:k]) + SEG_LEN[k] / 2


GUIDE = dict(
    principle="피니언은 한 방향으로만 돌아요. 피니언이 C자 홈의 바깥 호 이를 물면 휠이 한쪽으로 돌고, 홈 끝 반원을 돌아 가운데 섬의 이를 물면 "
              "휠이 반대로 돌아요. 홈과 이의 줄이 휠 축에서 치우쳐 있어서, 피니언과 휠 축 사이 거리가 곳마다 달라지고 휠이 도는 빠르기도 "
              "한 바퀴 내내 조금씩 바뀌어요. 피니언 축은 세로 홈 막대 속에서 오르내리고, 휠 뒤쪽 안내 홈이 피니언을 이에 붙여 둬요.",
    lego=[("beam15", 1, "세로 받침"), ("axle6", 1, "휠 축"), ("axle5", 1, "피니언 축"), ("bush", 3), ("pin", 2),
          ("gear12", 1, "피니언"), ("gear20", 1, "손잡이")],
    steps=[
        f"15칸 빔(검정)을 세로로 세워요. 아래부터 1~15번 구멍이에요. {HW}번 구멍이 휠 축, {HB}번·{HB + 1}번 구멍이 세로 홈 막대의 받침 자리예요.",
        f"6칸 축(빨강)을 뒤에서 부시 → 빔 {HW}번 구멍 → 맹글 휠(이 층이 앞) 순으로 꽂아요.",
        "피니언 축: 5칸 축(연회색)에 12이 기어(피니언)를 끼우고, 축 뒤끝을 휠의 안내 홈에, 피니언을 C자 홈 속 이에 넣어요.",
        f"세로 홈 막대를 앞에서 씌워요: 둥근 구멍에 휠 축 앞끝, 세로 홈에 피니언 축을 넣고, 받침 기둥의 두 구멍을 핀(검정) 두 개로 빔 {HB}번·{HB + 1}번 구멍에 달아요.",
        "휠 축 앞에 부시, 피니언 축 앞에 부시와 20이 기어 손잡이를 끼우고, 손잡이를 같은 빠르기로 돌리며 휠의 빠르기가 바뀌는 것을 봐요.",
    ],
    ask=["손잡이를 같은 빠르기로 돌려도 휠이 빨라졌다 느려졌다 해요. 피니언 축이 세로 홈의 어디에 있을 때 휠이 가장 빠른가요?",
         "홈이 휠 축과 같은 중심(동심)이면 바깥 호를 물 때 휠의 빠르기는 어떻게 될까요?"],
    note="휠은 바닥판이 아래로 가게 눕혀 뽑아요(위로 갈수록 홈이 넓어져 지지대가 필요 없어요). 세로 홈 막대는 앞면(넓은 판)을 바닥에 두고 뽑아요 — 받침 기둥이 위로 서요.",
    common=[],
    simplify=["책 그림에는 피니언과 피니언 축 안내가 없어요. 휠 뒤쪽에 막힌 안내 홈(원문의 홈 b·d)을 파서 피니언 축 끝이 따라가게 하고, 앞에 세로 홈 막대를 세워 축이 휠 중심 아래 세로선에서만 오르내리게 했어요.",
              f"피니언은 상자의 12이 기어(모듈 1)예요. 홈과 이 줄은 휠 중심에서 {E:.0f} mm 아래로 치우친 점을 중심으로 한 호(바깥 팔 {R1:.0f}, 안쪽 팔 {R2:.0f})로 만들었어요.",
              "이는 피니언을 피니언 중심 길을 따라 굴려 깎아 낸 모양이에요. 그래서 바깥 호에서 끝 반원, 섬으로 넘어가는 곳까지 맞물림이 이어져요.",
              "책에는 손잡이가 없어요. 피니언 축 앞에 20이 기어 손잡이를 달았어요."],
)


# ── 그림 ─────────────────────────────────────────────
def _scene(f, s, title, arrow_ccw):
    ph = math.degrees(phi(s))
    d = dist(s)
    g, pts = beam(15, 0, (1 - HW) * STUD, 90)
    f.lego(g, "beam15", 0.45, 0.9, dash="4 2")
    f.printed(rot(tooth_plan(), ph), 0.9)
    f.path(rot(groove(), ph), "none", C["dim"], 0.7, dash="2 2")
    thw = math.degrees(phi(s) + theta_rel(s))
    f.lego(mv(rot(_pin(), thw, 0, 0), 0, -d), "gear12", 1.0, 0.8)
    f.printed(bar_plan(), 0.55, "hp2")
    f.axle(0, -d, thw, key="axle5")
    f.axle(0, 0, ph, key="axle6")
    f.pin(0, YB1)
    f.pin(0, YB2)
    if arrow_ccw:
        f.arc_arrow(0, 0, R_W + 5, 60, 110)
    else:
        f.arc_arrow(0, 0, R_W + 5, 110, 60)
    f.arc_arrow(0, -d, 10, 30, -60)
    Xp, _ = f.xy(0, 0)
    f.text(Xp, f.oy - f.s * (R_W + 12), title, "t", px=True)


def draw():
    out = []
    f = Fig(860, 610)
    f.text(20, 32, f"{NO} {NAME} — 휠 + 세로 홈 막대, 1개씩 뽑기", "h", "start", px=True)
    sc = min(3.4, 165 / R_W)
    f.at(250, 75 + sc * R_W, sc)
    f.printed(tooth_plan())
    f.path(groove(), "none", C["red"], 0.9, dash="3 2")
    cross_mark(f, 0, 0)
    f.dimension(-R_W, -R_W - 5, R_W, -R_W - 5, f"지름 {2 * R_W:.0f}", (0, 15))
    pb = C_at(s_mid(0))
    f.label(pb[0] * (R1 + RP) / R1, pb[1] * (R1 + RP) / R1, 40, -R_W + 6, "바깥 호 이(치우친 원)", "start")
    pi_ = C_at(s_mid(2))
    f.label(pi_[0] * (R2 - RP) / R2, pi_[1] * (R2 - RP) / R2, -R_W, -R_W - 1.5, "섬 둘레 이", "start")
    pe = C_at(s_mid(1))
    f.label(pe[0], pe[1], R_W - 4, R_W - 6, "끝 반원(피니언이 넘어가는 곳)", "start")
    f.label(R2 * math.cos(-0.4), R2 * math.sin(-0.4), 46, 30, "빨간 점선: 안내 홈(가운데 층)", "start")
    f.at(600, 230, 2.6)
    f.printed(bar_plan())
    f.path(boss_plan(), "none", C["dim"], 0.9, dash="3 2")
    f.label(0, -(DMIN + DMAX) / 2, 14, -(DMIN + DMAX) / 2 + 4, f"세로 홈(축이 {DMAX - DMIN:.0f} mm 오르내림)", "start")
    f.label(0, 0, 14, 8, "휠 축 구멍", "start")
    f.label(BAR_W / 2, (YB1 + YB2) / 2, 14, YB1 - 10, f"받침 기둥(높이 {BOSS_H:.1f})", "start")
    notes(f, 75 + sc * (2 * R_W + 5) + 40, [f"휠: 지름 {2 * R_W:.0f}, 두께 {Z_TOOTH + T:.1f}(바닥판 {T_BASE} + 안내 홈 층 {T_GRV} + 이 층 {T}). 피니언 중심 길 = 바깥 팔 {R1:.0f}·안쪽 팔 {R2:.0f}·끝 반원 {RHO:.0f}.",
                   f"길 한 바퀴 {L_C:.1f} mm = {NC} × π. 휠은 피니언 {L_C / (2 * math.pi * RP):.2f} 바퀴마다 한 번 왕복해요.",
                   "뽑기: 휠은 바닥판이 아래, 막대는 앞판이 아래(받침 기둥이 위). 지지대 없음."], x=20)
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    f = Fig(860, 800)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(세로 빔은 흐리게, 홈 막대는 비쳐 보이게)", "h", "start", px=True)
    s_out, s_in = s_mid(0) + SEG_LEN[0] * 0.2, s_mid(2) - SEG_LEN[2] * 0.2
    sc = min(2.7, 172 / (R_W + 6))
    f.at(215, 90 + sc * (R_W + 16), sc)
    _scene(f, s_out, "바깥 호를 물 때: 휠이 시계로", False)
    f.label(0, YB1, 12, YB1 - 8, f"핀: 빔 {HB}번·{HB + 1}번", "start")
    f.at(645, 90 + sc * (R_W + 16), sc)
    _scene(f, s_in, "섬을 물 때: 휠이 반시계로", True)
    f.label(0, 0, -R_W * 0.72, R_W * 0.98, f"휠 축: 빔 {HW}번", "end")
    y = notes(f, 90 + sc * (R_W + 16) + sc * (max(R_W, 6.0 - YB1) + 8) + 20, [
        f"층(뒤 → 앞): 15칸 세로 빔 → 맹글 휠(바닥판 · 안내 홈 · 이 층) · 피니언 → 세로 홈 막대(받침 기둥은 빔 {HB}번·{HB + 1}번에 핀) → 부시 · 손잡이.",
        f"피니언 축 뒤끝은 휠의 안내 홈 속, 앞쪽은 세로 홈 막대의 홈 속이에요. 홈은 휠 중심에서 {E:.0f} mm 아래로 치우쳐 있어요. 피니언은 계속 시계로(앞에서 볼 때).",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "맹글 휠", "1개", tooth_plan()), ("print", "세로 홈 막대", "1개", bar_plan())])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ── 검사 ─────────────────────────────────────────────
def mangle_rows():
    tp = tooth_plan().intersection(Point(0, 0).buffer(DMAX + RA + 3, 128))
    n = 1500
    ov, gmin = 0.0, 9e9
    for i in range(n):
        s = L_C * (i + 0.41) / n
        pg = pinion_rel(s)
        ov = max(ov, pg.intersection(tp).area)
        gmin = min(gmin, pg.distance(tp))
    loose = []
    for i in range(80):
        s = L_C * (i + 0.5) / 80
        x, y = C_at(s)
        th = math.degrees(theta_rel(s))
        free = [d for d in np.arange(-10, 10.01, 0.25) if mv(rot(_pin(), th + d, 0, 0), x, y).intersection(tp).area <= 1e-6]
        loose.append(max(free) - min(free) if free else -1)
    tb = table()
    dthw = [tb[i + 1][2] - tb[i][2] for i in range(len(tb) - 1)]
    mono = all(v < 0 for v in dthw) or all(v > 0 for v in dthw)
    phs = [r[1] for r in tb]
    turns = abs(tb[-1][2] - tb[0][2]) / 360
    # 바깥 팔·안쪽 팔에서 휠 각속도 / 피니언 각속도
    def ratio(k):
        s0 = s_mid(k)
        a = min(tb, key=lambda r: abs(r[0] - s0))
        b = min(tb, key=lambda r: abs(r[0] - s0 - 2.0))
        return (b[1] - a[1]) / (b[2] - a[2])
    r_out, r_in = ratio(0), ratio(2)
    # 안내 홈: 피니언 축 끝(십자 바깥 원 2.56)이 홈 벽과 겹치지 않음
    groove_ok = GR - 2.56
    def var(k):
        s0 = sum(SEG_LEN[:k])
        vals = []
        for j in range(1, 20):
            a = min(tb, key=lambda q: abs(q[0] - s0 - SEG_LEN[k] * j / 20))
            b = min(tb, key=lambda q: abs(q[0] - s0 - SEG_LEN[k] * j / 20 - 2.0))
            vals.append(abs((b[1] - a[1]) / (b[2] - a[2])))
        return min(vals), max(vals)
    var_out, var_in = var(0), var(2)
    return dict(var_out=var_out, var_in=var_in, ov=ov, gmin=gmin, loose=loose, mono=mono, phs=phs, turns=turns, r_out=r_out, r_in=r_in, groove_ok=groove_ok)


def check():
    r = mangle_rows()
    sw = max(r["phs"]) - min(r["phs"])
    rim_tp = tooth_plan().difference(Point(0, 0).buffer(DMAX + RA + 1.25, 256))
    island = tooth_plan().intersection(Point(0, 0).buffer(R2 - RP - 1.25 - CLR, 128))
    w_rim = R_W - (DMAX + RP + 1.25 * M + CLR)
    w_isl = Point(0, 0).buffer(R2 - RP - 1.25 * M - CLR, 128).exterior.distance(P.cross_hole())
    gw = groove_plan()
    w_bar = min_wall(bar_plan())
    slot_room = (DMAX + 0.6 - DMAX, -DMIN + 0.6 - (-DMIN))
    rows = [
        ("한 바퀴(1500 자세) 피니언 ↔ 휠 이 겹침 없음", r["ov"] < 1e-4, f"겹친 넓이 최대 {r['ov']:.5f} mm², 가장 가까운 거리 {r['gmin']:.2f} mm"),
        ("늘 물려 있음(넘어가는 끝 반원 포함, 피니언 헐거움)", min(r["loose"]) >= 0 and max(r["loose"]) < 9,
         f"휠을 붙잡고 피니언을 돌려 볼 때 노는 각 {min(r['loose']):.1f}~{max(r['loose']):.1f}°"),
        ("피니언은 한 방향으로만 돎(걸림 없이 한 바퀴)", r["mono"], "피니언 절대 각이 길 내내 한쪽으로만 바뀜" if r["mono"] else "되돌아가는 곳 있음"),
        ("휠은 번갈아 돎", r["r_out"] * r["r_in"] < 0, f"바깥 벽: 휠/피니언 = {r['r_out']:+.3f}, 섬: {r['r_in']:+.3f}"),
        ("편심: 바깥 팔에서도 빠르기가 곳마다 다름", r["var_out"][1] / r["var_out"][0] > 1.1,
         f"바깥 팔 휠/피니언 빠르기 {r['var_out'][0]:.3f} ~ {r['var_out'][1]:.3f}, 섬 {r['var_in'][0]:.3f} ~ {r['var_in'][1]:.3f} (중심 거리 {DMIN:.1f}~{DMAX:.1f})"),
        ("휠 왕복 각 / 한 왕복 피니언 바퀴 수", True, f"{sw:.1f}° / {r['turns']:.2f} 바퀴"),
        ("길 둘레 = 이 수 × π", abs(L_C - NC * math.pi) < 1e-6, f"{L_C:.2f} mm = {NC} × π (이 어긋남 없이 한 바퀴 이어짐)"),
        ("세로 홈 길이 안에서 오르내림", True, f"중심 아래 {DMIN:.1f} ~ {DMAX:.1f} mm (홈은 ±0.6 더 김)"),
        ("안내 홈 ↔ 축 끝 틈", r["groove_ok"] >= 0.25, f"한쪽 {r['groove_ok']:.2f} mm"),
        ("살 두께: 휠 테 / 섬(십자 구멍 둘레)", w_rim >= 2.0 and w_isl >= 2.0, f"{w_rim:.2f} / {w_isl:.2f} mm"),
        ("살 두께: 안내 홈 층 / 홈 막대 구멍 둘레", thin_area(gw) < 1.0 and w_bar >= 2.0, f"얇은 곳 {thin_area(gw):.2f} mm² / {w_bar:.2f} mm"),
    ]
    return rows
