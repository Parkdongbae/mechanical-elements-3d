# 088 연속 회전을 간헐 회전으로 — 턱이 하나 있는 달팽이 캠이 원판의 멈춤쇠를 밀다가, 원판이 어긋난 중심에서 돌기 때문에
# 멈춤쇠가 바깥으로 물러나 턱에서 저절로 벗어난다. 원판은 캠 한 바퀴에 정확히 반 바퀴 돌고 나머지는 쉰다.
# 설계표: docs/mm507-sheets/088.md (원판 B 는 뒤판에 박힌 치우친 보스 위에서 돈다)
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 88
NAME = "연속 회전을 간헐 회전으로(달팽이 캠과 멈춤쇠 원판)"

E = 5.0             # 원판 중심이 캠 축에서 +x 로 치우친 거리
RS, A = 24.0, 6.0   # 멈춤쇠 중심 반지름(원판 중심에서), 멈춤쇠 한 변
RT, RR = 23.5, 15.0  # 캠 턱 끝 반지름, 턱 뿌리(가장 작은) 반지름
SPAN = 200.0        # 턱 끝에서 뒤로 반지름이 줄어드는 각
RB = 9.6            # 보스 원기둥 반지름(원판이 이 둘레에서 돈다)
DISC_R, DISC_T = 30.0, 3.9   # 원판 반지름·바닥 두께
PLATE_T = 8.0       # 보스 아래판 두께(핀이 8 mm 들어감)
BOSS_H = 4.5        # 보스 원기둥 높이(원판 바닥 3.9 + 틈 0.6, 그 위에 캠이 얹힘)
PINS = [(-16.0, 0.0), (16.0, 0.0)]  # 보스를 5×7 틀에 거는 핀 구멍(축 기준) = 틀 윗변 1번·5번(위아래로 뚫린 구멍)
# 눕힌 5×7 틀: 7구멍 긴 변이 x(−16~32), 짧은 변이 y(−32~0). 틀 윗면 z 0. 축 = 윗변 3번 (0, 0).
# 5×7 틀의 긴 변은 홀수 번(1·3·5·7)만 위아래로 뚫려 있다(2·4·6번은 옆 구멍) — holes.py
FRAME = H.Frame("frame5x7", at=(-16.0, 0.0, -H.THICK / 2), i="-y", j="+x")
Z_PLATE = 0.0                      # 보스 아래판 밑면(틀 윗면에 얹힘)
Z_DISC = Z_PLATE + 8.0             # 원판 밑면(보스 아래판 윗면에 얹힘)
Z_CAM = Z_PLATE + 8.0 + 4.5        # 캠 밑면(보스 기둥 윗면에 얹힘)
Z_BUSH = Z_CAM + 7.8               # 부시 밑면
Z_GEAR = Z_BUSH + 8.0              # 12이 기어 밑면
AX6 = (-H.THICK, -H.THICK + 48.0)  # 6칸 축: 틀 밑면 ~ 위 끝


def cam_r(th):
    """캠 반지름(로컬 각 th 도, 턱 면이 0°, 반시계로 돈다)"""
    th = th % 360.0
    if th <= 360.0 - SPAN:
        return RR
    u = (th - (360.0 - SPAN)) / SPAN
    return RR + (RT - RR) * (1 - math.cos(math.pi / 2 * u))


@lru_cache(None)
def cam_body(rt=RT):
    pts = []
    for i in range(0, 721):
        th = min(0.5 * i, 359.999)
        r = cam_r(th) if rt == RT else (RR + (cam_r(th) - RR) * (rt - RR) / (RT - RR))
        pts.append((r * math.cos(math.radians(th)), r * math.sin(math.radians(th))))
    return Polygon(pts).buffer(0)


def cam_plan():
    return cam_body().difference(P.cross_hole())


def stops(beta):
    """원판이 beta 도 돌았을 때 멈춤쇠 둘(캠 축이 원점)"""
    out = []
    for ang in (0, 180):
        sq = rot(box(RS - A / 2, -A / 2, RS + A / 2, A / 2), ang + beta)
        out.append(mv(sq, E, 0))
    return unary_union(out)


def disc_plan():
    return Point(0, 0).buffer(DISC_R, 160).difference(Point(0, 0).buffer(RB + 0.25, 96))


def stops_local():
    return unary_union([rot(box(RS - A / 2, -A / 2, RS + A / 2, A / 2), a) for a in (0, 180)])


def boss_plate():
    g = unary_union([Point(x, y).buffer(4.6, 48) for x, y in PINS] + [Point(E, 0).buffer(RB, 96)]).convex_hull
    return g.difference(unary_union([P.round_hole(x, y) for x, y in PINS] + [P.round_hole(0, 0)]))


def boss_top():
    return Point(E, 0).buffer(RB, 128).difference(P.round_hole(0, 0))


def _disc_make():
    return CM.layers([(disc_plan(), 0, DISC_T), (stops_local(), DISC_T, DISC_T + T)])


def _boss_make():
    return CM.layers([(boss_plate(), 0, PLATE_T), (boss_top(), PLATE_T, PLATE_T + BOSS_H)])


PARTS = [
    dict(file="088-snail-cam.stl", label="턱 달린 달팽이 캠", count=1, make=lambda: CM.layers([(cam_plan(), 0, T)]), probe=None),
    dict(file="088-stop-disc.stl", label="멈춤쇠 원판", count=1, make=_disc_make, probe=[(0, 0)]),
    dict(file="088-eccentric-boss.stl", label="치우친 보스(고정)", count=1, make=_boss_make, probe=[(0, 0)] + PINS),
]

GUIDE = dict(
    principle="캠은 계속 돌지만, 멈춤쇠 원판은 반 바퀴 돌고 쉬기를 되풀이해요. 원판이 캠 축에서 5 mm 어긋난 중심에서 돌아서, 캠의 턱에 밀려 가는 멈춤쇠가 점점 바깥으로 물러나다가 턱 끝에서 저절로 벗어나요. 그때 반대쪽 멈춤쇠가 다음 차례를 기다려요.",
    lego=[("frame5x7", 1, "바닥"), ("pin", 2), ("axle6", 1), ("bush", 1), ("gear12", 1, "손잡이")],
    steps=[
        "5×7 틀(검정)을 긴 변이 앞뒤로 오게 책상에 눕혀요. 뒤쪽 긴 변(윗변)의 구멍을 왼쪽부터 1~7번이라고 해요. 홀수 번(1·3·5·7)만 위아래로 뚫린 구멍이에요.",
        "치우친 보스의 핀 구멍 두 개를 틀 윗변 1번·5번 구멍에 핀(검정)으로 고정해요. 보스의 둥근 구멍이 틀 3번 구멍 위에 와요.",
        "멈춤쇠 원판을 멈춤쇠가 위를 보게 보스의 둥근 기둥에 끼워요. 원판이 기둥 둘레로 부드럽게 도는지 봐요.",
        "6칸 축(빨강)을 위에서 캠 → 보스 → 틀 3번 구멍 순으로 끼워요. 캠의 턱 면이 멈춤쇠 옆면을 미는 쪽(위에서 볼 때 반시계)으로 돌게 놓아요.",
        "캠 위에 부시(연회색)와 12이 기어(검정) 손잡이를 끼우고, 위에서 볼 때 반시계로 고르게 돌려요. 원판이 반 바퀴 가고 쉬는 것을 봐요.",
    ],
    ask=["캠이 한 바퀴 도는 동안 원판은 얼마나 돌까요? 원판이 쉬는 동안 캠은 몇 도쯤 돌까요?",
         "보스의 기둥이 캠 축과 같은 중심이면 어떻게 될까요? 멈춤쇠가 턱에서 벗어날 수 있을까요?"],
    note="세 조각 모두 넓은 면이 프린터 바닥에 오게(원판은 멈춤쇠가 위, 보스는 기둥이 위) 눕혀 뽑아요. 지지대는 필요 없어요.",
    simplify=["원판이 쉬는 동안 제자리에 머무는 것은 원판과 보스 사이의 마찰 때문이에요(책의 설명과 같음). 그래서 책상에 눕혀 놓고 돌려요.",
              "책 그림의 큰 원판 대신 멈춤쇠 두 개를 지름 60 mm 원판에 세웠어요. 멈춤쇠가 벗어나는 순서가 확실하도록 치우침을 판화보다 조금 크게(멈춤쇠 반지름의 약 20%) 했어요."],
)


def simulate(rt=RT, step=1.0, turns=2.5, beta0=100.0):
    """캠을 반시계로 조금씩 돌리며, 겹치면 원판을 겹치지 않을 만큼만 앞으로 민다. [(캠 각, 원판 각, 틈)]"""
    c = cam_body(rt)
    beta, log, th = beta0, [], 0.0
    while th <= 360 * turns + 1e-9:
        cr = rot(c, th)
        if cr.intersection(stops(beta)).area > 1e-6:
            lo, hi = 0.0, 40.0
            for _ in range(20):
                m = (lo + hi) / 2
                if cr.intersection(stops(beta + m)).area > 1e-6:
                    lo = m
                else:
                    hi = m
            beta += hi
        log.append((th, beta, cr.distance(stops(beta))))
        th += step
    return log


def _cycle(log):
    rows = [r for r in log if 360 <= r[0] < 720]
    moving = [rows[i] for i in range(1, len(rows)) if rows[i][1] - rows[i - 1][1] > 1e-6]
    adv = min(log, key=lambda r: abs(r[0] - 720))[1] - min(log, key=lambda r: abs(r[0] - 360))[1]
    return rows, moving, adv


def _scene(f, th, beta, title):
    fr, bot, left, right, top = frame(7, 5, -16, -32)
    f.lego(fr, "frame5x7", 0.9)
    f.path(boss_plate(), "none", LC.PRINT_STROKE, 0.9, dash="3 2")
    for x, y in PINS:
        f.pin(x, y)
    f.path(mv(rot(disc_plan(), beta), E, 0), LC.PRINT_FILL, LC.PRINT_STROKE, 0.9, 0.25)
    f.printed(stops(beta), 1.0, "hp2", 1.6)
    f.printed(rot(cam_plan(), th), 1.0)
    hole_numbers(f, top, dy=-37.0)   # 틀 윗변(축이 지나는 변) 번호는 틀 아래쪽에 적는다
    f.axle(0, 0, th, key="axle6")
    f.path(Point(E, 0).buffer(0.9, 16), C["dim"], C["dim"], 0.5)
    f.arc_arrow(0, 0, 11, th + 40, th + 100)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 47, title, "t", px=True)


def draw():
    out = []
    f = Fig(800, 560)
    f.text(20, 32, "088 달팽이 캠 · 멈춤쇠 원판 · 치우친 보스 — 1개씩 뽑기", "h", "start", px=True)
    f.at(150, 210, 4.2)
    f.printed(cam_plan())
    cross_mark(f, 0, 0)
    f.label(RR + 4, 0.5, 18, 26, "턱 면(멈춤쇠를 미는 곳)", "start")
    f.label(-RR, 0, -24, -26, f"턱 뿌리 반지름 {RR:.0f}", "start")
    f.label(RT * math.cos(math.radians(-8)), RT * math.sin(math.radians(-8)), 14, -26, f"턱 끝 {RT}", "start")
    f.arc_arrow(0, 0, 8, 30, 110)
    f.text(0, -36, "캠(두께 7.8): 반시계로 돈다", "s")
    f.at(410, 210, 3.6)
    f.printed(disc_plan(), 0.7)
    f.printed(stops_local(), 1.0, "hp2", 1.4)
    round_mark(f, 0, 0, 2 * (RB + 0.25))
    f.label(RS, A / 2, 18, 34, f"멈춤쇠 {A:.0f}×{A:.0f}, 높이 7.8(2개)", "start")
    f.label(0, -(RB + 0.25), 6, -30, f"가운데 구멍 Ø{2 * (RB + 0.25):.1f}", "start")
    f.text(0, -38, f"멈춤쇠 원판: 지름 {2 * DISC_R:.0f}, 바닥 두께 {DISC_T}", "s")
    f.at(650, 210, 4.2)
    f.printed(boss_plate(), 0.7)
    f.printed(boss_top(), 1.0, "hp2")
    round_mark(f, 0, 0)
    for x, y in PINS:
        round_mark(f, x, y)
    f.label(0, 0, -6, -22, "둥근 구멍 = 캠 축 자리", "middle")
    f.label(E, RB, 10, 22, f"기둥 Ø{2 * RB:.1f}: 중심이 축에서 {E:.0f} 어긋남", "middle")
    f.text(8, -30, "치우친 보스: 아래판 8 + 기둥 4.5", "s")
    f.text(8, -33.5, "핀 구멍 2개 = 틀 1번·5번", "s")
    out_lines = ["원판은 보스 기둥(지름 19.2) 둘레에서 돈다. 기둥 중심이 캠 축에서 5 mm 어긋나 있어서,",
                 "가까운 쪽 멈춤쇠는 캠 턱에 걸리고, 밀려 먼 쪽으로 가면 턱 끝(23.5)보다 바깥으로 물러나 저절로 빠진다.",
                 "캠의 반지름은 턱 끝에서 뒤로 200° 동안 23.5 → 15 로 줄어, 쉬는 멈춤쇠 밑을 닿지 않고 지나간다."]
    notes(f, 430, out_lines)
    out.append(f.save("088-parts.svg", "088 달팽이 캠과 멈춤쇠 원판 부품 그림"))

    log = simulate(step=2.0)
    rows, moving, adv = _cycle(log)
    push = moving[len(moving) // 2]
    rest = [r for r in rows if r[0] < moving[0][0] - 40][-1]
    f = Fig(820, 600)
    f.text(20, 32, "088 조립 — 위에서 본 모습(책상에 눕혀 놓음, 보스는 원판 밑이라 점선)", "h", "start", px=True)
    f.at(250, 230, 3.6)
    _scene(f, push[0] % 360, push[1], "턱이 멈춤쇠를 미는 중(원판이 돎)")
    f.label(-19, -20, -40, -20, "5×7 틀(바닥)", "end")
    f.label(RS * math.cos(math.radians(push[1] + 180)) + E, RS * math.sin(math.radians(push[1] + 180)), -40, 20, "멈춤쇠", "end")
    f.at(620, 230, 3.6)
    _scene(f, rest[0] % 360, rest[1], "멈춤쇠가 빠진 뒤(원판이 쉼)")
    y = notes(f, 430, [
        f"계산: 캠 한 바퀴에 원판 {adv:.1f}° (캠 약 {2 * len(moving):.0f}° 동안 돌고 {360 - 2 * len(moving):.0f}° 동안 쉼). 위에서 볼 때 둘 다 반시계.",
        "층(아래 → 위): 5×7 틀 → 보스(틀 1번·5번 구멍에 핀) → 원판(보스 기둥에) → 캠(축) → 부시 → 12이 기어 손잡이.",
        "축은 6칸 축(빨강): 틀 3번 구멍과 보스의 둥근 구멍에서는 헛돌고, 캠의 십자 구멍만 돌린다.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "달팽이 캠", "1개", cam_plan()), ("print", "멈춤쇠 원판", "1개", disc_plan().union(stops_local())),
             ("print", "치우친 보스", "1개", boss_plate())])
    out.append(f.save("088-assembly.svg", "088 달팽이 캠과 멈춤쇠 원판 조립 그림"))
    return out


# ═════════════ 조립 자리(틀 좌표 mm: x 오른쪽, y 뒤, z 위, 틀 윗면 z 0) — 겹침 검사와 단계 그림이 같이 쓴다 ═════════════
def boss_at():
    return _boss_make().translate((0, 0, Z_PLATE))


def disc_at(beta):
    return _disc_make().rotate((0, 0, beta)).translate((E, 0, Z_DISC))


def cam_at(th):
    return CM.layers([(cam_plan(), 0, T)]).rotate((0, 0, th)).translate((0, 0, Z_CAM))


@lru_cache(None)
def rest_pose():
    """멈춤쇠가 빠져 원판이 쉬는 자세 (캠 각, 원판 각) — 조립 그림과 단계 그림에 쓴다"""
    log = simulate(step=2.0)
    rows, moving, adv = _cycle(log)
    r = [r for r in rows if r[0] < moving[0][0] - 40][-1]
    return r[0] % 360, r[1]


def inserts():
    """틀 구멍에 꽂는 것: (이름, (x, y), 꽂는 방향)"""
    return [("6칸 축(윗변 3번)", (0.0, 0.0), "z")] + [(f"보스 핀 x{x:.0f}", (x, y), "z") for x, y in PINS]


GEAR12_R = 6.5      # 12이 기어 어림 반지름(이 끝 쪽)


@lru_cache(None)
def lego_solids():
    out = [("틀", S.frame(FRAME))]
    for x, y in PINS:
        out.append((f"핀 x{x:.0f}", S.axle((x, y, -H.THICK), (x, y, H.THICK))))
    out.append(("6칸 축", S.axle((0, 0, AX6[0]), (0, 0, AX6[1]))))
    out.append(("부시", S.tube((0, 0, Z_BUSH), (0, 0, Z_BUSH + 8.0), 3.6)))
    out.append(("12이 기어", S.tube((0, 0, Z_GEAR), (0, 0, Z_GEAR + 8.0), GEAR12_R)))
    return out


def overlaps():
    th, beta = rest_pose()
    sol = lego_solids() + [("치우친 보스", boss_at()), ("멈춤쇠 원판", disc_at(beta)), ("달팽이 캠", cam_at(th))]
    allowed = {("6칸 축", "달팽이 캠")}           # 축이 캠의 십자 구멍에 들어감
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            (a, ma), (b, mb) = sol[i], sol[j]
            if (a, b) in allowed or (b, a) in allowed:
                continue
            v, hit = S.overlap(ma, mb)
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}~{b} {v:.1f}")
    return bad, worst, len(sol)


def check():
    log = simulate()
    rows, moving, adv = _cycle(log)
    after = [r[2] for r in rows if moving and moving[-1][0] + 10 <= r[0] <= moving[-1][0] + 12]
    wait = [r[2] for r in rows if moving and r[0] < moving[0][0] - 1]
    first = moving[0]
    caught = min((p for p in polys(stops(first[1]))), key=lambda p: p.distance(rot(cam_body(), first[0])))
    depth = RT - caught.distance(Point(0, 0))
    robust = []
    for rt in (RT - 0.3, RT + 0.3):
        _, mv_, a_ = _cycle(simulate(rt, step=2.0))
        robust.append(a_)
    ch = P.cross_hole()
    ov_bad, ov_worst, n_sol = overlaps()
    return [
        FRAME.check_row(inserts()),
        ("부품끼리 겹치지 않음(쉬는 자세, 입체)", not ov_bad, "; ".join(ov_bad) or f"{n_sol}개 부품, 겹친 부피 최대 {ov_worst:.2f} mm³"),
        ("6칸 축 길이: 틀 밑 ~ 12이 기어 위", AX6[1] >= Z_GEAR + 8.0 - 0.5, f"축 위 끝 z {AX6[1]:.0f} / 기어 윗면 {Z_GEAR + 8.0:.1f}"),
        ("캠 한 바퀴에 원판이 반 바퀴(180°)", abs(adv - 180) < 0.5, f"{adv:.2f}°"),
        ("돌고 쉬는 각", 150 <= len(moving) <= 230, f"캠 {len(moving)}° 동안 돌고 {360 - len(moving)}° 쉼"),
        ("턱이 멈춤쇠에 걸리는 깊이", depth >= 2.0, f"{depth:.2f} mm"),
        ("빠진 멈춤쇠와 캠 사이(빠지고 10° 뒤)", min(after) >= 0.4, f"{min(after):.2f} mm"),
        ("기다리는 동안 캠이 멈춤쇠에 닿지 않음", min(wait) >= 0.4, f"가장 가까울 때 {min(wait):.2f} mm"),
        ("턱 끝이 ±0.3 mm 달라도 반 바퀴씩", all(abs(a - 180) < 0.5 for a in robust), " / ".join(f"{a:.1f}°" for a in robust)),
        ("살 두께: 캠 십자 구멍 둘레", cam_body().exterior.distance(ch) >= 2, f"{cam_body().exterior.distance(ch):.2f} mm"),
        ("살 두께: 보스 축 구멍~기둥 둘레", RB - E - P.PIN_D / 2 >= 2.0, f"{RB - E - P.PIN_D / 2:.2f} mm"),
        ("살 두께: 보스 핀 구멍 둘레", min_wall(boss_plate()) >= 2.0, f"{min_wall(boss_plate()):.2f} mm"),
        ("살 두께: 원판 고리(구멍~멈춤쇠 안쪽)", RS - A / 2 - (RB + 0.25) >= 2.0, f"{RS - A / 2 - (RB + 0.25):.2f} mm"),
        ("원판 바닥 위로 캠이 뜸(마찰로 끌지 않게)", BOSS_H - DISC_T >= 0.4, f"{BOSS_H - DISC_T:.1f} mm"),
    ]
