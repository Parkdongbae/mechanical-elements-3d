# 042 엇각 기어 (1) — 비스듬한 이(30°) 기어가, 축을 30° 돌려 놓은 곧은 이 기어를 돌린다. 두 축은 평행하지도 만나지도 않고 엇갈린다.
# 비스듬한 이의 기운 각만큼 축을 돌리면, 맞닿는 곳에서 두 기어의 이 방향이 같아져서 서로 물린다.
# 설계표: docs/mm507-sheets/042.md (A = 헬릭스각 30° 18이, B = 곧은 이 20이, 이에 수직인 모듈 같음, 축 사이각 30°, 속도비 −0.9)
# 여기서는 이에 수직인 모듈 2, 14이 : 16이(0.875). 레고로는 30° 축을 꽂을 수 없어서, 출력한 「엇각 받침」 한 개가
# 곧은 구멍(A 축)과 30° 기운 구멍(B 축)을 함께 가지고, 7×11 틀(짧은 변을 아래로 세움) 윗변 4·6번에 핀 두 개로 붙는다(A 축은 윗변 5번).
# 받침은 틀 쪽 면을 바닥에 두고 뽑는다: 곧은 구멍·핀 구멍은 세로, B 구멍은 세운 면에서 30° 만 기울어 지지대가 필요 없다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 42
NAME = "엇각 기어 (1)"

MN = 2.0
ZA, ZB = 14, 16
BETA = 30.0                         # A 헬릭스각 = 축 사이각
MT = MN / math.cos(math.radians(BETA))
RA, RB = MT * ZA / 2, MN * ZB / 2   # 16.17, 16
C = RA + RB                         # 32.17
ALPHA_T = math.degrees(math.atan(math.tan(math.radians(20)) / math.cos(math.radians(BETA))))
WA, WB = 10.0, 8.0
BL = 0.15
HAND = 1                            # 계산으로 찾은 맞는 조합(아래 check 의 「다른 조합」 참고)
TILT = 1                            # B 축 = y 둘레로 +30° (앞으로 갈수록 +x 쪽)
DIR = 1                             # ψ = −DIR·(ZA/ZB)·θ + 위상
PHASE = 0.0

# 자리: 7×11 틀을 짧은 변이 아래로 세움. 왼쪽 아래 구멍 (0,0), 윗변 y = 80(구멍 x = 0 … 48, 1~7번)
HA = 5
PA = ((HA - 1) * STUD, 10 * STUD)
PB = (PA[0], PA[1] - C)
PINS = [(PA[0] - STUD, PA[1]), (PA[0] + STUD, PA[1])]
H_BLOCK = 12.0
Z0 = T                              # 받침 뒷면 = 틀 앞면
ZF = Z0 + H_BLOCK                   # 받침 앞면 19.8
ZC = ZF + (WB / 2 + 1.5 * STUD) * math.cos(math.radians(BETA))   # 기어 가운데 높이(B 축을 따라 받침 앞면 ~ B 뒷면 12 = 부시 + 반 부시)
UB = (math.sin(math.radians(TILT * BETA)), 0.0, math.cos(math.radians(BETA)))


@lru_cache(None)
def prof_a():
    return CM.involute_gear(ZA, MT, alpha=ALPHA_T, s=math.pi * MT / 2 - BL / math.cos(math.radians(BETA)), ra=RA + MN, rf=RA - 1.25 * MN, n_flank=14)


@lru_cache(None)
def prof_b():
    return CM.involute_gear(ZB, MN, s=math.pi * MN / 2 - BL, n_flank=14)


TW_A = HAND * math.degrees(WA * math.tan(math.radians(BETA)) / RA)


@lru_cache(None)
def body_a():
    """가운데(z = 0)가 기어 폭 가운데. 비스듬한 이"""
    return CM.cross_section(prof_a()).extrude(WA, 30, TW_A).translate((0, 0, -WA / 2)).rotate((0, 0, -TW_A / 2))


@lru_cache(None)
def body_b():
    return CM.cross_section(prof_b()).extrude(WB).translate((0, 0, -WB / 2))


def a_world(th):
    return body_a().rotate((0, 0, th)).translate((PA[0], PA[1], ZC))


def b_world(ps, body=None):
    return (body or body_b()).rotate((0, 0, ps)).rotate((0, TILT * BETA, 0)).translate((PB[0], PB[1], ZC))


# 엇각 받침(세상 자리). 바닥(틀 쪽) z = Z0
@lru_cache(None)
def block_plan():
    top = box(PINS[0][0] - 6.0, PA[1] - 6.0, PINS[1][0] + 6.0, PA[1] + 5.2)
    t_back = (Z0 - ZC) / UB[2]
    xb = PB[0] + t_back * UB[0]                       # B 구멍이 뒷면에서 나오는 x
    low = box(min(xb, PB[0]) - 6.5, PB[1] - 7.0, max(xb, PB[0] + 0) + 6.5, PB[1] + 7.0)
    g = unary_union([top, low]).convex_hull.buffer(-1.0).buffer(1.0)
    return g.difference(unary_union([P.round_hole(*PA)] + [P.round_hole(x, y) for x, y in PINS]))


def block_world():
    m = CM.prism(block_plan(), Z0, ZF)
    L = 60.0
    cyl = mf_cyl(P.PIN_D / 2, L).translate((0, 0, -L / 2)).rotate((0, TILT * BETA, 0)).translate((PB[0], PB[1], ZC))
    return m - cyl


def mf_cyl(r, h):
    return CM.cross_section(Point(0, 0).buffer(r, 48)).extrude(h)


PARTS = [
    dict(file="042-helical-14.stl", label="비스듬한 이 기어 14이(30°, 구동)", count=1,
         make=lambda: (body_a() - CM.prism(P.cross_hole(), -WA, WA)).translate((0, 0, WA / 2)), probe=None),
    dict(file="042-spur-16.stl", label="곧은 이 기어 16이(피동)", count=1,
         make=lambda: (body_b() - CM.prism(P.cross_hole(), -WB, WB)).translate((0, 0, WB / 2)), probe=None),
    dict(file="042-skew-block.stl", label="엇각 받침(곧은 구멍 + 30° 기운 구멍)", count=1,
         make=lambda: block_world().translate((-PA[0], -PA[1], -Z0)), probe=[(0, 0), (-STUD, 0), (STUD, 0)]),
]

GUIDE = dict(
    principle="위 기어는 이가 30° 비스듬하고, 아래 기어는 이가 곧아요. 아래 기어의 축을 30° 돌려 놓으면 맞닿는 곳에서 두 기어의 이 방향이 같아져서 서로 물려요. "
              "그래서 평행하지도 만나지도 않는(엇갈린) 두 축 사이에 회전을 전할 수 있어요. 이가 점으로 닿고 이를 따라 미끄러지며 물려서, 큰 힘보다는 가벼운 힘을 전할 때 써요. "
              "빠르기 비는 지름이 아니라 잇수의 비(14 : 16)로 정해져요.",
    lego=[("frame7x11", 1, "뒤판(짧은 변을 아래로 세움)"), ("pin", 2, "엇각 받침"), ("axle7", 1, "비스듬한 이 기어 축"), ("axle6", 1, "곧은 이 기어 축"),
          ("bush", 4), ("half_bush", 1), ("gear12", 1, "손잡이")],
    steps=[
        f"7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 윗변 구멍을 왼쪽부터 1~7번이라고 해요.",
        f"엇각 받침을 넓은 면이 틀에 닿게 대고, 검정 핀 두 개로 윗변 {HA - 1}번·{HA + 1}번에 붙여요(받침의 가운데 구멍이 윗변 {HA}번과 겹쳐요).",
        f"7칸 축(노랑)을 뒤에서 부시 → 윗변 {HA}번 → 받침 가운데 구멍 → 부시 → 비스듬한 이 기어(14이) → 12이 기어(손잡이) 순으로 꽂아요.",
        "6칸 축(빨강)을 뒤에서 부시 → 받침의 기운 구멍 → 부시 → 반 부시 → 곧은 이 기어(16이) 순으로 꿰어요. 곧은 이 기어를 살살 돌려 위 기어에 물려요.",
        "손잡이를 돌리며, 위에서 내려다보아 두 축이 몇 도로 엇갈려 있는지 봐요.",
    ],
    ask=["두 기어의 지름은 거의 같은데, 위 기어를 한 바퀴 돌리면 아래 기어는 몇 바퀴 돌까요? 무엇이 빠르기를 정할까요?",
         "아래 기어 축을 30° 가 아니라 평행하게 놓으면 왜 물리지 않을까요? 위 기어 이의 방향과 견주어 봐요."],
    note="기어 두 개는 눕혀서 뽑아요(비스듬한 이 옆면은 세운 면에서 28°쯤). 엇각 받침은 틀에 닿는 넓은 면을 바닥에 두고 뽑아요(기운 구멍은 세운 면에서 30°). 모두 지지대가 필요 없어요.",
    common=[],
    simplify=["설계표의 18이 : 20이 대신 14이 : 16이(빠르기 비 0.875, 설계표 0.9)로 하고 이에 수직인 모듈을 2 로 키웠어요. 헬릭스각·축 사이각 30° 는 같아요.",
              "레고에는 30° 로 축을 꽂는 부품이 없어서, 두 축 구멍을 함께 가진 받침 하나를 뽑아 틀에 붙였어요. 책에는 받침이 그려져 있지 않아요.",
              "손잡이(12이 기어)는 책에 없는 것을 더했어요."],
)


# ── 계산 ─────────────────────────────────────────────
def _ov(th, ps):
    return (a_world(th) ^ b_world(ps)).volume()


def _push(th, ps, sgn, step=0.5, lim=12.0):
    if _ov(th, ps) < 1e-4:
        return ps
    m = 0.0
    while m < lim:
        m += step
        if _ov(th, ps + sgn * m) < 1e-4:
            lo, hi = m - step, m
            for _ in range(11):
                mm = (lo + hi) / 2
                if _ov(th, ps + sgn * mm) < 1e-4:
                    hi = mm
                else:
                    lo = mm
            return ps + sgn * hi
    return None


@lru_cache(None)
def simulate(span=2 * 360.0 / ZA, step=1.0):
    sgn = -DIR
    ps = PHASE - sgn * 1.0
    out = []
    th = 0.0
    while th <= span + 1e-9:
        p = _push(th, ps, sgn)
        if p is None:
            return tuple(out), True
        ps = p
        out.append((th, ps))
        th += step
    return tuple(out), False


def play(th, ps):
    res = []
    for s in (1, -1):
        lo, hi = 0.0, 6.0
        for _ in range(12):
            m = (lo + hi) / 2
            if _ov(th, ps + s * m) > 1e-4:
                hi = m
            else:
                lo = m
        res.append(lo)
    return sum(res)


def wrong_combo():
    """B 를 반대로 돌려 놓거나(−30°) A 이를 반대로 비스듬하게 하면: 어느 위상에서도 겹침"""
    out = []
    a_wrong = CM.cross_section(prof_a()).extrude(WA, 30, -TW_A).translate((0, 0, -WA / 2)).rotate((0, 0, TW_A / 2))
    for kind in ("tilt", "hand"):
        best = 9e9
        for c in np.arange(0, 360.0 / ZB, 1.0):
            m = 0.0
            for th in (0.0, 7.0, 13.0):
                ps = -DIR * ZA / ZB * th + c
                if kind == "tilt":
                    b = body_b().rotate((0, 0, ps)).rotate((0, -TILT * BETA, 0)).translate((PB[0], PB[1], ZC))
                    m = max(m, (a_world(th) ^ b).volume())
                else:
                    a = a_wrong.rotate((0, 0, th)).translate((PA[0], PA[1], ZC))
                    m = max(m, (a ^ b_world(ps)).volume())
            best = min(best, m)
        out.append(best)
    return out


def axle_world(p, u, t0, t1):
    L = t1 - t0
    m = mf_cyl(2.4, L).translate((0, 0, t0))
    ang = math.degrees(math.atan2(u[0], u[2]))
    return m.rotate((0, ang, 0)).translate(p)


def check():
    log, jam = simulate()
    k = len(log) // 3
    ratio = (log[-1][1] - log[k][1]) / (log[-1][0] - log[k][0])
    dev = [abs((ps - log[k][1]) + DIR * ZA / ZB * (th - log[k][0])) for th, ps in log[k:]]
    plays = [play(th, ps) for th, ps in log[k::8]]
    wr = wrong_combo()
    ang = math.degrees(math.acos(UB[2]))
    th, ps = log[k]
    blk = block_world()
    g_ab = blk.min_gap(a_world(th), 5.0)
    g_bb = blk.min_gap(b_world(ps), 5.0)
    ax_a = axle_world((PA[0], PA[1], 0.0), (0, 0, 1), -STUD, -STUD + 7 * STUD)
    t_back = (Z0 - ZC) / UB[2]
    ax_b = axle_world((PB[0], PB[1], ZC), UB, t_back - STUD, t_back - STUD + 6 * STUD)
    g1 = ax_a.min_gap(b_world(ps), 5.0)
    g2 = ax_b.min_gap(a_world(th), 5.0)
    tail_x = PB[0] + (t_back - STUD) * UB[0] - BUSH_R if UB[0] > 0 else PB[0] + (t_back - STUD) * UB[0] + BUSH_R
    tail_gap = tail_x - 3.6 if UB[0] > 0 else (6 * STUD - 3.6) - tail_x
    bb = math.degrees(math.atan(math.tan(math.radians(BETA)) * math.cos(math.radians(ALPHA_T))))
    wall = min_wall(block_plan())
    gs = lambda g: "5 이상" if g >= 4.99 else f"{g:.2f}"   # noqa: E731
    return [
        ("돌리는 내내 겹침 없이 밀려 돎(3D 부피로)", not jam, "걸림 없음" if not jam else "걸림"),
        ("빠르기 비 = 잇수 비 14/16 = 0.875(지름 비는 1.01)", abs(abs(ratio) - ZA / ZB) < 0.01, f"{ratio:+.4f}, 피치 지름 {2 * RA:.1f} : {2 * RB:.1f}"),
        ("고르게 돎(잇수 비 법칙에서 벗어남)", max(dev) < 0.8, f"최대 {max(dev):.2f}°"),
        ("틈(위 기어를 붙잡고 아래 기어를 흔들어 노는 각)", 0.3 < min(plays) and max(plays) < 5.0, f"{min(plays):.2f}~{max(plays):.2f}°"),
        ("두 축 사이각 = 위 기어 이의 기운 각", abs(ang - BETA) < 1e-6, f"{ang:.1f}° = 헬릭스각 {BETA:.0f}°, 축 사이(공통 수직선) {C:.2f} mm"),
        ("다른 조합(축을 반대로 30°, 이를 반대로 기울임)은 물리지 않음", min(wr) > 5.0, f"어느 위상에서도 겹침 {wr[0]:.0f} / {wr[1]:.0f} mm³ 이상"),
        ("받침 ~ 위 기어 / 아래 기어", g_ab >= 0.8 and g_bb >= 0.8, f"{gs(g_ab)} / {gs(g_bb)} mm"),
        ("위 축 ~ 아래 기어 / 아래 축 ~ 위 기어", g1 >= 0.8 and g2 >= 0.8, f"{gs(g1)} / {gs(g2)} mm"),
        ("아래 축 뒤 끝(부시)이 틀 옆변에 안 닿음", tail_gap >= 0.5, f"{tail_gap:.1f} mm"),
        ("지지대 없이 뽑힘: 비스듬한 이 옆면 / 받침의 기운 구멍", bb < 45 and BETA < 45, f"{bb:.1f}° / {BETA:.0f}°"),
        ("살 두께: 받침(구멍 사이·가장자리)", wall >= 2.0, f"{wall:.2f} mm"),
    ]


BUSH_R = 3.6


# ── 그림 ─────────────────────────────────────────────
LC_STROKE = "#7c2d12"


def proj_front(m):
    return man_project(m)


def proj_top(m):
    """위에서 내려다본 모습: 좌표 (x, z)"""
    g = man_project(m.rotate((-90, 0, 0)))
    return g


def draw():
    out = []
    log, _ = simulate()
    th, ps = log[len(log) // 2]
    f = Fig(860, 560)
    f.text(20, 32, "042 엇각 기어 (1) — 비스듬한 이 14이, 곧은 이 16이, 엇각 받침 1개씩 뽑기", "h", "start", px=True)
    f.at(130, 190, 3.2)
    f.printed(prof_a().difference(P.cross_hole()))
    cross_mark(f, 0, 0)
    f.text(0, -RA - MN - 8, f"비스듬한 이 14이(30°), 폭 {WA:.0f}", "s")
    f.at(330, 190, 3.2)
    f.printed(prof_b().difference(P.cross_hole()), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.text(0, -RB - MN - 8, f"곧은 이 16이, 폭 {WB:.0f}", "s")
    # 받침: 앞모습 + 옆 단면
    f.at(560, 250, 2.6)
    f.printed(mv(block_plan(), -PA[0], -PA[1]))
    for x, y in [PA] + PINS:
        round_mark(f, x - PA[0], y - PA[1])
    f.label(0, 0, 26, 14, "곧은 구멍(위 기어 축, 윗변 5번)", "start", cls="s")
    f.label(PINS[1][0] - PA[0], 0, 26, 4, "핀 구멍(윗변 4·6번)", "start", cls="s")
    sec = man_slice(block_world().rotate((90, 0, 0)), PB[1])
    sec = unary_union([Polygon([(x - PA[0], -y) for x, y in p.exterior.coords]) for p in polys(sec)])
    f.at(700, 330, 2.6)
    f.printed(mv(sec, 0, -Z0 - H_BLOCK / 2), 1.0, "hp2")
    f.text(-6, -18, "B 구멍 높이에서 자른 면(30° 기움, 아래 = 틀 쪽 = 뽑을 때 바닥)", "s")
    notes(f, 470, [
        f"비스듬한 이: 이에 수직인 모듈 {MN:.0f}(단면 {MT:.2f}), 피치 반지름 {RA:.2f}. 곧은 이: 모듈 {MN:.0f}, 피치 반지름 {RB:.0f}. 축 사이 {C:.2f} mm.",
        f"받침 두께 {H_BLOCK:.0f}: 곧은 구멍·핀 구멍은 세로, B 구멍은 30° 기움. 틀 쪽 넓은 면을 바닥에 두고 뽑아요.",
    ])
    out.append(f.save("042-parts.svg", "042 엇각 기어 (1) 부품 그림"))

    f = Fig(860, 820)
    f.text(20, 32, f"042 조립 — 7×11 틀(짧은 변을 아래로) 윗변 {HA}번 = 위 기어, 엇각 받침은 윗변 {HA - 1}·{HA + 1}번에 핀", "h", "start", px=True)
    # 앞모습
    f.at(230, 400, 3.0)
    fr, bot, left, right, top = frame(7, 11, 0, 0)
    f.lego(fr, "frame7x11", 0.4, 0.9, dash="4 2")
    f.printed(block_plan(), 0.55, "hp2")
    f.printed(proj_front(b_world(ps)), 0.95, "hp2")
    f.printed(proj_front(a_world(th)), 0.95)
    f.axle(*PA, th, key="axle7")
    for x, y in PINS:
        f.pin(x, y)
    hole_numbers(f, top, dy=5.6)
    f.arc_arrow(*PA, RA + 5, 150, 200)
    f.label(*PA, -40, 98, f"위 기어: 윗변 {HA}번", "middle")
    f.label(PB[0] + 4, PB[1] - 6, 70, 22, "아래 기어: 받침의 기운 구멍", "start")
    f.label(PINS[0][0] - 4, PINS[0][1] - 12, -34, 52, "엇각 받침", "middle")
    f.text(24, -14, "앞에서 본 모습", "t")
    # 위에서 본 모습(아래가 뒤)
    f.at(600, 470, 3.0)
    f.lego(box(-3.6, 0, 51.6, T), "frame7x11", 0.6, 0.9)
    f.printed(proj_top(block_world()), 0.5, "hp2")
    f.printed(proj_top(b_world(ps)), 0.9, "hp2")
    f.printed(proj_top(a_world(th)), 0.75)
    t_back = (Z0 - ZC) / UB[2]
    for p0, u, t0, n, key in ((PA + (0.0,), (0, 0, 1), -STUD, 7, "axle7"), (PB + (ZC,), UB, t_back - STUD, 6, "axle6")):
        x0, z0 = p0[0] + u[0] * t0, p0[2] + u[2] * t0
        x1, z1 = p0[0] + u[0] * (t0 + n * STUD), p0[2] + u[2] * (t0 + n * STUD)
        f.path(LineString([(x0, z0), (x1, z1)]).buffer(2.4, cap_style=2), LC_COLORS(key)[0], LC_COLORS(key)[1], 0.8)
    f.line(PA[0], ZC, PA[0], ZC + 30, "lead")
    f.line(PB[0], ZC, PB[0] + 30 * UB[0] / UB[2], ZC + 30, "lead")
    f.text(PA[0] + 6, ZC + 32, "30°", "t", "start")
    f.text(24, -12, "위에서 본 모습(아래가 틀, 위가 앞)", "t")
    y = notes(f, 600, [
        f"1) 틀을 짧은 변이 아래로 세워요.  2) 엇각 받침을 틀 앞에 대고 검정 핀 2개로 윗변 {HA - 1}·{HA + 1}번에.",
        f"3) 7칸 축: 뒤 부시 → 윗변 {HA}번 → 받침 → 부시 → 14이(비스듬한 이) → 12이 기어 손잡이.",
        "4) 6칸 축: 뒤 부시 → 받침의 기운 구멍 → 부시 → 반 부시 → 16이(곧은 이). 위에서 보면 두 축이 30° 엇갈려요.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "비스듬한 이 14이", "1개", prof_a()), ("print", "곧은 이 16이", "1개", prof_b()), ("print", "엇각 받침", "1개", block_plan())])
    out.append(f.save("042-assembly.svg", "042 엇각 기어 (1) 조립 그림"))
    return out


def LC_COLORS(key):
    import lego_colors as LC
    return LC.color_of(key)
