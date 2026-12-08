# 505 내접·외접 유성 기어 — 팔 D 가 작은 기어 B 를 싣고 돈다. B 는 가운데 기어 A(바깥 이)와 고리 C(안쪽 이)에 함께 물린다.
# A 와 C 가운데 하나를 붙잡고 팔을 돌리면 다른 하나가 돈다: A 를 잡으면 C 가 팔보다 조금 빨리(1.45배), C 를 잡으면 A 가 훨씬 빨리(3.2배).
# 설계표: docs/mm507-sheets/505.md (A 16 · B 12 · C 40 → 1.4배 · 3.5배, 고정쇠 한 덩이). 공용 905 고리(44)와 상자 20이·12이 기어로
#   44 = 20 + 2 × 12, 팔에서 B 축까지 (20 + 12)/2 = 16 mm = 2칸. 식: ωC = (1 + 20/44)ωD − (20/44)ωA, ωA = (1 + 44/20)ωD − (44/20)ωC.
# 새로 뽑는 부품은 없다(공용 905 하나).
# 짜임: 뒤판 7×11 틀을 긴 변이 아래로 세운다(윗변 1~11번). 6번 = 가운데 축(A 가 박힘). 고리 묶음은 034 와 반대로 놓는다:
#   뒤판 쪽부터 5칸 빔 → 5×7 틀 → 고리(앞) — 그래야 팔과 B 가 앞에서 고리 속으로 들어간다.
#   A 잠금: 뒤판 뒤에서 가운데 축에 2칸 빔(십자 구멍)을 끼우고, 그 둥근 구멍을 핀으로 윗변 7번에 꽂는다.
#   C 잠금: 4칸 축을 뒤에서 윗변 9번에 꽂아 고리 묶음 5×7 틀의 짧은 변 가운데 구멍까지 밀어 넣는다(빼면 풀림).
# 좌표: 앞에서 본 x(오른쪽 +), y(위 +), 가운데 축 (0, 0). 깊이 z: 뒤판 앞면 0, 앞쪽 +.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 505
NAME = "내접·외접 유성 기어"

ZC, ZA, ZB = CM.RG_Z, 20, 12
D = (ZA + ZB) / 2                    # 16
PLATE_HOLES = [(-40 + 8 * i, 0.0) for i in range(11)]
LOCK_A = (8.0, 0.0)                  # 윗변 7번
LOCK_C = (24.0, 0.0)                 # 윗변 9번 = 5×7 틀 짧은 변 가운데 구멍(고리 각 0 일 때)
HANDLE_R = 48.0                      # 팔(7칸 빔) 7번 구멍
TIP = {12: 7.0, 20: 11.0, 28: 15.0, 36: 19.0}
BUSH_R = 3.6

Z_PLATE = (-T, 0.0)
Z_LOCKBEAM = (-2 * T, -T)            # 뒤판 뒤 2칸 빔(A 잠금)
Z_HB = (0.0, 4.0)
Z_BM = (4.4, 4.4 + T)                # 고리 묶음 5칸 빔(뒤)
Z_FR = (Z_BM[1], Z_BM[1] + T)
Z_RING = (Z_FR[1], Z_FR[1] + T)      # 고리(앞) 20.0 ~ 27.8
Z_GEAR = (Z_RING[0] + 0.6, Z_RING[0] + 0.6 + T)    # A · B (뒷면이 틀 앞면보다 0.6 앞)
Z_SBUSH = (Z_BM[1], Z_BM[1] + 8.0)   # A 뒤 부시(빔 앞 ~ A 뒤)
Z_ARM = (Z_GEAR[1] + 0.4, Z_GEAR[1] + 0.4 + T)
Z_FB = (Z_ARM[1], Z_ARM[1] + 8.0)
AX_C = (Z_LOCKBEAM[0] - 3.8, Z_FB[1])     # 가운데 축 8칸(64)
AX_B = (Z_GEAR[0], Z_ARM[1])              # B 축 2칸(16)
AX_LC = (-T - 4.2, Z_FR[1])               # C 잠금 축 4칸(32), 밀어 넣은 자리


def speeds(mode, wd=1.0):
    """mode 'A'(A 를 잠금) / 'C'(C 를 잠금): 팔 wd 일 때 A·B(세계)·C 빠르기"""
    if mode == "A":
        wa = 0.0
        wc = (1 + ZA / ZC) * wd
    else:
        wc = 0.0
        wa = (1 + ZC / ZA) * wd
    wb = wd - (ZA / ZB) * (wa - wd)
    return dict(D=wd, A=wa, B=wb, C=wc)


def angles(mode, c):
    """팔 각 c(도) → (A, B, C 각). 처음 자세: 팔 0(B 가 오른쪽), A 0, B 15°, C 180/44°"""
    sp = speeds(mode)
    s = sp["A"] * c
    p = 15.0 + c - (ZA / ZB) * (s - c)
    r = 180.0 / ZC + c - (ZA / ZC) * (s - c)
    return s, p, r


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


@lru_cache(None)
def mesh_scan(mode, n=240):
    sun, pl, ring = CM.pinion(ZA), CM.pinion(ZB), ring_plan()
    ov_s = ov_r = 0.0
    d_s = d_r = 9e9
    for i in range(n + 1):
        c = 360.0 * i / n
        s, p, r = angles(mode, c)
        cx, cy = D * math.cos(math.radians(c)), D * math.sin(math.radians(c))
        Pg = affinity.translate(affinity.rotate(pl, p, origin=(0, 0)), cx, cy)
        S = affinity.rotate(sun, s, origin=(0, 0))
        R = affinity.rotate(ring, r, origin=(0, 0))
        ov_s, d_s = max(ov_s, Pg.intersection(S).area), min(d_s, Pg.distance(S))
        ov_r, d_r = max(ov_r, Pg.intersection(R).area), min(d_r, Pg.distance(R))
    return ov_s, d_s, ov_r, d_r


PARTS = []

_a, _c = speeds("A"), speeds("C")
GUIDE = dict(
    principle="팔 D 에 달린 작은 기어 B 가 가운데 기어 A(바깥 이)와 고리 C(안쪽 이)에 함께 물려 있어요. 하나를 붙잡고 팔을 돌리면 B 가 붙잡힌 기어 위를 구르며 "
              f"다른 기어를 밀어요. A 를 잡으면 고리 C 가 팔과 같은 쪽으로 {_a['C']:.2f}배, C 를 잡으면 A 가 팔과 같은 쪽으로 {_c['A']:.1f}배 빨리 돌아요. "
              "같은 팔을 같은 만큼 돌려도 무엇을 잡느냐에 따라 빠르기가 달라져요.",
    lego=[("frame7x11", 1, "뒤판(긴 변이 아래로 세움)"), ("frame5x7", 1, "고리 뒤에 대는 틀"), ("beam5", 1, "고리 한가운데를 받는 빔"),
          ("pin", 7, "고리 4 · 빔 2 · A 잠금 1"), ("axle8", 1, "가운데 축(A)"), ("axle2", 1, "B 축"), ("axle4", 1, "C 잠금 축"),
          ("gear20", 1, "가운데 기어 A"), ("gear12", 1, "작은 기어 B"), ("beam7", 1, "팔 D"), ("pin3", 1, "팔 손잡이"),
          ("beam2", 1, "A 잠금 팔"), ("bush", 2), ("half_bush", 1)],
    steps=[
        "고리 묶음: 공용 905 고리 기어(C) 뒤에 5×7 틀(검정)을 대고 고리 귀 구멍 네 개와 틀 네 모서리를 핀(검정) 4개로 이어요. "
        "틀 긴 변 가운데 구멍(4번) 위·아래 뒤쪽에 5칸 빔(자홍)을 세로로 대고 핀 2개로 꽂아요. 고리가 앞, 빔이 뒤예요.",
        "뒤판: 7×11 틀(자홍)을 긴 변이 아래로 가게 세워요(윗변 왼쪽부터 1~11번). 8칸 축(검정)을 뒤에서 2칸 빔(하늘색, 십자 구멍) → 윗변 6번 순으로 꽂고, "
        "앞으로 반 부시 → 고리 묶음(빔 3번 구멍) → 부시 → 20이 기어 A 를 끼워요.",
        "팔 D: 7칸 빔(하늘색) 1번 구멍을 가운데 축에 끼우고 앞에 부시로 막아요. 3번 구멍에 2칸 축(빨강)을 뒤로 꽂아 12이 기어 B 를 끼워 A 와 고리에 함께 물려요. 7번 구멍에 3칸 핀(파랑)을 앞으로 꽂아 손잡이로 써요.",
        "A 잠금: 뒤판 뒤의 2칸 빔 둥근 구멍을 핀(검정)으로 윗변 7번에 꽂아요. C 잠금: 고리 묶음의 5×7 틀을 반듯하게 놓고 4칸 축(검정)을 뒤에서 윗변 9번에 꽂아 틀 짧은 변 가운데 구멍까지 밀어 넣어요. "
        "둘 중 하나만 잠가요(둘 다 잠그면 꽉 막혀 안 돌고, 둘 다 풀면 팔이 헛돌아요).",
        "A 를 잠그고 팔을 한 바퀴 돌려 고리가 몇 바퀴 도는지, 이번에는 C 를 잠그고(A 는 풀고) 팔을 한 바퀴 돌려 A(뒤의 2칸 빔)가 몇 바퀴 도는지 세어 봐요.",
    ],
    ask=[f"팔을 똑같이 한 바퀴 돌렸는데 A 를 잡으면 고리가 {_a['C']:.2f}바퀴, C 를 잡으면 A 가 {_c['A']:.1f}바퀴 돌아요. 왜 다를까요?",
         "A 와 C 를 둘 다 잡으면 팔은 돌아갈까요? 둘 다 놓으면 무엇이 돌까요?"],
    note="새로 뽑을 부품은 없어요. 공용 905 고리 기어(이 44개)를 하나 뽑아요(눕혀서, 지지대 없이).",
    common=["905"],
    simplify=[f"책은 A 16 · B 12 · C 40(1.4배 · 3.5배)이에요. 공용 고리(44)와 상자 기어로 44 = 20 + 2 × 12 이 맞아서 {_a['C']:.2f}배 · {_c['A']:.1f}배예요.",
              "책의 고정쇠는 한 덩이라 밀면 한쪽이 잠기며 다른 쪽이 풀려요. 여기서는 A 잠금(뒤판 뒤 2칸 빔 + 핀)과 C 잠금(4칸 축)을 따로 해요. 하나만 잠가야 해요.",
              "책에는 받침이 없어요. 뒤판(7×11 틀)과 고리 뒤의 5×7 틀·5칸 빔으로 받쳤어요. A 가 도는 것은 뒤판 뒤의 2칸 빔으로 봐요."],
)

from shapely import affinity  # noqa: E402


# ═════════════ 그림 ═════════════
def _front(f, mode, c, plate=True, holder=True):
    s, p, r = angles(mode, c)
    if plate:
        f.lego(frame(11, 7, -40, -48)[0], "frame7x11", 0.25, 0.8, dash="4 2")
    rg, fr, bm = ringset_parts(r - 180.0 / ZC)
    if holder:
        f.lego(rot(beam(2, 0, 0, 0)[0], s, 0, 0), "beam2", 0.35, 0.8, dash="3 2")
        f.lego(bm, "beam5", 0.5, 0.9)
        f.lego(fr, "frame5x7", 0.5, 0.9)
    f.printed(rot(ring_plan(), r), 0.95)
    f.lego(rot(CM.pinion(ZA).difference(P.cross_hole(0, 0, 4.8, 1.8)), s, 0, 0), "gear20", 1.0, 0.8)
    cx, cy = D * math.cos(math.radians(c)), D * math.sin(math.radians(c))
    f.lego(mv(rot(CM.pinion(ZB).difference(P.cross_hole(0, 0, 4.8, 1.8)), p, 0, 0), cx, cy), "gear12", 1.0, 0.8)
    if holder:
        for x, y in CM.RG_EARS:
            X, Y = rot(Point(x, y), r - 180.0 / ZC).coords[0]
            f.pin(X, Y)
    f.lego(rot(beam(7, 0, 0, 0)[0], c, 0, 0), "beam7", 0.8, 1.0)
    f.axle(cx, cy, p, key="axle2")
    hx, hy = HANDLE_R * math.cos(math.radians(c)), HANDLE_R * math.sin(math.radians(c))
    f.pin(hx, hy, "pin3")
    f.axle(0, 0, s, key="axle8")


def _top(f):
    f.lego(box(-43.6, Z_PLATE[0], 43.6, Z_PLATE[1]), "frame7x11", 0.9, 0.8)
    f.lego(box(-3.6, Z_LOCKBEAM[0], 11.6, Z_LOCKBEAM[1]), "beam2", 1.0, 0.8)
    f.lego(box(LOCK_A[0] - 2.4, Z_LOCKBEAM[0], LOCK_A[0] + 2.4, Z_PLATE[1]), "pin", 1.0, 0.7)
    f.lego(box(-2.4, AX_C[0], 2.4, AX_C[1]), "axle8", 1.0, 0.7)
    f.lego(box(-BUSH_R, Z_HB[0], BUSH_R, Z_HB[1]), "half_bush", 1.0, 0.7)
    f.lego(box(-3.6, Z_BM[0], 3.6, Z_BM[1]), "beam5", 1.0, 0.8)
    f.lego(box(-27.6, Z_FR[0], 27.6, Z_FR[1]), "frame5x7", 0.55, 0.8)
    f.lego(box(-BUSH_R, Z_SBUSH[0], BUSH_R, Z_SBUSH[1]), "bush", 1.0, 0.7)
    f.printed(box(-24 - 5.05, Z_RING[0], 24 + 5.05, Z_RING[1]), 0.85)
    f.lego(box(-TIP[ZA], Z_GEAR[0], TIP[ZA], Z_GEAR[1]), "gear20", 1.0, 0.8)
    f.lego(box(D - TIP[ZB], Z_GEAR[0], D + TIP[ZB], Z_GEAR[1]), "gear12", 1.0, 0.8)
    f.lego(box(D - 2.4, AX_B[0], D + 2.4, AX_B[1]), "axle2", 1.0, 0.7)
    f.lego(box(-3.6, Z_ARM[0], HANDLE_R + 3.6, Z_ARM[1]), "beam7", 1.0, 0.8)
    f.lego(box(HANDLE_R - 2.4, Z_ARM[0], HANDLE_R + 2.4, Z_ARM[1] + 16.2), "pin3", 1.0, 0.7)
    f.lego(box(-BUSH_R, Z_FB[0], BUSH_R, Z_FB[1]), "bush", 1.0, 0.7)
    f.lego(box(LOCK_C[0] - 2.4, AX_LC[0], LOCK_C[0] + 2.4, AX_LC[1]), "axle4", 1.0, 0.7)


def draw():
    out = []
    f = Fig(900, 600)
    f.text(20, 32, "505 두 가지로 쓰기 — 팔 D 를 60° 돌렸을 때(빨간 호 = 팔이 돈 각)", "h", "start", px=True)
    for k, mode in enumerate(("A", "C")):
        sp = speeds(mode)
        f.at(200 + 400 * k, 260, 3.4)
        _front(f, mode, 60.0, plate=False, holder=False)
        s, p, r = angles(mode, 60.0)
        for ang in (90.0, 210.0, 330.0):
            pt = rot(Point(23.0 * math.cos(math.radians(ang)), 23.0 * math.sin(math.radians(ang))), r)
            f.path(pt.buffer(1.3, 16), "#facc15", "#854d0e", 0.8)
        f.line(0, 0, 9 * math.cos(math.radians(s)), 9 * math.sin(math.radians(s)), "arr")
        f.arc_arrow(0, 0, 54, 0, 60)
        if mode == "A":
            f.text(0, -40, "A 를 잠금 → 고리 C 가 돌아요", "t")
            f.text(0, -46, f"팔 60° → C {r - 180 / ZC:+.1f}° (= {sp['C']:.3f} × 60°), A 0°", "s")
        else:
            f.text(0, -40, "C 를 잠금 → 가운데 A 가 돌아요", "t")
            f.text(0, -46, f"팔 60° → A {s:+.0f}° (= {sp['A']:.1f} × 60°), C 0°", "s")
    f.at(200, 260, 3.4)
    f.label(-6, 6, -50, 40, "A 가운데 기어(20이)", "start")
    f.label(8 + 4, 14 + 4, 18, 50, "B 작은 기어(12이) — 팔 D 에 달림", "start")
    f.label(-20, -12, -50, -30, "C 고리(공용 905)", "start")
    a, c = speeds("A"), speeds("C")
    notes(f, 520, [f"식: (C − D) × 44 = −(A − D) × 20. A 를 잡으면 C = (1 + 20/44) × D = {a['C']:.4f} × D, C 를 잡으면 A = (1 + 44/20) × D = {c['A']:.1f} × D.",
                   f"B(세계 기준)는 A 를 잡으면 {a['B']:+.3f} × D, C 를 잡으면 {c['B']:+.3f} × D 로 돌아요.",
                   "노란 점 = 고리 표시, 빨간 줄 = A 표시. 같은 팔 60° 인데 도는 쪽이 달라요."], x=20)
    out.append(f.save("505-parts.svg", "505 내접·외접 유성 기어 두 가지 쓰기"))

    f = Fig(980, 800)
    f.text(20, 32, "505 조립 — 왼쪽: 앞에서 본 모습(뒤판 윗변 구멍 번호), 오른쪽: 위에서 내려다본 모습(아래가 뒤판)", "h", "start", px=True)
    f.at(240, 320, 3.6)
    _front(f, "A", 0.0)
    hole_numbers(f, PLATE_HOLES, dy=6.5)
    for (x, _), sname in (((0, 0), "6번"), (LOCK_A, "7번"), (LOCK_C, "9번")):
        hole_tag(f, x, 0, sname, dy=-44)
        f.line(x, -2.6, x, -40, "lead")
    f.label(HANDLE_R, 2.4, 40, 40, "팔 손잡이(3칸 핀)", "middle")
    f.label(-24, 16, -24, 46, "고리 귀 + 뒤 틀 모서리: 핀 4개", "middle")
    f.text(0, -59, "뒤판: 7×11 틀(긴 변이 아래로 세움, 점선)", "s")
    f.at(705, 300, 3.4)
    _top(f)
    f.label(4, (Z_LOCKBEAM[0] + Z_LOCKBEAM[1]) / 2, -18, -32, "A 잠금: 2칸 빔 + 핀(7번)", "middle")
    f.label(LOCK_C[0] + 2.4, 2, 54, -14, "C 잠금 축(9번)", "start")
    f.label(-27.6, (Z_FR[0] + Z_FR[1]) / 2, -46, 10, "5×7 틀(뒤)", "end")
    f.label(-3.6, (Z_BM[0] + Z_BM[1]) / 2, -46, -2, "5칸 빔", "end")
    f.label(-29, (Z_RING[0] + Z_RING[1]) / 2, -46, 22, "고리 C(앞)", "end")
    f.label(-TIP[ZA], (Z_GEAR[0] + Z_GEAR[1]) / 2, -46, 34, "A(20이)", "end")
    f.label(-3.6, (Z_ARM[0] + Z_ARM[1]) / 2, -46, 46, "팔 D(7칸 빔)", "end")
    f.label(D + TIP[ZB], (Z_GEAR[0] + Z_GEAR[1]) / 2, 54, 22, "B(12이)", "start")
    f.text(34, -24, "뒤판", "s")
    f.text(30, 66, "↑ 앞", "s")
    y = notes(f, 560, ["고리 묶음은 이번에는 고리가 앞, 5×7 틀과 5칸 빔이 뒤예요. 팔과 B 가 앞에서 고리 속으로 들어가요.",
                       "B 뒷면(20.6)은 고리 뒤 틀 앞면(20.0)보다 0.6 mm 앞이라 돌아가는 틀에 닿지 않아요. B 축(2칸)은 팔 앞면 ~ B 뒷면에 꼭 맞아요.",
                       "C 잠금 축은 고리 묶음의 틀이 반듯할 때(긴 변이 가로) 틀 짧은 변 가운데 구멍에 들어가요. 풀 때는 8 mm 이상 뒤로 빼요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "905 고리 기어(공용)", "1개", ring_plan())])
    out.append(f.save("505-assembly.svg", "505 내접·외접 유성 기어 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    a, c = speeds("A"), speeds("C")
    ovA = mesh_scan("A")
    ovC = mesh_scan("C")
    # 팔 한 바퀴 동안 쌓인 각을 식과 견줌
    cs = np.linspace(0, 360, 181)
    ring_turn = np.array([angles("A", v)[2] for v in cs])
    sun_turn = np.array([angles("C", v)[0] for v in cs])
    dC = (ring_turn[-1] - ring_turn[0]) / 360
    dA = (sun_turn[-1] - sun_turn[0]) / 360
    # 윌리스 식이 늘 맞는지(모든 자리)
    err = 0.0
    for mode in ("A", "C"):
        for v in cs:
            s, p, r = angles(mode, v)
            err = max(err, abs((r - 180 / ZC - v) * ZC + (s - v) * ZA))
    sweep = ringset_sweep()
    arm_sweep = HANDLE_R + 3.6
    gap_b = Z_GEAR[0] - Z_FR[1]
    lockc_ring = LOCK_C[0]          # 잠금 축은 틀 층까지만(고리 층에 안 들어감)
    lockc_in = AX_LC[1] <= Z_FR[1] + 1e-9 and AX_LC[1] > Z_FR[0]
    lockc_b = Z_GEAR[0] - AX_LC[1]          # 위에서 보면 B 이끝(23)이 축 자리(21.6~)와 겹치지만 깊이가 다르다
    ring_stop = CM.RG_M * ZC / 2 + CM.RG_DED < math.hypot(*LOCK_C) < CM.RG_M * ZC / 2 + CM.RG_DED + CM.RG_WALL   # 축 가운데가 고리 테(살) 위
    locka_sweep = 11.6 < math.hypot(*LOCK_C) - 2.4
    arm_ring = Z_ARM[0] - Z_RING[1]
    return [
        ("이 수 조건 C = A + 2B, 축 사이 2칸", ZC == ZA + 2 * ZB and D == 16, f"{ZC} = {ZA} + 2 × {ZB}, 팔의 B 구멍 = 3번(16 mm)"),
        ("A 잠금: 팔 한 바퀴에 고리 바퀴 수 = 식", abs(dC - (1 + ZA / ZC)) < 1e-9, f"{dC:.4f}바퀴 = 1 + 20/44 (책 1.4)"),
        ("C 잠금: 팔 한 바퀴에 A 바퀴 수 = 식", abs(dA - (1 + ZC / ZA)) < 1e-9, f"{dA:.4f}바퀴 = 1 + 44/20 (책 3.5)"),
        ("윌리스 식 (C − D)·44 = −(A − D)·20 (모든 자리)", err < 1e-9, f"어긋남 최대 {err:.1e}"),
        ("도는 쪽: 두 경우 모두 팔과 같은 쪽", a["C"] > 0 and c["A"] > 0, f"A 잠금 C {a['C']:+.3f}, C 잠금 A {c['A']:+.2f}; B 는 {a['B']:+.3f} / {c['B']:+.3f}"),
        ("A 잠금: B↔A · B↔C 겹침 0(팔 한 바퀴)", ovA[0] < 0.02 and ovA[2] < 0.02, f"{ovA[0]:.4f} / {ovA[2]:.4f} mm², 틈 {ovA[1]:.3f} / {ovA[3]:.3f}"),
        ("C 잠금: B↔A · B↔C 겹침 0(팔 한 바퀴)", ovC[0] < 0.02 and ovC[2] < 0.02, f"{ovC[0]:.4f} / {ovC[2]:.4f} mm², 틈 {ovC[1]:.3f} / {ovC[3]:.3f}"),
        ("B 뒷면 ↔ 고리 뒤 틀 틈", gap_b >= 0.5, f"{gap_b:.1f} mm"),
        ("팔 ↔ 고리 앞면 틈", arm_ring >= 0.5, f"{arm_ring:.1f} mm(팔이 도는 반지름 {arm_sweep:.1f}, 앞에는 아무것도 없음)"),
        ("C 잠금 축: 틀 구멍까지만, B 와 안 닿음", lockc_in and lockc_b >= 0.5 and ring_stop,
         f"축 앞 끝 z {AX_LC[1]:.1f}(틀 {Z_FR[0]:.1f}~{Z_FR[1]:.1f}) — 바로 앞이 고리 살이라 더 들어가지 않음, B 뒷면까지 {lockc_b:.1f} mm"),
        ("잠금 자리가 레고 구멍 위", LOCK_A[0] % 8 == 0 and LOCK_C[0] % 8 == 0, "A 잠금 = 윗변 7번(2칸 빔 둥근 구멍 8 mm), C 잠금 = 9번 = 5×7 틀 짧은 변 가운데(24 mm)"),
        ("A 잠금 빔이 C 잠금 축에 안 닿음", locka_sweep, f"2칸 빔 도는 반지름 11.6 < {math.hypot(*LOCK_C) - 2.4:.1f}"),
        ("고리 묶음이 돌 때 바닥에 안 닿음", 51.6 - sweep >= 5, f"반지름 {sweep:.1f}, 남는 거리 {51.6 - sweep:.1f} mm"),
        ("축 길이", AX_C[1] - AX_C[0] <= 64 + 1e-9 and abs(AX_B[1] - AX_B[0] - 16) < 1e-9 and AX_LC[1] - AX_LC[0] <= 32 + 1e-9,
         f"가운데 {AX_C[1] - AX_C[0]:.1f} ≤ 64, B 축 16, C 잠금 {AX_LC[1] - AX_LC[0]:.1f} ≤ 32"),
    ]
