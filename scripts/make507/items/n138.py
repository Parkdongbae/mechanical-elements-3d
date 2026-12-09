# 138 세 날 캠 — 세운 7×11 틀 받침에 세 날 캠. 한 바퀴에 세 번 고르지 않은 빠르기로 오르내린다.
# 처음 설계(096 받침: 11×15 틀 아랫변 6번에 캠 축, 왼변 2번에 다리 핀)는 그 두 구멍이 틀 면을 따라 뚫린 옆 구멍이라 앞뒤로 꽂을 수 없었다.
# 지금: 7×11 틀(자홍)을 세우고(구멍 축 = 앞뒤 y), 캠 축 = 오른변 5번, 지레 핀 = 왼변 7번(둘 다 앞뒤로 뚫린 구멍).
#   캠이 틀 아랫변보다 위에 있어 다리가 필요 없고, 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀으로 7칸 빔 두 개를 앞뒤로 눕혀 발로 쓴다.
# 좌표(mm): x 오른쪽, y 뒤(앞 = −y), z 위. 틀 구멍 (0,0) = 왼쪽 아래(x 0, z 0), 틀 두께 y 0~8, 캠·지레 층 y −8~0.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as H
import parts as P
import solids as SD
from draw import *  # noqa: F401,F403
from items._shared import cam_parts

NO = 138
NAME = "세 날 캠"


def _r(t):
    return 16.0 + 5.0 * math.cos(3 * t) + 1.5 * math.cos(t)


PARTS = [
    dict(file="138-three-lobe-cam.stl", label="세 날 캠", count=1,
         make=lambda: CM.layers([(P.tri_lobe_cam()[0], 0, T)]), probe=None),
]

# ═════════════ 받침(세운 7×11 틀)과 자리 ═════════════
FT = H.THICK                                                    # 레고 틀·빔 두께 8
FRAME = H.Frame("frame7x11", at=(0.0, FT / 2, 0.0), i="+x", j="+z")   # 세운 틀(구멍 축 = y, 틀 y 0~8)
PIV = tuple(float(v) for v in FRAME.hole("왼변", 7))             # 지레 핀 (0, 4, 48)
CAM = tuple(float(v) for v in FRAME.hole("오른변", 5))           # 캠 축 (48, 4, 32)
PX, PZ = PIV[0], PIV[2]
CX, CZ = CAM[0], CAM[2]
LEVER = 8 * STUD                                                # 9칸 빔 1번 ~ 9번 구멍 64
Y_LAYER = (-FT, 0.0)                                            # 캠·지레 층(틀 앞)
Y_CAM = (-T, 0.0)                                               # 캠 y −7.8 ~ 0
Y_BUSH_F = (Y_CAM[0] - STUD, Y_CAM[0])                          # 앞 부시(손잡이) −15.8 ~ −7.8
Y_BUSH_B = (FT, FT + STUD)                                      # 뒤 부시 8 ~ 16
AX4 = (Y_BUSH_F[0], Y_BUSH_B[1])                                # 4칸 축 −15.8 ~ 16 (31.8 ≤ 32)
# 발: 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀을 아래로, 7칸 빔 둘을 앞뒤로 눕힘(119 와 같은 짜임)
FOOT_N = (2, 6)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)   # x 8, 40
FOOT_YC = FT / 2
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)                   # 7칸 빔 끝 구멍 y −36 ~ 12 (앞에서 여섯째 = y 4)
FRAME_BOT = -FT / 2                                             # 틀 아랫면 z −4
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - FT / 2                                      # 발 빔 가운데 z −8
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)                  # 발 핀(2칸) z −12 ~ 4
FLOOR = FOOT_TOP - FT                                           # 바닥 z −12


def cam_body(d):
    """앞에서 본 캠(x, z 평면), d° 반시계로 돌림"""
    return mv(rot(P.tri_lobe_cam()[1], d, 0, 0), CX, CZ)


def lever_angle(d):
    """캠 각 d 일 때 지레(9칸 빔) 각 — 캠에 얹힌 가장 낮은 각"""
    return follower_angle(cam_body(d), PX, PZ, length=LEVER)


@lru_cache(None)
def sweep():
    return [(lever_angle(d), d) for d in range(0, 360, 2)]


def show_d():
    angs = sweep()
    lo_a, lo_d = min(angs)
    hi_a, hi_d = max(angs)
    return (lo_d + hi_d) / 2 if abs(hi_d - lo_d) < 180 else (lo_d + hi_d) / 2 + 180


# ── 3D(단계 그림·겹침 검사) ──
def cam_at(d=None):
    """뽑은 캠(밑면 z 0 ~ 7.8)을 앞에서 본 자리로: 제 (u, v, w) → (CX + u, −w, CZ + v) — 돌림(거울 아님). 캠은 x 축 대칭이라 앞뒤 어느 면이 앞이어도 같은 모양."""
    d = show_d() if d is None else d
    m = CM.layers([(P.tri_lobe_cam()[0], 0, T)]).rotate((0, 0, d))
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (CX, 0.0, CZ)))


def lever_end(a):
    return (PX + LEVER * math.cos(math.radians(a)), (Y_LAYER[0] + Y_LAYER[1]) / 2, PZ + LEVER * math.sin(math.radians(a)))


def lever_solid(a):
    m = SD.box((-3.6, Y_LAYER[0], -3.6), (LEVER + 3.6, Y_LAYER[1], 3.6))
    for k in range(9):
        m = m - SD.cylinder((k * STUD, Y_LAYER[0] - 1, 0), (k * STUD, Y_LAYER[1] + 1, 0), 2.45)
    return m.rotate((0, -a, 0)).translate((PX, 0, PZ))


def foot_solid(x):
    bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_TOP - FT), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
    for k in range(7):
        y = FOOT_Y[0] + STUD * k
        bm = bm - SD.cylinder((x, y, FOOT_TOP - FT - 1), (x, y, FOOT_TOP + 1), 2.45)
    return bm


def solids3d(d):
    a = lever_angle(d)
    out = [("틀", SD.frame(FRAME)), ("캠", cam_at(d)), ("지레 9칸 빔", lever_solid(a)),
           ("지레 핀", SD.cylinder((PX, -FT, PZ), (PX, FT, PZ), 2.4)),
           ("캠 축", SD.axle((CX, AX4[0], CZ), (CX, AX4[1], CZ))),
           ("앞 부시", SD.tube((CX, Y_BUSH_F[0], CZ), (CX, Y_BUSH_F[1], CZ), 3.6)),
           ("뒤 부시", SD.tube((CX, Y_BUSH_B[0], CZ), (CX, Y_BUSH_B[1], CZ), 3.6))]
    for x in FOOT_X:
        out += [(f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4)),
                (f"발 빔 x{x:.0f}", foot_solid(x))]
    return out


ALLOWED = {("캠", "캠 축")}      # 십자 구멍(축을 원기둥으로 어림)


def overlaps(ds=(0, 40, 80, 120, 200, 300)):
    bad, worst, n = [], 0.0, 0
    for d in ds:
        sol = solids3d(d)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, ma = sol[i]
                b, mb = sol[j]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v, hit = SD.overlap(ma, mb)
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b}(캠 {d}°) {v:.2f} mm³")
    return bad, worst, n


def inserts():
    return ([("캠 축", ("오른변", 5), "y"), ("지레 핀", ("왼변", 7), "y")] +
            [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N])


GUIDE = dict(
    principle="날이 세 개 있는 캠이 돌면 한 바퀴에 세 번, 고르지 않은 빠르기로 오르내려요.",
    lego=[("frame7x11", 1, "받침(세움)"), ("beam9", 1, "지레"), ("beam7", 2, "발"), ("axle4", 1, "캠 축"), ("pin_free", 1, "지레 핀"),
          ("pin", 2, "발 핀"), ("bush", 2)],
    steps=[
        "7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 핀에 끼워 발로 써요.",
        "4칸 축(검정)에 부시(연회색)를 끼워 오른변 5번 구멍(앞뒤로 뚫린 구멍)에 뒤에서 꽂아요. 앞으로 나온 축에 세 날 캠 → 부시 차례로 끼워요.",
        "왼변 7번 구멍에 마찰 없는 핀(연회색)을 앞에서 꽂고, 9칸 빔(검정)의 1번 구멍을 그 핀에 끼워 빔이 캠 위에 얹히게 해요.",
        "앞 부시를 손잡이로 캠을 돌리면서 빔 끝이 한 바퀴에 몇 번 오르내리는지 봐요.",
    ],
    ask=["캠이 한 바퀴 돌 때 빔 끝은 몇 번 올라갈까요? 세 번 모두 같은 높이까지 올라갈까요?",
         "하트 캠(096)과 비교하면 올라가고 내려오는 빠르기는 어떻게 다를까요?"],
    note="바닥에 눕혀 지지대 없이 뽑아요.",
    simplify=["096 의 11×15 틀 받침 대신 7×11 틀을 세우고, 캠 축과 지레 핀을 틀 면에 수직으로 뚫린 구멍(오른변 5번·왼변 7번)에 꽂았어요. 캠이 틀 아랫변보다 위에 있어 다리 없이 발만 달아요."],
)


def draw():
    g, body = P.tri_lobe_cam()
    rmin = min(_r(t) for t in np.linspace(0, 2 * math.pi, 3600))

    def extra(f):
        f.dimension(0, 0, _r(0), 0, "22.5", (0, -6))
        a = 2 * math.pi / 3
        f.label(_r(a) * math.cos(a), _r(a) * math.sin(a), -24, 26, "날(20.3)", "end")
        f.label(-rmin, 0, -30, -4, f"가장 낮은 곳({rmin:.1f})", "end")

    a = cam_parts("138-parts.svg", "138 세 날 캠 — 1개 뽑기", g,
                  [f"날이 3개(한 날이 조금 더 크다). 반지름 {rmin:.1f}~22.5 mm. 한 바퀴에 세 번 오르내린다.",
                   "점선 원: 가장 작은 반지름. 두께 7.8 mm."], rmin, extra)

    title = "138 조립 — 세운 7×11 틀, 오른변 5번 캠 축, 왼변 7번 핀에 9칸 빔 지레"
    f = Fig(680, 700)
    f.at(150, 330, 3.2)
    f.text(20, 32, title, "h", "start", px=True)
    fr, bot, left, right, top = frame(7, 11)
    f.lego(fr, "frame7x11", 0.95)
    hole_numbers(f, bot, dy=-6.2)
    hole_numbers(f, left, dx=-7.0, dy=-1.0)
    hole_numbers(f, right, dx=7.0, dy=-1.0)
    for x in FOOT_X:          # 발(앞에서 본 7칸 빔 끝모습)
        f.lego(box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP), "beam7", 0.5, 0.9, dash="4 2")
    angs = sweep()
    lo_a, _ = min(angs)
    hi_a, _ = max(angs)
    sd = show_d()
    sa = lever_angle(sd)
    bm, _ = beam(9)
    for a_ in (lo_a, hi_a):
        f.path(mv(rot(bm, a_, 0, 0), PX, PZ), "none", C["lego_s"], 1.0, dash="4 3")
    f.printed(mv(rot(g, sd), CX, CZ), 0.95)
    f.axle(CX, CZ, sd, key="axle4")
    f.lego(mv(rot(bm, sa, 0, 0), PX, PZ), "beam9", 0.92, 1.2)
    f.lego(Point(PX, PZ).buffer(2.4), "pin_free", 1.0, 1.0)
    tlo = (PX + LEVER * math.cos(math.radians(lo_a)), PZ + LEVER * math.sin(math.radians(lo_a)))
    thi = (PX + LEVER * math.cos(math.radians(hi_a)), PZ + LEVER * math.sin(math.radians(hi_a)))
    ax = max(tlo[0], thi[0]) + 6
    f.line(ax, tlo[1], ax, thi[1], "arr", True, True)
    my = (tlo[1] + thi[1]) / 2
    f.line(ax + 1, my, ax + 14, my, "lead")
    f.text(ax + 15, my - 1.2, f"빔 끝이 {thi[1] - tlo[1]:.0f} mm 오르내림", "s", "start")
    f.label(PX + 1.5, PZ + 1.5, 10, 74, "왼변 7번 구멍: 핀(연회색, 마찰 없음)", "start")
    f.label(CX, CZ, 60, 12, "오른변 5번 구멍: 캠 축(4칸, 앞뒤 부시)", "start")
    f.label(56, 84, 60, 96, "7×11 틀(자홍, 세움)", "start")
    f.label(FOOT_X[1], FLOOR + 2, 60, -10, "발: 7칸 빔(하늘색) 둘을 앞뒤로 눕힘", "start")
    f.arc_arrow(CX, CZ, 29, 200, 250)
    steps = ["1) 7×11 틀(자홍)을 세우고 아랫변 2번·6번(위아래 옆 구멍)에 핀으로 7칸 빔 두 개를 앞뒤로 눕혀 발로 단다.",
             "2) 오른변 5번(앞뒤 구멍)에 4칸 축(검정): 뒤 부시 → 틀 → 세 날 캠 → 앞 부시. 왼변 7번에 마찰 없는 핀.",
             "3) 9칸 빔(검정) 1번 구멍을 핀에 달아 캠 위에 얹는다. 한 바퀴에 빔이 세 번, 고르지 않은 빠르기로 오르내린다."]
    for i, s_ in enumerate(steps):
        f.text(20, 470 + 18 * i, s_, "s", "start", px=True)
    f.text(20, 470 + 18 * len(steps), "캠 축과 지레 핀은 틀 면에 수직으로 뚫린 구멍(왼변·오른변 홀수 번)에만 꽂는다.", "s", "start", px=True, color=C["red"])
    y0 = 470 + 18 * len(steps) + 30
    f.table(20, y0, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "세 날 캠", "1개", g)])
    b = f.save("138-assembly.svg", title)
    return [a, b]


def check():
    g, b = P.tri_lobe_cam()
    ch = P.cross_hole()
    angs = sweep()
    lo_a, hi_a = min(angs)[0], max(angs)[0]
    lift = LEVER * (math.sin(math.radians(hi_a)) - math.sin(math.radians(lo_a)))
    # 한 바퀴에 지레가 오르는 횟수(봉우리 수)
    seq = [a for a, _ in angs]
    peaks = sum(1 for i in range(len(seq)) if seq[i] > seq[i - 1] and seq[i] >= seq[(i + 1) % len(seq)])
    cam_low = CZ - max(_r(t) for t in np.linspace(0, 2 * math.pi, 720))
    bad, worst, nov = overlaps()
    ax_len = (Y_BUSH_B[1] - Y_BUSH_B[0]) + FT + T + (Y_BUSH_F[1] - Y_BUSH_F[0])
    pin_len = FOOT_PIN[1] - FOOT_PIN[0]
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    return [
        ("살 두께(십자 구멍)", b.exterior.distance(ch) >= 2.0, f"{b.exterior.distance(ch):.2f} mm"),
        FRAME.check_row(inserts(), "캠 축·지레 핀은 앞뒤로 뚫린 구멍에, 발 핀은 위아래로 뚫린 옆 구멍에(holes.py)"),
        ("레고·출력 부품끼리 겹치지 않음(캠 여섯 자세, 입체 — 틀은 실제 방향 구멍만 뚫음)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³"),
        ("한 바퀴에 지레가 세 번 오름", peaks == 3, f"봉우리 {peaks}번, 지레 {lo_a:.1f}° ~ {hi_a:.1f}°, 빔 끝 {lift:.1f} mm 오르내림"),
        ("4칸 축: 뒤 부시 + 틀 + 캠 + 앞 부시", ax_len <= 4 * STUD + 1e-9, f"8 + 8 + {T} + 8 = {ax_len:.1f} ≤ 32 (양쪽 부시가 축을 붙잡음)"),
        ("캠이 발·바닥에 닿지 않음", cam_low >= FOOT_TOP + 1.0, f"캠 가장 낮은 곳 z {cam_low:.1f}, 발 윗면 z {FOOT_TOP:.0f}, 바닥 z {FLOOR:.0f}"),
        ("발 핀(2칸) = 발 빔 + 틀 아랫변", abs(pin_len - 2 * STUD) < 1e-9, f"{pin_len:.0f} mm"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= Y_BUSH_F[0] - 4.0 and f1 >= FT + 4.0 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 0 ~ {FT:.0f}, 가장 앞 부시 {Y_BUSH_F[0]:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm"),
    ]
