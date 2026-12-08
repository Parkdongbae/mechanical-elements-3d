# 110 양쪽 나사 안내 롤러 — 한 축에 왼나사 토막(새로 뽑음)과 오른나사 토막(공용 904)이 이어진 롤러가 늘 같은 쪽으로 돈다.
# 롤러 아래 왼쪽의 흔들 축(레고 긴 축)에 반너트 판 둘(A·B)이 박혀 있다. 손잡이로 흔들 축을 한쪽으로 살짝 돌리면 A 가 왼나사에 물려
# 흔들 축이 한쪽으로, 반대로 돌리면 B 가 오른나사에 물려 반대쪽으로 미끄러진다(실 감는 기계의 실 안내 막대).
# 설계표: docs/mm507-sheets/110.md (왼쪽 나사부 = 왼나사, 오른쪽 = 오른나사, 두 반너트가 롤러의 서로 반대편, 흔들 축이 미끄럼 + 조금 돎)
# 틀: 5×7 틀 두 개를 짧은 변이 아래로 가게 세워 105 mm 떨어지게 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), 가로 x 0~32, 세로 y 0~48).
# 롤러 축 = 윗변 3번 구멍(돌기만), 흔들 축 = 왼변 3번 구멍(돌고 미끄러짐).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 110
NAME = "양쪽 나사 안내 롤러"

R, PITCH, CLR = CM.SC_R, CM.SC_P, CM.SC_CLEAR
ROLL = (16.0, 48.0)     # 롤러 축(틀 좌표)
SPIN = (0.0, 16.0)      # 흔들 축(틀 좌표)
V = (ROLL[0] - SPIN[0], ROLL[1] - SPIN[1])   # 흔들 축 → 롤러 축 (16, 32)
D = math.hypot(*V)      # 35.8
DELTA = 5.0             # 물릴 때 흔들 축이 도는 각(°): 반너트가 D·sin δ = 3.1 mm 옆으로 감
RING = 10.0             # 반너트 바깥 반지름
SPAN = 50.0             # 반너트가 롤러를 감싸는 반각(°)
HUB = 6.5               # 판 허브 반지름(흔들 축 십자 구멍 둘레)
GAP = 105.0             # 두 틀 안쪽 면 사이
HB = 4.0
ROD_Z = (HB + 0.5, HB + 0.5 + CM.SC_LEN)              # 왼나사 토막 z(앞 틀 안쪽 면이 0)
ROD_Z2 = (ROD_Z[1], ROD_Z[1] + CM.SC_LEN)            # 오른나사 토막(904)
TURNS = 9
PLATE_A0 = ROD_Z[0] + 2.0                            # 판 A 처음 자리(왼쪽 면)
PLATE_DZ = CM.SC_LEN                                 # 판 B 는 판 A 에서 48 mm 오른쪽


def _rot(p, deg):
    a = math.radians(deg)
    return (p[0] * math.cos(a) - p[1] * math.sin(a), p[0] * math.sin(a) + p[1] * math.cos(a))


QA = _rot(V, +DELTA)    # 판 A 의 반너트 가운데(판 좌표, 흔들 축이 원점) — 판을 −δ 돌리면 롤러 축에 옴
QB = _rot(V, -DELTA)    # 판 B — 판을 +δ 돌리면 롤러 축에 옴


def _sector(c, ang, r_out, half):
    pts = [c] + [(c[0] + r_out * math.cos(math.radians(ang + t)), c[1] + r_out * math.sin(math.radians(ang + t)))
                 for t in np.linspace(-half, half, 48)]
    return Polygon(pts)


def plate_plan(which):
    """판 좌표(흔들 축이 원점)의 평면 모양 — 반너트 부채꼴 + 팔 + 허브"""
    q = QA if which == "A" else QB
    ang = math.degrees(math.atan2(V[0], -V[1])) if which == "A" else math.degrees(math.atan2(-V[0], V[1]))
    sec = _sector(q, ang, RING, SPAN)
    end = (q[0] + 8.0 * math.cos(math.radians(ang + SPAN * 0.7 * (1 if which == "A" else -1))),
           q[1] + 8.0 * math.sin(math.radians(ang + SPAN * 0.7 * (1 if which == "A" else -1))))
    if which == "A":
        mid = (-3.0, 18.0)
        arm = unary_union([CM.hull2(Point(0, 0).buffer(HUB, 48), Point(*mid).buffer(3.8, 32)),
                           CM.hull2(Point(*mid).buffer(3.8, 32), Point(*end).buffer(3.8, 32))])
    else:
        mid = (14.0, 8.0)
        arm = unary_union([CM.hull2(Point(0, 0).buffer(HUB, 48), Point(*mid).buffer(3.8, 32)),
                           CM.hull2(Point(*mid).buffer(3.8, 32), Point(*end).buffer(3.8, 32))])
    # 팔은 어느 자세에서도 롤러 산(반지름 6)에서 1 mm 넘게 떨어지게
    keep = unary_union([Point(*_rot(V, t)).buffer(R + 1.2, 64) for t in np.linspace(-2 * DELTA, 2 * DELTA, 9)])
    g = unary_union([sec, arm.difference(keep)])
    return g.difference(P.cross_hole(0, 0))


def _void(hand):
    v = CM.thread_solid(CM.nut_void_prof, PITCH, T + 2 * PITCH, n_sec=144, per_turn=24).translate((0, 0, -PITCH))
    return v.mirror((1, 0, 0)) if hand == "L" else v


@lru_cache(None)
def plate(which):
    q = QA if which == "A" else QB
    body = CM.prism(plate_plan(which), 0, T)
    return body - _void("L" if which == "A" else "R").translate((q[0], q[1], 0))


@lru_cache(None)
def rod_left():
    return CM.screw_rod().mirror((1, 0, 0))


PARTS = [
    dict(file="110-left-rod.stl", label="왼나사 롤러 토막(904 를 거울로 뒤집은 것)", count=1, make=rod_left, probe=None),
    dict(file="110-half-nut-a.stl", label="반너트 판 A(왼나사)", count=1, make=lambda: plate("A"), probe=[(0, 0)]),
    dict(file="110-half-nut-b.stl", label="반너트 판 B(오른나사)", count=1, make=lambda: plate("B"), probe=[(0, 0)]),
]

GUIDE = dict(
    principle="롤러의 한쪽은 왼나사, 다른 쪽은 오른나사예요. 롤러는 늘 같은 쪽으로 돌아요. 손잡이로 흔들 축을 한쪽으로 살짝 돌리면 반너트 A 가 왼나사에 물려 흔들 축이 오른쪽으로 가고, "
              "반대로 돌리면 A 는 떨어지고 반너트 B 가 오른나사에 물려 왼쪽으로 가요. 롤러는 그대로 돌리면서 손잡이만 바꿔 실 안내 막대를 오가게 해요.",
    lego=[("frame5x7", 2, "양쪽 받침"), ("axle_long", 2, "롤러 축·흔들 축"), ("bush", 7, "판 사이 띄우개 5, 막이 2"), ("half_bush", 4),
          ("gear12", 1, "롤러 손잡이"), ("beam2", 1, "흔들 손잡이"), ("pin", 1, "손잡이 끝")],
    steps=[
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 105 mm 쯤 떨어지게 마주 놓아요. 윗변 구멍은 왼쪽부터 1~5번, 왼변은 아래에서부터 세요.",
        "32칸 축(검정) 하나를 앞 틀 윗변 3번 → 반 부시 → 왼나사 토막 → 904 나사 막대(오른나사) → 반 부시 → 뒤 틀 윗변 3번으로 꿰어요. 두 토막을 꼭 붙이고, 한쪽 끝에 12이 기어(검정) 손잡이를 끼워요.",
        "다른 32칸 축을 앞 틀 왼변 3번 → 반 부시 → 판 A → 부시 5개 → 판 B → 반 부시 → 뒤 틀 왼변 3번으로 꿰어요. 판 A 의 반너트는 롤러 위왼쪽(왼나사 토막), 판 B 는 롤러 아래오른쪽(오른나사 토막)에 와요. 바깥 끝마다 부시를 끼워요.",
        "흔들 축 한쪽 끝에 2칸 빔(하늘색)의 십자 구멍을 끼우고 다른 구멍에 핀을 꽂아 손잡이로 써요.",
        "롤러를 한쪽으로 계속 돌리면서 흔들 손잡이를 한쪽으로 눌러 잡아요(A 가 물림). 흔들 축이 끝에 가까워지면 손잡이를 반대로 눌러요(B 가 물림).",
    ],
    ask=["롤러를 같은 쪽으로 돌리는데도 흔들 축이 반대로 가는 까닭은 무엇일까요?",
         "롤러 한 바퀴에 흔들 축은 몇 mm 갈까요? 9바퀴면요?"],
    note="왼나사 토막은 세워서 뽑아요(904 막대와 같은 모양을 거울로 뒤집은 것, 산 비탈 45°). 반너트 판 둘은 납작하게 뽑아요. 오른나사 토막은 공용 904 나사 막대를 그대로 써요.",
    common=["904"],
    simplify=["책의 가는 3줄 나사 대신 904 와 같은 굵은 한 줄 나사(한 바퀴 4 mm)로 했어요.",
              "책의 팔 둘 + 반너트 둘 대신, 팔과 반너트가 한 몸인 판 두 장을 흔들 축에 끼웠어요. 하는 일은 같아요.",
              "책의 흔들 축은 롤러 바로 아래지만, 레고 틀 구멍에 맞추려고 롤러 아래 왼쪽(왼변 3번)에 두었어요. 그래서 반너트가 롤러 앞·뒤가 아니라 위왼쪽·아래오른쪽에 와요(서로 반대편인 것은 같아요).",
              "롤러를 돌리는 장치가 책에 없어서 12이 기어 손잡이로 손으로 돌려요. 레버는 2칸 빔 손잡이로 손이 눌러 잡아요."],
)


# ═════════════ 계산 ═════════════
def nut_shift_per_turn(hand):
    """롤러가 +1 바퀴(축 +z 둘레 반시계) 돌 때 물린 반너트가 가는 거리: 오른나사 −p, 왼나사 +p"""
    return PITCH if hand == "L" else -PITCH


def plate_at(which, rock_deg, z_left):
    """판을 조립 자리(틀 좌표)에: 흔들 축 둘레로 rock 돌리고, 왼쪽 면을 z_left 에"""
    m = plate(which).rotate((0, 0, rock_deg)).translate((SPIN[0], SPIN[1], z_left))
    return m


@lru_cache(None)
def roller_at():
    a = rod_left().translate((ROLL[0], ROLL[1], ROD_Z[0]))
    b = CM.screw_rod().translate((ROLL[0], ROLL[1], ROD_Z2[0]))
    return a, b


def overlap(which, rock, z):
    a, b = roller_at()
    rod = a if which == "A" else b
    return (plate_at(which, rock, z) ^ rod).volume()


def best_overlap(which, rock, z0):
    """흔들 축은 미끄러질 수 있으니, 판을 한 피치 안에서 옮겨 가장 덜 겹치는 자리"""
    return min(overlap(which, rock, z0 + PITCH * k / 8) for k in range(8))


def _plan_at(which, rock):
    return mv(rot(plate_plan(which), rock, 0, 0), *SPIN)


# ═════════════ 그림 ═════════════
def _end_scene(f, rock):
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    f.path(Point(*ROLL).buffer(R, 64), "#ffffff", LC.PRINT_STROKE, 1.0)
    f.path(Point(*ROLL).buffer(R - CM.SC_H, 64), "none", LC.PRINT_STROKE, 0.6, dash="2 2")
    f.printed(_plan_at("B", rock), 0.55, "hp2")
    f.printed(_plan_at("A", rock), 0.9)
    f.axle(*ROLL, 0, key="axle_long")
    f.axle(*SPIN, rock + 45, key="axle_long")
    hole_numbers(f, top, dy=7.0)
    hole_numbers(f, left, dx=-7.5, dy=-1.0)


def _side_scene(f, za):
    """앞에서 본 모습: 가로 z, 세로 y(틀 좌표)"""
    a_sil, b_sil = _sils()
    for z0 in (-T, GAP):
        f.lego(box(z0, -3.6, z0 + T, 51.6), "frame5x7", 0.95)
    f.lego(box(-T - 12, ROLL[1] - 2.4, GAP + T + 20, ROLL[1] + 2.4), "axle_long", 1.0, 0.8)
    f.lego(box(-T - 12, SPIN[1] - 2.4, GAP + T + 22, SPIN[1] + 2.4), "axle_long", 1.0, 0.8)
    f.lego(box(-T - 10, ROLL[1] - 7.5, -T - 2.2, ROLL[1] + 7.5), "gear12", 1.0, 0.9)
    f.printed(mv(a_sil, ROD_Z[0], ROLL[1]))
    f.printed(mv(b_sil, ROD_Z2[0], ROLL[1]), 1.0, "hp2")
    for zp, nm in ((za, "A"), (za + PLATE_DZ, "B")):
        pl = _plan_at(nm, 0)
        y0, y1 = pl.bounds[1], pl.bounds[3]
        f.printed(box(zp, y0, zp + T, y1), 0.85, "hp2" if nm == "B" else "hp")
    for k in range(5):
        z0 = za + T + 8.0 * k
        f.lego(box(z0, SPIN[1] - 3.6, z0 + 8.0, SPIN[1] + 3.6), "bush", 1.0, 0.7)
    zl = GAP + T + 10
    f.lego(box(zl, SPIN[1] - 3.6, zl + T, SPIN[1] + 11.6), "beam2", 1.0, 0.9)


@lru_cache(None)
def _sils():
    out = []
    for m in (rod_left(), CM.screw_rod()):
        s = man_project(m.rotate((0, 90, 0)))
        x0, y0, x1, y1 = s.bounds
        out.append(mv(s, -x0, -(y0 + y1) / 2))
    return tuple(out)


def draw():
    out = []
    a_sil, b_sil = _sils()
    f = Fig(840, 640)
    f.text(20, 32, "110 왼나사 토막 + 반너트 판 A·B — 1개씩 뽑기 (오른나사 토막은 공용 904)", "h", "start", px=True)
    f.at(60, 130, 4.4)
    f.printed(a_sil)
    f.text(CM.SC_LEN / 2, 10, "새 왼나사 토막(산이 904 와 반대로 기울어요)", "s")
    f.printed(mv(b_sil, CM.SC_LEN + 12, 0), 1.0, "hp2")
    f.text(CM.SC_LEN * 1.5 + 12, 10, "공용 904 막대 = 오른나사", "s")
    f.dimension(0, -9, CM.SC_LEN, -9, f"{CM.SC_LEN:.0f}, 피치 {PITCH:.0f}", (0, 14))
    for i, nm in enumerate(("A", "B")):
        f.at(200 + 330 * i, 420, 4.2)
        q = QA if nm == "A" else QB
        f.printed(plate_plan(nm).difference(Point(*q).buffer(R - CM.SC_H + CLR, 96)))
        f.path(Point(*q).buffer(R + CLR, 96), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
        cross_mark(f, 0, 0)
        f.text(8, -11, f"판 {nm}: 반너트 안쪽 = {'왼나사' if nm == 'A' else '오른나사'}", "t")
        f.text(8, -16, "십자 구멍 = 흔들 축", "s")
    notes(f, 520, ["판 A 의 반너트는 롤러 위왼쪽을, 판 B 의 반너트는 롤러 아래오른쪽을 감싸요(각 ±50°).",
                   f"흔들 축을 {DELTA:.0f}° 돌리면 반너트가 {D * math.sin(math.radians(DELTA)):.1f} mm 옆으로 가서 하나는 물리고 하나는 떨어져요.",
                   "반너트 안쪽 산은 904 너트와 같은 모양·같은 틈(0.35 mm). 뽑기: 판은 납작하게, 왼나사 토막은 세워서."], x=20)
    out.append(f.save("110-parts.svg", "110 양쪽 나사 안내 롤러 부품 그림"))

    f = Fig(900, 720)
    f.text(20, 32, "110 조립 — 위: 앞에서 본 모습(A 가 물린 처음 자리), 아래: 앞 틀을 바깥에서 본 모습", "h", "start", px=True)
    f.at(170, 290, 3.6)
    _side_scene(f, PLATE_A0)
    f.line(PLATE_A0, -16, PLATE_A0 + PITCH * TURNS, -16, "arr", False, True)
    f.text(PLATE_A0 + 40, -15, f"A 가 물리면 롤러 9바퀴에 흔들 축이 {PITCH * TURNS:.0f} mm 오른쪽으로", "s", "start")
    f.label(30, ROLL[1] + 6, 24, 66, "왼나사 토막", "start")
    f.label(80, ROLL[1] + 6, 84, 66, "오른나사 토막(904)", "start")
    f.label(PLATE_A0 + 4, 40, -8, 66, "판 A", "end")
    f.label(PLATE_A0 + PLATE_DZ + 4, 26, 66, 2, "판 B", "start")
    f.label(PLATE_A0 + 20, SPIN[1] - 3.6, 26, 2, "부시 5개(띄우개)", "end")
    f.label(GAP + T + 13, SPIN[1] + 10, GAP + 18, 36, "흔들 손잡이(2칸 빔)", "start")
    f.label(-T - 6, ROLL[1] + 7.5, -T - 14, 62, "롤러 손잡이", "end")
    f.label(GAP + T + 20, SPIN[1], GAP + 26, 10, "흔들 축(32칸)", "start")
    for i, (rock, ttl) in enumerate(((-DELTA, f"손잡이를 −{DELTA:.0f}°: A 가 왼나사에 물림"), (DELTA, f"+{DELTA:.0f}°: B 가 오른나사에 물림"))):
        f.at(200 + 330 * i, 640, 3.4)
        _end_scene(f, rock)
        X, _ = f.xy(16, 0)
        f.text(X, 640 + 40, ttl, "s", px=True)
    f.at(200, 640, 3.4)
    f.label(4, 50, -14, 66, "판 A", "end")
    f.label(16, ROLL[1], 40, 66, "롤러 축 = 윗변 3번", "start")
    f.label(0, SPIN[1], -16, 24, "흔들 축 = 왼변 3번", "end")
    f.at(530, 640, 3.4)
    f.label(26, 42, 44, 30, "판 B", "start")
    y = notes(f, 710, ["판 A 는 롤러 위왼쪽, 판 B 는 아래오른쪽을 감싸요. 흔들 축을 조금 돌리면 둘 가운데 하나만 물려요.",
                       "롤러는 늘 같은 쪽으로 돌려요. A 가 물리면 오른쪽, B 가 물리면 왼쪽으로 흔들 축(실 안내 막대)이 가요."], x=20)
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "왼나사 토막", "1개", a_sil), ("print", "904 나사 막대", "1개(공용)", b_sil),
             ("print", "반너트 판 A", "1개", plate_plan("A")), ("print", "반너트 판 B", "1개", plate_plan("B"))])
    out.append(f.save("110-assembly.svg", "110 양쪽 나사 안내 롤러 조립 그림"))
    return out


def check():
    zA = ROD_Z[0] + 8.0          # 판 A 가 산과 맞는 자리(피치의 정수배)
    zB = ROD_Z2[0] + 8.0
    ovA = best_overlap("A", -DELTA, zA)
    ovB = best_overlap("B", +DELTA, zB)
    ovMis = max(overlap("A", -DELTA, zA + PITCH * k / 8) for k in range(8))
    ovA0 = max(overlap("A", 0.0, zA + PITCH * k / 4) for k in range(4))
    ovB0 = max(overlap("B", 0.0, zB + PITCH * k / 4) for k in range(4))
    ovBwhenA = max(overlap("B", -DELTA, zB + PITCH * k / 4) for k in range(4))
    ovAwhenB = max(overlap("A", +DELTA, zA + PITCH * k / 4) for k in range(4))
    # 풀린 쪽 반너트의 산끝 원과 롤러 산 원 사이(평면)
    crest = Point(*ROLL).buffer(R, 128)

    def free_gap(nm, rock):
        q = QA if nm == "A" else QB
        qq = _rot(q, rock)
        inner = Point(SPIN[0] + qq[0], SPIN[1] + qq[1]).buffer(R - CM.SC_H + CLR, 128).boundary
        sec = _plan_at(nm, rock)
        return sec.intersection(inner.buffer(0.05)).distance(crest) if not sec.intersection(inner.buffer(0.05)).is_empty else 9
    gA = free_gap("A", 0.0)
    gB = free_gap("B", 0.0)
    gBA = free_gap("B", -DELTA)
    rod_p, nut_p = CM.screw_axial_profiles()
    # 판이 책상·틀 창 아래 묶음에 닿지 않음
    low = min(_plan_at(nm, r).bounds[1] for nm in "AB" for r in (-DELTA, 0, DELTA))
    walls = []
    for nm in "AB":
        q = QA if nm == "A" else QB
        g = plate_plan(nm).difference(Point(*q).buffer(R + CLR, 96))
        walls.append(min_wall(g.intersection(Point(0, 0).buffer(HUB + 0.5, 48))))
    ring = RING - (R + CLR)
    zmax_a = PLATE_A0 + PITCH * TURNS + T
    return [
        ("A 가 물린 자세(−5°)에서 판 A ↔ 왼나사 토막 겹침 0", ovA < 0.5, f"겹친 부피 {ovA:.2f} mm³"),
        ("B 가 물린 자세(+5°)에서 판 B ↔ 오른나사 토막 겹침 0", ovB < 0.5, f"겹친 부피 {ovB:.2f} mm³"),
        ("물린 자세에서 산이 실제로 맞물림(축 방향 자리가 어긋나면 겹침)", ovMis > 5.0, f"반 피치 어긋나면 {ovMis:.1f} mm³ 겹침 → 비탈 45° 가 판을 제자리로 밀어 맞춤"),
        ("가운데 자세(0°)에서는 둘 다 떨어짐", ovA0 < 0.01 and ovB0 < 0.01, f"A {ovA0:.3f} / B {ovB0:.3f} mm³, 산끝 사이 A {gA:.2f} / B {gB:.2f} mm"),
        ("A 가 물릴 때 B 는 떨어짐(반대도)", ovBwhenA < 0.01 and ovAwhenB < 0.01, f"B 산끝 ~ 롤러 산 {gBA:.2f} mm"),
        ("같은 쪽으로 돌려도 A·B 가 반대로 감(한 바퀴에 가는 거리)", nut_shift_per_turn("L") == -nut_shift_per_turn("R") == PITCH,
         f"A(왼나사) {nut_shift_per_turn('L'):+.0f} mm, B(오른나사) {nut_shift_per_turn('R'):+.0f} mm"),
        ("9바퀴 동안 판 A 가 왼나사 토막 위, 판 B 가 오른나사 토막 위", PLATE_A0 >= ROD_Z[0] and zmax_a <= ROD_Z[1] and PLATE_A0 + PLATE_DZ >= ROD_Z2[0] and zmax_a + PLATE_DZ <= ROD_Z2[1],
         f"판 A {PLATE_A0:.1f}~{zmax_a:.1f} (토막 {ROD_Z[0]:.1f}~{ROD_Z[1]:.1f}), 흔들 축 길 {PITCH * TURNS:.0f} mm"),
        ("나사 틈(904 너트와 같음)", abs(rod_p.distance(nut_p) - CLR) < 0.01, f"{rod_p.distance(nut_p):.3f} mm"),
        ("흔들 각 5° 에 반너트가 옆으로 가는 거리", D * math.sin(math.radians(DELTA)) > CM.SC_H + CLR + 1.0, f"{D * math.sin(math.radians(DELTA)):.2f} mm (산 높이 1.2 + 틈 + 1 보다 큼)"),
        ("살 두께: 허브 십자 구멍 둘레", min(walls) >= 2.0, f"{min(walls):.2f} mm"),
        ("살 두께: 반너트 테(산 뿌리 ~ 바깥)", ring >= 2.0, f"{ring:.2f} mm"),
        ("판이 책상에 닿지 않음(틀 아래 −3.6)", low > -3.6 + 1.0, f"가장 낮은 곳 y {low:.1f}"),
        ("두 토막 + 반 부시 둘이 틀 사이에 들어감", ROD_Z2[1] + HB + 0.5 <= GAP, f"{ROD_Z2[1] + HB + 0.5:.1f} ≤ {GAP:.0f} mm"),
        ("판 사이 띄우개 = 부시 5개", abs(PLATE_DZ - T - 5 * 8.0) < 0.5, f"판 사이 {PLATE_DZ - T:.1f} mm"),
    ]
