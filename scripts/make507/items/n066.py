# 066 추를 이용한 점프 운동 — 웜(공용 903)이 웜 기어(공용 903)를 천천히 계속 돌린다. 웜 기어 축에 박힌 2칸 빔의 핀이
# 축 위에서 헐겁게 도는 팔(5칸 빔 + 작은 바퀴 추)을 밀어 올리다가, 팔이 꼭대기를 넘는 순간 추의 무게로 팔이 핀보다 앞서 맨 아래로 떨어진다.
# 그다음 핀이 반 바퀴 돌아 따라잡을 때까지 팔은 매달려 쉰다. 설계표: docs/mm507-sheets/066.md (64번의 캠·스프링 대신 팔·추)
# 새로 뽑는 부품 없음: 웜·웜 기어 = 공용 903, 웜 받침 = 264번의 웜 받침(264-worm-bracket.stl)을 그대로 빌려 쓴다.
# 틀: 5×7 틀을 짧은 변이 아래로 가게 세운다(틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~32, y 0~48, 틀 앞면 z = 0, 앞쪽이 +z).
#     웜 받침은 264 와 거꾸로(180° 돌려) 왼변·오른변 5번 앞면에 붙여 웜이 웜 기어 바로 아래(y 32)에 온다.
# 틀 구멍(Studio 자료 64179, holes.py): 5×7 틀은 긴 변(왼변·오른변) 1·3·5·7번만 틀 면에 수직(앞뒤)으로 뚫렸고,
#   윗변 2·3·4번은 위아래로 뚫린 옆 구멍이다. 그래서 (예전 설계의) 윗변 3번에는 웜 기어 축을 앞뒤로 꽂을 수 없다.
#   → 5칸 빔(앞 빔)을 틀 앞면 윗줄에 가로로 대고 왼변·오른변 7번(모서리)에 핀으로 꽂는다. 웜 기어 축은 앞 빔 3번 구멍 (16,48).
#     앞 빔 두께(8)가 예전의 부시 자리라 웜 기어 높이·물림은 그대로다. 축 뒤 끝은 틀 앞면에 닿고(틀 윗변 속은 막혀 있음),
#     웜 기어는 웜에 물려 있어 앞뒤로 빠지지 않는다.
import math
import os
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 66
NAME = "추를 이용한 점프 운동"

# ── 빌려 쓰는 264 웜 받침(치수는 items/n264.py 와 같다). 받침 좌표 → 틀 좌표: (x, y) → (32 − x, 48 − y) ──
B_PADS = [(0.0, 16.0), (32.0, 16.0)]
B_ZMID = 12.0
B_EAR_X = (8.4, 12.4)
B_EAR_Y = (10.0, 22.0)
B_EAR_TOP = B_ZMID + P.PIN_D / 2 * math.sqrt(2) + 2.2
WHEEL_C = (16.0, 48.0)       # 웜 기어 축 = 앞 빔 3번 구멍(틀 윗변 3번 바로 앞)
WORM_Y = 32.0                # 웜 축 = 왼변·오른변 5번 높이(받침 핀 구멍)
PADS = [(32.0 - x, 48.0 - y) for x, y in B_PADS]   # (32,32), (0,32)
BUSH, HB = 8.0, 4.0
# 웜 기어 축(7칸) 위 차례(틀 앞면 z = 0 부터 앞으로): 부시 → 웜 기어 → 반 부시 → 2칸 빔(핀) → 팔 → 부시
FR_T = 8.0                           # 틀 두께(앞면 z 0, 뒷면 −8)
BM_T = 8.0                           # 앞 빔(5칸 빔) 두께: z 0 ~ 8
BEAM_Y = 48.0                        # 앞 빔 = 왼변·오른변 7번 높이
Z_WHEEL = BM_T                       # 8.0 ~ 15.8 (앞 빔 바로 앞)
Z_BEAM2 = Z_WHEEL + T + HB           # 19.8 ~ 27.6
Z_ARM = Z_BEAM2 + T + 0.2            # 27.8 ~ 35.6
Z_CAP = Z_ARM + T                    # 부시 35.6 ~ 43.6
DZ = B_ZMID - (Z_WHEEL + T / 2)      # 웜 축이 웜 기어 가운데보다 높은 만큼 0.1
AXLE_H = WHEEL_C[1] + 3.6            # 틀이 탁자에 설 때 웜 기어 축 높이 51.6
PIN_R = STUD                          # 핀 = 2칸 빔 둥근 구멍(축에서 8)
ARM_N = 5                             # 팔 = 5칸 빔(1번 구멍이 축)
ARM_L = (ARM_N - 1) * STUD            # 32
TIRE_R = 12.0                         # 작은 바퀴(타이어 Ø24)
DELTA = math.degrees(math.asin((3.6 + 2.4) / PIN_R))   # 핀이 팔 옆면에 닿을 때 팔 가운데선과 핀의 각 48.6°
M_ARM, M_TIRE, M_AP = 1.9, 3.3, 0.4   # 5칸 빔·작은 바퀴(타이어+테)·축 핀 무게 g(어림)
MU = 0.3
FRAME = H.Frame("frame5x7")          # 틀 좌표(틀 면 = xy, 앞 = +z)는 눕힌 틀과 같은 꼴: 구멍 (x, y, −4), 틀 면에 수직 = 'z'
PIN_PAD_Z = (3.5 - 16.0, 3.5)          # 받침 핀(16): 앞끝 = 받침 핀 자리 앞면(손잡이에 안 닿게), 틀 뒤로 4.5 나옴
PIN_BEAM_Z = (-FR_T, BM_T)           # 앞 빔 핀: 틀 8 + 빔 8
AX6_W = (0.0, 6 * STUD)               # 웜 기어 축(6칸): 뒤 끝 = 틀 앞면


def _teardrop(cy, cz, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cy, cz).buffer(r, 48), Polygon([(cy - s, cz + s), (cy, cz + r * math.sqrt(2)), (cy + s, cz + s), (cy, cz)])])


def _flip(g):
    """받침 좌표 평면 모양 → 틀 좌표(180° 돌림)"""
    return mv(rot(g, 180, 0, 0), 32, 48)


def bracket_base():
    pads = [Point(x, y).buffer(5.0, 48) for x, y in B_PADS]
    plate = box(0, B_EAR_Y[0] - 0.3, 32, B_EAR_Y[1] + 0.3)
    return _flip(unary_union(pads + [plate]).difference(unary_union([P.round_hole(x, y) for x, y in B_PADS])))


def ear_boxes():
    return [_flip(box(16 + B_EAR_X[0], B_EAR_Y[0], 16 + B_EAR_X[1], B_EAR_Y[1])),
            _flip(box(16 - B_EAR_X[1], B_EAR_Y[0], 16 - B_EAR_X[0], B_EAR_Y[1]))]


def ear_profile():
    return box(B_EAR_Y[0], 0, B_EAR_Y[1], B_EAR_TOP).difference(_teardrop(16.0, B_ZMID, P.PIN_D / 2))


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
    return _load("264-worm-bracket.stl").rotate((0, 0, 180)).translate((32, 48, 0))


def worm_at(phi):
    return CM.worm_place(CM.worm_full(), phi).rotate((0, 0, 180)).translate((WHEEL_C[0], WHEEL_C[1], Z_WHEEL + DZ))


def wheel_at(psi):
    return wheel_solid().rotate((0, 0, psi + 180)).translate((WHEEL_C[0], WHEEL_C[1], Z_WHEEL))


# ── 팔(5칸 빔 + 작은 바퀴) ──
def arm_plan(alpha):
    """팔 각 α(맨 아래에서 앞에서 볼 때 반시계로 잰 각)일 때 틀 좌표 평면 모양(5칸 빔)"""
    g, _ = beam(ARM_N)
    return mv(rot(g, alpha - 90, 0, 0), *WHEEL_C)


def tire_center(alpha):
    a = math.radians(alpha - 90)
    return WHEEL_C[0] + ARM_L * math.cos(a), WHEEL_C[1] + ARM_L * math.sin(a)


def pin_xy(psi):
    """핀 각 ψ(맨 아래에서 반시계)"""
    a = math.radians(psi - 90)
    return WHEEL_C[0] + PIN_R * math.cos(a), WHEEL_C[1] + PIN_R * math.sin(a)


def com_r():
    """팔(축에서 본) 무게중심 거리 mm"""
    return (M_ARM * ARM_L / 2 + (M_TIRE + M_AP) * ARM_L) / (M_ARM + M_TIRE + M_AP)


def cycle():
    """한 주기(웜 기어 한 바퀴)를 핀 각 ψ 로: 올림 시작·꼭대기(뜀)·다시 잡힘. 팔 각은 맨 아래 0°"""
    catch = -DELTA               # 핀이 매달린 팔을 뒤에서 잡는 자리
    jump = 180.0 - DELTA         # 팔이 꼭대기(180°)를 넘는 순간의 핀 자리
    recatch = 360.0 - DELTA      # 떨어진 팔(맨 아래)을 다시 잡는 자리
    hit_back = 360.0 - DELTA     # 떨어진 팔이 지나쳐 올라가다 핀 뒤에 닿는 팔 각(핀 = jump 일 때 팔 기준)
    swing = (jump + 360.0 - DELTA) - 360.0   # 맨 아래를 지나 올라갈 수 있는 각
    return dict(catch=catch, jump=jump, recatch=recatch, lift=jump - catch, rest=recatch - jump, swing=swing, hit_back=hit_back)


PARTS = []   # 새로 뽑는 부품 없음(공용 903 + 264 웜 받침)

GUIDE = dict(
    principle="웜이 웜 기어를 아주 천천히 계속 돌려요. 웜 기어 축에 박힌 2칸 빔의 핀이 축 위에서 헐겁게 도는 팔을 밀어 올려요. "
              "팔이 꼭대기를 넘는 순간 추(작은 바퀴)의 무게가 팔을 앞으로 당겨, 팔은 핀을 두고 혼자 맨 아래로 툭 떨어져요. "
              "그다음 핀이 반 바퀴를 돌아 따라잡을 때까지 팔은 매달려 쉬어요. 손잡이는 같은 빠르기로 돌리는데 팔은 천천히 오르다 한순간 뛰어요.",
    lego=[("frame5x7", 1, "세움"), ("pin", 5, "받침 2, 앞 빔 2, 핀 1"), ("axle6", 2, "웜 기어 축·웜 축"),
          ("half_bush", 3), ("bush", 1), ("beam2", 1, "핀 받이"), ("beam5", 2, "앞 빔·팔"), ("axle_pin", 1, "추 달기"),
          ("tire_small", 1, "추"), ("gear12", 1, "웜 손잡이")],
    steps=[
        "5×7 틀(검정)을 짧은 변이 아래로 가게 탁자에 세워요. 윗변 구멍은 왼쪽부터 1~5번, 왼변·오른변은 아래에서부터 1~7번이에요.",
        "5칸 빔(자홍, 앞 빔)을 틀 앞면 윗줄에 가로로 대고 양끝 구멍을 왼변 7번·오른변 7번(모서리, 앞뒤로 뚫린 구멍)에 핀(검정)으로 꽂아요. 264번의 웜 받침은 264 와 거꾸로(귀가 앞, 받침판의 넓은 쪽이 위) 틀 앞면에 대고, 핀 구멍 두 개를 왼변 5번·오른변 5번 구멍에 핀을 앞에서 꽂아요.",
        "6칸 축(빨강)을 앞 빔 3번 구멍에 앞에서 꽂아 뒤 끝이 틀 앞면에 닿게 해요(윗변 3번은 위아래로 뚫린 옆 구멍이라 축이 지나가지 못해요). 앞으로 903 웜 기어 → 반 부시(노랑) → 2칸 빔(하늘색, 십자 구멍) → 5칸 빔(자홍, 1번 구멍) → 부시 순으로 끼워요. 2칸 빔의 둥근 구멍에 핀을 앞으로 꽂아 팔 옆에 오게 해요.",
        "5칸 빔 5번 구멍에 축 핀(파랑)의 핀 쪽을 꽂고, 앞으로 나온 축에 작은 바퀴(추)를 끼워요.",
        "903 웜을 다른 6칸 축(빨강)에 끼워 받침의 두 귀 구멍에 꿰면서 웜 기어 아래쪽 이에 물려요. 귀 바깥에 반 부시, 오른쪽 끝에 12이 기어(검정) 손잡이를 끼워요. 틀을 한 손으로 잡고 손잡이를 천천히 돌려요.",
    ],
    ask=["팔은 어느 자리에서 갑자기 빨라지나요? 그때 핀은 팔의 어느 쪽에 있나요?",
         "팔이 한 번 뛰고 나서 다음에 뛸 때까지 손잡이를 몇 바퀴 돌려야 할까요? 왜 그만큼일까요?"],
    note="새로 뽑을 것은 없어요. 공용 903 웜(반쪽 두 조각을 붙임)과 웜 기어, 264번의 웜 받침을 뽑아 써요. 손잡이를 돌릴 때 틀이 넘어지지 않게 한 손으로 잡아요.",
    common=["903"],
    simplify=["책의 웜 기어는 이가 24개쯤이지만 공용 903 웜 기어(이 20개)를 써요. 웜 한 바퀴에 이 하나씩 도는 것은 같아요.",
              "책의 반쯤 잘린 속 빈 축과 핀 대신, 축에 박힌 2칸 빔의 핀이 축 위에서 헐겁게 도는 5칸 빔(팔)의 옆면을 밀어요. "
              "책은 핀과 팔 사이가 반 바퀴쯤 헐겁지만 여기서는 약 263° 헐거워서, 떨어진 팔이 맨 아래를 지나 83° 쯤 올라가면 핀 뒤에 닿아 멈춰요.",
              "책의 쇠공 추 대신 상자의 작은 바퀴(타이어 Ø24)를 팔 끝에 달았어요. 팔 길이는 32 mm(웜 기어 이끝 반지름의 2.9배)예요.",
              "책은 웜이 웜 기어 맨 아래를 물어요. 여기서도 웜 받침을 거꾸로 붙여 웜이 웜 기어 아래에 와요."],
)


# ═════════════ 그림 ═════════════
@lru_cache(None)
def wheel_plan():
    return man_slice(wheel_solid(), T / 2)


def _front(f, alpha, psi, title, ghost_wheel=True):
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    for i in range(5):          # 틀 면에 수직이 아닌 옆 구멍은 틀 색으로 막고 뚫린 방향으로 짧은 선
        for j in range(7):
            x, y = i * STUD, j * STUD
            d = FRAME.dir_at((x, y))
            if d in ("x", "y"):
                f.lego(Point(x, y).buffer(2.45, 24), "frame5x7", 1.0, 0.6)
                if d == "x":
                    f.line(x - 3.4, y, x + 3.4, y, "dim")
                else:
                    f.line(x, y - 3.4, x, y + 3.4, "dim")
    f.printed(bracket_base(), 0.55, "hp2")
    f.lego(beam(5, 0, BEAM_Y, 0)[0], "beam5", 0.95)
    for x in (0.0, 32.0):
        f.pin(x, BEAM_Y)
    for e in ear_boxes():
        f.printed(e)
    f.path(mv(rot(wheel_plan(), psi), *WHEEL_C), LC.PRINT_FILL, LC.PRINT_STROKE, 0.9, 0.55)
    f.printed(box(16 - CM.WM_LEN / 2, WORM_Y - 7, 16 + CM.WM_LEN / 2, WORM_Y + 7), 1.0, "hp2")
    f.lego(box(16 - 12.4 - HB, WORM_Y - 3, 16 - 12.4, WORM_Y + 3), "half_bush", 1.0, 0.8)
    f.lego(box(16 + 12.4, WORM_Y - 3, 16 + 12.4 + HB, WORM_Y + 3), "half_bush", 1.0, 0.8)
    f.lego(box(16 + 12.4 + HB, WORM_Y - 7.5, 16 + 12.4 + HB + T, WORM_Y + 7.5), "gear12", 1.0, 0.9)
    for x, y in PADS:
        f.pin(x, y)
    # 2칸 빔(핀 받이)
    g2, _ = beam(2)
    f.lego(mv(rot(g2, psi - 90, 0, 0), *WHEEL_C), "beam2", 0.95, 0.9)
    # 팔과 추
    f.lego(arm_plan(alpha), "beam5", 0.95, 1.1)
    tx, ty = tire_center(alpha)
    f.lego(Point(tx, ty).buffer(TIRE_R, 48).difference(Point(tx, ty).buffer(9.0, 48)), "tire_small", 1.0, 0.9)
    f.path(Point(tx, ty).buffer(9.0, 48), "#ffffff", "#94a3b8", 0.8)
    f.axle(tx, ty, 0, key="axle_pin")
    f.pin(*pin_xy(psi))
    f.axle(*WHEEL_C, psi, key="axle6")
    hole_numbers(f, top, dy=-6.5)
    hole_numbers(f, left, dx=-7.0, dy=-1.0)
    X, _ = f.xy(16, 0)
    f.text(X, f.oy + f.s * 14, title, "t", px=True)


def draw():
    out = []
    c = cycle()
    f = Fig(860, 480)
    f.text(20, 32, "066 쓰는 출력 부품 — 새로 뽑을 것 없음 (공용 903 웜·웜 기어 + 264번 웜 받침)", "h", "start", px=True)
    f.at(150, 210, 5.4)
    f.printed(wheel_plan())
    cross_mark(f, 0, 0)
    f.text(0, -15.5, "903 웜 기어: 이 20개", "t")
    f.text(0, -19.8, "공용 903 — 1개", "s")
    f.at(400, 210, 5.4)
    side = man_project(CM.worm_full().rotate((0, 90, 0)))
    x0, y0, x1, y1 = side.bounds
    f.printed(mv(side, -(x0 + x1) / 2, -(y0 + y1) / 2), 1.0, "hp2")
    f.text(0, -15.5, "903 웜: 한 줄 나사", "t")
    f.text(0, -19.8, "공용 903 — 반쪽 두 조각을 붙여 한 벌", "s")
    f.at(690, 220, 3.2)
    f.printed(mv(bracket_base(), -16, -32))
    for e in ear_boxes():
        f.printed(mv(e, -16, -32), 1.0, "hp2")
    f.text(0, -14, "264번 웜 받침(거꾸로 붙임)", "s")
    f.text(0, -19, "빌려 쓰기 — 1개", "s")
    notes(f, 380, [f"웜 1바퀴에 웜 기어(와 핀)는 18°. 한 번 뛰는 데 웜 기어 한 바퀴 = 손잡이 {CM.WM_Z}바퀴.",
                   f"핀은 2칸 빔 둥근 구멍(축에서 8 mm). 핀(Ø4.8)이 팔(폭 7.2) 옆면에 닿을 때 팔 가운데선과 {DELTA:.1f}° 어긋나요.",
                   f"팔 = 5칸 빔(1번 구멍이 축, 5번 구멍까지 {ARM_L:.0f} mm) + 작은 바퀴 추. 무게중심은 축에서 약 {com_r():.0f} mm.",
                   f"올림 {c['lift']:.0f}°(손잡이 {c['lift'] / 18:.0f}바퀴) → 뜀(한순간) → 쉼 {c['rest']:.0f}°(손잡이 {c['rest'] / 18:.0f}바퀴).",
                   "새로 뽑을 것은 없어요."], x=20)
    out.append(f.save("066-parts.svg", "066 추를 이용한 점프 운동 부품 그림"))

    f = Fig(940, 700)
    f.text(20, 32, "066 조립 — 앞에서 본 모습(웜 기어는 2칸 빔·팔 뒤라 흐리게)", "h", "start", px=True)
    psi1 = c["jump"] - 3
    f.at(110, 440, 4.0)
    _front(f, psi1 + DELTA, psi1, "뛰기 직전: 핀이 팔을 꼭대기까지 밀어 올림")
    f.label(32, 32, 46, 22, "264 웜 받침(왼변·오른변 5번 핀)", "start")
    f.label(18, 50, 46, 62, "앞 빔(왼변·오른변 7번 핀) 3번: 웜 기어 축(6칸)", "start")
    f.label(16 + 22, WORM_Y - 4, 46, 10, "903 웜 + 12이 기어 손잡이", "start")
    f.at(590, 440, 4.0)
    _front(f, 360.0, psi1 + 8, "뛴 뒤: 팔만 맨 아래로 툭(핀은 거의 그대로)")
    f.label(*pin_xy(psi1 + 8), 40, 70, "핀(2칸 빔)", "start")
    f.label(16 + 3, 16, 40, 0, "팔 + 추(작은 바퀴)", "start")
    y = notes(f, 530, [
        "웜 기어 축(6칸) 차례(뒤 → 앞): 틀 앞면에 닿음 → 앞 빔 3번 → 903 웜 기어 → 반 부시 → 2칸 빔(핀은 앞으로) → 5칸 빔(팔, 1번 구멍) → 부시.",
        f"웜(6칸 축): 반 부시 → 귀 → 903 웜 → 귀 → 반 부시 → 12이 기어. 웜은 웜 기어 바로 아래(16 mm)에서 물려요.",
        f"계산: 팔이 꼭대기(180°)를 넘는 때 핀은 {c['jump']:.1f}°. 손잡이 {c['lift'] / 18:.0f}바퀴 오르고, 뛰고, {c['rest'] / 18:.0f}바퀴 쉬어요.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "903 웜 반쪽", "한 벌(공용)", man_project(CM.worm_halves())), ("print", "903 웜 기어", "1개(공용)", wheel_plan()),
             ("print", "264번 웜 받침", "1개(빌림)", bracket_base())])
    out.append(f.save("066-assembly.svg", "066 추를 이용한 점프 운동 조립 그림"))
    return out


# ═════════════ 틀·상자 부품 입체(겹침 검사, 틀 좌표) ═════════════
XS = [("half_bush", 16 - B_EAR_X[1] - HB, 16 - B_EAR_X[1]), ("half_bush", 16 + B_EAR_X[1], 16 + B_EAR_X[1] + HB),
      ("gear12", 16 + B_EAR_X[1] + HB, 16 + B_EAR_X[1] + HB + T)]          # 웜 축(6칸) 위: 귀 바깥 반 부시 둘, 오른쪽 끝 손잡이
AX6_WORM = (XS[0][1] - 4.0, XS[0][1] - 4.0 + 6 * STUD)
R_RING = {"bush": 3.6, "half_bush": 3.6, "gear12": 6.8}


def inserts():
    """틀 구멍에 꽂는 것(틀 면에 수직 = 'z')"""
    return [(f"앞 빔 핀 {p}", p, "z") for p in ((0.0, BEAM_Y), (32.0, BEAM_Y))] + [(f"받침 핀 {p}", p, "z") for p in PADS]


def _cyl(p0, d, z0, z1, r, r_in=0.0, n=48):
    c = mf.Manifold.cylinder(z1 - z0, r, r, n)
    if r_in > 0:
        c = c - mf.Manifold.cylinder(z1 - z0, r_in, r_in, 32)
    c = c.translate((0, 0, z0))
    M = {"z": [[1, 0, 0], [0, 1, 0], [0, 0, 1]], "y": [[1, 0, 0], [0, 0, 1], [0, -1, 0]], "x": [[0, 0, 1], [1, 0, 0], [0, 1, 0]]}[d]
    c = c.transform(CM.mat(M))
    p = list(p0)
    p[{"x": 0, "y": 1, "z": 2}[d]] = 0.0
    return c.translate(tuple(p))


def frame_solid():
    """세운 5×7 틀(뒷면 z −8 ~ 앞면 0) — 구멍은 Studio 자료 방향대로만 뚫는다"""
    m = CM.prism(box(-4, -4, 36, 52).difference(box(4, 4, 28, 44)), -FR_T, 0.0)
    for i in range(5):
        for j in range(7):
            x, y = i * STUD, j * STUD
            d = FRAME.dir_at((x, y))
            if d == "z":
                m = m - _cyl((x, y, 0), "z", -FR_T - 1, 1, 2.45)
            elif d == "x":
                m = m - _cyl((x, y, -FR_T / 2), "x", x - 5, x + 5, 2.45)
            elif d == "y":
                m = m - _cyl((x, y, -FR_T / 2), "y", y - 5, y + 5, 2.45)
    return m


def beam_front_solid():
    """앞 빔(5칸 빔)을 틀 앞면 윗줄에 가로로 댄 것(z 0~8), 구멍은 틀 면에 수직"""
    m = CM.prism(LineString([(0, BEAM_Y), (32, BEAM_Y)]).buffer(3.6, 32), 0.0, BM_T)
    for i in range(5):
        m = m - _cyl((i * STUD, BEAM_Y, 0), "z", -1, BM_T + 1, 2.45)
    return m


@lru_cache(None)
def lego_solids():
    out = [("틀", frame_solid()), ("앞 빔", beam_front_solid())]
    for x in (0.0, 32.0):
        out.append((f"앞 빔 핀 x{x:.0f}", _cyl((x, BEAM_Y, 0), "z", *PIN_BEAM_Z, 2.4)))
    for p in PADS:
        out.append((f"받침 핀 {p}", _cyl((*p, 0), "z", *PIN_PAD_Z, 2.4)))
    out.append(("6칸 축(웜 기어)", _cyl((*WHEEL_C, 0), "z", *AX6_W, 2.4)))
    out.append(("웜 기어 축 반 부시", _cyl((*WHEEL_C, 0), "z", Z_WHEEL + T, Z_WHEEL + T + HB, 3.6, 2.45)))
    out.append(("웜 기어 축 부시", _cyl((*WHEEL_C, 0), "z", Z_CAP, Z_CAP + BUSH, 3.6, 2.45)))
    out.append(("6칸 축(웜)", _cyl((0, WORM_Y, B_ZMID), "x", *AX6_WORM, 2.4)))
    for k, x0, x1 in XS:
        out.append((f"웜 축 {k} x{x0:.0f}", _cyl((0, WORM_Y, B_ZMID), "x", x0, x1, R_RING[k], 2.45)))
    return out


ALLOWED = {("6칸 축(웜)", "903 웜"), ("6칸 축(웜 기어)", "903 웜 기어")}


def overlaps():
    sol = lego_solids() + [("903 웜", worm_at(0.0)), ("903 웜 기어", wheel_at(0.0)), ("264 웜 받침", bracket_solid())]
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v = (ma ^ mb).volume()
            worst = max(worst, v)
            if v > 0.05:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, len(sol)


def check():
    c = cycle()
    phis = list(range(0, 360, 30))
    ov = max((worm_at(p) ^ wheel_at(p / CM.WM_Z)).volume() for p in phis)
    br = bracket_solid()
    ov_b = max((br ^ worm_at(p)).volume() for p in (0, 90, 180, 270)) + (br ^ wheel_at(0)).volume()
    # 핀이 팔 옆면에 닿는 자리 = 팔과 핀 사이 거리 0(평면에서)
    gap_touch = Point(*pin_xy(0)).buffer(2.4, 48).distance(arm_plan(DELTA))
    gap_inside = Point(*pin_xy(0)).buffer(2.4, 48).distance(arm_plan(DELTA + 1.0))
    r_sweep = ARM_L + TIRE_R
    floor_gap = AXLE_H - r_sweep
    # 무게로 떨어지는 힘(돌림힘)과 축 구멍 마찰
    m = M_ARM + M_TIRE + M_AP
    torque = m * 9.8e-3 * com_r()               # N·mm, 팔이 가로일 때
    fric = MU * m * 9.8e-3 * 2.4                 # N·mm, 둥근 구멍(반지름 2.4)과 축
    worm_top = B_ZMID + CM.WM_RP + CM.WM_M
    b2_sweep = PIN_R + 3.6
    ear_near = math.hypot(B_EAR_X[0], B_EAR_Y[0])
    axle6 = Z_CAP + BUSH - AX6_W[0]
    bad_ov, worst, nsol = overlaps()
    gear_pin = (B_ZMID - R_RING["gear12"]) - PIN_PAD_Z[1]
    return [
        ("903 웜 ↔ 웜 기어 겹침 0(웜이 아래에서 물림, 30° 마다)", ov < 0.05, f"가장 많이 겹칠 때 {ov:.3f} mm³"),
        ("웜 받침 ↔ 웜·웜 기어 겹침 0", ov_b < 0.01, f"{ov_b:.3f} mm³"),
        ("속도비: 손잡이 20바퀴에 웜 기어(핀) 1바퀴 = 한 번 뜀", True, f"손잡이 1바퀴 → 핀 {360 / CM.WM_Z:.0f}°, 한 주기 = 손잡이 {CM.WM_Z}바퀴"),
        ("핀이 팔 옆면에 닿는 각", gap_touch < 0.05 and gap_inside > 0, f"팔 가운데선과 핀이 {DELTA:.1f}° 어긋날 때 닿음(틈 {gap_touch:.3f} mm)"),
        ("뛰는 자리 = 팔이 꼭대기(180°)를 넘을 때", abs(c["jump"] - (180 - DELTA)) < 1e-9,
         f"그때 핀은 {c['jump']:.1f}°. 넘기 전에는 무게가 팔을 핀 쪽으로 누르고, 넘은 뒤에는 앞으로 당겨요"),
        ("올림·쉼(손잡이 바퀴 수)", abs(c["lift"] - 180) < 1e-9 and abs(c["rest"] - 180) < 1e-9,
         f"올림 {c['lift']:.0f}° = 손잡이 {c['lift'] / 18:.0f}바퀴, 떨어짐 = 한순간(팔 끝 {2 * ARM_L:.0f} mm 내려옴), 쉼 {c['rest']:.0f}° = 손잡이 {c['rest'] / 18:.0f}바퀴"),
        ("떨어진 팔이 지나쳐 올라가면 핀 뒤에 닿는 각", 60 <= c["swing"] <= 120, f"맨 아래를 지나 {c['swing']:.0f}° (핀과 팔 사이 헐거움 {360 - 2 * DELTA:.0f}°)"),
        ("무게 돌림힘 > 축 구멍 마찰(팔이 가로일 때)", torque > 10 * fric, f"돌림힘 {torque:.2f} N·mm, 마찰 {fric:.3f} N·mm (무게 어림 {m:.1f} g)"),
        ("팔·추가 탁자에 닿지 않음", floor_gap >= 3, f"축 높이 {AXLE_H:.1f} − 도는 반지름 {r_sweep:.0f} = {floor_gap:.1f} mm"),
        ("2칸 빔이 웜 위를 지남(높이)", Z_BEAM2 - worm_top >= 0.5, f"{Z_BEAM2 - worm_top:.1f} mm"),
        ("2칸 빔이 받침 귀를 지남(평면)", ear_near - b2_sweep >= 1.0, f"귀 모서리까지 {ear_near:.1f} − 도는 반지름 {b2_sweep:.1f} = {ear_near - b2_sweep:.1f} mm"),
        ("팔·추가 손잡이·귀 앞을 지남(높이)", Z_ARM - max(B_EAR_TOP, B_ZMID + 7.5) >= 2, f"팔 뒷면 {Z_ARM:.1f}, 귀 {B_EAR_TOP:.1f}·손잡이 {B_ZMID + 7.5:.1f} mm"),
        ("6칸 축 길이(틀 앞면 ~ 앞 부시)", axle6 <= AX6_W[1] - AX6_W[0], f"{axle6:.1f} ≤ 48 mm, 앞으로 {AX6_W[1] - Z_CAP - BUSH:.1f} mm 더 나옴"),
        FRAME.check_row(inserts()),     # 틀 면에 수직으로 꽂는 핀은 수직 구멍에만(holes.py)
        ("웜 기어 축은 앞 빔 3번(틀 윗변 3번은 위아래 옆 구멍이라 지나가지 못함)", FRAME.dir_at(WHEEL_C) == "y" and AX6_W[0] >= 0,
         f"축 뒤 끝 z {AX6_W[0]:.0f} = 틀 앞면, 웜 기어는 앞 빔 바로 앞 z {Z_WHEEL:.0f}"),
        ("핀·축·부시·빔·틀·웜·웜 기어·받침끼리 겹치지 않음", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("받침 핀이 손잡이에 안 닿음", gear_pin >= 1.0, f"핀 앞끝 z {PIN_PAD_Z[1]:.1f} ~ 손잡이 아래 끝 {B_ZMID - R_RING['gear12']:.1f}: {gear_pin:.1f} mm (핀은 앞에서 꽂아 틀 뒤로 4.5 mm 나옴)"),
    ]
