# 507 직접 만들기 — 출력 부품 모양 계산 검사(PRD §8).
#   python scripts/make507/check.py          모든 번호(items/nNNN.py 의 check()) + 공용 부품 901~908
#   python scripts/make507/check.py 097      097 번만 / common 공용 부품만
import math
import os
import sys
import time

import numpy as np
from shapely import affinity
from shapely.geometry import Point, Polygon

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import parts as P  # noqa: E402
import common as C  # noqa: E402
import items  # noqa: E402

AXLE_R = 2.56  # 레고 십자 축 모서리까지 반지름(축이 돌아도 차지하는 원)


def rot(g, ang, cx=0.0, cy=0.0):
    return affinity.rotate(g, ang, origin=(cx, cy), use_radians=True)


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


def check_items(mods):
    """번호 파일마다 check() 를 돌려 (이름, 통과, 글) 을 찍는다. 실패 수를 돌려준다"""
    bad = 0
    for mod in mods:
        t0 = time.time()
        rows = mod.check()
        print(f"{mod.NO:03d} {mod.NAME}  ({time.time() - t0:.1f}초)")
        for name, ok, txt in rows:
            print(f"  {'통과' if ok else '실패'}  {name}: {txt}")
            bad += not ok
    return bad


if __name__ == "__main__":
    args = sys.argv[1:]
    nos = [a for a in args if a.isdigit()]
    only_common = args == ["common"]
    bad = 0
    if not only_common:
        bad += check_items(items.load_all(nos) if nos else items.load_all())
    if only_common or not nos:
        bad += check_common_walls()
        check_904()
        check_905()
        check_906()
        check_908()
        check_907()
        check_903()
    print("모두 통과" if bad == 0 else f"실패 {bad}건")
    sys.exit(1 if bad else 0)
