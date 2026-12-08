# 여러 번호가 함께 쓰는 그림 틀(번호 파일끼리 서로 불러 쓰지 않게 여기 모은다).
# 이 파일을 고치면 쓰는 번호(096·138)를 모두 다시 돌려 확인한다.
import math

from draw import *  # noqa: F401,F403


def cam_parts(name, title, g, notes_, rmin, extra=None):
    """캠 한 장 부품 그림(096·138)"""
    f = Fig(640, 430)
    f.at(330, 210, 6.0)
    f.text(20, 32, title, "h", "start", px=True)
    f.printed(g, sw=1.3)
    cross_mark(f, 0, 0)
    f.path(Point(0, 0).buffer(rmin, 96), "none", C["dim"], 0.8, dash="3 3")
    f.label(0, 2.5, 20, 24, "십자 구멍(축)", "start")
    if extra:
        extra(f)
    for i, s in enumerate(notes_):
        f.text(20, 392 + 18 * i, s, "s", "start", px=True)
    return f.save(name, title)


def cam_stand_asm(name, title, cam_fn, steps, note, print_name):
    """11×15 틀을 세운 캠 받침(096·138): 아랫변 6번 구멍 캠 축, 왼변 5번 구멍 핀에 9칸 빔 지레"""
    f = Fig(680, 720)
    f.at(130, 417, 3.0)
    f.text(20, 32, title, "h", "start", px=True)
    fr, bot, left, right, top = frame(11, 15)
    f.lego(fr, "frame11x15", 0.95)
    hole_numbers(f, bot, dy=-6.2)
    hole_numbers(f, left, dx=-7.0, dy=-1.0)
    cx, cy = bot[5]
    px, py = left[4]
    g, body = cam_fn()
    angs = [(follower_angle(mv(rot(body, d), cx, cy), px, py), d) for d in range(0, 360, 4)]
    lo_a, lo_d = min(angs)
    hi_a, hi_d = max(angs)
    show_d = (lo_d + hi_d) / 2 if abs(hi_d - lo_d) < 180 else (lo_d + hi_d) / 2 + 180
    show_a = follower_angle(mv(rot(body, show_d), cx, cy), px, py)
    bm, _ = beam(9)
    for a_ in (lo_a, hi_a):
        f.path(mv(rot(bm, a_, 0, 0), px, py), "none", C["lego_s"], 1.0, dash="4 3")
    f.printed(mv(rot(g, show_d), cx, cy), 0.95)
    f.axle(cx, cy, show_d, key="axle3")
    f.lego(mv(rot(bm, show_a, 0, 0), px, py), "beam9", 0.92, 1.2)
    f.lego(Point(px, py).buffer(2.4), "pin_free", 1.0, 1.0)
    tlo = (px + 64 * math.cos(math.radians(lo_a)), py + 64 * math.sin(math.radians(lo_a)))
    thi = (px + 64 * math.cos(math.radians(hi_a)), py + 64 * math.sin(math.radians(hi_a)))
    ax = max(tlo[0], thi[0]) + 6
    f.line(ax, tlo[1], ax, thi[1], "arr", True, True)
    my = (tlo[1] + thi[1]) / 2
    f.line(ax + 1, my, 90, my, "lead")
    f.text(91, my - 1.2, f"빔 끝이 {thi[1] - tlo[1]:.0f} mm 오르내림", "s", "start")
    f.label(px + 1.5, py + 1.5, 12, 60, "왼변 5번 구멍: 핀(연회색, 마찰 없음)", "start")
    f.label(cx, cy, 92, -14, "아랫변 6번 구멍: 캠 축", "start")
    bx = px + 50 * math.cos(math.radians(show_a))
    by = py + 50 * math.sin(math.radians(show_a))
    f.label(bx, by + 3.0, 92, 46, "9칸 빔(검정, 지레)", "start")
    f.label(83.4, 92, 92, 100, "11×15 틀(하늘색, 세움)", "start")
    f.arc_arrow(cx, cy, 29, 200, 250)
    for i, s in enumerate(steps):
        f.text(20, 528 + 18 * i, s, "s", "start", px=True)
    f.text(20, 528 + 18 * len(steps), note, "s", "start", px=True, color=C["red"])
    y0 = 528 + 18 * len(steps) + 30
    f.table(20, y0, [("lego", "frame11x15", "1개"), ("lego", "beam9", "1개"), ("lego", "beam7", "2개(다리)"), ("lego", "axle3", "1개"),
                     ("lego", "pin_free", "1개"), ("lego", "pin", "4개"), ("lego", "bush", "1개"), ("print", print_name, "1개", g)])
    return f.save(name, title)
