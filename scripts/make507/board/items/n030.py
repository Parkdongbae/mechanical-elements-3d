# 030 사각 기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m030.ts, 설계표 docs/mm507-sheets/030.md 를 참고.
# 같은 모양의 「둥근 네모」 기어 두 개가 미끄럼 없이 맞물려요. 왼쪽(구동)을 같은 빠르기로 돌리면
# 오른쪽(종동)은 한 바퀴에 네 번 빨라졌다 느려졌다 해요(속도비 0.84 ~ 1.19).
#
# 피치 곡선(설계표 「검증 후 수정」): 곧은 변 4개 + 모서리 곡선 4개. 변 = 중심에서 a 떨어진 곧은 선,
#   모서리 = r = C − a/cos ψ (맞은편 변과 짝). r1 + r2 = C, 두 곡선의 호 길이가 같아 미끄럼 없이 굴러요.
#   α = a/C = 0.45756 (ψ0 + G(ψ0) = π/4, cos ψ0 = 2α) — C 와 상관없는 수라 속도비 범위도 C 와 상관없어요.
# 축 사이 C = 70 mm(구멍 G8·N8, 모델 65 mm). 이 36개(8의 배수 + 4): 모서리 끝 → 변 가운데가 4.5 피치라
#   모서리 끝에 이골, 변 가운데에 이가 와서 두 기어가 같은 모양 하나로 맞물려요(모델 40개는 두 모양이 달라야 해요).
# 이 모양: 압력각 20° 곧은 이 랙(사다리꼴)을 피치 곡선 위로 미끄럼 없이 굴려 깎은 모양(창성). 같은 랙으로 깎은
#   두 기어는 어디서든 맞물려요. 랙 이를 0.32 mm 두껍게 해 기어 이가 그만큼 얇아요(한쪽 틈 약 0.3 ~ 0.4 mm).
#   기어 구멍이 기둥에서 한쪽 0.2 mm 놀아서 축 사이가 ±0.4 mm 까지 바뀔 수 있어요 — 그래도 이가 겹치지 않게 틈을 잡았어요.
#
# 층(뒤판 앞면 = z 0, 앞으로 +): 받침판 0~3 · 받침 턱 3~4 · 기어 4~12 · 기둥 끝 12.3 · 누름 와셔 12.3~14.8
#   · 축 꼬치 앞끝 19 · 손잡이 꼬치 5~35. 받침판의 Ø10 기둥 두 개가 두 축 사이를 정확히 70 mm 로 지키고,
#   기둥 속을 꼬치가 지나 뒤판 구멍에 꽂혀요. 기어는 기둥 둘레를 돌아요(구멍 Ø10.4, 한쪽 틈 0.2).
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 30
NAME = "사각 기어"
MODEL = "m030"

# ═════════════════ 치수 ═════════════════
MODEL_C = 1.30 * K.UNIT              # 65 mm
MODEL_O1, MODEL_O2 = (-0.65 * K.UNIT, 1.75 * K.UNIT), (0.65 * K.UNIT, 1.75 * K.UNIT)
MODEL_TEETH = 40
HOLE_1, HOLE_2 = "G8", "N8"
O1, O2 = K.hole(HOLE_1), K.hole(HOLE_2)   # (−40, 90), (30, 90)
C = O2[0] - O1[0]                    # 70
TEETH = 36
PA = math.radians(20.0)              # 랙 압력각
BL = 0.32                            # 기어 이를 얇게 한 양(피치 곡선 위 호 길이, mm) — 축 사이 −0.4 mm 에서도 겹침 0
GT = 8.0                             # 기어 두께
RIM = 3.0                            # 이뿌리 ~ 창 사이 테 살
HUB_R = 9.0                          # 허브 바깥 반지름
SPOKE_W = 6.0
R_H = 20.0                           # 손잡이 꼬치 구멍(축에서)
PAD_R = 5.5
HOLE_FLOOR = 1.0                     # 손잡이 구멍 바닥(막힌 구멍, 기어 뒷면 쪽)

POST_D = 10.0                        # 받침판 기둥(속에 꼬치)
BORE_CLR = 0.2                       # 기어 구멍 ↔ 기둥 한쪽 틈
BORE_D = POST_D + 2 * BORE_CLR       # 10.4
PL_R = 8.0                           # 받침판 반폭(기둥 둘레)
PL_T = 3.0
BOSS_T = 1.0                         # 받침 턱(기어가 얹히는 곳)
WASH_R = 9.0
WASH_T = 2.5

Z_PL1 = PL_T                         # 3
G_Z0 = PL_T + BOSS_T                 # 4  기어 뒷면
G_Z1 = G_Z0 + GT                     # 12 기어 앞면
POST_Z1 = G_Z1 + 0.3                 # 12.3 기둥 끝 = 와셔 뒷면
W_Z1 = POST_Z1 + WASH_T              # 14.8
SK_LEN = 25                          # 축 꼬치(뒤끝 = 뒤판 뒷면)
SK_Z0, SK_Z1 = -K.BOARD_T, SK_LEN - K.BOARD_T     # −6, 19
HANDLE_LEN = 30
HD_Z0 = G_Z0 + HOLE_FLOOR            # 5  손잡이 꼬치 뒤끝(구멍 바닥)
HD_Z1 = HD_Z0 + HANDLE_LEN           # 35


# ═════════════════ 피치 곡선(곧은 변 + 모서리 곡선) ═════════════════
def _G(psi, al):
    """모서리 곡선: 모서리 끝에서 잰 극각(ψ = 맞은편 변 가운데에서 본 각)"""
    return 2 * al / math.sqrt(1 - al * al) * math.atanh(math.tan(psi / 2) * math.sqrt((1 + al) / (1 - al)))


def _solve_alpha():
    lo, hi = 0.30, 0.49
    for _ in range(100):
        al = (lo + hi) / 2
        p0 = math.acos(2 * al)
        if p0 + _G(p0, al) > math.pi / 4:
            lo = al
        else:
            hi = al
    return (lo + hi) / 2


ALPHA = _solve_alpha()               # 0.4575552
PSI0 = math.acos(2 * ALPHA)          # 23.78°
G0 = _G(PSI0, ALPHA)                 # 21.22°
A_ = ALPHA * C                       # 변까지 거리 = 가장 작은 반지름 32.03
R_MIN, R_MAX = A_, C - A_            # 32.03, 37.97
B_ = A_ * math.tan(PSI0)             # 반 변 길이 = 반 모서리 곡선 길이
L_P = 16 * B_                        # 피치 곡선 둘레 225.8
PITCH = L_P / TEETH                  # 6.272
M = PITCH / math.pi                  # 모듈 1.996
ADD, DED = M, 1.25 * M
RATIO_MIN, RATIO_MAX = ALPHA / (1 - ALPHA), (1 - ALPHA) / ALPHA   # 0.8435, 1.1855


def pitch_pt(s):
    """호 길이 s(모서리 끝 = 0, 반시계) → (x, y, 단위 접선 tx, ty). 몸 좌표, 원점 = 축"""
    s %= L_P
    q = int(s // (4 * B_)) % 4
    sp = s - q * 4 * B_
    flip = sp > 2 * B_
    if flip:
        sp = 4 * B_ - sp
    if sp <= B_:                                  # 모서리 곡선
        psi = math.atan(sp / A_)
        r, ph = C - A_ / math.cos(psi), _G(psi, ALPHA)
    else:                                         # 곧은 변
        psi = math.atan((2 * B_ - sp) / A_)
        r, ph = A_ / math.cos(psi), math.pi / 4 - psi
    c, si = math.cos(ph), math.sin(ph)
    x, y = r * c, r * si
    tx, ty = -math.sin(psi) * c - math.cos(psi) * si, -math.sin(psi) * si + math.cos(psi) * c
    if flip:
        x, y, tx, ty = y, x, -ty, -tx
    a = q * math.pi / 2
    ca, sa = math.cos(a), math.sin(a)
    return ca * x - sa * y, sa * x + ca * y, ca * tx - sa * ty, sa * tx + ca * ty


def curve(off=0.0, n=2400):
    """피치 곡선을 바깥으로 off 만큼 띄운 닫힌 곡선"""
    pts = []
    for i in range(n):
        x, y, tx, ty = pitch_pt(L_P * i / n)
        pts.append((x + off * ty, y - off * tx))
    return Polygon(pts).buffer(0)


@lru_cache(None)
def _table(n=40000):
    """호 길이 ↔ 극각(풀어서) ↔ 반지름 표"""
    ss = np.linspace(0.0, L_P, n + 1)
    xy = np.array([pitch_pt(s)[:2] for s in ss])
    ph = np.unwrap(np.arctan2(xy[:, 1], xy[:, 0]))
    rr = np.hypot(xy[:, 0], xy[:, 1])
    return ss, ph, rr


def s_of_phi(ph):
    ss, phs, _ = _table()
    k = math.floor(ph / (2 * math.pi))
    return float(np.interp(ph - 2 * math.pi * k, phs, ss)) + L_P * k


def phi_of_s(s):
    ss, phs, _ = _table()
    k = math.floor(s / L_P)
    return float(np.interp(s - L_P * k, ss, phs)) + 2 * math.pi * k


def r_of_phi(ph):
    ss, phs, rr = _table()
    return float(np.interp(ph % (2 * math.pi), phs, rr))


def F(th):
    """기어 1 이 th 돌 때 기어 2 가 구른 각(풀어서). 기어 2 접촉점 호 길이 = 변 가운데(2b) + 기어 1 이 구른 호 길이"""
    return phi_of_s(2 * B_ + s_of_phi(th)) - math.pi / 4


def rot2(th):
    """기어 2 의 자세(라디안, 반시계 +). th = 0 에서 3π/4: 변 가운데가 기어 1 쪽"""
    return 3 * math.pi / 4 - F(th)


# ═════════════════ 기어(두 개 같은 모양) ═════════════════
@lru_cache(None)
def _rack_cut(ds=0.2):
    """랙(곧은 이, 압력각 20°)을 피치 곡선 위로 굴리며 지나간 자리. 랙 이 가운데 = k·피치(모서리 끝에 이골)"""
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
    """이 달린 바깥 윤곽(구멍·창 없음)"""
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
    """조립 좌표 그대로(뒤판 앞면 z 0 이 바닥) = 뽑는 자세: 판이 아래, 기둥이 위"""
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
    dict(file="030-gear.stl", label="사각 기어(두 개 같은 모양, 손잡이 구멍 달림)", count=2, make=gear_body,
         pose="손잡이 구멍이 막힌 뒷면을 바닥에 놓고 납작하게 뽑아요. 서포트 필요 없어요"),
    dict(file="030-plate.stl", label="받침판(기둥 2개 달림)", count=1, make=plate_print,
         pose="판을 바닥에, 기둥이 위로 서게 뽑아요. 서포트 필요 없어요"),
    dict(file="030-washer.stl", label="누름 와셔(Ø18)", count=2, make=washer_print, pose="납작하게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_LEN, count=2, use="기어 축(받침판 기둥 속을 지나 뒤판에 꽂음, 뒤끝 = 뒤판 뒷면)", at=[HOLE_1, HOLE_2]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(왼쪽 기어 손잡이 구멍에 끝까지 꽂음)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="모서리가 둥근 네모 기어 두 개가 맞물려 있어요. 기어 중심에서 톱니까지의 거리(반지름)가 모서리에서는 길고 변에서는 짧아요. "
              "두 기어는 한쪽 반지름이 길면 다른 쪽이 꼭 그만큼 짧게 짝지어져 있어서, 두 반지름을 더하면 언제나 축 사이 거리 70 mm 예요. "
              "그래서 미끄러지지 않고 맞물려 돌아요. 왼쪽 기어의 모서리(긴 반지름)가 오른쪽 기어의 변(짧은 반지름)을 밀 때는 오른쪽 기어가 빨리 돌고, "
              "반대일 때는 천천히 돌아요. 왼쪽을 같은 빠르기로 한 바퀴 돌리면 오른쪽 기어는 네 번 빨라졌다 느려졌다 하면서 똑같이 한 바퀴 돌아요.",
    steps=[
        f"꼬치를 {SK_LEN} mm 로 2개, {HANDLE_LEN} mm 로 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 기둥이 앞으로 오게 뒤판 앞면에 대고, 두 기둥 구멍을 {HOLE_1}, {HOLE_2} 구멍에 맞춰요. "
        f"{SK_LEN} mm 꼬치를 앞에서 기둥 구멍에 꽂아 뒤판까지 밀어요. 꼬치 뒤끝이 뒤판 뒷면과 같아지면 멈춰요.",
        f"기어 하나를 손잡이 구멍이 앞으로 오게 {HOLE_1} 기둥에 끼워요. 손잡이 구멍이 오른쪽({HOLE_2} 쪽)을 보게 돌리면 모서리가 오른쪽을 보는 마름모가 돼요.",
        f"다른 기어를 {HOLE_2} 기둥에 끼워요. 평평한 변이 왼쪽 기어의 모서리를 마주 보는 네모 모양으로 놓고, 톱니가 맞물리게 살짝 돌려 가며 밀어 넣어요.",
        "누름 와셔를 두 꼬치에 하나씩 끼워 기둥 끝에 닿을 때까지 밀어요. 기어가 앞으로 빠지지 않아요.",
        f"{HANDLE_LEN} mm 꼬치를 왼쪽 기어의 손잡이 구멍에 앞에서 끝까지 꽂아 손잡이로 써요.",
        "손잡이를 같은 빠르기로 천천히 돌려요. 오른쪽 기어의 구멍(표시)이 빨라졌다 느려졌다 하는 걸 봐요.",
    ],
    ask=["오른쪽 기어가 가장 빨리 돌 때는 왼쪽 기어의 모서리와 변 가운데 어느 쪽이 오른쪽 기어를 밀 때인가요? 반지름으로 까닭을 말해 봐요.",
         "왼쪽 기어를 한 바퀴 돌리면 오른쪽 기어는 몇 바퀴 도나요? 그동안 빨라졌다 느려졌다를 몇 번 하나요?"],
    simplify=[
        f"축 사이를 3D 모델의 {MODEL_C:g} mm 에서 {C:g} mm 로 늘려 구멍 {HOLE_1}·{HOLE_2} 에 맞췄어요. 기어도 같은 비율로 조금 커졌어요. "
        f"모양의 비율은 그대로라 속도비 범위(약 {RATIO_MIN:.2f} ~ {RATIO_MAX:.2f}배)는 모델과 같아요.",
        f"왼쪽 축은 모델 위치에서 왼쪽으로 {MODEL_O1[0] - O1[0]:g} mm, 위로 {O1[1] - MODEL_O1[1]:g} mm, "
        f"오른쪽 축은 왼쪽으로 {MODEL_O2[0] - O2[0]:g} mm, 위로 {O2[1] - MODEL_O2[1]:g} mm 옮겼어요.",
        f"톱니 수를 {MODEL_TEETH}개에서 {TEETH}개로 바꿨어요. {TEETH}개면 모서리 끝에 톱니 사이 홈, 변 가운데에 톱니가 와서 "
        "두 기어를 같은 모양 하나로 뽑을 수 있어요(40개면 두 기어 모양이 서로 달라야 해요).",
        "톱니는 곧은 톱니 막대(랙)를 굴려 깎은 모양이에요. 기어가 기둥에서 조금 놀아 두 기어가 0.4 mm 가까워져도 걸리지 않게, 두 기어 톱니 사이에 한쪽 0.3 mm 쯤 틈이 생기게 톱니를 얇게 했어요.",
        f"모델의 쇠 축 대신 받침판의 굵은 기둥(Ø{POST_D:g}) 둘레를 기어가 돌아요. 기둥 속은 꼬치가 지나 뒤판에 꽂혀요. "
        "받침판이 두 기둥 사이를 정확히 지켜서 톱니가 늘 알맞게 맞물려요.",
        f"손잡이는 모델에 없어요. 모서리 쪽 바퀴살에 손잡이 구멍(축에서 {R_H:g} mm)을 냈어요. 두 기어가 같은 모양이라 오른쪽 기어의 구멍은 도는 빠르기를 보는 표시가 돼요.",
        "모델 기어 안쪽의 둥근 네모 테두리 무늬 대신 바퀴살 창을 뚫었어요(가볍고 출력이 빨라요). 전시대와 화살표는 없어요.",
    ],
    note="기어는 손잡이 구멍이 막힌 뒷면을 바닥에, 받침판은 판을 바닥에(기둥이 위로), 와셔는 납작하게 놓고 뽑아요. 서포트가 필요 없어요. "
         "톱니가 가늘어서 벽 3겹 이상, 채움 20% 를 권해요. 첫 층이 퍼져(코끼리 발) 톱니 끝이 거칠면 칼이나 사포로 살짝 다듬어요. "
         "기어가 기둥에서 빡빡하면 기둥을 사포로 문질러요.",
)


# ═════════════════ 그림 ═════════════════
def _ratio(th):
    r1 = r_of_phi(-th)
    return r1 / (C - r1)


def _handle_pt(th):
    return O1[0] + R_H * math.cos(th), O1[1] + R_H * math.sin(th)


def _scene(f, th, title, sub):
    f.board(cols=("C", "R"), rows=(3, 13))
    f.path(plate_plan(), "#eef1f5", "#94a3b8", 0.9)
    a2 = rot2(th)
    f.printed(gear2d(*O1, th))
    f.printed(gear2d(*O2, a2), 0.85)
    f.path(affinity.translate(affinity.rotate(curve(0.0, 720), th, origin=(0, 0), use_radians=True), *O1), "none", "#dc2626", 0.8, dash="3 2")
    f.path(affinity.translate(affinity.rotate(curve(0.0, 720), a2, origin=(0, 0), use_radians=True), *O2), "none", "#dc2626", 0.8, dash="3 2")
    for p in (O1, O2):
        f.path(washer_plan(*p), "#ffffff", "#c2410c", 1.0, 0.95)
        f.skewer_end(*p, dy=-13.0)
    hx, hy = _handle_pt(th)
    f.skewer_end(hx, hy, name="", dy=0)
    f.arc_arrow(*O1, R_MAX + 5, 100, 150)
    f.arc_arrow(*O2, R_MAX + 5, 80, 30)
    X, _ = f.xy((O1[0] + O2[0]) / 2, 0)
    f.text(X, f.xy(0, 148)[1] - 44, title, "t", px=True)
    f.text(X, f.xy(0, 148)[1] - 24, sub, "s", px=True)


def _side_view(f, ox, oy, sc):
    """옆모습(G8 축을 세로로 자른 모습): 가로 = 앞으로 z, 세로 = 위로(축에서 잰 거리)"""
    f.at(ox, oy, sc)
    hw = 24.0
    f.path(box(-K.BOARD_T, -hw, 0, hw), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(SK_Z0, -K.SKEWER_D / 2, SK_Z1, K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(0, -PL_R, PL_T, PL_R), 0.5)                       # 받침판(자른 면)
    f.printed(box(PL_T, -PL_R, G_Z0, PL_R), 0.5)                    # 받침 턱
    for sg in (-1, 1):
        f.printed(box(G_Z0, sg * K.FIT_D / 2, POST_Z1, sg * POST_D / 2), 0.5)      # 기둥 벽
        f.printed(box(G_Z0, sg * BORE_D / 2, G_Z1, sg * hw), 0.95)                 # 기어
        f.printed(box(POST_Z1, sg * K.FIT_D / 2, W_Z1, sg * WASH_R), 0.7)          # 와셔
    f.path(box(SK_Z0, -K.SKEWER_D / 2, SK_Z1, K.SKEWER_D / 2), "none", "#6b4f2a", 0.9)
    f.path(box(HD_Z0, R_H - K.SKEWER_D / 2, HD_Z1, R_H + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)   # 손잡이 꼬치
    return hw


def draw_assembly():
    f = K.Fig(1000, 1200)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    f.text(20, 50, "주황 빗금 = 출력 기어(왼쪽 구동, 오른쪽 종동), 회색 = 받침판, 흰 고리 = 누름 와셔, 빨간 점선 = 피치 곡선(두 기어가 굴러 맞닿는 선).", "s", "start", px=True)
    f.text(20, 68, f"갈색 원 = 꼬치 끝, 파란 글자 = 꽂는 구멍. 왼쪽 기어 손잡이 꼬치(축에서 {R_H:g} mm)를 돌려요.", "s", "start", px=True)
    sc = 2.75
    oy = 140 + sc * 148
    f.at(30 + sc * 90, oy, sc)
    _scene(f, 0.0, "처음: 왼쪽은 마름모, 오른쪽은 네모", f"왼쪽 모서리가 오른쪽 변을 밀어요. 그래서 오른쪽이 빨라요(×{RATIO_MAX:.2f})")
    f.at(510 + sc * 90, oy, sc)
    _scene(f, math.pi / 4, "왼쪽을 45° 돌리면 모양이 뒤바뀌어요", f"왼쪽 변이 오른쪽 모서리를 밀어요. 그래서 오른쪽이 느려요(×{RATIO_MIN:.2f})")
    # 속도비 그래프
    gy0 = oy - sc * 30 + 40
    f.text(20, gy0, "왼쪽 기어를 같은 빠르기로 한 바퀴 돌릴 때 오른쪽 기어의 빠르기(왼쪽의 몇 배)", "h", "start", px=True)
    gx, gw, gh = 90, 860, 200
    gtop = gy0 + 30
    lo, hi = 0.8, 1.22

    def P(deg, v):
        return gx + gw * deg / 360.0, gtop + gh * (hi - v) / (hi - lo)
    f.raw(f'<rect x="{gx}" y="{gtop}" width="{gw}" height="{gh}" fill="#f8fafc" stroke="#cbd5e1"/>')
    for v in (0.85, 0.9, 0.95, 1.0, 1.05, 1.1, 1.15, 1.2):
        X0, Y = P(0, v)
        X1, _ = P(360, v)
        f.raw(f'<line x1="{X0:.1f}" y1="{Y:.1f}" x2="{X1:.1f}" y2="{Y:.1f}" stroke="{"#94a3b8" if abs(v - 1) < 1e-9 else "#e2e8f0"}" stroke-width="1"/>')
        f.text(X0 - 6, Y + 4, f"{v:.2f}", "s", "end", px=True)
    for d in range(0, 361, 45):
        X, Y = P(d, lo)
        f.text(X, Y + 16, f"{d}°", "s", px=True)
    pts = [P(d / 4, _ratio(math.radians(d / 4))) for d in range(0, 1441)]
    f.raw(f'<polyline points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="none" stroke="#c2410c" stroke-width="2.2"/>')
    f.text(gx + gw / 2, gtop + gh + 34, f"왼쪽 기어가 돈 각도 — 90° 마다 한 번씩, 한 바퀴에 네 번 빨라졌다(×{RATIO_MAX:.2f}) 느려졌다(×{RATIO_MIN:.2f}) 해요. 평균은 1배예요.", "s", px=True)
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
    for i, ln in enumerate([f"기어 구멍 Ø{BORE_D:g} ↔ 기둥 Ø{POST_D:g}: 한쪽 틈 {BORE_CLR:g} mm",
                            f"기둥 속 꼬치 구멍 Ø{K.FIT_D:g}(꼭 끼움)",
                            f"기어 앞뒤로 놀 틈 {POST_Z1 - G_Z1:.1f} mm(턱 ↔ 와셔)",
                            f"손잡이 구멍은 막힌 구멍(바닥 {HOLE_FLOOR:g} mm)",
                            f"꼬치 자르기: {SK_LEN} mm × 2, {HANDLE_LEN} mm × 1",
                            "멈춤 고리는 안 써요(누름 와셔를 출력)"]):
        f.text(tx, ytop + 10 + 20 * i, ln, "s", "start", px=True)
    f.h = ybot + 70
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1000, 720)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)
    # 기어
    s1 = 3.4
    gx, gy = 300, 250
    f.at(gx, gy, s1)
    f.text(gx, 70, "① 사각 기어 2개(같은 모양, 뒷면이 아래)", "t", px=True)
    g = gear_plan(True)
    f.printed(g)
    f.path(curve(0.0, 720), "none", "#dc2626", 0.8, dash="3 2")
    rc = max(math.hypot(x, y) for x, y in g.exterior.coords)
    f.dimension(-rc, -rc - 6, rc, -rc - 6, f"모서리 끝 사이 {2 * rc:.1f}", (0, 16))
    ff = R_MIN + ADD
    xd, yd = ff * math.cos(math.pi / 4), ff * math.sin(math.pi / 4)
    f.line(-xd, yd, xd, -yd, "dim", True, True)
    lx = (170 - gx) / s1                                  # 왼쪽 글자 자리(글자 오른쪽 끝 170 px)
    rx = (gx + s1 * rc + 14 - gx) / s1                    # 오른쪽 글자 자리
    f.label(xd * 0.98, -yd * 0.98, rx, -rc + 4, f"변 사이 {2 * ff:.1f}", "start")
    f.label(R_H, 0, rx, 6, f"손잡이 구멍 Ø{K.FIT_D:g}(막힌 구멍)", "start")
    f.label(-BORE_D / 2, 0, lx, -8, f"기둥 구멍 Ø{BORE_D:g}", "end")
    f.label(-R_MAX * 0.72, R_MAX * 0.69, lx, rc - 4, "피치 곡선(빨간 점선)", "end")
    f.text(gx, gy + s1 * rc + 62, f"이 {TEETH}개, 모듈 약 {M:.2f}, 두께 {GT:g}. 모서리 끝에는 톱니 사이 홈, 변 가운데에는 톱니가 와요.", "s", px=True)
    f.text(gx, gy + s1 * rc + 80, f"피치 곡선 반지름 {R_MIN:.1f}(변 가운데) ~ {R_MAX:.1f}(모서리 끝), 두 기어에서 맞닿는 반지름의 합 = 축 사이 {C:g}", "s", px=True)
    # 받침판
    s2 = 2.6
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
        f.text(x0 + 8, yy, f"{sk['len']} mm × {sk['count']}개" + (f"  → {', '.join(sk['at'])}" if sk["at"] else "  (손잡이)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 38 * len(SKEWERS) + 8
    f.text(x0, yy, "멈춤 고리(공용)는 쓰지 않아요. 누름 와셔 2개가 기어를 잡아요. 더 살 것: 없음.", "t", "start", px=True)
    f.text(x0, yy + 22, f"모두 256 mm 출력판 안에 들어가요(기어 {2 * rc:.0f} mm, 받침판 {C + 2 * PL_R:g} mm).", "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    g1 = gear2d(*O1, 0.0)
    g2 = gear2d(*O2, rot2(0.0))
    pl = plate_plan()
    posts = [Point(*p).buffer(POST_D / 2, 48) for p in (O1, O2)]
    ws = [washer_plan(*p) for p in (O1, O2)]
    hd = Point(*_handle_pt(0.0)).buffer(K.SKEWER_D / 2 + 0.4, 32)
    sk = [HOLE_1, HOLE_2]
    ax = [("뒤판", K.BOARD_T, "board"), ("판3", PL_T, "old"), ("턱1", BOSS_T, "old")]
    steps = [
        dict(cap=f"받침판을 기둥이 앞으로 오게 대고, 기둥 구멍을 {HOLE_1}·{HOLE_2} 에 맞춰요. {SK_LEN} mm 꼬치를 앞에서 꽂아 뒤판 뒷면까지 밀어요.",
             new=[pl] + posts, sk=sk, stack=[("뒤판", K.BOARD_T, "board"), ("받침판+기둥", POST_Z1, "new")]),
        dict(cap=f"기어 하나를 손잡이 구멍이 앞으로, 오른쪽을 보게 {HOLE_1} 기둥에 끼워요(마름모 모양).",
             new=[g1], old=[pl] + posts, sk_old=sk, stack=ax + [("기어 8", GT, "new")]),
        dict(cap=f"다른 기어를 변이 왼쪽을 보게(네모 모양) {HOLE_2} 기둥에 끼우며 톱니를 맞물려요.",
             new=[g2], old=[pl, g1] + posts, sk_old=sk, stack=ax + [("기어 8", GT, "new")]),
        dict(cap="누름 와셔를 두 꼬치에 끼워 기둥 끝까지 밀어요. 기어가 빠지지 않아요.",
             new=ws, old=[pl, g1, g2], sk_old=sk, stack=ax + [("기어", GT, "old"), ("", POST_Z1 - G_Z1, "gap"), ("와셔", WASH_T, "new")]),
        dict(cap=f"{HANDLE_LEN} mm 꼬치를 왼쪽 기어 손잡이 구멍에 끝까지 꽂아요.",
             new=[hd], old=[pl, g1, g2] + ws, sk_old=sk,
             stack=[("구멍 바닥", HOLE_FLOOR, "old"), ("기어 속 7", GT - HOLE_FLOOR, "old"), (f"앞으로 {HD_Z1 - G_Z1:g}", HD_Z1 - G_Z1, "new")],
             stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 같은 빠르기로 돌려요. 오른쪽 기어는 빨라졌다 느려졌다 해요.",
             old=[pl, g1, g2, hd] + ws, sk_old=sk,
             spin=[(O1[0], O1[1], R_MAX + 5, 100, 150), (O2[0], O2[1], R_MAX + 5, 80, 30)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("C", "R"), rows=(3, 13), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _mesh_scan(dc=0.0, n=720, win=12.0):
    """두 기어 단면을 한 바퀴(n 자세) 돌려 겹친 넓이 최대·가장 가까운 거리. dc = 축 사이를 바꿔 봄"""
    g = gear_plan(False)
    ov, gap = 0.0, 9e9
    w = box(C / 2 - win, -win, C / 2 + win, win)
    for i in range(n):
        th = 2 * math.pi * (i + 0.37) / n
        a = affinity.rotate(g, th, origin=(0, 0), use_radians=True).intersection(w)
        b = affinity.translate(affinity.rotate(g, rot2(th), origin=(0, 0), use_radians=True), C + dc, 0).intersection(w)
        ov = max(ov, a.intersection(b).area)
        gap = min(gap, a.distance(b))
    return ov, gap


def _backlash(th, dc=0.0):
    """기어 1 을 잡고 기어 2 를 양쪽으로 돌려 닿을 때까지의 호 길이(피치 곡선 위, mm) — 앞쪽, 뒤쪽"""
    g = gear_plan(False)
    w = box(C / 2 - 14, -14, C / 2 + 14, 14)
    a = affinity.rotate(g, th, origin=(0, 0), use_radians=True).intersection(w)
    r2 = C - r_of_phi(-th)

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
    for nm, p in (("G8", O1), ("N8", O2)):
        st[f"꼬치{nm}"] = K.prism(Point(*p).buffer(K.SKEWER_D / 2, 32), SK_Z0, SK_Z1)
        st[f"와셔{nm}"] = washer_at(p)
    return st


def check():
    rows = []
    n1, n2 = K.name_of(*O1), K.name_of(*O2)
    rows.append(K.row("축 자리가 뒤판 구멍 위, 축 사이가 격자(10 mm)의 배수", n1 == HOLE_1 and n2 == HOLE_2 and abs(C % K.PITCH) < 1e-9,
                      f"왼쪽 축은 뒤판 {n1} 구멍, 오른쪽 축은 {n2} 구멍 위에 있어요. 축 사이는 {C:g} mm (3D 모델 {MODEL_C:g} mm 의 {C / MODEL_C:.3f}배)"))
    # 피치 곡선과 구름 조건
    sum_err, arc_err = 0.0, 0.0
    ths = np.linspace(0, 2 * math.pi, 3601)
    Fs = np.array([F(t) for t in ths])
    for t, f_ in zip(ths, Fs):
        r1 = r_of_phi(-t)
        r2 = r_of_phi(math.pi / 4 + f_)
        sum_err = max(sum_err, abs(r1 + r2 - C))
    # 호 길이: 피치 곡선을 잘게 나눈 현 길이 합으로 따로 재어 봄(기어 1 θ 만큼 ↔ 기어 2 F 만큼)
    xy = np.array([pitch_pt(L_P * i / 20000)[:2] for i in range(20001)])
    ang = np.unwrap(np.arctan2(xy[:, 1], xy[:, 0]))
    seg = np.r_[0, np.cumsum(np.hypot(np.diff(xy[:, 0]), np.diff(xy[:, 1])))]

    def arc(a0, a1):
        k0, k1 = math.floor(a0 / (2 * math.pi)), math.floor(a1 / (2 * math.pi))
        return (np.interp(a1 - 2 * math.pi * k1, ang, seg) + seg[-1] * k1) - (np.interp(a0 - 2 * math.pi * k0, ang, seg) + seg[-1] * k0)
    for t, f_ in list(zip(ths, Fs))[::60]:
        arc_err = max(arc_err, abs(arc(0, t) - arc(math.pi / 4, math.pi / 4 + f_)))
    rows.append(K.row("구르는 조건: 맞닿는 두 곳의 반지름을 더하면 축 사이와 같고, 굴러간 곡선의 길이(호 길이)가 같음(한 바퀴)", sum_err < 0.01 and arc_err < 0.05 and abs(Fs[-1] - 2 * math.pi) < 1e-3,
                      f"맞닿는 두 반지름의 합과 {C:g} mm 의 차 최대 {sum_err:.4f} mm, 굴러간 길이 차 최대 {arc_err:.4f} mm, 왼쪽 기어 한 바퀴에 오른쪽 기어 {Fs[-1] / (2 * math.pi):.4f} 바퀴. "
                      f"반지름은 {R_MIN:.2f} ~ {R_MAX:.2f} mm"))
    # 속도비
    dF = np.diff(Fs) / np.diff(ths)
    rmin, rmax = float(dF.min()), float(dF.max())
    peaks = sum(1 for i in range(len(dF)) if dF[i] > dF[i - 1] and dF[i] >= dF[(i + 1) % len(dF)])
    vall = sum(1 for i in range(len(dF)) if dF[i] < dF[i - 1] and dF[i] <= dF[(i + 1) % len(dF)])
    rows.append(K.row("속도비(오른쪽 기어가 돈 각 ÷ 왼쪽 기어가 돈 각)가 한 바퀴에 네 번 빨라졌다 느려짐, 범위가 3D 모델 값(0.8435 ~ 1.1855)과 같음",
                      peaks == 4 and vall == 4 and abs(rmin - 0.8435) < 0.002 and abs(rmax - 1.1855) < 0.002,
                      f"속도비 {rmin:.4f} ~ {rmax:.4f}(평균 {(Fs[-1] - Fs[0]) / (2 * math.pi):.3f}), 가장 빠름 {peaks}번·가장 느림 {vall}번 / 한 바퀴. "
                      f"3D 모델 쪽 계산값은 {RATIO_MIN:.4f} ~ {RATIO_MAX:.4f} 예요"))
    errs = []                                                    # 3D 모델 설계 계산식과 맞대기
    for t in np.linspace(-G0 + 1e-4, G0 - 1e-4, 41):            # 모서리 ↔ 변: θ = G(ψ), F = ψ
        lo_, hi_ = 0.0, PSI0
        for _ in range(60):
            mid = (lo_ + hi_) / 2
            if _G(mid, ALPHA) < abs(t):
                lo_ = mid
            else:
                hi_ = mid
        psi_ = math.copysign((lo_ + hi_) / 2, t)
        errs.append(abs(F(t) - psi_))
    rows.append(K.row("오른쪽 기어가 돈 각이 3D 모델 설계 계산식과 같음", max(errs) < 2e-3,
                      f"모서리가 변을 미는 동안(왼쪽 기어가 ±{math.degrees(G0):.2f}° 돌 때) 41곳에서 쟀더니 가장 큰 차이가 {math.degrees(max(errs)):.4f}°"))
    # 맞물림
    ov, gap = _mesh_scan()
    rows.append(K.row("한 바퀴(720곳에서 확인) 두 기어 단면이 겹치지 않음", ov < 1e-4 and gap >= 0.15,
                      f"겹친 넓이 최대 {ov:.5f} mm², 가장 가까운 거리 {gap:.3f} mm"))
    play = 2 * BORE_CLR                                          # 두 기어가 기둥에서 한쪽씩 놀 수 있는 양을 더한 것
    ov3, gap3 = _mesh_scan(-play, 720)
    ov4, gap4 = _mesh_scan(play, 360)
    rows.append(K.row(f"기둥 틈으로 축 사이가 바뀌어도 걸리지 않음(−{play:g} mm, +{play:g} mm, 두 기어가 한쪽 {BORE_CLR:g} mm 씩 놀 때)", ov3 < 1e-4 and ov4 < 1e-4 and gap3 >= 0.02,
                      f"−{play:g}: 겹침 {ov3:.5f} mm²(가장 가까운 거리 {gap3:.3f}), +{play:g}: 겹침 {ov4:.5f} mm²(거리 {gap4:.3f}). "
                      "톱니가 미는 힘은 두 기어를 벌리는 쪽이라 축 사이는 늘어나는 쪽으로 쏠려요"))
    bl = [_backlash(2 * math.pi * (i + 0.21) / 48) for i in range(48)]
    side = [v for b in bl for v in b]
    bl4 = [v for i in range(16) for v in _backlash(2 * math.pi * (i + 0.21) / 16, play)]
    bl3 = [v for i in range(16) for v in _backlash(2 * math.pi * (i + 0.21) / 16, -play)]
    avg = sum(side) / len(side)
    rows.append(K.row(f"톱니 틈(한쪽): 가장 좁을 때 0.25 mm 이상, 평균 0.25 ~ 0.40 mm, 가장 넓을 때 0.45 mm 이하, 늘 물려 있음(48곳에서 확인, 축 사이 ±{play:g} mm)",
                      min(side) >= 0.25 and 0.25 <= avg <= 0.40 and max(side) <= 0.45 and max(bl4) < 1.0 and min(bl3) > 0.0,
                      f"톱니 가운데를 지나는 기준 곡선(피치 곡선) 위에서 잰 한쪽 틈 {min(side):.3f} ~ {max(side):.3f} mm(평균 {avg:.3f}, 모서리와 변이 바뀌는 곳에서 조금 넓어져요). "
                      f"축 사이 +{play:g} mm 에서도 {max(bl4):.2f} mm 안에서 물리고(헛돌지 않아요), −{play:g} mm 에서도 틈이 {min(bl3):.3f} mm 남아요"))
    # 톱니 두께
    band_tip = teeth_plan().difference(curve(ADD - 0.3))
    tips = [p for p in K.D.polys(band_tip)]
    tip_w = min(p.area / 0.3 for p in tips if p.area > 0.01)
    rows.append(K.row("톱니 끝이 뾰족하지 않음(이끝 근처 너비)", tip_w >= 1.0 and len(tips) == TEETH,
                      f"이끝 0.3 mm 띠의 톱니 너비 최소 {tip_w:.2f} mm, 톱니 {len(tips)}개, 모듈(톱니 크기를 나타내는 수) {M:.3f}"))
    # 살 두께
    body = gear_plan(True).intersection(curve(-DED - 0.2))
    w_body = K.min_wall(body)
    walls = dict(허브=HUB_R - BORE_D / 2, 손잡이_구멍둘레=PAD_R - K.FIT_D / 2, 기둥=(POST_D - K.FIT_D) / 2,
                 와셔=WASH_R - K.FIT_D / 2, 받침판=PL_R - K.FIT_D / 2, 바퀴살=SPOKE_W)
    wn = min(walls, key=walls.get)
    _wk = dict(허브="허브(가운데 굵은 부분)")
    rows.append(K.row("살 두께 2 mm 이상(기어 몸·테·바퀴살·기둥·와셔)", w_body >= 2.0 and walls[wn] >= 2.0 and len(K.D.polys(gear_plan(True))) == 1,
                      f"기어 몸(창·구멍 둘레) {w_body:.2f} mm, 가장 얇은 곳 {walls[wn]:.2f} mm({_wk.get(wn, wn).replace('_', ' ')}), 테 {RIM:g} mm"))
    # 손잡이
    reach = R_H + K.SKEWER_D / 2
    near2 = min(math.hypot(x - C, y) for x, y in curve(ADD, 720).exterior.coords)    # 기어 1 축에서 기어 2 바깥까지(가장 가까울 때)
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 다른 부품보다 앞, 꼬치 끝이 뒤판 앞 60 mm 이내",
                      R_H >= 18 and HD_Z1 <= 60 and G_Z1 > W_Z1 - WASH_T - 0.5 and R_H - K.SKEWER_D / 2 > WASH_R + 2 and reach < C - (R_MAX + ADD),
                      f"손잡이 구멍은 축에서 {R_H:g} mm(막힌 구멍), 손잡이 꼬치는 뒤판 앞면에서 {HD_Z0:g}~{HD_Z1:g} mm. 기어 앞면({G_Z1:g}) 앞으로는 와셔(반지름 {WASH_R:g})·축 꼬치 끝만 있고 "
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
            others = list(st.items()) + [(k, v) for k, v in mov.items() if k != a and not (a == "손잡이" and k == "기어1") and not (a == "기어1" and k == "손잡이")]
            for b, mb in others:
                v = float((ma ^ mb).volume())
                if v > worst:
                    worst, where = v, f"{a}와 {b}, 왼쪽 기어 {math.degrees(th):.0f}° 돌렸을 때"
    rows.append(K.row("부품 겹침 0(기어 2개·손잡이를 24가지 각도로 돌리며, 받침판·와셔·꼬치·뒤판과)", worst < 0.05, f"가장 큰 겹침 {worst:.4f} mm³" + (f"({where})" if worst >= 0.05 else "")))
    # 층 쌓기·꼬치
    gaps = {"받침판과 손잡이 꼬치 뒤끝 사이": HD_Z0 - PL_T, "기어 앞과 와셔 사이": POST_Z1 - G_Z1, "와셔 앞과 꼬치 끝 사이": SK_Z1 - W_Z1}
    rows.append(K.row("앞뒤 쌓기(뒤판 앞면에서 받침판 3 mm, 턱 1 mm, 기어 8 mm, 틈 0.3 mm, 와셔 2.5 mm 순서), 두 기어 같은 높이",
                      gaps["기어 앞과 와셔 사이"] >= 0.2 and gaps["와셔 앞과 꼬치 끝 사이"] >= 2.0 and gaps["받침판과 손잡이 꼬치 뒤끝 사이"] >= 1.0,
                      f"기어는 뒤판 앞면에서 {G_Z0:g}~{G_Z1:g} mm(두 기어 같음). 간격은 " + ", ".join(f"{k} {v:.1f} mm" for k, v in gaps.items())))
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 밖으로 나온 길이(외팔) 60 mm 이내", all(s["len"] % 5 == 0 for s in SKEWERS) and SK_Z1 <= 40 and HD_Z1 <= 60,
                      f"축 꼬치 {SK_LEN} mm: 뒤판 앞으로 {SK_Z1:g} mm(기둥 속에 들어 있어 휘지 않아요), 손잡이 꼬치 앞끝은 뒤판 앞면에서 {HD_Z1:g} mm"))
    rows.append(K.row("기어 구멍과 기둥 사이 한쪽 틈 0.2 mm(기둥이 축 역할을 해요), 기둥·와셔는 꼬치에 꼭 끼움",
                      abs(BORE_CLR - 0.2) < 1e-9 and K.FIT_D - K.SKEWER_D < 0.2,
                      f"기어 구멍 Ø{BORE_D:g}, 기둥 Ø{POST_D:g}, 기둥·와셔 구멍 Ø{K.FIT_D:g}(꼬치 Ø{K.SKEWER_D:g})"))
    ext = max(math.hypot(x, y) for x, y in teeth_plan().exterior.coords)
    rows.append(K.row("기어가 뒤판 안, 바닥판 위", O1[0] - ext > K.BOARD_X[0] and O2[0] + ext < K.BOARD_X[1] and O1[1] - ext > K.BASE_TOP + 10 and O1[1] + ext < K.BOARD_Y[1],
                      f"두 기어는 뒤판 가장자리 안쪽에 있고, 바닥판 윗면에서 {O1[1] - ext - K.BASE_TOP:.1f} mm 위부터 시작해요(10 mm 이상 떠 있어야 해요)"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표(x·y 뒤판, z 는 뒤판 앞면에서 앞). 이 파일 입체가 이미 그 좌표라 그대로 씀"""
    def sk(p, z0, z1):
        return K.prism(Point(*p).buffer(K.SKEWER_D / 2, 32), z0, z1)
    hx, hy = _handle_pt(0.0)
    return dict(
        turn=0,
        view=dict(az=-28, el=20, zoom=1.15),
        steps=[
            dict(text=f"무대를 세워 둬요. 뒤판이 똑바로 서고 바닥판이 아래에 깔려요. 꼬치를 {SK_LEN} mm 2개, {HANDLE_LEN} mm 1개로 잘라요.", add=[]),
            dict(text=f"받침판을 기둥이 앞으로 오게 뒤판에 대고, 기둥 구멍을 {HOLE_1}·{HOLE_2} 구멍에 맞춰요.",
                 add=[dict(kind="print", file="030-plate.stl", solid=plate_solid())]),
            dict(text=f"{SK_LEN} mm 꼬치를 앞에서 두 기둥 구멍에 꽂아 뒤판까지 밀어요. 꼬치 뒤끝이 뒤판 뒷면과 같아지면 멈춰요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=HOLE_1, solid=sk(O1, SK_Z0, SK_Z1)),
                      dict(kind="skewer", len=SK_LEN, at=HOLE_2, solid=sk(O2, SK_Z0, SK_Z1))]),
            dict(text=f"기어 하나를 손잡이 구멍이 앞으로 오게 {HOLE_1} 기둥에 끼워요. 손잡이 구멍이 오른쪽을 보게 돌려 마름모 모양으로 둬요.",
                 add=[dict(kind="print", file="030-gear.stl", solid=gear_at(*O1, 0.0))]),
            dict(text=f"다른 기어를 {HOLE_2} 기둥에 끼워요. 평평한 변이 왼쪽 기어 모서리를 마주 보게 놓고, 톱니가 맞물리게 살짝 돌려 가며 밀어요.",
                 add=[dict(kind="print", file="030-gear.stl", solid=gear_at(*O2, rot2(0.0)))]),
            dict(text="누름 와셔를 두 꼬치에 하나씩 끼워 기둥 끝에 닿을 때까지 밀어요. 기어가 앞으로 빠지지 않아요.",
                 add=[dict(kind="print", file="030-washer.stl", solid=washer_at(O1)),
                      dict(kind="print", file="030-washer.stl", solid=washer_at(O2))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 왼쪽 기어의 손잡이 구멍에 앞에서 끝까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=sk((hx, hy), HD_Z0, HD_Z1))]),
            dict(text="손잡이를 같은 빠르기로 천천히 돌려요. 오른쪽 기어가 한 바퀴에 네 번 빨라졌다 느려졌다 해요.", add=[]),
        ])
