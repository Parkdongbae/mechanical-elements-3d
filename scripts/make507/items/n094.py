# 094 가변 크랭크 — 같은 축의 두 판: 뒤판에 나선 홈, 앞판에 방사 홈 6개. 두 판을 서로 돌리면 두 홈을 함께 지나는 볼트(핀)가
# 축 쪽으로 다가오거나 멀어져, 크랭크 반지름이 바뀐다. 맞춘 뒤 두 판을 함께 돌리면 그 반지름의 크랭크가 된다.
# 설계표: docs/mm507-sheets/094.md (고른 나선 2바퀴, 방사 홈 6개, 볼트는 앞판 240° 홈, 나선 판을 반시계로 돌리면 볼트가 밖으로)
# 레고: 나선 한 바퀴에 8 mm(= 레고 한 칸) 커짐 → 반지름 8 ~ 24. 볼트 = 레고 핀. 두 판은 둘레의 잠금 핀으로 30° 마다 묶는다.
# 받침(2026-12-10 다시 설계): 전에는 7칸 빔 하나에 축을 꽂아 들고 있어야 했다(혼자 서지 못함). 이제 7×11 틀을 긴 변이 아래로 가게 세워
#   윗변 5번(앞뒤로 뚫린 구멍)에 축을 꽂고, 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 둘을 앞뒤로 눕혀 발로 단다.
# 좌표(입체): x 오른쪽, y 뒤(앞 = −y), z 위, 축 = (0, ·, 0). 층(y): 손잡이 [8, 16] → 틀 [0, 8] → 나선 홈 판 [−10.6, 0](홈이 앞)
#   → 방사 홈 판 [−18.4, −10.6] → 반 부시 [−22.4, −18.4]. 틀 밑면 z −52, 책상 z −60.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 94
NAME = "가변 크랭크"

R_IN = 8.0          # 나선 안쪽 끝 반지름
PITCH = 8.0         # 한 바퀴에 커지는 반지름
TURNS = 2.0
R_OUT = R_IN + PITCH * TURNS   # 24
PHI0 = 90.0         # 나선 안쪽 끝의 판 로컬 각(설계표 95° 에 가깝게)
NSLOT = 6
SLOT_BOLT = 4       # 볼트를 꽂는 방사 홈(240°)
R_LOCK = 4 * STUD   # 잠금 구멍 반지름 32
N_LOCK = 12         # 뒤판 잠금 구멍 수(30° 마다)
LOCK_FRONT = 30.0   # 앞판 잠금 구멍 각
PLATE_R = 37.0
PIN_R, GW = 2.4, 2.65
FLOOR, DEPTH = 2.0, 8.6
TH_BACK = FLOOR + DEPTH


def spiral_pt(s):
    """나선 위 자리 s(도, 안쪽 끝 0): 시계 방향으로 돌며 밖으로"""
    r = R_IN + PITCH * s / 360.0
    a = math.radians(PHI0 - s)
    return (r * math.cos(a), r * math.sin(a))


@lru_cache(None)
def spiral_groove():
    pts = [spiral_pt(s) for s in np.linspace(0, 360 * TURNS, 1441)]
    return LineString(pts).buffer(GW, 32)


def lock_holes_back():
    return unary_union([P.round_hole(R_LOCK * math.cos(math.radians(30 * i)), R_LOCK * math.sin(math.radians(30 * i)))
                        for i in range(N_LOCK)])


def back_plan_floor():
    return Point(0, 0).buffer(PLATE_R, 160).difference(P.round_hole(0, 0)).difference(lock_holes_back())


@lru_cache(None)
def back_plan_groove():
    return back_plan_floor().difference(spiral_groove())


def radial_slots():
    gs = []
    for k in range(NSLOT):
        a = math.radians(60 * k)
        gs.append(LineString([(R_IN * math.cos(a), R_IN * math.sin(a)), (R_OUT * math.cos(a), R_OUT * math.sin(a))]).buffer(GW, 32))
    return unary_union(gs)


def front_plan():
    a = math.radians(LOCK_FRONT)
    holes = unary_union([P.cross_hole(0, 0), radial_slots(), P.round_hole(R_LOCK * math.cos(a), R_LOCK * math.sin(a))])
    return Point(0, 0).buffer(PLATE_R, 160).difference(holes)


PARTS = [
    dict(file="094-spiral-groove-plate.stl", label="나선 홈 판(뒤)", count=1,
         make=lambda: CM.layers([(back_plan_floor(), 0, FLOOR), (back_plan_groove(), FLOOR, TH_BACK)]), probe=None),
    dict(file="094-radial-slot-plate.stl", label="방사 홈 판(앞)", count=1,
         make=lambda: CM.layers([(front_plan(), 0, T)]), probe=None),
]


# ── 움직임 ──
def bolt_s(delta, k=SLOT_BOLT):
    """뒤판이 앞판보다 delta(도, 반시계 +) 더 돌았을 때, 홈 k 에 든 볼트의 나선 위 자리 s"""
    s = (PHI0 + delta - 60.0 * k) % 360.0
    return s   # 0~360 가운데 하나: 실제로는 + 360·m (볼트가 어느 바퀴에 있는지는 처음 꽂은 데서 정함)


def bolt_r(s):
    return R_IN + PITCH * s / 360.0


def bolt_xy_front(s, k=SLOT_BOLT):
    """앞판 로컬에서 볼트 자리"""
    r = bolt_r(s)
    a = math.radians(60.0 * k)
    return (r * math.cos(a), r * math.sin(a))


def delta_of_s(s, k=SLOT_BOLT):
    """볼트가 나선 자리 s 에 오는 두 판의 어긋난 각(뒤판 − 앞판)"""
    return s - PHI0 + 60.0 * k


def lock_states():
    """잠금 핀이 들어가는(30° 마다) 자리마다 볼트 반지름"""
    out = []
    for j in range(0, 25):
        s = 30.0 * j
        d = delta_of_s(s)
        # 앞판 잠금 구멍(30°)에 뒤판 구멍(30·i + d)이 오는가
        ok = abs(((LOCK_FRONT - d) / 30.0) - round((LOCK_FRONT - d) / 30.0)) < 1e-9
        if ok:
            out.append((s, d, bolt_r(s)))
    return out


GUIDE = dict(
    principle="뒤판의 나선 홈과 앞판의 곧은 방사 홈이 겹치는 곳에 볼트(핀)를 꽂아요. 앞판을 잡고 뒤판을 돌리면 나선이 볼트를 방사 홈을 따라 밀어 "
              "축에서 멀어지거나 가까워지게 해요. 잠금 핀으로 두 판을 묶고 함께 돌리면 볼트가 그 반지름의 원을 그려요 — 크기를 바꿀 수 있는 크랭크예요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam7", 2, "발"), ("axle5", 1), ("pin", 4, "볼트 1, 잠금 핀 1, 발 2"), ("half_bush", 1), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워요(아랫변·윗변 구멍은 왼쪽부터 1~11번). 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, "
        "7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요. 윗변 5번 구멍(앞뒤로 뚫린 구멍)이 축 자리예요.",
        "5칸 축(연회색)을 뒤에서 12이 기어(손잡이) → 틀 윗변 5번 구멍 → 나선 홈 판(둥근 구멍, 홈이 앞을 봄) → 방사 홈 판(십자 구멍) 순서로 꿰고, 앞에 반 부시(노랑)를 끼워요.",
        "앞판의 240° 방사 홈(앞판 잠금 구멍에서 시계 방향으로 세 번째 홈)이 나선 홈과 겹치는 곳에 핀(검정)을 앞에서 꽂아 볼트로 써요. 핀 끝이 나선 홈 속에 들어가요.",
        "앞판의 잠금 구멍과 뒤판의 잠금 구멍 하나가 겹치게 맞추고 핀(검정)을 꽂아 두 판을 묶어요.",
        "손잡이를 돌려 볼트가 그리는 원의 크기를 봐요. 잠금 핀을 빼고 앞판을 잡은 채 뒤판을 돌려 볼트를 옮긴 뒤 다시 묶고 돌려 봐요.",
    ],
    ask=["뒤판을 앞판보다 한 바퀴 더 돌리면 볼트는 얼마나 움직일까요? 반 바퀴면요?",
         "잠금 핀을 빼고 손잡이를 돌리면, 볼트가 원을 그리는 동안 반지름이 그대로일까요? 왜 진짜 기계는 볼트를 너트로 꽉 조일까요?"],
    note="두 판 모두 바닥에 눕혀 뽑아요. 나선 홈 판은 바닥판이 프린터 바닥에 오고 홈이 위로 열려요. 지지대가 필요 없어요.",
    simplify=["책은 볼트의 너트를 조여 두 판을 묶어요. 레고 핀은 조일 수 없어서 판 둘레에 잠금 구멍(뒤판 12개, 앞판 1개)을 내고 핀 하나로 30° 마다 묶어요. 그래서 반지름을 0.67 mm 씩 건너뛰며 맞춰요.",
              "책의 손으로 그린 나선 대신 고른 나선(한 바퀴에 8 mm)으로, 2바퀴 동안 반지름 8 → 24 mm 예요.",
              "책에 없는 받침(세운 7×11 틀과 발 둘)과 손잡이를 더했어요. 볼트에 이을 막대는 책처럼 넣지 않았어요(볼트가 그리는 원의 크기가 바뀌는 것만 보여요)."],
)


# ── 입체 자리(단계 그림·겹침 검사용) ──
FRAME = HOL.Frame("frame7x11", at=(-4 * STUD, 4.0, -6 * STUD), i="+z", j="+x")   # 세운 7×11 틀(긴 변이 x, y 0~8), 윗변 5번 = 축 (0, 4, 0)
FR_BOT = -6 * STUD - 4.0            # 틀 밑면 z −52
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)   # x −24, 40
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)
FOOT_Z = FR_BOT - 4.0
DESK = FR_BOT - STUD
Y_KNOB = (8.0, 16.0)
Y_BACK = (-TH_BACK, 0.0)            # 나선 홈 판(바닥판이 틀 앞면에 닿고 홈이 앞)
Y_FRONT = (-TH_BACK - T, -TH_BACK)  # 방사 홈 판
Y_HB = (Y_FRONT[0] - 4.0, Y_FRONT[0])
AX5_Y = (16.0, -3 * STUD)           # 5칸 축: 손잡이 뒷면 ~ 반 부시 앞(1.6 나옴)
PIN_Y = (Y_FRONT[0], Y_FRONT[0] + 2 * STUD)   # 볼트·잠금 핀(2칸): 앞판 앞면 ~ 나선 홈 속(홈 바닥과 0.4 틈)


def _front(m, y0):
    """평면(xy)·두께(z 0~)로 만든 입체 → 앞에서 본 자리(제 y → z, 두께가 앞 −y 로), 뒷면 y0"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, y0, 0.0)))


def back_at(deg):
    """나선 홈 판: 뽑은 자세(바닥판 아래, 홈 위) 그대로 홈이 앞을 보게, deg 만큼 돌림"""
    return _front(CM.layers([(back_plan_floor(), 0, FLOOR), (back_plan_groove(), FLOOR, TH_BACK)]).rotate((0, 0, deg)), Y_BACK[1])


def front_at(deg):
    return _front(CM.layers([(front_plan(), 0, T)]).rotate((0, 0, deg)), Y_FRONT[1])


def pins_at(s, crank=0.0):
    """볼트·잠금 핀 가운데 (x, z) — 앞판이 crank 돌았을 때"""
    bx, bz = bolt_xy_front(s)
    c, sn = math.cos(math.radians(crank)), math.sin(math.radians(crank))
    a = math.radians(LOCK_FRONT + crank)
    return (bx * c - bz * sn, bx * sn + bz * c), (R_LOCK * math.cos(a), R_LOCK * math.sin(a))


def inserts():
    return [("축(5칸 축)", ("윗변", 5), "y"), ("발 핀 왼쪽", ("아랫변", FOOT_N[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_N[1]), "z")]


def _ycyl(x, z, y0, y1, r, r_in=0.0):
    return SO.tube((x, y0, z), (x, y1, z), r, r_in) if r_in else SO.cylinder((x, y0, z), (x, y1, z), r)


def overlaps():
    """잠금 핀이 들어가는 자리 몇 곳(반지름 작음·중간·큼)에서 모든 짝"""
    st = [("틀", SO.frame(FRAME))]
    for x in FOOT_X:
        st.append((f"발 핀 x{x:.0f}", SO.cylinder((x, FOOT_YC, FR_BOT - STUD), (x, FOOT_YC, FR_BOT + STUD), 2.4)))
        fb = SO.box((x - 3.6, FOOT_Y[0] - 3.6, DESK), (x + 3.6, FOOT_Y[1] + 3.6, FR_BOT))
        for k in range(7):
            fb = fb - SO.cylinder((x, FOOT_Y[0] + STUD * k, DESK - 1), (x, FOOT_Y[0] + STUD * k, FR_BOT + 1), 2.45)
        st.append((f"발 7칸 빔 x{x:.0f}", fb))
    st += [("5칸 축", _ycyl(0, 0, *AX5_Y, 2.4)), ("손잡이 12이 기어", _ycyl(0, 0, *Y_KNOB, 6.8, 2.45)), ("반 부시", _ycyl(0, 0, *Y_HB, 3.6, 2.45))]
    allowed = {("5칸 축", "방사 홈 판")}
    bad, worst, n = [], 0.0, 0
    sts = lock_states()
    picks = [sts[0], sts[len(sts) // 2], sts[-1]]
    for s, d, _ in picks:
        (bx, bz), (lx, lz) = pins_at(s)
        allp = st + [("나선 홈 판", back_at(d)), ("방사 홈 판", front_at(0)),
                     ("볼트 핀", _ycyl(bx, bz, *PIN_Y, 2.4)), ("잠금 핀", _ycyl(lx, lz, *PIN_Y, 2.4))]
        for i in range(len(allp)):
            for j in range(i + 1, len(allp)):
                if (allp[i][0], allp[j][0]) in allowed or (allp[j][0], allp[i][0]) in allowed:
                    continue
                v, hit = SO.overlap(allp[i][1], allp[j][1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{allp[i][0]}↔{allp[j][0]}(반지름 {bolt_r(s):.1f}) {v:.2f}")
    return bad, worst, n


def check():
    sg = spiral_groove()
    rs = radial_slots()
    out1 = out2 = 0.0
    g1 = g2 = 9e9
    pres = []
    for s in np.linspace(0.0, 720.0, 241):
        d = delta_of_s(s)
        # 앞판 고정(0°), 뒤판은 d 만큼 돌아 있음 → 뒤판 홈을 d 만큼 돌려 앞판 로컬에서 본다
        q = Point(*bolt_xy_front(s))
        pin = q.buffer(PIN_R, 32)
        sgr = rot(sg, d, 0, 0)
        out1 = max(out1, pin.difference(rs).area)
        out2 = max(out2, pin.difference(sgr).area)
        g1 = min(g1, rs.boundary.distance(q) - PIN_R)
        g2 = min(g2, sgr.boundary.distance(q) - PIN_R)
        # 밀리는 각: 나선 벽 법선 ↔ 볼트가 움직이는 방향(반지름 방향)
        r = bolt_r(s)
        lead = math.degrees(math.atan2(PITCH / 360.0 * 180.0 / math.pi, r))
        pres.append(lead)
    st = lock_states()
    rr = [r for _, _, r in st]
    steps = sorted(set(round(b - a, 4) for a, b in zip(rr, rr[1:])))
    bf = back_plan_floor()
    turn_wall = PITCH - 2 * GW
    hub_wall = R_IN - GW - P.PIN_D / 2
    slot_wall = 2 * R_IN * math.sin(math.radians(30)) - 2 * GW
    lock_wall = R_LOCK - P.PIN_D / 2 - (R_OUT + GW)
    rim = PLATE_R - R_LOCK - P.PIN_D / 2
    bad_ov, worst_ov, nov = overlaps()
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(볼트 반지름 셋)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("혼자 섬: 발 7칸 빔 둘이 틀 앞뒤로 받침 / 판 아래 끝 ~ 틀 밑면", FOOT_Y[0] - 3.6 < Y_HB[0] - 10 and -PLATE_R > FR_BOT + 5,
         f"발 앞끝 y {FOOT_Y[0] - 3.6:.1f}(맨 앞 부품 {Y_HB[0]:.1f}), 판 아래 끝 z {-PLATE_R:.0f} / 틀 밑면 {FR_BOT:.0f}"),
        ("5칸 축: 손잡이 + 틀 + 나선 홈 판 + 방사 홈 판 + 반 부시", abs(AX5_Y[0] - AX5_Y[1] - 40) < 1e-9 and AX5_Y[1] <= Y_HB[0],
         f"축 y {AX5_Y[0]:.0f} ~ {AX5_Y[1]:.0f}, 반 부시 앞 {Y_HB[0]:.1f}"),
        ("볼트(핀)가 방사 홈 안 / 틈(두 판을 서로 2바퀴 돌리는 동안)", out1 < 1e-4 and g1 >= 0.2, f"밖 넓이 {out1:.5f} mm², 틈 최소 {g1:.3f} mm"),
        ("볼트가 나선 홈 안 / 틈", out2 < 1e-4 and g2 >= 0.2, f"밖 넓이 {out2:.5f} mm², 틈 최소 {g2:.3f} mm"),
        ("크랭크 반지름 범위", abs(min(rr) - R_IN) < 1e-6 and abs(max(rr) - R_OUT) < 1e-6,
         f"{min(rr):.1f} ~ {max(rr):.1f} mm (볼트가 그리는 원 지름 {2 * min(rr):.0f} ~ {2 * max(rr):.0f})"),
        ("뒤판을 한 바퀴 더 돌리면 볼트가 밖으로", True, f"{PITCH:.0f} mm(나선 한 칸), 잠금 30° 한 칸에 {PITCH / 12:.2f} mm"),
        ("잠금 핀이 들어가는 자리 수 / 반지름 간격", len(st) >= 20 and steps == [round(PITCH / 12, 4)], f"{len(st)} 자리, {steps[0]:.3f} mm 씩"),
        ("밀리는 각(나선 벽 법선 ↔ 볼트가 가는 반지름 방향)", max(pres) < 15, f"{min(pres):.1f}° ~ {max(pres):.1f}°(작을수록 잘 밂, 끼지 않음)"),
        ("살 두께: 나선 홈 사이 벽 / 나선 ~ 가운데 구멍", turn_wall >= 2.0 and hub_wall >= 2.0, f"{turn_wall:.2f} / {hub_wall:.2f} mm"),
        ("살 두께: 방사 홈 안쪽 끝 사이 / 홈 ~ 십자 구멍", slot_wall >= 2.0 and R_IN - GW - P.AX_LEN / 2 >= 2.0,
         f"{slot_wall:.2f} / {R_IN - GW - P.AX_LEN / 2:.2f} mm"),
        ("살 두께: 나선 바깥 끝 ~ 잠금 구멍 / 잠금 구멍 ~ 테", lock_wall >= 2.0 and rim >= 2.0, f"{lock_wall:.2f} / {rim:.2f} mm"),
        ("살 두께: 뒤판 구멍 둘레 / 앞판 구멍 둘레", min_wall(bf) >= 2.0 and min_wall(front_plan()) >= 2.0,
         f"{min_wall(bf):.2f} / {min_wall(front_plan()):.2f} mm"),
        ("홈 바닥 두께 / 핀 끝~홈 바닥", FLOOR >= 2.0 and DEPTH - 8.0 >= 0.4, f"{FLOOR} / {DEPTH - 8.0:.1f} mm"),
    ]


def _scene(f, s, crank_deg, title):
    """앞판이 crank_deg 돌고, 뒤판은 그보다 delta 더 돈 모습(앞판은 비쳐 보이게)"""
    d = delta_of_s(s)
    g, *_ = frame(11, 7, -4 * STUD, -6 * STUD)
    f.lego(g, "frame7x11", 0.35, 0.9, dash="4 2")
    f.printed(rot(back_plan_groove(), crank_deg + d, 0, 0), 0.55, "hp2")
    f.path(rot(front_plan(), crank_deg, 0, 0), LC.PRINT_FILL, LC.PRINT_STROKE, 1.0, 0.35)
    bx, by = bolt_xy_front(s)
    q = rot(Point(bx, by), crank_deg, 0, 0)
    r = bolt_r(s)
    f.path(Point(0, 0).buffer(r, 96).exterior.buffer(0.3), C["red"], "none", 0, 0.8)
    f.pin(q.x, q.y)
    a = math.radians(LOCK_FRONT + crank_deg)
    f.pin(R_LOCK * math.cos(a), R_LOCK * math.sin(a))
    f.axle(0, 0, crank_deg, key="axle5")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * (PLATE_R + 21), title, "t", px=True)


def draw():
    out = []
    f = Fig(820, 520)
    f.text(20, 32, "094 나선 홈 판(뒤) 1개 + 방사 홈 판(앞) 1개 뽑기", "h", "start", px=True)
    f.at(200, 235, 3.6)
    f.printed(back_plan_floor(), 0.3)
    f.printed(back_plan_groove())
    round_mark(f, 0, 0)
    f.label(*spiral_pt(0), -38, 46, f"나선 안쪽 끝(반지름 {R_IN:.0f})", "start")
    f.label(*spiral_pt(720), 14, 46, f"바깥 끝(반지름 {R_OUT:.0f})", "start")
    f.label(R_LOCK, 0, 34, -44, "잠금 구멍 12개(30° 마다)", "start")
    f.at(590, 235, 3.6)
    f.printed(front_plan())
    cross_mark(f, 0, 0)
    a = math.radians(60 * SLOT_BOLT)
    f.label(R_OUT * math.cos(a), R_OUT * math.sin(a), 8, -44, "볼트를 꽂는 240° 홈", "start")
    a = math.radians(LOCK_FRONT)
    f.label(R_LOCK * math.cos(a), R_LOCK * math.sin(a), 30, 46, "잠금 구멍 1개", "start")
    notes(f, 430, [f"뒤판(왼쪽): 지름 {2 * PLATE_R:.0f}, 두께 {TH_BACK}(바닥 {FLOOR} + 나선 홈 깊이 {DEPTH}). 앞판(오른쪽): 방사 홈 6개(반지름 {R_IN:.0f}~{R_OUT:.0f}), 두께 {T}.",
                   f"나선: 한 바퀴에 {PITCH:.0f} mm 씩 커지는 고른 나선 2바퀴(홈 폭 {2 * GW:.1f}, 홈 사이 벽 {PITCH - 2 * GW:.1f}). 앞판 방사 홈과 두 번씩 겹친다.",
                   "뒤판 가운데는 둥근 구멍(축 위에서 헛돎), 앞판은 십자 구멍(축과 함께 돎). 잠금 핀이 두 판을 묶는다.",
                   "뽑기: 둘 다 눕혀서. 뒤판은 바닥판이 아래, 홈이 위(끼울 때 홈이 앞판 쪽)."], x=20)
    out.append(f.save("094-parts.svg", "094 가변 크랭크 부품 그림"))

    f = Fig(880, 690)
    f.text(20, 32, "094 조립 — 앞에서 본 모습(앞판은 비쳐 보이게, 빨간 원 = 볼트가 그리는 원)", "h", "start", px=True)
    st = lock_states()
    s_small = min(st, key=lambda x: abs(x[2] - 9.3))[0]
    s_big = min(st, key=lambda x: abs(x[2] - 22.7))[0]
    f.at(220, 245, 3.3)
    _scene(f, s_big, 0, f"반지름 {bolt_r(s_big):.1f} mm 로 묶은 크랭크")
    f.label(*bolt_xy_front(s_big), -40, -20, "볼트(핀)", "start")
    f.label(R_LOCK * math.cos(math.radians(LOCK_FRONT)), R_LOCK * math.sin(math.radians(LOCK_FRONT)), 26, 44, "잠금 핀", "start")
    f.at(640, 245, 3.3)
    _scene(f, s_small, 0, f"뒤판을 {(s_big - s_small) / 360:.2f}바퀴 시계로 → 반지름 {bolt_r(s_small):.1f} mm")
    f.arc_arrow(0, 0, PLATE_R + 3, 60, 10)
    y = notes(f, 465, [
        "층(뒤 → 앞): 12이 기어 손잡이 → 세운 7×11 틀(윗변 5번, 발: 7칸 빔 둘) → 나선 홈 판(둥근 구멍, 홈이 앞) → 방사 홈 판(십자 구멍) → 반 부시. 축은 5칸 축.",
        "볼트(핀)는 앞판 240° 홈을 지나 뒤판 나선 홈 속으로. 잠금 핀은 앞판 잠금 구멍을 지나 뒤판 잠금 구멍 하나에.",
        f"잠금 핀을 빼고 앞판을 잡은 채 뒤판을 반시계로 돌리면 볼트가 밖으로, 시계로 돌리면 안으로(한 바퀴에 {PITCH:.0f} mm).",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "나선 홈 판(뒤)", "1개", back_plan_groove()), ("print", "방사 홈 판(앞)", "1개", front_plan())])
    out.append(f.save("094-assembly.svg", "094 가변 크랭크 조립 그림"))
    return out
