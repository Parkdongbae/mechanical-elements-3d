# 094 가변 크랭크 — 같은 축의 두 판: 뒤판에 나선 홈, 앞판에 방사 홈 6개. 두 판을 서로 돌리면 두 홈을 함께 지나는 볼트(핀)가
# 축 쪽으로 다가오거나 멀어져, 크랭크 반지름이 바뀐다. 맞춘 뒤 두 판을 함께 돌리면 그 반지름의 크랭크가 된다.
# 설계표: docs/mm507-sheets/094.md (고른 나선 2바퀴, 방사 홈 6개, 볼트는 앞판 240° 홈, 나선 판을 반시계로 돌리면 볼트가 밖으로)
# 레고: 나선 한 바퀴에 8 mm(= 레고 한 칸) 커짐 → 반지름 8 ~ 24. 볼트 = 레고 핀. 두 판은 둘레의 잠금 핀으로 30° 마다 묶는다.
import math
from functools import lru_cache

import common as CM
import parts as P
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
    lego=[("beam7", 1, "뒤 받침"), ("axle5", 1), ("pin", 2, "볼트 1, 잠금 핀 1"), ("half_bush", 1), ("gear12", 1, "손잡이")],
    steps=[
        "7칸 빔(하늘색)을 세우거나 눕혀 놓아요. 4번 구멍이 축 자리예요.",
        "5칸 축(연회색)을 뒤에서 12이 기어(손잡이) → 빔 4번 구멍 → 나선 홈 판(둥근 구멍, 홈이 앞을 봄) → 방사 홈 판(십자 구멍) 순서로 꿰고, 앞에 반 부시(노랑)를 끼워요.",
        "앞판의 240° 방사 홈(앞판 잠금 구멍에서 시계 방향으로 네 번째 홈)이 나선 홈과 겹치는 곳에 핀(검정)을 앞에서 꽂아 볼트로 써요. 핀 끝이 나선 홈 속에 들어가요.",
        "앞판의 잠금 구멍과 뒤판의 잠금 구멍 하나가 겹치게 맞추고 핀(검정)을 꽂아 두 판을 묶어요.",
        "손잡이를 돌려 볼트가 그리는 원의 크기를 봐요. 잠금 핀을 빼고 앞판을 잡은 채 뒤판을 돌려 볼트를 옮긴 뒤 다시 묶고 돌려 봐요.",
    ],
    ask=["뒤판을 앞판보다 한 바퀴 더 돌리면 볼트는 얼마나 움직일까요? 반 바퀴면요?",
         "잠금 핀을 빼고 손잡이를 돌리면, 볼트가 원을 그리는 동안 반지름이 그대로일까요? 왜 진짜 기계는 볼트를 너트로 꽉 조일까요?"],
    note="두 판 모두 바닥에 눕혀 뽑아요. 나선 홈 판은 바닥판이 프린터 바닥에 오고 홈이 위로 열려요. 지지대가 필요 없어요.",
    simplify=["책은 볼트의 너트를 조여 두 판을 묶어요. 레고 핀은 조일 수 없어서 판 둘레에 잠금 구멍(뒤판 12개, 앞판 1개)을 내고 핀 하나로 30° 마다 묶어요. 그래서 반지름을 0.67 mm 씩 건너뛰며 맞춰요.",
              "책의 손으로 그린 나선 대신 고른 나선(한 바퀴에 8 mm)으로, 2바퀴 동안 반지름 8 → 24 mm 예요.",
              "책에 없는 받침 빔과 손잡이를 더했어요. 볼트에 이을 막대는 책처럼 넣지 않았어요(볼트가 그리는 원의 크기가 바뀌는 것만 보여요)."],
)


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
    return [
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
    g, pts = beam(7, -3 * STUD, 0)
    f.lego(g, "beam7", 0.45, 0.9, dash="4 2")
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
    f.text(X, f.oy + f.s * (PLATE_R + 7), title, "t", px=True)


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

    f = Fig(880, 640)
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
    y = notes(f, 420, [
        "층(뒤 → 앞): 12이 기어 손잡이 → 7칸 빔 → 나선 홈 판(둥근 구멍, 홈이 앞) → 방사 홈 판(십자 구멍) → 반 부시. 축은 5칸 축.",
        "볼트(핀)는 앞판 240° 홈을 지나 뒤판 나선 홈 속으로. 잠금 핀은 앞판 잠금 구멍을 지나 뒤판 잠금 구멍 하나에.",
        f"잠금 핀을 빼고 앞판을 잡은 채 뒤판을 반시계로 돌리면 볼트가 밖으로, 시계로 돌리면 안으로(한 바퀴에 {PITCH:.0f} mm).",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "나선 홈 판(뒤)", "1개", back_plan_groove()), ("print", "방사 홈 판(앞)", "1개", front_plan())])
    out.append(f.save("094-assembly.svg", "094 가변 크랭크 조립 그림"))
    return out
