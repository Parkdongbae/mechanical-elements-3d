# 055 두 속도 기어(피니언 B — 원문은 D) — 피니언 B 하나가 가운데 기어 A(바깥 이)와 고리 기어 C(안쪽 이)에 함께 물린다.
# A 와 C 는 같은 축 위에 있지만 서로 반대쪽으로, 다른 빠르기로 돈다.
# 설계표: docs/mm507-sheets/055.md (B 12 · A 20 · C 44, A = −0.6·B, C = +0.27·B). 공용 905 고리(44)와 상자 12이·20이 기어로 이 수가 책과 꼭 같다.
#   같은 중심 조건: C = A + 2·B → 44 = 20 + 2 × 12. 축 사이 (20 + 12)/2 = (44 − 12)/2 = 16 mm = 2칸.
# 새로 뽑는 부품은 없다(공용 905 하나). 짜임은 034 와 같은 「고리 묶음」(905 + 5×7 틀 + 5칸 빔, 빔 가운데 둥근 구멍이 가운데 축 위에서 돎).
# 뒤판: 7×11 틀을 긴 변이 아래로 세운다. 윗변 6번 = 가운데 축(A 가 박힘, C 는 헐겁게), 4번 = 피니언 B 축(뒤에 손잡이).
# 좌표: 앞에서 본 x(오른쪽 +), y(위 +), 가운데 축 (0, 0). 깊이 z: 뒤판 앞면 0, 앞쪽 +.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 55
NAME = "두 속도 기어(피니언 B — 원문은 D)"

ZC, ZA, ZB = CM.RG_Z, 20, 12         # 고리 C 44, 가운데 A 20, 피니언 B 12
D = (ZA + ZB) / 2                    # 16
PB_X = -D                            # 피니언 B 축 = 윗변 4번
PLATE_HOLES = [(-40 + 8 * i, 0.0) for i in range(11)]
TIP = {12: 7.0, 20: 11.0, 28: 15.0, 36: 19.0}
BUSH_R = 3.6

Z_PLATE = (-T, 0.0)
Z_HB = (0.0, 4.0)                    # 피니언·A 뒤 반 부시
Z_GEAR = (4.0, 4.0 + T)              # 피니언 B · A (앞면 11.8)
Z_RING = (4.6, 4.6 + T)              # 고리 C
Z_FR = (Z_RING[1], Z_RING[1] + T)
Z_BM = (Z_FR[1], Z_FR[1] + T)
Z_ABUSH = (Z_GEAR[1], Z_GEAR[1] + 8.0)   # A 앞 부시(빔 뒤까지)
Z_FB = (Z_BM[1], Z_BM[1] + 8.0)
Z_MARK = (Z_FB[1], Z_FB[1] + T)      # A 의 표시 막대(2칸 빔)
Z_HANDLE = (-2 * T, -T)
AX_C = (-T - 4.4, Z_MARK[1])         # 가운데 축 7칸(56)
AX_B = (Z_GEAR[1] - 32.0, Z_GEAR[1]) # 피니언 축 4칸


def speeds(wb=1.0):
    return dict(B=wb, A=-wb * ZB / ZA, C=wb * ZB / ZC)


@lru_cache(None)
def ring_plan():
    return CM.ring_gear_plan()


def ringset_parts(phi):
    fr = frame(7, 5, -24, -16)[0]
    bm = beam(5, 0, -16, 90)[0]
    return rot(ring_plan(), phi), rot(fr, phi), rot(bm, phi)


def ringset_sweep():
    _, fr, _ = ringset_parts(0)
    g = unary_union([ring_plan(), fr])
    return max(math.hypot(x, y) for p in polys(g) for x, y in p.exterior.coords)


def angles(th):
    """피니언 B 가 th(도) 돌 때 (A 각, C 각). A 는 이골이 피니언을 보게 9° 틀어 둔다"""
    s = speeds()
    return 9.0 + th * s["A"], th * s["C"]


@lru_cache(None)
def mesh_scan(per_tooth=40, teeth=3):
    pb, pa, ring = CM.pinion(ZB), CM.pinion(ZA), ring_plan()
    ov_r = ov_a = 0.0
    d_r = d_a = 9e9
    for i in range(teeth * per_tooth + 1):
        th = 360.0 / ZB * i / per_tooth
        a, c = angles(th)
        p = affinity.translate(affinity.rotate(pb, th, origin=(0, 0)), PB_X, 0)
        r = affinity.rotate(ring, c, origin=(0, 0))
        g = affinity.rotate(pa, a, origin=(0, 0))
        ov_r, d_r = max(ov_r, p.intersection(r).area), min(d_r, p.distance(r))
        ov_a, d_a = max(ov_a, p.intersection(g).area), min(d_a, p.distance(g))
    p = affinity.translate(affinity.rotate(pb, 180.0 / ZB, origin=(0, 0)), PB_X, 0)
    mis = min(p.intersection(ring).area, p.intersection(affinity.rotate(pa, 9.0, origin=(0, 0))).area)
    return ov_r, d_r, ov_a, d_a, mis


PARTS = []

_s = speeds()
GUIDE = dict(
    principle="피니언 B 하나가 오른쪽으로는 가운데 기어 A(바깥 이)에, 왼쪽으로는 고리 기어 C(안쪽 이)에 함께 물려 있어요. "
              "바깥끼리 물린 A 는 B 와 반대쪽으로, 안쪽으로 물린 C 는 B 와 같은 쪽으로 돌아요. 그래서 한가운데가 같은 A 와 C 가 서로 반대쪽으로 돌아요. "
              f"빠르기는 이 수에 반비례해서, B 가 1바퀴 돌 때 A 는 {abs(_s['A']):.2f}바퀴, C 는 {_s['C']:.2f}바퀴 — A 가 C 보다 {abs(_s['A'] / _s['C']):.1f}배 빨라요.",
    lego=[("frame7x11", 1, "뒤판(긴 변이 아래로 세움)"), ("frame5x7", 1, "고리 앞에 대는 틀"), ("beam5", 1, "고리 한가운데를 받는 빔"),
          ("pin", 6, "고리 4 · 빔 2"), ("axle7", 1, "가운데 축(A)"), ("axle4", 1, "피니언 B 축"), ("gear20", 1, "가운데 기어 A"),
          ("gear12", 2, "피니언 B · 손잡이"), ("beam2", 1, "A 의 표시 막대"), ("bush", 2), ("half_bush", 2)],
    steps=[
        "고리 묶음: 공용 905 고리 기어(C) 앞에 5×7 틀(검정)을 대고 고리 귀 구멍 네 개와 틀 네 모서리를 핀(검정) 4개로 이어요. "
        "틀 긴 변 가운데 구멍(4번) 위·아래에 5칸 빔(자홍)을 세로로 대고 핀 2개로 꽂아요. 빔 3번 구멍이 고리 한가운데예요.",
        "뒤판: 7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변 구멍 왼쪽부터 1~11번: 6번 = 가운데 축(A), 4번 = 피니언 B 축이에요(2칸 = 16 mm).",
        "7칸 축(노랑)을 뒤에서 윗변 6번에 꽂고 앞으로 반 부시 → 20이 기어 A → 부시 → 고리 묶음(빔 3번 구멍, 고리가 뒤판 쪽) → 부시 → 2칸 빔(십자 구멍, A 의 표시 막대)을 끼워요.",
        "4칸 축(검정) 뒤 끝에 12이 기어(손잡이)를 끼우고 뒤에서 윗변 4번에 꽂아요. 앞으로 반 부시 → 12이 기어(피니언 B)를 끼워 A 와 고리 C 에 함께 물려요. 축 앞 끝은 B 앞면에서 멈춰요.",
        "고리 앞 틀에 표시를 하고 손잡이를 천천히 돌려요. 앞의 표시 막대(A)와 고리(C)가 어느 쪽으로, 얼마나 빨리 도는지 견주어 봐요.",
    ],
    ask=[f"B 를 5바퀴 돌리면 A 와 C 는 각각 몇 바퀴, 어느 쪽으로 돌까요? (A {5 * _s['A']:+.0f}, C {5 * _s['C']:+.2f})",
         "가운데 기어 A 를 손으로 꼭 잡으면 어떻게 될까요? 고리 C 를 잡으면요?"],
    note="새로 뽑을 부품은 없어요. 공용 905 고리 기어(이 44개)를 하나 뽑아요(눕혀서, 지지대 없이).",
    common=["905"],
    simplify=["이 수는 책과 같아요(B 12 · A 20 · C 44). 이 수 조건 44 = 20 + 2 × 12 이 맞아서 B 가 A 와 C 에 같은 축 사이(16 mm)로 물려요.",
              "책의 고리는 바깥 롤러가 받쳐요(판화에는 받침이 없어요). 여기서는 고리 앞에 5×7 틀과 5칸 빔을 붙여 가운데 축 위에서 헐겁게 돌게 했어요.",
              "A 가 도는 것이 고리 묶음 뒤에 가려 잘 안 보여서, 가운데 축 앞 끝에 2칸 빔을 표시 막대로 달았어요. 피니언 B 의 손잡이는 뒤판 뒤에 있어요."],
)

from shapely import affinity  # noqa: E402


# ═════════════ 그림 ═════════════
def _front(f, th, plate=True, holder=True):
    a, c = angles(th)
    if plate:
        f.lego(frame(11, 7, -40, -48)[0], "frame7x11", 0.25, 0.8, dash="4 2")
    rg, fr, bm = ringset_parts(c)
    f.printed(rg, 0.95)
    f.lego(rot(CM.pinion(ZA).difference(P.cross_hole(0, 0, 4.8, 1.8)), a, 0, 0), "gear20", 1.0, 0.8)
    f.lego(mv(rot(CM.pinion(ZB).difference(P.cross_hole(0, 0, 4.8, 1.8)), th, 0, 0), PB_X, 0), "gear12", 1.0, 0.8)
    f.axle(PB_X, 0, th, key="axle4")
    f.axle(0, 0, a, key="axle7")
    if not holder:
        return
    f.lego(fr, "frame5x7", 0.5, 0.9)
    f.lego(bm, "beam5", 0.7, 0.9)
    for x, y in CM.RG_EARS + [(0, -16), (0, 16)]:
        X, Y = rot(Point(x, y), c).coords[0]
        f.pin(X, Y)
    f.lego(rot(beam(2, 0, 0, 0)[0], a + 90, 0, 0), "beam2", 0.9, 0.9)
    f.axle(0, 0, a, key="axle7")


def _top(f):
    f.lego(box(-43.6, Z_PLATE[0], 43.6, Z_PLATE[1]), "frame7x11", 0.9, 0.8)
    f.lego(box(-2.4, AX_C[0], 2.4, AX_C[1]), "axle7", 1.0, 0.7)
    f.lego(box(-BUSH_R, Z_HB[0], BUSH_R, Z_HB[1]), "half_bush", 1.0, 0.7)
    f.lego(box(-TIP[ZA], Z_GEAR[0], TIP[ZA], Z_GEAR[1]), "gear20", 1.0, 0.8)
    f.lego(box(-BUSH_R, Z_ABUSH[0], BUSH_R, Z_ABUSH[1]), "bush", 1.0, 0.7)
    f.printed(box(-24 - 5.05, Z_RING[0], 24 + 5.05, Z_RING[1]), 0.9)
    f.lego(box(-27.6, Z_FR[0], 27.6, Z_FR[1]), "frame5x7", 0.55, 0.8)
    f.lego(box(-3.6, Z_BM[0], 3.6, Z_BM[1]), "beam5", 1.0, 0.8)
    f.lego(box(-BUSH_R, Z_FB[0], BUSH_R, Z_FB[1]), "bush", 1.0, 0.7)
    f.lego(box(-3.6, Z_MARK[0], 11.6, Z_MARK[1]), "beam2", 1.0, 0.8)
    x = PB_X
    f.lego(box(x - 2.4, AX_B[0], x + 2.4, AX_B[1]), "axle4", 1.0, 0.7)
    f.lego(box(x - TIP[ZB], Z_GEAR[0], x + TIP[ZB], Z_GEAR[1]), "gear12", 1.0, 0.8)
    f.lego(box(x - BUSH_R, Z_HB[0], x + BUSH_R, Z_HB[1]), "half_bush", 1.0, 0.7)
    f.lego(box(x - TIP[ZB], Z_HANDLE[0], x + TIP[ZB], Z_HANDLE[1]), "gear12", 1.0, 0.8)


def draw():
    out = []
    s = speeds()
    ov_r, d_r, ov_a, d_a, mis = mesh_scan()
    f = Fig(880, 560)
    f.text(20, 32, "055 맞물림 — 피니언 B(12이)가 A(20이, 바깥 이)와 고리 C(공용 905, 안쪽 이 44)에 함께 물림", "h", "start", px=True)
    for k, th in enumerate((0.0, 60.0)):
        f.at(190 + 330 * k, 250, 3.8)
        _front(f, th, plate=False, holder=False)
        a, c = angles(th)
        for ang in (90.0, 210.0, 330.0):
            r0 = 23.0
            pt = rot(Point(r0 * math.cos(math.radians(ang)), r0 * math.sin(math.radians(ang))), c)
            f.path(pt.buffer(1.3, 16), "#facc15", "#854d0e", 0.8)
        f.line(0, 0, 9 * math.cos(math.radians(a - 9)), 9 * math.sin(math.radians(a - 9)), "arr")
        f.line(PB_X, 0, PB_X + 5 * math.cos(math.radians(th)), 5 * math.sin(math.radians(th)), "arr")
        f.text(0, -46, f"B {th:.0f}° → A {a - 9:+.0f}°, C {c:+.1f}°", "t")
    f.at(190, 250, 3.8)
    f.arc_arrow(PB_X, 0, 9.5, 200, 320)
    f.arc_arrow(0, 0, 14, 60, -20)
    f.arc_arrow(0, 0, 38, 60, 120)
    f.label(PB_X - 4, 4, -44, 30, "B 피니언(12이, 구동, 원문은 D)", "start")
    f.label(6, -8, 30, -36, "A 가운데 기어(20이)", "start")
    f.label(18, 18, 34, 34, "C 고리 기어(공용 905)", "start")
    f.at(520, 250, 3.8)
    f.text(3, 40, "B·C 반시계, A 시계", "s", "start")
    notes(f, 470, [f"같은 중심 조건: C = A + 2 × B → {ZC} = {ZA} + 2 × {ZB}. 축 사이 (20 + 12) ÷ 2 = (44 − 12) ÷ 2 = 16 mm = 2칸.",
                   f"B 1바퀴: A {s['A']:+.3f}바퀴(반대쪽), C {s['C']:+.4f}바퀴(같은 쪽) — A 와 C 는 서로 반대, 빠르기 {abs(s['A'] / s['C']):.1f} : 1.",
                   f"계산(B 세 이 동안): B↔C 겹침 최대 {ov_r:.4f} mm²(틈 {d_r:.2f}), B↔A 겹침 최대 {ov_a:.4f} mm²(틈 {d_a:.2f})."], x=20)
    out.append(f.save("055-parts.svg", "055 두 속도 기어 맞물림 그림"))

    f = Fig(900, 760)
    f.text(20, 32, "055 조립 — 왼쪽: 앞에서 본 모습(뒤판 윗변 구멍 번호), 오른쪽: 위에서 내려다본 모습(아래가 뒤판)", "h", "start", px=True)
    f.at(270, 300, 4.0)
    _front(f, 0.0)
    hole_numbers(f, PLATE_HOLES, dy=6.5)
    hole_tag(f, 0, 0, "6번", dy=-44)
    hole_tag(f, PB_X, 0, "4번", dy=-44)
    f.line(0, -2.6, 0, -40, "lead")
    f.line(PB_X, -2.6, PB_X, -40, "lead")
    f.label(-24, 16, -22, 48, "고리 귀 + 틀 모서리: 핀 4개", "middle")
    f.label(4, 0, 14, 44, "2칸 빔 = A 의 표시 막대", "start")
    f.text(0, -59, "뒤판: 7×11 틀(긴 변이 아래로 세움, 점선)", "s")
    f.at(650, 300, 4.0)
    _top(f)
    f.label(PB_X - 7, (Z_GEAR[0] + Z_GEAR[1]) / 2, -36, 14, "피니언 B", "end")
    f.label(PB_X - 7, (Z_HANDLE[0] + Z_HANDLE[1]) / 2, -36, -14, "손잡이(12이)", "end")
    f.label(11, (Z_GEAR[0] + Z_GEAR[1]) / 2, 31, -6, "A(20이)", "start")
    f.label(27, (Z_RING[0] + Z_RING[1]) / 2, 31, 6, "고리 C(뒤)", "start")
    f.label(27, (Z_FR[0] + Z_FR[1]) / 2, 31, 18, "5×7 틀", "start")
    f.label(3.6, (Z_BM[0] + Z_BM[1]) / 2, 31, 30, "5칸 빔", "start")
    f.label(11.6, (Z_MARK[0] + Z_MARK[1]) / 2, 31, 44, "표시 막대(2칸 빔)", "start")
    f.text(0, -26, "뒤판", "s")
    f.text(0, 58, "↑ 앞", "s")
    y = notes(f, 560, ["A(20이)는 가운데 축에 박혀 축과 함께 돌고, 고리 묶음은 같은 축 위에서 빔의 둥근 구멍으로 헐겁게 돌아요.",
                       "B 와 A 의 앞면(11.8)은 고리 앞 틀 뒷면(12.4)보다 0.6 mm 뒤라서 돌아가는 틀에 닿지 않아요.",
                       f"고리 묶음이 도는 가장 큰 반지름 {ringset_sweep():.1f} mm — 바닥까지 {51.6 - ringset_sweep():.1f} mm 남아요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "905 고리 기어(공용)", "1개", ring_plan())])
    out.append(f.save("055-assembly.svg", "055 두 속도 기어 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    s = speeds()
    ov_r, d_r, ov_a, d_a, mis = mesh_scan()
    # 각 자리에서 비(피니언 B 를 1로): 피니언 기준으로 고리·가운데의 상대 각을 조금씩 쌓아 본 것과 식을 견줌
    th = np.linspace(0, 720, 241)
    a = np.array([angles(t)[0] - 9.0 for t in th])
    c = np.array([angles(t)[1] for t in th])
    rate_a = float(np.mean(np.diff(a) / np.diff(th)))
    rate_c = float(np.mean(np.diff(c) / np.diff(th)))
    # 접점 빠르기가 같은지(피치원 위 빠르기): B·A 바깥 접점, B·C 안쪽 접점
    v_ba = abs(ZB / 2 * s["B"] + ZA / 2 * s["A"])     # 바깥: 반대로 돌며 같은 빠르기 → 합이 0
    v_bc = abs(ZB / 2 * s["B"] - ZC / 2 * s["C"])     # 안쪽: 같은 쪽 같은 빠르기 → 차가 0
    sweep = ringset_sweep()
    gap_front = Z_FR[0] - Z_GEAR[1]
    abush_gap = Z_BM[0] - Z_ABUSH[1]
    return [
        ("같은 중심 조건 C = A + 2B", ZC == ZA + 2 * ZB, f"{ZC} = {ZA} + 2 × {ZB}"),
        ("축 사이가 구멍 2칸(바깥·안쪽 모두)", (ZA + ZB) / 2 == 16 and (ZC - ZB) / 2 == 16, "(20 + 12)/2 = (44 − 12)/2 = 16 mm, B 축 = 윗변 4번"),
        ("자리마다의 비: A/B (바깥, 반대쪽)", abs(rate_a - s["A"]) < 1e-9 and s["A"] < 0, f"{rate_a:+.4f} = −{ZB}/{ZA}"),
        ("자리마다의 비: C/B (안쪽, 같은 쪽)", abs(rate_c - s["C"]) < 1e-9 and s["C"] > 0, f"{rate_c:+.4f} = +{ZB}/{ZC}"),
        ("A 와 C 는 서로 반대, 빠르기 2.2 : 1", s["A"] * s["C"] < 0 and abs(abs(s["A"] / s["C"]) - ZC / ZA) < 1e-9, f"A/C = {s['A'] / s['C']:+.2f}"),
        ("접점에서 피치원 빠르기가 같음", v_ba < 1e-12 and v_bc < 1e-12, f"B·A {v_ba:.1e}, B·C {v_bc:.1e}"),
        ("B ↔ 고리 C 겹침 0(B 세 이 동안)", ov_r < 0.02, f"최대 {ov_r:.4f} mm², 틈 {d_r:.3f} mm"),
        ("B ↔ A 겹침 0(B 세 이 동안)", ov_a < 0.02, f"최대 {ov_a:.4f} mm², 틈 {d_a:.3f} mm"),
        ("실제로 물림(반 이 틀면 겹침)", mis > 1.0, f"{mis:.2f} mm²"),
        ("A ↔ 고리 이끝 틈(직접 물리지 않음)", CM.RG_M * ZC / 2 - CM.RG_ADD - TIP[ZA] >= 5, f"{CM.RG_M * ZC / 2 - CM.RG_ADD - TIP[ZA]:.1f} mm"),
        ("B·A 앞면 ↔ 고리 앞 틀 틈", gap_front >= 0.5, f"{gap_front:.1f} mm"),
        ("A 앞 부시 ↔ 고리 묶음 빔 틈", 0 <= abush_gap <= 0.6, f"{abush_gap:.1f} mm"),
        ("고리 묶음이 돌 때 바닥에 안 닿음", 51.6 - sweep >= 5, f"반지름 {sweep:.1f}, 남는 거리 {51.6 - sweep:.1f} mm"),
        ("축 길이", AX_C[1] - AX_C[0] <= 56 + 1e-9 and abs(AX_B[1] - AX_B[0] - 32) < 1e-9, f"가운데 {AX_C[1] - AX_C[0]:.1f} ≤ 56, B 축 32"),
    ]
