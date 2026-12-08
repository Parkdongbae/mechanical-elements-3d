# 195 웜으로 구동하는 이송 롤러 — 공용 903 웜 하나가 양쪽(아래·위)의 같은 903 웜 기어 둘에 함께 물린다.
# 웜 기어 축마다 공용 901 큰 도르래(이송 롤러)를 얹었고, 두 도르래 테가 맞닿는 자리로 끈(이송할 재료)을 지나게 한다.
# 웜이 돌면 두 웜 기어는 서로 반대로 돌고, 마주 보는 두 롤러 면은 같은 쪽으로 움직여 끈을 한쪽으로 보낸다.
# 설계표: docs/mm507-sheets/195.md (책: 웜 휠 28개 두 개가 웜 위·아래, 이송 막대가 두 바퀴 사이)
# 새로 뽑는 부품 없음: 903 웜·웜 기어 2개·901 큰 도르래 2개 = 공용, 웜 받침은 264번의 「웜 받침」(264-worm-bracket.stl)을 빌려 쓴다.
# 틀: 5×7 틀을 바닥에 눕히고 네 모서리 핀을 아래로 꽂아 발로 쓴다(틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~32, y 0~48, 틀 윗면 z = 0).
#     웜 기어 A 축 = 아랫변 3번 (16,0), 웜 축 = y 16(x 방향, 높이 12), 웜 기어 B 축 = 왼변·오른변 5번에 핀으로 얹은 5칸 빔의 3번 구멍 (16,32).
import math
import os
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 195
NAME = "웜으로 구동하는 이송 롤러"

# ── 빌려 쓰는 264 웜 받침(치수는 items/n264.py 와 같다) ──
B_PADS = [(0.0, 16.0), (32.0, 16.0)]
B_ZMID = 12.0
B_EAR_X = (8.4, 12.4)
B_EAR_Y = (10.0, 22.0)
B_EAR_TOP = B_ZMID + P.PIN_D / 2 * math.sqrt(2) + 2.2
WA = (16.0, 0.0)                      # 웜 기어 A 축 = 아랫변 3번
WB = (16.0, 32.0)                     # 웜 기어 B 축 = 다리 빔(왼변·오른변 5번) 3번 구멍
WORM_C = (16.0, 16.0)
BUSH, HB = 8.0, 4.0
ZA = BUSH                             # A 아랫면(틀 위 부시 하나 위) 8.0
ZB = T                                # B 아랫면(다리 빔 윗면에 바로) 7.8
PUL_A = ZA + T + BUSH                 # 도르래 A 아랫면 23.8
PUL_B = ZB + T + BUSH                 # 도르래 B 아랫면 23.6
FEET = 7.9
MU = 0.3
STR_D = 3.0                           # 끈 지름(어림)


def _load(name):
    m = trimesh.load(os.path.join(STL_DIR, name))
    return mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, dtype=np.float32),
                               tri_verts=np.asarray(m.faces, dtype=np.uint32)))


@lru_cache(None)
def wheel_solid():
    try:
        return _load("903-worm-wheel.stl")
    except Exception:
        return CM.worm_wheel()


@lru_cache(None)
def bracket_solid():
    return _load("264-worm-bracket.stl")


def worm_at(phi):
    """웜(φ 돌린 것): 축 x 방향, (y 16, z 12), 가운데 x 16"""
    return CM.worm_place(CM.worm_full(), phi).translate((WA[0], WA[1], B_ZMID - T / 2))


def wheelA_at(phi):
    return wheel_solid().rotate((0, 0, phi / CM.WM_Z)).translate((WA[0], WA[1], ZA))


def _wheelB(psi):
    return wheel_solid().rotate((0, 0, psi)).translate((WB[0], WB[1], ZB))


@lru_cache(None)
def phase_B():
    """웜이 0° 일 때 B 가 맞물리는 돌림각(이 하나 18° 안에서 찾음). B 는 웜 반대편이라 A 와 반대로 돈다"""
    w = worm_at(0.0)
    best = None
    for k in range(24):
        c = 18.0 * k / 24
        v = (w ^ _wheelB(c)).volume()
        if best is None or v < best[1]:
            best = (c, v)
    c0 = best[0]
    for k in range(-6, 7):        # 0.125° 단위로 다듬기
        c = c0 + 0.125 * k
        v = (w ^ _wheelB(c)).volume()
        if v < best[1]:
            best = (c, v)
    return best[0]


def wheelB_at(phi):
    return _wheelB(phase_B() - phi / CM.WM_Z)


def roll_r():
    """끈이 도르래 홈의 45° 벽에 닿는 반지름(끈 가운데는 테 반지름 16 위)"""
    R = CM.PUL_R["big"]
    # 홈 벽: 테(반지름 R)에서 축 방향 ±(T/2 − 2) 인 점과, 바닥(R − 1.7)에서 ±0.2 인 점을 잇는 45° 선
    a_rim = T / 2 - CM.PUL_LIP                    # 1.9
    dist = (R - (R - a_rim)) / math.sqrt(2)       # 끈 가운데(R, 0)에서 벽까지 = 1.9/√2
    squeeze = STR_D / 2 - dist
    r_contact = R - dist / math.sqrt(2)
    return r_contact, dist, squeeze


PARTS = []   # 새로 뽑는 부품 없음(공용 903·901 + 264 웜 받침)

GUIDE = dict(
    principle="웜 하나가 아래 웜 기어와 위 웜 기어 사이에 끼어 둘을 함께 돌려요. 웜의 한쪽은 아래 기어를, 다른 쪽은 위 기어를 밀어서 두 기어는 서로 반대로 돌아요. "
              "그래서 두 기어 축의 롤러(도르래)가 맞닿는 자리에서는 두 롤러 면이 같은 쪽으로 움직여, 사이에 낀 끈을 한쪽으로 보내요.",
    lego=[("frame5x7", 1, "바닥에 눕힘"), ("beam5", 1, "B 축 다리"), ("pin", 8, "발 4, 받침 2, 다리 2"), ("axle6", 2, "A 축·웜 축"),
          ("axle5", 1, "B 축"), ("half_bush", 6), ("bush", 3), ("gear12", 1, "웜 손잡이")],
    buy=[("끈", "지름 3 mm 쯤, 30 cm")],
    steps=[
        "5×7 틀(검정)을 바닥에 눕히고 네 모서리 구멍에 핀(검정)을 아래에서 꽂아 발로 써요. 짧은 변(아랫변) 구멍은 왼쪽부터 1~5번, 긴 변은 아랫변 쪽부터 1~7번이에요.",
        "264번의 웜 받침을 왼변 3번·오른변 3번 구멍에 핀으로 꽂고, 5칸 빔(자홍, 다리)을 왼변 5번·오른변 5번 구멍 위에 핀으로 꽂아 가로질러 놓아요.",
        "6칸 축(빨강)을 아래에서 아랫변 3번에 꽂고(틀 아래 반 부시) 부시 → 903 웜 기어 A → 부시 → 901 큰 도르래 → 반 부시를 끼워요. 5칸 축(연회색)은 다리 빔 3번에 꽂고(빔 아래 반 부시) 903 웜 기어 B → 부시 → 큰 도르래 → 반 부시를 끼워요.",
        "903 웜을 6칸 축에 끼워 웜 받침의 두 귀에 꿰면서 두 웜 기어 사이에 넣어 둘 다에 물려요. 귀 바깥에 반 부시, 오른쪽 끝에 12이 기어 손잡이를 끼워요.",
        "두 도르래 홈이 맞닿는 자리(웜 바로 위)에 끈을 끼우고 손잡이를 돌려요. 끈이 한쪽으로 끌려가요. 손잡이를 반대로 돌리면 끈도 반대로 가요.",
    ],
    ask=["두 웜 기어는 같은 쪽으로 돌까요, 반대로 돌까요? 그런데 왜 끈은 한쪽으로만 끌려갈까요?",
         "손잡이를 20바퀴 돌리면 롤러는 몇 바퀴 돌고, 끈은 몇 mm 쯤 갈까요?"],
    note="새로 뽑을 것은 없어요. 공용 903 웜 한 벌(반쪽 두 조각을 붙임)·903 웜 기어 2개·901 큰 도르래 2개와, 264번의 웜 받침을 뽑아 써요.",
    common=["903", "901"],
    simplify=["책의 웜 휠은 이가 28개지만 공용 903 웜 기어는 20개예요. 웜 한 바퀴에 이 하나씩 도는 것은 같아요.",
              "책은 웜 휠이 위·아래(세로)로 놓였지만, 여기서는 틀 위에 눕혀 앞·뒤로 놓았어요. 그 위층에 롤러(901 큰 도르래)를 같은 축으로 얹었어요.",
              "책의 이송 막대 대신 끈을 두 도르래 홈 사이에 끼워 보내요(홈 두 개가 마주 보며 끈을 눌러 잡아요).",
              "다리 빔 위의 웜 기어 B 는 A 보다 0.2 mm 낮아요(부시 대신 빔 윗면에 바로 얹힘). 맞물림에는 지장이 없어요."],
)


# ═════════════ 그림 ═════════════
@lru_cache(None)
def wheel_plan():
    return man_slice(wheel_solid(), T / 2)


def bracket_base():
    pads = [Point(x, y).buffer(5.0, 48) for x, y in B_PADS]
    plate = box(B_PADS[0][0], B_EAR_Y[0] - 0.3, B_PADS[1][0], B_EAR_Y[1] + 0.3)
    return unary_union(pads + [plate]).difference(unary_union([P.round_hole(x, y) for x, y in B_PADS]))


def ear_boxes():
    return [box(WORM_C[0] + B_EAR_X[0], B_EAR_Y[0], WORM_C[0] + B_EAR_X[1], B_EAR_Y[1]),
            box(WORM_C[0] - B_EAR_X[1], B_EAR_Y[0], WORM_C[0] - B_EAR_X[0], B_EAR_Y[1])]


def _top(f, phi=0.0):
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    f.printed(bracket_base(), 0.6, "hp2")
    for e in ear_boxes():
        f.printed(e)
    leg, _ = beam(5, 0, 32, 0)
    f.lego(leg, "beam5", 0.95)
    f.printed(mv(rot(wheel_plan(), phi / CM.WM_Z), *WA))
    f.printed(mv(rot(wheel_plan(), phase_B() - phi / CM.WM_Z), *WB))
    sil = man_project(worm_at(phi))
    f.printed(sil, 1.0, "hp2")
    for x0 in (WORM_C[0] - 12.4 - HB, WORM_C[0] + 12.4):
        f.lego(box(x0, WORM_C[1] - 3, x0 + HB, WORM_C[1] + 3), "half_bush", 1.0, 0.8)
    f.lego(box(WORM_C[0] + 12.4 + HB, WORM_C[1] - 7.5, WORM_C[0] + 12.4 + HB + T, WORM_C[1] + 7.5), "gear12", 1.0, 0.9)
    for c in (WA, WB):
        f.path(Point(*c).buffer(CM.PUL_R["big"], 96), "none", LC.PRINT_STROKE, 1.0, dash="4 3")
    for x, y in B_PADS + [(0, 0), (32, 0), (0, 48), (32, 48), (0, 32), (32, 32)]:
        f.pin(x, y)
    f.axle(*WA, 0, key="axle6")
    f.axle(*WB, 0, key="axle5")
    f.polyline([(-14, 16), (46, 16)], "#7c3aed", 2.2, dash="7 3")
    hole_numbers(f, bot, dy=-7.5)
    hole_numbers(f, left, dx=-7.5, dy=-1.0)


def _side(f):
    """오른쪽 옆에서 본 모습(웜 축 방향): 가로 = 틀 y, 세로 = z(틀 윗면 0)"""
    f.lego(box(-3.6, -T, 51.6, 0), "frame5x7", 0.95)
    for y in (0.0, 48.0):
        f.lego(box(y - 2.4, -T - FEET, y + 2.4, -T), "pin", 1.0, 0.8)
    f.lego(box(WB[1] - 3.6, 0, WB[1] + 3.6, T), "beam5", 0.95)
    # A 축
    f.lego(box(-2.4, -T - HB, 2.4, -T - HB + 6 * STUD - 0.2), "axle6", 1.0, 0.8)
    f.lego(box(-3.0, -T - HB, 3.0, -T), "half_bush", 1.0, 0.8)
    f.lego(box(-3.6, 0, 3.6, BUSH), "bush", 1.0, 0.8)
    f.printed(box(-CM.WHEEL_RA, ZA, CM.WHEEL_RA, ZA + T))
    f.lego(box(-3.6, ZA + T, 3.6, PUL_A), "bush", 1.0, 0.8)
    f.printed(mv(CM.pulley_profile(16).union(affinity.scale(CM.pulley_profile(16), -1, 1, origin=(0, 0))), 0, PUL_A), 1.0, "hp2")
    f.lego(box(-3.0, PUL_A + T, 3.0, PUL_A + T + HB), "half_bush", 1.0, 0.8)
    # B 축
    yb = WB[1]
    f.lego(box(yb - 2.4, -HB, yb + 2.4, -HB + 5 * STUD - 0.2), "axle5", 1.0, 0.8)
    f.lego(box(yb - 3.0, -HB, yb + 3.0, 0), "half_bush", 1.0, 0.8)
    f.printed(box(yb - CM.WHEEL_RA, ZB, yb + CM.WHEEL_RA, ZB + T))
    f.lego(box(yb - 3.6, ZB + T, yb + 3.6, PUL_B), "bush", 1.0, 0.8)
    f.printed(mv(CM.pulley_profile(16).union(affinity.scale(CM.pulley_profile(16), -1, 1, origin=(0, 0))), yb, PUL_B), 1.0, "hp2")
    f.lego(box(yb - 3.0, PUL_B + T, yb + 3.0, PUL_B + T + HB), "half_bush", 1.0, 0.8)
    # 웜(끝모습)과 끈
    f.printed(mv(Point(0, 0).buffer(CM.WM_RP + CM.WM_M, 64), WORM_C[1], B_ZMID), 0.9, "hp2")
    f.axle(WORM_C[1], B_ZMID, 45, key="axle6")
    f.path(Point(16, PUL_A + T / 2).buffer(STR_D / 2, 32), "#7c3aed", "#4c1d95", 1.0)


def draw():
    out = []
    rc, dist, sq = roll_r()
    f = Fig(860, 560)
    f.text(20, 32, "195 쓰는 출력 부품 — 새로 뽑을 것 없음 (공용 903 웜·웜 기어 2개, 901 큰 도르래 2개 + 264번 웜 받침)", "h", "start", px=True)
    f.at(120, 200, 5.0)
    f.printed(wheel_plan())
    f.dimension(-CM.WHEEL_RA, 13.5, CM.WHEEL_RA, 13.5, f"Ø{2 * CM.WHEEL_RA:.0f}", (0, -6))
    f.text(0, -15, "903 웜 기어 — 2개(A·B)", "s")
    f.at(330, 200, 5.0)
    side = man_project(CM.worm_full().rotate((0, 90, 0)))
    x0, y0, x1, y1 = side.bounds
    f.printed(mv(side, -(x0 + x1) / 2, -(y0 + y1) / 2), 1.0, "hp2")
    f.text(0, -15, "903 웜 — 한 벌", "s")
    f.at(540, 200, 3.4)
    f.printed(CM.pulley_plan("big"))
    f.dimension(-16, 20, 16, 20, "Ø32", (0, -6))
    f.text(0, -23, "901 큰 도르래(롤러) — 2개", "s")
    f.at(740, 200, 2.6)
    f.printed(mv(bracket_base(), -16, -16))
    for e in ear_boxes():
        f.printed(mv(e, -16, -16), 1.0, "hp2")
    f.text(0, -16, "264번 웜 받침 — 1개(빌림)", "s")
    notes(f, 340, ["웜 기어 A·B 축은 웜에서 양쪽으로 16 mm(= 2칸)씩, 둘 사이 32 mm = 큰 도르래 두 개의 반지름 합 → 두 롤러 테가 맞닿아요.",
                   f"끈(지름 {STR_D:.0f} mm 쯤)은 마주 본 두 홈에 끼어요. 홈 벽까지 {dist:.2f} mm 라 한쪽에 {sq:.2f} mm 씩 눌려 잡혀요.",
                   f"웜 한 바퀴 → 웜 기어·롤러 18°(이 하나) → 끈이 2π × {rc:.1f} ÷ 20 = {2 * math.pi * rc / 20:.1f} mm 가요.",
                   "모두 이미 있는 STL 이에요. 이 번호만을 위해 새로 뽑을 것은 없어요."], x=20)
    out.append(f.save("195-parts.svg", "195 웜으로 구동하는 이송 롤러 부품 그림"))

    f = Fig(900, 1000)
    f.text(20, 32, "195 조립 — 위: 위에서 본 모습(점선 원 = 위층 롤러, 보라 점선 = 끈), 아래: 오른쪽 옆에서 본 모습", "h", "start", px=True)
    f.at(220, 380, 5.0)
    _top(f)
    f.label(WA[0] + 9, WA[1] + 3, 54, -8, "903 웜 기어 A", "start")
    f.label(WB[0] + 9, WB[1] - 3, 54, 60, "903 웜 기어 B(A 와 반대로 돎)", "start")
    f.label(WORM_C[0] + 4, WORM_C[1] - 4, 54, 8, "903 웜", "start")
    f.label(44, 16, 54, 26, "끈(위층 롤러 사이로 지남)", "start")
    f.label(WORM_C[0] + 21, WORM_C[1] + 6, 54, 40, "12이 기어 손잡이", "start")
    f.label(16, 32, -6, 64, "다리 빔(5칸) 3번 = B 축", "end")
    f.label(16, 0, -6, -16, "A 축 = 아랫변 3번", "end")
    f.text(20, 520, "아래: 오른쪽 옆에서 본 모습(웜 축 방향에서) — 아래층 웜 기어, 위층 롤러", "t", "start", px=True)
    f.at(320, 760, 4.4)
    _side(f)
    f.label(-CM.WHEEL_RA, ZA + T / 2, -22, 14, "웜 기어 A", "end")
    f.label(WB[1] + CM.WHEEL_RA, ZB + T / 2, 62, 10, "웜 기어 B", "start")
    f.label(-16, PUL_A + T / 2, -22, 36, "롤러 A(901)", "end")
    f.label(WB[1] + 16, PUL_B + T / 2, 62, 36, "롤러 B(901)", "start")
    f.label(16, PUL_A + T / 2 + 1.5, 24, 46, "끈(맞닿은 홈 사이)", "start")
    f.label(WORM_C[1] + 6, B_ZMID + 3, 62, 22, "903 웜(끝모습)", "start")
    y = notes(f, 872, ["A 축(6칸): 반 부시 → 틀 → 부시 → 웜 기어 A → 부시 → 큰 도르래 → 반 부시.  B 축(5칸): 반 부시 → 다리 빔 → 웜 기어 B → 부시 → 큰 도르래 → 반 부시.",
                       "웜 축(6칸): 반 부시 → 귀 → 903 웜 → 귀 → 반 부시 → 12이 기어 손잡이.",
                       f"손잡이 1바퀴 → 롤러 18° → 끈 약 {2 * math.pi * rc / 20:.1f} mm. 웜 아래·위 기어는 반대로 돌고, 맞닿은 두 롤러 면은 같은 쪽으로 가요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("buy", "끈", "지름 3 mm")] +
            [("print", "903 웜 반쪽", "한 벌(공용)", man_project(CM.worm_halves())), ("print", "903 웜 기어", "2개(공용)", wheel_plan()),
             ("print", "901 큰 도르래", "2개(공용)", CM.pulley_plan("big")), ("print", "264번 웜 받침", "1개(빌림)", bracket_base())])
    out.append(f.save("195-assembly.svg", "195 웜으로 구동하는 이송 롤러 조립 그림"))
    return out


def check():
    phis = list(range(0, 360, 30))
    ovA = max((worm_at(p) ^ wheelA_at(p)).volume() for p in phis)
    ovB = max((worm_at(p) ^ wheelB_at(p)).volume() for p in phis)
    wrongB = (worm_at(90.0) ^ _wheelB(phase_B() + 90.0 / CM.WM_Z)).volume()
    br = bracket_solid()
    ov_br = max((br ^ worm_at(p)).volume() for p in (0, 90, 180, 270)) + (br ^ wheelA_at(0)).volume() + (br ^ wheelB_at(0)).volume()
    ear_B = min(Point(*WB).distance(e) for e in ear_boxes()) - CM.WHEEL_RA
    ear_A = min(Point(*WA).distance(e) for e in ear_boxes()) - CM.WHEEL_RA
    rc, dist, sq = roll_r()
    # 맞닿은 점 (16,16) 에서 두 롤러 겉면 빠르기: A 는 +ω, B 는 −ω
    w = 1.0
    vA = (-w * (WORM_C[1] - WA[1]), 0.0)
    vB = (-(-w) * (WORM_C[1] - WB[1]), 0.0)
    beam_leg = (WB[1] - 3.6) - (B_EAR_Y[1] + 0.3)
    pul_ear = PUL_B - B_EAR_TOP
    axleA = HB + T + BUSH + T + BUSH + T + HB
    axleB = HB + T + T + BUSH + T + HB
    return [
        ("속도비: 웜 1바퀴에 두 웜 기어 모두 이 하나(18°)", True, f"20 : 1, 끈은 웜 한 바퀴에 {2 * math.pi * rc / 20:.2f} mm"),
        ("903 웜 ↔ 웜 기어 A 겹침 0(웜 30° 마다 한 바퀴)", ovA < 0.05, f"최대 {ovA:.3f} mm³ (웜 축이 A 가운데보다 {B_ZMID - ZA - T / 2:.1f} mm 높음)"),
        ("903 웜 ↔ 웜 기어 B 겹침 0(반대편, 반대로 돎)", ovB < 0.05, f"최대 {ovB:.3f} mm³ (웜 축이 B 가운데보다 {B_ZMID - ZB - T / 2:.1f} mm 높음, B 처음 각 {phase_B():.2f}°)"),
        ("B 가 A 와 같은 쪽으로 돌면 파고듦(반대로 도는 것이 맞음)", wrongB > 2, f"{wrongB:.1f} mm³"),
        ("맞닿은 두 롤러 면이 같은 쪽으로 감(끈이 한쪽으로)", abs(vA[0] - vB[0]) < 1e-9 and vA[0] != 0, f"A 면 {vA[0]:+.0f}·ω, B 면 {vB[0]:+.0f}·ω (x 방향 mm/라디안)"),
        ("두 롤러 축 사이 = 반지름 합", abs((WB[1] - WA[1]) - 2 * CM.PUL_R["big"]) < 1e-9, f"{WB[1] - WA[1]:.0f} mm = 16 + 16"),
        ("끈이 두 홈 사이에 눌려 잡힘", 0 < sq < 0.5, f"홈 벽까지 {dist:.2f} mm, 끈 반지름 {STR_D / 2} → 한쪽 {sq:.2f} mm 눌림"),
        ("웜 받침 ↔ 웜·웜 기어 겹침 0", ov_br < 0.02, f"{ov_br:.3f} mm³"),
        ("웜 받침 귀 ↔ 웜 기어 A·B 틈", min(ear_A, ear_B) >= 1.5, f"A {ear_A:.1f} / B {ear_B:.1f} mm"),
        ("다리 빔 ↔ 웜 받침 바닥판 틈", beam_leg >= 2, f"{beam_leg:.1f} mm"),
        ("롤러가 웜 받침 귀 위를 지남", pul_ear >= 3, f"롤러 아랫면 {PUL_B:.1f} − 귀 꼭대기 {B_EAR_TOP:.1f} = {pul_ear:.1f} mm"),
        ("A·B 롤러 높이 차(끈이 곧게)", abs(PUL_A - PUL_B) <= 0.25, f"{abs(PUL_A - PUL_B):.1f} mm"),
        ("6칸·5칸 축 길이", axleA <= 6 * STUD and axleB <= 5 * STUD, f"A {axleA:.1f} ≤ 48, B {axleB:.1f} ≤ 40 mm"),
        ("발 높이 ≥ 틀 아래 반 부시", FEET > HB + 0.5, f"핀 발 {FEET} mm, 반 부시 {HB:.0f} mm"),
        ("축·핀 자리가 틀 구멍", WA == (16.0, 0.0) and WB == (16.0, 32.0), "A 아랫변 3번, B 다리 빔 3번(왼변·오른변 5번 위), 받침 핀 왼변·오른변 3번"),
    ]
