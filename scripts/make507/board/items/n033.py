# 033 타원 기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m033.ts, 설계표 docs/mm507-sheets/033.md 를 참고.
# 같은 모양의 「달걀꼴(타원꼴)」 기어 두 개가 가운데 축으로 돌며 미끄럼 없이 맞물려요. 왼쪽(구동)을 같은 빠르기로 돌리면
# 오른쪽(종동)은 한 바퀴에 두 번 빨라졌다 느려졌다 해요(속도비 b/a ~ a/b = 0.62 ~ 1.61).
#
# 피치 곡선(설계표 「검증 수정」, 모델 kit ovalPitch): 가운데 축 2차 타원(오벌)
#   r(φ) = 2ab / ((a + b) − (a − b)·cos 2φ),  r 은 a(φ 0, 긴 끝) ~ b(φ 90°,짧은 옆).
#   같은 곡선 둘이 축 사이 d = a + b 에서 미끄럼 없이 굴러요(r1 + r2 = d). 초점 축 타원(축 사이 = 긴지름)은
#   판화처럼 축이 가운데에 올 수 없어서 설계표에서 버렸어요(모델도 오벌).
# 축 사이 d = 80 mm(구멍 G8·O8, 모델 77 mm). b/a = 0.59/0.95 를 그대로 두어 a = 49.35, b = 30.65.
# 이 26개(모델과 같음, 4k + 2): 긴 끝 → 짧은 옆이 6.5 피치라 긴 끝에 이골, 짧은 옆에 이가 와서 같은 모양 둘이 맞물려요.
# 이 모양: 압력각 20° 곧은 이 랙을 피치 곡선 위로 미끄럼 없이 굴려 깎은 모양(창성). 피치 곡선은 어디서나 볼록해요
#   (곡률 반지름 22 ~ 127 mm). 랙 이를 BL 만큼 두껍게 해 기어 이가 얇아요 → 축이 ±0.4 mm 놀아도 안 걸려요.
#   틈 배분: 피치 곡선 접선이 축 사이 선에 최대 26° 기울어, 축 사이가 줄 때 한쪽 이 옆면이 빨리 닫혀요(0.4 mm 에 약 0.29 mm).
#   BL 0.35 = 제자리 한쪽 틈 0.33~0.47, 축 사이 −0.4 에서도 0.04 mm 남음(BL 0.30 이면 닿음).
#
# 층(뒤판 앞면 = z 0, 앞으로 +): 받침판 0~3 · 받침 턱 3~4 · 기어 4~12 · 기둥 끝 12.3 · 누름 와셔 12.3~14.8
#   · 축 꼬치 앞끝 19 · 손잡이 꼬치 5~35. 받침판의 Ø10 기둥 두 개가 두 축 사이를 정확히 80 mm 로 지키고,
#   기둥 속을 꼬치가 지나 뒤판 구멍에 꽂혀요. 기어는 기둥 둘레를 돌아요(구멍 Ø10.4, 한쪽 틈 0.2).
import math
from functools import lru_cache

import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 33
NAME = "타원 기어"
MODEL = "m033"

# ═════════════════ 치수 ═════════════════
MODEL_A, MODEL_B = 0.95, 0.59
MODEL_C = (MODEL_A + MODEL_B) * K.UNIT          # 77 mm
MODEL_O1 = (-0.8 * K.UNIT, 1.75 * K.UNIT)       # (−40, 87.5)
MODEL_O2 = (MODEL_O1[0] + MODEL_C, MODEL_O1[1])  # (37, 87.5)
MODEL_TEETH = 26
HOLE_1, HOLE_2 = "G8", "O8"
O1, O2 = K.hole(HOLE_1), K.hole(HOLE_2)         # (−40, 90), (40, 90)
C = O2[0] - O1[0]                               # 80
A_ = C * MODEL_A / (MODEL_A + MODEL_B)          # 긴반지름 49.35
B_ = C * MODEL_B / (MODEL_A + MODEL_B)          # 짧은반지름 30.65
P_ = 2 * A_ * B_ / (A_ + B_)
E_ = (A_ - B_) / (A_ + B_)
R_MIN, R_MAX = B_, A_
TEETH = 26
PA = math.radians(20.0)                         # 랙 압력각
BL = 0.35                                       # 기어 이를 얇게 한 양(피치 곡선 위 호 길이, mm)
GT = 8.0                                        # 기어 두께
RIM = 3.0                                       # 이뿌리 ~ 창 사이 테 살
HUB_R = 9.0
SPOKE_W = 6.0
R_H = 20.0                                      # 손잡이 꼬치 구멍(축에서, 긴 끝 쪽 바퀴살)
PAD_R = 5.5
HOLE_FLOOR = 1.0
AXIS_PLAY = 0.4                                 # 두 기어 구멍 틈(한쪽 0.2 × 2)으로 축 사이가 바뀔 수 있는 양

POST_D = 10.0
BORE_CLR = 0.2
BORE_D = POST_D + 2 * BORE_CLR                  # 10.4
PL_R = 8.0
PL_T = 3.0
BOSS_T = 1.0
WASH_R = 9.0
WASH_T = 2.5

G_Z0 = PL_T + BOSS_T                            # 4
G_Z1 = G_Z0 + GT                                # 12
POST_Z1 = G_Z1 + 0.3                            # 12.3
W_Z1 = POST_Z1 + WASH_T                         # 14.8
SK_LEN = 25
SK_Z0, SK_Z1 = -K.BOARD_T, SK_LEN - K.BOARD_T   # −6, 19
HANDLE_LEN = 30
HD_Z0 = G_Z0 + HOLE_FLOOR                       # 5
HD_Z1 = HD_Z0 + HANDLE_LEN                      # 35
TH0 = math.pi / 2                               # 처음: 왼쪽 기어 긴 축이 세로(판화·모델과 같음)


# ═════════════════ 피치 곡선(오벌) ═════════════════
def r_of_phi(ph):
    return P_ / (1 - E_ * math.cos(2 * ph))


def _dr(ph):
    return -P_ * 2 * E_ * math.sin(2 * ph) / (1 - E_ * math.cos(2 * ph)) ** 2


@lru_cache(None)
def _table(n=40000):
    """극각 φ(0 ~ 2π) ↔ 호 길이 s 표(φ 0 = 긴 끝에서 반시계로 잰 길이)"""
    ph = np.linspace(0.0, 2 * math.pi, n + 1)
    r = P_ / (1 - E_ * np.cos(2 * ph))
    x, y = r * np.cos(ph), r * np.sin(ph)
    s = np.r_[0.0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]
    return ph, s


L_P = float(_table()[1][-1])                    # 둘레 257.9
PITCH = L_P / TEETH                             # 9.92
M = PITCH / math.pi                             # 모듈 3.16
ADD, DED = M, 1.25 * M
RATIO_MIN, RATIO_MAX = B_ / A_, A_ / B_          # 0.621, 1.610


def s_of_phi(ph):
    phs, ss = _table()
    k = math.floor(ph / (2 * math.pi))
    return float(np.interp(ph - 2 * math.pi * k, phs, ss)) + L_P * k


def phi_of_s(s):
    phs, ss = _table()
    k = math.floor(s / L_P)
    return float(np.interp(s - L_P * k, ss, phs)) + 2 * math.pi * k


def pitch_pt(s):
    """호 길이 s → (x, y, 단위 접선 tx, ty). 몸 좌표, 원점 = 축"""
    ph = phi_of_s(s)
    r, dr = r_of_phi(ph), _dr(ph)
    c, si = math.cos(ph), math.sin(ph)
    tx, ty = dr * c - r * si, dr * si + r * c
    n = math.hypot(tx, ty)
    return r * c, r * si, tx / n, ty / n


def curve(off=0.0, n=2400):
    pts = []
    for i in range(n):
        x, y, tx, ty = pitch_pt(L_P * i / n)
        pts.append((x + off * ty, y - off * tx))
    return Polygon(pts).buffer(0)


def rot2(th):
    """기어 1 자세 th(반시계) → 기어 2 자세. 접점 극각 φ1 = −th, φ2 = π − θ2. 굴러간 호 길이가 같음:
    S(φ2) = L/4 − S(φ1) (th = 0 에서 기어 1 긴 끝 ↔ 기어 2 짧은 옆)"""
    return math.pi - phi_of_s(L_P / 4 - s_of_phi(-th))


# ═════════════════ 기어(두 개 같은 모양) ═════════════════
@lru_cache(None)
def _rack_cut(ds=0.2):
    """랙(곧은 이, 압력각 20°)을 피치 곡선 위로 굴리며 지나간 자리. 랙 이 가운데 = k·피치(긴 끝에 이골)"""
    tn = math.tan(PA)
    w0 = (PITCH / 2 + BL) / 2
    y0, y1 = -DED, ADD + 1.0
    polys = []
    n = int(L_P / ds)
    for i in range(n):
        s = L_P * i / n
        x, y, tx, ty = pitch_pt(s)
        nx, ny = ty, -tx
        k0 = round(s / PITCH)
        for k in range(k0 - 3, k0 + 4):
            xc = k * PITCH - s
            q = [(xc - (w0 + y0 * tn), y0), (xc + (w0 + y0 * tn), y0), (xc + (w0 + y1 * tn), y1), (xc - (w0 + y1 * tn), y1)]
            polys.append(Polygon([(x + u * tx + v * nx, y + u * ty + v * ny) for u, v in q]))
    return unary_union(polys)


@lru_cache(None)
def teeth_plan():
    return curve(ADD).difference(_rack_cut()).buffer(0).simplify(0.003)


def spokes():
    return unary_union([affinity.rotate(box(0, -SPOKE_W / 2, R_MAX, SPOKE_W / 2), a, origin=(0, 0)) for a in (0, 90, 180, 270)]
                       + [Point(0, 0).buffer(HUB_R, 64), Point(R_H, 0).buffer(PAD_R, 48)])


@lru_cache(None)
def windows():
    inner = curve(-(DED + RIM)).buffer(-1.5, 32).buffer(1.5, 32)
    w = inner.difference(spokes())
    return w.buffer(-1.0, 16).buffer(1.0, 16)


@lru_cache(None)
def gear_plan(handle=True):
    g = teeth_plan().difference(windows()).difference(Point(0, 0).buffer(BORE_D / 2, 96))
    return g.difference(K.fit_hole(R_H, 0)) if handle else g


def gear_body():
    """뽑는 자세: 뒷면(손잡이 구멍 막힌 쪽)이 바닥. 몸 좌표 원점 = 축"""
    return K.prism(gear_plan(False), 0, HOLE_FLOOR + 0.01) + K.prism(gear_plan(True), HOLE_FLOOR, GT)


def gear_at(cx, cy, rad):
    return gear_body().rotate((0, 0, math.degrees(rad))).translate((cx, cy, G_Z0))


def gear2d(cx, cy, rad, handle=True):
    return affinity.translate(affinity.rotate(gear_plan(handle), rad, origin=(0, 0), use_radians=True), cx, cy)


# ═════════════════ 받침판 · 누름 와셔 ═════════════════
def plate_plan():
    return LineString([O1, O2]).buffer(PL_R, 64).difference(K.fit_hole(*O1)).difference(K.fit_hole(*O2))


def plate_solid():
    m = K.prism(plate_plan(), 0, PL_T)
    for p in (O1, O2):
        m = m + K.prism(Point(*p).buffer(PL_R, 64).difference(K.fit_hole(*p)), PL_T - 0.01, G_Z0)
        m = m + K.prism(Point(*p).buffer(POST_D / 2, 64).difference(K.fit_hole(*p)), G_Z0 - 0.01, POST_Z1)
    return m


def plate_print():
    return plate_solid().translate((-(O1[0] + O2[0]) / 2, -O1[1], 0.0))


def washer_plan(x=0.0, y=0.0):
    return Point(x, y).buffer(WASH_R, 64).difference(K.fit_hole(x, y))


def washer_print():
    return K.prism(washer_plan(), 0, WASH_T)


def washer_at(p):
    return K.prism(washer_plan(*p), POST_Z1, W_Z1)


PARTS = [
    dict(file="033-gear.stl", label="타원 기어(두 개 같은 모양, 손잡이 구멍 달림)", count=2, make=gear_body,
         pose="손잡이 구멍이 막힌 뒷면을 바닥에 놓고 납작하게 뽑아요. 서포트 필요 없어요"),
    dict(file="033-plate.stl", label="받침판(기둥 2개 달림)", count=1, make=plate_print,
         pose="판을 바닥에, 기둥이 위로 서게 뽑아요. 서포트 필요 없어요"),
    dict(file="033-washer.stl", label="누름 와셔(지름 18 mm, 기어가 앞으로 빠지지 않게 막는 납작한 고리)", count=2, make=washer_print, pose="납작하게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_LEN, count=2, use="기어 축(받침판 기둥 속을 지나 뒤판에 꽂음, 뒤끝 = 뒤판 뒷면)", at=[HOLE_1, HOLE_2]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(왼쪽 기어 손잡이 구멍에 끝까지 꽂음)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="길쭉한 달걀꼴(타원꼴) 기어 두 개가 맞물려 있어요. 축은 기어 한가운데에 있어서, 축에서 톱니까지의 거리(반지름)가 "
              "긴 끝에서는 길고 짧은 옆에서는 짧아요. 한쪽 기어의 긴 끝이 맞물릴 때 다른 쪽은 꼭 짧은 옆이 맞물려서, 두 반지름을 더하면 "
              f"언제나 축 사이 거리 {C:g} mm 예요. 그래서 미끄러지지 않고 맞물려 돌아요. 왼쪽 기어의 긴 끝이 오른쪽 기어를 밀 때는 오른쪽이 빨리 돌고, "
              "왼쪽의 짧은 옆이 밀 때는 천천히 돌아요. 왼쪽을 같은 빠르기로 한 바퀴 돌리면 오른쪽 기어는 두 번 빨라졌다 느려졌다 하면서 똑같이 한 바퀴 돌아요.",
    steps=[
        f"꼬치를 {SK_LEN} mm 로 2개, {HANDLE_LEN} mm 로 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 기둥이 앞으로 오게 뒤판 앞면에 대고, 두 기둥을 {HOLE_1}, {HOLE_2} 구멍 자리에 맞춰요. "
        f"{SK_LEN} mm 꼬치를 앞에서 기둥 구멍에 꽂아 뒤판까지 밀어요. 꼬치 뒤끝이 뒤판 뒷면과 같아지면 멈춰요.",
        f"기어 하나를 손잡이 구멍이 난 면이 앞으로 오게 {HOLE_1} 기둥에 끼워요. 손잡이 구멍이 맨 위에 오게 돌리면 긴 끝이 위아래로 선 세로 모양이 돼요.",
        f"다른 기어를 긴 끝이 옆으로 누운 가로 모양으로 {HOLE_2} 기둥에 끼워요. 긴 끝이 왼쪽 기어의 짧은 옆을 마주 보게 놓고, 톱니가 맞물리게 살짝 돌려 가며 밀어 넣어요.",
        "누름 와셔를 두 꼬치에 하나씩 끼워 기둥 끝에 닿을 때까지 밀어요. 기어가 앞으로 빠지지 않아요.",
        f"{HANDLE_LEN} mm 꼬치를 왼쪽 기어의 손잡이 구멍에 앞에서 끝까지 꽂아 손잡이로 써요.",
        "손잡이를 같은 빠르기로 천천히 돌려요. 오른쪽 기어의 손잡이 구멍(표시)이 빨라졌다 느려졌다 하는 걸 봐요.",
    ],
    ask=["오른쪽 기어가 가장 빨리 돌 때는 왼쪽 기어의 긴 끝과 짧은 옆 중 어느 쪽이 오른쪽 기어를 밀 때인가요? 반지름으로 까닭을 말해 봐요.",
         "왼쪽 기어를 한 바퀴 돌리는 동안 오른쪽 기어는 빨라졌다 느려졌다를 몇 번 하나요? 기어 모양에서 까닭을 찾아봐요."],
    simplify=[
        f"축 사이를 3D 모델의 {MODEL_C:g} mm 에서 {C:g} mm 로 늘려 구멍 {HOLE_1}·{HOLE_2} 에 맞췄어요. 기어도 같은 비율로 조금 커졌어요"
        f"(긴반지름 {A_:.1f} mm, 짧은반지름 {B_:.1f} mm). 모양의 비율은 그대로라 속도비 범위(약 {RATIO_MIN:.2f} ~ {RATIO_MAX:.2f}배)는 모델과 같아요.",
        f"왼쪽 축은 모델 자리에서 위로 {O1[1] - MODEL_O1[1]:g} mm, 오른쪽 축은 오른쪽으로 {O2[0] - MODEL_O2[0]:g} mm, 위로 {O2[1] - MODEL_O2[1]:g} mm 옮겼어요.",
        "톱니는 곧은 톱니 막대(랙)를 굴려 깎은 모양이에요. 출력 오차와 축이 조금 노는 것(최대 0.4 mm)에도 걸리지 않게 두 기어 톱니 사이에 틈이 생기게 톱니를 얇게 했어요.",
        f"모델의 쇠 축 대신 받침판의 굵은 기둥(지름 {POST_D:g} mm) 둘레를 기어가 돌아요. 기둥 속은 꼬치가 지나 뒤판에 꽂혀요. "
        "받침판이 두 기둥 사이를 정확히 지켜서 톱니가 늘 알맞게 맞물려요.",
        f"손잡이는 모델에 없어요. 긴 끝 쪽 바퀴살에 손잡이 구멍(축에서 {R_H:g} mm)을 냈어요. 두 기어가 같은 모양이라 오른쪽 기어의 구멍은 도는 빠르기를 보는 표시가 돼요.",
        "모델 기어 안쪽의 테두리 무늬 대신 바퀴살 창을 뚫었어요(가볍고 출력이 빨라요). 전시대와 화살표는 없어요.",
    ],
    note="기어는 손잡이 구멍이 막힌 뒷면을 바닥에, 받침판은 판을 바닥에(기둥이 위로), 와셔는 납작하게 놓고 뽑아요. 서포트가 필요 없어요. "
         "기어가 커서(약 104 mm) 바깥 벽 3겹 이상, 속 채움 15~20% 를 권해요. 첫 층이 바닥에 눌려 옆으로 퍼져(코끼리 발이라고 해요) 톱니 끝이 거칠면 칼이나 사포로 살짝 다듬어요. "
         "기어가 기둥에서 빡빡하면 기둥을 사포로 문질러요.",
)


# ═════════════════ 그림 ═════════════════
def _ratio(th):
    r1 = r_of_phi(-th)
    return r1 / (C - r1)


def _handle_pt(th):
    return O1[0] + R_H * math.cos(th), O1[1] + R_H * math.sin(th)


def _scene(f, th, title, sub):
    f.board(cols=("A", "U"), rows=(2, 15))
    f.path(plate_plan(), "#eef1f5", "#94a3b8", 0.9)
    a2 = rot2(th)
    f.printed(gear2d(*O1, th))
    f.printed(gear2d(*O2, a2), 0.85)
    for cc, aa in ((O1, th), (O2, a2)):
        f.path(affinity.translate(affinity.rotate(curve(0.0, 720), aa, origin=(0, 0), use_radians=True), *cc), "none", "#dc2626", 0.8, dash="3 2")
    for p in (O1, O2):
        f.path(washer_plan(*p), "#ffffff", "#c2410c", 1.0, 0.95)
        f.skewer_end(*p, dy=-13.0)
    hx, hy = _handle_pt(th)
    f.skewer_end(hx, hy, name="", dy=0)
    f.arc_arrow(*O1, R_MAX + 6, 100, 150)
    f.arc_arrow(*O2, R_MAX + 6, 80, 30)
    X, _ = f.xy(0, 0)
    f.text(X, f.xy(0, 160)[1] - 68, title, "t", px=True)
    f.text(X, f.xy(0, 160)[1] - 48, sub, "s", px=True)


def _side_view(f, ox, oy, sc):
    """옆모습(G8 축을 세로로 자른 모습): 가로 = 앞으로, 세로 = 위로(축에서 잰 거리)"""
    f.at(ox, oy, sc)
    hw = 24.0
    f.path(box(-K.BOARD_T, -hw, 0, hw), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(SK_Z0, -K.SKEWER_D / 2, SK_Z1, K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(0, -PL_R, PL_T, PL_R), 0.5)
    f.printed(box(PL_T, -PL_R, G_Z0, PL_R), 0.5)
    for sg in (-1, 1):
        f.printed(box(G_Z0, sg * K.FIT_D / 2, POST_Z1, sg * POST_D / 2), 0.5)
        f.printed(box(G_Z0, sg * BORE_D / 2, G_Z1, sg * hw), 0.95)
        f.printed(box(POST_Z1, sg * K.FIT_D / 2, W_Z1, sg * WASH_R), 0.7)
    f.path(box(SK_Z0, -K.SKEWER_D / 2, SK_Z1, K.SKEWER_D / 2), "none", "#6b4f2a", 0.9)
    f.path(box(HD_Z0, R_H - K.SKEWER_D / 2, HD_Z1, R_H + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    return hw


def draw_assembly():
    f = K.Fig(1012, 1200)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    f.text(20, 50, "주황 빗금 = 출력 기어(왼쪽은 돌려 주는 기어, 오른쪽은 따라 도는 기어), 회색 = 받침판, 흰 고리 = 누름 와셔, 빨간 점선 = 피치 곡선(두 기어가 굴러 맞닿는 선).", "s", "start", px=True)
    f.text(20, 68, f"갈색 원 = 꼬치 끝, 파란 글자 = 꽂는 구멍. 왼쪽 기어 손잡이 꼬치(축에서 {R_H:g} mm)를 돌려요.", "s", "start", px=True)
    sc = 2.25
    oy = 160 + sc * 160
    f.at(34 + sc * 102, oy, sc)
    _scene(f, TH0, "처음: 왼쪽은 세로, 오른쪽은 가로", f"왼쪽 짧은 옆이 오른쪽 긴 끝을 밀어요. 오른쪽이 느려요({RATIO_MIN:.2f}배)")
    f.at(530 + sc * 102, oy, sc)
    _scene(f, 0.0, "왼쪽을 90° 돌리면 모양이 뒤바뀌어요", f"왼쪽 긴 끝이 오른쪽 짧은 옆을 밀어요. 오른쪽이 빨라요({RATIO_MAX:.2f}배)")
    # 속도비 그래프
    gy0 = oy - sc * 12 + 40
    f.text(20, gy0, "왼쪽 기어를 같은 빠르기로 한 바퀴 돌릴 때 오른쪽 기어의 빠르기(왼쪽의 몇 배)", "h", "start", px=True)
    gx, gw, gh = 90, 860, 200
    gtop = gy0 + 30
    lo, hi = 0.5, 1.7

    def P(deg, v):
        return gx + gw * deg / 360.0, gtop + gh * (hi - v) / (hi - lo)
    f.raw(f'<rect x="{gx}" y="{gtop}" width="{gw}" height="{gh}" fill="#f8fafc" stroke="#cbd5e1"/>')
    for v in (0.6, 0.8, 1.0, 1.2, 1.4, 1.6):
        X0, Y = P(0, v)
        X1, _ = P(360, v)
        f.raw(f'<line x1="{X0:.1f}" y1="{Y:.1f}" x2="{X1:.1f}" y2="{Y:.1f}" stroke="{"#94a3b8" if abs(v - 1) < 1e-9 else "#e2e8f0"}" stroke-width="1"/>')
        f.text(X0 - 6, Y + 4, f"{v:.1f}", "s", "end", px=True)
    for d in range(0, 361, 45):
        X, Y = P(d, lo)
        f.text(X, Y + 16, f"{d}°", "s", px=True)
    pts = [P(d / 4, _ratio(TH0 + math.radians(d / 4))) for d in range(0, 1441)]
    f.raw(f'<polyline points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="none" stroke="#c2410c" stroke-width="2.2"/>')
    f.text(gx + gw / 2, gtop + gh + 34, f"처음 자세에서 왼쪽 기어가 돈 각도 — 180° 마다 한 번씩, 한 바퀴에 두 번 빨라졌다({RATIO_MAX:.2f}배) 느려졌다({RATIO_MIN:.2f}배) 해요.", "s", px=True)
    # 옆모습
    top = gtop + gh + 70
    f.text(20, top, f"옆모습: {HOLE_1} 축을 세로로 자른 모습 (왼쪽 = 뒤판, 오른쪽 = 앞, 숫자는 두께 mm)", "h", "start", px=True)
    sv = 7.0
    oy2 = top + 40 + sv * 24
    ox = 60 + sv * K.BOARD_T
    hw = _side_view(f, ox, oy2, sv)

    def zx(z):
        return ox + sv * z
    ytop, ybot = oy2 - sv * hw, oy2 + sv * hw
    for z, nme in [(-3, "뒤판 6"), ((G_Z0 + G_Z1) / 2, "기어 8"), ((POST_Z1 + W_Z1) / 2 + 1.5, "와셔 2.5")]:
        f.text(zx(z), ytop - 8, nme, "s", px=True)
    f.label(PL_T / 2, -PL_R + 1, -2, -hw - 3, "받침판 3", "end", "s")
    f.label(PL_T + BOSS_T / 2, -PL_R + 1, 2, -hw - 6, "턱 1", "start", "s")
    f.text(zx(SK_Z1) + 6, oy2 + 4, f"축 꼬치 {SK_LEN} mm (뒤판 앞으로 {SK_Z1:g} mm)", "s", "start", px=True)
    f.text(zx(HD_Z1) + 6, oy2 - sv * R_H + 4, f"손잡이 꼬치 {HANDLE_LEN} mm", "s", "start", px=True)
    tx = zx(HD_Z1) + 200
    for i, ln in enumerate([f"기어 구멍 Ø{BORE_D:g} 와 기둥 Ø{POST_D:g} 사이: 한쪽 틈 {BORE_CLR:g} mm",
                            f"기둥 속 꼬치 구멍 Ø{K.FIT_D:g}(꼭 끼움)",
                            f"기어 앞뒤로 놀 틈 {POST_Z1 - G_Z1:.1f} mm(받침판 턱과 와셔 사이)",
                            f"손잡이 구멍은 막힌 구멍(바닥 {HOLE_FLOOR:g} mm)",
                            f"꼬치 자르기: {SK_LEN} mm 2개, {HANDLE_LEN} mm 1개",
                            "멈춤 고리는 안 써요(누름 와셔를 출력)"]):
        f.text(tx, ytop + 10 + 20 * i, ln, "s", "start", px=True)
    f.h = ybot + 70
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1000, 720)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)
    s1 = 2.7
    gx, gy = 320, 250
    f.at(gx, gy, s1)
    f.text(gx, 70, "① 타원 기어 2개(같은 모양, 뒷면이 아래)", "t", px=True)
    g = gear_plan(True)
    f.printed(g)
    f.path(curve(0.0, 720), "none", "#dc2626", 0.8, dash="3 2")
    xs = [x for x, _ in g.exterior.coords]
    ys = [y for _, y in g.exterior.coords]
    rx_, ry_ = max(xs), max(ys)
    f.dimension(-rx_, -ry_ - 6, rx_, -ry_ - 6, f"긴 쪽 {2 * rx_:.1f}", (0, 16))
    f.line(rx_ + 6, -ry_, rx_ + 6, ry_, "dim", True, True)
    f.text(gx + s1 * (rx_ + 10), gy + 4, f"짧은 쪽 {2 * ry_:.1f}", "s", "start", px=True)
    lx = (150 - gx) / s1
    f.label(R_H, 0, R_H + 6, ry_ + 8, f"손잡이 구멍 Ø{K.FIT_D:g}(막힌 구멍)", "start")
    f.label(-BORE_D / 2, 0, lx, -8, f"기둥 구멍 Ø{BORE_D:g}", "end")
    f.label(-R_MAX * 0.6, R_MIN * 0.75, lx, ry_ - 2, "피치 곡선(빨간 점선)", "end")
    f.text(gx, gy + s1 * ry_ + 62, f"톱니 {TEETH}개, 모듈(톱니 크기를 나타내는 수) 약 {M:.2f}, 두께 {GT:g}. 긴 끝에는 톱니 사이 홈, 짧은 옆에는 톱니가 와요.", "s", px=True)
    f.text(gx, gy + s1 * ry_ + 80, f"피치 곡선 반지름 {R_MIN:.1f}(짧은 옆) ~ {R_MAX:.1f}(긴 끝), 두 기어에서 맞닿는 반지름의 합 = 축 사이 {C:g}", "s", px=True)
    # 받침판
    s2 = 2.4
    px, py = 810, 170
    f.text(px, 70, "② 받침판 1개(판이 아래, 기둥이 위)", "t", px=True)
    f.at(px - s2 * (O1[0] + O2[0]) / 2, py, s2)
    pp = affinity.translate(plate_plan(), 0, -O1[1])
    f.printed(pp)
    for p in (O1, O2):
        f.printed(Point(p[0], 0).buffer(POST_D / 2, 48).difference(K.fit_hole(p[0], 0)), 0.9, "hp2", 1.2)
    f.dimension(O1[0], -PL_R - 4, O2[0], -PL_R - 4, f"기둥 사이 {C:g}", (0, 16))
    f.label(O2[0], POST_D / 2, O2[0] - 20, PL_R + 12, f"기둥 Ø{POST_D:g}, 속 Ø{K.FIT_D:g}", "end")
    f.text(px, py + 72, f"판 {PL_T:g} + 턱 {BOSS_T:g} + 기둥 {POST_Z1 - G_Z0:g} = 높이 {POST_Z1:g}", "s", px=True)
    f.text(px, py + 90, f"판 폭 {2 * PL_R:g}, 길이 {C + 2 * PL_R:g}", "s", px=True)
    # 와셔
    s3 = 4.0
    wx, wy = 740, 380
    f.text(810, 315, "③ 누름 와셔 2개(납작하게)", "t", px=True)
    f.at(wx, wy, s3)
    f.printed(washer_plan())
    f.dimension(-WASH_R, -WASH_R - 3, WASH_R, -WASH_R - 3, f"Ø{2 * WASH_R:g}", (0, 16))
    f.label(K.FIT_D / 2 * 0.7, K.FIT_D / 2 * 0.7, WASH_R + 3, WASH_R - 2, f"구멍 Ø{K.FIT_D:g}(꼭 끼움)", "start")
    f.text(wx + s3 * (WASH_R + 4), wy + 16, f"두께 {WASH_T:g}", "s", "start", px=True)
    # 표
    x0, y0 = 40, 560
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 38 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  (구멍 {', '.join(sk['at'])})" if sk["at"] else "  (손잡이)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 38 * len(SKEWERS) + 8
    f.text(x0, yy, "멈춤 고리(공용)는 쓰지 않아요. 누름 와셔 2개가 기어를 잡아요. 더 살 것: 없음.", "t", "start", px=True)
    f.text(x0, yy + 22, f"모두 256 mm 출력판 안에 들어가요(기어 {2 * rx_:.0f} mm, 받침판 {C + 2 * PL_R:g} mm). 그림의 Ø 는 지름 표시예요.", "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    g1 = gear2d(*O1, TH0)
    g2 = gear2d(*O2, rot2(TH0))
    pl = plate_plan()
    posts = [Point(*p).buffer(POST_D / 2, 48) for p in (O1, O2)]
    ws = [washer_plan(*p) for p in (O1, O2)]
    hd = Point(*_handle_pt(TH0)).buffer(K.SKEWER_D / 2 + 0.4, 32)
    sk = [HOLE_1, HOLE_2]
    ax = [("뒤판", K.BOARD_T, "board"), ("판3", PL_T, "old"), ("턱1", BOSS_T, "old")]
    steps = [
        dict(cap=f"받침판을 기둥이 앞으로 오게 대고, 기둥 구멍을 {HOLE_1}·{HOLE_2} 에 맞춰요. {SK_LEN} mm 꼬치를 앞에서 꽂아 뒤판 뒷면까지 밀어요.",
             new=[pl] + posts, sk=sk, stack=[("뒤판", K.BOARD_T, "board"), ("받침판+기둥", POST_Z1, "new")]),
        dict(cap=f"기어 하나를 손잡이 구멍이 난 면이 앞으로 오게, 구멍이 맨 위에 오게 {HOLE_1} 기둥에 끼워요(세로 모양).",
             new=[g1], old=[pl] + posts, sk_old=sk, stack=ax + [("기어 8", GT, "new")]),
        dict(cap=f"다른 기어를 가로 모양으로 {HOLE_2} 기둥에 끼우며 톱니를 맞물려요.",
             new=[g2], old=[pl, g1] + posts, sk_old=sk, stack=ax + [("기어 8", GT, "new")]),
        dict(cap="누름 와셔를 두 꼬치에 끼워 기둥 끝까지 밀어요. 기어가 빠지지 않아요.",
             new=ws, old=[pl, g1, g2], sk_old=sk, stack=ax + [("기어", GT, "old"), ("", POST_Z1 - G_Z1, "gap"), ("와셔", WASH_T, "new")]),
        dict(cap=f"{HANDLE_LEN} mm 꼬치를 왼쪽 기어 손잡이 구멍에 끝까지 꽂아요.",
             new=[hd], old=[pl, g1, g2] + ws, sk_old=sk,
             stack=[("구멍 바닥", HOLE_FLOOR, "old"), ("기어 속 7", GT - HOLE_FLOOR, "old"), (f"앞으로 {HD_Z1 - G_Z1:g}", HD_Z1 - G_Z1, "new")],
             stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 같은 빠르기로 돌려요. 오른쪽 기어는 한 바퀴에 두 번 빨라졌다 느려졌다 해요.",
             old=[pl, g1, g2, hd] + ws, sk_old=sk,
             spin=[(O1[0], O1[1], R_MAX + 6, 100, 150), (O2[0], O2[1], R_MAX + 6, 80, 30)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "U"), rows=(2, 15), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _win(th, dc, w):
    r1 = r_of_phi(-th)
    return box(r1 - w, -w, r1 + w, w), r1


def _mesh_scan(dc=0.0, n=720, win=14.0):
    """두 기어 단면을 한 바퀴(n 자세) 돌려 겹친 넓이 최대·가장 가까운 거리. dc = 축 사이를 바꿔 봄. 접점 둘레 창에서만 봄"""
    g = gear_plan(False)
    ov, gap = 0.0, 9e9
    for i in range(n):
        th = 2 * math.pi * (i + 0.37) / n
        w, _ = _win(th, dc, win)
        a = affinity.rotate(g, th, origin=(0, 0), use_radians=True).intersection(w)
        b = affinity.translate(affinity.rotate(g, rot2(th), origin=(0, 0), use_radians=True), C + dc, 0).intersection(w)
        ov = max(ov, a.intersection(b).area)
        gap = min(gap, a.distance(b))
    return ov, gap


def _backlash(th, dc=0.0):
    """기어 1 을 잡고 기어 2 를 양쪽으로 돌려 닿을 때까지의 호 길이(피치 곡선 위, mm) — 앞쪽, 뒤쪽"""
    g = gear_plan(False)
    w, r1 = _win(th, dc, 16.0)
    a = affinity.rotate(g, th, origin=(0, 0), use_radians=True).intersection(w)
    r2 = C - r1

    def hit(d):
        b = affinity.translate(affinity.rotate(g, rot2(th) + d, origin=(0, 0), use_radians=True), C + dc, 0).intersection(w)
        return a.intersection(b).area > 1e-6
    out = []
    for sg in (1, -1):
        lo, hi = 0.0, 0.08
        if not hit(sg * hi):
            out.append(99.0)
            continue
        for _ in range(26):
            mid = (lo + hi) / 2
            if hit(sg * mid):
                hi = mid
            else:
                lo = mid
        out.append(lo * r2)
    return out


def _statics():
    st = dict(뒤판=K.prism(box(-115, 3, 115, 173), -K.BOARD_T, 0.0), 받침판=plate_solid())
    for nm, p in ((HOLE_1, O1), (HOLE_2, O2)):
        st[f"꼬치{nm}"] = K.prism(Point(*p).buffer(K.SKEWER_D / 2, 32), SK_Z0, SK_Z1)
        st[f"와셔{nm}"] = washer_at(p)
    return st


def check():
    rows = []
    n1, n2 = K.name_of(*O1), K.name_of(*O2)
    rows.append(K.row("축 자리가 뒤판 구멍 위, 축 사이가 격자(10 mm)의 배수 = 긴반지름 + 짧은반지름",
                      n1 == HOLE_1 and n2 == HOLE_2 and abs(C % K.PITCH) < 1e-9 and abs(A_ + B_ - C) < 1e-9,
                      f"{n1}, {n2}, 축 사이 {C:g} mm = 긴반지름 {A_:.2f} + 짧은반지름 {B_:.2f} (3D 모델 {MODEL_C:g} mm 의 {C / MODEL_C:.3f}배)"))
    # 피치 곡선이 볼록한지(랙으로 깎을 수 있음)
    phs = np.linspace(0, 2 * math.pi, 20001)
    rr = P_ / (1 - E_ * np.cos(2 * phs))
    x, y = rr * np.cos(phs), rr * np.sin(phs)
    dx, dy = np.gradient(x, phs), np.gradient(y, phs)
    ddx, ddy = np.gradient(dx, phs), np.gradient(dy, phs)
    kap = (dx * ddy - dy * ddx) / (dx * dx + dy * dy) ** 1.5
    rows.append(K.row("피치 곡선(두 기어가 굴러 맞닿는 선)이 어디서나 볼록함(굽은 정도의 반지름이 톱니 뿌리 깊이의 3배보다 큼)", kap.min() > 0 and 1 / kap.max() > 3 * DED,
                      f"곡률 반지름 {1 / kap.max():.1f}(긴 끝) ~ {1 / kap.min():.1f}(짧은 옆) mm, 톱니 뿌리 깊이 {DED:.2f} mm"))
    # 구름 조건
    ths = np.linspace(0, 2 * math.pi, 3601)
    T2 = np.array([rot2(t) for t in ths])
    sum_err, arc_err = 0.0, 0.0
    for t, t2 in zip(ths, T2):
        r1 = r_of_phi(-t)
        r2 = r_of_phi(math.pi - t2)
        sum_err = max(sum_err, abs(r1 + r2 - C))
    # 호 길이: 잘게 나눈 현 길이 합으로 따로 잼(기어 1 이 돈 만큼 ↔ 기어 2 가 돈 만큼)
    xy = np.array([(r_of_phi(p) * math.cos(p), r_of_phi(p) * math.sin(p)) for p in np.linspace(0, 2 * math.pi, 20001)])
    ang = np.linspace(0, 2 * math.pi, 20001)
    seg = np.r_[0, np.cumsum(np.hypot(np.diff(xy[:, 0]), np.diff(xy[:, 1])))]

    def S(a):
        k = math.floor(a / (2 * math.pi))
        return float(np.interp(a - 2 * math.pi * k, ang, seg)) + seg[-1] * k
    for t, t2 in list(zip(ths, T2))[::60]:
        arc_err = max(arc_err, abs((S(0) - S(-t)) - (S(math.pi - t2) - S(math.pi - T2[0]))))
    turns = (T2[0] - T2[-1]) / (2 * math.pi)
    rows.append(K.row("구르는 조건: 두 반지름 합 = 축 사이, 굴러간 호 길이가 같음(한 바퀴)", sum_err < 0.01 and arc_err < 0.05 and abs(turns - 1) < 1e-3,
                      f"맞닿은 두 반지름의 합과 {C:g} mm 의 차 최대 {sum_err:.4f} mm, 굴러간 길이 차 최대 {arc_err:.4f} mm, 왼쪽 한 바퀴에 오른쪽 {turns:.4f} 바퀴(반대 방향). "
                      f"반지름 {R_MIN:.2f} ~ {R_MAX:.2f}"))
    # 속도비
    dF = -np.diff(T2) / np.diff(ths)
    rmin, rmax = float(dF.min()), float(dF.max())
    peaks = sum(1 for i in range(len(dF)) if dF[i] > dF[i - 1] and dF[i] >= dF[(i + 1) % len(dF)])
    vall = sum(1 for i in range(len(dF)) if dF[i] < dF[i - 1] and dF[i] <= dF[(i + 1) % len(dF)])
    rows.append(K.row(f"속도비(오른쪽이 왼쪽의 몇 배인가)가 한 바퀴에 두 번 빨라졌다 느려짐, 범위가 3D 모델과 같음(짧은반지름을 긴반지름으로 나눈 값 {MODEL_B / MODEL_A:.4f} ~ 그 거꾸로 {MODEL_A / MODEL_B:.4f})",
                      peaks == 2 and vall == 2 and abs(rmin - MODEL_B / MODEL_A) < 0.002 and abs(rmax - MODEL_A / MODEL_B) < 0.002,
                      f"속도비 {rmin:.4f} ~ {rmax:.4f}(한 바퀴에 가장 빠른 때 {peaks}번·가장 느린 때 {vall}번, 한 바퀴에 오른쪽은 {turns:.3f}바퀴)"))
    mids = (ths[:-1] + ths[1:]) / 2
    err = max(abs(v - r_of_phi(-t) / (C - r_of_phi(-t))) for v, t in zip(dF, mids))
    rows.append(K.row("그때그때의 속도비 = 맞닿은 두 반지름의 비(왼쪽 반지름을 오른쪽 반지름으로 나눈 값)", err < 2e-3, f"돌려 본 값과 반지름 비의 차 최대 {err:.5f}"))
    # 맞물림
    ov, gap = _mesh_scan()
    rows.append(K.row("한 바퀴(720곳에서 확인) 두 기어 단면이 겹치지 않음", ov < 1e-4 and gap >= 0.2,
                      f"겹친 넓이 최대 {ov:.5f} mm², 가장 가까운 거리 {gap:.3f} mm"))
    ovm, gapm = _mesh_scan(-AXIS_PLAY, 360)
    ovp, gapp = _mesh_scan(AXIS_PLAY, 360)
    rows.append(K.row(f"축이 놀아 축 사이가 {AXIS_PLAY:g} mm 늘거나 줄어도 걸리지 않음(360곳씩 확인)", ovm < 1e-4 and ovp < 1e-4 and gapm > 0.02,
                      f"{AXIS_PLAY:g} mm 가까워질 때 겹침 {ovm:.5f} mm²(가장 가까운 거리 {gapm:.3f}), {AXIS_PLAY:g} mm 멀어질 때 겹침 {ovp:.5f} mm²(거리 {gapp:.3f})"))
    bl = [_backlash(2 * math.pi * (i + 0.21) / 48) for i in range(48)]
    side = [v for b in bl for v in b]
    blp = [v for i in range(16) for v in _backlash(2 * math.pi * (i + 0.21) / 16, AXIS_PLAY)]
    avg = sum(side) / len(side)
    rows.append(K.row("톱니 틈(한쪽): 가장 좁을 때 0.2 mm 이상, 가장 넓을 때 0.5 mm 이하, 축 사이가 0.4 mm 늘어도 늘 물려 있음(48곳에서 확인)",
                      min(side) >= 0.2 and max(side) <= 0.5 and max(blp) < 1.0,
                      f"피치 곡선 위 한쪽 틈 {min(side):.3f} ~ {max(side):.3f} mm(평균 {avg:.3f}). "
                      f"축 사이가 {AXIS_PLAY:g} mm 늘어도 {max(blp):.2f} mm 안에서 물려요(헛돌지 않아요)"))
    # 톱니 끝
    band_tip = teeth_plan().difference(curve(ADD - 0.3))
    tips = [p for p in K.D.polys(band_tip)]
    tip_w = min(p.area / 0.3 for p in tips if p.area > 0.01)
    rows.append(K.row("톱니 끝이 뾰족하지 않음(톱니 끝 근처 너비)", tip_w >= 1.0 and len(tips) == TEETH,
                      f"톱니 끝 0.3 mm 띠의 톱니 너비 최소 {tip_w:.2f} mm, 톱니 {len(tips)}개, 모듈(톱니 크기를 나타내는 수) {M:.3f}"))
    # 살 두께
    body = gear_plan(True).intersection(curve(-DED - 0.2))
    w_body = K.min_wall(body)
    walls = {"허브": HUB_R - BORE_D / 2, "손잡이 구멍 둘레": PAD_R - K.FIT_D / 2, "기둥": (POST_D - K.FIT_D) / 2,
             "와셔": WASH_R - K.FIT_D / 2, "받침판": PL_R - K.FIT_D / 2, "바퀴살": SPOKE_W}
    wn = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상(기어 몸·테·바퀴살·기둥·와셔)", w_body >= 2.0 and walls[wn] >= 2.0 and len(K.D.polys(gear_plan(True))) == 1,
                      f"기어 몸(창·구멍 둘레) {w_body:.2f} mm, 가장 얇은 곳 {walls[wn]:.2f} mm({wn}), 테 {RIM:g} mm"))
    # 손잡이
    reach = R_H + K.SKEWER_D / 2
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 다른 부품보다 앞, 꼬치 끝이 뒤판 앞 60 mm 이내",
                      R_H >= 18 and HD_Z1 <= 60 and R_H - K.SKEWER_D / 2 > WASH_R + 2 and reach < C - (R_MAX + ADD),
                      f"손잡이 구멍은 축에서 {R_H:g} mm(막힌 구멍), 손잡이 꼬치는 뒤판 앞 {HD_Z0:g}~{HD_Z1:g} mm. 기어 앞면({G_Z1:g} mm)보다 앞에는 와셔(반지름 {WASH_R:g})·축 꼬치 끝만 있고 "
                      f"손잡이(돌림 반지름 {R_H - K.SKEWER_D / 2:.1f}~{reach:.1f})에 안 닿아요. 오른쪽 기어 바깥까지 {C - (R_MAX + ADD):.1f} mm"))
    # 입체 겹침(여러 자세)
    st = _statics()
    worst, where = 0.0, ""
    for i in range(24):
        th = 2 * math.pi * (i + 0.13) / 24
        hx, hy = _handle_pt(th)
        mov = dict(기어1=gear_at(*O1, th), 기어2=gear_at(*O2, rot2(th)),
                   손잡이=K.prism(Point(hx, hy).buffer(K.SKEWER_D / 2, 32), HD_Z0, HD_Z1))
        for a, ma in mov.items():
            others = list(st.items()) + [(k, v) for k, v in mov.items() if k != a and {a, k} != {"손잡이", "기어1"}]
            for b, mb in others:
                v = float((ma ^ mb).volume())
                if v > worst:
                    worst, where = v, f"({a}와 {b}, {math.degrees(th):.0f}° 돌렸을 때)"
    rows.append(K.row("부품 겹침 0(24가지 각도에서: 기어 2개·손잡이·받침판·와셔·꼬치·뒤판)", worst < 0.05, f"가장 큰 겹침 {worst:.4f} mm³" + (f" {where}" if worst >= 0.001 else "")))
    gaps = {"받침판과 손잡이 꼬치 뒤끝": HD_Z0 - PL_T, "기어 앞면과 와셔": POST_Z1 - G_Z1, "와셔 앞면과 축 꼬치 앞끝": SK_Z1 - W_Z1}
    rows.append(K.row("앞뒤 쌓기(뒤판, 받침판 3, 턱(기어 뒷면을 받치는 얇은 단) 1, 기어 8, 틈 0.3, 와셔 2.5 순서), 두 기어 같은 높이",
                      gaps["기어 앞면과 와셔"] >= 0.2 and gaps["와셔 앞면과 축 꼬치 앞끝"] >= 2.0 and gaps["받침판과 손잡이 꼬치 뒤끝"] >= 1.0,
                      f"기어는 뒤판 앞 {G_Z0:g}~{G_Z1:g} mm(두 기어 같음), " + ", ".join(f"{k} 사이 {v:.1f} mm" for k, v in gaps.items())))
    rows.append(K.row("꼬치 길이 5 mm 단위, 외팔 60 mm 이내", all(s["len"] % 5 == 0 for s in SKEWERS) and SK_Z1 <= 40 and HD_Z1 <= 60,
                      f"축 꼬치 {SK_LEN} mm: 뒤판 앞으로 {SK_Z1:g} mm(기둥 속에 들어 있어 휘지 않아요), 손잡이 꼬치 앞끝은 뒤판 앞 {HD_Z1:g} mm"))
    rows.append(K.row("기어 구멍과 기둥 사이 한쪽 틈 0.2(한 몸 굴대와 같음), 기둥·와셔는 꼬치에 꼭 끼움",
                      abs(BORE_CLR - 0.2) < 1e-9 and abs(2 * BORE_CLR - AXIS_PLAY) < 1e-9 and K.FIT_D - K.SKEWER_D < 0.2,
                      f"기어 구멍 지름 {BORE_D:g} mm, 기둥 지름 {POST_D:g} mm(두 기어 합쳐 축 사이가 위아래 {AXIS_PLAY:g} mm 까지 놀 수 있음), 기둥·와셔 구멍 지름 {K.FIT_D:g} mm(꼬치 지름 {K.SKEWER_D:g} mm)"))
    ext = max(math.hypot(x_, y_) for x_, y_ in teeth_plan().exterior.coords)
    rows.append(K.row("기어가 뒤판 안, 바닥판 위", O1[0] - ext > K.BOARD_X[0] and O2[0] + ext < K.BOARD_X[1] and O1[1] - ext > K.BASE_TOP + 10 and O1[1] + ext < K.BOARD_Y[1],
                      f"기어는 뒤판 가운데에서 양쪽으로 {O2[0] + ext:.1f} mm 안에 있고, 바닥판 윗면에서 {O1[1] - ext - K.BASE_TOP:.1f} mm 위, 뒤판 위 끝에서 {K.BOARD_Y[1] - O1[1] - ext:.1f} mm 아래에 있어요"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    def sk(p, z0, z1):
        return K.prism(Point(*p).buffer(K.SKEWER_D / 2, 32), z0, z1)
    hx, hy = _handle_pt(TH0)
    return dict(
        turn=0,
        view=dict(az=-28, el=20, zoom=1.1),
        steps=[
            dict(text=f"무대를 세워 둬요. 뒤판이 똑바로 서고 바닥판이 아래에 깔려요. 꼬치를 {SK_LEN} mm 2개, {HANDLE_LEN} mm 1개로 잘라요.", add=[]),
            dict(text=f"받침판을 기둥이 앞으로 오게 뒤판에 대고, 두 기둥을 {HOLE_1}·{HOLE_2} 구멍 자리에 맞춰요.",
                 add=[dict(kind="print", file="033-plate.stl", solid=plate_solid())]),
            dict(text=f"{SK_LEN} mm 꼬치를 앞에서 두 기둥 구멍에 꽂아 뒤판까지 밀어요. 꼬치 뒤끝이 뒤판 뒷면과 같아지면 멈춰요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=HOLE_1, solid=sk(O1, SK_Z0, SK_Z1)),
                      dict(kind="skewer", len=SK_LEN, at=HOLE_2, solid=sk(O2, SK_Z0, SK_Z1))]),
            dict(text=f"기어 하나를 손잡이 구멍이 난 면이 앞으로 오게 {HOLE_1} 기둥에 끼워요. 손잡이 구멍이 맨 위에 오게 돌려 긴 끝이 위아래로 선 세로 모양으로 둬요.",
                 add=[dict(kind="print", file="033-gear.stl", solid=gear_at(*O1, TH0))]),
            dict(text=f"다른 기어를 가로 모양으로 {HOLE_2} 기둥에 끼워요. 긴 끝이 왼쪽 기어의 짧은 옆을 마주 보게 놓고, 톱니가 맞물리게 살짝 돌려 가며 밀어요.",
                 add=[dict(kind="print", file="033-gear.stl", solid=gear_at(*O2, rot2(TH0)))]),
            dict(text="누름 와셔를 두 꼬치에 하나씩 끼워 기둥 끝에 닿을 때까지 밀어요. 기어가 앞으로 빠지지 않아요.",
                 add=[dict(kind="print", file="033-washer.stl", solid=washer_at(O1)),
                      dict(kind="print", file="033-washer.stl", solid=washer_at(O2))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 왼쪽 기어의 손잡이 구멍에 앞에서 끝까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=sk((hx, hy), HD_Z0, HD_Z1))]),
            dict(text="손잡이를 같은 빠르기로 천천히 돌려요. 오른쪽 기어가 한 바퀴에 두 번 빨라졌다 느려졌다 해요.", add=[]),
        ])
