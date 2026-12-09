# 068 한 톱니 간헐 기어 — 구동 바퀴 한 바퀴에 10홈 바퀴가 한 칸(36°)만 돈다.
import math

import common as CM
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 68
NAME = "한 톱니 간헐 기어"
AXLE_R = 2.56  # 레고 십자 축 모서리까지 반지름


def _driver():
    base, top = P.geneva_driver()
    return CM.layers([(base, 0, 3.0), (top, 3.0, T)])


def _wheel():
    wheel, hub = P.geneva_wheel()
    return CM.layers([(hub, 0, 3.4), (wheel, 3.4, T)])


PARTS = [
    dict(file="068-driver.stl", label="한 톱니 구동 바퀴", count=1, make=_driver, probe=None),
    dict(file="068-wheel.stl", label="10홈 바퀴", count=1, make=_wheel, probe=None),
]

GUIDE = dict(
    principle="돌리는 바퀴가 한 바퀴 돌 때 홈 바퀴는 한 칸(36도)만 돌고, 나머지 동안은 잠겨서 멈춰 있어요.",
    lego=[("beam9", 1), ("axle3", 2), ("bush", 2)],
    steps=[
        "9칸 빔(검정)을 바닥에 눕혀요. 빔 구멍은 왼쪽부터 1~9번이에요. 3번 구멍과 7번 구멍에 3칸 축(노랑)을 위에서 하나씩 꽂아 아래 끝이 빔 밑면과 맞게 해요. 두 축 사이가 32 mm(4칸)가 돼요.",
        "3번 축에 한 톱니 구동 바퀴를 끼워요. 넓고 얇은 바닥판이 빔 쪽을 보게 해요.",
        "7번 축에 10홈 바퀴(지름 약 58 mm)를 끼워요. 뒷면의 볼록한 가운데가 빔 쪽을 보게 해요.",
        "두 바퀴가 빠지지 않게 축 위 끝에 부시(연회색)를 끼워요.",
        "구동 바퀴를 천천히 돌려서, 핀이 홈에 들어가 홈 바퀴를 한 칸 밀고 나오는지 봐요.",
    ],
    ask=["구동 바퀴가 한 바퀴 돌 때 홈 바퀴는 몇 도 돌까요? 홈 바퀴가 한 바퀴 돌려면 구동 바퀴를 몇 바퀴 돌려야 할까요?",
         "홈 바퀴가 멈춰 있는 동안, 손으로 밀어도 돌아가지 않는 까닭은 무엇일까요?"],
    note="둘 다 바닥판(넓은 쪽)이 프린터 바닥에 오게 눕혀 뽑아요. 지지대는 필요 없어요.",
)


# ── 조립 자리(단계 그림·겹침 검사용, mm): x 오른쪽(빔 길이), y 뒤, z 위. 9칸 빔을 책상에 눕힘(밑면 z 0, 윗면 z 8) ──
# 빔 구멍은 모두 빔 면에 수직(위아래)이라 틀 구멍 방향 검사는 필요 없다. 3칸 축은 아래 끝이 빔 밑면과 맞고,
# 빔(8) + 바퀴(7.8) + 부시(8) = 23.8 이 축 24 안에 든다. 두 바퀴는 뽑은 자세 그대로(바닥판·볼록한 가운데가 아래 = 빔 쪽) 얹는다.
BEAM_T = 8.0
BEAM_X = [-2 * STUD + STUD * k for k in range(9)]    # 9칸 빔 구멍 1~9번 (3번 = x 0, 7번 = x 32)
AX_X = (0.0, P.GV_D)
Z_BUSH = (BEAM_T + T, BEAM_T + T + 8.0)
Z_AXLE = (0.0, 3 * STUD)
AL_SHOW = math.pi                                    # 그림 자세: 잠긴 자세(핀이 홈 바퀴 반대쪽)


def driver_at(al=AL_SHOW):
    return _driver().rotate([0, 0, math.degrees(al)]).translate([AX_X[0], 0, BEAM_T])


def wheel_at(al=AL_SHOW):
    be = -P.geneva_wheel_angle(al) + math.pi
    return _wheel().rotate([0, 0, math.degrees(be)]).translate([AX_X[1], 0, BEAM_T])


def beam_solid():
    m = S.box((BEAM_X[0] - 3.6, -3.6, 0), (BEAM_X[-1] + 3.6, 3.6, BEAM_T))
    for x in BEAM_X:
        m = m - S.cylinder((x, 0, -1), (x, 0, BEAM_T + 1), 2.45)
    return m


def solids3d(al=AL_SHOW):
    out = [("9칸 빔", beam_solid()), ("구동 바퀴", driver_at(al)), ("홈 바퀴", wheel_at(al))]
    for k in (0, 1):
        x = AX_X[k]
        out += [(f"축{k}", S.axle((x, 0, Z_AXLE[0]), (x, 0, Z_AXLE[1]))),
                (f"부시{k}", S.tube((x, 0, Z_BUSH[0]), (x, 0, Z_BUSH[1]), 3.6))]
    return out


ALLOWED = {("축0", "구동 바퀴"), ("축1", "홈 바퀴")}     # 십자 구멍(축을 원기둥으로 어림해 구멍 모서리에 걸림)


def overlaps(als=(AL_SHOW, 0.0, 0.5, -0.9)):
    bad, worst, n = [], 0.0, 0
    for al in als:
        sol = solids3d(al)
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
                    bad.append(f"{a}↔{b}(각 {math.degrees(al):.0f}°) {v:.2f} mm³")
    return bad, worst, n


def draw():
    out = []
    f = Fig(800, 545)
    f.text(20, 32, "068 한 톱니 간헐 기어 — 구동 바퀴 1개, 10홈 바퀴 1개", "h", "start", px=True)
    base, top = P.geneva_driver()
    wheel, hub = P.geneva_wheel()
    R = P.GV_A + 3.2
    f.at(190, 200, 6.0)
    f.printed(base)
    f.printed(top, hatch="hp2", sw=1.6)
    cross_mark(f, 0, 0)
    f.label(P.GV_A, 1.5, 17, 18, "핀 Ø4", "start")
    f.label(-4, 3, -14, 18, "잠금 원판", "end")
    f.label(-9, -8, -14, -18, "바닥판 Ø26", "end")
    f.text(0, -23.5, "구동 바퀴(윗면)", "t")
    f.at(190, 420, 6.0)
    f.printed(box(-R, 0, R, 3.0))
    f.printed(box(-P.GV_Z, 3.0, P.GV_Z, T), hatch="hp2", sw=1.6)
    f.printed(box(P.GV_A - 2, 3.0, P.GV_A + 2, T), hatch="hp2", sw=1.6)
    f.dimension(R + 2.5, 0, R + 2.5, 3.0, "3", (10, 4))
    f.dimension(R + 2.5, 3.0, R + 2.5, T, "4.8", (16, 4))
    f.text(0, -6, "옆모습: 바닥판 위에 잠금 원판과 핀", "s")
    f.at(560, 250, 4.4)
    f.printed(wheel)
    f.path(Point(0, 0).buffer(6.0, 48), "none", C["part_s"], 1.0, dash="3 2")
    cross_mark(f, 0, 0)
    f.dimension(-P.GV_RW, -32, P.GV_RW, -32, f"지름 {2 * P.GV_RW:.1f}", (0, 15))
    f.line(-P.GV_RW, -2, -P.GV_RW, -33.5, "lead")
    f.line(P.GV_RW, -2, P.GV_RW, -33.5, "lead")
    f.label(P.GV_RW - 4, 0, 34, 12, "홈 10개", "start")
    hx, hy = math.cos(math.radians(-18)) * 24.0, math.sin(math.radians(-18)) * 24.0
    f.label(hx, hy, 34, -12, "오목한 곳", "start")
    rx, ry = 16 * math.cos(math.radians(18)), 16 * math.sin(math.radians(18))
    f.label(rx, ry, 4, 34, "표시 구멍(도는 것이 보이게)", "start")
    f.label(-4.2, -4.2, -30, -20, "볼록한 가운데(뒷면)", "end")
    f.at(560, 470, 4.4)
    f.printed(box(-6, 0, 6, 3.4))
    f.printed(box(-P.GV_RW, 3.4, P.GV_RW, T))
    f.dimension(P.GV_RW + 3, 0, P.GV_RW + 3, 3.4, "3.4", (16, 4))
    f.dimension(P.GV_RW + 3, 3.4, P.GV_RW + 3, T, "4.4", (16, 4))
    f.text(0, -5.5, "옆모습: 볼록한 가운데가 빔 쪽", "s")
    f.text(20, 532, "두께는 둘 다 7.8 mm. 잠금 원판이 홈 바퀴의 오목한 곳에 들어가 있는 동안 홈 바퀴는 돌지 못한다.", "s", "start", px=True)
    out.append(f.save("068-parts.svg", "068 한 톱니 간헐 기어 부품 그림"))

    f = Fig(800, 540)
    f.text(20, 32, "068 조립 — 빔 3번 구멍에 구동 바퀴, 7번 구멍에 홈 바퀴(축 사이 32 mm = 4칸)", "h", "start", px=True)
    f.at(110, 225, 4.0)
    _scene(f, 180, "잠긴 자세", "잠금 원판이 오목한 곳을 막아 홈 바퀴가 못 돈다")
    f.label(16 - 6, 6, -10, 27, "구동 바퀴", "start")
    f.label(48 + 10, 20, 62, 30, "홈 바퀴", "start")
    f.at(470, 225, 4.0)
    _scene(f, 0, "넘기는 자세", "핀이 홈에 들어가 홈 바퀴를 한 칸(36°) 넘긴다")
    f.label(16 + P.GV_A, -1, 6, -28, "핀", "end")
    f.text(20, 422, "1) 9칸 빔(검정) 3번·7번 구멍에 3칸 축(노랑)을 꽂는다.  2) 3번에 구동 바퀴(바닥판이 빔 쪽), 7번에 홈 바퀴(볼록한 가운데가 빔 쪽).", "s", "start", px=True)
    f.text(20, 440, "3) 바깥에 부시(연회색)를 끼워 막는다.  구동 바퀴를 한 바퀴 돌리면 홈 바퀴는 한 칸만 돌고 나머지 동안은 잠겨 있다.", "s", "start", px=True)
    f.table(20, 468, [("lego", "beam9", "1개"), ("lego", "axle3", "2개"), ("lego", "bush", "2개"),
                      ("print", "구동 바퀴", "1개", P.geneva_driver()[0]), ("print", "10홈 바퀴", "1개", P.geneva_wheel()[0])])
    out.append(f.save("068-assembly.svg", "068 한 톱니 간헐 기어 조립 그림"))
    return out


def _scene(f, al_deg, title, note):
    base, top = P.geneva_driver()
    wheel, hub = P.geneva_wheel()
    bm, pts = beam(9)
    f.lego(bm, "beam9")
    x1 = pts[2][0]
    x2 = pts[6][0]
    al = math.radians(al_deg)
    be = -P.geneva_wheel_angle(al) + math.pi
    f.path(mv(Point(0, 0).buffer(6.0, 48), x2, 0), "none", C["part_s"], 0.9, dash="3 2")
    f.printed(mv(rot(base, al_deg), x1, 0), sw=1.1)
    f.printed(mv(rot(wheel, math.degrees(be)), x2, 0), 0.9, "hp2", 1.1)
    f.printed(mv(rot(top, al_deg), x1, 0), sw=1.6)
    f.axle(x1, 0, al_deg, key="axle3")
    f.axle(x2, 0, math.degrees(be), key="axle3")
    hole_numbers(f, pts, dy=-5.4)
    f.arc_arrow(x1, 0, 16.5, 95, 165)
    X, _ = f.xy(x2 - 14, 0)
    f.text(X, f.oy - f.s * 38, title, "t", px=True)
    f.text(X, f.oy + f.s * 40, note, "s", px=True)


def _rot(g, ang):
    return affinity.rotate(g, ang, origin=(0, 0), use_radians=True)


def check(steps=720):
    _, top = P.geneva_driver()
    wheel, hub = P.geneva_wheel()
    top_ax = top.union(Point(0, 0).buffer(AXLE_R, 32))  # 구동 축도 홈 바퀴에 닿으면 안 된다
    ov, dist_ax = 0.0, 9e9
    for i in range(steps):
        al = 2 * math.pi * i / steps
        w = P.geneva_wheel_placed(al, wheel=wheel)
        ov = max(ov, _rot(top_ax, al).intersection(w).area)
        dist_ax = min(dist_ax, w.distance(Point(0, 0)))
    a0 = math.degrees(math.pi / 2 - math.pi / P.GV_N)
    prof = []
    for deg in range(int(a0) + 2, 181, 2):
        al = math.radians(deg)
        d1 = _rot(top, al)
        pl = []
        for sgn in (1, -1):
            lo, hi = 0.0, math.radians(15)
            for _ in range(22):
                mid = (lo + hi) / 2
                if d1.intersection(P.geneva_wheel_placed(al, sgn * mid, wheel)).area > 1e-6:
                    hi = mid
                else:
                    lo = mid
            pl.append(math.degrees(lo))
        prof.append((deg, max(pl)))
    worst = max(p for _, p in prof)
    ch = P.cross_hole()
    filled = wheel.union(ch)
    w_wall = min([filled.exterior.distance(ch)] + [Polygon(r).exterior.distance(ch) for r in filled.interiors])
    bad, worst, nov = overlaps()
    stack = BEAM_T + T + 8.0
    return [
        ("레고·출력 부품끼리 겹치지 않음(네 자세, 바닥판 ↔ 홈 바퀴 층 포함)", not bad, "; ".join(bad[:6]) if bad else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³"),
        ("3칸 축: 빔 + 바퀴 + 부시가 축 안에, 아래 끝 = 빔 밑면(책상)", stack <= Z_AXLE[1] - Z_AXLE[0] + 1e-9 and abs(AX_X[1] - BEAM_X[6]) < 1e-9,
         f"빔 8 + 바퀴 {T} + 부시 8 = {stack:.1f} ≤ 축 24, 홈 바퀴 축 = 빔 7번 구멍"),
        ("한 바퀴 겹침 넓이(구동 축 포함)", ov < 1e-4, f"{ov:.5f} mm²"),
        ("홈 바퀴~구동 축 중심(축 반지름 2.56 보다 커야)", dist_ax > AXLE_R, f"{dist_ax:.2f} mm"),
        ("잠긴 구간 헐거움(±2° 안)", worst <= 2.0, f"최대 ±{worst:.2f}°, 한가운데 ±{prof[-1][1]:.2f}°"),
        ("살 두께 구동 바닥판", Point(0, 0).buffer(P.GV_A + 3.2, 96).exterior.distance(ch) >= 2, f"{Point(0, 0).buffer(P.GV_A + 3.2, 96).exterior.distance(ch):.2f} mm"),
        ("살 두께 홈 바퀴 허브", Point(0, 0).buffer(6.0).exterior.distance(ch) >= 2, f"{Point(0, 0).buffer(6.0).exterior.distance(ch):.2f} mm"),
        ("살 두께 홈 바퀴(홈 바닥·표시 구멍까지)", w_wall >= 2, f"{w_wall:.2f} mm"),
    ]
