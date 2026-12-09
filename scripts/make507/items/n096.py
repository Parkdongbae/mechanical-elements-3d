# 096 하트 캠 — 고르게 돌면 지레 끝이 같은 빠르기로 오르내린다.
# 받침(2026-12-10 다시 설계): 전에는 11×15 틀을 세워 아랫변 6번(옆으로 뚫린 구멍 — 앞뒤로는 안 뚫림)에 캠 축을 꽂고, 7칸 빔 다리를
#   왼변·오른변 1번·2번(2번도 옆 구멍)에 달아 세웠다. 다리도 8 mm 끝면으로만 서서 앞뒤로 넘어졌다.
#   이제 7×11 틀을 긴 변이 아래로 가게 세워(발: 아랫변 2번·10번 — 위아래로 뚫린 옆 구멍 — 에 핀을 아래로 꽂아 7칸 빔 둘을 앞뒤로 눕힘)
#   윗변 7번(앞뒤로 뚫린 구멍)에 캠 축, 윗변 1번(모서리, 앞뒤로 뚫린 구멍)에 마찰 없는 핀으로 9칸 빔 지레를 단다. 캠은 틀 윗변 위로
#   솟아 돌고, 지레는 제 무게로 캠 위에 얹힌다(틀 높이를 띄울 필요가 없다).
# 좌표(입체): x 오른쪽, y 뒤(앞 = −y), z 위, 지레 받침 = 윗변 1번 (0, ·, 0), 캠 축 = 윗변 7번 (48, ·, 0).
#   층(y): 틀 [0, 8] → 캠·지레 [−8, 0] → 부시 [−15.8, −7.8]. 틀 밑면 z −52, 책상 z −60.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403
from items._shared import cam_parts

NO = 96
NAME = "하트 캠"

FRAME = HOL.Frame("frame7x11", at=(0.0, 4.0, -6 * STUD), i="+z", j="+x")   # 세운 7×11 틀(긴 변이 x, y 0~8), 윗변 1번 = (0, 4, 0)
PIV = (0.0, 0.0)                    # 지레 받침(윗변 1번)
CX, CZ = 6 * STUD, 0.0              # 캠 축(윗변 7번)
LEVER = 8 * STUD                    # 9칸 빔 1번 ~ 9번
FR_BOT = -6 * STUD - 4.0            # 틀 밑면 z −52
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)   # x 8, 72
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)
FOOT_Z = FR_BOT - 4.0
DESK = FR_BOT - STUD
Y_CAM = (-T, 0.0)                   # 캠(뒷면이 틀 앞면에 닿음)
Y_LEV = (-STUD, 0.0)                # 지레(9칸 빔) — 캠과 같은 층
Y_BUSH = (-T - STUD, -T)            # 부시
AX3_Y = (STUD, -2 * STUD)           # 3칸 축: 틀 뒷면 ~ 부시 앞(0.2 나옴)
PIN_Y = (STUD, -STUD)               # 마찰 없는 핀: 틀 + 지레

PARTS = [
    dict(file="096-heart-cam.stl", label="하트 캠", count=1,
         make=lambda: CM.layers([(P.heart_cam()[0], 0, T)]), probe=None),
]

GUIDE = dict(
    principle="하트 모양 캠이 고르게 돌면 그 위에 얹은 지레의 끝이 같은 빠르기로 올랐다 내려와요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam9", 1, "지레"), ("beam7", 2, "발"), ("axle3", 1), ("pin_free", 1), ("pin", 2, "발"), ("bush", 1)],
    steps=[
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워요(아랫변·윗변 구멍은 왼쪽부터 1~11번). 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고, "
        "7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요.",
        "틀 윗변 7번 구멍(앞뒤로 뚫린 구멍)에 3칸 축(노랑)을 뒤에서 꽂고, 앞에 하트 캠과 부시(연회색)를 차례로 끼워요. 캠은 틀 윗변 위로 솟아 돌아요.",
        "윗변 1번 구멍(왼쪽 모서리, 앞뒤로 뚫린 구멍)에 마찰 없는 핀(연회색)을 뒤에서 꽂아 반이 앞으로 나오게 하고, 9칸 빔(검정)의 1번 구멍을 그 핀에 달아 빔이 캠 위에 얹히게 해요.",
        "한 손으로 틀을 잡고, 다른 손으로 캠 축 앞의 부시를 고르게 돌려서 빔 끝이 오르내리는지 봐요.",
    ],
    ask=["캠을 고르게 돌릴 때 빔 끝이 올라가는 빠르기는 일정할까요?",
         "캠이 한 바퀴 돌 때 빔은 몇 번 오르내릴까요?"],
    note="바닥에 눕혀 지지대 없이 뽑아요.",
    simplify=["책의 받침 대신 세운 7×11 틀(발 둘)에 캠 축과 지레 받침 핀을 꽂았어요. 지레는 받침 핀 둘레로 돌아 끝이 반지름 방향으로 곧게 움직이지는 않아서, "
              "올라가는 빠르기가 아주 고르지는 않아요(곧은 막대 대신 지레)."],
)


@lru_cache(None)
def lever_angle(d):
    """캠이 d 도(앞에서 볼 때 반시계) 돌았을 때 지레 각(도, 수평에서 위로) — 지레가 캠에 얹히는 가장 낮은 각"""
    g, body = P.heart_cam()
    return follower_angle(mv(rot(body, d), CX, CZ), *PIV, length=LEVER, start=0.0, stop=70.0)


@lru_cache(None)
def angle_range():
    angs = [(lever_angle(d), d) for d in range(0, 360, 4)]
    lo, hi = min(angs), max(angs)
    show_d = (lo[1] + hi[1]) / 2 if abs(hi[1] - lo[1]) < 180 else (lo[1] + hi[1]) / 2 + 180
    return lo, hi, show_d


def cam_at(d):
    """하트 캠(위아래 대칭이라 앞뒤가 같음): 앞에서 볼 때 d 도, 뒷면 y 0"""
    return CM.layers([(P.heart_cam()[0], 0, T)]).rotate((0, 0, d)).transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (CX, 0.0, CZ)))


def lever_end(a):
    return (PIV[0] + LEVER * math.cos(math.radians(a)), PIV[1] + LEVER * math.sin(math.radians(a)))


def _lever_solid(a):
    m = SO.box((-3.6, Y_LEV[0], -3.6), (LEVER + 3.6, Y_LEV[1], 3.6))
    for k in range(9):
        m = m - SO.cylinder((STUD * k, Y_LEV[0] - 1, 0), (STUD * k, Y_LEV[1] + 1, 0), 2.45)
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return m.transform(CM.mat([[c, 0, -s], [0, 1, 0], [s, 0, c]], (PIV[0], 0.0, PIV[1])))


def inserts():
    return [("캠 축(3칸 축)", ("윗변", 7), "y"), ("지레 받침 핀", ("윗변", 1), "y"),
            ("발 핀 왼쪽", ("아랫변", FOOT_N[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_N[1]), "z")]


def _ycyl(x, z, y0, y1, r, r_in=0.0):
    return SO.tube((x, y0, z), (x, y1, z), r, r_in) if r_in else SO.cylinder((x, y0, z), (x, y1, z), r)


def overlaps(ds=(0, 45, 90, 135, 180, 225, 270, 315)):
    st = [("틀", SO.frame(FRAME))]
    for x in FOOT_X:
        st.append((f"발 핀 x{x:.0f}", SO.cylinder((x, FOOT_YC, FR_BOT - STUD), (x, FOOT_YC, FR_BOT + STUD), 2.4)))
        fb = SO.box((x - 3.6, FOOT_Y[0] - 3.6, DESK), (x + 3.6, FOOT_Y[1] + 3.6, FR_BOT))
        for k in range(7):
            fb = fb - SO.cylinder((x, FOOT_Y[0] + STUD * k, DESK - 1), (x, FOOT_Y[0] + STUD * k, FR_BOT + 1), 2.45)
        st.append((f"발 7칸 빔 x{x:.0f}", fb))
    st += [("3칸 축", _ycyl(CX, CZ, *AX3_Y, 2.4)), ("부시", _ycyl(CX, CZ, *Y_BUSH, 3.6, 2.45)), ("마찰 없는 핀", _ycyl(*PIV, *PIN_Y, 2.4))]
    bad, worst, n = [], 0.0, 0

    def one(a, ma, b, mb, tag=""):
        nonlocal worst, n
        if {a, b} == {"3칸 축", "하트 캠"}:
            return
        v, hit = SO.overlap(ma, mb)
        n += 1
        worst = max(worst, v)
        if hit:
            bad.append(f"{a}↔{b}{tag} {v:.2f}")
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            one(*st[i], *st[j])
    for d in ds:
        mv_ = [("하트 캠", cam_at(d)), ("9칸 빔 지레", _lever_solid(lever_angle(d)))]
        one(*mv_[0], *mv_[1], f"({d}°)")
        for m_ in mv_:
            for q in st:
                one(*m_, *q, f"({d}°)")
    return bad, worst, n


def draw():
    g, body = P.heart_cam()

    def extra(f):
        f.dimension(0, 0, 0, -P.HEART_R0, "10", (12, 0))
        r = P.HEART_R0 + P.HEART_LIFT
        f.line(0, 3, 0, 23, "lead")
        f.line(-r, 1, -r, 23, "lead")
        f.dimension(0, 21.5, -r, 21.5, "26", (0, -6))
        f.label(-2 * STUD, -2.5, -22, -24, "둥근 구멍 Ø5.1(표시)", "end")
        f.label(P.HEART_R0 + 0.3, 0, 20, -10, "가장 낮은 곳", "start")
        f.label(-r - 0.3, 0, -30, 12, "가장 높은 곳", "end")

    a = cam_parts("096-parts.svg", "096 하트 캠 — 1개 뽑기", g,
                  ["반지름이 10 mm 에서 26 mm 까지 반 바퀴 동안 고르게 늘고, 나머지 반 바퀴에 고르게 준다(오름 16 mm).",
                   "점선 원: 가장 작은 반지름. 두께 7.8 mm."], P.HEART_R0, extra)

    (lo_a, _), (hi_a, _), show_d = angle_range()
    show_a = lever_angle(show_d)
    f = Fig(680, 740)
    f.at(230, 330, 3.0)
    f.text(20, 32, "096 조립 — 세운 7×11 틀, 윗변 7번 캠 축, 윗변 1번 핀에 9칸 빔 지레", "h", "start", px=True)
    fr, bot, left, right, top = frame(11, 7, 0, -6 * STUD)
    f.lego(fr, "frame7x11", 0.95)
    hole_numbers(f, top, dy=6.0)
    for x in FOOT_X:
        f.lego(box(x - 3.6, DESK, x + 3.6, FR_BOT), "beam7", 0.95, 0.9)
    bm, _ = beam(9)
    for a_ in (lo_a, hi_a):
        f.path(mv(rot(bm, a_, 0, 0), *PIV), "none", C["lego_s"], 1.0, dash="4 3")
    f.printed(mv(rot(g, show_d), CX, CZ), 0.95)
    f.axle(CX, CZ, show_d, key="axle3")
    f.lego(mv(rot(bm, show_a, 0, 0), *PIV), "beam9", 0.92, 1.2)
    f.lego(Point(*PIV).buffer(2.4), "pin_free", 1.0, 1.0)
    tlo, thi = lever_end(lo_a), lever_end(hi_a)
    ax = max(tlo[0], thi[0]) + 8
    f.line(ax, tlo[1], ax, thi[1], "arr", True, True)
    f.text(ax + 2, (tlo[1] + thi[1]) / 2, f"빔 끝이 {thi[1] - tlo[1]:.0f} mm 오르내림", "s", "start")
    f.label(*PIV, -10, 30, "윗변 1번: 마찰 없는 핀(연회색)", "end")
    f.label(CX, CZ, CX + 36, -16, "윗변 7번: 캠 축(3칸 축)", "start")
    f.arc_arrow(CX, CZ, 29, 200, 250)
    y = notes(f, 520, [
        "1) 7×11 틀(자홍)을 긴 변이 아래로 세우고 아랫변 2·10번(위아래로 뚫린 옆 구멍)에 핀, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 발.",
        "2) 윗변 7번에 3칸 축(노랑) → 하트 캠 → 부시. 윗변 1번에 마찰 없는 핀(연회색) → 9칸 빔(검정) 1번 구멍, 빔이 캠 위에 얹힘.",
        "3) 캠을 고르게 돌리면 빔 끝이 올라갔다 내려온다(점선: 가장 낮을 때·높을 때).",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "하트 캠", "1개", g)])
    b = f.save("096-assembly.svg", "096 하트 캠 조립 그림")
    return [a, b]


def check():
    g, b = P.heart_cam()
    ch = P.cross_hole()
    rs = [P.HEART_R0 + P.HEART_LIFT * min(t, 360 - t) / 180 for t in range(0, 360, 5)]
    steps = [rs[i + 1] - rs[i] for i in range(0, 35)]
    bad_ov, worst_ov, nov = overlaps()
    (lo_a, _), (hi_a, _), _ = angle_range()
    tlo, thi = lever_end(lo_a), lever_end(hi_a)
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(캠 여덟 자세, 지레는 캠에 얹힘)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("지레가 늘 캠 위(0° < 각 < 60°), 빔 끝 오르내림", 0 < lo_a and hi_a < 60, f"지레 {lo_a:.1f}° ~ {hi_a:.1f}°, 빔 끝 {thi[1] - tlo[1]:.1f} mm"),
        ("혼자 섬: 발 7칸 빔 둘이 틀 앞뒤로 받침 / 캠 아래 끝 ~ 틀 밑면", FOOT_Y[0] - 3.6 < Y_BUSH[0] - 10 and CZ - 26 > FR_BOT + 5,
         f"발 앞끝 y {FOOT_Y[0] - 3.6:.1f}(맨 앞 부시 {Y_BUSH[0]:.1f}), 캠 아래 끝 z {CZ - 26:.0f} / 틀 밑면 {FR_BOT:.0f}"),
        ("3칸 축: 틀 + 캠 + 부시", abs(AX3_Y[0] - AX3_Y[1] - 24) < 1e-9 and AX3_Y[1] <= Y_BUSH[0], f"축 y {AX3_Y[0]:.0f} ~ {AX3_Y[1]:.0f}, 부시 앞 {Y_BUSH[0]:.1f}"),
        ("살 두께(십자 구멍)", b.exterior.distance(ch) >= 2.0, f"{b.exterior.distance(ch):.2f} mm"),
        ("살 두께(모든 구멍)", min_wall(g) >= 2.0, f"{min_wall(g):.2f} mm"),
        ("반 바퀴 동안 반지름이 고르게 늚", max(steps) - min(steps) < 1e-9, f"5°마다 {steps[0]:.3f} mm(오름 {P.HEART_LIFT:.0f} mm)"),
    ]
