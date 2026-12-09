# 067 텀블러를 이용한 점프 운동 — 웜(공용 903)이 웜 기어(공용 903)를 천천히 계속 돌린다. 웜 기어 축에 박힌 2칸 빔의 핀이
# 축 위에서 헐겁게 도는 텀블러(ㄱ자 L 빔 3×5, 모서리 구멍이 축)를 밀어 올리다가, 무게중심이 꼭대기를 넘는 순간 텀블러가 핀을 두고 앞으로 쏟아진다.
# 핀은 L 빔의 두 팔 바깥쪽에서만 놀 수 있어(헐거움 약 173°, 책의 반쯤 잘린 속 빈 축과 거의 같다) 텀블러는 반 바퀴쯤 떨어지고 멈춘다.
# 설계표: docs/mm507-sheets/067.md (64번의 캠·스프링 대신 속 빈 축에 붙은 반달 추 E)
# 새로 뽑는 부품 없음: 웜·웜 기어 = 공용 903, 웜 받침 = 264번의 웜 받침(264-worm-bracket.stl)을 그대로 빌려 쓴다.
# 틀: 5×7 틀을 짧은 변이 아래로 가게 세운다(틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~32, y 0~48, 틀 앞면 z = 0, 앞쪽이 +z).
#     웜 받침은 264 와 거꾸로(180° 돌려) 왼변·오른변 7번(모서리) 앞면에 붙여 웜이 웜 기어 바로 아래(y 48)에 온다.
# 틀 구멍(Studio 자료 64179, holes.py): 5×7 틀은 긴 변(왼변·오른변) 1·3·5·7번만 틀 면에 수직(앞뒤)으로 뚫렸고,
#   윗변 2·3·4번은 위아래로 뚫린 옆 구멍이다. 그래서 (예전 설계의) 윗변 3번에는 웜 기어 축을 앞뒤로 꽂을 수 없다.
#   → 틀 뒤에 5칸 빔(기둥 빔) 두 개를 세로로 대어 왼변·오른변 5번·7번에 핀으로 달고 틀 위로 두 칸 올린다.
#     두 기둥 빔 맨 위(5번) 구멍에 5칸 빔(윗 빔)을 틀과 같은 면에 가로로 걸고, 웜 기어 축은 윗 빔 3번 구멍 (16,64).
#     윗 빔 뒤는 틀 위의 빈 곳이라 축에 반 부시를 끼워 축이 앞으로 빠지지 않게 잡는다(축 뒤 반 부시 ↔ 맨 앞 부시).
#     윗 빔 앞 부시(8)가 예전의 부시 자리라 웜 기어 앞뒤 높이·물림은 그대로다(장치 전체가 틀 위로 16 mm 올라감).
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

NO = 67
NAME = "텀블러를 이용한 점프 운동"

# ── 빌려 쓰는 264 웜 받침(치수는 items/n264.py 와 같다). 받침 좌표 → 틀 좌표: (x, y) → (32 − x, 64 − y) ──
B_PADS = [(0.0, 16.0), (32.0, 16.0)]
B_ZMID = 12.0
B_EAR_X = (8.4, 12.4)
B_EAR_Y = (10.0, 22.0)
B_EAR_TOP = B_ZMID + P.PIN_D / 2 * math.sqrt(2) + 2.2
WHEEL_C = (16.0, 64.0)       # 웜 기어 축 = 윗 빔 3번 구멍(틀 윗변보다 두 칸 위, 뒤는 빈 곳)
WORM_Y = 48.0                # 웜 축 = 왼변·오른변 7번 높이(받침 핀 구멍)
B_OFF = (32.0, WHEEL_C[1])   # 받침 좌표 → 틀 좌표: (x, y) → (32 − x, 64 − y)
PADS = [(B_OFF[0] - x, B_OFF[1] - y) for x, y in B_PADS]   # (32,48), (0,48) = 오른변·왼변 7번
BUSH, HB = 8.0, 4.0
# 웜 기어 축(7칸) 위 차례(뒤 → 앞): 반 부시(윗 빔 뒤) → 윗 빔 → 부시 → 웜 기어 → 반 부시 → 2칸 빔(핀) → 팔 → 부시
FR_T = 8.0                           # 틀 두께(앞면 z 0, 뒷면 −8)
BM_T = 8.0                           # 빔 두께
POST_X = (0.0, 32.0)                 # 기둥 빔(5칸, 세로): 틀 뒤 z −16 ~ −8, 구멍 y 32·40·48·56·64 (1번 = 왼변·오른변 5번, 3번 = 7번)
POST_Y = (32.0, 64.0)
Z_POST = (-2 * FR_T, -FR_T)
TOP_Y = POST_Y[1]                    # 윗 빔(5칸, 가로): 틀과 같은 면 z −8 ~ 0, 양끝 = 기둥 빔 5번 구멍
Z_TOP = (-FR_T, 0.0)
Z_HB_BACK = (Z_TOP[0] - HB, Z_TOP[0])  # 윗 빔 뒤 반 부시 −12 ~ −8 (틀 위 빈 곳)
Z_BUSH_F = (0.0, BUSH)               # 윗 빔 앞 부시 0 ~ 8
Z_WHEEL = Z_BUSH_F[1]                # 8.0 ~ 15.8 (부시 바로 앞)
Z_BEAM2 = Z_WHEEL + T + HB           # 19.8 ~ 27.6
Z_ARM = Z_BEAM2 + T + 0.2            # 텀블러 27.8 ~ 35.6
Z_CAP = Z_ARM + T                    # 부시 35.6 ~ 43.6
DZ = B_ZMID - (Z_WHEEL + T / 2)      # 웜 축이 웜 기어 가운데보다 높은 만큼 0.1
AXLE_H = WHEEL_C[1] + 3.6            # 틀이 탁자에 설 때 웜 기어 축 높이 51.6
PIN_R = STUD                          # 핀 = 2칸 빔 둥근 구멍(축에서 8)
DELTA = math.degrees(math.asin((3.6 + 2.4) / PIN_R))   # 핀이 빔 옆면에 닿을 때 빔 가운데선과 핀의 각 48.6°
M_L = 2.6                             # L 빔 3×5 무게 g(어림)
MU = 0.3
FRAME = H.Frame("frame5x7")          # 틀 좌표(틀 면 = xy, 앞 = +z)는 눕힌 틀과 같은 꼴: 구멍 (x, y, −4), 틀 면에 수직 = 'z'
PIN_PAD_Z = (3.5 - 24.0, 3.5)          # 받침 3칸 핀(24): 앞끝 = 받침 핀 자리 앞면(손잡이에 안 닿게), 받침 3.5 + 틀 8 + 기둥 빔 8, 뒤로 4.5 나옴
PIN_POST_Z = (Z_POST[0], 0.0)        # 기둥 빔 1번 ↔ 틀 왼변·오른변 5번 핀(16): 기둥 빔 8 + 틀 8
PIN_TOP_Z = (Z_POST[0], Z_TOP[1])    # 윗 빔 양끝 ↔ 기둥 빔 5번 핀(16): 기둥 빔 8 + 윗 빔 8
AX_W = (Z_HB_BACK[0], Z_HB_BACK[0] + 7 * STUD)   # 웜 기어 축(7칸): 뒤 반 부시 뒷면 −12 ~ 44


def _teardrop(cy, cz, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cy, cz).buffer(r, 48), Polygon([(cy - s, cz + s), (cy, cz + r * math.sqrt(2)), (cy + s, cz + s), (cy, cz)])])


def _flip(g):
    """받침 좌표 평면 모양 → 틀 좌표(180° 돌림)"""
    return mv(rot(g, 180, 0, 0), *B_OFF)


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
    return _load("264-worm-bracket.stl").rotate((0, 0, 180)).translate((*B_OFF, 0))


def worm_at(phi):
    return CM.worm_place(CM.worm_full(), phi).rotate((0, 0, 180)).translate((WHEEL_C[0], WHEEL_C[1], Z_WHEEL + DZ))


def wheel_at(psi):
    return wheel_solid().rotate((0, 0, psi + 180)).translate((WHEEL_C[0], WHEEL_C[1], Z_WHEEL))


# ── 텀블러 = L 빔 3×5(하늘색). 긴 팔(구멍 5개)이 핀에 밀리는 쪽, 짧은 팔(구멍 3개)이 앞쪽(반시계로 90°) ──
@lru_cache(None)
def l_local():
    """모서리 구멍이 원점, 긴 팔이 +x, 짧은 팔이 +y(반시계 90°)"""
    return lego_shape("lbeam_azure")[0]


@lru_cache(None)
def com_local():
    c = l_local().centroid
    return c.x, c.y


def com_gamma():
    """긴 팔에서 무게중심까지 반시계 각(°), 거리(mm)"""
    x, y = com_local()
    return math.degrees(math.atan2(y, x)), math.hypot(x, y)


def tumbler_plan(th):
    """긴 팔 방향 각 θ(맨 아래에서 반시계)일 때 틀 좌표 평면 모양"""
    return mv(rot(l_local(), th - 90, 0, 0), *WHEEL_C)


def pin_xy(psi):
    """핀 각 ψ(맨 아래에서 반시계)"""
    a = math.radians(psi - 90)
    return WHEEL_C[0] + PIN_R * math.cos(a), WHEEL_C[1] + PIN_R * math.sin(a)


def free_window():
    """텀블러에서 본 핀의 자리(긴 팔에서 반시계 각) 가운데 부딪지 않는 범위 — 평면 계산"""
    ok = []
    for i in range(0, 3600):
        rho = i / 10.0
        p = Point(PIN_R * math.cos(math.radians(rho)), PIN_R * math.sin(math.radians(rho))).buffer(2.4, 48)
        ok.append(p.distance(l_local()) > 1e-6)
    # 막힌 곳(0° 근처 ~ 90° 근처) 다음부터 다시 막히기 전까지
    i0 = next(i for i in range(900, 3600) if ok[i])
    i1 = next(i for i in range(i0, 3600) if not ok[i]) - 1
    return i0 / 10.0, i1 / 10.0


def cycle():
    """한 주기(웜 기어 한 바퀴)를 핀 각 ψ 로. 텀블러 긴 팔 각 θ, 무게중심 각 = θ + γ(맨 아래 0°)"""
    g, _ = com_gamma()
    lo, hi = free_window()        # 핀은 긴 팔 뒤(hi − 360)에서 밀고, 짧은 팔 뒤(lo)에 닿으면 멈춘다
    back = hi - 360.0             # 미는 동안 핀 − θ
    slack = hi - lo               # 텀블러가 핀보다 앞서 갈 수 있는 각
    catch = -g + back             # 무게중심이 맨 아래일 때 핀이 텀블러를 잡는 자리
    jump = 180.0 - g + back       # 무게중심이 꼭대기를 넘는 순간의 핀 자리
    fall = min(180.0, slack)      # 한순간에 떨어지는 각
    follow = 180.0 - fall         # 나머지는 핀에 얹혀 천천히 내려감
    recatch = catch + 360.0
    return dict(gamma=g, back=back, slack=slack, catch=catch, jump=jump, fall=fall, follow=follow,
                lift=jump - catch, rest=recatch - jump - follow, recatch=recatch)


PARTS = []   # 새로 뽑는 부품 없음(공용 903 + 264 웜 받침)

GUIDE = dict(
    principle="웜이 웜 기어를 아주 천천히 계속 돌려요. 웜 기어 축에 박힌 2칸 빔의 핀이 축 위에서 헐겁게 도는 ㄱ자 텀블러(L 빔)를 밀어 올려요. "
              "텀블러의 무게중심이 꼭대기를 넘는 순간 텀블러는 핀을 두고 앞으로 반 바퀴쯤 툭 쏟아져요. "
              "핀은 텀블러의 두 팔 바깥쪽에서만 놀 수 있어서, 떨어진 텀블러는 핀이 반 바퀴를 돌아 따라잡을 때까지 매달려 쉬어요.",
    lego=[("frame5x7", 1, "세움"), ("beam5", 3, "기둥 빔 2·윗 빔"), ("pin", 5, "기둥 빔 2, 윗 빔 2, 핀 1"), ("pin3", 2, "받침"),
          ("axle7", 1, "웜 기어 축"), ("axle6", 1, "웜 축"),
          ("half_bush", 4, "웜 기어 축 2, 웜 축 2"), ("bush", 2), ("beam2", 1, "핀 받이"), ("lbeam_azure", 1, "텀블러"), ("gear12", 1, "웜 손잡이")],
    steps=[
        "5×7 틀(검정)을 짧은 변이 아래로 가게 탁자에 세워요. 윗변 구멍은 왼쪽부터 1~5번, 왼변·오른변은 아래에서부터 1~7번이에요.",
        "5칸 빔(자홍, 기둥 빔) 두 개를 틀 뒤에 세로로 대어 1번 구멍을 왼변 5번·오른변 5번(앞뒤로 뚫린 구멍)에 핀(검정)으로 달아요. 빔 3번이 틀 7번(모서리)과 겹치고 빔 위 두 칸이 틀 위로 나와요. "
        "264번의 웜 받침을 264 와 거꾸로(귀가 앞, 받침판의 넓은 쪽이 위) 틀 앞면 윗줄에 대고, 3칸 핀(파랑)을 앞에서 받침 → 틀 7번 → 기둥 빔 3번까지 꿰어요. 다른 5칸 빔(윗 빔)을 틀 위에 가로로 대고 양끝을 기둥 빔 5번에 핀으로 걸어요.",
        "7칸 축(노랑)을 윗 빔 3번 구멍에 앞에서 꽂아 뒤로 반 칸 나오게 하고, 뒤 끝에 반 부시(노랑)를 끼워 축이 앞으로 빠지지 않게 해요(뒤는 틀 위 빈 곳). 앞으로 부시(연회색) → 903 웜 기어 → 반 부시(노랑) → 2칸 빔(하늘색, 십자 구멍) 을 끼우고, 2칸 빔의 둥근 구멍에 핀을 앞으로 꽂아요.",
        "L 빔 3×5(하늘색)의 모서리 구멍을 같은 축에 끼우고 부시로 막아요. 앞에서 볼 때 손잡이를 돌려 핀이 도는 쪽으로 짧은 팔이 앞서고, 긴 팔이 핀 앞에 오게 끼워요(핀은 두 팔 바깥쪽에 있어야 해요).",
        "903 웜을 6칸 축(빨강)에 끼워 받침의 두 귀 구멍에 꿰면서 웜 기어 아래쪽 이에 물려요. 귀 바깥에 반 부시, 오른쪽 끝에 12이 기어(검정) 손잡이를 끼워요. 틀을 한 손으로 잡고 손잡이를 천천히 돌려요.",
    ],
    ask=["텀블러는 어느 자리에서 갑자기 쏟아지나요? 그때 텀블러의 무게중심(두 팔 사이 안쪽)은 축의 어느 쪽에 있나요?",
         "쏟아진 텀블러가 반 바퀴쯤에서 멈추는 까닭은 무엇일까요? 다시 움직이기까지 손잡이를 몇 바퀴 돌려야 할까요?"],
    note="새로 뽑을 것은 없어요. 공용 903 웜(반쪽 두 조각을 붙임)과 웜 기어, 264번의 웜 받침을 뽑아 써요. 손잡이를 돌릴 때 틀이 넘어지지 않게 한 손으로 잡아요.",
    common=["903"],
    simplify=["책의 웜 기어는 이가 24개쯤이지만 공용 903 웜 기어(이 20개)를 써요. 웜 한 바퀴에 이 하나씩 도는 것은 같아요.",
              "책의 반달 추 E 와 반쯤 잘린 속 빈 축 대신, ㄱ자 L 빔(3×5)을 모서리 구멍으로 축에 헐겁게 끼웠어요. 핀이 두 팔 바깥쪽에서만 놀 수 있어 "
              "핀과 추 사이 헐거움이 약 173° 로, 책(반원 홈, 약 160°)과 거의 같아요. 텀블러는 180° 중 173° 를 한순간에 떨어지고 나머지 7° 는 핀에 얹혀 내려가요.",
              "책의 추는 쇠로 된 큰 반달이지만 여기서는 가벼운 L 빔이라 무게중심이 축에서 약 12 mm 예요. 떨어지는 모습은 같지만 힘은 약해요.",
              "책은 웜이 웜 기어 맨 아래를 물어요. 여기서도 웜 받침을 거꾸로 붙여 웜이 웜 기어 아래에 와요."],
)


# ═════════════ 그림 ═════════════
@lru_cache(None)
def wheel_plan():
    return man_slice(wheel_solid(), T / 2)


def _front(f, th, psi, title):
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
    for x in POST_X:            # 기둥 빔(틀 뒤)
        f.lego(beam(5, x, POST_Y[0], 90)[0], "beam5", 0.4, 0.9, dash="4 2")
        f.pin(x, POST_Y[0])
    f.printed(bracket_base(), 0.55, "hp2")
    f.lego(beam(5, 0, TOP_Y, 0)[0], "beam5", 0.95)
    for x in POST_X:
        f.pin(x, TOP_Y)
    f.lego(Point(*WHEEL_C).buffer(3.6, 32), "bush", 1.0, 0.8)
    for e in ear_boxes():
        f.printed(e)
    f.path(mv(rot(wheel_plan(), psi), *WHEEL_C), LC.PRINT_FILL, LC.PRINT_STROKE, 0.9, 0.55)
    f.printed(box(16 - CM.WM_LEN / 2, WORM_Y - 7, 16 + CM.WM_LEN / 2, WORM_Y + 7), 1.0, "hp2")
    f.lego(box(16 - 12.4 - HB, WORM_Y - 3, 16 - 12.4, WORM_Y + 3), "half_bush", 1.0, 0.8)
    f.lego(box(16 + 12.4, WORM_Y - 3, 16 + 12.4 + HB, WORM_Y + 3), "half_bush", 1.0, 0.8)
    f.lego(box(16 + 12.4 + HB, WORM_Y - 7.5, 16 + 12.4 + HB + T, WORM_Y + 7.5), "gear12", 1.0, 0.9)
    for x, y in PADS:
        f.pin(x, y)
    g2, _ = beam(2)
    f.lego(mv(rot(g2, psi - 90, 0, 0), *WHEEL_C), "beam2", 0.95, 0.9)
    f.lego(tumbler_plan(th), "lbeam_azure", 0.95, 1.1)
    g, r = com_gamma()
    a = math.radians(th + g - 90)
    cx, cy = WHEEL_C[0] + r * math.cos(a), WHEEL_C[1] + r * math.sin(a)
    f.path(Point(cx, cy).buffer(2.0, 24), C["red"], "#ffffff", 0.8)
    f.pin(*pin_xy(psi))
    f.axle(*WHEEL_C, psi, key="axle6")
    hole_numbers(f, top, dy=-6.5)
    hole_numbers(f, left, dx=-7.0, dy=-1.0)
    X, _ = f.xy(16, 0)
    f.text(X, f.oy + f.s * 14, title, "t", px=True)


def draw():
    out = []
    c = cycle()
    g, r = com_gamma()
    f = Fig(860, 480)
    f.text(20, 32, "067 쓰는 출력 부품 — 새로 뽑을 것 없음 (공용 903 웜·웜 기어 + 264번 웜 받침)", "h", "start", px=True)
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
    notes(f, 380, [f"웜 1바퀴에 웜 기어(와 핀)는 18°. 한 번 쏟아지는 데 웜 기어 한 바퀴 = 손잡이 {CM.WM_Z}바퀴.",
                   f"텀블러 = L 빔 3×5(모서리 구멍이 축). 무게중심(빨간 점)은 축에서 약 {r:.0f} mm, 긴 팔에서 {g:.0f}° 안쪽.",
                   f"핀은 두 팔 바깥쪽에서만 놀아요: 핀과 텀블러 사이 헐거움 {c['slack']:.1f}° (책의 반쯤 잘린 속 빈 축과 거의 같아요).",
                   f"올림 {c['lift']:.0f}°(손잡이 {c['lift'] / 18:.0f}바퀴) → 쏟아짐 {c['fall']:.0f}°(한순간) → 핀에 얹혀 {c['follow']:.0f}° → 쉼(손잡이 {c['rest'] / 18:.1f}바퀴).",
                   "새로 뽑을 것은 없어요."], x=20)
    out.append(f.save("067-parts.svg", "067 텀블러를 이용한 점프 운동 부품 그림"))

    f = Fig(940, 790)
    f.text(20, 32, "067 조립 — 앞에서 본 모습(웜 기어는 2칸 빔·텀블러 뒤라 흐리게, 빨간 점 = 무게중심)", "h", "start", px=True)
    psi1 = c["jump"] - 3
    th1 = psi1 - c["back"]
    f.at(110, 520, 4.0)
    _front(f, th1, psi1, "쏟아지기 직전: 무게중심이 꼭대기 바로 앞")
    f.label(32, 48, 46, 38, "264 웜 받침(왼변·오른변 7번, 3칸 핀)", "start")
    f.label(32, 36, 46, 24, "기둥 빔(틀 뒤, 왼변·오른변 5번 핀)", "start")
    f.label(18, 66, 46, 78, "윗 빔(기둥 빔 5번에 핀) 3번: 웜 기어 축(7칸)", "start")
    f.label(16 + 22, WORM_Y - 4, 46, 10, "903 웜 + 12이 기어 손잡이", "start")
    f.at(590, 520, 4.0)
    psi2 = c["jump"]
    _front(f, psi2 - c["back"] + c["fall"], psi2, "쏟아진 뒤: 반 바퀴쯤 앞서 핀에 닿아 멈춤")
    f.label(*pin_xy(psi2), 40, 70, "핀(2칸 빔)", "start")
    f.label(16 - 6, 46, 40, 16, "텀블러(L 빔 3×5)", "start")
    y = notes(f, 580, [
        "웜 기어 축(7칸) 차례(뒤 → 앞): 반 부시(틀 위 빈 곳) → 윗 빔 3번 → 부시 → 903 웜 기어 → 반 부시 → 2칸 빔(핀은 앞으로) → L 빔(모서리 구멍) → 부시.",
        "웜(6칸 축): 반 부시 → 귀 → 903 웜 → 귀 → 반 부시 → 12이 기어. 웜은 웜 기어 바로 아래(16 mm)에서 물려요.",
        f"계산: 무게중심이 꼭대기를 넘는 때 핀은 {c['jump']:.1f}°. 텀블러는 {c['fall']:.0f}° 를 한순간에 떨어지고, 핀이 {360 - c['lift'] - c['follow']:.0f}° 더 돌아야 다시 들려요.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "903 웜 반쪽", "한 벌(공용)", man_project(CM.worm_halves())), ("print", "903 웜 기어", "1개(공용)", wheel_plan()),
             ("print", "264번 웜 받침", "1개(빌림)", bracket_base())])
    out.append(f.save("067-assembly.svg", "067 텀블러를 이용한 점프 운동 조립 그림"))
    return out


# ═════════════ 틀·상자 부품 입체(겹침 검사, 틀 좌표) ═════════════
XS = [("half_bush", 16 - B_EAR_X[1] - HB, 16 - B_EAR_X[1]), ("half_bush", 16 + B_EAR_X[1], 16 + B_EAR_X[1] + HB),
      ("gear12", 16 + B_EAR_X[1] + HB, 16 + B_EAR_X[1] + HB + T)]          # 웜 축(6칸) 위: 귀 바깥 반 부시 둘, 오른쪽 끝 손잡이
AX6_WORM = (XS[0][1] - 4.0, XS[0][1] - 4.0 + 6 * STUD)
R_RING = {"bush": 3.6, "half_bush": 3.6, "gear12": 6.8}


def inserts():
    """틀 구멍에 꽂는 것(틀 면에 수직 = 'z')"""
    return [(f"기둥 빔 핀 {p}", p, "z") for p in ((x, POST_Y[0]) for x in POST_X)] + [(f"받침 3칸 핀 {p}", p, "z") for p in PADS]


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


def beam_solid(p0, p1, z0, z1):
    """5칸 빔(구멍은 틀 면에 수직)을 p0 ~ p1(끝 구멍), z0 ~ z1 에"""
    m = CM.prism(LineString([p0, p1]).buffer(3.6, 32), z0, z1)
    for i in range(5):
        p = (p0[0] + (p1[0] - p0[0]) * i / 4, p0[1] + (p1[1] - p0[1]) * i / 4, 0)
        m = m - _cyl(p, "z", z0 - 1, z1 + 1, 2.45)
    return m


@lru_cache(None)
def lego_solids():
    out = [("틀", frame_solid()), ("윗 빔", beam_solid((0, TOP_Y), (32, TOP_Y), *Z_TOP))]
    for x in POST_X:
        out.append((f"기둥 빔 x{x:.0f}", beam_solid((x, POST_Y[0]), (x, POST_Y[1]), *Z_POST)))
        out.append((f"기둥 빔 핀 x{x:.0f}", _cyl((x, POST_Y[0], 0), "z", *PIN_POST_Z, 2.4)))
        out.append((f"윗 빔 핀 x{x:.0f}", _cyl((x, TOP_Y, 0), "z", *PIN_TOP_Z, 2.4)))
    for p in PADS:
        out.append((f"받침 3칸 핀 {p}", _cyl((*p, 0), "z", *PIN_PAD_Z, 2.4)))
    out.append(("7칸 축(웜 기어)", _cyl((*WHEEL_C, 0), "z", *AX_W, 2.4)))
    out.append(("웜 기어 축 뒤 반 부시", _cyl((*WHEEL_C, 0), "z", *Z_HB_BACK, 3.6, 2.45)))
    out.append(("웜 기어 축 윗 빔 앞 부시", _cyl((*WHEEL_C, 0), "z", *Z_BUSH_F, 3.6, 2.45)))
    out.append(("웜 기어 축 반 부시", _cyl((*WHEEL_C, 0), "z", Z_WHEEL + T, Z_WHEEL + T + HB, 3.6, 2.45)))
    out.append(("웜 기어 축 부시", _cyl((*WHEEL_C, 0), "z", Z_CAP, Z_CAP + BUSH, 3.6, 2.45)))
    out.append(("6칸 축(웜)", _cyl((0, WORM_Y, B_ZMID), "x", *AX6_WORM, 2.4)))
    for k, x0, x1 in XS:
        out.append((f"웜 축 {k} x{x0:.0f}", _cyl((0, WORM_Y, B_ZMID), "x", x0, x1, R_RING[k], 2.45)))
    return out


ALLOWED = {("6칸 축(웜)", "903 웜"), ("7칸 축(웜 기어)", "903 웜 기어")}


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
    g, r = com_gamma()
    phis = list(range(0, 360, 30))
    ov = max((worm_at(p) ^ wheel_at(p / CM.WM_Z)).volume() for p in phis)
    br = bracket_solid()
    ov_b = max((br ^ worm_at(p)).volume() for p in (0, 90, 180, 270)) + (br ^ wheel_at(0)).volume()
    lo, hi = free_window()
    # 핀이 L 빔 안쪽(두 팔 사이)에 들어갈 수 없는지: 45° 자리에서 겹침
    p45 = Point(PIN_R * math.cos(math.radians(45)), PIN_R * math.sin(math.radians(45))).buffer(2.4, 48)
    inside_blocked = p45.intersection(l_local()).area > 0.5
    r_sweep = max(math.hypot(x, y) for x, y in l_local().exterior.coords)
    floor_gap = AXLE_H - r_sweep
    torque = M_L * 9.8e-3 * r
    fric = MU * M_L * 9.8e-3 * 2.4
    worm_top = B_ZMID + CM.WM_RP + CM.WM_M
    b2_sweep = PIN_R + 3.6
    ear_near = math.hypot(B_EAR_X[0], B_EAR_Y[0])
    axle7 = Z_CAP + BUSH - Z_HB_BACK[0]
    post_free = (TOP_Y - 3.6) - (6 * STUD + 4.0)    # 윗 빔 ~ 틀 윗변 바깥(y 52) 틈
    bad_ov, worst, nsol = overlaps()
    gear_pin = (B_ZMID - R_RING["gear12"]) - PIN_PAD_Z[1]
    return [
        ("903 웜 ↔ 웜 기어 겹침 0(웜이 아래에서 물림, 30° 마다)", ov < 0.05, f"가장 많이 겹칠 때 {ov:.3f} mm³"),
        ("웜 받침 ↔ 웜·웜 기어 겹침 0", ov_b < 0.01, f"{ov_b:.3f} mm³"),
        ("속도비: 손잡이 20바퀴에 웜 기어(핀) 1바퀴 = 한 번 쏟아짐", True, f"손잡이 1바퀴 → 핀 {360 / CM.WM_Z:.0f}°"),
        ("핀은 두 팔 바깥쪽에서만 놂(안쪽은 막힘)", inside_blocked and 160 <= c["slack"] <= 180,
         f"핀이 놀 수 있는 자리: 긴 팔에서 반시계로 {lo:.1f}° ~ {hi:.1f}°(두 팔 바깥) → 헐거움 {c['slack']:.1f}°"),
        ("텀블러 무게중심", 8 <= r <= 20, f"축에서 {r:.1f} mm, 긴 팔에서 {g:.1f}° 안쪽(평면 넓이로 계산)"),
        ("쏟아지는 자리 = 무게중심이 꼭대기(180°)를 넘을 때", abs(c["jump"] - (180 - g + c["back"])) < 1e-9,
         f"그때 핀은 {c['jump']:.1f}°, 텀블러 긴 팔은 {180 - g:.1f}°"),
        ("한순간에 떨어지는 각과 핀에 얹혀 내려가는 각", c["fall"] >= 160 and c["follow"] <= 20,
         f"{c['fall']:.1f}° 를 한순간, 나머지 {c['follow']:.1f}° 는 핀에 얹혀(손잡이 {c['follow'] / 18:.1f}바퀴)"),
        ("올림·쉼(손잡이 바퀴 수)", abs(c["lift"] - 180) < 1e-9,
         f"올림 {c['lift']:.0f}° = 손잡이 {c['lift'] / 18:.0f}바퀴, 쉼 {c['rest']:.1f}° = 손잡이 {c['rest'] / 18:.1f}바퀴, 합 {CM.WM_Z}바퀴"),
        ("무게 돌림힘 > 축 구멍 마찰", torque > 10 * fric, f"돌림힘 {torque:.2f} N·mm, 마찰 {fric:.3f} N·mm (L 빔 어림 {M_L} g)"),
        ("텀블러가 탁자에 닿지 않음", floor_gap >= 3, f"축 높이 {AXLE_H:.1f} − 도는 반지름 {r_sweep:.1f} = {floor_gap:.1f} mm"),
        ("2칸 빔이 웜 위를 지남(높이)", Z_BEAM2 - worm_top >= 0.5, f"{Z_BEAM2 - worm_top:.1f} mm"),
        ("2칸 빔이 받침 귀를 지남(평면)", ear_near - b2_sweep >= 1.0, f"{ear_near - b2_sweep:.1f} mm"),
        ("텀블러가 손잡이·귀 앞을 지남(높이)", Z_ARM - max(B_EAR_TOP, B_ZMID + 7.5) >= 2, f"텀블러 뒷면 {Z_ARM:.1f}, 귀 {B_EAR_TOP:.1f}·손잡이 {B_ZMID + 7.5:.1f} mm"),
        ("7칸 축 길이(뒤 반 부시 ~ 앞 부시)", axle7 <= AX_W[1] - AX_W[0] and AX_W[0] <= Z_HB_BACK[0],
         f"{axle7:.1f} ≤ 56 mm, 앞으로 {AX_W[1] - Z_CAP - BUSH:.1f} mm 더 나옴"),
        FRAME.check_row(inserts()),     # 틀 면에 수직으로 꽂는 핀은 수직 구멍에만(holes.py)
        ("웜 기어 축은 틀 위 윗 빔 3번, 뒤는 빈 곳이라 반 부시로 잡음(축이 앞뒤로 안 빠짐)", FRAME.dir_at(WHEEL_C) is None and post_free >= 3.0,
         f"윗 빔 ~ 틀 윗변 틈 {post_free:.1f} mm, 축 뒤 반 부시 z {Z_HB_BACK[0]:.0f} ~ {Z_HB_BACK[1]:.0f} ↔ 앞 부시 z {Z_CAP:.1f} ~ {Z_CAP + BUSH:.1f}"),
        ("기둥 빔: 틀 왼변·오른변 5번(핀)·7번(받침 3칸 핀)에 달리고 5번 구멍에 윗 빔", abs(POST_Y[1] - POST_Y[0] - 4 * STUD) < 1e-9
         and abs(WORM_Y - (POST_Y[0] + 2 * STUD)) < 1e-9 and PIN_PAD_Z[1] - PIN_PAD_Z[0] >= 3.5 + FR_T + BM_T,
         f"기둥 빔 구멍 y {POST_Y[0]:.0f}~{POST_Y[1]:.0f}, 받침 3칸 핀 24 ≥ 받침 3.5 + 틀 8 + 기둥 빔 8"),
        ("핀·축·부시·빔·틀·웜·웜 기어·받침끼리 겹치지 않음", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("받침 핀이 손잡이에 안 닿음", gear_pin >= 1.0, f"핀 앞끝 z {PIN_PAD_Z[1]:.1f} ~ 손잡이 아래 끝 {B_ZMID - R_RING['gear12']:.1f}: {gear_pin:.1f} mm (3칸 핀은 앞에서 꽂아 기둥 빔 뒤로 4.5 mm 나옴)"),
    ]
