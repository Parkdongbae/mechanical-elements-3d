# 507 직접 만들기 — 출력 부품 모양 계산 검사(PRD §8). python scripts/make507/check.py
import math
import os
import sys

import numpy as np
from shapely import affinity
from shapely.geometry import Point, Polygon

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import parts as P  # noqa: E402

AXLE_R = 2.56  # 레고 십자 축 모서리까지 반지름(축이 돌아도 차지하는 원)


def rot(g, ang, cx=0.0, cy=0.0):
    return affinity.rotate(g, ang, origin=(cx, cy), use_radians=True)


def check_033(steps=720):
    _, g = P.ellipse_gear()
    D = 2 * P.ELL_A
    a, b, c = P.ELL_A, P.ELL_B, P.ELL_C
    t = np.linspace(0, 2 * math.pi, 2000, endpoint=False)
    pitch = Polygon(np.c_[a * np.cos(t) - c, b * np.sin(t)])
    ov, dmin, dmax, pen = 0.0, 9e9, 0.0, 9e9
    for i in range(steps):
        th = 2 * math.pi * i / steps
        ph = P.ellipse_pair_angle(th)
        g1 = rot(g, th)
        g2 = affinity.translate(rot(g, ph), D, 0)
        p1 = rot(pitch, th)
        p2 = affinity.translate(rot(pitch, ph), D, 0)
        ov = max(ov, g1.intersection(g2).area)
        d = g1.distance(g2)
        dmin, dmax = min(dmin, d), max(dmax, d)
        # 이가 상대 골에 들어가 있나: 상대 피치 곡선보다 0.8mm 더 안쪽까지 들어온 넓이
        pen = min(pen, max(g2.intersection(p1.buffer(-0.8)).area, g1.intersection(p2.buffer(-0.8)).area))
    print(f"033 타원 기어: 겹침 최대 {ov:.5f} mm², 가장 가까운 거리 {dmin:.3f}~{dmax:.3f} mm, "
          f"상대 피치선 0.8mm 안쪽까지 들어간 이 넓이 최소 {pen:.3f} mm²(0보다 크면 이가 골 안)")
    return dict(overlap=ov, dmin=dmin, dmax=dmax, pen=pen)


def check_068(steps=720):
    _, top = P.geneva_driver()
    wheel, _ = P.geneva_wheel()
    top_ax = top.union(Point(0, 0).buffer(AXLE_R, 32))  # 구동 축도 홈 바퀴에 닿으면 안 된다
    ov = 0.0
    dist_ax = 9e9
    for i in range(steps):
        al = 2 * math.pi * i / steps
        w = P.geneva_wheel_placed(al, wheel=wheel)
        ov = max(ov, rot(top_ax, al).intersection(w).area)
        dist_ax = min(dist_ax, w.distance(Point(0, 0)))
    a0 = math.degrees(math.pi / 2 - math.pi / P.GV_N)
    prof = []
    for deg in list(range(int(a0) + 2, 181, 2)):
        al = math.radians(deg)
        d1 = rot(top, al)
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
    print(f"068 간헐 기어: 겹침 최대 {ov:.5f} mm²(구동 축 포함), 홈 바퀴~구동 축 중심 최소 {dist_ax:.2f} mm, "
          f"잠긴 구간({a0 + 2:.0f}°~180°, 대칭) 홈 바퀴 헐거움 최대 ±{worst:.2f}°, 한가운데 ±{prof[-1][1]:.2f}°")
    return dict(overlap=ov, play=worst, play_mid=prof[-1][1], dist_ax=dist_ax)


def wall(poly_outline, hole):
    """십자 구멍 둘레 살 두께: 바깥 윤곽과 구멍 사이 가장 가까운 거리"""
    return poly_outline.exterior.distance(hole)


def check_walls():
    ch = P.cross_hole(0, 0)
    rows = []
    _, g = P.ellipse_gear()
    rows.append(("033 타원 기어", wall(g, ch)))
    base, top = P.geneva_driver()
    rows.append(("068 구동 바퀴 바닥판", Point(0, 0).buffer(P.GV_A + 3.2, 96).exterior.distance(ch)))
    w, hub = P.geneva_wheel()
    rows.append(("068 홈 바퀴 허브", Point(0, 0).buffer(6.0).exterior.distance(ch)))
    filled = w.union(ch)
    rows.append(("068 홈 바퀴(홈 바닥·표시 구멍까지)", min([filled.exterior.distance(ch)] + [Polygon(r).exterior.distance(ch) for r in filled.interiors])))
    _, b = P.tri_eccentric()
    rows.append(("091 삼각 편심", wall(b, ch)))
    _, b = P.heart_cam()
    rows.append(("096 하트 캠", wall(b, ch)))
    _, b = P.tri_lobe_cam()
    rows.append(("138 세 날 캠", wall(b, ch)))
    tb = P.test_bar()
    outer = Polygon(tb.exterior)
    for x, k, lab, ln, wd in P.TEST_HOLES:
        h = P.cross_hole(x, 0, ln, wd) if k == "cross" else P.round_hole(x, 0, ln)
        rows.append((f"000 시험 조각 {lab}", outer.exterior.distance(h)))
    for name, v in rows:
        print(f"  살 두께 {name}: {v:.2f} mm" + ("" if v >= 2.0 else "  ← 2mm 미만"))
    return rows


def sizes():
    print("평면 크기(mm, 가로×세로):")
    for name, poly in [("033", P.ellipse_gear()[0]), ("068 구동", P.geneva_driver()[0]), ("068 홈 바퀴", P.geneva_wheel()[0]),
                       ("091", P.tri_eccentric()[0]), ("096", P.heart_cam()[0]), ("138", P.tri_lobe_cam()[0]),
                       ("000", P.test_bar())]:
        x0, y0, x1, y1 = poly.bounds
        print(f"  {name}: {x1 - x0:.1f} × {y1 - y0:.1f}")
    print(f"  091 삼각 편심 폭(어느 방향이나): {P.TRI_S + 2 * P.TRI_R:.1f}")


if __name__ == "__main__":
    sizes()
    check_walls()
    check_033()
    check_068()
