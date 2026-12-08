# 507 직접 만들기 — 출력 부품 모양 계산 검사(PRD §8). python scripts/make507/check.py
import math
import os
import sys

import numpy as np
from shapely import affinity
from shapely.geometry import Point, Polygon

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import parts as P  # noqa: E402
import common as C  # noqa: E402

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
    # 둥근 핀 구멍(지름 5.1)까지 넣어 구멍마다 바깥·다른 구멍과의 거리
    rows.append(("033 타원 기어(둥근 구멍 포함 모든 구멍)", C.hole_walls(P.ellipse_gear()[0])))
    rows.append(("096 하트 캠(둥근 구멍 포함 모든 구멍)", C.hole_walls(P.heart_cam()[0])))
    for name, v in rows:
        print(f"  살 두께 {name}: {v:.2f} mm" + ("" if v >= 2.0 else "  ← 2mm 미만"))
    return rows


# ═════════════════════════ 공용 출력 부품 901~908 ═════════════════════════
def check_common_walls():
    print("901~908 살 두께(이·나사산·스프링 띠 빼고):")
    bad = 0
    for part, what, v in C.wall_rows():
        if "넓이" in what:
            ok = v <= 0.2   # 볼록 모서리를 다듬을 때 생기는 조각(0.2mm² 아래)은 얇은 살로 보지 않는다
            print(f"  {part} — {what}: {v:.3f}" + ("" if ok else "  ← 얇은 곳 있음"))
        else:
            ok = v >= 2.0 - 1e-6
            print(f"  {part} — {what}: {v:.2f} mm" + ("" if ok else "  ← 2mm 미만"))
        bad += not ok
    return bad


def check_903(steps=12):
    """웜과 웜 기어를 축 사이 16mm 에 놓고, 웜이 φ 돌 때 웜 기어가 φ/20 도는 동안 겹침 부피와 가장 가까운 거리"""
    wheel = C.worm_wheel()
    worm = C.worm_full()
    ov, gmin, gmax = 0.0, 9e9, 0.0
    for i in range(steps):
        phi = 360.0 * i / steps
        wp = C.worm_place(worm, phi)
        wr = wheel.rotate((0, 0, phi / C.WM_Z))
        ov = max(ov, (wp ^ wr).volume())
        g = wp.min_gap(wr, 2.0)
        gmin, gmax = min(gmin, g), max(gmax, g)
    # 거꾸로 돌리면(방향이 틀리면) 파고드는지: 맞물림이 계산 실수로 우연히 맞은 것이 아님을 본다
    wrong = (C.worm_place(worm, 90.0) ^ wheel.rotate((0, 0, -90.0 / C.WM_Z))).volume()
    print(f"903 웜·웜 기어: 축 사이 {C.WM_A:.0f} mm(= 2칸), 비 {C.WM_Z}:1, 웜 리드각 {C.WM_LEAD_DEG:.2f}°, "
          f"한 바퀴 {steps} 자세에서 겹침 부피 최대 {ov:.4f} mm³, 가장 가까운 거리 {gmin:.3f}~{gmax:.3f} mm "
          f"(반대로 돌렸다면 겹침 {wrong:.1f} mm³)")
    return dict(overlap=ov, gmin=gmin, gmax=gmax, wrong=wrong)


def check_904():
    rod, nut = C.screw_axial_profiles()
    d = rod.distance(nut)
    ov = rod.intersection(nut).area
    # 너트를 축 방향으로 밀어 닿을 때까지의 거리(헐거움)
    lo, hi = 0.0, 2.0
    for _ in range(30):
        mid = (lo + hi) / 2
        if affinity.translate(nut, mid, 0).intersection(rod).area > 1e-6:
            hi = mid
        else:
            lo = mid
    print(f"904 나사: 바깥 지름 {2 * C.SC_R:.0f}, 피치 {C.SC_P:.0f}, 산 높이 {C.SC_H}, 비탈 45°(세워 뽑기), "
          f"막대~너트 단면 겹침 {ov:.4f} mm², 가장 가까운 거리 {d:.3f} mm, 축 방향 헐거움 ±{lo:.2f} mm")
    return dict(gap=d, overlap=ov, axial=lo)


def check_905(per_tooth=60):
    ring = C.ring_gear_plan()
    out = {}
    rp = C.RG_M * C.RG_Z / 2
    rb = rp * math.cos(math.radians(20))
    for key, (z, a) in C.RG_PINIONS.items():
        pin = C.pinion(z)
        ov, dmin, dmax = 0.0, 9e9, 0.0
        for i in range(3 * per_tooth):
            th = 360.0 / z * i / per_tooth
            p = affinity.translate(affinity.rotate(pin, th, origin=(0, 0)), a, 0)
            r = affinity.rotate(ring, th * z / C.RG_Z, origin=(0, 0))
            ov = max(ov, p.intersection(r).area)
            d = p.distance(r)
            dmin, dmax = min(dmin, d), max(dmax, d)
        # 고리 이끝이 작은 기어 기초원 접점보다 바깥이어야 이끝 간섭이 없다
        lim = math.hypot(rb, a * math.sin(math.radians(20)))
        print(f"905 고리 기어 {C.RG_Z}이 + 상자 {z}이 기어: 축 사이 {a:.0f} mm(= {a / 8:.0f}칸), 겹침 최대 {ov:.5f} mm², "
              f"가장 가까운 거리 {dmin:.3f}~{dmax:.3f} mm, 고리 이끝 반지름 {rp - C.RG_ADD:.2f} ≤ 간섭 한계 {lim:.2f}"
              + (" 통과" if rp - C.RG_ADD <= lim else " ← 이끝 간섭"))
        out[key] = dict(overlap=ov, dmin=dmin, dmax=dmax)
    return out


def check_907():
    """갈래 둘과 가운데 토막이 서로 부딪지 않는 가장 큰 꺾임 각(돌아가는 동안 여러 자리에서)"""
    best = 0
    for th in (20, 25, 30, 35, 40, 45):
        worst = 0.0
        for psi in range(0, 91, 15):
            a = math.degrees(math.atan(math.tan(math.radians(th)) * math.cos(math.radians(psi))))
            b = math.degrees(math.atan(math.tan(math.radians(th)) * math.sin(math.radians(psi))))
            y1, y2, sp = C.ujoint_pose(a, b)
            worst = max(worst, (y1 ^ y2).volume(), (y1 ^ sp).volume(), (y2 ^ sp).volume())
        if worst < 1e-3:
            best = th
        else:
            break
    print(f"907 유니버설 조인트: 꺾임 {best}° 까지 돌아가는 동안 부딪는 곳 없음(5° 단위 계산)")
    return best


def check_906():
    jaws = C.clutch_jaws()
    other = affinity.rotate(affinity.scale(jaws, 1, -1, origin=(0, 0)), 60, origin=(0, 0))   # 뒤집어 마주 댄 쪽
    play = 0.0
    lo, hi = 0.0, 40.0
    for _ in range(30):
        mid = (lo + hi) / 2
        if affinity.rotate(other, mid, origin=(0, 0)).intersection(jaws).area > 1e-6:
            hi = mid
        else:
            lo = mid
    print(f"906 클러치: 턱 {C.CL_N}개, 턱 폭 {C.CL_JAW:.0f}°, 물렸을 때 돌림 헐거움 ±{lo:.1f}°, "
          f"마주 댄 자세 겹침 {other.intersection(jaws).area:.4f} mm²")
    return lo


def check_908():
    k, s10 = C.leaf_numbers()
    print(f"908 판 스프링: 띠 두께 {C.LS_T} mm, 길이 {C.LS_FREE:.0f} mm, 끝을 1 mm 밀 때 힘 약 {k * 1000 / 9.8:.1f} g, "
          f"10 mm 밀 때 굽힘 응력 {s10:.0f} N/mm²(PLA 항복 약 50)")
    return k, s10


def sizes():
    print("평면 크기(mm, 가로×세로):")
    for name, poly in [("033", P.ellipse_gear()[0]), ("068 구동", P.geneva_driver()[0]), ("068 홈 바퀴", P.geneva_wheel()[0]),
                       ("091", P.tri_eccentric()[0]), ("096", P.heart_cam()[0]), ("138", P.tri_lobe_cam()[0]),
                       ("000", P.test_bar())]:
        x0, y0, x1, y1 = poly.bounds
        print(f"  {name}: {x1 - x0:.1f} × {y1 - y0:.1f}")
    print(f"  091 삼각 편심 폭(어느 방향이나): {P.TRI_S + 2 * P.TRI_R:.1f}")


if __name__ == "__main__":
    what = sys.argv[1:] or ["old", "new"]
    if "old" in what:
        sizes()
        check_walls()
        check_033()
        check_068()
    if "new" in what:
        check_common_walls()
        check_904()
        check_905()
        check_906()
        check_908()
        check_907()
        check_903()
