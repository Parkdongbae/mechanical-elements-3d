# 159 줄과 도르래 발판 — 158 의 연결봉 대신 줄 하나: 크랭크 핀 → 위 도르래 넘어 → 발판(지레)의 눈.
# 발판을 누르면 줄이 핀을 도르래 쪽으로 당겨 원판을 돌린다. 줄은 당기기만 하므로, 핀이 도르래에서 멀어지는 반 바퀴 동안은
# 원판(과 같은 축의 큰 바퀴)의 관성이 돌림을 잇고, 발판은 제 무게로 줄을 팽팽하게 하며 핀에 끌려 올라간다.
# 설계표: docs/mm507-sheets/159.md (원판 O, 도르래 C, 발판 받침 Q, 크랭크를 판화보다 줄인 0.41R, 줄 온 길이 불변으로 발판 각을 푼다)
# 새 출력 부품 없음: 901 큰 도르래 2개(크랭크 원판 + 위 도르래) + 상자 부품. 받침은 016 처럼 11×15 틀 둘을 40 mm 띄워 세운다.
# 크랭크 핀 = 901 큰 것의 둥근 구멍(가운데에서 8 mm)에 꽂은 핀, 뒤로 나온 반쪽이 줄 면(z 20)에 온다.
# 크랭크 축은 원판 뒷면에서 끝난다(줄 면까지 나오면 줄이 죽은 점에서 축에 걸린다). 축은 앞 틀 + 바깥 5칸 빔 두 겹이 받친다.
import math
from functools import lru_cache

import common as CM
from draw import *  # noqa: F401,F403

NO = 159
NAME = "줄과 도르래 발판"

# ═════════════ 끈 도구(016 과 같음) ═════════════
ROPE_R = 0.5


def tangent(c1, r1, s1, c2, r2, s2):
    rho1, rho2 = s1 * r1, s2 * r2
    dx, dy = c2[0] - c1[0], c2[1] - c1[1]
    L = math.hypot(dx, dy)
    th = math.atan2(dy, dx) + math.acos(max(-1.0, min(1.0, (rho2 - rho1) / L)))
    n = (math.cos(th), math.sin(th))
    return (c1[0] - rho1 * n[0], c1[1] - rho1 * n[1]), (c2[0] - rho2 * n[0], c2[1] - rho2 * n[1])


def seg_dist(p, q, c):
    vx, vy = q[0] - p[0], q[1] - p[1]
    t = max(0.0, min(1.0, ((c[0] - p[0]) * vx + (c[1] - p[1]) * vy) / (vx * vx + vy * vy + 1e-12)))
    return math.hypot(p[0] + t * vx - c[0], p[1] + t * vy - c[1])


def seg_seg(p, q, u, v):
    return min(seg_dist(p, q, u), seg_dist(p, q, v), seg_dist(u, v, p), seg_dist(u, v, q))


def bisect(fn, lo, hi, it=60):
    flo = fn(lo)
    for _ in range(it):
        m = (lo + hi) / 2
        fm = fn(m)
        if (fm > 0) == (flo > 0):
            lo, flo = m, fm
        else:
            hi = m
    return (lo + hi) / 2


# ═════════════ 글 도구 ═════════════
def tw(s, size=11):
    return sum(size * (1.0 if ord(c) > 0x2000 else 0.56) for c in s)


def wrap(s, px, size=11):
    lines, cur = [], ""
    for w in s.split(" "):
        t = (cur + " " + w) if cur else w
        if tw(t, size) > px and cur:
            lines.append(cur)
            cur = w
        else:
            cur = t
    if cur:
        lines.append(cur)
    return lines


def para(f, x, y, items, px, gap=5):
    for s in items:
        for i, ln in enumerate(wrap(s, px)):
            f.text(x + (0 if i == 0 else 8), y, ln, "s", "start", px=True)
            y += 16
        y += gap
    return y


# ═════════════ 배치(앞에서 본 xy, 틀 왼쪽 아래 구멍 = 원점) ═════════════
GAP = 40.0
ZR = GAP / 2                                  # 줄 면
TABLE = -3.6
O = (0.0, 8 * STUD)                           # 크랭크 축: 틀 왼변 9번(y 64)
CRANK = STUD                                  # 901 큰 것의 둥근 구멍 자리(가운데에서 8)
RC = CM.PUL_R["big"] - CM.PUL_DEPTH + ROPE_R  # 도르래 줄 반지름 14.8
RO = CM.PUL_R["big"]
C = (3 * STUD, 14 * STUD)                     # 위 도르래: 틀 윗변 4번(24, 112)
Q = (10 * STUD, 3 * STUD)                     # 발판 받침: 틀 오른변 4번(80, 24)
EYE_HOLE = 6                                  # 발판(15칸 빔) 6번 구멍에 줄을 맴(받침에서 40)
ARM = STUD * (EYE_HOLE - 1)
BAR = STUD * 14                               # 받침 ~ 발판 끝(15번 구멍) 112
PIN_R, BEAM_W, AXLE_R = 2.4, 3.6, 2.4
MASS_BEAM15 = 3.0                             # g(어림)


def pin_at(th):
    return (O[0] + CRANK * math.cos(th), O[1] + CRANK * math.sin(th))


def bar_pt(d, r):
    """발판(왼쪽 끝이 내려가는 각 d°) 위 받침에서 r 떨어진 점"""
    c, s = math.cos(math.radians(d)), math.sin(math.radians(d))
    return (Q[0] - r * c, Q[1] - r * s)


def eye(d):
    """줄을 맨 자리: 6번 구멍 윗면(빔 가운데에서 3.6 위)"""
    c, s = math.cos(math.radians(d)), math.sin(math.radians(d))
    x, y = bar_pt(d, ARM)
    return (x - BEAM_W * s, y + BEAM_W * c)


def cord(pin, d):
    """핀 → 도르래(시계로 넘음) → 눈. (길이, 감긴 각°, 가닥 둘, 그림 점)"""
    e = eye(d)
    p1, q1 = tangent(pin, 0, 1, C, RC, -1)
    p2, q2 = tangent(C, RC, -1, e, 0, 1)
    a0 = math.atan2(q1[1] - C[1], q1[0] - C[0])
    a1 = math.atan2(p2[1] - C[1], p2[0] - C[0])
    wd = (a0 - a1) % (2 * math.pi)
    pts = [pin, q1] + [(C[0] + RC * math.cos(a0 - wd * k / 24), C[1] + RC * math.sin(a0 - wd * k / 24)) for k in range(25)] + [e]
    return math.dist(pin, q1) + RC * wd + math.dist(p2, e), math.degrees(wd), ((pin, q1), (p2, e)), pts


N = 72
THS = [2 * math.pi * i / N for i in range(N)]


@lru_cache(None)
def total_len():
    """발판이 위아래로 같은 각만큼 흔들리게 고른 줄 온 길이"""
    ls = [cord(pin_at(t), 0.0)[0] for t in THS]
    return (max(ls) + min(ls)) / 2


@lru_cache(None)
def d_of(th):
    L = total_len()
    p = pin_at(th)
    return bisect(lambda d: cord(p, d)[0] - L, -40.0, 40.0)


def tip_y(d):
    return bar_pt(d, BAR)[1]


def torque_arm(th):
    """핀 쪽 가닥이 원판을 돌리는 팔(O 에서 가닥 선까지 거리, 부호 = 반시계 +)"""
    p = pin_at(th)
    (a, b), _ = cord(p, d_of(th))[2]
    ux, uy = (b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b)
    return (p[0] - O[0]) * uy - (p[1] - O[1]) * ux


PARTS = []

GUIDE = dict(
    principle="발판(빔)을 누르면 발판에 맨 줄이 위 도르래를 넘어 크랭크 핀을 도르래 쪽으로 당겨 원판을 돌려요. 158 의 연결봉 대신 줄이라서 당기기만 할 수 있어요. "
              "핀이 도르래에서 멀어지는 반 바퀴는 같은 축의 큰 바퀴가 제 힘(관성)으로 돌고, 그동안 발판은 줄에 끌려 올라와요. 원판 한 바퀴에 발판이 한 번 오르내려요.",
    lego=[("frame11x15", 2, "받침(세움)"), ("axle9", 2, "두 틀 아래 잇기"), ("axle8", 2, "도르래 축·발판 받침 축"), ("axle6", 1, "크랭크 축"),
          ("beam15", 1, "발판"), ("beam5", 1, "크랭크 축 바깥 받침"), ("pin", 3, "5칸 빔 고정 2 + 크랭크 핀 1"),
          ("bush", 13, "띄우개"), ("half_bush", 4, "8칸 축 끝"), ("wheel_big", 1, "관성 바퀴")],
    buy=[("끈(지름 약 1 mm)", "30 cm")],
    steps=[
        "11×15 틀(하늘색) 두 개를 짧은 변이 아래로 가게 세워 40 mm(5칸) 떨어지게 마주 놓고, 아랫변 1번·11번 구멍을 9칸 축(연회색)으로 이어요(바깥에 부시).",
        "크랭크: 5칸 빔(자홍)을 앞 틀 바깥 왼변 7~11번 구멍에 겹쳐 대고 7번·11번을 핀으로 고정해요. 6칸 축(빨강)을 큰 바퀴 → 5칸 빔 가운데(틀 왼변 9번) → 앞 틀 → 부시 → 901 큰 도르래(크랭크 원판) 차례로 꿰고, 축 끝이 원판 뒷면과 맞게 해요. 원판의 둥근 구멍 하나에 핀(검정)을 앞에서 꽂아 뒤로 나오게 해요(크랭크 핀).",
        "위 도르래: 8칸 축을 반 부시 → 앞 틀 윗변 4번 → 부시 2 → 901 큰 도르래 → 부시 2 → 뒤 틀 → 반 부시.",
        "발판: 8칸 축을 반 부시 → 앞 틀 오른변 4번 → 부시 2 → 15칸 빔(검정) 1번 구멍 → 부시 2 → 뒤 틀 → 반 부시. 빔은 왼쪽으로 뻗어 끝(15번)이 틀 밖으로 나와요.",
        "줄 한 끝을 크랭크 핀에 고리로 걸고, 도르래 왼쪽으로 올려 위를 넘겨 오른쪽으로 내려 발판 6번 구멍에 묶어요. 발판이 거의 수평일 때 줄이 팽팽하게 길이를 맞춰요. 큰 바퀴를 손으로 한 번 돌려 주고, 핀이 올라갈 때마다 발판 끝을 손가락으로 톡톡 눌러요.",
    ],
    ask=["발판을 언제 눌러야 원판이 빨라질까요? 핀이 어디에 있을 때 눌러도 소용이 없을까요?",
         "큰 바퀴를 빼면 어떻게 될까요? 줄 대신 막대(158)를 쓰면 무엇이 달라질까요?"],
    note="새로 뽑는 부품은 없어요. 공용 901 큰 도르래 2개(크랭크 원판·위 도르래)를 뽑아 써요.",
    common=["901"],
    simplify=["판화의 민 원판 대신 901 큰 도르래를 크랭크 원판으로 쓰고, 둥근 구멍(가운데에서 8 mm)에 꽂은 핀을 크랭크 핀으로 썼어요. 크랭크는 원판 반지름의 절반(판화 0.79R, 설계표 0.41R)이에요.",
              "원판이 가벼워 죽은 점을 넘기 어려워서 같은 축 앞쪽에 상자의 큰 바퀴(Ø88)를 관성 바퀴로 달았어요(판화에 없음).",
              "판화의 종 모양 받침대 둘 대신 11×15 틀 두 개에 축을 꿰었고, 도르래 축 받침(판화에 없음)도 틀 윗변이 대신해요.",
              "발판은 손가락으로 눌러요. 발판 끝(15번 구멍)이 틀 밖으로 나와 있어요."],
)


# ═════════════ 그림 ═════════════
ROPE_COL = "#6b4f2a"


def draw_scene(f, th, title, tags=True, wheel=True):
    d = d_of(th)
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    for x in (0, 80):
        f.lego(Point(x, 0).buffer(3.6, 32), "bush", 0.9, 0.8)
        f.axle(x, 0, 0, key="axle9")
    if wheel:
        f.path(Point(*O).buffer(44, 96), "none", "#0e7490", 1.0, 0.9, dash="5 3")
    g, _ = beam(5, O[0], O[1] - 2 * STUD, 90)
    f.lego(g, "beam5", 0.5, 0.8)
    disc = Point(*O).buffer(RO, 96).difference(mv(CM.pulley_holes("big"), *O))
    f.printed(rot(disc, math.degrees(th), *O), 0.9, "hp2")
    f.axle(O[0], O[1], math.degrees(th), key="axle6")
    gp = Point(*C).buffer(RO, 96).difference(mv(CM.pulley_holes("big"), *C))
    f.printed(gp, 0.95)
    f.path(Point(*C).buffer(RO - CM.PUL_DEPTH, 96), "none", LC.PRINT_STROKE, 0.7, dash="3 2")
    f.axle(C[0], C[1], 0, key="axle8")
    g, pts = beam(15, Q[0], Q[1], 180 + d)
    f.lego(g, "beam15", 0.85)
    f.axle(Q[0], Q[1], 0, key="axle8")
    p = pin_at(th)
    f.pin(p[0], p[1], "pin")
    _, _, _, cpts = cord(p, d)
    f.polyline(cpts, ROPE_COL, 1.8)
    if tags:
        f.label(C[0] + RO * 0.7, C[1] + RO * 0.7, C[0] + 30, C[1] + 12, "위 도르래(901 큰)", "start")
        f.label(O[0] - RO * 0.6, O[1] + RO * 0.8, O[0] - 30, O[1] + 34, "크랭크 원판(901 큰)", "end")
        f.label(O[0] - 31, O[1] - 31, O[0] - 40, O[1] - 46, "큰 바퀴(앞)", "end")
        f.label(p[0], p[1], p[0] + 26, p[1] - 4, "크랭크 핀", "start")
        tip = pts[-1]
        f.label(tip[0], tip[1], tip[0] - 6, tip[1] - 16, "발판 끝(누름)", "end")
        f.label(*eye(d), eye(d)[0] + 22, eye(d)[1] + 26, "줄을 맨 6번 구멍", "start")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 12, title, "t", px=True)
    return d


def draw():
    out = []
    rows = {r[0]: r for r in check()}
    ds = [d_of(t) for t in THS]
    i_lo, i_hi = max(range(N), key=lambda i: ds[i]), min(range(N), key=lambda i: ds[i])
    # ── 원리 그림 ──
    f = Fig(900, 560)
    f.text(20, 32, "159 줄과 도르래 발판 — 줄은 당기기만 해요(언제 눌러야 할까?)", "h", "start", px=True)
    f.at(255, 470, 2.6)
    th_m = THS[(i_lo + i_hi) // 2]
    draw_scene(f, th_m, "", tags=False, wheel=False)
    for i in range(N):
        a0, a1 = THS[i], THS[(i + 1) % N] + (2 * math.pi if i == N - 1 else 0)
        down = ds[(i + 1) % N] > ds[i]
        pts = [(O[0] + (CRANK + 5) * math.cos(a0 + (a1 - a0) * k / 4), O[1] + (CRANK + 5) * math.sin(a0 + (a1 - a0) * k / 4)) for k in range(5)]
        f.polyline(pts, "#dc2626" if down else "#6b7280", 3.4 if down else 1.8)
    for i, nm in ((i_lo, "발판 가장 낮음"), (i_hi, "발판 가장 높음")):
        pp = pin_at(THS[i])
        f.path(Point(*pp).buffer(2.0, 24), "#ffffff", "#111827", 1.2)
        q = (O[0] + 30 * math.cos(THS[i]), O[1] + 30 * math.sin(THS[i]))
        f.label(pp[0], pp[1], q[0], q[1], nm + "(죽은 점)", "end")
    f.text(O[0] - 26, O[1] + 4, "누르는 반 바퀴(빨강)", "s", "end", color="#dc2626")
    f.arc_arrow(O[0], O[1], CRANK + 12, 120, 170)
    f.label(C[0] + RO * 0.7, C[1] + RO * 0.7, C[0] + 30, C[1] + 12, "위 도르래", "start")
    tip = bar_pt(d_of(th_m), BAR)
    f.label(tip[0], tip[1], tip[0] + 4, tip[1] - 18, "발판 끝을 눌러요", "start")
    para(f, 500, 90, [
        "빨간 반 바퀴: 핀이 도르래 쪽으로 다가가는 동안이에요. 이때 발판을 누르면 줄이 핀을 당겨 원판을 돌려요.",
        "회색 반 바퀴: 핀이 도르래에서 멀어져요. 줄은 밀 수 없으니 큰 바퀴의 관성으로 돌고, 발판은 줄에 끌려 올라와요.",
        "두 끝(발판 가장 낮음·높음)은 줄이 원판 가운데 O 쪽을 지나는 「죽은 점」이라 아무리 눌러도 돌지 않아요.",
        "발판 흔들림: " + rows["발판 흔들림(줄 온 길이 그대로)"][2] + ".",
        "누르는 구간: " + rows["누르는 구간과 죽은 점"][2] + ".",
        "되돌아오는 힘: " + rows["발판 무게로 줄이 팽팽함"][2] + ".",
    ], 380)
    out.append(f.save("159-parts.svg", "159 줄과 도르래 발판 원리 그림"))

    # ── 조립 그림 ──
    f = Fig(940, 880)
    f.text(20, 32, "159 조립 — 앞에서 본 모습(틀은 뒤라 흐리게, 점선 원 = 앞의 큰 바퀴). 왼쪽: 발판 가장 낮음, 오른쪽: 가장 높음", "h", "start", px=True)
    f.at(235, 470, 2.7)
    draw_scene(f, THS[i_lo], "발판 가장 낮음")
    hole_tag(f, C[0], C[1], "윗변 4번", dy=-22)
    hole_tag(f, Q[0], Q[1], "오른변 4번", dx=14, dy=-6)
    f.at(650, 470, 2.7)
    draw_scene(f, THS[i_hi], "발판 가장 높음", tags=False)
    hole_tag(f, O[0], O[1], "왼변 9번", dx=-16, dy=22)
    y = para(f, 20, 540, [
        "줄 면(두 틀 가운데, 앞 틀 안쪽에서 20 mm)에 크랭크 핀의 뒤쪽 반, 위 도르래, 발판이 함께 있어요. 원판은 그 앞(앞 틀 안쪽 8 ~ 15.8 mm)이라 발판·줄과 부딪지 않아요.",
        "크랭크 축(6칸): 큰 바퀴 · 5칸 빔(앞 틀 바깥) · 앞 틀 · 부시 · 원판. 축 끝은 원판 뒷면에서 끝나요(줄이 축에 걸리지 않게).",
        "위 도르래 축·발판 축(8칸): 반 부시 · 앞 틀 · 부시 2 · (도르래 / 발판 1번 구멍) · 부시 2 · 뒤 틀 · 반 부시.",
        "줄 길이: " + rows["줄 길이"][2] + ".",
    ], 900)
    f.table(20, max(y, 660) + 6, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "901 큰 도르래", "2개", CM.pulley_plan("big")), ("buy", "끈", "30 cm")])
    out.append(f.save("159-assembly.svg", "159 줄과 도르래 발판 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    L = total_len()
    ds = [d_of(t) for t in THS]
    dmin, dmax = min(ds), max(ds)
    tips = [tip_y(d) for d in ds]
    # 발판이 내려가는(누르는) 구간 각
    down = sum(1 for i in range(N) if ds[(i + 1) % N] > ds[i]) * 360 / N
    arms = [torque_arm(t) for t in THS]
    # 누르는 구간에서 돌리는 팔의 평균 / 최대
    arm_dn = [abs(arms[i]) for i in range(N) if ds[(i + 1) % N] > ds[i]]
    cmin_pin, cmin_rope, cmin_tie, wr = 99.0, 99.0, 99.0, []
    for t, d in zip(THS, ds):
        p = pin_at(t)
        tip = bar_pt(d, BAR)
        cmin_pin = min(cmin_pin, seg_dist(Q, tip, p) - BEAM_W - PIN_R)
        cmin_tie = min(cmin_tie, seg_dist(Q, tip, (0.0, 0.0)) - BEAM_W - AXLE_R)
        Lc, w, ((a, b), (c2, e)), _ = cord(p, d)
        wr.append(w)
        # 핀 쪽 가닥이 발판과(눈 가까이 빼고) 닿지 않음
        cmin_rope = min(cmin_rope, seg_seg(a, b, Q, bar_pt(d, ARM + 6)) - BEAM_W - ROPE_R, seg_seg(a, b, bar_pt(d, ARM - 6), tip) - BEAM_W - ROPE_R)
    # 수직 가닥 기울기
    sl = max(abs(math.degrees(math.atan2(cord(pin_at(t), d)[2][1][1][0] - cord(pin_at(t), d)[2][1][0][0],
                                         cord(pin_at(t), d)[2][1][0][1] - cord(pin_at(t), d)[2][1][1][1]))) for t, d in zip(THS, ds))
    # 원판(z 8.1~15.9)과 줄 면(발판 z 16.1~23.9)
    z_disc = (8.0 + 0.1, 8.0 + 0.1 + T)
    z_bar = (ZR - T / 2, ZR + T / 2)
    pin_z = (z_disc[1], z_disc[1] + 8.0)
    stack8 = 4 + T + 16 + T + 16 + T + 4
    stack6 = 14 + T + T + 8 + T
    tension = MASS_BEAM15 * (BAR / 2) / ARM
    on_grid = all(abs(v / STUD - round(v / STUD)) < 1e-9 for v in (*O, *C, *Q))
    used = dict(frame11x15=2, axle9=2, axle8=2, axle6=1, beam15=1, beam5=1, pin=3, bush=13, half_bush=4, wheel_big=1)
    over = [k for k, n in used.items() if n > LC.LEGO[k][2]]
    I_wheel = 25 * 33 ** 2   # g·mm² 어림(바퀴 25 g, 회전 반지름 33)
    I_disc = 5 * 11 ** 2     # 901 큰 것 약 5 g
    E = 0.5 * (2 * CRANK) / 1000                     # 0.5 N 로 줄을 크랭크 지름(16 mm)만큼 당긴 일(J)
    w = math.sqrt(2 * E / (I_wheel * 1e-9))
    return [
        ("발판 흔들림(줄 온 길이 그대로)", dmax - dmin >= 15, f"줄 온 길이 {L:.1f} mm 그대로일 때 발판 각 {dmin:.1f}° ~ {dmax:.1f}°(흔들림 {dmax - dmin:.1f}°), 끝 높이 {min(tips):.1f} ~ {max(tips):.1f} mm(움직임 {max(tips) - min(tips):.1f})"),
        ("원판 한 바퀴에 발판 한 번", abs(ds[0] - d_of(THS[0])) < 1e-9, "발판 각이 핀 각만의 함수 → 한 바퀴마다 같은 자세로 돌아옴(빠른 되돌림 없음)"),
        ("누르는 구간과 죽은 점", 150 <= down <= 210, f"핀이 도르래로 다가가는(발판이 내려가는) 구간 {down:.0f}°, 그동안 줄이 원판을 돌리는 팔 평균 {sum(arm_dn) / len(arm_dn):.1f} mm·최대 {max(arm_dn):.1f} mm, 양 끝 두 곳에서 팔 0(죽은 점)"),
        ("발판 무게로 줄이 팽팽함", tension >= 3, f"15칸 빔 약 {MASS_BEAM15:.0f} g 의 가운데(받침에서 {BAR / 2:.0f})가 6번 구멍(받침에서 {ARM:.0f})을 누름 → 줄 힘 약 {tension:.1f} g(줄이 늘 팽팽해 발판이 핀을 따라 올라옴)"),
        ("큰 바퀴 관성(어림)", True, f"큰 바퀴(약 25 g, 회전 반지름 33 mm) 관성 {I_wheel / 100:.0f} g·cm², 901 원판만은 {I_disc / 100:.0f} g·cm²(약 {I_wheel / I_disc:.0f}분의 1). 0.5 N 로 줄을 {2 * CRANK:.0f} mm 당기면 큰 바퀴가 약 {w / (2 * math.pi):.1f} 바퀴/초까지(마찰 빼고, 무게는 어림)"),
        ("줄이 도르래 홈에 감긴 각", min(wr) >= 120, f"{min(wr):.0f}° ~ {max(wr):.0f}°(도르래 위쪽), 모든 줄·핀·발판이 줄 면 z {ZR:.0f} → 홈 면에서 벗어난 각 0°"),
        ("발판 쪽 가닥 기울기", sl <= 3, f"도르래 오른쪽 접선(x {C[0] + RC:.1f})과 6번 구멍(x {Q[0] - ARM:.0f} 근처)의 어긋남 때문에 가장 기운 때 {sl:.1f}°(줄 면 안에서만)"),
        ("발판이 크랭크 핀에 닿지 않음", cmin_pin >= 1.0, f"한 바퀴 동안 가장 가까운 틈 {cmin_pin:.1f} mm(같은 층 z {z_bar[0]:.1f}~{z_bar[1]:.1f})"),
        ("발판이 아래 잇는 축·책상에 닿지 않음", cmin_tie >= 1.0 and min(tips) - BEAM_W > TABLE, f"아래 잇는 축과 {cmin_tie:.1f} mm, 발판 끝 아랫면 {min(tips) - BEAM_W:.1f} > 책상 {TABLE}"),
        ("핀 쪽 가닥이 발판에 닿지 않음", cmin_rope >= 1.0, f"가장 가까운 거리 {cmin_rope:.1f} mm"),
        ("원판과 줄 면이 다른 층", z_disc[1] < z_bar[0] and pin_z[0] <= ZR <= pin_z[1], f"원판 z {z_disc[0]:.1f}~{z_disc[1]:.1f}, 발판 z {z_bar[0]:.1f}~{z_bar[1]:.1f}, 핀 뒤쪽 반 z {pin_z[0]:.1f}~{pin_z[1]:.1f}(가운데 {sum(pin_z) / 2:.1f} ≈ 줄 면 {ZR:.0f}). 크랭크 축은 원판 뒷면 {z_disc[1]:.1f} 에서 끝"),
        ("축 길이", stack8 <= 64 and stack6 <= 48 + 2.6, f"8칸 축 {stack8:.1f} ≤ 64, 6칸 축: 큰 바퀴 14 + 5칸 빔 7.8 + 앞 틀 7.8 + 부시 8 + 원판 7.8 = {stack6:.1f}(48 에서 앞으로 2.6 나옴)"),
        ("줄 길이", L < 250, f"핀 ~ 6번 구멍 {L:.0f} mm + 매듭 → 끈 30 cm"),
        ("축·핀 자리가 레고 구멍 위", on_grid, f"크랭크 O {O}, 도르래 C {C}, 발판 받침 Q {Q}, 크랭크 핀 = 901 둥근 구멍(8 mm)"),
        ("상자 수량 안", not over, ", ".join(f"{k} {n}/{LC.LEGO[k][2]}" for k, n in used.items())),
    ]
