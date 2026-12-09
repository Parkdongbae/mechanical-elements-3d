# 033 타원 기어 — 같은 타원 기어 2개를 초점에 꽂아 맞물린다.
import math

import common as CM
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 33
NAME = "타원 기어"

PARTS = [
    dict(file="033-ellipse-gear.stl", label="타원 기어", count=2,
         make=lambda: CM.layers([(P.ellipse_gear()[0], 0, T)]), probe=None),
]

GUIDE = dict(
    principle="타원 모양 기어 두 개가 맞물리면, 한쪽을 고르게 돌려도 다른 쪽은 한 바퀴에 한 번 빨라졌다 느려져요.",
    lego=[("beam15", 1), ("axle3", 2), ("bush", 2)],
    steps=[
        "15칸 빔(검정)을 바닥에 눕혀요. 빔 구멍은 왼쪽부터 1~15번이에요. 3번 구멍과 8번 구멍에 3칸 축(노랑)을 위에서 하나씩 꽂아 아래 끝이 빔 밑면과 맞게 해요. 두 축 사이가 40 mm(5칸)가 돼요.",
        "타원 기어마다 십자 구멍이 한쪽으로 치우쳐 있어요(타원의 초점이에요). 십자 구멍에 가까운 끝이 「뾰족한 쪽」, 먼 끝이 「넓은 쪽」이에요. 이 십자 구멍에 축을 하나씩 끼워요.",
        "두 기어를 같은 방향으로 끼워요. 왼쪽 기어는 뾰족한 쪽이 오른쪽을 보고, 오른쪽 기어는 넓은 쪽이 왼쪽을 보게 해서 두 기어의 이가 맞물리게 해요.",
        "기어가 축에서 빠지지 않게 축 위 끝에 부시(연회색)를 끼워요.",
        "왼쪽 축을 고르게 돌리면서 오른쪽 기어를 봐요. 한 바퀴 동안 한 번 빨라졌다 느려져요.",
    ],
    ask=["왼쪽 축을 고르게 한 바퀴 돌릴 때, 오른쪽 축은 어느 때 가장 빨리 돌까요? (왼쪽 기어의 어느 쪽이 맞닿아 있을 때인지 봐요)",
         "오른쪽 기어를 반 바퀴 돌려서(뾰족한 쪽끼리 마주 보게) 끼우면 어떻게 될까요? 왜 그럴까요?"],
    note="같은 파일을 두 번 뽑아요. 바닥에 눕혀 지지대 없이 뽑아요.",
)


# ── 조립 자리(단계 그림·겹침 검사용, mm): x 오른쪽(빔 길이), y 뒤, z 위. 빔을 책상에 눕힘(밑면 z 0, 윗면 z 8) ──
# 빔 구멍은 모두 빔 면에 수직(위아래)이라 틀 구멍 방향 검사는 필요 없다. 3칸 축은 아래 끝이 빔 밑면과 맞고,
# 빔(8) + 기어(7.8) + 부시(8) = 23.8 이 축 24 안에 든다. 두 기어는 뽑은 자세 그대로 빔 위에 얹는다.
BEAM_T = 8.0
BEAM_X = [-2 * STUD + STUD * k for k in range(15)]   # 15칸 빔 구멍 1~15번 (3번 = x 0, 8번 = x 40)
AX_X = (0.0, 2 * P.ELL_A)
Z_GEAR = (BEAM_T, BEAM_T + T)
Z_BUSH = (BEAM_T + T, BEAM_T + T + 8.0)
Z_AXLE = (0.0, 3 * STUD)


def gear_at(k, th=0.0):
    """k 0 = 왼쪽(3번 축, 각 th), 1 = 오른쪽(8번 축, 맞물린 각)"""
    m = CM.layers([(P.ellipse_gear()[0], 0, T)])
    ang = th if k == 0 else P.ellipse_pair_angle(th)
    return m.rotate([0, 0, math.degrees(ang)]).translate([AX_X[k], 0, BEAM_T])


def beam_solid():
    m = S.box((BEAM_X[0] - 3.6, -3.6, 0), (BEAM_X[-1] + 3.6, 3.6, BEAM_T))
    for x in BEAM_X:
        m = m - S.cylinder((x, 0, -1), (x, 0, BEAM_T + 1), 2.45)
    return m


def solids3d(th=0.0):
    out = [("15칸 빔", beam_solid())]
    for k in (0, 1):
        x = AX_X[k]
        out += [(f"축{k}", S.axle((x, 0, Z_AXLE[0]), (x, 0, Z_AXLE[1]))),
                (f"부시{k}", S.tube((x, 0, Z_BUSH[0]), (x, 0, Z_BUSH[1]), 3.6)),
                (f"기어{k}", gear_at(k, th))]
    return out


ALLOWED = {("축0", "기어0"), ("축1", "기어1")}     # 십자 구멍(축을 원기둥으로 어림해 구멍 모서리에 걸림)


def overlaps(ths=(0.0, 0.7, 2.0, 3.6)):
    bad, worst, n = [], 0.0, 0
    for th in ths:
        sol = solids3d(th)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, ma = sol[i]
                b, mb = sol[j]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v, hit = S.overlap(ma, mb)
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b}(각 {th:.1f}) {v:.2f} mm³")
    return bad, worst, n


def draw():
    out = []
    f = Fig(760, 538)
    f.at(420, 260, 7.0)
    f.text(20, 32, "033 타원 기어 — 같은 것 2개 뽑기", "h", "start", px=True)
    a, b, c = P.ELL_A, P.ELL_B, P.ELL_C
    g, _ = P.ellipse_gear()
    f.printed(g)
    t = np.linspace(0, 2 * math.pi, 300)
    pitch = Polygon(np.c_[a * np.cos(t) - c, b * np.sin(t)])
    f.path(pitch, "none", C["part_s"], 0.8, dash="4 3")
    cross_mark(f, 0, 0)
    f.label(0, -2.5, 18, -10, "십자 구멍 = 초점(축)", "start")
    f.label(a - c + 1.2, 0, 18, 6, "뾰족한 쪽", "start")
    f.label(-a - c - 1.2, 0, -33, 6, "넓은 쪽", "end")
    f.label(-2 * STUD, -2.5, -33, -12, "둥근 구멍 Ø5.1 2개", "end")
    f.text(-33, -14.6, "(가볍게, 핀 꽂아 표시)", "s", "end")
    for x in (-a - c, 0, a - c):
        f.line(x, 3 if x == 0 else 1, x, 24.5, "lead")
    f.dimension(0, 23, a - c, 23, "12", (0, -6))
    f.dimension(-a - c, 23, 0, 23, "28", (0, -6))
    f.line(-a - c, -1, -a - c, -24.5, "lead")
    f.line(a - c, -1, a - c, -24.5, "lead")
    f.dimension(-a - c, -23, a - c, -23, "피치 긴 지름 40", (0, 16))
    f.text(20, 482, f"이 {P.ELL_N}개 · 피치 곡선(점선): 긴 반지름 20, 짧은 반지름 {b:.1f}, 초점 사이 16(왼쪽 둥근 구멍 자리가 다른 초점) · 두께 7.8 mm", "s", "start", px=True)
    f.text(20, 500, "두 기어를 초점에 꽂고 축 사이를 40 mm(빔 5칸) 두면 늘 맞닿아 구른다.", "s", "start", px=True)
    f.text(20, 518, "출력 부품은 주황 빗금으로 그린다. 십자 구멍 4.9×1.9, 둥근 구멍 Ø5.1.", "s", "start", px=True)
    out.append(f.save("033-parts.svg", "033 타원 기어 부품 그림"))

    f = Fig(780, 500)
    f.at(175, 200, 4.4)
    f.text(20, 32, "033 타원 기어 조립 — 15칸 빔 3번·8번 구멍", "h", "start", px=True)
    bm, pts = beam(15)
    f.lego(bm, "beam15")
    x1, x2 = pts[2][0], pts[7][0]
    f.printed(mv(g, x1, 0), 0.8)
    f.printed(mv(g, x2, 0), 0.8, "hp2")
    f.axle(x1, 0, key="axle3")
    f.axle(x2, 0, key="axle3")
    hole_numbers(f, pts, dy=-6.0)
    f.dimension(x1, 25, x2, 25, "축 사이 40 mm = 5칸", (0, -6))
    f.label(x1 + 11, 0, x1 + 4, -30, "왼쪽: 뾰족한 쪽이 오른쪽", "end")
    f.label(x2 - 26, -6, x2 + 2, -30, "오른쪽: 넓은 쪽이 왼쪽", "start")
    f.arc_arrow(x1, 0, 31, 150, 210)
    f.text(x1 - 34, 13, "고르게 돌림", "s", "end")
    f.arc_arrow(x2, 0, 31, 30, -30)
    f.text(x2 + 34, 13, "빨라졌다 느려졌다", "s", "start")
    f.label(pts[14][0] + 3.6, 0, pts[14][0] - 4, -22, "15칸 빔(검정)", "start")
    f.text(20, 372, "1) 15칸 빔(검정) 3번·8번 구멍에 3칸 축(노랑)을 꽂는다.  2) 두 기어를 십자 구멍(초점)에 끼워 맞대고 부시(연회색)로 막는다.", "s", "start", px=True)
    f.text(20, 390, "3) 한 축을 고르게 돌리면 다른 축은 한 바퀴 동안 한 번 빨라졌다 느려진다.", "s", "start", px=True)
    f.table(20, 418, [("lego", "beam15", "1개"), ("lego", "axle3", "2개"), ("lego", "bush", "2개"), ("print", "타원 기어", "2개", g)])
    out.append(f.save("033-assembly.svg", "033 타원 기어 조립 그림"))
    return out


def _rot(g, ang):
    return affinity.rotate(g, ang, origin=(0, 0), use_radians=True)


def check(steps=720):
    _, g = P.ellipse_gear()
    D = 2 * P.ELL_A
    a, b, c = P.ELL_A, P.ELL_B, P.ELL_C
    t = np.linspace(0, 2 * math.pi, 2000, endpoint=False)
    pitch = Polygon(np.c_[a * np.cos(t) - c, b * np.sin(t)])
    ov, dmin, dmax, pen = 0.0, 9e9, 0.0, 9e9
    for i in range(steps):
        th = 2 * math.pi * i / steps
        ph = P.ellipse_pair_angle(th)
        g1 = _rot(g, th)
        g2 = affinity.translate(_rot(g, ph), D, 0)
        p1 = _rot(pitch, th)
        p2 = affinity.translate(_rot(pitch, ph), D, 0)
        ov = max(ov, g1.intersection(g2).area)
        d = g1.distance(g2)
        dmin, dmax = min(dmin, d), max(dmax, d)
        # 이가 상대 골에 들어가 있나: 상대 피치 곡선보다 0.8mm 더 안쪽까지 들어온 넓이
        pen = min(pen, max(g2.intersection(p1.buffer(-0.8)).area, g1.intersection(p2.buffer(-0.8)).area))
    gh = P.ellipse_gear()[0]
    bad, worst, nov = overlaps()
    stack = BEAM_T + T + 8.0
    return [
        ("레고·출력 부품끼리 겹치지 않음(네 자세)", not bad, "; ".join(bad[:6]) if bad else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³"),
        ("3칸 축: 빔 + 기어 + 부시가 축 안에, 아래 끝 = 빔 밑면(책상)", stack <= Z_AXLE[1] - Z_AXLE[0] + 1e-9 and abs(AX_X[1] - BEAM_X[7]) < 1e-9,
         f"빔 8 + 기어 {T} + 부시 8 = {stack:.1f} ≤ 축 24, 오른쪽 축 = 빔 8번 구멍"),
        ("한 바퀴 겹침 넓이", ov < 1e-4, f"{ov:.5f} mm²"),
        ("가장 가까운 거리(0.05~0.6)", 0.05 <= dmin and dmax <= 0.6, f"{dmin:.3f}~{dmax:.3f} mm"),
        ("이가 상대 골 안에 들어감", pen > 0, f"0.8mm 안쪽 넓이 최소 {pen:.3f} mm²"),
        ("살 두께(십자 구멍)", g.exterior.distance(P.cross_hole()) >= 2.0, f"{g.exterior.distance(P.cross_hole()):.2f} mm"),
        ("살 두께(모든 구멍)", min_wall(gh) >= 2.0, f"{min_wall(gh):.2f} mm"),
    ]
