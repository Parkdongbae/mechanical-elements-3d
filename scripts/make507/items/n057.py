# 057 내접 기어 이중 구동(유성 기어) — 손잡이 축 하나에서 띠 두 줄이 나간다. 열린 띠는 고리 기어(배럴)를 같은 쪽으로, 엇걸린 띠는 가운데 기어를
# 반대쪽으로 돌린다. 둘 사이에 낀 유성 기어(피니언)는 제자리에서 돌면서 한가운데 둘레로도 돈다(팔이 돈다).
# 설계표: docs/mm507-sheets/057.md (고리 48 · 가운데 24 · 피니언 12, 고리 +0.333, 가운데 −0.892, 팔 −0.075 × 손잡이).
# 먼저 따져 봄: 이 수 조건 고리 = 가운데 + 2 × 유성 → 공용 905(44) = 20 + 2 × 12. 유성 둘(64/2 = 32 정수)을 팔(5칸 빔) 양 끝에.
#   905 고리는 바깥에 귀가 있어 띠를 바로 감을 수 없다 → 고리 묶음(905 + 5×7 틀 + 5칸 빔) 앞에 공용 901 큰 도르래를 핀 2개로 달아 띠를 건다.
#   가운데 기어의 띠는 뒤판 뒤로 나온 가운데 축 끝의 901 작은 도르래에 건다. 손잡이 축은 고리 묶음이 도는 범위(반지름 33.9) 밖인 윗변 11번.
#   띠: 상자 노랑 고무줄(Ø33) 두 개.
# 새로 뽑는 부품은 없다(공용 905 하나, 901 큰 도르래 둘, 작은 도르래 둘).
# 좌표: 앞에서 본 x(오른쪽 +), y(위 +), 가운데 축 (0, 0) = 뒤판 윗변 6번. 깊이 z: 뒤판 앞면 0, 앞쪽 +.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 57
NAME = "내접 기어 이중 구동(유성 기어)"

ZR, ZS, ZP = CM.RG_Z, 20, 12
D = (ZS + ZP) / 2                    # 16
DRIVE = (40.0, 0.0)                  # 손잡이 축 = 윗변 11번
PLATE_HOLES = [(-40 + 8 * i, 0.0) for i in range(11)]
TIP = {12: 7.0, 20: 11.0, 28: 15.0, 36: 19.0}
BUSH_R = 3.6
RG = {"small": CM.PUL_R["small"] - CM.PUL_DEPTH, "big": CM.PUL_R["big"] - CM.PUL_DEPTH}   # 띠가 앉는 홈 바닥 반지름
R_RING_P, R_DRIVE_F = RG["big"], RG["small"]     # 앞(열린 띠): 고리 쪽 큰 도르래 · 손잡이 쪽 작은 도르래
R_SUN_P, R_DRIVE_B = RG["small"], RG["big"]      # 뒤(엇걸린 띠): 가운데 쪽 작은 도르래 · 손잡이 쪽 큰 도르래
BAND = math.pi * 33.0                # 노랑 고무줄 둘레(늘이지 않았을 때)

Z_PLATE = (-T, 0.0)
Z_BHB = (-T - 4.0, -T)               # 뒤판 뒤 반 부시
Z_BPUL = (Z_BHB[0] - T, Z_BHB[0])    # 뒤 도르래(가운데 작은 것, 손잡이 큰 것)
Z_ARM = (0.4, 0.4 + T)               # 팔(5칸 빔)
Z_GEAR = (Z_ARM[1] + 0.4, Z_ARM[1] + 0.4 + T)   # 가운데 · 유성 (8.6 ~ 16.4)
Z_RING = (Z_GEAR[0] + 0.6, Z_GEAR[0] + 0.6 + T) # 고리 (9.2 ~ 17.0)
Z_FR = (Z_RING[1], Z_RING[1] + T)
Z_BM = (Z_FR[1], Z_FR[1] + T)
Z_SBUSH = (Z_GEAR[1], Z_GEAR[1] + 8.0)
Z_FPUL = (Z_BM[1], Z_BM[1] + T)      # 고리 묶음 앞 큰 도르래
Z_DSP = (0.0, 32.0)                  # 손잡이 축 부시 4개
Z_DPUL = (Z_DSP[1], Z_DSP[1] + T)    # 손잡이 축 앞 작은 도르래
Z_HANDLE = (Z_DPUL[1], Z_DPUL[1] + T)
AX_C = (Z_BPUL[0] - 3.8, Z_BM[1])    # 가운데 축 7칸(56): 앞 끝이 고리 묶음 빔 앞면에서 멈춤(도르래 십자 구멍에 안 들어감)
AX_D = (Z_BPUL[0] - 4.8, Z_HANDLE[1])  # 손잡이 축 9칸(72)
AX_P = (Z_ARM[0], Z_GEAR[1])         # 유성 축 2칸(16)


def speeds(w=1.0):
    """손잡이 w → 고리·가운데(띠), 팔(윌리스 식), 유성(세계)"""
    kr = w * R_DRIVE_F / R_RING_P            # 열린 띠: 같은 쪽
    ks = -w * R_DRIVE_B / R_SUN_P            # 엇걸린 띠: 반대쪽
    kc = (ZS * ks + ZR * kr) / (ZS + ZR)
    kp = kc - (ZS / ZP) * (ks - kc)
    return dict(H=w, R=kr, S=ks, C=kc, P=kp)


def angles(th):
    sp = speeds()
    s = sp["S"] * th
    r = 180.0 / ZR + sp["R"] * th
    c = sp["C"] * th
    p = 15.0 + c - (ZS / ZP) * (s - c)
    return s, r, c, p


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


def band_len(r1, r2, d, crossed):
    if crossed:
        a = math.asin((r1 + r2) / d)
        return 2 * math.sqrt(d * d - (r1 + r2) ** 2) + (r1 + r2) * (math.pi + 2 * a)
    a = math.asin(abs(r2 - r1) / d)
    return 2 * math.sqrt(d * d - (r2 - r1) ** 2) + math.pi * (r1 + r2) + 2 * abs(r2 - r1) * a


def band_lines(c1, r1, c2, r2, crossed):
    """두 바퀴에 거는 띠의 곧은 두 가닥(끝점 쌍 둘)"""
    (x1, y1), (x2, y2) = c1, c2
    d = math.hypot(x2 - x1, y2 - y1)
    base = math.atan2(y2 - y1, x2 - x1)
    out = []
    for sgn in (1, -1):
        if crossed:
            a = math.acos((r1 + r2) / d)
            t1 = base + sgn * a
            t2 = t1 + math.pi
        else:
            a = math.acos((r1 - r2) / d)
            t1 = base + sgn * a
            t2 = t1
        out.append(((x1 + r1 * math.cos(t1), y1 + r1 * math.sin(t1)), (x2 + r2 * math.cos(t2), y2 + r2 * math.sin(t2))))
    return out


@lru_cache(None)
def mesh_scan(n=180):
    sun, pl, ring = CM.pinion(ZS), CM.pinion(ZP), ring_plan()
    ov_s = ov_r = 0.0
    d_s = d_r = 9e9
    sp = speeds()
    th_end = 360.0 / abs(sp["C"])    # 팔이 한 바퀴 도는 동안
    for i in range(n + 1):
        th = th_end * i / n
        s, r, c, p = angles(th)
        S = affinity.rotate(sun, s, origin=(0, 0))
        R = affinity.rotate(ring, r, origin=(0, 0))
        for k in (0, 1):
            a = math.radians(c + 180 * k)
            Pg = affinity.translate(affinity.rotate(pl, p, origin=(0, 0)), D * math.cos(a), D * math.sin(a))
            ov_s, d_s = max(ov_s, Pg.intersection(S).area), min(d_s, Pg.distance(S))
            ov_r, d_r = max(ov_r, Pg.intersection(R).area), min(d_r, Pg.distance(R))
    return ov_s, d_s, ov_r, d_r


PARTS = []

_s = speeds()
GUIDE = dict(
    principle="손잡이 축에서 띠 두 줄이 나가요. 앞의 열린 띠는 고리(배럴)를 손잡이와 같은 쪽으로, 뒤의 엇걸린(8자) 띠는 가운데 기어를 반대쪽으로 돌려요. "
              "두 기어 사이에 낀 유성 기어는 한쪽에서는 이쪽으로, 다른 쪽에서는 저쪽으로 밀려서 제자리에서 돌고, 두 기어가 미는 빠르기가 다른 만큼 팔이 한가운데 둘레를 천천히 돌아요. "
              f"손잡이 1바퀴: 고리 {_s['R']:+.2f}, 가운데 {_s['S']:+.2f}, 팔 {_s['C']:+.2f}바퀴.",
    lego=[("frame7x11", 1, "뒤판(긴 변이 아래로 세움)"), ("frame5x7", 1, "고리 앞에 대는 틀"), ("beam5", 2, "고리 한가운데를 받는 빔 · 팔"),
          ("pin", 8, "고리 4 · 빔 2 · 큰 도르래 2"), ("axle7", 1, "가운데 축"), ("axle9", 1, "손잡이 축"), ("axle2", 2, "유성 축"),
          ("gear20", 1, "가운데 기어"), ("gear12", 3, "유성 기어 2 · 손잡이 1"), ("bush", 5, "가운데 1 · 손잡이 축 4"), ("half_bush", 2),
          ("band_yellow", 2, "열린 띠 · 엇걸린 띠")],
    steps=[
        "고리 묶음: 공용 905 고리 기어 앞에 5×7 틀(검정)을 대고 귀 구멍 네 개와 틀 네 모서리를 핀(검정) 4개로 이어요. 틀 긴 변 가운데 구멍(4번) 위·아래에 5칸 빔(자홍)을 세로로 대고 핀 2개로 꽂아요. "
        "빔 앞에 공용 901 큰 도르래를 대고, 도르래의 위·아래 핀 구멍을 빔 2번·4번 구멍에 핀 2개로 꽂아요(도르래 가운데 십자 구멍은 비워 둬요).",
        "팔: 다른 5칸 빔(자홍)의 1번·5번 구멍에 2칸 축(빨강)을 앞으로 꽂고 12이 기어(유성 기어)를 하나씩 끼워요. 축 앞 끝이 기어 앞면에서 멈춰요.",
        "뒤판: 7×11 틀(자홍)을 긴 변이 아래로 세워요(윗변 왼쪽부터 1~11번). 7칸 축(노랑)에 뒤에서부터 901 작은 도르래 → 반 부시 → 뒤판 윗변 6번 → 팔(3번 구멍, 유성 기어가 앞) → 20이 기어(가운데) → 부시 → 고리 묶음(빔 3번 구멍, 고리가 뒤판 쪽) 순서로 꿰어요. "
        "축 앞 끝은 빔 앞면에서 멈춰야 해요(큰 도르래 십자 구멍에 들어가면 고리와 가운데가 함께 돌아 버려요).",
        "손잡이 축: 9칸 축(연회색)을 뒤에서부터 901 큰 도르래 → 반 부시 → 윗변 11번 → 부시 4개 → 901 작은 도르래 → 12이 기어(손잡이) 순으로 끼워요.",
        "노랑 고무줄 하나를 앞의 두 도르래(손잡이 작은 것 ↔ 고리 큰 것)에 그대로 걸고(열린 띠), 다른 하나를 뒤의 두 도르래(손잡이 큰 것 ↔ 가운데 작은 것)에 8자로 꼬아 걸어요(엇걸린 띠). "
        "손잡이를 돌리며 고리·가운데·팔이 어느 쪽으로 도는지 봐요.",
    ],
    ask=[f"손잡이를 5바퀴 돌리면 팔은 몇 바퀴, 어느 쪽으로 돌까요? (약 {5 * _s['C']:+.1f}바퀴)",
         "뒤의 손잡이 쪽 큰 도르래를 작은 도르래로 바꾸면(가운데가 손잡이와 같은 빠르기로 반대로) 팔은 어떻게 될까요? 왜 거의 멈출까요?"],
    note="새로 뽑을 부품은 없어요. 공용 905 고리 기어 1개, 901 큰 도르래 2개, 901 작은 도르래 2개를 뽑아요(모두 눕혀서, 지지대 없이).",
    common=["905", "901"],
    simplify=[f"책은 고리 48 · 가운데 24 · 피니언 12 이에요. 공용 고리(44)와 상자 기어로 44 = 20 + 2 × 12 로 했어요. 팔은 손잡이의 {_s['C']:+.2f}배(책 −0.075배)예요.",
              "책은 띠가 고리 바깥 테를 바로 감아요. 공용 고리는 바깥에 귀가 있어서 고리 묶음 앞에 901 큰 도르래를 달아 띠를 걸었어요. 가운데 쪽 띠는 뒤판 뒤로 나온 가운데 축 끝 도르래에 걸어요.",
              "책의 피니언은 하나지만 팔(5칸 빔) 양 끝에 유성 기어를 둘 달았어요(무게가 고르고 잘 물려요). 책에 없는 팔·받침은 기어 뒤에 숨겼어요.",
              "책은 납작한 띠와 둥근 끈이에요. 상자 노랑 고무줄(Ø33)을 늘여 걸어요(열린 띠 약 1.4배, 엇걸린 띠 약 1.5배)."],
)

from shapely import affinity  # noqa: E402


# ═════════════ 그림 ═════════════
def _belt(f, c1, r1, c2, r2, crossed, color, dash=None):
    for (a, b) in band_lines(c1, r1, c2, r2, crossed):
        f.line(a[0], a[1], b[0], b[1], "lead", extra=f' style="stroke:{color};stroke-width:2.6{";stroke-dasharray:" + dash if dash else ""}"')
    for c, r in ((c1, r1), (c2, r2)):
        f.path(Point(*c).buffer(r, 64).exterior.buffer(0.01), "none", color, 2.2, dash=dash)


def _front(f, th, plate=True, holder=True):
    s, r, c, p = angles(th)
    if plate:
        f.lego(frame(11, 7, -40, -48)[0], "frame7x11", 0.25, 0.8, dash="4 2")
    rg, fr, bm = ringset_parts(r - 180.0 / ZR)
    f.lego(rot(beam(5, -16, 0, 0)[0], c, 0, 0), "beam5", 0.45, 0.9, dash="3 2")
    f.printed(rot(ring_plan(), r), 0.95)
    f.lego(rot(CM.pinion(ZS).difference(P.cross_hole(0, 0, 4.8, 1.8)), s, 0, 0), "gear20", 1.0, 0.8)
    for k in (0, 1):
        a = math.radians(c + 180 * k)
        x, y = D * math.cos(a), D * math.sin(a)
        f.lego(mv(rot(CM.pinion(ZP).difference(P.cross_hole(0, 0, 4.8, 1.8)), p, 0, 0), x, y), "gear12", 1.0, 0.8)
        f.axle(x, y, p, key="axle2")
    if not holder:
        return
    f.lego(fr, "frame5x7", 0.45, 0.9)
    f.lego(bm, "beam5", 0.6, 0.9)
    for x, y in CM.RG_EARS + [(0, -16), (0, 16)]:
        X, Y = rot(Point(x, y), r - 180.0 / ZR).coords[0]
        f.pin(X, Y)
    f.printed(rot(CM.pulley_plan("big"), r, 0, 0), 0.8, "hp2")
    f.printed(mv(CM.pulley_plan("small"), *DRIVE), 0.9, "hp2")
    _belt(f, DRIVE, R_DRIVE_F, (0, 0), R_RING_P, False, "#ca8a04")
    _belt(f, DRIVE, R_DRIVE_B, (0, 0), R_SUN_P, True, "#a16207", dash="5 3")
    f.axle(*DRIVE, 0, key="axle9")


def _top(f):
    f.lego(box(-43.6, Z_PLATE[0], 43.6, Z_PLATE[1]), "frame7x11", 0.9, 0.8)
    f.lego(box(-2.4, AX_C[0], 2.4, AX_C[1]), "axle7", 1.0, 0.7)
    f.lego(box(-BUSH_R, Z_BHB[0], BUSH_R, Z_BHB[1]), "half_bush", 1.0, 0.7)
    f.printed(box(-CM.PUL_R["small"], Z_BPUL[0], CM.PUL_R["small"], Z_BPUL[1]), 1.0, "hp2")
    f.lego(box(-19.6, Z_ARM[0], 19.6, Z_ARM[1]), "beam5", 1.0, 0.8)
    for x in (-D, D):
        f.lego(box(x - 2.4, AX_P[0], x + 2.4, AX_P[1]), "axle2", 1.0, 0.7)
        f.lego(box(x - TIP[ZP], Z_GEAR[0], x + TIP[ZP], Z_GEAR[1]), "gear12", 1.0, 0.8)
    f.lego(box(-TIP[ZS], Z_GEAR[0], TIP[ZS], Z_GEAR[1]), "gear20", 1.0, 0.8)
    f.printed(box(-24 - 5.05, Z_RING[0], 24 + 5.05, Z_RING[1]), 0.55)
    f.lego(box(-BUSH_R, Z_SBUSH[0], BUSH_R, Z_SBUSH[1]), "bush", 1.0, 0.7)
    f.lego(box(-27.6, Z_FR[0], 27.6, Z_FR[1]), "frame5x7", 0.55, 0.8)
    f.lego(box(-3.6, Z_BM[0], 3.6, Z_BM[1]), "beam5", 1.0, 0.8)
    f.printed(box(-CM.PUL_R["big"], Z_FPUL[0], CM.PUL_R["big"], Z_FPUL[1]), 1.0, "hp2")
    x = DRIVE[0]
    f.lego(box(x - 2.4, AX_D[0], x + 2.4, AX_D[1]), "axle9", 1.0, 0.7)
    f.printed(box(x - CM.PUL_R["big"], Z_BPUL[0], x + CM.PUL_R["big"], Z_BPUL[1]), 1.0, "hp2")
    f.lego(box(x - BUSH_R, Z_BHB[0], x + BUSH_R, Z_BHB[1]), "half_bush", 1.0, 0.7)
    for k in range(4):
        f.lego(box(x - BUSH_R, Z_DSP[0] + 8 * k, x + BUSH_R, Z_DSP[0] + 8 * k + 8), "bush", 1.0, 0.7)
    f.printed(box(x - CM.PUL_R["small"], Z_DPUL[0], x + CM.PUL_R["small"], Z_DPUL[1]), 1.0, "hp2")
    f.lego(box(x - TIP[12], Z_HANDLE[0], x + TIP[12], Z_HANDLE[1]), "gear12", 1.0, 0.8)
    zf = (Z_FPUL[0] + Z_FPUL[1]) / 2
    zb = (Z_BPUL[0] + Z_BPUL[1]) / 2
    f.line(R_RING_P, zf, x - R_DRIVE_F, zf, "lead", extra=' style="stroke:#ca8a04;stroke-width:2.6"')
    f.line(R_SUN_P, zb, x - R_DRIVE_B, zb, "lead", extra=' style="stroke:#a16207;stroke-width:2.6;stroke-dasharray:5 3"')


def draw():
    out = []
    sp = speeds()
    ov_s, d_s, ov_r, d_r = mesh_scan()
    f = Fig(900, 600)
    f.text(20, 32, "057 맞물림 — 고리(배럴)와 가운데가 띠로 서로 반대로 돌면 유성 기어와 팔이 돈다", "h", "start", px=True)
    for k, th in enumerate((0.0, 120.0)):
        f.at(200 + 400 * k, 260, 3.6)
        _front(f, th, plate=False, holder=False)
        s, r, c, p = angles(th)
        for ang in (90.0, 210.0, 330.0):
            pt = rot(Point(23.0 * math.cos(math.radians(ang)), 23.0 * math.sin(math.radians(ang))), r)
            f.path(pt.buffer(1.3, 16), "#facc15", "#854d0e", 0.8)
        f.line(0, 0, 9 * math.cos(math.radians(s)), 9 * math.sin(math.radians(s)), "arr")
        f.text(0, -42, f"손잡이 {th:.0f}° → 고리 {r - 180 / ZR + 0.0:+.0f}°, 가운데 {s + 0.0:+.0f}°, 팔 {c + 0.0:+.1f}°", "t")
    f.at(200, 260, 3.6)
    f.arc_arrow(0, 0, 36, 60, 120)
    f.arc_arrow(0, 0, 13, 60, -20)
    f.label(-5, 7, -48, 36, "가운데 기어(20이) — 엇걸린 띠", "start")
    f.label(D + 4, 5, 26, 36, "유성 기어(12이) 둘 — 팔에 달림", "start")
    f.label(-20, -14, -48, -32, "고리(공용 905) — 열린 띠", "start")
    notes(f, 500, [f"띠: 고리 = 손잡이 × {R_DRIVE_F:.1f}/{R_RING_P:.1f} = {sp['R']:+.3f}(같은 쪽), 가운데 = −손잡이 × {R_DRIVE_B:.1f}/{R_SUN_P:.1f} = {sp['S']:+.3f}(반대쪽). 숫자는 도르래 홈 바닥 반지름.",
                   f"팔(윌리스 식) = (20 × 가운데 + 44 × 고리) ÷ 64 = {sp['C']:+.3f}, 유성 기어(세계) = {sp['P']:+.3f} × 손잡이.",
                   f"계산(팔 한 바퀴, 유성 둘): 가운데↔유성 겹침 최대 {ov_s:.4f} mm², 유성↔고리 겹침 최대 {ov_r:.4f} mm²."], x=20)
    out.append(f.save("057-parts.svg", "057 내접 기어 이중 구동 맞물림 그림"))

    f = Fig(1060, 820)
    f.text(20, 32, "057 조립 — 왼쪽: 앞에서 본 모습(실선 띠 = 앞의 열린 띠, 점선 = 뒤판 뒤 엇걸린 띠), 오른쪽: 위에서 내려다본 모습", "h", "start", px=True)
    f.at(250, 310, 3.6)
    _front(f, 0.0)
    hole_numbers(f, PLATE_HOLES, dy=6.5)
    for x, sname in ((0, "6번"), (DRIVE[0], "11번")):
        hole_tag(f, x, 0, sname, dy=-44)
        f.line(x, -2.6, x, -40, "lead")
    f.label(-24, 16, -24, 48, "고리 귀 + 틀 모서리: 핀 4개", "middle")
    f.label(4, 12, 14, 44, "901 큰 도르래(빔 2·4번에 핀)", "start")
    f.text(0, -59, "뒤판: 7×11 틀(긴 변이 아래로 세움, 점선) · 팔(5칸 빔)은 고리 뒤", "s")
    f.at(760, 330, 3.4)
    _top(f)
    f.label(-19.6, (Z_ARM[0] + Z_ARM[1]) / 2, -46, 2, "팔(5칸 빔)", "end")
    f.label(-TIP[ZP] - D, (Z_GEAR[0] + Z_GEAR[1]) / 2, -46, 14, "유성 기어", "end")
    f.label(-29, (Z_RING[0] + Z_RING[1]) / 2, -46, 26, "고리(뒤)", "end")
    f.label(-27.6, (Z_FR[0] + Z_FR[1]) / 2, -46, 38, "5×7 틀", "end")
    f.label(-CM.PUL_R["big"], (Z_FPUL[0] + Z_FPUL[1]) / 2, -46, 50, "901 큰 도르래", "end")
    f.label(-CM.PUL_R["small"], (Z_BPUL[0] + Z_BPUL[1]) / 2, -46, -30, "901 작은 도르래(가운데 축)", "end")
    f.label(DRIVE[0] + 3.6, 16, 58, 16, "손잡이 축", "start")
    f.label(DRIVE[0] + TIP[12], (Z_HANDLE[0] + Z_HANDLE[1]) / 2, 58, 50, "손잡이(12이)", "start")
    f.label(DRIVE[0] + CM.PUL_R["big"], (Z_BPUL[0] + Z_BPUL[1]) / 2, 60, -30, "901 큰 도르래", "start")
    f.text(0, -40, "뒤판 뒤: 엇걸린 띠", "s")
    f.text(20, 70, "↑ 앞: 열린 띠", "s")
    y = notes(f, 580, [f"열린 띠: 손잡이 작은 도르래 ↔ 고리 큰 도르래, 축 사이 40 mm, 띠 길이 {band_len(R_DRIVE_F, R_RING_P, 40, False):.0f} mm(고무줄 {BAND:.0f} mm 를 {band_len(R_DRIVE_F, R_RING_P, 40, False) / BAND:.2f}배로 늘임).",
                       f"엇걸린 띠: 손잡이 큰 도르래 ↔ 가운데 작은 도르래(8자), 띠 길이 {band_len(R_DRIVE_B, R_SUN_P, 40, True):.0f} mm({band_len(R_DRIVE_B, R_SUN_P, 40, True) / BAND:.2f}배).",
                       f"손잡이 축(11번, 가운데에서 40 mm)은 고리 묶음이 도는 반지름 {ringset_sweep():.1f} mm 밖이라 닿지 않아요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "905 고리 기어(공용)", "1개", ring_plan()), ("print", "901 큰 도르래(공용)", "2개", CM.pulley_plan("big")),
             ("print", "901 작은 도르래(공용)", "2개", CM.pulley_plan("small"))])
    out.append(f.save("057-assembly.svg", "057 내접 기어 이중 구동 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    sp = speeds()
    ov_s, d_s, ov_r, d_r = mesh_scan()
    th = np.linspace(0, 3600, 401)
    st = np.array([angles(v) for v in th])
    err = float(np.max(np.abs((st[:, 1] - 180 / ZR - st[:, 2]) * ZR + (st[:, 0] - st[:, 2]) * ZS)))
    rate_c = float((st[-1, 2] - st[0, 2]) / (th[-1] - th[0]))
    L_open = band_len(R_DRIVE_F, R_RING_P, 40, False)
    L_cross = band_len(R_DRIVE_B, R_SUN_P, 40, True)
    sweep = ringset_sweep()
    drive_gap = DRIVE[0] - BUSH_R - sweep
    pul_gap = DRIVE[0] - CM.PUL_R["big"] - CM.PUL_R["small"]
    axle_stop = Z_FPUL[0] - AX_C[1]
    gap_front = Z_FR[0] - Z_GEAR[1]
    arm_ring = Z_RING[0] - Z_ARM[1]
    groove_off = abs((Z_FPUL[0] + Z_FPUL[1]) / 2 - (Z_DPUL[0] + Z_DPUL[1]) / 2)
    alt = speeds()
    kc_same = (ZS * (-1.0) + ZR * sp["R"]) / (ZS + ZR)   # 뒤 도르래를 같은 크기로 하면
    return [
        ("이 수 조건 고리 = 가운데 + 2 × 유성", ZR == ZS + 2 * ZP, f"{ZR} = {ZS} + 2 × {ZP}, 팔 구멍 1·5번(±16 mm)"),
        ("유성 둘을 고르게 놓을 수 있음", (ZS + ZR) % 2 == 0, f"(20 + 44) ÷ 2 = 32"),
        ("띠로 고리와 가운데가 서로 반대", sp["R"] > 0 > sp["S"], f"고리 {sp['R']:+.4f}(열린 띠), 가운데 {sp['S']:+.4f}(엇걸린 띠)"),
        ("팔 빠르기 = 윌리스 식", abs(rate_c - sp["C"]) < 1e-9 and err < 1e-8, f"팔 {rate_c:+.4f} × 손잡이 = (20 × {sp['S']:+.3f} + 44 × {sp['R']:+.3f}) ÷ 64, 식 어긋남 {err:.1e}"),
        ("팔이 눈에 띄게 돎(책은 거의 멈추지 않게 바꿈)", abs(sp["C"]) > 0.1, f"손잡이 {1 / abs(sp['C']):.1f}바퀴에 팔 1바퀴(뒤 도르래를 같은 크기로 하면 {kc_same:+.4f} — 거의 멈춤)"),
        ("가운데 ↔ 유성 겹침 0(팔 한 바퀴, 둘)", ov_s < 0.02, f"최대 {ov_s:.4f} mm², 틈 {d_s:.3f} mm"),
        ("유성 ↔ 고리 겹침 0(팔 한 바퀴, 둘)", ov_r < 0.02, f"최대 {ov_r:.4f} mm², 틈 {d_r:.3f} mm"),
        ("고무줄 늘임(1.2 ~ 1.8배)", 1.2 <= L_open / BAND <= 1.8 and 1.2 <= L_cross / BAND <= 1.8, f"열린 {L_open:.0f} mm({L_open / BAND:.2f}배), 엇걸린 {L_cross:.0f} mm({L_cross / BAND:.2f}배)"),
        ("손잡이 축 ↔ 고리 묶음 틈", drive_gap >= 1.5, f"{drive_gap:.1f} mm(손잡이 축 = 윗변 11번)"),
        ("앞 도르래 둘 사이 틈", pul_gap >= 5, f"{pul_gap:.0f} mm, 홈 높이 차 {groove_off:.1f} mm"),
        ("가운데 축이 큰 도르래 십자 구멍에 안 들어감", abs(axle_stop) < 1e-9, f"축 앞 끝 z {AX_C[1]:.1f} = 도르래 뒷면"),
        ("기어 앞면 ↔ 고리 앞 틀 틈 · 팔 ↔ 고리 틈", gap_front >= 0.5 and arm_ring >= 0.5, f"{gap_front:.1f} / {arm_ring:.1f} mm"),
        ("유성 축 2칸이 팔 뒷면 ~ 기어 앞면에 꼭 맞음", abs(AX_P[1] - AX_P[0] - 16) < 1e-9 and Z_ARM[0] >= 0.4, f"{AX_P[0]:.1f} ~ {AX_P[1]:.1f}, 뒤판과 {Z_ARM[0]:.1f} mm"),
        ("축 길이", AX_C[1] - AX_C[0] <= 56 + 1e-9 and AX_D[1] - AX_D[0] <= 72 + 1e-9, f"가운데 {AX_C[1] - AX_C[0]:.1f} ≤ 56, 손잡이 {AX_D[1] - AX_D[0]:.1f} ≤ 72"),
    ]
