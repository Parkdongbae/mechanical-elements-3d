# 069 한 톱니 정지 바퀴 — 손가락(톱니) 하나 달린 작은 바퀴 B 가 한 바퀴 돌 때, 큰 톱니바퀴 A 는 이 한 칸만 돈다.
# 손가락이 없는 동안에는 B 의 둥근 둘레가 A 의 두 이 사이에 앉아 A 를 잠근다(멈추개).
# 받침(2026-12-10 고침): 전에는 빔을 뒤에 세우고 축을 앞뒤로 꽂았는데, 빔 하나로는 설 수 없고 A(반지름 40)가 책상에 닿는다.
# 그래서 9칸 빔을 책상에 눕히고 축을 위아래로 꽂는다(부시는 축 위 끝으로). 부품 수는 그대로.
# 설계표: docs/mm507-sheets/069.md (손가락 양옆의 둘레는 이가 지나가도록 도려 냄 = 손가락이 미는 동안 A 의 이가 쓸고 가는 자리)
import math
from functools import lru_cache

import common as CM
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 69
NAME = "한 톱니 정지 바퀴"

D = 6 * STUD        # 두 축 사이 48 (9칸 빔 2번·8번 구멍)
N = 16              # A 의 이 수(한 칸 22.5°)
RA, RR = 40.0, 33.5  # A 이끝·이뿌리 반지름(이 높이 6.5)
TIP_W = 1.8         # 이끝 평평한 폭(뾰족하면 뽑을 때 녹아 뭉개진다)
ROOT_W = 4.8        # 이뿌리(이 사이 바닥) 평평한 폭 — 손가락이 끼지 않게
FW = 3.4            # 손가락 폭
RF = 11.2           # 손가락 끝 반지름(B 중심에서)
CLR = 0.25          # 잠글 때 B 둘레와 A 이 사이 틈
AXLE_R = 2.56
HUB_R = 6.6         # 손가락 양옆을 판 바닥(허브) 반지름
HOLES_A = 6         # A 의 덜어 낸 구멍


def _pol(r, a):
    return (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))


@lru_cache(None)
def wheel_body():
    """A 윤곽(이 0 의 한가운데가 로컬 0°)"""
    p = 360.0 / N
    th = math.degrees(TIP_W / 2 / RA)
    gr = math.degrees(ROOT_W / 2 / RR)
    pts = []
    for i in range(N):
        c = i * p
        pts += [_pol(RR, c - p / 2 - gr), _pol(RR, c - p / 2 + gr), _pol(RA, c - th), _pol(RA, c + th)]
    return Polygon(pts).buffer(0)


@lru_cache(None)
def wheel_plan():
    holes = [P.round_hole(20 * math.cos(math.radians(30 + 60 * k)), 20 * math.sin(math.radians(30 + 60 * k)), 12.0) for k in range(HOLES_A)]
    mark = P.round_hole(27.0, 0, 3.0)   # 표시 구멍(한 칸씩 도는 것을 세어 보게)
    return wheel_body().difference(unary_union(holes + [mark, P.cross_hole()]))


def A_at(alpha):
    """A 를 alpha 도 돌린 모습(A 중심 원점). alpha = 0 이면 두 이 사이(이골)가 +x(B 쪽)를 본다"""
    return rot(wheel_body(), alpha + 180.0 / N)


def finger():
    return LineString([(0, 0), (RF - FW / 2, 0)]).buffer(FW / 2, 32)


def B_at(g, beta):
    """B 모양 g 를 beta 도 돌려 (D, 0) 에 놓음. beta = 180 이면 손가락이 A 중심을 본다"""
    return mv(rot(g, beta), D, 0)


def rim_r():
    """잠긴 자세(alpha = 0)에서 B 둘레가 A 의 이에 닿기 CLR 앞까지의 반지름"""
    return Point(D, 0).distance(A_at(0.0)) - CLR


def _push(drv, alpha, body=None, step=0.05, lim=8.0):
    """drv 와 겹치면 A 를 시계 방향(-)으로 겹치지 않을 만큼만 민다. (새 각, 걸림)"""
    body = body or wheel_body()
    A = lambda a: rot(body, a + 180.0 / N)   # noqa: E731
    if drv.intersection(A(alpha)).area < 1e-6:
        return alpha, False
    m = 0.0
    while m < lim:
        m += step
        if drv.intersection(A(alpha - m)).area < 1e-6:
            lo, hi = m - step, m
            for _ in range(14):
                mm = (lo + hi) / 2
                if drv.intersection(A(alpha - mm)).area < 1e-6:
                    hi = mm
                else:
                    lo = mm
            return alpha - hi, False
    return alpha, True


@lru_cache(None)
def finger_only(step=0.5):
    """손가락만 있을 때 B 한 바퀴(0~360°) 동안 A 의 각"""
    F = finger()
    a, out = 0.0, []
    for i in range(int(360 / step) + 1):
        b = step * i
        a, _ = _push(B_at(F, b), a)
        out.append((b, a))
    return tuple(out)


@lru_cache(None)
def driver_body():
    """B = 둥근 판(반지름 rim_r) − 손가락이 미는 동안 A 의 이가 쓸고 가는 자리 + 손가락"""
    log = finger_only()
    moving = [(b, a) for (b, a), (b0, a0) in zip(log[1:], log[:-1]) if abs(a - a0) > 1e-9]
    b0, b1 = moving[0][0] - 6, moving[-1][0] + 6
    near = Point(D, 0).buffer(rim_r() + 2, 64)
    sweep = []
    am = dict(log)
    for b, a in log:
        if b0 <= b <= b1:
            t = A_at(am[b]).intersection(near)
            if not t.is_empty:
                sweep.append(rot(mv(t, -D, 0), -b))   # B 좌표로
    cut = unary_union(sweep).buffer(CLR, 16)
    # 손가락이 톱니로 보이게, 도려 낸 곳을 같은 각 범위 안에서 허브(반지름 HUB_R)까지 더 깊게 판다(잠그는 둘레는 그대로)
    ring = Point(0, 0).buffer(rim_r() - 1.0, 180).difference(Point(0, 0).buffer(HUB_R, 96))
    angs = [math.degrees(math.atan2(y, x)) for g in polys(cut.intersection(ring.buffer(0.01)))
            for x, y in g.exterior.coords]
    if angs:
        a1 = max(abs(min(angs)), abs(max(angs)))   # 손가락(로컬 0°)을 둘러싼 범위(양쪽 같게)
        a0 = -a1
        wedge = Polygon([(0, 0)] + [_pol(rim_r() + 3, a) for a in np.linspace(a0, a1, 40)])
        cut = cut.union(wedge.difference(Point(0, 0).buffer(HUB_R, 96)))
    disc = Point(0, 0).buffer(rim_r(), 180).difference(cut)
    disc = max(polys(disc), key=lambda p: p.area)
    return unary_union([disc, finger()])


def driver_plan():
    return driver_body().difference(P.cross_hole())


PARTS = [
    dict(file="069-wheel.stl", label="큰 톱니바퀴 A(이 16개)", count=1, make=lambda: CM.layers([(wheel_plan(), 0, T)]), probe=None),
    dict(file="069-finger.stl", label="한 톱니 바퀴 B", count=1, make=lambda: CM.layers([(driver_plan(), 0, T)]), probe=None),
]

GUIDE = dict(
    principle="작은 바퀴 B 에는 톱니(손가락)가 하나뿐이에요. B 가 한 바퀴 돌 때 손가락이 큰 바퀴 A 의 이를 한 칸만 밀어요. "
              "손가락이 없는 동안에는 B 의 둥근 둘레가 A 의 두 이 사이에 앉아 있어서, A 를 손으로 밀어도 돌지 않아요.",
    lego=[("beam9", 1, "받침"), ("axle3", 1, "A 축"), ("axle4", 1, "B 축"), ("bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "9칸 빔(검정)을 바닥에 눕혀요. 빔 구멍은 왼쪽부터 1~9번이에요. 2번 구멍에 3칸 축(노랑), 8번 구멍에 4칸 축(검정)을 위에서 꽂아 아래 끝이 빔 밑면과 맞게 해요. 두 축 사이는 48 mm(6칸)예요.",
        "2번 축에 큰 톱니바퀴 A 를 끼워 빔 위에 얹고, 축 위 끝에 부시(연회색)를 끼워요.",
        "8번 축에 한 톱니 바퀴 B 를 뽑을 때 바닥에 닿았던 면이 아래로 가게 끼워요. 손가락이 A 반대쪽을 보게 하면 B 의 둥근 둘레가 A 의 두 이 사이에 들어가요(A 를 살짝 돌려 맞춰요).",
        "8번 축에 12이 기어(검정)를 끼워 손잡이로 쓰고, 맨 위에 부시(연회색)를 끼워 빠지지 않게 해요.",
        "손잡이를 위에서 볼 때 반시계로 돌려요. 손가락이 이를 한 칸 밀고 나가면, 다시 둥근 둘레가 A 를 잠가요.",
    ],
    ask=["B 를 몇 바퀴 돌려야 A 가 한 바퀴 돌까요? A 의 이를 세어 봐요.",
         "B 의 둥근 둘레가 이 사이에 앉아 있을 때 A 를 손으로 돌려 보면 어떻게 되나요? 왜 그럴까요?"],
    note="두 부품 모두 넓은 면을 바닥에 눕혀 뽑아요. 지지대는 필요 없어요. B 는 손가락 양옆을 판 모양이 한쪽으로 조금 치우쳐 있어서, 끼울 때 뽑을 때 바닥에 닿았던 면이 아래(빔 쪽)로 가게 해요.",
    common=[],
    simplify=["책의 큰 바퀴는 이가 30개쯤이지만 16개로 줄였어요. 출력한 손가락(폭 3.4 mm)이 이 하나를 정확히 한 칸 밀려면 이가 이만큼 커야 해요(계산으로 맞춤).",
              "이끝과 이골 바닥을 조금 평평하게 했어요(뾰족하면 뽑을 때 뭉개지고, 손가락이 이골에 낄 수 있어서).",
              "책보다 B 가 조금 크고 손가락이 짧아요. 책 그림 크기로는 한 바퀴에 이가 두 칸 넘어가요(설계표 계산).",
              "손잡이(12이 기어)와 받침 빔은 책에 없는 것을 더했어요."],
)


# ── 계산 ─────────────────────────────────────────────
@lru_cache(None)
def simulate(turns=3, step=0.5):
    """B 를 반시계로 돌리며(손가락이 A 를 볼 때 180°) A 가 밀린 각. 처음 A 는 잠긴 자세 0°. [(beta, alpha)], 걸림"""
    Bg = driver_body()
    a, out, jam = 0.0, [], False
    for i in range(int(360 * turns / step) + 1):
        b = step * i
        a, j = _push(B_at(Bg, b), a)
        jam = jam or j
        out.append((b, a))
    return tuple(out), jam


def lock_play(beta, alpha):
    """B 가 beta, A 가 alpha 일 때 A 를 양쪽으로 돌려 B 에 닿기까지의 각(도) (+쪽, -쪽)"""
    Bg = B_at(driver_body(), beta)
    res = []
    for sgn in (1, -1):
        lo, hi = 0.0, 6.0
        if Bg.intersection(A_at(alpha + sgn * hi)).area < 1e-6:
            res.append(hi)
            continue
        for _ in range(20):
            mid = (lo + hi) / 2
            if Bg.intersection(A_at(alpha + sgn * mid)).area > 1e-6:
                hi = mid
            else:
                lo = mid
        res.append(lo)
    return tuple(res)


def check():
    log, jam = simulate()
    p = 360.0 / N
    am = dict(log)
    adv = [am[360.0 * k] - am[360.0 * (k + 1)] for k in range(3)]
    moving = [b % 360 for (b, a), (b0, a0) in zip(log[1:], log[:-1]) if abs(a - a0) > 1e-9 and b >= 360]
    span = (min(moving), max(moving)) if moving else (0, 0)
    # 잠긴 동안(손가락이 A 반대쪽: beta 0~90°, 270~360°) A 의 헐거움
    plays = [lock_play(b + 360.0, am[b + 360.0]) for b in (0, 30, 60, 90, 270, 300, 330)]
    pl_p = max(x[0] for x in plays)
    pl_m = max(x[1] for x in plays)
    rb = rim_r()
    body = driver_body()
    ch = P.cross_hole()
    wall_b = body.exterior.distance(ch)
    wall_a = min_wall(wheel_plan())
    ax = min(A_at(a).distance(Point(D, 0)) for a in np.arange(0, p, 0.5))
    tip_gap = (D - RF) - RR
    bad, worst, nov = overlaps()
    return [
        ("레고·출력 부품끼리 겹치지 않음(잠긴·미는 자세)", not bad, "; ".join(bad[:6]) if bad else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³"),
        ("축 길이: A 축 = 빔 + A + 부시, B 축 = 빔 + B + 12이 기어 + 부시(아래 끝 = 빔 밑면)",
         Z_BUSH_A[1] <= Z_AXLE["A"][1] + 1e-9 and Z_BUSH_B[1] <= Z_AXLE["B"][1] + 1e-9 and abs(BEAM_X[7] - D) < 1e-9,
         f"A 축 {Z_BUSH_A[1]:.1f} ≤ 24, B 축 {Z_BUSH_B[1]:.1f} ≤ 32, B 축 = 빔 8번 구멍"),
        ("빔을 책상에 눕혀 섬(A·B 가운데가 빔 위, A 는 책상에서 8 mm 뜸)", BEAM_X[0] - 3.6 < 0 < D < BEAM_X[-1] + 3.6,
         f"빔 x {BEAM_X[0] - 3.6:.1f} ~ {BEAM_X[-1] + 3.6:.1f}, 두 축 x 0 · {D:.0f}"),
        ("B 한 바퀴에 A 한 칸(22.5°) — 둘째·셋째 바퀴", all(abs(x - p) < 0.05 for x in adv[1:]),
         " / ".join(f"{x:.2f}°" for x in adv) + "(첫 바퀴만 처음 놓은 자리에서 0.3° 더 감 — 손가락이 놓는 자리)"),
        ("걸림 없음(밀 때마다 8° 안에서 풀림)", not jam, "걸림 없음" if not jam else "걸림"),
        ("A 가 움직이는 구간(B 의 각)", span[1] - span[0] < 120, f"{span[0]:.1f}° ~ {span[1]:.1f}° ({span[1] - span[0]:.1f}° 동안, 나머지는 멈춤)"),
        ("잠긴 동안 A 헐거움(양쪽 모두 1.5° 안)", pl_p < 1.5 and pl_m < 1.5, f"앞으로 {pl_p:.2f}°, 뒤로 {pl_m:.2f}°"),
        ("B 둘레 반지름 / 손가락 끝 반지름", RF > rb, f"{rb:.2f} / {RF:.1f} mm"),
        ("손가락 끝 ~ A 이골 바닥", tip_gap >= 0.5, f"{tip_gap:.2f} mm"),
        ("A 이끝 ~ B 축 중심(축 반지름 2.56 보다 커야)", ax > AXLE_R + 2.0, f"{ax:.2f} mm"),
        ("살 두께: B 십자 구멍 둘레(도려 낸 곳 포함)", wall_b >= 2.0, f"{wall_b:.2f} mm"),
        ("살 두께: A 구멍 사이", wall_a >= 2.0, f"{wall_a:.2f} mm"),
        ("살 두께: 손가락 폭 / B 의 2 mm 보다 얇은 곳 넓이", FW >= 2.0 and thin_area(body) < 0.3, f"{FW:.1f} mm / {thin_area(body):.2f} mm²"),
    ]


# ── 조립 자리(단계 그림·겹침 검사용, mm): x 오른쪽(빔 길이), y 뒤, z 위. 9칸 빔을 책상에 눕힘(밑면 z 0, 윗면 z 8) ──
# 빔 구멍은 모두 빔 면에 수직(위아래)이라 틀 구멍 방향 검사는 필요 없다. 축은 아래 끝이 빔 밑면과 맞다.
# A 축(3칸 24) = 빔 8 + A 7.8 + 부시 8,  B 축(4칸 32) = 빔 8 + B 7.8 + 12이 기어 8 + 부시 8.
# 위에서 본 모습 = 2D 그림(x 오른쪽, y 뒤). A·B 는 뽑은 자세 그대로(바닥에 닿았던 면이 아래) 얹는다.
BEAM_T = 8.0
BEAM_X = [-STUD + STUD * k for k in range(9)]        # 9칸 빔 구멍 1~9번 (2번 = x 0, 8번 = x 48)
AX_X = (0.0, D)
Z_A = (BEAM_T, BEAM_T + T)
Z_G12 = (BEAM_T + T, BEAM_T + T + 8.0)               # B 축 손잡이 12이 기어
Z_BUSH_A = Z_G12                                     # A 축 위 부시
Z_BUSH_B = (Z_G12[1], Z_G12[1] + 8.0)                # B 축 맨 위 부시
Z_AXLE = {"A": (0.0, 3 * STUD), "B": (0.0, 4 * STUD)}


def A_solid(alpha=0.0):
    return CM.layers([(wheel_plan(), 0, T)]).rotate([0, 0, alpha + 180.0 / N]).translate([0, 0, BEAM_T])


def B_solid(beta=0.0):
    return CM.layers([(driver_plan(), 0, T)]).rotate([0, 0, beta]).translate([D, 0, BEAM_T])


def beam_solid():
    m = S.box((BEAM_X[0] - 3.6, -3.6, 0), (BEAM_X[-1] + 3.6, 3.6, BEAM_T))
    for x in BEAM_X:
        m = m - S.cylinder((x, 0, -1), (x, 0, BEAM_T + 1), 2.45)
    return m


def solids3d(beta=0.0, alpha=0.0):
    return [("9칸 빔", beam_solid()), ("A", A_solid(alpha)), ("B", B_solid(beta)),
            ("A 축", S.axle((0, 0, Z_AXLE["A"][0]), (0, 0, Z_AXLE["A"][1]))),
            ("B 축", S.axle((D, 0, Z_AXLE["B"][0]), (D, 0, Z_AXLE["B"][1]))),
            ("A 부시", S.tube((0, 0, Z_BUSH_A[0]), (0, 0, Z_BUSH_A[1]), 3.6)),
            ("12이 손잡이", S.tube((D, 0, Z_G12[0]), (D, 0, Z_G12[1]), 12 / 2 - 1.25)),
            ("B 부시", S.tube((D, 0, Z_BUSH_B[0]), (D, 0, Z_BUSH_B[1]), 3.6))]


ALLOWED = {("A 축", "A"), ("B 축", "B")}     # 십자 구멍(축을 원기둥으로 어림해 구멍 모서리에 걸림)


def overlaps():
    log, _ = simulate()
    am = dict(log)
    bad, worst, n = [], 0.0, 0
    for b in (0.0, 360.0 + 180.0, 360.0 + 200.0):
        sol = solids3d(b, am.get(b, 0.0))
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, ma = sol[i]
                c, mc = sol[j]
                if (a, c) in ALLOWED or (c, a) in ALLOWED:
                    continue
                v, hit = S.overlap(ma, mc)
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{c}(B {b % 360:.0f}°) {v:.2f} mm³")
    return bad, worst, n


# ── 그림 ─────────────────────────────────────────────
def _scene(f, beta, alpha, title, note):
    bm, pts = beam(9, -8, 0)
    f.lego(bm, "beam9", 0.5, 0.9, dash="4 2")
    f.printed(rot(wheel_plan(), alpha + 180.0 / N), 0.9)
    f.printed(B_at(driver_plan(), beta), 1.0, "hp2", 1.4)
    f.lego(mv(Point(0, 0).buffer(7.0, 32), D, 0), "gear12", 0.35, 0.8)
    f.axle(0, 0, alpha, key="axle3")
    f.axle(D, 0, beta, key="axle4")
    hole_numbers(f, pts, dy=-5.6)
    f.arc_arrow(D, 0, 15.5, beta - 70, beta - 20)
    f.text(D / 2 - 6, -50, title, "t")
    f.text(D / 2 - 6, -56.5, note, "s")


def draw():
    out = []
    f = Fig(820, 520)
    f.text(20, 32, "069 한 톱니 정지 바퀴 — 큰 톱니바퀴 A 1개, 한 톱니 바퀴 B 1개 (둘 다 두께 7.8)", "h", "start", px=True)
    f.at(230, 270, 2.9)
    f.printed(wheel_plan())
    cross_mark(f, 0, 0)
    f.label(RA * math.cos(math.radians(45)), RA * math.sin(math.radians(45)), 44, 52, f"이 {N}개(이끝 반지름 {RA:.0f})", "start")
    f.label(27, 0, 46, 8, "표시 구멍", "start")
    f.label(20 * math.cos(math.radians(210)), 20 * math.sin(math.radians(210)), -30, -50, "덜어 낸 구멍 6개", "end")
    f.dimension(-RR, -RA - 6, RR, -RA - 6, f"이골 바닥 지름 {2 * RR:.0f}", (0, 14))
    f.at(610, 230, 7.0)
    f.printed(driver_plan())
    cross_mark(f, 0, 0)
    rb = rim_r()
    f.label(RF, 0, RF + 1, 10, "손가락(톱니)", "start")
    f.label(-rb * 0.72, -rb * 0.69, -12, -17, f"둥근 둘레 = 잠금(반지름 {rb:.1f})", "end")
    f.label(8.0, 3.5, -2, 19, "도려 낸 곳(이가 지나감)", "start")
    f.dimension(0, -rb - 3, RF, -rb - 3, f"손가락 끝 {RF}", (0, 14))
    notes(f, 440, [
        "B 의 둥근 둘레는 잠긴 자세에서 A 의 두 이에 닿기 0.25 mm 앞까지 오는 원이다.",
        "손가락 양옆은 손가락이 A 를 미는 동안 A 의 이가 B 쪽으로 쓸고 들어오는 자리만큼 도려 냈다(계산으로 만든 모양).",
        "A 의 이끝·이골 바닥은 조금 평평하다(이끝 폭 1.8, 이골 바닥 폭 4.8).",
    ])
    out.append(f.save("069-parts.svg", "069 한 톱니 정지 바퀴 부품 그림"))

    log, _ = simulate()
    am = dict(log)
    f = Fig(860, 560)
    f.text(20, 32, "069 조립 — 위에서 본 모습, 눕힌 9칸 빔 2번 구멍에 A, 8번 구멍에 B (축 사이 48 mm = 6칸)", "h", "start", px=True)
    f.at(130, 230, 2.55)
    _scene(f, 360.0, am[360.0], "잠긴 자세", "B 의 둥근 둘레가 이 사이에 앉아 A 가 못 돈다")
    hole_tag(f, 0, 0, "2번", dx=6, dy=-12)
    hole_tag(f, D, 0, "8번", dx=8, dy=-12)
    bpush = 540.0
    f.at(530, 230, 2.55)
    _scene(f, bpush, am[bpush], "미는 자세", "손가락이 이 하나를 밀어 A 가 한 칸(22.5°) 간다")
    y = notes(f, 400, [
        "1) 9칸 빔(검정)을 눕혀 2번에 3칸 축(노랑), 8번에 4칸 축(검정)을 위에서 꽂는다.  2) 2번에 A + 부시(연회색), 8번에 B(손가락이 A 반대쪽).",
        "3) 8번 축에 12이 기어(검정) 손잡이 + 부시.  위에서 보아 B 를 반시계로 한 바퀴 돌리면 A 는 시계로 한 칸만 가고, 나머지 동안은 잠겨 있다.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "큰 톱니바퀴 A", "1개", wheel_plan()), ("print", "한 톱니 바퀴 B", "1개", driver_plan())])
    out.append(f.save("069-assembly.svg", "069 한 톱니 정지 바퀴 조립 그림"))
    return out
