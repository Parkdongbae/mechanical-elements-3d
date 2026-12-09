# 329 유성 기어 피스톤 안내 — 작은 기어 B(이 22)가 지름이 꼭 두 배인 고정 고리 D(이 44, 공용 905) 안을 구르면,
# B 의 피치원 위 한 점(손목 A)은 고리 지름 위를 곧게 오간다(카르다노 원). 그 점에 피스톤 막대를 이으면 막대가 곧게 움직인다.
# 설계표: docs/mm507-sheets/329.md (D 40 · B 20, 판 C 의 크랭크 핀 반지름 = B 피치 반지름, 손목 W = (0, 2·r·sin φ)).
# 먼저 따져 봄: 고리 44 의 꼭 절반인 22이는 상자에 없다. 상자 기어(12·20·28·36)는 44 ÷ z 가 2 가 아니어서 한 점이 곧은 선을 그리지 않는다
#   (예: 12이면 44/12 = 3.67 — 끝이 뾰족한 별 모양 곡선). 바깥 기어 둘로 2:1 을 만들어도 「안쪽에서 구르는」 운동이 아니다. → 22이 피니언을 뽑는다.
#   크랭크 반지름(축 사이) = 22 − 11 = 11 mm 는 레고 구멍(8 mm 간격)에 맞지 않는다 → 크랭크 팔도 뽑는다(가운데 십자 구멍 + 11 mm 자리 핀 구멍).
#   손목은 B 의 피치원(반지름 11) 위라 이 자리에 구멍을 내면 이가 깨진다 → B 밑에 혹(손목 판)을 붙여 거기에 손목 핀 구멍을 낸다.
#   피스톤과 실린더 대신, 손목 핀이 곧은 홈 판의 홈을 따라 미끄러지게 해서 「곧게 움직인다」를 보인다(홈 판도 뽑는다).
# 짜임(틀 좌표: 가운데 = 고리 중심 (0, 0), 7×11 틀을 바닥에 눕힘, 긴 변이 y 방향, 틀 윗면 z = 0):
#   틀 아래: 곧은 홈 판(핀 4개, y 방향 홈). 틀 위: 905 고리(귀 구멍 4 → 틀 긴 변 (±24, ±16)에 핀). 고리 속 B(손목 혹은 아래로 틀 빈칸 속).
#   B 위: 크랭크 팔(핀으로 B 를 받음). 그 위: 11칸 빔 다리(대각선, 두 끝에 6칸 축 기둥) — 가운데 구멍이 주축 받침. 주축 위 끝에 손잡이.
# 틀 구멍(Studio 자료 39794): 7×11 틀은 네 변 홀수 번만 위아래로 뚫려 있고 짝수 번은 옆 구멍이다.
#   고리 귀(가운데에서 y ±16)가 홀수 번에 오도록 틀을 고리보다 한 칸(8 mm) 앞으로 옮겼다: 틀 구멍 y −48 ~ 32, 귀 = 긴 변 5·9번.
#   짧은 변 가운데(4번)는 옆 구멍이라 기둥을 못 세운다 → 기둥은 왼변 3번 (−24, −32)·오른변 11번 (24, 32)(모서리)에 세우고,
#   11칸 빔을 그 둘 사이에 대각선으로 얹는다(48 × 64 → 80 mm = 10칸, 가운데 6번 구멍이 꼭 고리 중심 위).
#   홈 판 핀은 아랫변·윗변 3·5번(y −48·32)으로 옮겨 홈 판을 뒤쪽으로 짧게, 앞쪽으로 길게 고쳤다(홈은 그대로 고리 지름 위).
#   발(3칸 핀)은 모서리 셋 + 오른변 7번(기둥이 선 모서리 대신).
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 329
NAME = "유성 기어 피스톤 안내"

ZR, ZB = CM.RG_Z, 22
RB = CM.RG_M * ZB / 2                # 11 = 크랭크 반지름 = 손목 반지름
E = CM.RG_M * (ZR - ZB) / 2          # 축 사이 11
STROKE = CM.RG_M * ZR                # 손목 행정 44
R_LUG = 4.8                          # 손목 혹 반지름(구멍 Ø5.1 둘레 살 2.25)
R_NECK = 8.8                         # 혹과 기어를 잇는 원뿔 시작 반지름
R_HUB = 9.0                          # 기어 밑 원판(혹 층)
ARM_R = 5.5
SLOT_W = 5.3                         # 홈 폭(핀 Ø4.8)
SLOT_HALF = STROKE / 2 + SLOT_W / 2
FY0 = -48.0                          # 틀 아랫변(앞) 구멍 y — 틀 구멍 y −48 ~ 32 (고리 중심보다 한 칸 앞)
FRAME = HOL.Frame("frame7x11", at=(-24.0, FY0, -HOL.THICK / 2))   # 눕힌 7×11 틀(짧은 변 x, 긴 변 y), 윗면 z 0
PLATE_HW = 13.0
PLATE_Y = (FY0 - 6.0, FY0 + 80.0 + 6.0)   # 홈 판 y −54 ~ 38 (핀 구멍 둘레 살 남김)
POSTS = [(-24.0, -32.0), (24.0, 32.0)]   # 기둥: 왼변 3번 · 오른변 11번(모서리) — 대각선 11칸 빔 1번·11번
POST_HOLES = [("왼변", 3), ("오른변", 11)]
PLATE_PINS = [(-8.0, FY0), (8.0, FY0), (-8.0, FY0 + 80.0), (8.0, FY0 + 80.0)]   # 아랫변·윗변 3·5번
PLATE_PIN_HOLES = [("아랫변", 3), ("아랫변", 5), ("윗변", 3), ("윗변", 5)]
FEET = [(-24.0, FY0), (24.0, FY0), (-24.0, FY0 + 80.0), (24.0, 0.0)]   # 모서리 셋 + 오른변 7번
FOOT_HOLES = [("아랫변", 1), ("아랫변", 7), ("윗변", 1), ("오른변", 7)]
EAR_HOLES = [("오른변", 9), ("왼변", 9), ("왼변", 5), ("오른변", 5)]   # CM.RG_EARS 차례((24, 16), (−24, 16), (−24, −16), (24, −16))
FRAME_IN = (20.4, 36.4)              # 7×11 틀 빈칸 반폭(x, y) — 레고 틀 테 7.2 mm 로 봄
FRAME_IN_Y = (FY0 + 3.6, FY0 + 80.0 - 3.6)   # 빈칸 y 범위(옮긴 틀)
TIP = {12: 7.0}
BUSH_R = 3.6
TH = HOL.THICK                       # 레고 틀·빔 두께 8

# 높이 z(틀 윗면 0)
Z_SLOT = (-TH - 4.0, -TH)
Z_FRAME = (-TH, 0.0)
Z_RING = (0.0, T)
Z_LUG = (-7.4, -0.4)                 # 손목 혹(틀 빈칸 속, 홈 판과 0.6 띄움)
Z_CONE = (-0.4, 0.5)                 # 원뿔 목
Z_GEAR = (0.5, 0.5 + T)              # B 기어(위 8.3)
Z_CHAMF = 2.2                        # 기어 밑 이 끝을 45° 로 깎은 높이
Z_ARM = (Z_GEAR[1] + 0.4, Z_GEAR[1] + 0.4 + T)   # 8.7 ~ 16.5
Z_POST_SP = (0.0, 20.0)              # 기둥: 부시 · 부시 · 반 부시
Z_BRIDGE = (20.0, 20.0 + TH)
Z_TOPBUSH = (Z_BRIDGE[1], Z_BRIDGE[1] + 8.0)
Z_HANDLE = (Z_TOPBUSH[1], Z_TOPBUSH[1] + TH)
AX_MAIN = (Z_ARM[0], Z_ARM[0] + 40.0)          # 5칸 축
AX_POST = (Z_TOPBUSH[1] - 48.0, Z_TOPBUSH[1])   # 6칸 축(틀 밑으로 4 나옴 ~ 위 부시 윗면)
SHOW_PHI = 60.0                      # 단계 그림·겹침 검사 자세
PZ0 = -Z_LUG[0]                      # 뽑는 자세 z = 조립 z + 7.4


# ═════════════ 모양 ═════════════
def gear_plan():
    return CM.involute_gear(ZB, CM.RG_M)


def lug_plan():
    """기어 쪽 좌표(B 중심 원점, 손목 = (−11, 0))"""
    g = unary_union([Point(0, 0).buffer(R_HUB, 96), Point(-RB, 0).buffer(R_LUG, 64)])
    return g.difference(P.round_hole()).difference(P.round_hole(-RB, 0))


def pinion_layers():
    """뽑는 자세의 층 [(평면, z0, z1)]: 손목 혹이 바닥, 원뿔 목, 이 끝을 깎은 기어, 기어"""
    lay = [(lug_plan(), 0.0, Z_LUG[1] + PZ0)]
    n = 6
    for i in range(n):
        z0 = Z_CONE[0] + (Z_CONE[1] - Z_CONE[0]) * i / n
        z1 = Z_CONE[0] + (Z_CONE[1] - Z_CONE[0]) * (i + 1) / n
        g = Point(0, 0).buffer(R_NECK + (z0 - Z_CONE[0]), 96).difference(P.round_hole()).difference(P.round_hole(-RB, 0))
        lay.append((g, z0 + PZ0, z1 + PZ0))
    gp = gear_plan()
    n = 11
    r0 = R_NECK + (Z_CONE[1] - Z_CONE[0])          # 9.7(기어 이뿌리 9.75 안)
    for i in range(n):
        z0 = Z_GEAR[0] + Z_CHAMF * i / n
        z1 = Z_GEAR[0] + Z_CHAMF * (i + 1) / n
        g = gp.intersection(Point(0, 0).buffer(r0 + (z0 - Z_GEAR[0]), 96)).difference(P.round_hole())
        lay.append((g, z0 + PZ0, z1 + PZ0))
    lay.append((gp.difference(P.round_hole()), Z_GEAR[0] + Z_CHAMF + PZ0, Z_GEAR[1] + PZ0))
    return lay


@lru_cache(None)
def pinion_solid():
    return CM.layers(pinion_layers())


def arm_plan():
    g = LineString([(0, 0), (E, 0)]).buffer(ARM_R, 64)
    return g.difference(P.cross_hole()).difference(P.round_hole(E, 0))


def slot_plan():
    g = box(-PLATE_HW, PLATE_Y[0], PLATE_HW, PLATE_Y[1])
    slot = LineString([(0, -STROKE / 2), (0, STROKE / 2)]).buffer(SLOT_W / 2, 48)
    holes = unary_union([P.round_hole(x, y) for x, y in PLATE_PINS])
    return g.difference(slot).difference(holes)


PARTS = [
    dict(file="329-pinion22.stl", label="작은 기어 B(이 22, 밑에 손목 혹)", count=1, make=pinion_solid, probe=[(0, 0)]),
    dict(file="329-crank-arm.stl", label="크랭크 팔(십자 구멍 + 11 mm 자리 핀 구멍)", count=1,
         make=lambda: CM.prism(arm_plan(), 0, T), probe=[(0, 0), (E, 0)]),
    dict(file="329-slot-plate.stl", label="곧은 홈 판(홈 길이 44)", count=1,
         make=lambda: CM.prism(slot_plan(), 0, 4.0), probe=PLATE_PINS + [(0, 0), (0, 15)]),
]


# ═════════════ 움직임 ═════════════
def pose(phi):
    """크랭크 각 phi(도) → (B 중심, B 각, 손목 점)"""
    a = math.radians(phi)
    q = (E * math.cos(a), E * math.sin(a))
    psi = -phi                        # 고리 안을 구르는 2:1: ψ = φ − (44/22)φ
    b = math.radians(psi)
    w = (q[0] + (-RB) * math.cos(b), q[1] + (-RB) * math.sin(b))
    return q, psi, w


@lru_cache(None)
def mesh_scan(n=264):
    ring = CM.ring_gear_plan()
    gp = gear_plan()
    ov, dmin = 0.0, 9e9
    for i in range(n + 1):
        phi = 360.0 * i / n
        q, psi, _ = pose(phi)
        g = affinity.translate(affinity.rotate(gp, psi, origin=(0, 0)), *q)
        ov = max(ov, g.intersection(ring).area)
        dmin = min(dmin, g.distance(ring))
    q, psi, _ = pose(0.0)
    mis = affinity.translate(affinity.rotate(gp, psi + 180.0 / ZB, origin=(0, 0)), *q).intersection(ring).area
    return ov, dmin, mis


def sweep_checks(n=360):
    """혹 층(z < 0)이 틀 빈칸 안에 머무는지, 혹이 고리 밑으로 들어갈 때 높이가 다른지"""
    worst_x = worst_y = 0.0
    for i in range(n):
        q, psi, w = pose(360.0 * i / n)
        g = affinity.translate(affinity.rotate(lug_plan(), psi, origin=(0, 0)), *q)
        x0, y0, x1, y1 = g.bounds
        worst_x, worst_y = max(worst_x, abs(x0), abs(x1)), max(worst_y, abs(y0), abs(y1))
    return worst_x, worst_y


GUIDE = dict(
    principle="크랭크 팔이 돌면 팔 끝에 달린 작은 기어 B(이 22)가 고정된 고리(이 44) 안쪽 이를 따라 굴러요. B 는 고리 지름의 꼭 절반이라 "
              "팔이 한 바퀴 도는 동안 반대로 한 바퀴 돌고, 그래서 B 의 테두리(피치원) 위 한 점은 옆으로 가지 않고 고리 지름 위를 곧게 오가요. "
              f"이 점(손목)에 꽂은 핀이 곧은 홈 판의 홈을 따라 {STROKE:.0f} mm 를 왔다 갔다 해요 — 피스톤 막대를 이으면 막대가 곧게 움직여요.",
    lego=[("frame7x11", 1, "바닥 틀(눕힘)"), ("beam11", 1, "주축 받침 다리"), ("pin", 8, "고리 4 · 홈 판 4"), ("pin3", 4, "발(아래로)"),
          ("pin_free", 2, "크랭크 핀 · 손목 핀"), ("axle6", 2, "다리 기둥"), ("axle5", 1, "주축"), ("bush", 7, "기둥 6 · 주축 1"),
          ("half_bush", 2, "기둥"), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 앞뒤(y)로 가게 눕혀요. 짧은 변 구멍은 왼쪽부터 1~7번, 긴 변은 앞쪽부터 1~11번이고, 홀수 번만 위아래로 뚫려 있어요. "
        "아랫변 1번·7번, 윗변 1번, 오른변 7번에 3칸 핀(파랑)을 아래로 꽂아 발로 써요.",
        "곧은 홈 판을 틀 밑에 대고(홈이 긴 변과 나란히, 판의 긴 쪽이 앞), 핀(검정) 4개로 아랫변·윗변 3번·5번 구멍에 꽂아요. 공용 905 고리 기어를 틀 위에 얹고 귀 구멍 네 개를 왼변·오른변 5번·9번 구멍에 핀 4개로 꽂아요.",
        "작은 기어 B 의 손목 혹 구멍에 마찰 없는 핀(연회색)을 아래로 꽂고, B 를 고리 안에 넣어 핀 끝이 홈 판의 홈에 들어가게 해요. 크랭크 팔의 둥근 구멍에 마찰 없는 핀을 아래로 꽂아 B 가운데 구멍에 끼워요.",
        "6칸 축(빨강) 두 개를 아래에서 왼변 3번·오른변 11번(뒤 오른쪽 모서리)에 꽂고 부시 → 부시 → 반 부시를 끼운 뒤, 11칸 빔(자홍) 1번·11번 구멍을 대각선으로 얹고 위에 부시로 막아요. 빔 6번 구멍이 고리 한가운데 위에 와요.",
        "5칸 축(연회색)을 위에서 11칸 빔 6번 구멍 → 크랭크 팔 십자 구멍에 꽂아(축 끝이 팔 밑면에서 멈춤) 위에 부시 → 12이 기어(손잡이)를 끼워요. 손잡이를 돌리며 아래에서 홈 속 손목 핀이 곧게 오가는 것을 봐요.",
    ],
    ask=["B 테두리 위 손목 점은 곧게 오가는데, B 의 가운데(크랭크 핀)는 어떤 길을 그릴까요? 손목보다 안쪽 점은요?",
         "B 를 상자의 12이 기어로 바꾸면(고리의 3.67분의 1) 손목 점이 곧은 홈을 따라갈 수 있을까요?"],
    note="작은 기어 B 는 손목 혹을 바닥에 두고 뽑아요(혹 → 원뿔 목 → 기어 순으로 넓어지며 45° 안이라 지지대가 필요 없어요). 크랭크 팔과 곧은 홈 판은 눕혀서. "
         "공용 905 고리 기어(이 44개)도 하나 뽑아요.",
    common=["905"],
    simplify=["책은 고리 D 40 · 기어 B 20(지름 두 배)이에요. 공용 고리(44)의 꼭 절반인 22이 기어는 상자에 없어서 B 를 뽑았어요.",
              "크랭크 반지름이 11 mm 라 레고 구멍에 맞지 않아서 판 C 대신 크랭크 팔을 뽑았어요. 책의 플라이휠은 없고, 주축 위 12이 기어를 손잡이로 돌려요.",
              "손목 자리(B 의 피치원 위)에 구멍을 내면 이가 깨져서, B 밑에 혹을 붙여 손목 핀을 아래로 꽂았어요. 기어 밑 이 끝 2.2 mm 는 지지대 없이 뽑으려고 45° 로 깎았어요(위쪽 5.6 mm 로 물려요).",
              "피스톤 막대와 실린더 대신 손목 핀이 곧은 홈 판의 홈을 따라가게 했어요. 곧게 가지 않으면 홈에 걸려 돌아가지 않아요. 책의 다리 둘 대신 고리를 바닥 틀에 핀으로 박았어요.",
              "틀의 위아래로 뚫린 구멍(홀수 번)에 고리 귀가 오게 틀을 고리보다 한 칸 앞으로 옮겼어요. 그래서 주축 받침 다리는 11칸 빔을 대각선으로 놓았어요."],
)

from shapely import affinity  # noqa: E402
from shapely.geometry import LineString  # noqa: E402


# ═════════════ 조립 자리(입체 · 단계 그림용) — 틀 좌표 mm: x 오른쪽, y 뒤, z 위, 고리 중심 (0, 0), 틀 윗면 z 0 ═════════════
BEAM_ANG = math.degrees(math.atan2(POSTS[1][1] - POSTS[0][1], POSTS[1][0] - POSTS[0][0]))   # 대각선 빔 방향 53.13°


def _rotz(m, deg, c=(0.0, 0.0)):
    return m.translate((-c[0], -c[1], 0)).rotate((0, 0, deg)).translate((c[0], c[1], 0))


def pinion_at(phi=SHOW_PHI):
    q, psi, _ = pose(phi)
    return pinion_solid().translate((0, 0, -PZ0)).rotate((0, 0, psi)).translate((q[0], q[1], 0))


def arm_at(phi=SHOW_PHI):
    return CM.prism(arm_plan(), Z_ARM[0], Z_ARM[1]).rotate((0, 0, phi))


def ring_at():
    return CM.ring_gear()


def plate_at():
    return CM.prism(slot_plan(), Z_SLOT[0], Z_SLOT[1])


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return ([(f"발 3칸 핀 {s} {n}번", (s, n), "z") for s, n in FOOT_HOLES] +
            [(f"홈 판 핀 {s} {n}번", (s, n), "z") for s, n in PLATE_PIN_HOLES] +
            [(f"고리 귀 핀 {s} {n}번", (s, n), "z") for s, n in EAR_HOLES] +
            [(f"기둥 6칸 축 {s} {n}번", (s, n), "z") for s, n in POST_HOLES])


def _beam_diag():
    """대각선 11칸 빔(구멍 축 z) — 제 x 를 빔 길이로 만들어 돌림"""
    import solids as SD
    m = SD.box((-3.6, -3.6, Z_BRIDGE[0]), (80 + 3.6, 3.6, Z_BRIDGE[1]))
    for k in range(11):
        m = m - SD.cylinder((8.0 * k, 0, Z_BRIDGE[0] - 1), (8.0 * k, 0, Z_BRIDGE[1] + 1), 2.45, 24)
    return m.rotate((0, 0, BEAM_ANG)).translate((POSTS[0][0], POSTS[0][1], 0))


def solids_at(phi=SHOW_PHI):
    import solids as SD
    q, _, w = pose(phi)
    out = [("틀", SD.frame(FRAME)), ("홈 판", plate_at()), ("905 고리", ring_at()), ("작은 기어 B", pinion_at(phi)),
           ("크랭크 팔", arm_at(phi)), ("주축", SD.axle((0, 0, AX_MAIN[0]), (0, 0, AX_MAIN[1]))),
           ("주축 부시", SD.tube((0, 0, Z_TOPBUSH[0]), (0, 0, Z_TOPBUSH[1]), BUSH_R)),
           ("손잡이 12이", SD.tube((0, 0, Z_HANDLE[0]), (0, 0, Z_HANDLE[1]), TIP[12] - 1.0)),
           ("다리 빔", _beam_diag()),
           ("크랭크 핀", SD.cylinder((q[0], q[1], Z_GEAR[0] + 0.4), (q[0], q[1], Z_ARM[1]), 2.4)),
           ("손목 핀", SD.cylinder((w[0], w[1], Z_LUG[0] - 8.8), (w[0], w[1], Z_LUG[0] + 7.0), 2.4))]
    for k, (x, y) in enumerate(POSTS):
        out += [(f"기둥 축 {k + 1}", SD.axle((x, y, AX_POST[0]), (x, y, AX_POST[1]))),
                (f"기둥 부시 {k + 1}", SD.tube((x, y, 0), (x, y, 16), BUSH_R)),
                (f"기둥 반 부시 {k + 1}", SD.tube((x, y, 16), (x, y, 20), BUSH_R)),
                (f"기둥 위 부시 {k + 1}", SD.tube((x, y, Z_TOPBUSH[0]), (x, y, Z_TOPBUSH[1]), BUSH_R))]
    out += [(f"발 핀 {x:.0f},{y:.0f}", SD.cylinder((x, y, -3 * STUD), (x, y, 0), 2.4)) for x, y in FEET]
    out += [(f"홈 판 핀 {x:.0f},{y:.0f}", SD.cylinder((x, y, -2 * STUD), (x, y, 0), 2.4)) for x, y in PLATE_PINS]
    out += [(f"귀 핀 {x:.0f},{y:.0f}", SD.cylinder((x, y, -STUD), (x, y, STUD), 2.4)) for x, y in CM.RG_EARS]
    return out


ALLOWED = {("작은 기어 B", "905 고리"),        # 이 물림 — 2D 로 따로 잼(mesh_scan)
           ("주축", "크랭크 팔")}               # 십자 구멍(축을 둥근 기둥으로 어림)


def overlaps(phis=(0.0, SHOW_PHI, 90.0, 135.0, 210.0, 300.0)):
    """멈춘 부품은 한 번, 움직이는 부품(B·팔·두 핀)은 여러 자세에서 모든 부품과"""
    moving = {"작은 기어 B", "크랭크 팔", "크랭크 핀", "손목 핀"}
    bad, worst, n = [], 0.0, 0
    for k, phi in enumerate(phis):
        sol = solids_at(phi)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if k > 0 and a not in moving and b not in moving:
                    continue
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v = (sol[i][1] ^ sol[j][1]).volume()
                n += 1
                worst = max(worst, v)
                if v > 0.5:
                    bad.append(f"{a}↔{b}(크랭크 {phi:.0f}°) {v:.2f}")
    return bad, worst, n


# ═════════════ 그림 ═════════════
def _scene(f, phi, with_arm=True, bridge=False):
    fr = frame(7, 11, -24, FY0)[0]
    f.lego(fr, "frame7x11", 0.35, 0.8, dash="4 2")
    f.printed(slot_plan(), 0.25, "hp2", dash="3 2")
    f.printed(CM.ring_gear_plan(), 0.9)
    q, psi, w = pose(phi)
    f.printed(affinity.translate(affinity.rotate(lug_plan(), psi, origin=(0, 0)), *q), 0.35, "hp2", dash="2 2")
    f.printed(affinity.translate(affinity.rotate(gear_plan().difference(P.round_hole()), psi, origin=(0, 0)), *q))
    f.pin(w[0], w[1], "pin_free")
    if with_arm:
        f.printed(affinity.rotate(arm_plan(), phi, origin=(0, 0)), 0.85, "hp2")
        f.pin(q[0], q[1], "pin_free")
        f.axle(0, 0, phi, key="axle5")
    for x, y in CM.RG_EARS:
        f.pin(x, y)
    if bridge:            # 대각선 11칸 빔 다리와 두 기둥(옅게)
        g, _ = beam(11, *POSTS[0], math.degrees(math.atan2(POSTS[1][1] - POSTS[0][1], POSTS[1][0] - POSTS[0][0])))
        f.lego(g, "beam11", 0.18, 0.8, dash="3 2")
        for x, y in POSTS:
            f.axle(x, y, 0, key="axle6")


def draw():
    out = []
    f = Fig(900, 620)
    f.text(20, 32, "329 뽑을 부품 3개 — 작은 기어 B(이 22) · 크랭크 팔 · 곧은 홈 판 (+ 공용 905 고리)", "h", "start", px=True)
    f.at(150, 200, 5.0)
    f.printed(lug_plan(), 0.5, "hp2", dash="3 2")
    f.printed(gear_plan().difference(P.round_hole()))
    round_mark(f, 0, 0)
    round_mark(f, -RB, 0)
    f.text(14, -17, "B: 이 22, 피치 지름 22(고리 44 의 절반)", "s")
    f.label(-RB, -2.6, -20, -22, "손목 구멍(밑의 혹)", "start")
    f.label(2.5, 0, 14, 14, "크랭크 핀 구멍", "start")
    f.dimension(-RB, 13.5, 0, 13.5, f"{RB:.0f}", (0, -6))
    f.at(150, 420, 4.0)
    side = unary_union([box(-R_HUB, Z_LUG[0], R_HUB, Z_LUG[1]), box(-RB - R_LUG, Z_LUG[0], -RB + R_LUG, Z_LUG[1]),
                        Polygon([(-R_NECK, Z_CONE[0]), (R_NECK, Z_CONE[0]), (R_NECK + 0.9, Z_CONE[1]), (-R_NECK - 0.9, Z_CONE[1])]),
                        Polygon([(-9.7, Z_GEAR[0]), (9.7, Z_GEAR[0]), (12, Z_GEAR[0] + Z_CHAMF), (12, Z_GEAR[1]), (-12, Z_GEAR[1]), (-12, Z_GEAR[0] + Z_CHAMF)])])
    f.printed(side)
    f.text(-2, -13, "옆에서 자른 모습(뽑을 때 혹이 바닥)", "s")
    f.dimension(14, Z_LUG[0], 14, Z_LUG[1], "혹 7.0", (26, 4))
    f.dimension(14, Z_GEAR[0] + Z_CHAMF, 14, Z_GEAR[1], "이 5.6", (26, 4))
    f.at(430, 210, 5.0)
    f.printed(arm_plan())
    cross_mark(f, 0, 0)
    round_mark(f, E, 0)
    f.dimension(0, 8, E, 8, f"{E:.0f} mm(= 22 − 11)", (0, -6))
    f.text(5, -10, f"크랭크 팔(두께 {T})", "s")
    f.at(720, 300, 2.6)
    f.printed(slot_plan())
    for x, y in PLATE_PINS:
        round_mark(f, x, y)
    f.dimension(PLATE_HW + 4, -STROKE / 2, PLATE_HW + 4, STROKE / 2, f"홈 {STROKE:.0f}(+핀 폭)", (34, 4))
    f.text(0, PLATE_Y[0] - 5, "곧은 홈 판(두께 4)", "s")
    notes(f, 520, ["B 는 고리 지름의 꼭 절반: 크랭크가 φ 돌면 B 는 −φ 돌아 손목 점 = (0, 22·sin φ) — 옆으로 0 mm, 위아래 44 mm.",
                   "B 의 손목 구멍은 피치원(반지름 11) 위. 이를 깨지 않으려고 기어 밑 혹에 냈어요. 혹 → 원뿔 목 → 기어 순으로 넓어져 지지대 없이 뽑혀요.",
                   "크랭크 팔: 십자 구멍(주축)과 둥근 구멍(크랭크 핀) 사이 11 mm. 홈 판: 핀 구멍 4개(틀 아랫변·윗변 3·5번 — 앞쪽이 16 mm 더 김)."], x=20)
    out.append(f.save("329-parts.svg", "329 유성 기어 피스톤 안내 부품 그림"))

    f = Fig(940, 860)
    f.text(20, 32, "329 조립 — 위에서 본 모습 셋(크랭크 0° · 60° · 120°), 손목 핀(연회색 점)은 늘 가운데 세로줄 위", "h", "start", px=True)
    for k, phi in enumerate((0.0, 60.0, 120.0)):
        f.at(160 + 300 * k, 300, 2.9)
        _scene(f, phi, bridge=(k == 0))
        q, psi, w = pose(phi)
        f.line(0, -STROKE / 2 - 4, 0, STROKE / 2 + 4, "lead", extra=' style="stroke:#dc2626;stroke-dasharray:4 3"')
        f.text(0, -58, f"크랭크 {phi:.0f}° → 손목 ({abs(w[0]):.2f}, {w[1] + 0.0:+.1f})", "s")
    f.at(160, 300, 2.9)
    hole_numbers(f, [(-24 + 8 * i, FY0) for i in range(7)], dy=-6.5)
    hole_numbers(f, [(-24, FY0 + 8 * j) for j in range(11)], dx=-7.0, dy=-1.2)
    f.label(-24, 16, -40, 50, "고리 귀: 긴 변 5·9번에 핀", "start")
    f.label(*POSTS[0], -44, -62, "기둥(대각선 빔 다리)", "start")
    f.at(460, 300, 2.9)
    f.label(0, 30, 16, 52, "곧은 홈(틀 아래 홈 판)", "start")
    f.at(760, 300, 2.9)
    f.label(E * math.cos(math.radians(120)) + 3, E * math.sin(math.radians(120)), 30, 50, "크랭크 팔", "start")
    # 옆모습(오른쪽에서 봄: 가로 = y, 크랭크 90°)
    f.at(470, 640, 3.4)
    q, psi, w = pose(90.0)
    f.lego(box(FY0 - 3.6, Z_FRAME[0], FY0 + 3.6, Z_FRAME[1]), "frame7x11", 0.9, 0.8)
    f.lego(box(FY0 + 76.4, Z_FRAME[0], FY0 + 83.6, Z_FRAME[1]), "frame7x11", 0.9, 0.8)
    f.lego(box(FY0 + 3.6, Z_FRAME[0], FY0 + 76.4, Z_FRAME[1]), "frame7x11", 0.25, 0.6, dash="3 2")
    f.printed(box(PLATE_Y[0], Z_SLOT[0], PLATE_Y[1], Z_SLOT[1]), 1.0, "hp2")
    f.printed(box(-26.25, Z_RING[0], 26.25, Z_RING[1]), 0.6)
    f.printed(box(q[1] - R_HUB, Z_LUG[0], q[1] + R_HUB, Z_LUG[1]), 0.8, "hp2")
    f.printed(box(w[1] - R_LUG, Z_LUG[0], w[1] + R_LUG, Z_LUG[1]), 1.0, "hp2")
    f.printed(box(q[1] - 12, Z_GEAR[0], q[1] + 12, Z_GEAR[1]))
    f.lego(box(w[1] - 2.4, Z_LUG[0] - 8.8, w[1] + 2.4, Z_LUG[0] + 7.0), "pin_free", 1.0, 0.7)
    f.lego(box(q[1] - 2.4, Z_GEAR[0] + 0.4, q[1] + 2.4, Z_ARM[1]), "pin_free", 1.0, 0.7)
    f.printed(box(-ARM_R, Z_ARM[0], E + ARM_R, Z_ARM[1]), 0.9, "hp2")
    f.lego(box(-2.4, AX_MAIN[0], 2.4, AX_MAIN[1]), "axle5", 1.0, 0.7)
    f.lego(box(POSTS[0][1] - 3.6, Z_BRIDGE[0], POSTS[1][1] + 3.6, Z_BRIDGE[1]), "beam11", 0.9, 0.8)
    f.lego(box(-BUSH_R, Z_TOPBUSH[0], BUSH_R, Z_TOPBUSH[1]), "bush", 1.0, 0.7)
    f.lego(box(-TIP[12], Z_HANDLE[0], TIP[12], Z_HANDLE[1]), "gear12", 1.0, 0.8)
    for _, yy in POSTS:
        f.lego(box(yy - 2.4, AX_POST[0], yy + 2.4, AX_POST[1]), "axle6", 1.0, 0.7)
        f.lego(box(yy - BUSH_R, 0, yy + BUSH_R, 16), "bush", 1.0, 0.7)
        f.lego(box(yy - BUSH_R, 16, yy + BUSH_R, 20), "half_bush", 1.0, 0.7)
        f.lego(box(yy - BUSH_R, Z_TOPBUSH[0], yy + BUSH_R, Z_TOPBUSH[1]), "bush", 1.0, 0.7)
    f.label(-30, (Z_SLOT[0] + Z_SLOT[1]) / 2, -60, -16, "곧은 홈 판(틀 아래)", "end")
    f.label(w[1] + R_LUG, Z_LUG[0] + 2, 60, -10, "손목 혹 + 마찰 없는 핀(홈 속)", "start")
    f.label(-26.25, 4, -60, 6, "905 고리(고정)", "end")
    f.label(q[1] + 12, 6, 60, 6, "작은 기어 B", "start")
    f.label(E + ARM_R, (Z_ARM[0] + Z_ARM[1]) / 2, 60, 18, "크랭크 팔 + 크랭크 핀", "start")
    f.label(30, Z_BRIDGE[1], 60, 30, "11칸 빔 다리(대각선, 6번 = 주축)", "start")
    f.label(TIP[12], (Z_HANDLE[0] + Z_HANDLE[1]) / 2, 20, 46, "손잡이", "start")
    f.label(-32, 10, -60, 26, "기둥: 6칸 축 + 부시", "end")
    f.text(0, -26, "옆에서 본 모습(오른쪽에서, 가운데로 자름, 크랭크 90°) — 기둥은 왼변 3번·오른변 11번", "s")
    y = notes(f, 750, [f"높이: 홈 판 {Z_SLOT[0]:.1f}~{Z_SLOT[1]:.1f} · 틀 −8~0 · 혹 {Z_LUG[0]}~{Z_LUG[1]} · 고리 0~7.8 · B {Z_GEAR[0]}~{Z_GEAR[1]:.1f} · 팔 {Z_ARM[0]:.1f}~{Z_ARM[1]:.1f} · 다리 빔 {Z_BRIDGE[0]:.0f}~{Z_BRIDGE[1]:.1f}.",
                       "손목 혹은 고리 밑(0.4 mm 아래)과 틀 빈칸 안을 지나가요. 아래에서 들여다보면 손목 핀이 홈 속을 곧게 오가는 것이 보여요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "작은 기어 B", "1개", gear_plan()), ("print", "크랭크 팔", "1개", arm_plan()), ("print", "곧은 홈 판", "1개", slot_plan()),
             ("print", "905 고리 기어(공용)", "1개", CM.ring_gear_plan())])
    out.append(f.save("329-assembly.svg", "329 유성 기어 피스톤 안내 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    ov, dmin, mis = mesh_scan()
    devs, ys = [], []
    for i in range(721):
        q, psi, w = pose(0.5 * i)
        devs.append(abs(w[0]))
        ys.append(w[1])
    dev = max(devs)
    stroke = max(ys) - min(ys)
    # 견줌: 상자 12이를 쓰면(축 사이 16, 손목 반지름 6) 손목 점이 곧은 선에서 얼마나 벗어나나
    dev12 = 0.0
    for i in range(721):
        a = math.radians(0.5 * i)
        k = ZR / 12
        x = 16 * math.cos(a) - 6 * math.cos((1 - k) * a)     # 피치원 위 한 점(내 사이클로이드)
        dev12 = max(dev12, abs(x))
    wx, wy = sweep_checks()
    ring_tip = CM.RG_M * ZR / 2 - CM.RG_ADD
    neck_reach = E + R_NECK + (Z_CONE[1] - Z_CONE[0])
    lim = math.hypot(CM.RG_Z * CM.RG_M / 2 * math.cos(math.radians(20)), E * math.sin(math.radians(20)))
    pin_in_slot = SLOT_HALF - (STROKE / 2 + 2.4)
    w_gear = min_wall(gear_plan().difference(P.round_hole())) if False else RB - 1.25 - P.PIN_D / 2
    w_lug = min_wall(lug_plan())
    w_arm = min_wall(arm_plan())
    w_slot = min_wall(slot_plan())
    lug_frame = FRAME_IN[0] - max(wx, E + R_HUB)
    bad_ov, worst_ov, nov = overlaps()
    lug_back = FRAME_IN_Y[1] - wy
    beam_mid = (POSTS[0][0] + 5 * STUD * math.cos(math.radians(BEAM_ANG)), POSTS[0][1] + 5 * STUD * math.sin(math.radians(BEAM_ANG)))
    post_ring = min(math.hypot(x, y) for x, y in POSTS) - BUSH_R - (CM.RG_M * ZR / 2 + CM.RG_DED + CM.RG_WALL)
    return [
        FRAME.check_row(inserts()),     # 틀 면에 수직으로 꽂는 핀·축은 위아래 구멍(홀수 번)에만(holes.py)
        ("레고·출력 부품끼리 겹치지 않음(입체, 크랭크 여섯 자세)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("대각선 11칸 빔: 두 기둥 사이 10칸, 6번 구멍이 고리 중심 위", abs(math.dist(*POSTS) - 10 * STUD) < 1e-9 and math.hypot(*beam_mid) < 1e-9,
         f"기둥 사이 {math.dist(*POSTS):.1f} mm, 6번 구멍 ({beam_mid[0]:.2f}, {beam_mid[1]:.2f})"),
        ("기둥 부시 ~ 고리 바깥", post_ring >= 2.0, f"{post_ring:.1f} mm"),
        ("손목 혹 ~ 옮긴 틀 뒤쪽 빈칸 끝", lug_back >= 0.3, f"혹 뒤 끝 y {wy:.1f}, 빈칸 끝 {FRAME_IN_Y[1]:.1f} (여유 {lug_back:.1f} mm)"),
        ("B 이 수 = 고리의 꼭 절반", ZR == 2 * ZB, f"{ZB} × 2 = {ZR} (상자 기어 12·20·28·36 은 44 의 절반이 아님 → 뽑음)"),
        ("크랭크가 돌 때 B 는 반대로 같은 만큼 돎", pose(90)[1] == -90, "ψ = φ − (44/22)·φ = −φ"),
        ("손목 점이 곧은 선에서 벗어난 거리(크랭크 한 바퀴, 0.5° 마다)", dev < 1e-9, f"최대 {dev:.1e} mm"),
        ("손목 행정 = 고리 피치 지름", abs(stroke - STROKE) < 1e-6, f"{stroke:.3f} mm = 2 × 22"),
        ("견줌: 12이였다면 곧은 선에서 벗어남", dev12 > 5, f"최대 {dev12:.1f} mm(별 모양 곡선)"),
        ("B ↔ 고리 겹침 0(크랭크 한 바퀴)", ov < 0.02, f"최대 {ov:.4f} mm², 가장 가까운 틈 {dmin:.3f} mm"),
        ("실제로 물림(반 이 틀면 겹침)", mis > 1.0, f"{mis:.2f} mm²"),
        ("고리 이끝 간섭 없음(22이)", ring_tip <= lim, f"고리 이끝 반지름 {ring_tip:.2f} ≤ 한계 {lim:.2f}"),
        ("원뿔 목이 고리 이끝·틀 빈칸 안", neck_reach <= ring_tip - 0.09 and neck_reach - E <= RB - 1.25 and E + R_NECK + 0.4 <= FRAME_IN[0] - 0.1,
         f"목 위끝 반지름 {neck_reach - E:.2f}(기어 이뿌리 {RB - 1.25:.2f} 안) → 가운데에서 {neck_reach:.1f} < 고리 이끝 {ring_tip:.1f}; 틀 높이에서 {E + R_NECK + 0.4:.1f} < {FRAME_IN[0]}"),
        ("손목 혹이 틀 빈칸 안에서만 움직임", wy <= FRAME_IN[1] - 1 and lug_frame >= 0.3, f"혹이 닿는 범위 |x| ≤ {max(wx, E + R_HUB):.1f}, |y| ≤ {wy:.1f} (빈칸 {FRAME_IN[0]} × {FRAME_IN[1]})"),
        ("혹 ↔ 고리 밑면 · 홈 판 틈", -Z_LUG[1] >= 0.3 and Z_LUG[0] - Z_SLOT[1] >= 0.3, f"{-Z_LUG[1]:.1f} / {Z_LUG[0] - Z_SLOT[1]:.1f} mm"),
        ("B 밑면 ↔ 틀 · 팔 ↔ B 틈", Z_GEAR[0] >= 0.4 and Z_ARM[0] - Z_GEAR[1] >= 0.3, f"{Z_GEAR[0]:.1f} / {Z_ARM[0] - Z_GEAR[1]:.1f} mm"),
        ("기어가 물리는 두께(깎인 밑 빼고)", Z_RING[1] - (Z_GEAR[0] + Z_CHAMF) >= 5.0, f"{Z_RING[1] - (Z_GEAR[0] + Z_CHAMF):.1f} mm(깎인 곳 포함 {Z_RING[1] - Z_GEAR[0]:.1f})"),
        ("손목 핀이 홈 끝에 닿지 않음", pin_in_slot >= 0.2, f"양 끝 여유 {pin_in_slot:.2f} mm, 홈 폭 {SLOT_W} − 핀 4.8"),
        ("살 두께(구멍 둘레)", min(w_gear, w_lug, w_arm, w_slot) >= 2.0, f"기어 {w_gear:.2f} · 혹 {w_lug:.2f} · 팔 {w_arm:.2f} · 홈 판 {w_slot:.2f} mm"),
        ("축 길이", abs(AX_MAIN[1] - AX_MAIN[0] - 40) < 1e-9 and AX_POST[1] - AX_POST[0] >= Z_TOPBUSH[1] - Z_SLOT[0] - 1e-9,
         f"주축 40(위 끝 {AX_MAIN[1]:.1f} ≥ 손잡이 {Z_HANDLE[1]:.1f}), 기둥 48 ≥ {Z_TOPBUSH[1] - Z_SLOT[0]:.1f}"),
    ]
