# 031 웜과 웜기어 — 공용 903 웜이 공용 903 웜 기어(이 20개)를 돌린다. 웜 한 바퀴에 웜 기어는 이 하나(18°)만 돈다.
# 새로 뽑는 부품 없음: 웜·웜 기어는 공용 903, 웜을 받치는 받침은 264번의 「웜 받침」(264-worm-bracket.stl)을 그대로 빌려 쓴다.
# 설계표: docs/mm507-sheets/031.md (책: 웜 기어 이 30개, 속도비 1:30, 두 축이 직각)
# 틀: 5×7 틀을 바닥에 눕히고 네 모서리 구멍에 핀을 아래로 꽂아 발로 쓴다(264 와 같은 자리).
#     틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~32, y 0~48, 틀 윗면 z = 0. 웜 기어 축 = 아랫변 3번 (16,0), 웜 축 = y 16, 높이 12.
import math
import os
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 31
NAME = "웜과 웜기어"

# ── 빌려 쓰는 264 웜 받침(치수는 items/n264.py 와 같다 — 바꾸면 안 된다) ──
B_PADS = [(0.0, 16.0), (32.0, 16.0)]   # 받침 핀 구멍 = 왼변·오른변 3번
B_ZMID = 12.0                          # 웜 축 높이(틀 윗면에서)
B_EAR_X = (8.4, 12.4)                  # 귀(웜 가운데에서 x 로)
B_EAR_Y = (10.0, 22.0)                 # 귀(웜 기어 축에서 y 로)
B_BASE_T = 3.5
B_EAR_TOP = B_ZMID + P.PIN_D / 2 * math.sqrt(2) + 2.2
WHEEL_C = (16.0, 0.0)                  # 웜 기어 축 = 아랫변 3번 구멍
WORM_C = (16.0, 16.0)                  # 웜 축(x 방향)
BUSH = 8.0                             # 부시 길이
HB = 4.0                               # 반 부시 길이
WZ0 = BUSH                             # 웜 기어 아랫면(틀 윗면 위 부시 하나)
DZ = B_ZMID - (WZ0 + T / 2)            # 웜 축이 웜 기어 가운데 면보다 높은 만큼(0.1)
FEET = 7.9                             # 핀 발 높이
MU = 0.3                               # 출력 플라스틱끼리 마찰 계수(어림)


def _teardrop(cy, cz, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cy, cz).buffer(r, 48), Polygon([(cy - s, cz + s), (cy, cz + r * math.sqrt(2)), (cy + s, cz + s), (cy, cz)])])


def bracket_base():
    pads = [Point(x, y).buffer(5.0, 48) for x, y in B_PADS]
    plate = box(B_PADS[0][0], B_EAR_Y[0] - 0.3, B_PADS[1][0], B_EAR_Y[1] + 0.3)
    return unary_union(pads + [plate]).difference(unary_union([P.round_hole(x, y) for x, y in B_PADS]))


def ear_profile():
    return box(B_EAR_Y[0], 0, B_EAR_Y[1], B_EAR_TOP).difference(_teardrop(WORM_C[1], B_ZMID, P.PIN_D / 2))


def ear_boxes():
    return [box(WORM_C[0] + s * B_EAR_X[0] if s > 0 else WORM_C[0] - B_EAR_X[1], B_EAR_Y[0],
                WORM_C[0] + B_EAR_X[1] if s > 0 else WORM_C[0] - B_EAR_X[0], B_EAR_Y[1]) for s in (1, -1)]


def _load(name):
    m = trimesh.load(os.path.join(STL_DIR, name))
    return mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, dtype=np.float32),
                               tri_verts=np.asarray(m.faces, dtype=np.uint32)))


@lru_cache(None)
def wheel_solid():
    """공용 903 웜 기어(가운데 원점, z 0~7.8). 뽑아 둔 STL 이 있으면 그것을 읽는다(새로 깎으면 30초)"""
    try:
        return _load("903-worm-wheel.stl")
    except Exception:
        return CM.worm_wheel()


@lru_cache(None)
def bracket_solid():
    """264 웜 받침(틀 좌표 그대로, 바닥 z=0 = 틀 윗면)"""
    return _load("264-worm-bracket.stl")


def worm_at(phi):
    """웜(φ 돌린 것)을 조립 자리에: 축 x 방향, (y 16, z 12), 가운데 x 16"""
    return CM.worm_place(CM.worm_full(), phi).translate((WHEEL_C[0], WHEEL_C[1], WZ0 + DZ))


def wheel_at(psi):
    return wheel_solid().rotate((0, 0, psi)).translate((WHEEL_C[0], WHEEL_C[1], WZ0))


PARTS = []   # 새로 뽑는 부품 없음(공용 903 + 264 웜 받침)

GUIDE = dict(
    principle="웜은 한 줄 나사예요. 웜이 한 바퀴 돌면 나사산이 웜 기어의 이를 꼭 하나만 밀어요. 그래서 이가 20개인 웜 기어는 웜 20바퀴에 겨우 한 바퀴 돌아요. "
              "느려지는 대신 힘은 세지고, 두 축은 서로 직각이에요. 거꾸로 웜 기어를 돌려서는 웜을 돌릴 수 없어요.",
    lego=[("frame5x7", 1, "바닥에 눕힘"), ("pin", 6, "발 4, 받침 2"), ("axle5", 1, "웜 기어 축"), ("axle6", 1, "웜 축"),
          ("half_bush", 3), ("bush", 2), ("gear12", 1, "웜 손잡이")],
    steps=[
        "5×7 틀(검정)을 바닥에 눕히고 네 모서리 구멍에 핀(검정)을 아래에서 꽂아 발로 써요. 짧은 변(아랫변) 구멍을 왼쪽부터 1~5번, 긴 변은 아랫변 쪽부터 1~7번이라고 해요.",
        "264번의 웜 받침을 귀가 위로 오게 틀에 얹고, 핀 구멍 두 개를 왼변 3번·오른변 3번 구멍에 핀으로 꽂아요.",
        "5칸 축(연회색)을 아래에서 아랫변 3번 구멍에 꽂아요(틀 아래에 반 부시). 위로 부시(연회색) → 903 웜 기어 → 부시를 끼워요.",
        "903 웜(반쪽 두 조각을 붙인 것)을 6칸 축(빨강)에 끼워 웜 받침의 두 귀 구멍에 꿰면서 웜 기어의 이에 물려요. 귀 바깥에 반 부시(노랑)를 하나씩, 오른쪽 끝에 12이 기어(검정) 손잡이를 끼워요.",
        "웜 기어의 이 하나에 펜으로 점을 찍고, 손잡이를 한 바퀴씩 돌리며 점이 몇 칸 가는지 세어 봐요. 20바퀴면 점이 제자리로 와요.",
    ],
    ask=["손잡이(웜)를 10바퀴 돌리면 웜 기어는 몇 도 돌까요? 웜 기어가 한 바퀴 돌려면 손잡이를 몇 바퀴 돌려야 할까요?",
         "손잡이를 놓고 웜 기어를 손가락으로 돌려 보세요. 웜이 돌아가나요? 왜 그럴까요?"],
    note="새로 뽑을 것은 없어요. 공용 903 웜(반쪽 두 조각을 붙임)과 웜 기어, 264번의 웜 받침을 뽑아 써요(웜 받침은 바닥판이 아래, 귀가 위로 서게 뽑아요).",
    common=["903"],
    simplify=["책의 웜 기어는 이가 30개(웜 30바퀴에 한 바퀴)지만 공용 903 웜 기어는 이가 20개예요. 웜 한 바퀴에 이 하나씩 도는 것은 같아요.",
              "책 그림의 웜은 왼나사이고 웜 기어 위에 얹혀 있지만, 공용 903 웜은 오른나사이고 틀 위에 웜과 웜 기어가 나란히 눕혀 있어요. 그래서 도는 방향이 책과 반대일 수 있어요.",
              "책에는 웜 축을 받치는 축받이가 그려져 있지 않아요. 264번의 웜 받침 귀 두 개가 웜 축을 받쳐요."],
)


# ═════════════ 계산 ═════════════
def lock_numbers():
    lead = math.radians(CM.WM_LEAD_DEG)
    phi_f = math.atan(MU / math.cos(math.radians(20)))    # 이 비탈(20°)이 있어 마찰각이 조금 커진다
    eff_fwd = math.tan(lead) / math.tan(lead + phi_f)
    return math.degrees(lead), math.degrees(phi_f), eff_fwd


# ═════════════ 그림 ═════════════
@lru_cache(None)
def wheel_plan():
    return man_slice(wheel_solid(), T / 2)


def _top_scene(f, phi=0.0):
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    f.printed(bracket_base(), 0.6, "hp2")
    for e in ear_boxes():
        f.printed(e)
    f.printed(mv(rot(wheel_plan(), phi / CM.WM_Z), *WHEEL_C))
    sil = man_project(worm_at(phi))
    f.printed(sil.intersection(box(-30, -30, 70, 70)), 1.0, "hp2")
    f.lego(box(WORM_C[0] - 12.4 - HB, WORM_C[1] - 3, WORM_C[0] - 12.4, WORM_C[1] + 3), "half_bush", 1.0, 0.8)
    f.lego(box(WORM_C[0] + 12.4, WORM_C[1] - 3, WORM_C[0] + 12.4 + HB, WORM_C[1] + 3), "half_bush", 1.0, 0.8)
    f.lego(box(WORM_C[0] + 12.4 + HB, WORM_C[1] - 7.5, WORM_C[0] + 12.4 + HB + T, WORM_C[1] + 7.5), "gear12", 1.0, 0.9)
    for x, y in B_PADS + [(0, 0), (32, 0), (0, 48), (32, 48)]:
        f.pin(x, y)
    f.axle(*WHEEL_C, 0, key="axle5")
    hole_numbers(f, bot, dy=-7.5)
    hole_numbers(f, left, dx=-7.5, dy=-1.0)


def _side_scene(f):
    """오른쪽 옆에서 본 모습(웜 축 방향): 가로 = 틀 긴 변 방향 y, 세로 z(틀 윗면 0)"""
    f.lego(box(-3.6, -T, 51.6, 0), "frame5x7", 0.95)
    for y in (0.0, 48.0):
        f.lego(box(y - 2.4, -T - FEET, y + 2.4, -T), "pin", 1.0, 0.8)
    f.lego(box(-2.4, -T - HB, 2.4, -T - HB + 5 * STUD - 0.2), "axle5", 1.0, 0.8)
    f.lego(box(-3.0, -T - HB, 3.0, -T), "half_bush", 1.0, 0.8)
    f.lego(box(-3.6, 0, 3.6, BUSH), "bush", 1.0, 0.8)
    f.printed(box(-CM.WHEEL_RA, WZ0, CM.WHEEL_RA, WZ0 + T))
    f.lego(box(-3.6, WZ0 + T, 3.6, WZ0 + T + BUSH), "bush", 1.0, 0.8)
    f.printed(mv(Point(0, 0).buffer(CM.WM_RP + CM.WM_M, 64), WORM_C[1], B_ZMID), 0.9, "hp2")
    f.path(mv(Point(0, 0).buffer(CM.WM_RP - 1.25 * CM.WM_M, 64), WORM_C[1], B_ZMID), "none", LC.PRINT_STROKE, 0.7, dash="2 2")
    f.printed(ear_profile(), 0.35)
    f.axle(WORM_C[1], B_ZMID, 45, key="axle6")


def draw():
    out = []
    f = Fig(860, 600)
    f.text(20, 32, "031 쓰는 출력 부품 — 새로 뽑을 것 없음 (공용 903 웜·웜 기어 + 264번 웜 받침)", "h", "start", px=True)
    f.at(150, 210, 5.4)
    f.printed(wheel_plan())
    cross_mark(f, 0, 0)
    f.dimension(-CM.WHEEL_RA, 13.5, CM.WHEEL_RA, 13.5, f"Ø{2 * CM.WHEEL_RA:.0f}", (0, -6))
    f.text(0, -15.5, "903 웜 기어: 이 20개, 십자 구멍", "t")
    f.text(0, -19.8, "공용 903 — 1개", "s")
    f.at(400, 210, 5.4)
    side = man_project(CM.worm_full().rotate((0, 90, 0)))
    x0, y0, x1, y1 = side.bounds
    f.printed(mv(side, -(x0 + x1) / 2, -(y0 + y1) / 2), 1.0, "hp2")
    f.dimension(-CM.WM_LEN / 2, 9.5, CM.WM_LEN / 2, 9.5, f"{CM.WM_LEN:.1f}", (0, -6))
    f.text(0, -15.5, f"903 웜: 한 줄 오른나사, 피치 {CM.WM_P:.2f}", "t")
    f.text(0, -19.8, "공용 903 — 반쪽 두 조각을 붙여 한 벌", "s")
    f.at(690, 220, 3.2)
    f.printed(mv(bracket_base(), -16, -16))
    for e in ear_boxes():
        f.printed(mv(e, -16, -16), 1.0, "hp2")
    f.text(0, -16, "264번 웜 받침(위에서 본 모습)", "s")
    f.text(0, -21, "빌려 쓰기 — 1개", "s")
    f.at(650, 470, 5.0)
    f.printed(ear_profile())
    f.text(16, -5, "귀 옆모습(물방울 구멍)", "s")
    f.dimension(B_EAR_Y[1] + 2, 0, B_EAR_Y[1] + 2, B_ZMID, f"{B_ZMID:.0f}", (16, 4))
    notes(f, 380, ["축 사이 16 mm(= 2칸): 웜 피치 반지름 6 + 웜 기어 피치 반지름 10.",
                   "웜 한 바퀴 = 나사산이 한 피치(3.14 mm) 밀림 = 웜 기어 이 하나 = 18°.",
                   "264번 웜 받침: 귀 두 개가 웜 축을 틀 윗면에서 12 mm 높이에 받쳐요.",
                   "웜 기어는 틀 위 부시(8 mm) 위에 얹혀 가운데 높이가 11.9 mm 예요.",
                   "모두 이미 있는 STL 이에요. 이 번호만을 위해 새로 뽑을 것은 없어요."], x=20)
    out.append(f.save("031-parts.svg", "031 웜과 웜기어 부품 그림"))

    f = Fig(880, 700)
    f.text(20, 32, "031 조립 — 왼쪽: 위에서 본 모습(틀은 바닥에 눕힘), 오른쪽: 오른쪽 옆에서 본 모습", "h", "start", px=True)
    f.at(190, 400, 5.2)
    _top_scene(f)
    f.label(16 + 8, 3, 46, -6, "903 웜 기어(이 20개)", "start")
    f.label(WORM_C[0] + 3, WORM_C[1] + 6, 46, 30, "903 웜", "start")
    f.label(WORM_C[0] + 10, B_EAR_Y[1], 46, 40, "264 웜 받침 귀", "start")
    f.label(0, 16, -10, 30, "받침 핀 = 왼변 3번", "end")
    f.label(16, 0, 8, -16, "웜 기어 축 = 아랫변 3번", "end")
    f.label(32, 48, 46, 52, "발: 네 모서리 핀(아래로)", "start")
    f.label(WORM_C[0] + 18, WORM_C[1] + 7.5, 46, 22, "12이 기어 손잡이", "start")
    f.at(620, 380, 4.8)
    _side_scene(f)
    f.label(-CM.WHEEL_RA, WZ0 + T / 2, -14, 30, "903 웜 기어", "end")
    f.label(WORM_C[1] + 5, B_ZMID + 5, 28, 34, "903 웜(끝모습)", "start")
    f.label(B_EAR_Y[1], 3, 28, 8, "웜 받침 귀", "start")
    f.label(3.6, WZ0 + T + 6, 10, 42, "부시", "start")
    f.label(-3.6, 4, -12, 4, "부시", "end")
    f.text(24, -26, "웜 축(높이 12)과 웜 기어 가운데(11.9)가 같은 높이", "s")
    y = notes(f, 580, ["웜 기어 축(5칸 축) 차례(아래 → 위): 반 부시 → 틀 → 부시 → 903 웜 기어 → 부시.",
                       "웜 축(6칸 축): 반 부시 → 귀 → 903 웜 → 귀 → 반 부시 → 12이 기어 손잡이. 손잡이 1바퀴에 웜 기어는 18°."])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "903 웜 반쪽", "한 벌(공용)", man_project(CM.worm_halves())), ("print", "903 웜 기어", "1개(공용)", wheel_plan()),
             ("print", "264번 웜 받침", "1개(빌림)", bracket_base())])
    out.append(f.save("031-assembly.svg", "031 웜과 웜기어 조립 그림"))
    return out


def check():
    phis = list(range(0, 360, 30))
    ov = max((worm_at(p) ^ wheel_at(p / CM.WM_Z)).volume() for p in phis)
    wrong = (worm_at(90.0) ^ wheel_at(-90.0 / CM.WM_Z)).volume()
    br = bracket_solid()
    ov_bw = max((br ^ worm_at(p)).volume() for p in (0, 90, 180, 270))
    ov_bwh = (br ^ wheel_at(0)).volume()
    gap_ear = B_EAR_X[0] - CM.WM_LEN / 2
    ear_wheel = min(Point(*WHEEL_C).distance(e) for e in ear_boxes()) - CM.WHEEL_RA
    lead, phif, eff = lock_numbers()
    axle5 = HB + T + BUSH + T + BUSH
    axle6 = 2 * (B_EAR_X[1] + HB) + T
    return [
        ("속도비: 웜 1바퀴에 웜 기어 이 하나", abs(360 / CM.WM_Z - 18) < 1e-9, f"웜 1바퀴 → {360 / CM.WM_Z:.0f}°, 웜 20바퀴 → 1바퀴 (20 : 1)"),
        ("903 웜 ↔ 웜 기어 겹침 0(웜 30° 마다 한 바퀴)", ov < 0.05, f"가장 많이 겹칠 때 {ov:.3f} mm³ (웜 축이 기어 가운데보다 {DZ:.1f} mm 높음)"),
        ("실제로 맞물림(반대로 돌리면 파고듦)", wrong > 2, f"{wrong:.1f} mm³"),
        ("웜 받침 ↔ 웜·웜 기어 겹침 0", ov_bw < 0.01 and ov_bwh < 0.01, f"웜 {ov_bw:.3f} / 웜 기어 {ov_bwh:.3f} mm³"),
        ("웜이 두 귀 사이에 들어감", gap_ear >= 0.3, f"한쪽 틈 {gap_ear:.1f} mm"),
        ("웜 받침 귀 ↔ 웜 기어 틈", ear_wheel >= 1.5, f"{ear_wheel:.1f} mm"),
        ("거꾸로 돌릴 수 없음(웜 기어로 웜을 못 돌림)", lead < phif,
         f"웜 리드각 {lead:.2f}° < 마찰각 {phif:.1f}°(마찰 계수 {MU} 어림) → 웜 기어 쪽에서 밀면 미끄러지지 않고 걸려요"),
        ("웜으로 돌릴 때 힘 전달 효율(어림)", 0.1 < eff < 0.5, f"약 {eff * 100:.0f}% — 20배 느려지고 힘은 약 {20 * eff:.0f}배"),
        ("발 높이 ≥ 틀 아래 반 부시", FEET > HB + 0.5, f"핀 발 {FEET} mm, 반 부시 {HB:.0f} mm"),
        ("5칸 축 길이", axle5 <= 5 * STUD, f"{axle5:.1f} ≤ 40 mm"),
        ("6칸 축 길이(손잡이까지)", axle6 <= 6 * STUD, f"{axle6:.1f} ≤ 48 mm"),
        ("축·핀 자리가 틀 구멍", WHEEL_C == (16.0, 0.0) and B_PADS == [(0.0, 16.0), (32.0, 16.0)], "웜 기어 축 아랫변 3번, 받침 핀 왼변·오른변 3번"),
    ]
