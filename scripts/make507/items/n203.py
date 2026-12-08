# 203 굽은 홈 팔의 진동 — J 자로 굽은 홈이 난 팔을 고르게 흔들면, 홈 속 핀을 단 곧은 팔이 빨랐다 거의 멈췄다 하며 흔들린다.
# 설계표: docs/mm507-sheets/203.md (O1·O2 고정 축, 홈 = 직선 S1 + 호 S2 + 직선 S3, 곧은 팔 길이 LS, 굽은 팔 θ1 = −30° ± 40°,
#   곧은 팔/굽은 팔 각속도 비 0.046 ~ 0.266)
# 레고: 7×11 틀을 가로로 눕혀 세움 — 아랫변 3번 구멍 = O1(굽은 팔), 오른변 5번 구멍 = O2(곧은 팔). O2 − O1 = (64, 32) = 설계표 × 25.4.
# 곧은 팔 = 9칸 빔(2번 구멍 = O2, 9번 구멍 = 핀, 56 mm). 굽은 팔만 뽑는다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 203
NAME = "굽은 홈 팔의 진동"

S = 25.4                         # 설계표 단위 → mm
O1 = (2 * STUD, 0.0)             # 틀 아랫변 3번 구멍(틀 왼쪽 아래 구멍이 원점)
O2 = (10 * STUD, 4 * STUD)       # 틀 오른변 5번 구멍
LS = 7 * STUD                    # 곧은 팔: O2 ~ 핀 56
PIN_R, GW = 2.4, 2.65
TH1_MID, TH1_AMP = -30.0, 40.0   # 굽은 팔 흔들림(도)
BUSH_R = 3.6
B_O1 = (-1.16, 1.11)             # 설계표 O1(세계)


def _L(x, y):
    """설계표 세계 좌표(θ1 = 0) → 굽은 팔 로컬 mm(O1 이 원점)"""
    return ((x - B_O1[0]) * S, (y - B_O1[1]) * S)


def _arc(c, r, a0, a1, n=48):
    return [(c[0] + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), c[1] + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


# 홈 가운데 선(설계표 단위)
U1, U2 = 0.59, 1.5482
U3 = 2.0382


def slot_pt_book(u):
    if u <= U1:
        return (-0.47 - u, 2.30)
    if u <= U2:
        a = math.pi / 2 + (u - U1) / 0.61
        return (-1.06 + 0.61 * math.cos(a), 1.69 + 0.61 * math.sin(a))
    return (-1.67, 1.69 - (u - U2))


def slot_local(u):
    return _L(*slot_pt_book(u))


@lru_cache(None)
def slot_poly():
    pts = [slot_local(u) for u in np.linspace(0, U3, 400)]
    return LineString(pts).buffer(GW, 32)


@lru_cache(None)
def outline_local():
    pts = []
    pts += [(-0.47, 2.51), (-1.06, 2.51)]
    pts += _arc((-1.06, 1.69), 0.82, 90, 180)[1:]
    pts += [(-1.88, 1.20)]
    pts += _arc((-1.42, 1.20), 0.46, 180, 270)[1:]
    pts += [(-1.16, 0.74)]
    pts += _arc(B_O1, 0.37, 270, 420)[1:]
    pts += [(-0.80, 1.51)]
    pts += _arc((-0.80, 1.80), 0.29, 270, 90)[1:]      # 시계(180° 를 지남)
    pts += [(-0.47, 2.09)]
    pts += _arc((-0.47, 2.30), 0.21, 270, 450)[1:-1]
    body = Polygon([_L(x, y) for x, y in pts]).buffer(0)
    handle = LineString([(0, 0), (0, -20.0)]).buffer(4.5, 32)        # 흔들 손잡이(책에 없음, 설계표 보충)
    g = unary_union([body, handle]).buffer(0.6, 16).buffer(-0.6, 16)
    return g.buffer(-1.2, 16).buffer(1.2, 16)   # 책 윤곽의 뾰족한 모서리를 둥글게(얇은 살 없애기)


@lru_cache(None)
def arm_plan():
    return outline_local().difference(slot_poly()).difference(P.round_hole(0, 0))


PARTS = [dict(file="203-curved-slot-arm.stl", label="J 자 굽은 홈 팔", count=1, make=lambda: CM.layers([(arm_plan(), 0, T)]), probe=None)]


# ── 움직임 ──
def slot_world(u, th1):
    x, y = slot_local(u)
    c, s = math.cos(math.radians(th1)), math.sin(math.radians(th1))
    return (O1[0] + x * c - y * s, O1[1] + x * s + y * c)


def solve(th1):
    """굽은 팔 각 th1(도) → (홈 위 자리 u, 핀 자리, 곧은 팔 각)"""
    f = lambda u: math.hypot(slot_world(u, th1)[0] - O2[0], slot_world(u, th1)[1] - O2[1]) - LS  # noqa: E731
    us = np.linspace(0, U3, 401)
    fs = [f(u) for u in us]
    for i in range(len(us) - 1):
        if fs[i] * fs[i + 1] <= 0:
            lo, hi = us[i], us[i + 1]
            for _ in range(50):
                m = (lo + hi) / 2
                if f(lo) * f(m) <= 0:
                    hi = m
                else:
                    lo = m
            q = slot_world(lo, th1)
            return lo, q, math.degrees(math.atan2(q[1] - O2[1], q[0] - O2[0])) % 360.0
    raise ValueError("핀이 홈에 없음")


def th1_at(t):
    """굽은 팔을 고르게(사인 꼴) 흔듦: t 는 한 주기를 1 로"""
    return TH1_MID + TH1_AMP * math.sin(2 * math.pi * t)


def arm_world(th1, g=None):
    return mv(rot(arm_plan() if g is None else g, th1, 0, 0), *O1)


def straight_arm(th2):
    g, _ = beam(9, -STUD, 0)
    return mv(rot(g, th2, 0, 0), *O2)


def _ov(th1, th2):
    q = (O2[0] + LS * math.cos(math.radians(th2)), O2[1] + LS * math.sin(math.radians(th2)))
    return Point(*q).buffer(PIN_R, 32).intersection(arm_world(th1)).area


def push_th2(th1, th2, eps=1e-5, lim=20.0):
    if _ov(th1, th2) < eps:
        return th2
    best = None
    for sgn in (1, -1):
        m = 0.0
        while m < lim:
            m += 0.25
            if _ov(th1, th2 + sgn * m) < eps:
                lo, hi = m - 0.25, m
                for _ in range(14):
                    mm = (lo + hi) / 2
                    if _ov(th1, th2 + sgn * mm) < eps:
                        hi = mm
                    else:
                        lo = mm
                if best is None or hi < abs(best):
                    best = sgn * hi
                break
    return th2 + (best or 0.0)


def _pressure(th1, d=0.05):
    u, q, th2 = solve(th1)
    a = slot_world(max(0, u - 0.01), th1)
    b = slot_world(min(U3, u + 0.01), th1)
    tx, ty = b[0] - a[0], b[1] - a[1]
    tl = math.hypot(tx, ty)
    nx, ny = -ty / tl, tx / tl
    vx, vy = -(q[1] - O2[1]), q[0] - O2[0]
    vl = math.hypot(vx, vy)
    return math.degrees(math.acos(min(1.0, abs(nx * vx + ny * vy) / vl)))


GUIDE = dict(
    principle="J 자로 굽은 홈 팔을 손잡이로 고르게 흔들면, 홈 속의 핀이 곧은 팔을 밀어 올렸다 내려요. 핀이 홈의 곧은 부분에 있을 때는 홈이 핀이 갈 길과 거의 직각이라 "
              "곧은 팔이 조금만(거의 멈춘 듯) 움직이고, 굽은 부분에 들어가면 홈이 기울어 곧은 팔이 빨리 움직여요. 홈의 모양이 빠르기를 바꿔요.",
    lego=[("frame7x11", 1, "받침(가로로 눕혀 세움)"), ("beam9", 1, "곧은 팔"), ("axle4", 1, "굽은 팔 축"), ("pin_free", 1, "곧은 팔 받침"),
          ("pin", 1, "곧은 팔 끝 핀"), ("bush", 1), ("half_bush", 1)],
    steps=[
        "7×11 틀(자홍)을 가로로 길게 세워요. 아랫변 3번 구멍이 굽은 팔 축 O1, 오른변 아래에서 5번 구멍이 곧은 팔 받침 O2 예요.",
        "9칸 빔(검정) 9번 구멍에 핀(검정)을 앞으로 나오게 꽂아요. 2번 구멍을 마찰 없는 핀(연회색)으로 O2 에 달아요(1번 구멍은 틀 밖 오른쪽으로 나와요). 빔이 왼쪽으로 뻗게 해요.",
        "4칸 축(검정)을 O1 구멍에 꽂고 부시(연회색)를 끼워요.",
        "굽은 홈 팔의 가운데 구멍을 O1 축에 끼우면서 곧은 팔 끝 핀을 홈의 위쪽 곧은 부분에 넣어요. 앞에 반 부시(노랑)로 막아요.",
        "손잡이를 고른 빠르기로 좌우로 흔들며(오른쪽 10° ~ 왼쪽 70°) 곧은 팔이 빨라졌다 거의 멈췄다 하는 것을 봐요.",
    ],
    ask=["굽은 팔을 같은 빠르기로 흔드는데, 곧은 팔은 왜 어떤 때 거의 멈추고 어떤 때 빨리 움직일까요?",
         "홈이 처음부터 끝까지 곧았다면 곧은 팔의 빠르기는 어떻게 될까요?"],
    note="굽은 홈 팔은 바닥에 눕혀 지지대 없이 뽑아요. 홈 둘레 살이 2.7 mm 라 홈 모서리를 깨끗이 다듬어요.",
    simplify=["책은 고정 축 두 개만 그렸어요. 레고 7×11 틀의 두 구멍(O1 과 O2 가 가로 8칸·세로 4칸 떨어짐)에 축을 꽂았어요. 설계표 치수를 25.4 배 한 것과 같아요.",
              "곧은 팔은 레고 9칸 빔이고, 받침 ~ 핀이 56 mm(설계표 56.7)예요. 책의 굴림대 핀 대신 레고 핀이 홈 속을 미끄러져요.",
              "책에 없는 흔들 손잡이를 굽은 팔 아래로 붙였어요(설계표 보충). 손으로 흔들어서 '고르게' 흔드는 것은 손에 달려 있어요."],
)


def check():
    th = np.linspace(TH1_MID - TH1_AMP, TH1_MID + TH1_AMP, 161)
    sol = [solve(t) for t in th]
    us = [s[0] for s in sol]
    t2 = [s[2] for s in sol]
    out_max, gap_lo = 0.0, 9e9
    for t1, (u, q, _) in zip(th[::4], sol[::4]):
        g = mv(rot(slot_poly(), t1, 0, 0), *O1)
        out_max = max(out_max, Point(*q).buffer(PIN_R, 32).difference(g).area)
        gap_lo = min(gap_lo, g.boundary.distance(Point(*q)) - PIN_R)
    ratio = [abs((t2[i + 1] - t2[i]) / (th[i + 1] - th[i])) for i in range(len(th) - 1)]
    rmin, rmax = min(ratio), max(ratio)
    rmin_at = th[ratio.index(rmin)]
    # 고른 시간 간격(주기의 1/16)마다 곧은 팔이 돈 각
    steps = []
    for k in range(8):
        a, b = th1_at(-0.25 + k / 16), th1_at(-0.25 + (k + 1) / 16)
        steps.append(abs(solve(b)[2] - solve(a)[2]))
    # 게으른 곧은 팔 흉내(굽은 팔을 한 번 왕복)
    th2 = solve(TH1_MID + TH1_AMP)[2]
    dev = 0.0
    seq = list(np.linspace(TH1_MID + TH1_AMP, TH1_MID - TH1_AMP, 81)) + list(np.linspace(TH1_MID - TH1_AMP, TH1_MID + TH1_AMP, 81))
    for t1 in seq:
        th2 = push_th2(t1, th2)
        dev = max(dev, abs((th2 - solve(t1)[2] + 180) % 360 - 180))
    pres = [_pressure(t) for t in th[::4]]
    ap = arm_plan()
    wall = 5.33 - GW
    # 곧은 팔(9칸 빔)과 O1 축의 부시
    clear_b = min(straight_arm(t).distance(Point(*O1)) for t in t2[::10]) - BUSH_R
    return [
        ("핀이 늘 홈 안(굽은 팔 +10° ~ −70°) / 틈", out_max < 1e-4 and gap_lo >= 0.2, f"홈 밖 넓이 {out_max:.5f} mm², 틈 최소 {gap_lo:.3f} mm"),
        ("핀이 홈 끝에 닿지 않음(홈 위 자리 / 홈 길이)", min(us) > 0.1 and max(us) < U3 - 0.1,
         f"{min(us) * S:.1f} ~ {max(us) * S:.1f} mm / {U3 * S:.1f} mm"),
        ("곧은 팔이 흔들리는 각", 10 <= max(t2) - min(t2) <= 25, f"{min(t2):.1f}° ~ {max(t2):.1f}° (폭 {max(t2) - min(t2):.1f}°, 핀이 {math.radians(max(t2) - min(t2)) * LS:.1f} mm 오르내림)"),
        ("변하는 빠르기: 곧은 팔 / 굽은 팔 각속도 비", rmax / max(rmin, 1e-9) > 3, f"{rmin:.3f}(굽은 팔 {rmin_at:.0f}° 쯤, 거의 멈춤) ~ {rmax:.3f} — {rmax / rmin:.1f}배 차이"),
        ("고르게 흔들 때 같은 시간마다 곧은 팔이 도는 각(반 주기 8칸)", max(steps) / max(min(steps), 1e-9) > 3,
         " · ".join(f"{v:.2f}°" for v in steps)),
        ("게으른 곧은 팔(밀릴 때만 돎)로 한 번 왕복 흉내 — 계산과 차이", dev < 1.0, f"최대 {dev:.2f}°"),
        ("밀리는 각(홈 법선 ↔ 핀이 움직이는 방향)", max(pres) < 60, f"{min(pres):.0f}° ~ {max(pres):.0f}°"),
        ("살 두께: 홈 둘레 / 2 mm 보다 얇은 넓이", wall >= 2.0 and thin_area(ap) < 1.0, f"{wall:.2f} mm / {thin_area(ap):.2f} mm²"),
        ("살 두께: 가운데 구멍 둘레", min_wall(ap) >= 2.0, f"{min_wall(ap):.2f} mm"),
        ("곧은 팔(9칸 빔) ~ O1 축의 부시", clear_b >= 0.5, f"{clear_b:.2f} mm"),
        ("받침 사이 = 설계표 × 25.4", abs(O2[0] - O1[0] - 2.52 * S) < 0.1 and abs(O2[1] - O1[1] - 1.28 * S) < 0.6,
         f"({O2[0] - O1[0]:.0f}, {O2[1] - O1[1]:.0f}) ↔ ({2.52 * S:.1f}, {1.28 * S:.1f})"),
    ]


def _scene(f, th1, title):
    u, q, th2 = solve(th1)
    fr, bot, left, right, top = frame(11, 7)
    f.lego(fr, "frame7x11", 0.5, 0.9, dash="4 2")
    hole_numbers(f, bot, dy=-6.2)
    hole_numbers(f, right, dx=6.8, dy=-1.0)
    f.lego(straight_arm(th2), "beam9", 0.85, 1.0)
    f.lego(Point(*O2).buffer(2.4, 32), "pin_free", 1.0, 0.9)
    f.path(arm_world(th1, outline_local()), LC.PRINT_FILL, "none", 0, 0.25)
    f.printed(arm_world(th1), 0.6)
    f.pin(*q)
    f.axle(*O1, th1, key="axle4")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 34, title, "t", px=True)


def draw():
    out = []
    f = Fig(780, 520)
    f.text(20, 32, "203 J 자 굽은 홈 팔 1개 뽑기", "h", "start", px=True)
    f.at(330, 300, 5.0)
    f.printed(arm_plan())
    f.polyline([slot_local(u) for u in np.linspace(0, U3, 100)], C["red"], 0.9, dash="4 3")
    round_mark(f, 0, 0)
    f.label(0, 0, 14, -6, "가운데 구멍 Ø5.1(O1 축)", "start")
    f.label(*slot_local(0.3), 20, 44, "곧은 부분(핀이 천천히)", "start")
    f.label(*slot_local(1.1), -40, 44, "굽은 부분(핀이 빨리)", "start")
    f.label(0, -18, 14, -22, "흔들 손잡이", "start")
    notes(f, 460, [f"두께 {T}. 홈 폭 {2 * GW:.1f}(핀 Ø4.8), 홈 둘레 살 {5.33 - GW:.1f}. 홈 가운데 선(빨간 점선) = 곧은 {U1 * S:.0f} + 반지름 {0.61 * S:.1f} 호 + 곧은 {(U3 - U2) * S:.1f} mm.",
                   "뽑기: 눕혀서, 지지대 없음."], x=20)
    out.append(f.save("203-parts.svg", "203 굽은 홈 팔 부품 그림"))

    f = Fig(880, 600)
    f.text(20, 32, "203 조립 — 앞에서 본 모습(틀은 뒤, 점선 / 굽은 팔은 비쳐 보이게)", "h", "start", px=True)
    f.at(70, 270, 3.6)
    _scene(f, TH1_MID + TH1_AMP, f"굽은 팔 +{TH1_MID + TH1_AMP:.0f}°: 핀이 곧은 부분")
    f.label(*O1, -2, -26, "O1: 아랫변 3번", "start")
    f.label(*O2, 60, 58, "O2: 오른변 5번(마찰 없는 핀)", "end")
    f.at(500, 270, 3.6)
    _scene(f, TH1_MID - TH1_AMP, f"굽은 팔 {TH1_MID - TH1_AMP:.0f}°: 핀이 굽은 끝 가까이")
    f.label(*solve(TH1_MID - TH1_AMP)[1], 30, 58, "곧은 팔(9칸 빔) 9번 구멍의 핀", "start")
    y = notes(f, 420, [
        "층(뒤 → 앞): 7×11 틀 → 9칸 빔(곧은 팔, O2)·부시(O1) → 굽은 홈 팔(O1) → 반 부시. 곧은 팔 끝 핀이 굽은 팔의 홈을 지난다.",
        "O1: 4칸 축(틀·부시·굽은 팔·반 부시). O2: 마찰 없는 핀(틀·9칸 빔 2번 구멍).",
        "굽은 팔이 +10° → −70° 로 고르게 갈 때, 곧은 팔은 처음엔 거의 멈춰 있다가 핀이 굽은 부분에 들면 빨리 내려간다.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "J 자 굽은 홈 팔", "1개", arm_plan())])
    out.append(f.save("203-assembly.svg", "203 굽은 홈 팔의 진동 조립 그림"))
    return out
