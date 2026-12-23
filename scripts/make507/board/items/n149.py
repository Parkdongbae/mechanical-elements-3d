# 149 캠 두 개와 지레 두 개(구멍판 방식) — 한 축에 꿰인 달걀 꼴 캠 둘(115도 어긋남)이 돌며, 받침점이 같은 지레 둘을 차례로 들어 올리고,
# 지레 가운데 핀에 매달린 막대 둘이 번갈아 곧게 오르내린다.
# 3D 모델 src/mm507/models/m149.ts, 키트 src/mm507/kit/k149.ts(K149·camLevers149·leverAngle149·rollerLever·hangRod), 설계표 docs/mm507-sheets/149.md.
# 좌표(mm) = 모델 × 50(받침점·캠 축 모두 같은 거리 (+5, +2.5) 만큼 옮겨 구멍 격자 D9·P7 에 정확히 앉힘). x 오른쪽 +, y 위 +, d = 뒤판 앞면에서 앞으로 잰 거리.
#
# 원본과 같은 것: 달걀 꼴 캠 둘(바탕 원 13, 꼭대기 36 = 양정 23, 혹 반각 120도, 같은 모양), 한 축에 고정되어 꼭대기 방향이 115도 어긋남(판화 자세에서 뒤 캠 85도·앞 캠 200도),
#   받침점이 같은 지레 둘(받침점에서 굴림 바퀴 중심까지 126, 굴림 바퀴 반지름 7.5), 지레 가운데 핀(받침점에서 72·83)에 매달린 막대 둘(길이 57.5·72.5)이
#   안내 구멍(모델 높이 67.5·47.5)을 지나 번갈아 곧게 오르내림, 지레 각 −0.18도 ~ 10.67도, 막대 행정 13.6·15.6, 캠 반시계 회전.
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · 굴림 바퀴는 지레 끝과 한 몸인 둥근 기둥(돌지 않고 캠 테를 미끄러짐 — 모든 접촉 같은 마찰로 잠기는 마찰 계수 1.0, row_lock), 두 지레는 캠 한 장씩 뒤(뒤판 쪽)에 놓고
#     앞으로 뻗은 기둥이 캠 테에 얹힌다(턱 없음 — 지레 앞뒤 자리는 허브 끝과 받침 판이 잡고, 기울어도 기둥이 캠 판에 1.5 mm 넘게 걸림, row_tilt).
#   · 두 캠은 따로 뽑아(받침 없이 뽑으려고) 뒤 캠 허브의 반달 꼴 끝이 앞 캠의 반달 꼴 홈에 끼워진다 — 반달 꼴이라 어긋난 각이 틀리게는 끼워질 수 없다. 손잡이는 앞 캠 앞면의 꼬치 구멍(판 뒤로 나온 돋움까지 10.5 깊이, 40 mm 꼬치 — 손가락 자리 13.2 mm 와 꼬치 끝 60 mm 를 함께 맞추려고).
#   · 막대 안내는 모델의 뒤판 고리 둘 대신 뒤판 K6·L4 에 세운 꼬치가 막대의 긴 홈을 지난다(앞은 고리가 막음). 이 두 꼬치는 받침 발도 지나 받침을 함께 붙잡는다(row_peg).
#   · 되돌림은 원본처럼 지레·막대의 무게(스프링 없음). 두 턱·옆면 턱과 귀·홈 캠 세 길이 안 되는 까닭은 row_weight·simplify 의 숫자.
#   · 앞을 막는 것(앞으로 당겨도 안 빠짐, row_hold): 앞 캠은 캠 굴대 끝의 창(가로로 뚫린 네모 구멍)에 옆에서 끼운 납작한 축 빗장이 막고, 빗장은 가운데를 지나는 캠 축 꼬치가 잠금.
#     (얇은 고리로 막으면 손 10 N 이 캠을 기울일 때 고리가 받는 힘이 꼬치 마찰 한계 13.6 N 을 넘음 — cam_loads 의 견줌 값.)
#     앞 지레는 허브 앞 구멍을 6.6 으로 좁혀(50도 비탈) 고리가 막음. 긴 굴대 구멍이 먼저 버텨 고리는 곧게 당기는 10 N 만 받음. 앞 지레 판은 캠이 지나지 않는 곳을 두껍게.
#     막대 둘의 아래 끝을 앞으로 당기는 손(row_rod_pull): 뒤 막대는 안내 꼬치 둘에 걸친 막대 덮개가, 앞 막대는 넓은 고리가 아래쪽까지 덮어 막음(얇은 고리는 막대가 지렛대가 되어 14~19 N 을 받음).
#     뒤 지레도 캠·막대가 지나지 않는 곳을 두껍게. 앞 지레 굴대 구멍을 길게, 앞 캠 놀음을 작게 해 둘이 함께 가장 나쁘게 기울어도 안 스침(both_tilt_gap).
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, unary_union

import core as K

NO = 149
NAME = "캠 두 개와 지레 두 개"
MODEL = "m149"

# ═════════════════ 모델 값 → 치수(모델 × 50) ═════════════════
UN = K.UNIT
M_P = (-1.5 * UN, 1.95 * UN)       # 모델 받침점 (−75, 97.5)
M_C = (0.9 * UN, 1.55 * UN)        # 모델 캠 축 (45, 77.5)
L_LEV = 2.52 * UN                  # 받침점 ~ 굴림 바퀴 중심 126
RR = 0.15 * UN                     # 굴림 바퀴 반지름 7.5
RBASE = 0.26 * UN                  # 캠 바탕 원 13
LIFT = 0.46 * UN                   # 양정 23
HALFW = math.radians(120.0)
NOSE_B0, NOSE_F0 = 85.0, 200.0     # 판화 자세(모델 t = 1)에서 뒤·앞 캠의 꼭대기 방향(도)
OFFSET_DEG = NOSE_F0 - NOSE_B0     # 두 캠 어긋난 각 115
PIN_B, PIN_F = 1.44 * UN, 1.66 * UN        # 받침점 ~ 막대 핀 72·83
ROD_B, ROD_F = 1.15 * UN, 1.45 * UN        # 막대 길이 57.5·72.5(눈 중심에서 아래 끝까지)
STROKE_B, STROKE_F = 0.271 * UN, 0.313 * UN  # 모델 행정 13.55·15.65
ALPHA_MIN, ALPHA_MAX = -0.18, 10.67        # 모델 지레 각 범위(도)
M_GB, M_GF = (-0.06 * UN, 1.35 * UN), (0.16 * UN, 0.95 * UN)    # 모델 안내 구멍

P_H, C_H, GB_H, GF_H = "D9", "P7", "K6", "L4"
P, C = K.hole(P_H), K.hole(C_H)    # (−70, 100) (50, 80): 모델에서 같은 거리 (+5, +2.5) 옮김
GB, GF = K.hole(GB_H), K.hole(GF_H)  # (0, 70) (10, 50): 모델 (2, 70)(13, 50)
SHIFT = (P[0] - M_P[0], P[1] - M_P[1])

# ═════════════════ 앞뒤(d) 쌓기 — 지레 둘은 캠 뒤에, 앞으로 뻗은 기둥(굴림 바퀴)이 캠 테에 닿는다 ═════════════════
# 구멍 틈 때문에 지레와 캠은 굴대 위에서 기울어요(기울기 = 구멍 틈 ÷ 구멍 길이). 그 만큼을 이웃과의 틈으로 둔다(check 의 '기울어도' 줄이 입체로 다시 잼).
CLR = 0.3                          # 굴대와 구멍 사이 지름 방향 틈
JD = 14.0                          # 굴대 지름(받침 한 몸, 세워 뽑음)
BORE_D = JD + CLR                  # 굴대 구멍
HUB_R = 10.0                       # 지레·캠 허브 반지름
PAD_T = 2.0                        # 받침 판 두께
LV_T = 3.5                         # 지레 판 두께
BAR_W = 34.0                       # 지레 막대 가장 넓은 폭(막대 핀 둘레 — 판 안쪽으로 굽힘을 받는 곳)
BAR_END = 16.0                     # 지레 막대 기둥 쪽 끝 폭
BAR_END_UP = 18.0                  # 위 가장자리 쪽 끝 폭(반의 두 배로 잼)
BAR_T0, BAR_T1 = 88.0, 94.0        # 넓은 폭에서 끝 폭으로 좁아지는 구간(앞 캠 손잡이 돋움이 지나는 곳을 비킴)
TC_B, TC_F = 4.5, 6.0              # 뒤·앞 캠 판 두께(앞 캠 손잡이 구멍은 판 뒤의 돋움까지 깊게 판다)
TR = 2.8                           # 막대 판 두께
CAM_R = RBASE + LIFT               # 캠 꼭대기 반지름 36
HUB_F1 = 44.5                      # 앞 지레 허브 앞끝(앞 지레 굴대 구멍 길이를 길게 — 기울기를 줄이려고)
LB0 = PAD_T + 0.4                  # 뒤 지레 판 뒤
LB1 = LB0 + LV_T
CB0 = 7.9                          # 뒤 캠 판 뒤(= 뒤 지레 앞 + 기울기 몫)
CB1 = CB0 + TC_B
RBK0 = CB0 - 0.5                   # 뒤 막대 판(뒤 캠 곁을 지나 같은 높이)
RBK1 = RBK0 + TR
RFT0 = CB1 + 1.4                   # 앞 막대 판(뒤 캠 앞)
RFT1 = RFT0 + TR
LF0 = RFT1 + 0.4                   # 앞 지레 판 뒤
LF1 = LF0 + LV_T
HUB_B1 = LF0 - 0.4                 # 뒤 지레 허브 앞끝
LBH = HUB_B1 - LB0                 # 뒤 지레 굴대 구멍 길이
LFH = HUB_F1 - LF0                 # 앞 지레 굴대 구멍 길이
DT_B = L_LEV * CLR / LBH / 2       # 뒤 지레 끝이 앞뒤로 움직일 수 있는 양(한쪽)
DT_F = L_LEV * CLR / LFH / 2
CF0 = 24.26                        # 앞 캠 판 뒤(앞 지레 판과의 틈은 둘이 함께 기울 때까지 both_tilt_gap 이 잼)
CF1 = CF0 + TC_F                   # 앞 캠 앞면 = 손잡이 구멍 입구
POST_B1 = CB0 + 1.7 + DT_B         # 뒤 기둥 앞끝(가장 뒤로 기운 때도 캠 판에 1.7 mm 걸림)
POST_F1 = CF0 + 1.8 + DT_F
POST_BACK = 0.01
PINHOLE_D = 8.4
PIN_D = 8.0                        # 막대 핀(막대와 한 몸)
SOCK_D = 3.0                       # 앞 캠 D 홈 깊이
FLAT_DF = 9.2                      # 반달 꼴 납작면이 중심에서 떨어진 거리
ROD_W = 14.0
SLOT_W = K.SKEWER_D + 1.2          # 막대 긴 홈 폭
SLOT_M = 1.0                       # 긴 홈 양 끝 여유
HR = 23.0                          # 손잡이 꼬치가 축에서 떨어진 거리(캠 꼭대기 방향)
H_DEPTH = 10.5                     # 손잡이 구멍 깊이: 앞 캠 판(6) + 판 뒤 돋움 속으로
HB_R = 5.0                         # 손잡이 구멍 둘레 돋움 반지름(캠 판 뒤로 나와 앞 지레 판 층을 지남 — 앞 지레와 가장 가까울 때도 2 mm 넘게 떨어짐)
HB_FLOOR = 2.0                     # 돋움 바닥 두께
HANDLE_LEN = 40
RING_T = 2.0
RING_GAP = 0.2
SK_BACK = K.BOARD_T + 2.0
SY = 60.0                          # 받침 띠의 높이
GUIDE_PAD_R = 7.0                  # 안내 꼬치 자리 발의 반지름
SY_LOW = K.BASE_TOP + 9.0          # 받침 아래 띠(바닥판 위 4 mm 까지 내려와, 앞으로 들리려 할 때 꼬치가 받는 힘을 줄임)
KB = 0.0                           # 뒤 캠 반달 꼴 납작면 방향(캠 꼭대기에서 잰 도)
KF = KB - OFFSET_DEG               # 앞 캠에서는 같은 세계 방향이 이만큼 돌아 있다
COLLAR_R = 9.5                     # 캠 굴대 아래 받침 목(뒤 캠이 이 위에 얹혀 앞뒤 자리가 정해짐)
COLLAR_TOP = CB0 - 0.2
# 앞 캠을 막는 축 빗장: 캠 굴대 끝의 창(가로로 뚫린 네모 구멍)을 오른쪽에서 왼쪽으로 지나는 납작한 막대. 가운데 구멍으로 캠 축 꼬치가 지나 옆으로 못 빠짐
BAR_T = 2.5                        # 빗장 두께
BAR_HW = K.FIT_D / 2 + 2.05        # 빗장 반폭(가운데 구멍 옆 살 2 넘게)
BAR_R = 9.0                        # 빗장 반길이(손가락 자리를 비우려고 짧게)
WIN_HW = BAR_HW + 0.15             # 창 반폭
WIN_Z0 = CF1 + 0.05                 # 창 바닥
WIN_Z1 = WIN_Z0 + BAR_T + 0.25     # 창 천장
BAR_Z0 = WIN_Z0 + 0.1
ROOF_T = 2.5                       # 창 지붕 두께
ROOF_HX = 5.0                      # 창 지붕 반폭(양쪽 기둥이 받치는 만큼만 — 공중에 뜬 곳 없이)
HEAD_TOP = WIN_Z1 + ROOF_T         # 캠 굴대 끝
HEAD_R = 5.4                       # 굴대 맨 끝 반지름(손가락 자리를 비우려고 비스듬히 깎음)
BAR_UP = WIN_Z1 - BAR_T - BAR_Z0   # 빗장이 천장에 닿을 때까지 앞으로 노는 양
CAM_FWD = BAR_Z0 - CF1 + BAR_UP    # 앞 캠이 빗장에 막힐 때까지 앞으로 노는 양
# 앞 지레 허브의 앞 입술
LIP_D = 6.6                        # 허브 앞 구멍(고리 바깥 지름 10 보다 좁음)
LIP_FLAT = 1.0
HUB_F2 = HUB_F1 + (BORE_D - LIP_D) / 2 * math.tan(math.radians(50.0)) + LIP_FLAT   # 앞 지레 허브의 실제 앞끝(굵은 구멍은 HUB_F1 까지, 그 앞은 50도로 좁아짐)
PAD_LV = 3.2                       # 앞 지레 판에서 캠이 지나지 않는 곳을 더 두껍게 한 양(앞으로 당기는 손을 버티게)
PAD_THIN = 1.2                     # 뒤 지레 판에서 뒤 막대가 앞을 지나는 곳을 더 두껍게 한 양(막대 판까지 0.3 남김)
COVER_T = 2.7                      # 막대 덮개 두께(뒤 막대 앞, 앞 막대 뒤)
COVER_R = 6.5
WIDE_R, WIDE_T, WIDE_H = 15.0, 2.5, 5.0     # 넓은 고리(앞 막대 앞): 반지름, 판 두께, 가운데 통까지 높이
PAD_CLR = 1.5                      # 두꺼운 곳과 캠 꼭대기가 도는 길 사이
PJ_TIP = HUB_F1 - 0.2              # 지레 굴대 끝
HUB_CB_TOP = CF0 + SOCK_D - 0.2    # 뒤 캠 반달 꼴 허브 앞끝
ROD_PIN_B0 = LB0 - 0.5             # 뒤 막대 핀 뒤끝(핀은 뒤로 뻗어 지레 판을 지남)
ROD_PIN_F1 = LF1 + 1.6             # 앞 막대 핀 앞끝(핀은 앞으로 뻗어 지레 판을 지남)
FACE = CF1
HANDLE_TIP = FACE - H_DEPTH + HANDLE_LEN
HB_D0 = FACE - H_DEPTH - HB_FLOOR  # 손잡이 돋움 뒤끝
FINGER_D, FINGER_LEN = 16.0, 15.0
HAND_N = 10.0
FILL = 0.4                         # 무게 계산에서 속이 꽉 찬 무게의 몇 배로 볼지(가장 가볍게: 채움 20퍼센트·벽 3겹)
DENS = 1.24e-3                     # 그램 / 세제곱 mm (PLA)
MU_LIST = (0.3, 0.5)
MU_LOCK = 0.77                     # 잠김 기준 마찰(이 값의 1.1배 넘게 남아야 함), 무게 되돌림도 이 값까지 봄
SK_LIMIT = 35.0
E_BAMBOO, E_PLA = 15000.0, 2000.0

P_RING0 = HUB_F2 + RING_GAP
GB_RING0 = RBK1 + RING_GAP
GF_RING0 = RFT1 + RING_GAP
SK_LEN = dict(c=45, p=65, gb=30, gf=35)

SKEWERS = [
    dict(len=HANDLE_LEN, count=1, use="손잡이(앞 캠 앞면의 구멍에 꽂아요)", at=[]),
    dict(len=SK_LEN["c"], count=1, use="캠 축 꼬치(축 빗장과 캠 굴대 속을 지나 뒤판에 꽂히고, 축 빗장을 잠가요)", at=[C_H]),
    dict(len=SK_LEN["p"], count=1, use="지레 축 꼬치(지레 굴대 속을 지나 뒤판에 꽂히고, 앞 고리를 받쳐요)", at=[P_H]),
    dict(len=SK_LEN["gb"], count=1, use="뒤 막대 안내 꼬치(받침 발, 뒤 막대의 긴 홈, 막대 덮개를 지나요)", at=[GB_H]),
    dict(len=SK_LEN["gf"], count=1, use="앞 막대 안내 꼬치(받침 발, 막대 덮개, 앞 막대의 긴 홈을 지나요)", at=[GF_H]),
]
RINGS = {2: 1, 4: 0}
BUY = []


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=128, x=0.0, y=0.0):
    return Point(x, y).buffer(r, max(8, n // 4))


def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def _sk(x, y, d0, d1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(d1 - d0, r, r, 32).translate((x, y, d0))


def _ring(x, y, d0, t=RING_T):
    g = circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y))
    return K.prism(g, d0, d0 + t)


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _rot3(m, deg, c):
    """입체를 점 c=(x, y) 둘레로 deg 도(반시계) 돌림"""
    return m.translate((-c[0], -c[1], 0.0)).rotate((0, 0, deg)).translate((c[0], c[1], 0.0))


def _rotp(p, deg, c):
    t = math.radians(deg)
    x, y = p[0] - c[0], p[1] - c[1]
    return (c[0] + x * math.cos(t) - y * math.sin(t), c[1] + x * math.sin(t) + y * math.cos(t))


def _tilt(m, cx, cy, cd, ax_deg, th_deg):
    """입체 m 을 점 (cx, cy, cd) 를 지나고 xy 평면에서 ax_deg 방향인 축 둘레로 th_deg 만큼 기울임"""
    t = m.translate((-cx, -cy, -cd)).rotate((0, 0, -ax_deg)).rotate((th_deg, 0, 0)).rotate((0, 0, ax_deg))
    return t.translate((cx, cy, cd))


# ═════════════════ 캠 윤곽과 지레 각(실제 윤곽을 움직여 잼) ═════════════════
def lobe_r(phi):
    p = math.atan2(math.sin(phi), math.cos(phi))
    if abs(p) >= HALFW:
        return RBASE
    return RBASE + LIFT * math.cos(math.pi * p / (2 * HALFW)) ** 2


def lobe_plan(n=360):
    pts = [(lobe_r(2 * math.pi * i / n) * math.cos(2 * math.pi * i / n), lobe_r(2 * math.pi * i / n) * math.sin(2 * math.pi * i / n)) for i in range(n)]
    return Polygon(pts)


LOBE = lobe_plan()


def cam_at(nose_deg, poly=None):
    g = LOBE if poly is None else poly
    return affinity.translate(affinity.rotate(g, nose_deg, origin=(0, 0)), *C)


def stud_center(alpha_deg):
    t = math.radians(alpha_deg)
    return (P[0] + L_LEV * math.cos(t), P[1] + L_LEV * math.sin(t))


def stud_gap(cam, alpha_deg):
    """지레 각 alpha 에서 기둥(굴림 바퀴)과 캠 테 사이 틈(음수 = 파고듦)"""
    c = Point(*stud_center(alpha_deg))
    return -RR if cam.contains(c) else cam.distance(c) - RR


def alpha_touch(cam):
    """캠 윤곽 cam(조립 좌표)에 기둥이 꼭 닿는 지레 각(도) — 이분법 40번"""
    a0 = math.degrees(math.atan2(C[1] - P[1], C[0] - P[0]))
    lo, hi = a0, a0 + 40.0
    for _ in range(40):
        mid = (lo + hi) / 2
        if stud_gap(cam, mid) < 0:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


@lru_cache(None)
def alpha_ideal(nose_deg):
    """캠 윤곽(수식으로 만든 다각형)의 지레 각 표 — nose_deg 는 정수 도"""
    return alpha_touch(cam_at(float(nose_deg)))


def alpha_of(nose_deg):
    """꼭대기 방향 nose_deg(도, 실수)일 때 지레 각(도) — 1도 표를 보간"""
    u = nose_deg % 360.0
    i0 = int(math.floor(u))
    f = u - i0
    a = alpha_ideal(i0 % 360)
    b = alpha_ideal((i0 + 1) % 360)
    return a + (b - a) * f


def model_follower_gap(nose, alpha):
    """원본 키트(followerGap)와 같은 식: 바퀴 중심 → 테 위 240점 최소 거리(모델 단위가 아니라 mm)"""
    t = math.radians(alpha)
    cx = P[0] + L_LEV * math.cos(t) - C[0]
    cy = P[1] + L_LEV * math.sin(t) - C[1]
    d = math.hypot(cx, cy)
    psi = math.atan2(cy, cx)
    if d < lobe_r(psi - nose):
        return -RR
    best = 1e9
    for i in range(241):
        a = psi - 1.1 + 2.2 * i / 240
        r = lobe_r(a - nose)
        best = min(best, math.hypot(cx - r * math.cos(a), cy - r * math.sin(a)))
    return best - RR


def model_alpha(nose_deg):
    """원본 식(followerAngle, 이분법 44번)으로 푼 지레 각(도) — 원본과 맞는지 견주는 기준"""
    nose = math.radians(nose_deg)
    lo = math.atan2(C[1] - P[1], C[0] - P[0])
    hi = lo + 0.7
    for _ in range(44):
        mid = (lo + hi) / 2
        if model_follower_gap(nose, math.degrees(mid)) < 0:
            lo = mid
        else:
            hi = mid
    return math.degrees((lo + hi) / 2)


def noses(a_deg):
    """캠 축이 판화 자세에서 a_deg 도(반시계) 돈 때 뒤·앞 캠의 꼭대기 방향"""
    return NOSE_B0 + a_deg, NOSE_F0 + a_deg


def alphas(a_deg):
    nb, nf = noses(a_deg)
    return alpha_of(nb), alpha_of(nf)


def pin_xy(alpha_deg, d):
    t = math.radians(alpha_deg)
    return (P[0] + d * math.cos(t), P[1] + d * math.sin(t))




# ═════════════════ 입체 ═════════════════
def d_plan(r, df, ang):
    """반달 꼴: 반지름 r 원을 중심에서 df 떨어진 곳에서 한쪽만 자름(납작면의 바깥 방향이 ang 도)"""
    g = circ(r, 128).intersection(box(-r - 1.0, -r - 1.0, df, r + 1.0))
    return affinity.rotate(g, ang, origin=(0, 0))


def base_plan():
    """뒤판에 붙는 띠: 지레 굴대·캠 굴대 발 + 두 안내 꼬치 자리의 작은 발(안내 꼬치 둘도 받침을 뒤판에 붙잡음)"""
    strip = LineString([P, (P[0], SY), (C[0], SY), C]).buffer(5.0, 16)
    strip = strip.union(LineString([(P[0], SY), (P[0], SY_LOW), (C[0], SY_LOW), (C[0], SY)]).buffer(5.0, 16))
    legs =LineString([GB, (GB[0], SY)]).buffer(5.0, 16).union(LineString([GF, (GF[0], SY)]).buffer(5.0, 16))
    g = unary_union([circ(12.0, 96, *P), circ(12.0, 96, *C), strip, legs, circ(GUIDE_PAD_R, 64, *GB), circ(GUIDE_PAD_R, 64, *GF)])
    for h in (P, C, GB, GF):
        g = g.difference(K.fit_hole(*h))
    return g


@lru_cache(None)
def axle_c():
    """캠 굴대(원점 = 축, 꼬치 구멍은 base_solid 에서 한 번에 뚫음): 끝에 빗장이 가로(x)로 지나는 창. 창 천장은 다리처럼 걸쳐 뽑히게 세 층으로 좁힘(긴 홈 0.25, 네모 0.25, 둥근 구멍)"""
    fh = K.FIT_D / 2 + 0.03                                   # 둥근 구멍보다 조금 넓게(면이 겹쳐 STL 에 틈이 생기지 않게)
    m = mf.Manifold.cylinder(HEAD_TOP - 1.6 - PAD_T + 0.01, JD / 2, JD / 2, 96).translate((0.0, 0.0, PAD_T - 0.01))
    m = m + mf.Manifold.cylinder(1.6, JD / 2, HEAD_R, 96).translate((0.0, 0.0, HEAD_TOP - 1.6))
    m = m - _box3(-9.0, 9.0, -WIN_HW, WIN_HW, WIN_Z0, WIN_Z1)
    m = m - _box3(-fh, fh, -WIN_HW + 0.02, WIN_HW - 0.02, WIN_Z1 - 0.01, WIN_Z1 + 0.25) - _box3(-fh, fh, -fh, fh, WIN_Z1 + 0.24, WIN_Z1 + 0.5)
    for sg in (1, -1):
        x0, x1 = sorted((sg * ROOF_HX, sg * 9.0))
        m = m - _box3(x0, x1, -9.0, 9.0, WIN_Z1 - 0.01, HEAD_TOP + 1.0)
    return m


def bar_plan():
    """축 빗장 평면(원점 = 축, 길이가 x): 양 끝이 둥근 납작한 막대, 가운데에 캠 축 꼬치 구멍"""
    return circ(BAR_R, 128).intersection(box(-20.0, -BAR_HW, 20.0, BAR_HW)).difference(K.fit_hole())


@lru_cache(None)
def bar_solid():
    return K.prism(bar_plan(), BAR_Z0, BAR_Z0 + BAR_T).translate((C[0], C[1], 0.0))


def bar_print():
    return _flat_down(bar_solid())


@lru_cache(None)
def base_solid():
    cj = axle_c().translate((C[0], C[1], 0.0))
    col = K.prism(circ(COLLAR_R, 96, *C), PAD_T - 0.01, COLLAR_TOP)
    pj = K.prism(circ(JD / 2, 96, *P).difference(K.fit_hole(*P)), PAD_T - 0.01, PJ_TIP)
    return K.prism(base_plan().union(circ(5.0, 64, *C)), 0.0, PAD_T) + cj + col + pj - K.prism(K.fit_hole(*C), -1.0, HEAD_TOP + 1.0)


def base_print():
    return base_solid()


def bore0():
    return circ(BORE_D / 2, 96)


# ── 캠 ──
@lru_cache(None)
def cam_b_local():
    """뒤 캠(원점 = 캠 축, +x 가 꼭대기): 달걀 판 + 앞으로 뻗은 반달 꼴 허브"""
    plate = K.prism(LOBE.difference(bore0()), CB0, CB1)
    hub = K.prism(d_plan(HUB_R, FLAT_DF, KB).difference(bore0()), CB1 - 0.01, HUB_CB_TOP)
    return plate + hub


@lru_cache(None)
def cam_f_local():
    """앞 캠(원점 = 축): 달걀 판 + 판 뒤로 나온 손잡이 돋움(구멍 깊이 H_DEPTH) + 뒤쪽 반달 꼴 홈"""
    body = K.prism(LOBE, CF0, CF1) + K.prism(circ(HB_R, 64, HR, 0.0), HB_D0, CF0 + 0.01)
    sock = K.prism(d_plan(HUB_R + 0.2, FLAT_DF + 0.2, KF), CF0 - 0.1, CF0 + SOCK_D)
    bore = K.prism(bore0(), CF0 - 0.1, CF1 + 0.1)
    hole = K.prism(K.fit_hole(HR, 0.0), CF1 - H_DEPTH, CF1 + 0.1)
    return body - sock - bore - hole


def cam_b_solid(a_deg, ox=0.0, oy=0.0):
    return cam_b_local().rotate((0, 0, NOSE_B0 + a_deg)).translate((C[0] + ox, C[1] + oy, 0.0))


def cam_f_solid(a_deg, ox=0.0, oy=0.0):
    return cam_f_local().rotate((0, 0, NOSE_F0 + a_deg)).translate((C[0] + ox, C[1] + oy, 0.0))


def _flat_down(m):
    return m.translate((0.0, 0.0, -m.bounding_box()[2]))


def cam_b_print():
    return _flat_down(cam_b_local())


def cam_f_print():
    return _flat_down(cam_f_local().rotate((180.0, 0.0, 0.0)))


def handle_xy(a_deg):
    return _rotp((C[0] + HR, C[1]), NOSE_F0 + a_deg, C)


def handle_solid(a_deg):
    x, y = handle_xy(a_deg)
    return _sk(x, y, FACE - H_DEPTH, FACE - H_DEPTH + HANDLE_LEN)


# ── 지레(받침점 P 에서 +x 쪽으로 뻗은 쉬는 자세로 만들고 알파만큼 돌림) ──
RC0 = (P[0] + L_LEV, P[1])         # 지레 각 0도일 때 기둥 중심


def bar_width(s, low=False):
    """받침점에서 s 만큼 떨어진 곳의 지레 막대 폭: 허브 근처 2 HUB_R, 핀 둘레 BAR_W, 기둥 쪽 BAR_END.
    아래 가장자리(low)는 BAR_T0~BAR_T1 에서 빨리 좁아져 앞 캠 손잡이 돋움을 비키고, 위 가장자리는 88~104 에서 천천히 좁아져 굽힘을 받음"""
    if s <= 20.0:
        return 2 * HUB_R
    if s <= 50.0:
        return 2 * HUB_R + (BAR_W - 2 * HUB_R) * (s - 20.0) / 30.0
    t0, t1, w1 = (BAR_T0, BAR_T1, BAR_END) if low else (88.0, 104.0, BAR_END_UP)
    if s <= t0:
        return BAR_W
    if s <= t1:
        return BAR_W + (w1 - BAR_W) * (s - t0) / (t1 - t0)
    return w1


def bar_polygon():
    xs = [float(i) for i in range(0, int(L_LEV) + 1, 2)] + [L_LEV]
    up = [(P[0] + x, P[1] + bar_width(x) / 2) for x in xs]
    dn = [(P[0] + x, P[1] - bar_width(x, True) / 2) for x in reversed(xs)]
    return Polygon(up + dn)


def lever_plan(d_pin):
    g = unary_union([bar_polygon(), circ(HUB_R, 96, *P), circ(RR, 96, *RC0)])
    return g.difference(circ(BORE_D / 2, 96, *P)).difference(circ(PINHOLE_D / 2, 64, P[0] + d_pin, P[1]))


@lru_cache(None)
def lever_b_ref():
    m = K.prism(lever_plan(PIN_B).union(circ(HUB_R - 1.0, 96, *P)), LB0, LB1) + K.prism(circ(HUB_R, 96, *P), LB1 - 0.01, HUB_B1)
    m = m + K.prism(circ(RR, 96, *RC0), LB1 - 0.01, POST_B1) + pads_b_ref()
    return m - K.prism(circ(BORE_D / 2, 96, *P), LB0 - 1.0, HUB_B1 + 1.0)


@lru_cache(None)
def pad_plan(d_pin=PIN_F):
    """지레 판을 더 두껍게 한 곳(지레 각 0도 자세): 지레가 흔들리는 내내 캠 꼭대기가 도는 원(+ PAD_CLR) 밖에 남는 곳만"""
    lo, hi = -0.3, 10.8
    sweep = unary_union([circ(CAM_R + PAD_CLR, 128, *_rotp(C, -(lo + (hi - lo) * k / 24.0), P)) for k in range(25)])
    g = lever_plan(d_pin).union(circ(BORE_D / 2 + 0.5, 96, *P)).buffer(-0.3).intersection(box(P[0] - 20.0, P[1] - 30.0, P[0] + 92.0, P[1] + 30.0)).difference(sweep)
    return max(_slices(g.buffer(-1.0).buffer(0.99).simplify(0.01)), key=lambda q: q.area)


@lru_cache(None)
def rod_zone_b():
    """뒤 막대가 지레에서 볼 때 지나는 곳(지레 각 0도 자세로 돌려 모음, 여유 1 mm)"""
    lo, hi = alpha_range()
    out = []
    for k in range(13):
        al = lo + (hi - lo) * k / 12.0
        e, th = rod_pose(PIN_B, GB, al)
        g = LineString([(0.0, 0.0), (0.0, -(ROD_B - ROD_W / 2))]).buffer(ROD_W / 2 + 1.0, 32)
        out.append(affinity.rotate(affinity.translate(affinity.rotate(g, th, origin=(0, 0)), e[0], e[1]), -al, origin=P))
    return unary_union(out)


@lru_cache(None)
def pads_b_ref():
    """뒤 지레의 두껍게 한 곳: 캠이 지나지 않는 곳 전체를 PAD_THIN, 그 가운데 뒤 막대도 지나지 않는 곳은 PAD_LV"""
    full = pad_plan(PIN_B)
    high = full.buffer(-0.2).difference(rod_zone_b()).buffer(-1.0).buffer(0.99).simplify(0.01)
    return K.prism(full, LB1 - 0.01, LB1 + PAD_THIN) + K.prism(high, LB1 - 0.01, LB1 + PAD_LV)


@lru_cache(None)
def lever_f_ref():
    # 굴대 구멍은 회전체 하나로 파냄(굵은 구멍, 50도 비탈, 좁은 앞 구멍) — 겹친 면이 남아 STL 에 틈이 생기지 않게
    hub = K.prism(circ(HUB_R, 96, *P), LF1 - 0.01, HUB_F2) + K.prism(pad_plan(), LF1 - 0.01, LF1 + PAD_LV)
    rb, rl, zc = BORE_D / 2, LIP_D / 2, HUB_F2 - LIP_FLAT
    bore = mf.Manifold.revolve(mf.CrossSection([[(0.0, LF0 - 1.0), (rb, LF0 - 1.0), (rb, HUB_F1), (rl, zc), (rl, HUB_F2 + 1.0), (0.0, HUB_F2 + 1.0)]]), 96)
    hub = hub + K.prism(lever_plan(PIN_F).union(circ(HUB_R - 1.0, 96, *P)), LF0, LF1) - bore.translate((P[0], P[1], 0.0))
    post = K.prism(circ(RR, 96, *RC0), LF1 - 0.01, POST_F1)
    return hub + post


def lever_b_solid(alpha_deg):
    return _rot3(lever_b_ref(), alpha_deg, P)


def lever_f_solid(alpha_deg):
    return _rot3(lever_f_ref(), alpha_deg, P)


def lever_b_print():
    return _flat_down(lever_b_ref())


def lever_f_print():
    return _flat_down(lever_f_ref())


# ── 막대 ──
@lru_cache(None)
def alpha_range():
    al = [alpha_ideal(i) for i in range(360)]
    return min(al), max(al)


def eye_dist_range(d, g):
    lo, hi = alpha_range()
    ds = [math.dist(pin_xy(lo + (hi - lo) * k / 40.0, d), g) for k in range(41)]
    return min(ds), max(ds)


def slot_span(d, g):
    a, b = eye_dist_range(d, g)
    return a - SLOT_M, b + SLOT_M


def rod_plan(d, g, length):
    """막대 판(눈 중심이 원점, 아래로 늘어짐). 긴 홈은 안내 꼬치가 지남"""
    body = LineString([(0.0, 0.0), (0.0, -(length - ROD_W / 2))]).buffer(ROD_W / 2, 32)
    s0, s1 = slot_span(d, g)
    slot = LineString([(0.0, -s0), (0.0, -s1)]).buffer(SLOT_W / 2, 24)
    return body.difference(slot)


@lru_cache(None)
def rod_b_local():
    pin = K.prism(circ(PIN_D / 2, 64), ROD_PIN_B0, RBK0 + 0.01)
    return K.prism(rod_plan(PIN_B, GB, ROD_B), RBK0, RBK1) + pin


@lru_cache(None)
def rod_f_local():
    pin = K.prism(circ(PIN_D / 2, 64), RFT1 - 0.01, ROD_PIN_F1)
    return K.prism(rod_plan(PIN_F, GF, ROD_F), RFT0, RFT1) + pin


def rod_pose(d, g, alpha_deg):
    """막대 눈 위치 e 와 막대가 안내 꼬치 g 를 향해 늘어지는 각(도)"""
    e = pin_xy(alpha_deg, d)
    return e, math.degrees(math.atan2(g[1] - e[1], g[0] - e[0])) + 90.0


@lru_cache(None)
def rod_tilt_range():
    """한 바퀴 동안 막대가 세로에서 기우는 각(도, 크기)의 가장 작은·큰 값: {뒤/앞: (작은, 큰)}"""
    out = {}
    for who, d, g, k in (("뒤", PIN_B, GB, 0), ("앞", PIN_F, GF, 1)):
        th = [abs(rod_pose(d, g, alphas(2.0 * i)[k])[1]) for i in range(180)]
        out[who] = (min(th), max(th))
    return out


def rod_b_solid(alpha_deg, dx=0.0, dy=0.0):
    e, th = rod_pose(PIN_B, GB, alpha_deg)
    return rod_b_local().rotate((0, 0, th)).translate((e[0] + dx, e[1] + dy, 0.0))


def rod_f_solid(alpha_deg, dx=0.0, dy=0.0):
    e, th = rod_pose(PIN_F, GF, alpha_deg)
    return rod_f_local().rotate((0, 0, th)).translate((e[0] + dx, e[1] + dy, 0.0))


def rod_b_print():
    return _flat_down(rod_b_local().rotate((180.0, 0.0, 0.0)))


def rod_f_print():
    return _flat_down(rod_f_local())


# ── 꼬치·고리·무대 ──
def c_skewer():
    return _sk(C[0], C[1], -SK_BACK, SK_LEN["c"] - SK_BACK)


def p_skewer():
    return _sk(P[0], P[1], -SK_BACK, SK_LEN["p"] - SK_BACK)


def gb_skewer():
    return _sk(GB[0], GB[1], -SK_BACK, SK_LEN["gb"] - SK_BACK)


def gf_skewer():
    return _sk(GF[0], GF[1], -SK_BACK, SK_LEN["gf"] - SK_BACK)


def p_ring():
    return _ring(P[0], P[1], P_RING0)


def cover_plan():
    """막대 덮개 평면: 두 안내 꼬치에 걸치는 양 끝이 둥근 판"""
    return LineString([GB, GF]).buffer(COVER_R, 32).difference(K.fit_hole(*GB)).difference(K.fit_hole(*GF))


@lru_cache(None)
def cover_solid():
    return K.prism(cover_plan(), GB_RING0, GB_RING0 + COVER_T)


@lru_cache(None)
def wide_ring():
    """앞 막대를 막는 넓은 고리: 넓은 판 + 가운데 통(꼬치를 길게 물어 비스듬히 밀려도 버팀)"""
    m = K.prism(circ(WIDE_R, 128, *GF), GF_RING0, GF_RING0 + WIDE_T) + K.prism(circ(5.0, 96, *GF), GF_RING0 + WIDE_T - 0.01, GF_RING0 + WIDE_H)
    return m - K.prism(K.fit_hole(*GF), GF_RING0 - 1.0, GF_RING0 + WIDE_H + 1.0)


def cover_print():
    return _flat_down(cover_solid())


def wide_print():
    return _flat_down(wide_ring())


def board_slab():
    return _box3(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def statics():
    return {"뒤판": board_slab(), "바닥판": base_slab(), "받침": base_solid(), "캠 축 꼬치": c_skewer(), "지레 축 꼬치": p_skewer(),
            "뒤 안내 꼬치": gb_skewer(), "앞 안내 꼬치": gf_skewer(), "축 빗장": bar_solid(), "지레 앞 고리": p_ring(),
            "막대 덮개": cover_solid(), "넓은 고리": wide_ring()}


def dynamics(a_deg):
    """캠 축이 a_deg 돈 때 움직이는 부품 전부(지레 각은 실제 윤곽으로 푼 값)"""
    ab, af = alphas(a_deg)
    return {"뒤 캠": cam_b_solid(a_deg), "앞 캠": cam_f_solid(a_deg), "손잡이 꼬치": handle_solid(a_deg),
            "뒤 지레": lever_b_solid(ab), "앞 지레": lever_f_solid(af), "뒤 막대": rod_b_solid(ab), "앞 막대": rod_f_solid(af)}


PARTS = [
    dict(file="149-base.stl", label="받침(뒤판에 붙는 띠 + 캠 굴대 + 지레 굴대, 한 몸)", count=1, make=base_print,
         pose="뒤판에 닿는 평평한 면을 바닥에 놓고 굴대 둘이 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="149-cam-back.stl", label="뒤 캠(달걀 꼴 판 + 반달 꼴 허브, 한 몸)", count=1, make=cam_b_print,
         pose="달걀 판을 바닥에 놓고 허브가 위로 오게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="149-cam-front.stl", label="앞 캠(두꺼운 달걀 판 + 반달 꼴 홈 + 손잡이 구멍)", count=1, make=cam_f_print,
         pose="앞면(손잡이 구멍이 난 면)을 바닥에 놓고 반달 꼴 홈이 위로 오게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="149-bar.stl", label="축 빗장(캠 굴대 끝을 가로질러 앞 캠을 막는 납작한 막대)", count=1, make=bar_print,
         pose="납작하게 놓고 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="149-rod-cover.stl", label="막대 덮개(구멍 둘이 난 판, 뒤 막대가 앞으로 못 나오게 막아요)", count=1, make=cover_print,
         pose="납작하게 놓고 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="149-bigring.stl", label="넓은 고리(앞 막대가 앞으로 못 나오게 막아요)", count=1, make=wide_print,
         pose="넓은 면을 바닥에 놓고 가운데 통이 위로 오게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="149-lever-back.stl", label="뒤 지레(긴 막대 + 굴대 허브 + 캠에 닿는 기둥, 한 몸)", count=1, make=lever_b_print,
         pose="판의 뒷면을 바닥에 놓고 허브·기둥이 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="149-lever-front.stl", label="앞 지레(긴 막대 + 굴대 허브 + 캠에 닿는 기둥, 한 몸)", count=1, make=lever_f_print,
         pose="판의 뒷면을 바닥에 놓고 허브·기둥이 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="149-rod-back.stl", label="뒤 막대(긴 홈이 난 판 + 핀, 한 몸)", count=1, make=rod_b_print,
         pose="판을 눕히고 핀이 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="149-rod-front.stl", label="앞 막대(긴 홈이 난 판 + 핀, 한 몸)", count=1, make=rod_f_print,
         pose="판을 눕히고 핀이 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
]


# ═════════════════ 실제 입체에서 재기 ═════════════════
def _slice_c(m, z):
    """z 높이로 자른 단면의 무게중심(x, y)과 넓이"""
    g = unary_union(_slices(K.D.man_slice(m, z)))
    return (g.centroid.x, g.centroid.y), g.area


def post_piece(lever_solid, post_end):
    """지레 입체를 기둥 높이에서 잘라, 받침점에서 가장 먼 조각(기둥)의 (중심, 넓이)"""
    parts = _slices(K.D.man_slice(lever_solid, post_end - 0.5))
    g = max(parts, key=lambda q: math.dist((q.centroid.x, q.centroid.y), P))
    return (g.centroid.x, g.centroid.y), g.area


def post_center(lever_solid, post_end):
    return post_piece(lever_solid, post_end)[0]


def lever_angle_solid(lever_solid, post_end):
    c = post_center(lever_solid, post_end)
    return math.degrees(math.atan2(c[1] - P[1], c[0] - P[0]))


def pin_center_solid(rod_solid, z):
    return _slice_c(rod_solid, z)[0]


def cam_radial(cam_solid, z):
    """캠 입체의 단면에서 축 C 기준 가장 가까운·먼 거리와 가장 먼 점의 방향(도)"""
    g = unary_union(_slices(K.D.man_slice(cam_solid, z)))
    pts = [(x - C[0], y - C[1]) for x, y in g.exterior.coords]
    rad = [math.hypot(*p) for p in pts]
    k = int(np.argmax(rad))
    return min(rad), max(rad), math.degrees(math.atan2(pts[k][1], pts[k][0])), g


def solid_curves(step=5.0):
    """캠 축이 판화 자세에서 a 도 돈 때(반시계)마다 실제 입체로 잰 지레 각 둘과 막대 핀 높이 둘, 막대 핀 가로 자리"""
    rows = []
    zb = (ROD_PIN_B0 + RBK0) / 2
    zf = (RFT1 + ROD_PIN_F1) / 2
    for k in range(int(360 / step)):
        a = k * step
        ab, af = alphas(a)
        lb, lf = lever_b_solid(ab), lever_f_solid(af)
        pb = pin_center_solid(rod_b_solid(ab), zb)
        pf = pin_center_solid(rod_f_solid(af), zf)
        rows.append((a, lever_angle_solid(lb, POST_B1), lever_angle_solid(lf, POST_F1), pb, pf))
    return rows


@lru_cache(None)
def curves():
    return solid_curves(5.0)


def model_curves(step=5.0):
    """원본 식(model_alpha)으로 푼 지레 각 둘과 핀 높이 둘"""
    out = []
    for k in range(int(360 / step)):
        a = k * step
        nb, nf = noses(a)
        ab, af = model_alpha(nb), model_alpha(nf)
        out.append((a, ab, af, pin_xy(ab, PIN_B), pin_xy(af, PIN_F)))
    return out


def stroke_stats():
    cv = curves()
    yb = [r[3][1] for r in cv]
    yf = [r[4][1] for r in cv]
    xb = [r[3][0] for r in cv]
    xf = [r[4][0] for r in cv]
    return dict(yb=(min(yb), max(yb)), yf=(min(yf), max(yf)), sb=max(yb) - min(yb), sf=max(yf) - min(yf),
                xb=(min(xb), max(xb)), xf=(min(xf), max(xf)))


# ═════════════════ 힘: 압력각·무게·잠김·손 10 뉴턴 ═════════════════
def _unit(v):
    n = math.hypot(v[0], v[1])
    return (v[0] / n, v[1] / n)


def contact_at(cam_poly, alpha_deg):
    """기둥이 캠 테에 닿는 곳: 단위 법선 n(캠 → 기둥), 접선 t, 접점, 압력각(도: n 과 기둥이 움직이는 쪽 사이)"""
    c = stud_center(alpha_deg)
    cp = nearest_points(cam_poly.exterior, Point(*c))[0]
    cp = (cp.x, cp.y)
    n = _unit((c[0] - cp[0], c[1] - cp[1]))
    v = _unit((-(c[1] - P[1]), c[0] - P[0]))
    cg = max(-1.0, min(1.0, n[0] * v[0] + n[1] * v[1]))
    return n, (-n[1], n[0]), cp, math.degrees(math.acos(cg)), v


def contact_table(step=2.0):
    """한 바퀴 두 캠의 접촉: [(a, 캠, 압력각, n, t, cp, alpha)]"""
    out = []
    for k in range(int(360 / step)):
        a = k * step
        for who, nose, alpha in (("뒤", NOSE_B0 + a, alphas(a)[0]), ("앞", NOSE_F0 + a, alphas(a)[1])):
            n, t, cp, gam, v = contact_at(cam_at(nose), alpha)
            out.append((a, who, gam, n, t, cp, alpha, v))
    return out


def _cross(a, b):
    return float(a[0] * b[1] - a[1] * b[0])


def _bisect_mu(fn, lo=0.05, hi=8.0):
    """fn(mu) 가 1 이상이 되는 가장 작은 마찰 계수(잠기기 시작하는 값)"""
    if fn(hi) < 1.0:
        return hi
    for _ in range(40):
        mid = (lo + hi) / 2
        if fn(mid) >= 1.0:
            hi = mid
        else:
            lo = mid
    return hi


def rod_lock_ratio(mu, r_pin, a, y_contact, w, v, s):
    """핀에 매달린 막대가 안내 꼬치 한쪽 벽에 닿을 때, 벽 마찰 ÷ 막대를 미는 힘(1 이상이면 잠김).
    핀 마찰 돌림힘 s·mu·r_pin·|P| 와 벽 접촉(옆 힘 n, 마찰 mu·n)의 돌림힘 균형(n137 과 같은 식: 근이 없으면 잠기지 않음)"""
    k = y_contact - v * mu * a
    c = mu * r_pin
    if c > 0.0 and s * (-w * k) <= 0.0:
        return None
    denom = k * k - c * c
    if denom <= 0.0:
        return math.inf
    return mu * (c / math.sqrt(denom))


def rod_lock_scan(mu, which):
    """한 바퀴 내내(눈~안내 꼬치 거리의 가장 짧을 때·긴 때), 꼬치 위·아래 끝, 두 쪽 벽, 오르내림, 핀 마찰 두 방향"""
    d, g = (PIN_B, GB) if which == "뒤" else (PIN_F, GF)
    smin, smax = eye_dist_range(d, g)
    a = SLOT_W / 2
    best = 0.0
    for s0 in (smin, smax):
        for yg in (s0 - K.SKEWER_D / 2, s0 + K.SKEWER_D / 2):
            for w in (1, -1):
                for v in (1, -1):
                    for sg in (1, -1):
                        q = rod_lock_ratio(mu, PIN_D / 2, a, yg, w, v, sg)
                        if q is not None:
                            best = max(best, q)
    return best


def lever_cam_lock_mu():
    """지레가 캠 위에서 마찰로 끼이기 시작하는 마찰 계수 = 1 ÷ tan(가장 큰 압력각), 두 캠 한 바퀴 2도마다 실제 윤곽으로"""
    gmax = max(r[2] for r in contact_table(2.0))
    return 1.0 / math.tan(math.radians(gmax)), gmax


def _lever_drive(mu, n, t, cp, s):
    """캠이 기둥을 미는 힘 방향 n + s·mu·t 가 지레를 들어 올리는 돌림힘 − 지레 굴대 마찰 돌림힘(미는 힘 1 뉴턴당, 뉴턴밀리미터). 0 이하면 잠김"""
    F = (n[0] + s * mu * t[0], n[1] + s * mu * t[1])
    return _cross((cp[0] - P[0], cp[1] - P[1]), F) - mu * (JD / 2) * math.hypot(*F)


@lru_cache(None)
def lever_lock_scan(step=0.5):
    """지레가 오르는 모든 자세(두 캠, 앞으로·거꾸로 돌림, 0.5도마다)에서 잠기기 시작하는 마찰 계수.
    캠–기둥 미끄럼 마찰(방향은 캠 면이 기둥에 대해 미끄러지는 쪽)과 지레 굴대 마찰을 같은 마찰 계수로 넣음. 캠 굴대 마찰은 손 돌림힘만 늘리고 잠그지 않으며,
    막대 핀·안내 마찰은 무게만큼이라 미는 힘에 비례하지 않음(막대 스스로의 끼임은 rod_lock_scan 이 따로 봄). 돌려주는 것: (가장 작은 값, 캠, 캠 각, 방향, 압력각)"""
    best = (9e9, "", 0.0, 0, 0.0)
    for k in range(int(360 / step)):
        a = k * step
        for who, nose0 in (("뒤", NOSE_B0), ("앞", NOSE_F0)):
            nose = nose0 + a
            al = alpha_of(nose)
            rate = (alpha_of(nose + 0.25) - alpha_of(nose - 0.25)) / 0.5
            n, t, cp, gam, _ = contact_at(cam_at(nose), al)
            for dr in (1, -1):
                if rate * dr <= 0.01:
                    continue
                vc = (-dr * (cp[1] - C[1]), dr * (cp[0] - C[0]))
                w = math.radians(rate * dr)
                vp = (-w * (cp[1] - P[1]), w * (cp[0] - P[0]))
                s = 1.0 if (vc[0] - vp[0]) * t[0] + (vc[1] - vp[1]) * t[1] > 0 else -1.0
                if _lever_drive(8.0, n, t, cp, s) > 0:
                    mu = 8.0
                else:
                    lo, hi = 0.0, 8.0
                    for _ in range(40):
                        mid = (lo + hi) / 2
                        if _lever_drive(mid, n, t, cp, s) > 0:
                            lo = mid
                        else:
                            hi = mid
                    mu = lo
                if mu < best[0]:
                    best = (mu, who, a, dr, gam)
    return best


@lru_cache(None)
def mass_data():
    """부품 입체에서 잰 질량(꽉 찬 무게의 FILL 배, 그램)과 무게중심"""
    import trimesh  # noqa: F401
    out = {}
    for nm, m in (("뒤 지레", lever_b_ref()), ("앞 지레", lever_f_ref()), ("뒤 막대", rod_b_local()), ("앞 막대", rod_f_local())):
        tm = K.to_mesh(m)
        out[nm] = (abs(tm.volume) * DENS * FILL, tuple(tm.center_mass))
    return out


def weight_margin(mu=0.5):
    """무게로 내려오는 힘 ÷ 마찰(굴대·핀·안내): 지레 + 매달린 막대의 무게 돌림힘 ÷ (굴대 마찰 + 핀 마찰 + 안내 꼬치 마찰) 를 지레 각 전 범위에서.
    돌려주는 것: {뒤/앞: (여유 배수, 무게 돌림힘 N·mm, 마찰 돌림힘 N·mm, 질량 지레 g, 질량 막대 g)}"""
    md = mass_data()
    g = 9.81e-3
    lo, hi = alpha_range()
    out = {}
    for who, d_pin, gd, ln, rn in (("뒤", PIN_B, GB, "뒤 지레", "뒤 막대"), ("앞", PIN_F, GF, "앞 지레", "앞 막대")):
        ml, cl = md[ln]
        mr, _ = md[rn]
        xl = cl[0] - P[0]
        worst = (1e18, 0.0, 0.0)
        for k in range(21):
            al = math.radians(lo + (hi - lo) * k / 20.0)
            tg = g * (ml * xl + mr * d_pin) * math.cos(al)
            smin, _ = eye_dist_range(d_pin, gd)
            beta = math.atan2(abs(pin_xy(math.degrees(al), d_pin)[0] - gd[0]), smin)
            n_wall = g * mr * (ROD_B if who == "뒤" else ROD_F) * math.sin(beta) / (2.0 * smin)
            tf = mu * (g * (ml + mr)) * (JD / 2) + mu * g * mr * (PIN_D / 2) + mu * n_wall * d_pin
            if tg / tf < worst[0]:
                worst = (tg / tf, tg, tf)
        out[who] = (worst[0], worst[1], worst[2], md[ln][0], md[rn][0])
    return out


@lru_cache(None)
def lever_inertia(who):
    """받침점 둘레 관성 모멘트(그램 제곱밀리미터): 지레 입체(꽉 찬 무게의 FILL 배) + 매달린 막대(핀 자리에 몰린 질량으로)"""
    m = lever_b_ref() if who == "뒤" else lever_f_ref()
    tm = K.to_mesh(m)
    k = DENS * FILL
    cx, cy = tm.center_mass[0], tm.center_mass[1]
    i_l = float(tm.moment_inertia[2][2]) * k + abs(tm.volume) * k * ((cx - P[0]) ** 2 + (cy - P[1]) ** 2)
    mr = mass_data()["뒤 막대" if who == "뒤" else "앞 막대"][0]
    return i_l + mr * (PIN_B if who == "뒤" else PIN_F) ** 2


def follow_limit_rps(alpha_deg_of, accel_avail, margin=5.0, step_deg=1.0):
    """Return (max cam speed in rev/s, theta_deg) at the peak downward lever demand."""
    h_deg = 2.0 * step_deg
    h2 = math.radians(h_deg) ** 2
    q, theta_worst = math.inf, 0.0
    for i in range(int(360.0 / step_deg + 1e-9)):
        theta = i * step_deg
        a2 = (math.radians(alpha_deg_of(theta + h_deg)) - 2.0 * math.radians(alpha_deg_of(theta)) + math.radians(alpha_deg_of(theta - h_deg))) / h2
        if a2 < q:
            q, theta_worst = a2, theta
    if q >= 0.0:
        return (math.inf, theta_worst)
    omega = math.sqrt(accel_avail / margin / (-q))
    return (omega / (2.0 * math.pi), theta_worst)


def follow_report(mu=0.5):
    """손으로 빨리 돌릴 때 지레가 캠을 따라 내려올 수 있는 빠르기: 무게가 주는 가장 작은 아래쪽 각가속도(무게 돌림힘 − 마찰 돌림힘, 나누기 관성)로,
    캠 윤곽이 요구하는 각가속도가 그 5분의 1 이 되는 빠르기와 1 배(뜨기 시작)인 빠르기(1초에 몇 바퀴)"""
    wm = weight_margin(mu)
    out = {}
    for who in ("뒤", "앞"):
        acc = (wm[who][1] - wm[who][2]) / lever_inertia(who) * 1e6
        r5, th = follow_limit_rps(alpha_of, acc, 5.0)
        r1, _ = follow_limit_rps(alpha_of, acc, 1.0)
        out[who] = (r5, r1, th, acc)
    return out


def cam_breadth_range(poly, n_angles=360):
    """Return (bmin, bmax, ang_min, ang_max) for the polygon's vertical breadth over equally spaced rotations about (0, 0)."""
    bmin = bmax = None
    ang_min = ang_max = 0.0
    for k in range(n_angles):
        ang = k * 360.0 / n_angles
        minx, miny, maxx, maxy = affinity.rotate(poly, ang, origin=(0, 0)).bounds
        b = maxy - miny
        if bmin is None or b < bmin:
            bmin, ang_min = b, ang
        if bmax is None or b > bmax:
            bmax, ang_max = b, ang
    return (float(bmin), float(bmax), float(ang_min), float(ang_max))


def return_options():
    """부품을 늘리지 않고 눕혀도 되게 하는 길 셋을 숫자로: (1) 지레가 캠을 위아래로 감싸는 평평한 두 턱 — 캠 폭이 방향마다 같아야 함,
    (2) 캠 옆면 얕은 턱 안쪽에 기둥의 귀가 걸림 — 바탕 원 쪽에서 굴대 구멍 벽과 턱 벽·귀 사이에 자리가 있어야 함, (3) 홈 캠(groove_estimate)"""
    bmin, bmax, _, _ = cam_breadth_range(LOBE)
    room = RBASE - (BORE_D / 2 + 2.0)
    need = 2.0 + 4.0 + 2 * 0.3
    return dict(bmin=bmin, bmax=bmax, room=room, need=need)


def force_held(mu, step=2.0):
    """막대 하나를 손으로 꽉 붙잡은 채(지레가 못 움직임) 손잡이를 손 10 뉴턴으로 억지로 돌릴 때(앞으로·거꾸로),
    캠이 기둥을 미는 힘. 손 돌림힘 = 10 × 손잡이 거리 = 힘 × (법선 쪽 지렛대 + 마찰 계수 × 접선 쪽 지렛대). [(힘, 접촉 한 줄)]"""
    T = HAND_N * HR
    out = []
    for row in contact_table(step):
        a, who, gam, n, t, cp, alpha, v = row
        r = (cp[0] - C[0], cp[1] - C[1])
        lever = abs(_cross(r, n)) + mu * abs(_cross(r, t))
        out.append((T / lever, row))
    return out


def hand_d():
    return HANDLE_TIP - FINGER_LEN / 2


def _forces(N, row, sg, mu):
    """기둥이 캠에서 받는 힘 Fc(캠 마찰은 어느 쪽이든)와 막대가 핀에서 붙잡는 힘 Fp(세로), 굴대 받침힘 Fv. 모두 뉴턴"""
    a, who, gam, n, t, cp, alpha, v = row
    Fc = (N * (n[0] + sg * mu * t[0]), N * (n[1] + sg * mu * t[1]))
    d_pin = PIN_B if who == "뒤" else PIN_F
    pin = pin_xy(alpha, d_pin)
    fpy = -_cross((cp[0] - P[0], cp[1] - P[1]), Fc) / (pin[0] - P[0])
    Fp = (0.0, fpy)
    Fv = (-(Fc[0] + Fp[0]), -(Fc[1] + Fp[1]))
    return Fc, Fp, Fv, pin


@lru_cache(None)
def _plan_cached(d_pin):
    return lever_plan(d_pin)


def bar_section(d_pin, s):
    """받침점에서 s 떨어진 곳의 지레 막대 단면(판 안쪽으로 굽힘): (단면 2차 모멘트, 넓이, 가장 먼 끝까지 거리, 구멍 둘레 여부)"""
    seg = _plan_cached(d_pin).intersection(LineString([(P[0] + s, P[1] - 40.0), (P[0] + s, P[1] + 40.0)]))
    ivs = sorted((min(c[1] for c in q.coords), max(c[1] for c in q.coords)) for q in getattr(seg, "geoms", [seg]) if q.length > 0)
    ym = (ivs[0][0] + ivs[-1][1]) / 2.0
    inertia = LV_T * sum(((hi - ym) ** 3 - (lo - ym) ** 3) / 3.0 for lo, hi in ivs)
    area = LV_T * sum(hi - lo for lo, hi in ivs)
    return inertia, area, max(ivs[-1][1] - ym, ym - ivs[0][0]), len(ivs) > 1 or abs(s - d_pin) < PINHOLE_D / 2 + 2.0


def vm_peak(m, v, n_ax, inertia, area, c, kt, round_=False):
    """굽힘 m(뉴턴밀리미터)·전단 v·축 힘 n_ax(뉴턴)을 한꺼번에 받는 단면의 가장 큰 폰 미제스 응력: 단면 높이를 따라 9곳에서 잼.
    굽힘 응력에는 응력 집중 kt 를 곱함(전단에는 안 곱함). 사각 단면 전단 1.5 v/넓이, 둥근 단면 4 v/(3 넓이) 가 가운데에서 가장 큼"""
    best = 0.0
    tmax = (4.0 / 3.0 if round_ else 1.5) * abs(v) / area
    for k in range(9):
        y = c * k / 8.0
        sg = kt * abs(m) * y / inertia + abs(n_ax) / area
        tau = tmax * (1.0 - (y / c) ** 2)
        best = max(best, math.sqrt(sg * sg + 3.0 * tau * tau))
    return best


def _bar_sigma(Fc, Fp, alpha, d_pin):
    """지레 막대의 가장 큰 폰 미제스 응력: 받침점에서 4 mm 마다 자른 단면, 굽힘 + 전단 + 막대 방향 힘, 구멍 둘레는 응력 집중 2 배(그밖에 1.5 배)"""
    e = (math.cos(math.radians(alpha)), math.sin(math.radians(alpha)))
    fc = -Fc[0] * e[1] + Fc[1] * e[0]
    fp = -Fp[0] * e[1] + Fp[1] * e[0]
    ax = Fc[0] * e[0] + Fc[1] * e[1] + Fp[0] * e[0] + Fp[1] * e[1]
    best = 0.0
    for k in range(3, 31):
        s = 4.0 * k
        if s > L_LEV - 2.0:
            break
        m = fc * (L_LEV - s) + (fp * (d_pin - s) if s < d_pin else 0.0)
        v = fc + (fp if s < d_pin else 0.0)
        inertia, area, c, hole = bar_section(d_pin, s)
        best = max(best, vm_peak(m, v, ax, inertia, area, c, 2.0 if hole else 1.5))
    return best


@lru_cache(None)
def stress_report():
    """손 10 뉴턴으로 막대를 붙잡은 채 억지로 돌릴 때(앞·뒤 지레 각각, 앞으로·거꾸로, 마찰 0.3·0.5, 캠 마찰 방향 두 가지) 힘이 지나가는 길"""
    best = dict(N=(0.0, ""), bar=(0.0, ""), pin=(0.0, ""), piv=(0.0, ""), Fc=0.0, eye=(0.0, ""), post=(0.0, ""))
    GAM_TOP = lever_cam_lock_mu()[1]
    eye_w = (ROD_W - PINHOLE_D) / 2.0
    for mu in MU_LIST:
        for N, row in force_held(mu):
            a, who, gam, n, t, cp, alpha, v = row
            tag = f"{who} 지레 {a:.0f}도 마찰 {mu:g} 압력각 {gam:.0f}도"
            for sg in (1, -1):
                Fc, Fp, Fv, pin = _forces(N, row, sg, mu)
                d_pin = PIN_B if who == "뒤" else PIN_F
                arm_p = (RFT0 - 0.0 if False else (RBK0 - LB1 if who == "뒤" else LF0 - RFT1)) + LV_T / 2
                arm_s = ((CB0 + CB1) / 2 - LB1) if who == "뒤" else ((CF0 + CF1) / 2 - LF1)
                vals = dict(N=N, bar=_bar_sigma(Fc, Fp, alpha, d_pin), pin=vm_peak(abs(Fp[1]) * arm_p, Fp[1], 0.0, math.pi * PIN_D ** 4 / 64.0, math.pi * PIN_D ** 2 / 4.0, PIN_D / 2, 1.0, True),
                            piv=math.hypot(*Fv), eye=abs(Fp[1]) / (2.0 * eye_w * TR), post=vm_peak(math.hypot(*Fc) * arm_s, math.hypot(*Fc), 0.0, math.pi * (2 * RR) ** 4 / 64.0, math.pi * RR ** 2, RR, 1.0, True))
                for k, val in vals.items():
                    if val > best[k][0]:
                        best[k] = (val, tag)
                best["Fc"] = max(best["Fc"], math.hypot(*Fc))
                if gam >= GAM_TOP - 1.0:
                    best["Ng"] = max(best.get("Ng", 0.0), N)
                best["Fp"] = max(best.get("Fp", 0.0), abs(Fp[1]))
    return best


def stress_items():
    """굴대·꼬치·손잡이·반달 꼴 키의 응력(뉴턴/제곱밀리미터)과 근거 숫자"""
    b = stress_report()
    T = HAND_N * HR
    hd = hand_d()
    w_j = math.pi * (JD ** 4 - K.FIT_D ** 4) / (32.0 * JD)
    w_sk = math.pi * K.SKEWER_D ** 3 / 32.0
    i_sk = math.pi * K.SKEWER_D ** 4 / 64.0
    zmid = (CF0 + CF1) / 2
    m_cj = b["Fc"] * (zmid - PAD_T) + HAND_N * (hd - PAD_T)
    m_pj = b["piv"][0] * ((LF0 + HUB_F1) / 2 - PAD_T)
    share_c = E_BAMBOO * i_sk / (E_BAMBOO * i_sk + E_PLA * math.pi * (JD ** 4 - K.FIT_D ** 4) / 64.0)
    dep = H_DEPTH
    m_h = HAND_N * (hd - FACE)
    key_w = 2.0 * math.sqrt(HUB_R ** 2 - FLAT_DF ** 2)
    i_j = math.pi * (JD ** 4 - K.FIT_D ** 4) / 64.0
    a_j = math.pi * (JD ** 2 - K.FIT_D ** 2) / 4.0
    cj = vm_peak(m_cj, b['Fc'] + HAND_N, 0.0, i_j, a_j, JD / 2, 1.0, True)
    pj = vm_peak(m_pj, b['piv'][0], 0.0, i_j, a_j, JD / 2, 1.0, True)
    return dict(cj=cj, pj=pj, hsk=HAND_N * (hd - FACE) / w_sk, axs=share_c * m_cj / w_sk,
                hole=6.0 * m_h / (K.FIT_D * dep ** 2) + HAND_N / (K.FIT_D * dep), key=(T / FLAT_DF) / (key_w * (SOCK_D - 0.3)),
                hub=T * HUB_R / (math.pi * (HUB_R ** 4 - (BORE_D / 2) ** 4) / 2.0), share_c=share_c, T=T)


# ═════════════════ 받침이 뒤판에서 들뜨려 할 때 꼬치가 뽑히는 힘(n134·n138 과 같은 셈) ═════════════════
PEG_PULL = 15.0                    # 꼭 끼운 꼬치 하나가 뒤판에서 뽑히기 시작하는 힘(뉴턴)


def peg_xy():
    """받침을 뒤판에 붙잡는 꼬치: 지레 축·캠 축(굴대 속), 두 안내 꼬치(받침 발 속) — 모두 꼭 끼움"""
    return [P, C, GB, GF]


def peg_pull_multi(poly, pegs, loads):
    """loads = [((x, y, d), (Fx, Fy, Fd))] 가 함께 걸릴 때 받침 판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면
    꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 가장 큰 값과 그 변"""
    from shapely.geometry.polygon import orient
    pts = list(orient(poly.convex_hull, 1.0).exterior.coords)[:-1]
    fz = sum(F[2] for _, F in loads)
    best = (fz / len(pegs) if fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(Q, float) - a, np.array(F, float)))) for Q, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(dd * dd for dd in ds)
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}")
    return best


# ═════════════════ 앞 캠·앞 지레가 앞으로 빠지지 않음: 힘이 지나가는 길 ═════════════════
def portal_frame(P_, xs, h, span, A_leg, I_leg, A_roof, I_roof, E=E_PLA):
    """아래가 박힌 두 기둥(높이 h, 사이 span)과 지붕 보의 틀에 위로 당기는 힘 P_ 를 xs 자리들에 똑같이 나눠 걸 때(보 이론, 굽힘 + 늘어남).
    돌려줌: (기둥 [(당기는 힘, 굽힘)], 지붕 [(자리, 굽힘)], 바닥이 받는 힘의 합)"""
    rx = np.unique(np.round(np.concatenate((np.linspace(-span / 2, span / 2, 21), np.asarray(xs, float))), 4))
    n = len(rx)
    ly = np.linspace(0.0, h, 7)[:-1]
    pts = np.array([(x, h) for x in rx] + [(-span / 2, y) for y in ly] + [(span / 2, y) for y in ly])
    lc, rc = list(range(n, n + 6)) + [0], list(range(n + 6, n + 12)) + [n - 1]
    els = [(i, i + 1, A_roof, I_roof, 0) for i in range(n - 1)] + [(a, b, A_leg, I_leg, 1) for c in (lc, rc) for a, b in zip(c[:-1], c[1:])]
    kk, f = np.zeros((3 * len(pts),) * 2), np.zeros(3 * len(pts))
    for x in xs:
        f[3 * int(np.argmin(abs(rx - x))) + 1] += P_ / len(xs)
    recs = []
    for a, b, ar, ii, leg in els:
        d = pts[b] - pts[a]
        le = float(np.hypot(*d))
        c, s = d / le
        b1, b2, b3, ea = 12 * E * ii / le ** 3, 6 * E * ii / le ** 2, 2 * E * ii / le, E * ar / le
        k = np.array([[ea, 0, 0, -ea, 0, 0], [0, b1, b2, 0, -b1, b2], [0, b2, 2 * b3, 0, -b2, b3], [-ea, 0, 0, ea, 0, 0], [0, -b1, -b2, 0, b1, -b2], [0, b2, b3, 0, -b2, 2 * b3]])
        t = np.kron(np.eye(2), np.array([[c, s, 0], [-s, c, 0], [0, 0, 1.0]]))
        dof = [3 * a, 3 * a + 1, 3 * a + 2, 3 * b, 3 * b + 1, 3 * b + 2]
        kk[np.ix_(dof, dof)] += t.T @ k @ t
        recs.append((a, b, leg, k @ t, dof))
    fix = [3 * q + j for q in (n, n + 6) for j in range(3)]
    free = np.setdiff1d(np.arange(len(f)), fix)
    u = np.zeros(len(f))
    u[free] = np.linalg.solve(kk[np.ix_(free, free)], f[free])
    legs, roof = [], []
    for a, b, leg, kt, dof in recs:
        q = kt @ u[dof]
        for nd, m in ((a, q[2]), (b, q[5])):
            legs.append((abs(q[0]), abs(m))) if leg else roof.append((float(pts[nd][0]), abs(float(m))))
    react = kk @ u - f
    return legs, roof, float(react[3 * n + 1] + react[3 * (n + 6) + 1])


def sec_inertia(poly):
    """단면 다각형(여러 조각도)의 (넓이, 무게중심 가로, 세로줄 둘레 단면 2차 모멘트) — 가로 방향으로 굽는 단면"""
    ar = sx = ixx = 0.0
    for q in _slices(poly):
        for ring, sg in [(q.exterior, 1.0)] + [(h_, -1.0) for h_ in q.interiors]:
            c = np.asarray(ring.coords)
            x, y, xn, yn = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
            cr = x * yn - xn * y
            s = sg * (1.0 if cr.sum() > 0 else -1.0)
            ar += s * cr.sum() / 2.0
            sx += s * ((x + xn) * cr).sum() / 6.0
            ixx += s * ((x * x + x * xn + xn * xn) * cr).sum() / 12.0
    return ar, sx / ar, ixx - sx * sx / ar


def sec_w(poly):
    ar, cx, ii = sec_inertia(poly)
    return ii / max(cx - poly.bounds[0], poly.bounds[2] - cx)


@lru_cache(None)
def cam_loads():
    """손 10 뉴턴이 앞 캠을 가장 나쁘게 기울이며 앞으로 당길 때 앞을 막는 것이 받는 힘(뉴턴). 손은 손잡이(쥐는 자리, 앞으로 당기는 몫과 옆으로 미는 몫을 가장 나쁘게 섞음) 또는 캠 꼭대기 테.
    뒤는 뒤 캠 반달 꼴 허브의 납작면(중심에서 9.2)에 닿아 받치고, 굴대는 옆으로만 버틴다고 봄(실제로는 굴대 구멍도 기울임을 나눠 받아 더 작음). 기우는 방향 1도마다.
    돌려줌: (빗장이 받는 가장 큰 힘, 빗장 끝에만 걸릴 때의 힘, 견줌: 얇은 고리(반지름 5)로 막았다면 고리가 받을 힘, 캠을 굽히는 돌림힘)"""
    pts = np.array(bar_plan().exterior.coords)
    arm = hand_d() - (CF0 + CF1) / 2
    num = lambda rb: max(HAND_N * math.hypot(HR + rb, arm), HAND_N * (CAM_R + rb))   # noqa: E731
    rb = min(FLAT_DF, COLLAR_R)
    fs = [(float((pts @ np.array([math.cos(math.radians(k)), math.sin(math.radians(k))])).max()), k) for k in range(180)]
    return num(rb) / (rb + min(q[0] for q in fs)), num(rb) / (rb + BAR_R), num(rb) / (rb + K.RING_OD / 2), max(HAND_N * math.hypot(HR, arm), HAND_N * CAM_R)


@lru_cache(None)
def hold_stress():
    """앞으로 당기는 손 10 뉴턴이 지나가는 곳마다 응력: {이름: (값, 한도)}"""
    f, fe, _, mc = cam_loads()
    lim_p, lim_v = 15.0 / 1.1, 10.0 / 1.1
    out = {}
    # 창 양쪽 기둥(세워 뽑음)과 지붕: 빗장이 옆 모서리로 한쪽 기둥 곁을 다 밀 때 ~ 두 쪽 똑같이 밀 때
    leg = circ(JD / 2, 128).intersection(box(WIN_HW, -20.0, 20.0, 20.0))
    a_l, cx, i_l = sec_inertia(leg)
    w_l = i_l / max(cx - leg.bounds[0], leg.bounds[2] - cx)
    hx = K.FIT_D / 2
    strip = ROOF_HX - hx                                      # 구멍 옆 지붕 띠 한 줄의 폭
    zm = WIN_Z1 + ROOF_T / 2
    leg_s = roof_s = 0.0
    for p_, xs, n_st in ((f, [BAR_HW], 2), (f, [-BAR_HW, BAR_HW], 2), (fe, list(np.linspace(-BAR_HW, BAR_HW, 9)), 1), (fe, [-hx, hx], 1)):
        legs, roof, _ = portal_frame(p_, xs, zm - WIN_Z0, 2 * cx, a_l, i_l, n_st * strip * ROOF_T, n_st * strip * ROOF_T ** 3 / 12)
        leg_s = max(leg_s, max(n / a_l + m / w_l for n, m in legs))
        roof_s = max(roof_s, max(m for x, m in roof if abs(x) <= WIN_HW) * 6 / (n_st * strip * ROOF_T ** 2))
    out["창 양쪽 기둥"] = (leg_s, lim_v)
    out["창 지붕"] = (roof_s, lim_p)
    # 빗장: 창 밖으로 나온 끝(지붕 가장자리에서 꺾임)과 가운데 구멍 자리(두 끝이 함께 밀릴 때 가운데 굽힘)
    xc = math.sqrt(BAR_R ** 2 - BAR_HW ** 2)
    m_end, m_mid = fe * (BAR_R - ROOF_HX), f / 2 * (xc - ROOF_HX)
    out["축 빗장"] = (max(max(m_end, m_mid) * 6 / (2 * BAR_HW * BAR_T ** 2), max(m_mid, m_end / 2) * 6 / ((2 * BAR_HW - K.FIT_D) * BAR_T ** 2)), lim_p)
    # 앞 캠: 축을 지나는 단면(꼭대기 방향에 수직, 실제 입체를 자름)에서 굽힘
    sec = side_sec(cam_f_local(), 0.0)
    out["앞 캠(축을 지나는 단면)"] = (1.5 * mc / sec_w(sec), lim_p)
    out["캠 굴대 뿌리"] = ((HAND_N * math.hypot(HR, hand_d() - PAD_T)) / (math.pi * (JD ** 4 - K.FIT_D ** 4) / (32.0 * JD)) + HAND_N / (math.pi * (JD ** 2 - K.FIT_D ** 2) / 4), lim_v)
    # 두 지레: 끝(기둥)을 앞으로 당길 때 받침점에서 1 mm 마다 자른 단면(캠 판이 거들지 않는다고 봄)
    for nm, ref, dp in (("앞", lever_f_ref(), PIN_F), ("뒤", lever_b_ref(), PIN_B)):
        best = (0.0, 0.0)
        for k in range(11, 126):
            sec = side_sec(ref, P[0] + k + 0.02)
            kt = 2.0 if abs(k - dp) < PINHOLE_D / 2 + 2.0 else 1.5
            best = max(best, (kt * HAND_N * (L_LEV + RR - k) / sec_w(sec), float(k)))
        out[f"{nm} 지레 판(받침점에서 {best[1]:.0f} mm)"] = (best[0], lim_p)
    m_l = HAND_N * (L_LEV + RR)
    out["지레 굴대 뿌리"] = (m_l / (math.pi * (JD ** 4 - K.FIT_D ** 4) / (32.0 * JD)), lim_v)
    out["앞 지레 허브 입술"] = (HAND_N * (HUB_R - K.RING_OD / 2 + 2.0) / (math.pi * K.RING_OD * LIP_FLAT ** 2 / 6.0) / 2.0 + HAND_N / (math.pi * LIP_D * LIP_FLAT), lim_v)
    return out


def lever_ring_play():
    """앞 지레가 기울 때 굴대 구멍 벽에 먼저 닿는 기울기와, 고리와 뒤 허브에 앞뒤로 닿는 기울기(도). 앞이 작으면 기울이는 힘은 굴대가 받고 고리는 곧게 당기는 힘만 받음"""
    return math.degrees(CLR / LFH), math.degrees((LF0 - HUB_B1) / (HUB_R + K.RING_OD / 2))


def cam_play_deg():
    """앞 캠이 빗장과 뒤 캠 사이에서 앞뒤로 노는 양 때문에 기울 수 있는 가장 큰 각(도)"""
    return math.degrees((CAM_FWD + (CF0 + SOCK_D - HUB_CB_TOP) + (CB0 - COLLAR_TOP)) / (FLAT_DF + BAR_HW))


@lru_cache(None)
def hold_solid():
    """입체를 실제로 앞으로 옮김(한 바퀴 15도마다). 겹친 부피(세제곱 mm).
    free: 노는 양만큼만 갔을 때 가장 큰 겹침. cam: 앞 캠이 더 갔을 때(0.2~2 mm, 지나가야만 빠질 수 있는 구간) 천장에 붙은 빗장과 겹침의 가장 작은 값. bar_up: 빗장이 더 갔을 때 굴대와. bar_side: 빗장이 옆으로 갈 때 캠 축 꼬치와.
    lever: 앞 지레가 고리 틈보다 더 갔을 때(0.2~2 mm) 고리와(고리는 꼬치에 꼭 끼워 그대로). seat: 제자리에서 빗장·받침·꼬치끼리 겹침"""
    st = statics()
    bar, base, sk, rg = st["축 빗장"], st["받침"], st["캠 축 꼬치"], st["지레 앞 고리"]
    up = lambda m, z: m.translate((0.0, 0.0, float(z)))   # noqa: E731
    more = (0.2, 0.5, 1.0, 2.0)
    q = dict(seat=max(_vol(bar, base), _vol(bar, sk), _vol(sk, base), _vol(rg, st["지레 축 꼬치"])), free=_vol(up(bar, BAR_UP - 0.02), base), cam=9e9, lever=9e9)
    q["bar_up"] = min(_vol(up(bar, BAR_UP + z), base) for z in more)
    q["bar_side"] = min(_vol(bar.translate((sg * x, 0.0, 0.0)), sk) for sg in (1, -1) for x in (0.3, 1.0, 3.0, 5.0))
    for k in range(24):
        c = 15.0 * k
        cam, lev = cam_f_solid(c), lever_f_solid(alphas(c)[1])
        q["free"] = max(q["free"], _vol(up(cam, CAM_FWD - 0.02), up(bar, BAR_UP)), _vol(up(cam, CAM_FWD - 0.02), base), _vol(up(lev, RING_GAP - 0.02), rg))
        q["cam"] = min([q["cam"]] + [_vol(up(cam, CAM_FWD + z), up(bar, BAR_UP)) for z in more])
        q["lever"] = min([q["lever"]] + [_vol(up(lev, RING_GAP + z), rg) for z in more])
    return q


def pad_gap():
    """지레의 두껍게 한 곳과 제 캠(손잡이 돋움 포함) 사이, 뒤 지레의 두껍게 한 곳과 뒤 막대 사이 가장 가까운 거리(한 바퀴 5도마다, 실제 입체): (앞, 뒤, 뒤 막대)"""
    pf, pb = K.prism(pad_plan(), LF1, LF1 + PAD_LV), pads_b_ref()
    out = [9.0] * 3
    for k in range(72):
        ab, af = alphas(5.0 * k)
        b = _rot3(pb, ab, P)
        for i, (p_, o) in enumerate(((_rot3(pf, af, P), cam_f_solid(5.0 * k)), (b, cam_b_solid(5.0 * k)), (b, rod_b_solid(ab)))):
            out[i] = min(out[i], float(p_.min_gap(o, 9.0)))
    return out


@lru_cache(None)
def both_tilt_gap():
    """앞 캠과 앞 지레가 서로 다가가는 쪽으로 함께 가장 많이 기울고 앞뒤로도 가장 많이 다가갔을 때 두 판 사이 남는 틈(음수면 스침)과 그 캠 각.
    위에서 보아 겹치는 자리의 모든 가장자리 점에서: 지레는 굴대 구멍 틈만큼 기움(점마다 받침점에서 먼 만큼) + 고리 틈만큼 앞으로,
    캠은 뒤 캠 쪽으로 다 밀린 채 빗장에 닿을 때까지 기움(허브 납작면 9.2 밖으로 먼 만큼). 두 기울기의 방향은 점마다 가장 나쁜 쪽(실제보다 나쁘게 봄). 두껍게 한 곳은 캠 길 밖이라 pad_gap 이 봄"""
    tl = CLR / LFH
    tc = math.radians(cam_play_deg())
    back = (CF0 + SOCK_D - HUB_CB_TOP) + (CB0 - COLLAR_TOP)
    best = (9.0, 0.0)
    for k in range(180):
        a = 2.0 * k
        g = affinity.rotate(_plan_cached(PIN_F), alphas(a)[1], origin=P).intersection(cam_at(NOSE_F0 + a))
        for q in _slices(g):
            if q.is_empty or q.geom_type != "Polygon":
                continue
            for x, y in q.segmentize(1.0).exterior.coords:
                v = CF0 - LF1 - tl * math.dist((x, y), P) - RING_GAP - back - tc * max(0.0, math.dist((x, y), C) - FLAT_DF)
                best = min(best, (v, a))
    return best


# ═════════════════ 막대 아래 끝을 앞으로 당길 때 ═════════════════
@lru_cache(None)
def rod_pull():
    """막대 아래 끝을 손 10 뉴턴으로 앞으로 당김(지레 각 41곳). 막대는 덮개·넓은 고리의 가장 아래 닿는 점을 받침으로 지렛대처럼 돌고 위쪽은 뒤에 있는 것(뒤 막대: 지레 판, 앞 막대: 막대 덮개)에 기댐.
    닿는 점은 실제 평면을 겹쳐 찾음. 돌려줌: {뒤/앞: dict(F 막는 것이 받는 힘, old 얇은 고리였다면(윗끝 받침은 눈), sk 꼬치 하나가 받는 뽑는 힘, brg 구멍 벽 누름, plate 덮개·고리 판 굽힘, rod 막대 굽힘, bend 꼬치 굽힘, pin 핀 구멍 비틀림, back 막대 눈이 뒤로 밀리는 양)}"""
    lo, hi = alpha_range()
    z_rod = 6.0 / ((ROD_W - SLOT_W) * TR ** 2)
    w_sk = math.pi * K.SKEWER_D ** 3 / 32.0
    out = {}
    for who, d_pin, gd, ln, stop, zr in (("뒤", PIN_B, GB, ROD_B, cover_plan(), (RBK0 + RBK1) / 2), ("앞", PIN_F, GF, ROD_F, circ(WIDE_R, 128, *GF), (RFT0 + RFT1) / 2)):
        q = dict.fromkeys(("F", "old", "sk", "brg", "plate", "rod", "bend", "pin", "back"), 0.0)
        for k in range(41):
            al = lo + (hi - lo) * k / 40.0
            e, th = rod_pose(d_pin, gd, al)
            body = affinity.translate(affinity.rotate(LineString([(0.0, 0.0), (0.0, -(ln - ROD_W / 2))]).buffer(ROD_W / 2, 32), th, origin=(0, 0)), e[0], e[1])
            u = _unit((gd[0] - e[0], gd[1] - e[1]))
            along = lambda g: [(((x - e[0]) * u[0] + (y - e[1]) * u[1]), x, y) for q_ in _slices(g) if q_.geom_type == "Polygon" for x, y in q_.segmentize(0.5).exterior.coords]   # noqa: E731
            behind = affinity.rotate(_plan_cached(PIN_B), al, origin=P) if who == "뒤" else cover_plan()
            top = min(along(body.intersection(behind)))[0]
            low = max(along(body.intersection(stop)))
            F = HAND_N * max(1.0, (ln - top) / (low[0] - top))
            q["F"] = max(q["F"], F)
            q["old"] = max(q["old"], HAND_N * ln / math.dist(e, gd))
            q["rod"] = max(q["rod"], 1.5 * HAND_N * max(0.0, ln - low[0]) * z_rod)
            side = HAND_N * ln / math.dist(e, gd) * (zr - PAD_T)                    # 손이 옆으로 밀 때 안내 꼬치 굽힘
            if who == "뒤":
                lx, ly = GF[0] - GB[0], GF[1] - GB[1]
                sp = math.hypot(lx, ly)
                t = ((low[1] - GB[0]) * lx + (low[2] - GB[1]) * ly) / sp / sp
                off = abs((low[1] - GB[0]) * ly - (low[2] - GB[1]) * lx) / sp
                share = max(abs(t), abs(1.0 - t))
                q["sk"] = max(q["sk"], F * share)
                m = F * off * max(share, 1.0)
                q["brg"] = max(q["brg"], 6.0 * m / (K.FIT_D * COVER_T ** 2))
                mb = F * sp * (t * (1.0 - t) if t < 1.0 else t - 1.0)
                q["plate"] = max(q["plate"], (mb + m) * 6.0 / ((2 * COVER_R - K.FIT_D) * COVER_T ** 2))
            else:
                m = F * math.dist(low[1:], GF)
                q["sk"] = max(q["sk"], F)
                q["brg"] = max(q["brg"], 6.0 * m / (K.FIT_D * WIDE_H ** 2))
                q["plate"] = max(q["plate"], F * (math.dist(low[1:], GF) - 5.0) * 6.0 / (2 * math.sqrt(WIDE_R ** 2 - 25.0) * WIDE_T ** 2))
                q["back"] = max(q["back"], (RFT0 - GB_RING0 - COVER_T + RING_GAP) * low[0] / (low[0] - top))
            q["bend"] = max(q["bend"], math.hypot(side, m) / w_sk)
            q["pin"] = max(q["pin"], 6.0 * HAND_N * ROD_W / (PIN_D * LV_T ** 2))
        out[who] = q
    return out


@lru_cache(None)
def rod_hold_solid():
    """막대를 실제로 앞으로 옮김(한 바퀴 15도마다): (노는 양만큼 갔을 때 가장 큰 겹침, 0.2~2 mm 더 갔을 때 뒤 막대·덮개와 앞 막대·넓은 고리 겹침의 가장 작은 값)"""
    cv, wr = cover_solid(), wide_ring()
    free, mb, mf_ = max(_vol(cv, gb_skewer()), _vol(cv, gf_skewer()), _vol(wr, gf_skewer()), _vol(cv, wr)), 9e9, 9e9
    for k in range(24):
        ab, af = alphas(15.0 * k)
        rb, rf = rod_b_solid(ab), rod_f_solid(af)
        up = lambda m, z: m.translate((0.0, 0.0, z))   # noqa: E731
        free = max(free, _vol(up(rb, RING_GAP - 0.02), cv), _vol(up(rf, RING_GAP - 0.02), wr))
        for z in (0.2, 0.5, 1.0, 2.0):
            mb, mf_ = min(mb, _vol(up(rb, RING_GAP + z), cv)), min(mf_, _vol(up(rf, RING_GAP + z), wr))
    return free, mb, mf_


def row_rod_pull():
    q = rod_pull()
    fr, mb, mf_ = rod_hold_solid()
    lim_p, lim_s = 15.0 / 1.1, SK_LIMIT / 1.1
    eng = ROD_PIN_F1 - LF0 - q["앞"]["back"]
    ok = (fr < 0.01 and min(mb, mf_) > 1.0 and eng >= 1.0 and all(v["sk"] < PEG_PULL / 1.1 and max(v["brg"], v["plate"], v["rod"], v["pin"]) < lim_p and v["bend"] < lim_s for v in q.values()))
    tx = lambda v: (f"막는 것이 받는 힘 {v['F']:.1f} 뉴턴(얇은 고리였다면 {v['old']:.1f}), 꼬치 하나가 받는 뽑는 힘 {v['sk']:.1f}, 구멍 벽 누름 {v['brg']:.1f}, 막는 판 굽힘 {v['plate']:.1f}, "   # noqa: E731
                    f"막대 굽힘 {v['rod']:.1f}, 핀 구멍 비틀림 {v['pin']:.1f}, 안내 꼬치 굽힘 {v['bend']:.1f}")
    return K.row(f"막대 아래 끝을 손 10 뉴턴으로 앞으로(또는 옆으로) 당겨도 버팀(지레 각 전 범위 41곳): 뒤 막대는 막대 덮개가, 앞 막대는 넓은 고리가 막고, 꼬치 하나를 뽑는 힘이 {PEG_PULL / 1.1:.1f} 뉴턴 아래, "
                 f"눕혀 뽑은 곳은 15의 1.1분의 1, 꼬치는 {SK_LIMIT:g}의 1.1분의 1 아래. 입체를 앞으로 옮기면 걸림(한 바퀴 15도마다)",
                 ok, f"뒤 막대: {tx(q['뒤'])}. 앞 막대: {tx(q['앞'])}. 놀음만큼 갔을 때 겹침 {fr:.4f}, 0.2 mm 만 더 가도 뒤 {mb:.1f}·앞 {mf_:.1f} 세제곱 mm 넘게 걸림. "
                 f"앞 막대 위쪽이 뒤로 가장 많이({q['앞']['back']:.1f} mm) 밀려도 핀이 앞 지레 구멍에 {eng:.1f} mm 남음")


def row_hold():
    q, st = hold_solid(), hold_stress()
    f, fe, fr, _ = cam_loads()
    t_b, t_r = lever_ring_play()
    pg = pad_gap()
    ok = (q["seat"] < 0.01 and q["free"] < 0.01 and min(q["cam"], q["lever"], q["bar_up"], q["bar_side"]) > 1.0 and t_b * 1.5 < t_r and HAND_N < PEG_PULL / 1.1
          and all(v < lim for v, lim in st.values()) and min(pg[:2]) >= 1.0 and pg[2] >= 0.29)
    return K.row("앞 캠과 앞 지레가 앞으로 빠지지 않음(입체를 실제로 앞으로 옮겨 봄, 한 바퀴 15도마다): 앞 캠은 축 빗장이, 빗장은 캠 굴대의 창과 캠 축 꼬치가, 앞 지레는 허브 앞의 좁은 구멍과 고리가 막음. "
                 "손 10 뉴턴으로 손잡이·캠 꼭대기·두 지레 끝을 가장 나쁜 방향으로 당길 때 지나가는 곳이 모두 버팀(눕혀 뽑은 곳은 15의 1.1분의 1, 세워 뽑은 곳은 10의 1.1분의 1 아래)",
                 ok, f"앞 캠은 앞으로 {CAM_FWD:.2f} mm, 앞 지레는 {RING_GAP:g} mm 만 놀고(그때 겹침 {q['free']:.4f}) 0.2 mm 만 더 가도 걸림: 앞 캠과 빗장 {q['cam']:.1f}, 빗장과 굴대 창 {q['bar_up']:.1f}, 빗장이 옆으로 갈 때 꼬치 {q['bar_side']:.1f}, "
                 f"앞 지레와 고리 {q['lever']:.1f} 세제곱 mm 넘게 겹침(허브 앞 구멍 {LIP_D:g}, 고리 바깥 지름 {K.RING_OD:g}). "
                 f"빗장이 받는 힘 {f:.0f} 뉴턴(모양으로 막음. 얇은 고리로 막았다면 고리가 {fr:.0f} 뉴턴을 받아 꼬치 마찰 한계 {PEG_PULL / 1.1:.1f} 뉴턴을 넘음). 캠 축 꼬치를 앞으로 당기는 부품은 없음. "
                 f"앞 지레 고리는 곧게 당기는 {HAND_N:g} 뉴턴만 받음(한도 {PEG_PULL / 1.1:.1f}. 지레는 {t_b:.1f}도 기울면 굴대에 먼저 닿고, 고리에 기울임이 걸리려면 {t_r:.1f}도). "
                 + ", ".join(f"{k} {v:.1f}" for k, (v, _) in st.items()) + f"(1 제곱밀리미터당 뉴턴). 지레의 두꺼운 곳과 제 캠 사이 앞 {pg[0]:.1f}·뒤 {pg[1]:.1f} mm, 뒤 지레의 두꺼운 곳과 뒤 막대 사이 {pg[2]:.2f} mm")


def frame_load_cases():
    """받침과 그 위의 캠·지레를 한 덩어리로 볼 때 바깥에서 들어오는 힘 묶음.
    손: 손 10 뉴턴을 10 방향(앞으로 당기기·뒤로 밀기 포함)으로 손잡이 자리 12곳(30도마다) — 쥐는 곳은 꼬치 끝에서 7.5 mm. 막대 아래 끝을 손 10 뉴턴으로 10 방향.
    억지로: 막대 하나를 손으로 붙잡고 손잡이를 손 10 뉴턴으로 돌림(지레가 오르는 자세마다, 두 방향, 마찰 0.3·0.5) — 바깥 힘은 손잡이의 손과 막대가 핀으로 지레를 잡아당기는 힘"""
    hd = hand_d()
    dirs = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1),
            (0.707, 0.707, 0), (-0.707, 0.707, 0), (0.707, -0.707, 0), (-0.707, -0.707, 0)]
    for k in range(12):
        hx, hy = handle_xy(30.0 * k)
        for dv in dirs:
            yield "손잡이 손 10 뉴턴", [((hx, hy, hd), tuple(HAND_N * np.array(dv, float)))]
    for a in alpha_range():
        x, y = stud_center(a)
        for dv in dirs:
            yield "앞 지레 끝 손 10 뉴턴", [((x, y, LF1), tuple(HAND_N * np.array(dv, float)))]
    for who, d_pin, gd, ln, z in (("뒤", PIN_B, GB, ROD_B, (RBK0 + RBK1) / 2), ("앞", PIN_F, GF, ROD_F, (RFT0 + RFT1) / 2)):
        e, th = rod_pose(d_pin, gd, alpha_range()[0])
        bot = _rotp((e[0], e[1] - ln), th, e)
        for dv in dirs:
            yield "막대 끝 손 10 뉴턴", [((bot[0], bot[1], z), tuple(HAND_N * np.array(dv, float)))]
    T = HAND_N * HR
    for mu in MU_LIST:
        for k in range(180):
            a = 2.0 * k
            for who, nose0, d_pin, zl in (("뒤", NOSE_B0, PIN_B, (LB0 + LB1) / 2), ("앞", NOSE_F0, PIN_F, (LF0 + LF1) / 2)):
                nose = nose0 + a
                al = alpha_of(nose)
                n, t, cp, gam, _ = contact_at(cam_at(nose), al)
                r = (cp[0] - C[0], cp[1] - C[1])
                for dr in (1, -1):
                    vc = (-dr * r[1], dr * r[0])
                    s = 1.0 if vc[0] * t[0] + vc[1] * t[1] > 0 else -1.0
                    Fh = (n[0] + mu * s * t[0], n[1] + mu * s * t[1])
                    arm = _cross(r, Fh) * dr
                    if _cross(r, n) * dr <= 1e-6 or arm <= 1e-6:
                        continue
                    N = T / arm
                    Fc = (N * Fh[0], N * Fh[1])
                    pin = pin_xy(al, d_pin)
                    fpy = -_cross((cp[0] - P[0], cp[1] - P[1]), Fc) / (pin[0] - P[0])
                    hx, hy = handle_xy(a)
                    ang = math.atan2(hy - C[1], hx - C[0])
                    hand = ((hx, hy, hd), (-dr * HAND_N * math.sin(ang), dr * HAND_N * math.cos(ang), 0.0))
                    yield "억지로 돌림", [hand, ((pin[0], pin[1], zl), (0.0, fpy, 0.0))]


@lru_cache(None)
def peg_worst():
    poly = base_plan()
    worst, per = (0.0, "", ""), {}
    for kind, loads in frame_load_cases():
        T, e = peg_pull_multi(poly, peg_xy(), loads)
        per[kind] = max(per.get(kind, 0.0), T)
        if T > worst[0]:
            worst = (T, e, kind)
    return worst, per


def row_peg():
    (tp, te, tk), per = peg_worst()
    return K.row(f"받침이 뒤판에서 들뜨지 않음: 받침 판 둘레(볼록 껍질)의 어느 변을 축으로 앞이 들리려 해도 꼬치 하나가 받는 뽑는 힘이 {PEG_PULL / 1.1:.1f} 뉴턴({PEG_PULL:g} 뉴턴 나누기 1.1) 아래 — "
                 "손잡이에 손 10 뉴턴을 10 방향(앞으로 당기기 포함)으로 12자리에서, 막대 아래 끝과 앞 지레 끝에 손 10 뉴턴을 10 방향으로, 막대를 붙잡고 손잡이를 억지로 돌릴 때(2도마다, 두 방향, 마찰 0.3·0.5)",
                 tp < PEG_PULL / 1.1,
                 f"받침을 잡는 꼬치 넷(지레 축 {P_H}·캠 축 {C_H} 는 굴대 속, 안내 {GB_H}·{GF_H} 는 받침 발 속, 모두 꼭 끼움). 가장 큰 뽑는 힘 {tp:.1f} 뉴턴({tk}, {te}). 묶음마다: "
                 + ", ".join(f"{k} {v:.1f}" for k, v in per.items()) + " 뉴턴. 손잡이를 앞으로 당기는 힘은 앞 캠, 축 빗장, 캠 굴대의 창, 받침을 차례로 거쳐 이 꼬치 넷이 나눠 받아요. 캠 축 꼬치만 따로 당기는 부품은 없어요")


# ═════════════════ 도구: 물샐틈·다리·기울임 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def bridge_span(make, dz=0.4, tol=0.45):
    """층마다 아래 층 밖으로 나온(공중에 걸친) 부분의 가장 넓은 폭(mm)과 그 높이"""
    m = make()
    zt = m.bounding_box()[5]
    worst, at, prev, z = 0.0, 0.0, None, dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol)).buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(14):
                    mid = (lo + hi) / 2
                    if u.buffer(-mid).is_empty:
                        hi = mid
                    else:
                        lo = mid
                worst, at = (2 * lo + 2 * tol, z) if 2 * lo + 2 * tol > worst else (worst, at)
        prev = sl
        z += dz
    return worst, at


def _wa(w):
    ch = w[-1]
    return w + ("과" if 0xAC00 <= ord(ch) <= 0xD7A3 and (ord(ch) - 0xAC00) % 28 else "와")


def _sk_totals():
    tot = {}
    for s_ in SKEWERS:
        tot[s_["len"]] = tot.get(s_["len"], 0) + s_["count"]
    return tot


def groove_estimate():
    """홈 캠(캠이 기둥을 양쪽에서 잡는 방식, 눕혀도 되는 방식)으로 바꿨을 때의 대략 앞면 깊이와 손잡이 꼬치 끝(mm).
    홈 깊이 = 기둥이 기울어 앞뒤로 움직이는 양 둘 + 걸림 2 mm, 홈 바닥 살 2 mm. 홈 캠 원판 반지름 = 기둥 중심이 그리는 길의 가장 먼 곳(캠 꼭대기 + 기둥 반지름 둘) + 살 2 mm,
    이 원판이 막대 둘이 지나는 자리까지 닿아 막대를 캠 층 밖(앞)으로 옮겨야 함."""
    depth = 2 * max(DT_B, DT_F) + 2.0 + 2.0
    disc_r = CAM_R + 2 * RR + 2.0
    reach_x = C[0] - disc_r
    rods_hit = reach_x < max(pin_xy(alpha_range()[1], PIN_F)[0], 0.0) + ROD_W / 2
    face = CF1 + (depth - TC_B) + (max(depth, H_DEPTH) - TC_F) + (2 * (TR + 1.4) if rods_hit else 0.0)
    return dict(depth=depth, disc_r=disc_r, reach_x=reach_x, rods_hit=rods_hit, face=face, tip=face + HANDLE_LEN - H_DEPTH)


# ═════════════════ 검사 ═════════════════
def row_holes():
    names = [K.name_of(*p) for p in (P, C, GB, GF)]
    mp = math.dist(P, M_P) - math.dist(SHIFT, (0, 0))
    return K.row(f"꼬치 자리가 모두 뒤판 구멍 위(지레 축 {P_H}, 캠 축 {C_H}, 뒤 막대 안내 {GB_H}, 앞 막대 안내 {GF_H}). 지레 굴대와 캠 굴대는 받침 한 몸이라 서로 어긋나지 않음",
                 names == [P_H, C_H, GB_H, GF_H] and abs(mp) < 1e-9,
                 f"{', '.join(names)}. 받침점·캠 축을 같이 ({SHIFT[0]:g}, {SHIFT[1]:g}) mm 옮겨 두 곳 모두 구멍에 앉힘(둘 사이 {math.dist(P, C):.2f} mm = 모델 {math.dist(M_P, M_C):.2f}). "
                 f"막대 안내는 모델 구멍 {tuple(round(v, 1) for v in M_GB)}·{tuple(round(v, 1) for v in M_GF)} 에서 {math.dist(GB, (M_GB[0] + SHIFT[0], M_GB[1] + SHIFT[1])):.1f}·{math.dist(GF, (M_GF[0] + SHIFT[0], M_GF[1] + SHIFT[1])):.1f} mm 옮김")


def row_original():
    zb, zf = (CB0 + CB1) / 2, (CF0 + CF1) / 2
    rb = cam_radial(cam_b_solid(0.0), zb)
    rf = cam_radial(cam_f_solid(0.0), zf)
    off = (rf[2] - rb[2]) % 360.0
    lb, lf = lever_b_solid(0.0), lever_f_solid(0.0)
    cb, cf = post_center(lb, POST_B1), post_center(lf, POST_F1)
    area = post_piece(lb, POST_B1)[1]
    r_post = math.sqrt(area / math.pi)
    hole_b = _hole_center(lb, (LB0 + LB1) / 2)
    hole_f = _hole_center(lf, (LF0 + LF1) / 2)
    rb_len = -rod_b_local().bounding_box()[1]
    rf_len = -rod_f_local().bounding_box()[1]
    ok = (abs(rb[0] - RBASE) < 0.05 and abs(rb[1] - CAM_R) < 0.05 and abs(rf[0] - RBASE) < 0.05 and abs(rf[1] - CAM_R) < 0.05 and abs(off - OFFSET_DEG) < 0.6
          and abs(math.dist(P, cb) - L_LEV) < 0.01 and abs(math.dist(P, cf) - L_LEV) < 0.01 and abs(r_post - RR) < 0.05
          and abs(hole_b - PIN_B) < 0.01 and abs(hole_f - PIN_F) < 0.01 and abs(rb_len - ROD_B) < 0.01 and abs(rf_len - ROD_F) < 0.01)
    return K.row("원본과 같은 치수(만든 입체를 잘라 잼): 달걀 꼴 캠 둘(바탕 원 13, 꼭대기 36, 혹 반각 120도), 두 캠이 어긋난 각 115도, 지레 길이 126(받침점 ~ 굴림 바퀴 중심), 굴림 바퀴 반지름 7.5, "
                 "막대가 매달린 곳(받침점에서 72·83), 막대 길이 57.5·72.5",
                 ok, f"바탕 원 {rb[0]:.2f}·{rf[0]:.2f}, 꼭대기 {rb[1]:.2f}·{rf[1]:.2f}, 어긋난 각 {off:.2f}도(뒤 캠 꼭대기 {rb[2]:.1f}도, 앞 {rf[2]:.1f}도), 지레 길이 {math.dist(P, cb):.3f}·{math.dist(P, cf):.3f}, "
                 f"굴림 바퀴 반지름 {r_post:.3f}, 핀 자리 {hole_b:.2f}·{hole_f:.2f}, 막대 길이 {rb_len:.1f}·{rf_len:.1f}")


def _hole_center(lever, z):
    g = unary_union(_slices(K.D.man_slice(lever, z)))
    best = None
    for p in _slices(g):
        for ring in p.interiors:
            c = Polygon(ring).centroid
            if abs(c.y - P[1]) < 0.5 and math.dist((c.x, c.y), P) > 20.0:
                best = math.dist((c.x, c.y), P)
    return best


def row_motion():
    cv, mc, ss = curves(), model_curves(), stroke_stats()
    dev = max(max(abs(c[1] - m[1]), abs(c[2] - m[2])) for c, m in zip(cv, mc))
    ab = [c[1] for c in cv]
    af = [c[2] for c in cv]
    amin, amax = min(ab + af), max(ab + af)
    dpin = max(max(abs(c[3][1] - m[3][1]), abs(c[4][1] - m[4][1])) for c, m in zip(cv, mc))
    ok = (dev < 0.02 and abs(amin - ALPHA_MIN) < 0.02 and abs(amax - ALPHA_MAX) < 0.02 and abs(ss["sb"] - STROKE_B) < 0.05 and abs(ss["sf"] - STROKE_F) < 0.05 and dpin < 0.05)
    return K.row("막대 움직임이 원본과 같음: 한 바퀴 5도마다 실제 입체(캠 단면·지레 기둥 단면·막대 핀 단면)로 잰 지레 각과 막대 핀 높이를, 원본 식(키트 followerAngle 과 같은 방법: 바퀴 중심에서 캠 테까지 거리)으로 푼 값과 견줌. "
                 "행정은 모델 값(0.271 = 13.55, 0.313 = 15.65)",
                 ok, f"지레 각 {amin:.2f}~{amax:.2f}도(모델 {ALPHA_MIN}~{ALPHA_MAX}), 원본 식과 지레 각 차이 가장 큼 {dev:.4f}도, 핀 높이 차이 {dpin:.4f} mm. "
                 f"뒤 막대 핀 높이 {ss['yb'][0]:.2f}~{ss['yb'][1]:.2f}(행정 {ss['sb']:.2f}, 모델 {STROKE_B:.2f}), 앞 막대 {ss['yf'][0]:.2f}~{ss['yf'][1]:.2f}(행정 {ss['sf']:.2f}, 모델 {STROKE_F:.2f}), "
                 f"핀이 옆으로 {ss['xb'][1] - ss['xb'][0]:.2f}·{ss['xf'][1] - ss['xf'][0]:.2f} mm 끌려가는 것은 막대가 안내 꼬치 둘레로 기울어 흡수")


def row_dkey():
    cf = cam_f_local().rotate((0, 0, NOSE_F0))
    free, first = [], None
    for k in range(0, 360, 5):
        v = _vol(cam_b_local().rotate((0, 0, NOSE_B0 + k)), cf)
        if v < 0.01:
            free.append(k)
    for k in range(1, 40):
        if _vol(cam_b_local().rotate((0, 0, NOSE_B0 + 0.5 * k)), cf) >= 0.01:
            first = 0.5 * k
            break
    return K.row("두 캠이 반달 꼴로 한 몸처럼 물려 어긋난 각이 틀리게 끼워질 수 없음: 뒤 캠 허브(반달 꼴 납작면 하나)를 앞 캠 반달 꼴 홈에 5도마다 돌려 넣어 보고, 겹치지 않는 자세가 하나뿐인지 잼",
                 all(k <= 10 or k >= 350 for k in free) and 0 in free and first is not None, f"겹치지 않는 자세 {free}(5도마다 72가지 중), 0도에서 {first}도 이상 돌리면 겹침(반달 꼴 끼움이 헐거운 각), 허브 납작면 {FLAT_DF} mm, 홈 깊이 {SOCK_D} mm")


def row_overlap():
    st0 = statics()
    worst, where, npair = 0.0, "", 0
    for k in range(24):
        c = 15.0 * k
        dyn = dynamics(c)
        order = list(dyn)
        for i_, a_ in enumerate(order):
            for b_, m_ in [(b, dyn[b]) for b in order[i_ + 1:]] + [(b, m) for b, m in st0.items() if b not in ("뒤판", "바닥판") or a_ in ("손잡이 꼬치", "앞 캠", "뒤 캠", "앞 지레", "뒤 지레", "앞 막대", "뒤 막대")]:
                v = _vol(dyn[a_], m_)
                npair += 1
                if v > worst:
                    worst, where = v, f"{_wa(a_)} {b_}({c:.0f}도)"
    return K.row("부품끼리 겹침 0: 뒤·앞 캠, 손잡이 꼬치, 뒤·앞 지레(기둥 포함), 뒤·앞 막대(핀 포함)와 받침·꼬치 넷·축 빗장·막대 덮개·넓은 고리·고리·뒤판·바닥판을 쌍마다 따로(한 바퀴 24자세, 기둥은 캠 테에 꼭 닿는 자세, "
                 f"{npair}쌍). 캠과 굴대, 허브와 굴대, 핀과 구멍, 막대 홈과 꼬치, 반달 꼴 끼움도 합치지 않고 따로 잼",
                 worst < 0.01, f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}")


ALLOWED = {frozenset(x) for x in [
    ("뒤 캠", "뒤 지레"), ("앞 캠", "앞 지레"), ("뒤 캠", "받침"), ("앞 캠", "받침"), ("뒤 지레", "받침"), ("앞 지레", "받침"),
    ("뒤 캠", "앞 캠"), ("뒤 지레", "뒤 막대"), ("앞 지레", "앞 막대"), ("뒤 막대", "뒤 안내 꼬치"), ("앞 막대", "앞 안내 꼬치"),
    ("손잡이 꼬치", "앞 캠"), ("뒤 지레", "지레 축 꼬치"), ("앞 지레", "지레 축 꼬치"), ("뒤 캠", "캠 축 꼬치"), ("앞 캠", "캠 축 꼬치"),
    ("뒤 막대", "막대 덮개"), ("앞 막대", "넓은 고리"), ("앞 캠", "축 빗장"), ("앞 지레", "지레 앞 고리")]}


def row_gaps():
    """닿으면 안 되는 쌍의 가장 좁은 틈. 일부러 닿거나 헐겁게 끼는 쌍(기둥-캠 테, 굴대-구멍, 핀-구멍, 막대 홈-꼬치, 반달 꼴, 손잡이 구멍, 고리-막대)은 표로 따로"""
    st0 = statics()
    tight = {}
    for k in range(12):
        c = 30.0 * k
        dyn = dynamics(c)
        order = list(dyn)
        for i_, a_ in enumerate(order):
            for b_, m_ in [(b, dyn[b]) for b in order[i_ + 1:]] + [(b, m) for b, m in st0.items() if b not in ("뒤판", "바닥판")]:
                g = float(dyn[a_].min_gap(m_, 5.0))
                key = frozenset((a_, b_))
                tight[key] = min(tight.get(key, 9.0), g)
    bad = {tuple(sorted(k)): v for k, v in tight.items() if v < 0.29 and k not in ALLOWED}
    closed = {tuple(sorted(k)): v for k, v in tight.items() if k in ALLOWED}
    hubs = tight.get(frozenset(("뒤 지레", "앞 지레")), 9.0)
    ok = not bad and hubs >= 0.3
    return K.row("닿으면 안 되는 부품 사이가 모두 0.3 mm 넘게 벌어져 있음(한 바퀴 12자세, 실제 입체 사이 가장 가까운 거리). 캠과 지레, 지레와 받침, 막대와 지레·고리 사이 틈이 닫혀 있지 않음",
                 ok, ("좁은 쌍 없음. " if not bad else f"좁은 쌍 {bad}. ") + f"뒤·앞 지레 허브 사이 {hubs:.2f}. 일부러 맞닿는·헐겁게 끼는 쌍의 가장 좁은 틈: "
                 + ", ".join(f"{a}-{b} {v:.2f}" for (a, b), v in sorted(closed.items(), key=lambda x: x[1])[:8]) + " mm")


def _tilt_parts(c):
    """한 자세에서 부품마다 (이름, 입체, 기울임 중심 d, 기울임 각도(도), 기울임 중심 xy)"""
    ab, af = alphas(c)
    th = lambda ln: math.degrees(CLR / ln)
    return [("뒤 지레", lever_b_solid(ab), (LB0 + HUB_B1) / 2, th(HUB_B1 - LB0), P),
            ("앞 지레", lever_f_solid(af), (LF0 + HUB_F1) / 2, th(HUB_F1 - LF0), P),
            ("뒤 캠", cam_b_solid(c), (CB0 + HUB_CB_TOP) / 2, th(HUB_CB_TOP - CB0), C),
            ("앞 캠", cam_f_solid(c), (CF0 + CF1) / 2, max(th(TC_F), cam_play_deg()), C)]


def row_tilt():
    """굴대 구멍 틈 때문에 기울어도(입체를 실제로 기울여 잼) 이웃 부품에 안 닿음. 기둥과 캠 판은 맞닿는 사이라 따로 걸림 길이를 잼"""
    st0 = statics()
    worst, where, n_ = 0.0, "", 0
    for c in (0.0, 45.0, 90.0, 135.0, 180.0, 225.0, 270.0, 315.0):
        dyn = dynamics(c)
        for nm, m, dc, ang, xy in _tilt_parts(c):
            for axd in (0.0, 90.0):
                for sg in (1, -1):
                    t = _tilt(m, xy[0], xy[1], dc, axd, sg * ang)
                    others = [(b, v) for b, v in dyn.items() if b != nm and not ({nm, b} <= {"뒤 지레", "뒤 캠"} or {nm, b} <= {"앞 지레", "앞 캠"})]
                    others += [(b, v) for b, v in st0.items() if b not in ("뒤판", "바닥판", "받침", "캠 축 꼬치", "지레 축 꼬치")]
                    for b, v in others:
                        if nm.endswith("캠") and b == "손잡이 꼬치" or nm == "앞 캠" and b == "뒤 캠" or nm == "뒤 캠" and b == "앞 캠":
                            continue
                        if nm == "뒤 지레" and b == "뒤 막대" or nm == "앞 지레" and b == "앞 막대" or nm == "앞 캠" and b == "축 빗장":     # 빗장은 앞 캠이 기우는 것을 막는 곳(닿아야 막음)
                            continue
                        vol = _vol(t, v)
                        n_ += 1
                        if vol > worst:
                            worst, where = vol, f"{_wa(nm)} {b}({c:.0f}도)"
    eng_b, eng_f = POST_B1 - DT_B - CB0, POST_F1 - DT_F - CF0
    front_b, front_f = CB1 - (POST_B1 + DT_B), CF1 - (POST_F1 + DT_F)
    tg = both_tilt_gap()
    ok = worst < 0.01 and min(eng_b, eng_f) >= 1.5 and min(front_b, front_f) >= 0.0 and tg[0] >= 0.3
    return K.row("기울어도 걸리지 않음(굴대 구멍 틈 0.3 나누기 구멍 길이만큼 입체를 네 방향으로 기울여 잼, 한 바퀴 8자세): 지레·캠이 막대·고리·꼬치·다른 지레·다른 캠에 안 닿음. 기둥은 가장 뒤로 기운 때도 캠 판에 1.5 mm 넘게 걸리고, "
                 "가장 앞으로 기운 때도 캠 앞면을 넘지 않음. 앞 캠과 앞 지레가 서로 다가가는 쪽으로 함께 가장 많이 기울고 밀려도 두 판 사이 0.3 mm 이상",
                 ok, f"{n_}쌍 재어 겹친 부피 가장 큼 {worst:.4f} 세제곱 mm {where}. 기울기: 뒤 지레 {math.degrees(CLR / (HUB_B1 - LB0)):.2f}도(끝이 앞뒤로 {DT_B:.2f} mm), "
                 f"앞 지레 {math.degrees(CLR / (HUB_F1 - LF0)):.2f}도(앞뒤로 {DT_F:.2f}), 뒤 캠 {math.degrees(CLR / (HUB_CB_TOP - CB0)):.2f}도, 앞 캠 {max(math.degrees(CLR / TC_F), cam_play_deg()):.2f}도(뒤 캠과 축 빗장 사이에서 기울 수 있는 만큼까지). "
                 f"기둥이 캠 판에 걸린 길이 가장 짧을 때 뒤 {eng_b:.2f}·앞 {eng_f:.2f} mm, 가장 앞으로 기운 때 캠 앞면까지 남는 길이 {front_b:.2f}·{front_f:.2f} mm. "
                 f"앞 캠과 앞 지레가 함께 가장 나쁘게 기울 때 두 판 사이 {tg[0]:.2f} mm(캠 {tg[1]:.0f}도)")


def _tilt(m, cx, cy, cd, ax_deg, th_deg):
    """입체 m 을 점 (cx, cy, cd) 를 지나고 xy 평면에서 ax_deg 방향인 축 둘레로 th_deg 만큼 기울임"""
    t = m.translate((-cx, -cy, -cd)).rotate((0, 0, -ax_deg)).rotate((th_deg, 0, 0)).rotate((0, 0, ax_deg))
    return t.translate((cx, cy, cd))


def row_lock():
    mu_rb = _bisect_mu(lambda m: rod_lock_scan(m, "뒤"))
    mu_rf = _bisect_mu(lambda m: rod_lock_scan(m, "앞"))
    mu_cam, gmax = lever_cam_lock_mu()
    lk = lever_lock_scan()
    ok = min(mu_rb, mu_rf, lk[0]) >= MU_LOCK * 1.1
    return K.row(f"막대 안내와 지레·막대 이음, 캠이 기둥을 미는 곳이 잠기지 않음: 핀(지름 8)에 매달린 막대가 안내 꼬치 벽에 닿는 모든 자세(눈~꼬치 거리 가장 짧을 때·긴 때, 꼬치 위·아래 끝, 두 쪽 벽, 오르내림, 핀 마찰 두 방향, 한 바퀴 전체)로 "
                 f"힘·돌림힘 균형을 풀고, 지레가 오르는 모든 자세(두 캠, 앞으로·거꾸로 돌림, 0.5도마다)에서 캠–기둥 미끄럼 마찰과 지레 굴대 마찰을 같은 마찰 계수로 넣어, 잠기기 시작하는 마찰 계수가 {MU_LOCK:g} 의 1.1배({MU_LOCK * 1.1:.3f}) 이상",
                 ok, f"뒤 막대 {mu_rb:.2f}, 앞 막대 {mu_rf:.2f}, 캠이 기둥을 미는 곳 {lk[0]:.3f}({lk[1]} 캠, 캠 {lk[2]:.1f}도, {'앞으로' if lk[3] > 0 else '거꾸로'} 돌릴 때, 압력각 {lk[4]:.1f}도. "
                 f"굴대 마찰을 빼고 압력각만 본 값은 {mu_cam:.2f}, 가장 큰 압력각 {gmax:.1f}도). "
                 f"0.5 에서 안내 꼬치가 막는 마찰은 미는 힘의 {rod_lock_scan(0.5, '뒤'):.2f}배(뒤)·{rod_lock_scan(0.5, '앞'):.2f}배(앞). 막대 판의 긴 홈 폭 {SLOT_W:g}(꼬치 {K.SKEWER_D:g}), "
                 f"핀 구멍 놀음 {(PINHOLE_D - PIN_D) / 2:g} mm. 지레 끝이 호를 그려 막대를 옆으로 {stroke_stats()['xb'][1] - stroke_stats()['xb'][0]:.2f}·{stroke_stats()['xf'][1] - stroke_stats()['xf'][0]:.2f} mm 끌어도 "
                 f"막대가 안내 꼬치 둘레로 뒤 {rod_tilt_range()['뒤'][0]:.1f}~{rod_tilt_range()['뒤'][1]:.1f}도, 앞 {rod_tilt_range()['앞'][0]:.1f}~{rod_tilt_range()['앞'][1]:.1f}도 기울어 따라감"
                 f"(홈 폭 여유로 옆으로 더 흔들리는 각 뒤 {math.degrees(math.atan((SLOT_W - K.SKEWER_D) / 2 / eye_dist_range(PIN_B, GB)[0])):.1f}·앞 {math.degrees(math.atan((SLOT_W - K.SKEWER_D) / 2 / eye_dist_range(PIN_F, GF)[0])):.1f}도, "
                 f"막대는 무게로 늘 핀 위에 걸려 오르내림에 헛도는 양 없음. 긴 홈 길이가 눈~꼬치 거리 변화 {eye_dist_range(PIN_B, GB)[1] - eye_dist_range(PIN_B, GB)[0]:.1f}·{eye_dist_range(PIN_F, GF)[1] - eye_dist_range(PIN_F, GF)[0]:.1f} mm 를 덮음)")


def row_weight():
    wms = {mu: weight_margin(mu) for mu in MU_LIST + (MU_LOCK,)}
    gst = groove_estimate()
    fr = follow_report(0.5)
    ro = return_options()
    ok = (min(v[0] for wm in wms.values() for v in wm.values()) >= 5.0 and min(v[0] for v in fr.values()) >= 0.5
          and gst["tip"] > 60.0 and ro["bmax"] - ro["bmin"] > 2 * CLR and ro["room"] < ro["need"])
    wm = wms[0.5]
    return K.row("원본은 무게로 내려온다(되돌림 스프링 없음): 캠이 물러날 때 무게 대 마찰 여유가 5배 이상(지레 + 매달린 막대의 무게 돌림힘 대 지레 굴대·막대 핀·기운 막대가 안내 꼬치 벽을 누르는 마찰 돌림힘, "
                 f"마찰 0.3·0.5·{MU_LOCK:g} 각각, 지레 각 전 범위, 속이 꽉 찬 무게의 0.4배로 가장 가볍게 봄), 손으로 빨리 돌려도 1초에 반 바퀴까지는 무게가 주는 가속도의 5분의 1 안에서 캠을 따라 내려옴. "
                 "부품을 늘리지 않고 눕혀도 되게 하는 길 셋(지레의 평평한 두 턱, 캠 옆면 얕은 턱과 기둥 귀, 홈 캠)이 안 되는 까닭을 숫자로",
                 ok, "무게 대 마찰(가장 나쁜 지레 각): " + ", ".join(f"마찰 {mu:g} 뒤 {w['뒤'][0]:.1f}배·앞 {w['앞'][0]:.1f}배" for mu, w in wms.items())
                 + f"(마찰 0.5 에서 무게 돌림힘 {wm['뒤'][1]:.2f}·{wm['앞'][1]:.2f}, 마찰 돌림힘 {wm['뒤'][2]:.2f}·{wm['앞'][2]:.2f} 뉴턴밀리미터). "
                 f"질량 뒤 지레 {wm['뒤'][3]:.1f} g·막대 {wm['뒤'][4]:.1f} g, 앞 지레 {wm['앞'][3]:.1f} g·막대 {wm['앞'][4]:.1f} g. "
                 f"캠에 실려 내려오는 자세에서는 캠 테 마찰이 캠이 받치는 힘에서 생겨 그 힘과 함께 줄어(캠이 물러나면 함께 0) 지레를 붙잡지 못해요. "
                 f"따라 내려오는 빠르기: 무게가 주는 아래쪽 각가속도(1초마다 1초에 몇 라디안씩 빨라지나) 뒤 {fr['뒤'][3]:.0f}·앞 {fr['앞'][3]:.0f}, 그 5분의 1 이 되는 빠르기 1초에 {min(v[0] for v in fr.values()):.2f} 바퀴, "
                 f"1초에 {min(v[1] for v in fr.values()):.2f} 바퀴보다 빠르면 지레가 캠에서 잠깐 떠요(캠 {fr['뒤'][2]:.0f}도 쪽에서 가장 급하게 내려감). "
                 f"평평한 두 턱: 캠 세로 폭이 도는 동안 {ro['bmin']:.1f}~{ro['bmax']:.1f} mm 로 변해 두 턱이 늘 함께 닿을 수 없음. "
                 f"얕은 턱과 귀: 바탕 원 쪽에서 굴대 구멍 벽 밖에 {ro['room']:.2f} mm 뿐인데 턱 벽 2, 귀 4, 틈을 더해 {ro['need']:.1f} mm 필요. "
                 f"홈 캠: 홈 깊이 {gst['depth']:.1f}, 원판 반지름 {gst['disc_r']:.1f}(왼쪽 끝 x = {gst['reach_x']:.1f} 라 막대 자리까지 닿아 막대를 캠 앞으로 옮겨야 함), "
                 f"앞면 약 {gst['face']:.1f} mm(지금 {CF1:.1f}), 손잡이 꼬치 끝 약 {gst['tip']:.1f} mm 로 60 mm 를 넘음")


def row_stress():
    b = stress_report()
    it = stress_items()
    lim_p, lim_v, lim_s = 15.0 / 1.1, 10.0 / 1.1, SK_LIMIT / 1.1
    ok = (b["bar"][0] < lim_p and b["eye"][0] < lim_p and b["pin"][0] < lim_v and b["post"][0] < lim_v and it["cj"] < lim_v and it["pj"] < lim_v
          and it["hsk"] < lim_s and it["axs"] < lim_s and it["hole"] < 10.0 and it["key"] < lim_p and it["hub"] < lim_p)
    return K.row("손 10 뉴턴으로 막대 하나를 붙잡아 둔 채 억지로 돌려도(뒤·앞 지레 각각, 앞으로·거꾸로, 한 바퀴 내내, 마찰 0.3·0.5, 캠 마찰 방향 두 가지) 힘이 지나가는 길 전체가 버팀: "
                 "지레 막대(판 안쪽으로 굽힘 + 전단 + 막대 방향 힘을 한꺼번에 본 폰 미제스 응력, 구멍 둘레 응력 집중 2배)·막대 눈은 15의 1.1분의 1 아래, 세워 뽑은 핀·기둥·두 굴대는 10의 1.1분의 1 아래, 꼬치는 대나무 한도 "
                 f"{SK_LIMIT:g}의 1.1분의 1 아래",
                 ok, f"캠이 기둥을 미는 힘 가장 커서 {b['N'][0]:.0f} 뉴턴({b['N'][1]}, 손 돌림힘 {it['T']:g} 뉴턴밀리미터), 압력각이 가장 큰 자리({_GMAX:.0f}도 근처)에서는 {b['Ng']:.0f} 뉴턴, 막대가 핀을 붙잡는 힘 {b['Fp']:.0f} 뉴턴, 지레 굴대 받침힘 {b['piv'][0]:.0f} 뉴턴. "
                 f"지레 막대 {b['bar'][0]:.1f}({b['bar'][1]}), 막대 눈 {b['eye'][0]:.1f}, 핀 {b['pin'][0]:.1f}(지름 {PIN_D:g}), 기둥 {b['post'][0]:.1f}, 캠 굴대 뿌리 {it['cj']:.1f}, 지레 굴대 뿌리 {it['pj']:.1f}, "
                 f"반달 꼴 끼움 누름 {it['key']:.1f}, 허브 비틀림 {it['hub']:.2f}, 손잡이 구멍 벽 누름 {it['hole']:.1f}, 손잡이 꼬치 {it['hsk']:.1f}, 축 꼬치 {it['axs']:.1f}"
                 f"(굴대와 함께 휘어 굽힘의 100 가운데 {it['share_c'] * 100:.0f} 만 받음) — 모두 1 제곱밀리미터당 뉴턴")


def row_stack():
    ring_front = lambda r0: r0 + RING_T
    sk = lambda k, r0: SK_LEN[k] - SK_BACK - ring_front(r0)
    c_out = SK_LEN["c"] - SK_BACK - HEAD_TOP
    prot = [sk("p", P_RING0), SK_LEN["gb"] - SK_BACK - GB_RING0 - COVER_T, SK_LEN["gf"] - SK_BACK - GF_RING0 - WIDE_H]
    gaps = dict(뒤지레_캠=CB0 - LB1, 뒤캠_앞막대=RFT0 - CB1, 앞막대_앞지레=LF0 - RFT1, 앞지레_앞캠=CF0 - LF1, 받침_뒤지레=LB0 - PAD_T, 뒤지레허브_앞지레=LF0 - HUB_B1)
    ok = (all(4.5 <= v <= 9.0 for v in prot) and min(gaps.values()) >= 0.35 and 1.0 <= c_out <= 5.0 and HEAD_TOP <= 60.0 and PJ_TIP <= HUB_F1 - 0.2 and COLLAR_TOP <= CB0 - 0.1
          and max(SK_LEN["c"], SK_LEN["p"], SK_LEN["gb"], SK_LEN["gf"]) - SK_BACK <= 60.0 and BAR_Z0 >= CF1 + 0.1 - 1e-9 and P_RING0 >= HUB_F2 and GB_RING0 >= RBK1 and GF_RING0 >= RFT1)
    return K.row("앞뒤 쌓기: 뒤에서 앞으로 받침 판, 뒤 지레, 뒤 캠(곁에 뒤 막대), 앞 막대, 앞 지레, 앞 캠, 축 빗장. 고리·막대 덮개·넓은 고리는 각 꼬치 앞에 있고 꼬치는 그 앞으로 4.5~9 mm 나옴, 지레 굴대 끝은 허브의 좁은 구멍보다 뒤, 캠 축 꼬치는 굴대 끝 앞으로 1~5 mm 나옴, 꼬치 앞끝은 뒤판에서 60 mm 이내",
                 ok, f"받침 0~{PAD_T:g}, 뒤 지레 {LB0:g}~{LB1:g}(허브 ~{HUB_B1:g}, 기둥 ~{POST_B1:.1f}), 뒤 캠 {CB0:g}~{CB1:g}(허브 ~{HUB_CB_TOP:.1f}), 뒤 막대 {RBK0:g}~{RBK1:g}, 앞 막대 {RFT0:g}~{RFT1:g}, "
                 f"앞 지레 {LF0:g}~{LF1:g}(허브 ~{HUB_F2:.1f}, 기둥 ~{POST_F1:.1f}), 앞 캠 {CF0:.1f}~{CF1:.1f}, 축 빗장 {BAR_Z0:.1f}~{BAR_Z0 + BAR_T:.1f}, 캠 굴대 끝 {HEAD_TOP:.1f}(꼬치가 {c_out:.1f} 나옴). 꼬치가 고리 앞으로 나온 길이 지레 {prot[0]:.1f}, 뒤 안내 {prot[1]:.1f}, 앞 안내 {prot[2]:.1f}. "
                 "이웃 사이 틈: " + ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()))


def row_handle():
    hg, near, hb, hx_ok = 9e9, "", 9e9, True
    st0 = statics()
    for k in range(24):
        c = 15.0 * k
        hx, hy = handle_xy(c)
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, HANDLE_TIP - FINGER_LEN))
        dyn = dynamics(c)
        oth = dict(st0)
        oth.update({n_: v for n_, v in dyn.items() if n_ != "손잡이 꼬치"})
        for n_, o in oth.items():
            d_ = float(finger.min_gap(o, 30.0))
            if d_ < hg:
                hg, near = d_, n_
        hb = min(hb, hy - FINGER_D / 2 - K.BASE_TOP)
        hx_ok = hx_ok and K.BOARD_X[0] + FINGER_D / 2 <= hx <= K.BOARD_X[1] - FINGER_D / 2
    bg = boss_lever_gap()
    return K.row(f"손잡이: 꼬치 손잡이가 축에서 18 mm 이상, 구멍에 8 mm 이상 물림, 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 다른 부품·꼬치·고리·뒤판·바닥판에서 {FINGER_GAP:.1f} mm(12 mm 의 1.1배) 이상(24자세), "
                 "손잡이는 어느 자세에서도 뒤판 폭 안. 손잡이 구멍 돋움(앞 캠 판 뒤로 나와 앞 지레 판 층을 지남)이 앞 지레 판에서 2 mm 넘게 떨어짐(0.5도마다 한 바퀴, 앞 지레가 기운 몫을 뺌)",
                 HR >= 18.0 and H_DEPTH >= 8.0 and HANDLE_TIP <= 60.0 and hg >= FINGER_GAP and hb >= FINGER_GAP and hx_ok and bg[0] >= 2.0,
                 f"축에서 {HR:g} mm, 구멍에 {H_DEPTH:g} mm 물림(판 {TC_F:g} + 돋움), 꼬치 끝 뒤판에서 {HANDLE_TIP:.1f} mm, 손가락 원기둥은 가장 가까운 것({near})에서 {hg:.2f} mm, 가장 낮을 때 바닥판 위 {hb:.0f} mm. "
                 f"돋움(반지름 {HB_R:g}, 뒤끝 {HB_D0:.1f})과 앞 지레 판 사이 가장 좁을 때 {bg[0]:.2f} mm(캠 {bg[1]:.1f}도)")


FINGER_GAP = 12.0 * 1.1


def boss_lever_gap():
    """손잡이 돋움(앞 캠 꼭대기 방향, 축에서 HR)과 앞 지레 판 평면 윤곽 사이 가장 좁은 거리(돋움 반지름·앞 지레가 앞뒤로 기운 몫 빼고 — 기울기는 평면 위 거리를 거의 바꾸지 않지만 0.1 mm 를 덜어 둠)"""
    worst = (9e9, 0.0)
    for k in range(720):
        a = 0.5 * k
        hx, hy = handle_xy(a)
        d = affinity.rotate(_plan_cached(PIN_F), alphas(a)[1], origin=P).distance(Point(hx, hy)) - HB_R - 0.1
        if d < worst[0]:
            worst = (d, a)
    return worst


def row_path():
    """무대를 눕힌 채 앞에서 넣는 순서를 입체 경로로(한 부품씩 앞에서 뒤로 밀어 넣으며 이미 놓인 것들과 겹치는지)"""
    c0 = 0.0
    dyn = dynamics(c0)
    st0 = statics()
    sk = [gb_skewer(), gf_skewer(), p_skewer()]
    base = [st0["받침"]] + sk
    order = [("뒤 지레", ["뒤 지레"]), ("뒤 막대", ["뒤 막대", "막대 덮개"]), ("뒤 캠", ["뒤 캠"]), ("앞 막대", ["앞 막대", "넓은 고리"]),
             ("앞 지레", ["앞 지레", "지레 앞 고리"]), ("앞 캠", ["앞 캠"]), ("축 빗장", ["축 빗장", "캠 축 꼬치"]), ("손잡이", ["손잡이 꼬치"])]
    placed = list(base)
    q = {}
    for nm, items in order:
        for it in items:
            m = dyn[it] if it in dyn else st0[it]
            way = [(0.5 * j, 0.0, 0.0) for j in range(81)] if it == "축 빗장" else [(0.0, 0.0, dz) for dz in (40.0, 25.0, 12.0, 6.0, 3.0, 1.0, 0.0)]     # 빗장만 오른쪽에서 옆으로
            v = max(_vol(m.translate(w_), o) for w_ in way for o in placed)
            q[it] = v
        placed += [dyn[it] if it in dyn else st0[it] for it in items]
    return K.row("조립 순서가 입체 경로로 됨(무대를 뒤로 눕힌 채 앞에서 넣고, 축 빗장만 오른쪽에서 옆으로 밀어 넣음): 받침과 꼬치 셋, 뒤 지레(허브를 지레 굴대에), 뒤 막대(핀을 뒤 지레 구멍에, 긴 홈을 안내 꼬치에)와 고리, 뒤 캠(굴대에), 앞 막대와 고리, 앞 지레, 앞 캠(반달 꼴 홈을 허브에), 축 빗장(캠 굴대의 창에)과 캠 축 꼬치, 손잡이",
                 max(q.values()) < 0.01, "경로를 따라 겹친 부피 가장 큼 " + f"{max(q.values()):.4f} 세제곱 mm(" + ", ".join(f"{k_} {v_:.3f}" for k_, v_ in q.items()) + ")")


def row_pinch():
    """닫히는 틈(n130·n138 방식): 움직이는 부품이 다른 부품 쪽으로 다가가 닫히는 곳마다 닫는 힘이 무엇인지"""
    md = mass_data()
    w = {who: (md[f"{who} 지레"][0] + md[f"{who} 막대"][0]) * 9.81e-3 for who in ("뒤", "앞")}
    lo = alpha_range()[0]
    rod_low = {}
    for who, d_pin, gd, ln in (("뒤", PIN_B, GB, ROD_B), ("앞", PIN_F, GF, ROD_F)):
        e, th = rod_pose(d_pin, gd, lo)
        rod_low[who] = _rotp((e[0], e[1] - ln), th, e)[1] - ROD_W / 2 - K.BASE_TOP
    st0 = statics()
    lv = {"뒤": lever_b_solid(lo), "앞": lever_f_solid(lo)}
    under = {who: min(float(lv[who].min_gap(st0[nm], 30.0)) for nm in ("뒤 안내 꼬치", "앞 안내 꼬치", "막대 덮개", "넓은 고리")) for who in lv}
    cam_low = C[1] - CAM_R - K.BASE_TOP
    ok = min(rod_low.values()) > 0.0 and cam_low >= FINGER_GAP and min(under.values()) >= 0.3 and max(w.values()) < 0.2
    return K.row(f"닫히는 틈에 손가락이 끼어도 다치지 않음: 캠과 기둥 사이·지레와 안내 꼬치 사이는 지레와 막대 무게로만 닫히고(캠은 지레를 끌어 내리지 못함), 막대 아래 끝과 바닥판 사이도 무게로만 닫힘, 손으로 돌리는 캠은 바닥판에서 {FINGER_GAP:.1f} mm 넘게 떨어짐. "
                 "캠은 받침·뒤판·지레와 나란한 판이라 앞뒤 틈이 닫히지 않음",
                 ok, f"닫는 힘은 지레와 막대 무게 뒤 {w['뒤']:.3f}·앞 {w['앞']:.3f} 뉴턴뿐(캠과 기둥 사이에 손가락이 들어가면 지레가 들려요). 지레가 가장 내려왔을 때 안내 꼬치·고리까지 뒤 {under['뒤']:.1f}·앞 {under['앞']:.1f} mm. "
                 f"막대 아래 끝이 가장 내려왔을 때 바닥판 위 뒤 {rod_low['뒤']:.1f}·앞 {rod_low['앞']:.1f} mm, 캠 아래 끝 바닥판 위 {cam_low:.1f} mm")


def plans_for_wall():
    return {"받침": base_plan(), "뒤 지레": lever_plan(PIN_B), "앞 지레": lever_plan(PIN_F), "뒤 캠": LOBE.difference(bore0()), "앞 캠": LOBE.difference(bore0()).difference(K.fit_hole(HR, 0.0)),
            "뒤 막대": rod_plan(PIN_B, GB, ROD_B), "앞 막대": rod_plan(PIN_F, GF, ROD_F), "축 빗장": bar_plan(), "막대 덮개": cover_plan()}


def row_wall():
    plans = plans_for_wall()
    thin = {k_: K.D.thin_area(v_, 2.0) for k_, v_ in plans.items()}
    w_min = {k_: K.min_wall(v_) for k_, v_ in plans.items()}
    wl = {"캠 굴대 벽": JD / 2 - K.FIT_D / 2, "허브 벽": HUB_R - BORE_D / 2, "반달 꼴 허브 납작면 벽": FLAT_DF - BORE_D / 2, "앞 캠 반달 꼴 홈 둘레": RBASE - (HUB_R + 0.2),
          "막대 눈 벽": (ROD_W - PINHOLE_D) / 2, "막대 홈 옆 살": (ROD_W - SLOT_W) / 2, "손잡이 돋움 벽": HB_R - K.FIT_D / 2, "손잡이 돋움 바닥": HB_FLOOR, "받침 판": PAD_T, "받침 목 벽": COLLAR_R - JD / 2,
          "지레 판": LV_T, "막대 판": TR, "뒤 캠 판": TC_B, "축 빗장": BAR_T, "굴대 창 옆 기둥": JD / 2 - WIN_HW, "굴대 창 지붕": ROOF_T, "굴대 창 지붕의 구멍 옆": ROOF_HX - K.FIT_D / 2, "막대 덮개": COVER_T, "넓은 고리 판": WIDE_T, "넓은 고리 통": 5.0 - K.FIT_D / 2, "앞 지레 허브 앞": HUB_R - LIP_D / 2,
          "앞 캠 홈 바닥": TC_F - SOCK_D}
    return K.row("살 두께 2 mm 이상(받침 판·굴대·받침 목, 캠 판·허브·반달 꼴, 지레 판·막대·허브, 막대 눈·판·긴 홈 옆 살)",
                 min(wl.values()) >= 2.0 - 1e-9 and max(thin.values()) < 1.0 and min(w_min.values()) >= 2.0,
                 ", ".join(f"{k_} {v_:.1f}" for k_, v_ in wl.items()) + " mm. 가장 얇은 살(평면) " + ", ".join(f"{k_} {v_:.1f}" for k_, v_ in w_min.items())
                 + ". 2 mm 보다 얇은 곳의 넓이(제곱 mm): " + ", ".join(f"{k_} {v_:.2f}" for k_, v_ in thin.items()))


def row_stl():
    wt = {p_["file"]: _watertight(p_["make"]()) for p_ in PARTS}
    sizes = {}
    for p_ in PARTS:
        bb = p_["make"]().bounding_box()
        sizes[p_["file"]] = (max(bb[3] - bb[0], bb[4] - bb[1]), bb[2])
    short = lambda k: k.replace("149-", "").replace(".stl", "")
    r1 = K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안, 바닥 높이 0", all(wt.values()) and all(v[0] <= K.BED - 6 and abs(v[1]) < 1e-6 for v in sizes.values()),
               ", ".join(f"{short(k)} {'예' if v else '아니오'}({sizes[k][0]:.0f} mm)" for k, v in wt.items()))
    br = {p_["file"]: bridge_span(p_["make"]) for p_ in PARTS}
    r2 = K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)", all(v[0] <= 10.0 for v in br.values()),
               ", ".join(f"{short(k)} {v[0]:.1f} mm(높이 {v[1]:.1f})" for k, v in br.items()))
    return [r1, r2]


def check():
    rows = [row_holes(), row_original(), row_motion(), row_dkey(), row_overlap(), row_gaps(), row_tilt(), row_lock(), row_weight(), row_stress(), row_hold(), row_rod_pull(), row_peg(), row_pinch(), row_stack(), row_handle(), row_path(), row_wall()]
    rows += row_stl()
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    sk_txt = GUIDE["steps"][0]
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 꼬치 자르기 글의 길이·개수가 표와 같음, 뒤판 뒤로 2 mm 나옴, 꼬치 5개·부품 10개·고리 1개",
                      lens_ok and all(f"{ln} mm {n}개" in sk_txt for ln, n in _sk_totals().items()) and all(f"{ln} mm {n}개" in GUIDE_CAP0 for ln, n in _sk_totals().items())
                      and sum(s_["count"] for s_ in SKEWERS) == 5 and len(PARTS) == 10 and RINGS[2] == 1,
                      f"손잡이 {HANDLE_LEN} mm(구멍 바닥 {FACE - H_DEPTH:.1f} 에서 끝 {HANDLE_TIP:.1f}), 캠 축 {SK_LEN['c']} mm, 지레 축 {SK_LEN['p']} mm, 뒤 안내 {SK_LEN['gb']} mm, 앞 안내 {SK_LEN['gf']} mm. 고리는 얇은 것 {RINGS[2]}개"))
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [r_[0] + " " + r_[2] for r_ in rows]
    bad = [s for s in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "e-", "MPa") if any(s in t for t in texts)]
    rows.append(K.row("학생 글(검사 글 포함)에 화살표·곱셈·나눗셈·지름 기호·세제곱·퍼센트 같은 기호가 없음, 「원본은 무게로 내려온다」를 밝힘",
                      not bad and any("원본은 무게로 내려온다" in t for t in texts), "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 학생 글 ═════════════════
def lever_axis_gap():
    """앞 지레 판이 캠 축에서 가장 가까이 오는 거리(지레 각 범위 전체) — 원본 층 순서(앞 지레가 앞 캠 앞)일 때 손잡이가 지레에 걸리는지 보려고"""
    lo, hi = alpha_range()
    return min(affinity.rotate(_plan_cached(PIN_F), lo + (hi - lo) * k / 20.0, origin=P).distance(Point(*C)) for k in range(21))


_SS = stroke_stats()
_WMS = {mu: weight_margin(mu) for mu in MU_LIST + (MU_LOCK,)}
_GE = groove_estimate()
_MUC, _GMAX = lever_cam_lock_mu()
_LK = lever_lock_scan()
_FR = follow_report(0.5)
_RO = return_options()
_LAG = lever_axis_gap()
_RT = rod_tilt_range()
_SK_CNT = ", ".join(f"{ln} mm {n}개" for ln, n in sorted(_sk_totals().items(), reverse=True))
_SK_USE = f"쓰는 곳은 손잡이에 {HANDLE_LEN} mm, 캠 축에 {SK_LEN['c']} mm, 지레 축에 {SK_LEN['p']} mm, 뒤 막대 안내에 {SK_LEN['gb']} mm, 앞 막대 안내에 {SK_LEN['gf']} mm 예요"
GUIDE_CAP0 = "꼬치 자르기 표대로 잘라요(" + ", ".join(f"{ln} mm {n}개" for ln, n in sorted(_sk_totals().items(), reverse=True)) + "). 무대를 뒤로 눕혀요."

GUIDE = dict(
    principle="캠은 돌면서 모양대로 다른 것을 밀어 올리는 판이에요. 여기서는 달걀 모양 캠 둘이 한 축에 꿰여 있어요. 지레는 한 점(받침점, 지레가 중심으로 삼는 점)을 중심으로 시소처럼 흔들리는 막대예요. "
              "두 지레는 받침점이 같아요. 각 지레 끝의 둥근 기둥이 캠 테두리에 얹혀 있어요. 캠이 돌면 기둥이 밀려 올라가 지레가 들려요. 캠의 볼록한 곳이 지나가면 지레는 제 무게로 내려와요. "
              f"지레 가운데 핀에 매달린 막대 둘은 곧은 길(안내 꼬치)을 따라 오르내려요. 두 캠은 축 둘레로 {OFFSET_DEG:g}도 어긋나 있어요. 그래서 한 막대가 올라갈 때 다른 막대는 쉬거나 내려와요. "
              f"한 바퀴 돌면 뒤 막대는 {_SS['sb']:.1f} mm 를 한 번 오르내려요. 앞 막대는 {_SS['sf']:.1f} mm 를 한 번 오르내려요. 지레는 무게로만 내려가요. 그래서 무대를 꼭 세워서 써요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {_SK_CNT}예요. {_SK_USE}. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 뒤로 눕혀 뒤판이 위를 보게 놓아요.",
        f"받침의 평평한 뒷면을 뒤판에 대요. 받침에는 굴대(부품을 끼워 돌리는 둥근 기둥) 둘과 작은 발 둘이 있어요. 받침의 굴대를 {P_H}(지레)와 {C_H}(캠)에 맞춰요. "
        f"{SK_LEN['p']} mm 꼬치를 {P_H} 굴대 구멍으로 뒤판까지 꼭 끼워요. "
        f"{SK_LEN['gb']} mm 꼬치는 {GB_H} 발 구멍으로, {SK_LEN['gf']} mm 꼬치는 {GF_H} 발 구멍으로 뒤판까지 꼭 끼워요. 꼬치 셋이 받침을 뒤판에 붙잡아요. {C_H} 굴대 구멍은 아직 비워 둬요.",
        f"뒤 지레의 허브(굴대에 끼우는 둥근 통)를 {P_H} 굴대에 끼워 끝까지 밀어요. 지레 끝의 둥근 기둥이 앞을 봐요. "
        f"뒤 막대의 핀을 뒤 지레의 둥근 구멍에 걸어요. 뒤 막대의 긴 홈을 {GB_H} 꼬치에 끼워요. "
        f"막대 덮개(구멍 둘이 난 작은 판)를 {GB_H} 꼬치와 {GF_H} 꼬치에 함께 끼워요. 뒤 막대 앞에 종이 두 장 두께만큼 틈을 남겨요. 덮개는 뒤 막대가 앞으로 나오지 않게 막아요.",
        f"뒤 캠을 {C_H} 굴대에 끼워요. 굴대 뿌리의 굵은 곳(받침 목이라고 불러요)에 닿을 때까지 밀어요. 반달 꼴(한쪽이 납작한 둥근 꼴) 허브가 앞을 봐요. "
        "뒤 지레의 기둥이 캠 테두리 위에 얹혀요. 손으로 돌려 보아 가볍게 돌아야 해요.",
        f"앞 막대의 긴 홈을 {GF_H} 꼬치에 끼워요. 앞 지레의 허브를 {P_H} 굴대에 끼워요. 이때 앞 막대 핀이 앞 지레의 둥근 구멍에 들어가게 해요. "
        f"넓은 고리의 넓은 면이 막대를 보게 {GF_H} 꼬치에 끼워요. 앞 막대 앞에 종이 두 장 두께만큼 틈을 남겨요. "
        f"멈춤 고리(꼬치에 끼워 부품이 빠지지 않게 막는 얇은 고리) 하나를 {P_H} 꼬치에 끼워 앞 지레 앞에 대요.",
        f"앞 캠 뒷면의 반달 꼴 홈을 뒤 캠 허브의 납작한 면에 맞춰 {C_H} 굴대에 끼워요. 두 캠의 각이 맞아야 들어가요. 앞 지레의 기둥이 앞 캠 테두리 위에 얹혀요.",
        f"굴대 끝에 네모난 창이 보여요. 축 빗장(문빗장처럼 가로질러 막는 납작한 막대)을 이 창에 오른쪽에서 밀어 넣어요. 빗장의 구멍이 굴대 가운데에 오면 {SK_LEN['c']} mm 꼬치를 {C_H} 굴대 구멍으로 넣어요. "
        "꼬치가 빗장 구멍을 지나 뒤판까지 가게 꼭 끼워요. 이제 빗장도 앞 캠도 앞으로 빠지지 않아요. 앞 캠이 술술 도는지 돌려 봐요.",
        f"{HANDLE_LEN} mm 꼬치를 앞 캠 앞면의 구멍에 끝까지 꽂아요. 이 꼬치가 손잡이예요.",
        "무대를 일으켜 세우고 손잡이를 천천히 돌려요. 두 막대가 번갈아 오르내려요. 반대 방향으로도 돌려 봐요.",
    ],
    ask=["손잡이를 한 바퀴 돌리는 동안 뒤 막대와 앞 막대는 각각 몇 번 올라가고 내려가나요? 한 막대가 가장 높을 때 다른 막대는 어디쯤 있나요?",
         "무대를 눕혀 놓고 돌리면 막대가 올라간 채 내려오지 않아요. 왜 그럴까요? 캠은 지레를 밀어 올릴 수만 있고 끌어 내릴 수는 없어요."],
    simplify=[
        "원본은 무게로 내려온다: 모델은 지레 끝의 굴림 바퀴(구르는 작은 바퀴)가 캠에 얹혀 있기만 해요. 지레와 막대가 제 무게로 캠을 따라 내려와요(되돌리는 용수철이 없어요). 이 모형도 같아서 세워서만 써요. "
        "부품을 늘리지 않고 눕혀도 되게 하는 방법 셋을 따져 보았어요. "
        f"첫째는 지레에 캠을 위아래로 감싸는 평평한 두 턱을 다는 방법이에요. 캠의 세로 폭이 도는 동안 {_RO['bmin']:.0f} mm 에서 {_RO['bmax']:.0f} mm 까지 변해요. 그래서 두 턱이 늘 함께 닿을 수 없어요. "
        f"둘째는 캠 옆면의 얕은 턱 안쪽에 기둥의 귀를 거는 방법이에요. 캠이 가장 가는 쪽(볼록한 곳이 없는 바탕 원)에서 굴대 구멍 벽 밖에 {_RO['room']:.1f} mm 밖에 없어요. 그래서 턱 벽과 귀가 들어가지 않아요. "
        f"셋째는 캠에 홈을 파 기둥을 양쪽에서 잡는 방법이에요. 캠 원판이 반지름 {_GE['disc_r']:.0f} mm 로 커져 막대 자리까지 닿아요. 또 손잡이 꼬치 끝이 약 {_GE['tip']:.0f} mm 로 60 mm 를 넘어요. 그래서 원본대로 무게로 내려오게 했어요.",
        f"무게로 잘 내려오는지 계산했어요. 속을 가장 적게 채운 경우로 따졌어요. 지레와 막대의 무게가 만드는 힘을 마찰 힘과 견줬어요. "
        f"마찰 힘은 둘을 합친 거예요. 하나는 굴대·핀의 마찰이고, 다른 하나는 비스듬히 기운 막대가 안내 꼬치를 누르는 마찰이에요. "
        f"무게의 힘은 마찰 힘보다 마찰 계수(얼마나 껄끄러운지를 나타내는 수) 0.3 에서 {min(v[0] for v in _WMS[0.3].values()):.0f}배 커요. 0.5 에서 {min(v[0] for v in _WMS[0.5].values()):.0f}배 커요. 아주 빡빡한 0.77 에서도 {min(v[0] for v in _WMS[MU_LOCK].values()):.0f}배 커요. "
        f"손잡이를 1초에 {min(v[0] for v in _FR.values()):.1f}바퀴까지는 넉넉히 따라 내려와요. 1초에 {min(v[1] for v in _FR.values()):.1f}바퀴보다 빨리 돌리면 지레가 캠에서 잠깐 떠요. 그러니 천천히 돌려요.",
        "굴림 바퀴는 지레 끝과 한 몸인 둥근 기둥으로 바꿨어요. 돌지 않고 캠 테두리를 미끄러지지만 모양은 같아요. 그래서 지레 움직임이 원본과 같아요(원본 식과 0.002도 안). "
        "미끄러지는 마찰 때문에 끼이지 않는지도 따졌어요. 캠과 기둥, 지레 굴대가 모두 같은 마찰일 때를 봤어요. "
        f"지레가 들리지 않고 끼이기 시작하는 마찰 계수는 {_LK[0]:.2f} 예요(손잡이를 반대로 돌릴 때 가장 나빠요). 아주 빡빡한 0.77 보다도 커요. 캠 테두리와 기둥을 사포로 매끈하게 다듬어요.",
        f"두 캠은 따로 뽑아 반달 꼴 끼움(납작한 면으로 서로 물리는 끼움)으로 물려요. 납작한 면이 하나라서 두 캠을 잘못된 각으로는 끼울 수 없어요. {OFFSET_DEG:g}도 어긋난 각으로만 들어가요. 끼움이 헐거워 약 3.5도 흔들릴 수 있어요. "
        "두 캠을 한 몸으로 하지 못한 까닭이 있어요. 앞 지레 판이 두 캠 사이에 끼어 있어요. 원본처럼 앞 지레를 앞 캠 앞에 두면 두 캠이 붙어요. "
        f"하지만 그러면 앞 지레 판이 캠 축에서 {_LAG:.0f} mm 까지 다가와요. 그러면 축에서 18 mm 넘게 떨어져 도는 손잡이 꼬치가 지레에 걸려요. "
        "두 캠 판을 겹쳐 한 번에 뽑으면 위 캠의 볼록한 곳이 허공에 떠요. 그러면 서포트(허공에 뜬 곳을 받치는 기둥)를 세워야 해요.",
        f"막대 안내는 모델의 뒤판 고리 둘 대신, 막대의 긴 홈이 {GB_H}·{GF_H} 꼬치를 지나게 했어요. 지레 끝은 호(둥근 길)를 그리며 움직여요. 그래서 핀을 옆으로 {_SS['xb'][1] - _SS['xb'][0]:.1f} mm, {_SS['xf'][1] - _SS['xf'][0]:.1f} mm 끌어요. "
        f"그러면 막대가 꼬치 둘레로 기울어 따라가요. 뒤 막대는 {_RT['뒤'][0]:.1f}도에서 {_RT['뒤'][1]:.1f}도, 앞 막대는 {_RT['앞'][0]:.1f}도에서 {_RT['앞'][1]:.1f}도 기울어요. "
        f"긴 홈이 꼬치보다 {SLOT_W - K.SKEWER_D:.1f} mm 넓어서 막대가 옆으로 조금 흔들릴 수 있어요. 그래도 막대는 늘 제 무게로 핀 위에 얹혀 걸려 있어요. "
        "그래서 오르내리는 길이는 줄지 않아요. 되돌릴 때 헛도는 양(막대가 따라오기 전에 헛도는 양)도 없어요.",
        f"받침점과 캠 축을 같이 옮겼어요. 오른쪽으로 5 mm, 위로 2.5 mm 옮겨 {P_H}와 {C_H} 에 정확히 앉혔어요(둘 사이 거리는 그대로예요). 막대 안내 구멍도 {GB_H}·{GF_H} 로 옮겼어요. "
        f"두 축은 꼬치가 아니라 받침과 한 몸인 지름 {JD:g} mm 굴대 위에서 돌아요. "
        "앞 캠 앞에는 고리 대신 축 빗장을 넣었어요. 손잡이를 앞으로 당기면 앞 캠이 기울면서 가운데를 세게 밀어요. 얇은 고리는 꼬치에 끼운 뻑뻑함으로만 버텨서 밀려 빠질 수 있어요. 빗장은 굴대의 창에 걸려서 빠지지 않아요. "
        "앞 지레는 허브 앞쪽 구멍이 좁아서 고리에 걸려요. "
        "두 막대 앞도 얇은 고리 대신 막대 덮개와 넓은 고리로 막았어요. 막대 아래 끝을 앞으로 당기면 막대가 지렛대가 되어 얇은 고리를 세게 밀어요. 더 아래쪽까지 덮으면 미는 힘이 작아져요. "
        "받침에는 아래 띠와 안내 꼬치 자리 발을 더했어요. 막대를 붙잡고 손잡이를 억지로 돌려도 받침이 뒤판에서 들뜨지 않게 하려는 거예요.",
    ],
    note="받침은 뒷면을 바닥에 놓고 뽑아요. 뒤 캠은 달걀 판을 바닥에 놓고 뽑아요. 앞 캠은 앞면을 바닥에 놓고 뽑아요(손잡이 구멍 둘레의 볼록한 돋움이 위로 와요). "
         "지레는 판의 뒷면을 바닥에 놓고 뽑아요. 막대는 핀이 위로 오게 눕혀 뽑아요. 축 빗장과 막대 덮개는 납작하게 놓고 뽑아요. 넓은 고리는 넓은 면을 바닥에 놓고 뽑아요. 모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. "
         "축 빗장이 굴대의 창에 안 들어가면 창 천장에 늘어진 실을 사포로 다듬어요. "
         "굴대 구멍이 굴대에 빡빡하면 사포로 살짝 다듬어요. 캠 테두리와 기둥은 매끈하게 다듬을수록 부드럽게 미끄러져요. "
         "채움(속을 채우는 정도)은 20퍼센트 이상, 바깥 벽은 3겹으로 해요. 굴대와 막대 핀은 세워 뽑혀서 벽 3겹이 꼭 필요해요.",
)


# ═════════════════ 그림 ═════════════════
C_CAM = ("#cfe5ff", "#1d4ed8")
C_BASE = ("#d3f0da", "#15803d")
C_SK = ("#d9b47a", "#6b4f2a")
C_RING = ("#dbe3ec", "#64748b")
C_BAR = ("#fecaca", "#b91c1c")
C_STOP = ("#fbcfe8", "#be185d")
C_ROD = ("#ede9fe", "#6d28d9")
C_LEV = ("#ccfbf1", "#0f766e")
PHI_FIG = 0.0                      # 그림 자세 = 판화 자세(모델 t = 1)


def base2d():
    g = unary_union([base_plan(), circ(JD / 2, 96, *P), circ(JD / 2, 96, *C), circ(COLLAR_R, 96, *C)])
    return g


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def wide2d():
    return circ(WIDE_R, 96, *GF).difference(K.fit_hole(*GF))


def bar2d():
    return affinity.translate(bar_plan(), *C)


def head2d():
    """캠 굴대 끝(창 지붕과 양쪽 기둥) — 축 빗장을 앞에서 덮음"""
    legs = circ(JD / 2, 96).difference(box(-9.0, -WIN_HW, 9.0, WIN_HW))
    roof = circ(JD / 2, 96).intersection(box(-ROOF_HX, -9.0, ROOF_HX, 9.0))
    return affinity.translate(unary_union([legs, roof]).difference(K.fit_hole()), *C)


def lever2d(which, alpha):
    g = unary_union([lever_plan(PIN_B if which == "뒤" else PIN_F), circ(RR, 64, *RC0)])
    return affinity.rotate(g, alpha, origin=P)


def post2d(alpha):
    return circ(RR, 64, *stud_center(alpha))


def rod2d(which, alpha):
    d, g, ln = (PIN_B, GB, ROD_B) if which == "뒤" else (PIN_F, GF, ROD_F)
    e, th = rod_pose(d, g, alpha)
    return affinity.translate(affinity.rotate(rod_plan(d, g, ln), th, origin=(0, 0)), e[0], e[1])


def cam2d(which, a):
    nose = (NOSE_B0 if which == "뒤" else NOSE_F0) + a
    g = LOBE.difference(bore0())
    if which == "앞":
        g = g.difference(K.fit_hole(HR, 0.0))
    return affinity.translate(affinity.rotate(g, nose, origin=(0, 0)), *C)


def side_sec(m, x0):
    """x = x0 세로줄에서 자른 모습: 가로 = 앞뒤 d(오른쪽이 앞), 세로 = y"""
    return K.D.man_slice(m.translate((-x0, 0.0, 0.0)).rotate((0.0, 90.0, 0.0)), 0.0)


def draw_curve2(f, x0, y0, w, h, angles, ya, yb, dots_a, dots_b):
    """막대 높이 곡선 둘(가로 = 캠이 돈 각, 세로 = 막대 핀 높이): 실선 = 실제 입체로 잰 값, 동그라미 = 원본 식 값"""
    pad = 2
    px0, py0, pw, ph = x0 + pad, y0 + pad, w - 2 * pad, h - 2 * pad
    vals = list(ya) + list(yb)
    ymin, ymax = min(vals), max(vals)
    span = (ymax - ymin) or 1.0
    xa = lambda a: px0 + (a % 360 if a < 360 else 360) / 360.0 * pw
    yv = lambda v: py0 + (1.0 - (v - ymin) / span) * ph
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#94a3b8"/>')
    for col, ys, dots in (("#1d4ed8", ya, dots_a), ("#b45309", yb, dots_b)):
        pts = " ".join(f"{xa(a):.2f},{yv(v):.2f}" for a, v in zip(angles, ys))
        f.raw(f'<polyline points="{pts}" fill="none" stroke="{col}" stroke-width="2"/>')
        for a, v in dots:
            f.raw(f'<circle cx="{xa(a):.2f}" cy="{yv(v):.2f}" r="3" fill="#ffffff" stroke="{col}" stroke-width="1.2"/>')
    for a in range(0, 361, 90):
        f.text(xa(a), y0 + h + 14, f"{a}도", "s", "middle", px=True)
    f.text(x0 - 4, py0 + 4, f"{ymax:.1f} mm", "s", "end", px=True)
    f.text(x0 - 4, py0 + ph + 4, f"{ymin:.1f} mm", "s", "end", px=True)
    f.raw(f'<line x1="{x0 + 10}" y1="{y0 - 10}" x2="{x0 + 40}" y2="{y0 - 10}" stroke="#1d4ed8" stroke-width="2"/>')
    f.text(x0 + 46, y0 - 6, f"뒤 막대(핀 높이 행정 {_SS['sb']:.2f} mm)", "s", "start", px=True)
    f.raw(f'<line x1="{x0 + 300}" y1="{y0 - 10}" x2="{x0 + 330}" y2="{y0 - 10}" stroke="#b45309" stroke-width="2"/>')
    f.text(x0 + 336, y0 - 6, f"앞 막대(행정 {_SS['sf']:.2f} mm)", "s", "start", px=True)
    f.text(x0 + w - 4, y0 - 6, "동그라미 = 원본 식 값", "s", "end", px=True)


def _front_stack(f, a, ab, af):
    f.path(base2d(), C_BASE[0], C_BASE[1], 1.2, 0.9)
    f.path(lever2d("뒤", ab), C_LEV[0], C_LEV[1], 1.2, 0.85)
    f.path(rod2d("뒤", ab), C_ROD[0], C_ROD[1], 1.2, 0.85)
    f.path(cam2d("뒤", a), C_CAM[0], C_CAM[1], 1.2, 0.8)
    f.path(cover_plan(), C_STOP[0], C_STOP[1], 1.0, 0.95)
    f.path(rod2d("앞", af), C_ROD[0], C_ROD[1], 1.2, 0.85)
    f.path(lever2d("앞", af), "#fde68a", "#b45309", 1.2, 0.85)
    f.path(cam2d("앞", a), "#bfdbfe", "#1e3a8a", 1.2, 0.8)
    f.path(ring2d(*P), C_RING[0], C_RING[1], 1.0)
    f.path(wide2d(), C_STOP[0], C_STOP[1], 1.0, 0.85)
    f.path(bar2d(), C_BAR[0], C_BAR[1], 1.0)
    f.path(head2d(), C_BASE[0], C_BASE[1], 1.0)
    f.path(post2d(ab), C_LEV[0], C_LEV[1], 1.0, 0.9)
    f.path(post2d(af), "#fde68a", "#b45309", 1.0, 0.9)


def draw():
    out = []
    f = K.Fig(1000, 1150)
    sc = 3.0
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 캠 축·지레 축 세로줄에서 자른 모습(오른쪽)", "h", "start", px=True)
    oy = 62 + 160.0 * sc
    f.at(42 + 92 * sc, oy, sc)
    f.board(cols=("B", "T"), rows=(1, 14))
    ab, af = alphas(PHI_FIG)
    _front_stack(f, PHI_FIG, ab, af)
    hx, hy = handle_xy(PHI_FIG)
    f.path(circ(HR, 128, *C), "none", "#94a3b8", 0.8, 1.0, "2 3")
    f.path(circ(K.SKEWER_D / 2 + 0.4, 24, hx, hy), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(*P, name=P_H, dy=-14.0)
    f.skewer_end(*C, name=C_H, dy=-14.0)
    f.skewer_end(*GB, name=GB_H, dy=-9.5)
    f.skewer_end(*GF, name=GF_H, dy=-9.5)
    f.arc_arrow(C[0], C[1], 40.0, 120, 200)
    f.label(C[0] + 6, C[1] + 33, 62, 148, "뒤 캠(달걀 꼴)", "start")
    f.label(C[0] - 34, C[1] - 12, -18, 36, "앞 캠(손잡이가 꽂힘)", "end")
    f.label(P[0] + 30, P[1] + 12, -30, 140, "뒤 지레", "start")
    f.label(P[0] + 36, P[1] - 4, -50, 66, "앞 지레", "start")
    f.label(GB[0] + 1, GB[1] + 24, -40, 56, "뒤 막대", "end")
    f.label(GF[0] + 3, GF[1] - 16, 34, 28, "앞 막대", "start")
    f.label(hx + 2.0, hy + 3.0, 78, 126, "손잡이", "start")
    f.label(C[0] + 8.0, C[1] - 1.0, 78, 58, "축 빗장", "start")
    f.label(GF[0] + 13.0, GF[1] - 2.0, 36, 40, "넓은 고리", "start")
    f.label(GB[0] - 4.0, GB[1] - 2.0, -40, 46, "막대 덮개", "end")
    f.label(P[0] - 6, P[1] - 12, -86, 78, "받침", "end")
    # 옆 자름면 둘
    s2 = 2.4
    dyn = dynamics(PHI_FIG)
    for k, (x0, ox, ttl) in enumerate(((C[0], 654, "캠 축 세로줄 자른 모습"), (P[0], 840, "지레 축 세로줄 자른 모습"))):
        f.at(ox, oy, s2)
        f.text(ox - 6, 70, ttl, "t", "start", px=True)
        f.path(box(-K.BOARD_T, K.BASE_TOP, 0.0, 150.0), "#e8d3b0", "#9a7b4f", 1.0)
        pieces = [(base_solid(), C_BASE), (dyn["뒤 지레"], C_LEV), (dyn["뒤 막대"], C_ROD), (dyn["뒤 캠"], C_CAM), (dyn["앞 막대"], C_ROD), (dyn["앞 지레"], ("#fde68a", "#b45309")),
                  (dyn["앞 캠"], ("#bfdbfe", "#1e3a8a")), (bar_solid(), C_BAR) if k == 0 else (p_ring(), C_RING)]
        if k == 0:
            pieces.append((dyn["손잡이 꼬치"], C_SK))
        for m, (fc, sc_) in pieces:
            for g_ in _slices(side_sec(m, x0)):
                f.path(g_, fc, sc_, 1.0, 0.95)
        sk = c_skewer() if k == 0 else p_skewer()
        for g_ in _slices(side_sec(sk, x0)):
            f.path(g_, C_SK[0], C_SK[1], 1.0)
    f.text(648, 88, "(왼쪽이 뒤판, 오른쪽이 앞)", "s", "start", px=True)
    # 막대 높이 곡선
    cv = curves()
    mc = model_curves()
    yc = oy + 52
    f.text(20, yc - 24, "한 바퀴 동안 두 막대의 높이(실선 = 만든 입체로 잼, 동그라미 = 원본 식 값, 가로 = 캠 축이 돈 각, 그림 자세가 0도)", "t", "start", px=True)
    draw_curve2(f, 110, yc + 8, 780, 150, [c[0] for c in cv] + [360.0], [c[3][1] for c in cv] + [cv[0][3][1]], [c[4][1] for c in cv] + [cv[0][4][1]],
                [(m[0], m[3][1]) for m in mc[::3]], [(m[0], m[4][1]) for m in mc[::3]])
    y_note = yc + 8 + 150 + 40
    K.notes(f, y_note, [
        "초록 = 받침(굴대 둘과 띠, 한 몸), 청록 = 뒤 지레, 황토 = 앞 지레, 보라 = 막대 둘, 파랑 = 뒤 캠, 진한 파랑 = 앞 캠, 회색 동그라미 = 멈춤 고리, 빨강 = 축 빗장, 분홍 = 막대 덮개와 넓은 고리, 갈색 = 꼬치.",
        f"갈색 동그라미 = 꼬치 끝(파란 글자 = 꽂는 구멍): 지레 축 {P_H}({SK_LEN['p']} mm), 캠 축 {C_H}({SK_LEN['c']} mm), 뒤 막대 안내 {GB_H}({SK_LEN['gb']} mm), 앞 막대 안내 {GF_H}({SK_LEN['gf']} mm). 손잡이 꼬치({HANDLE_LEN} mm)는 앞 캠 앞면에 꽂아요.",
        f"그림은 판화 자세(뒤 캠 꼭대기 {NOSE_B0:g}도, 앞 캠 {NOSE_F0:g}도)예요. 점선 동그라미 = 손잡이가 도는 길(축에서 {HR:g} mm). 화살표 방향(앞에서 보아 시계 반대)으로 돌려요. 원본은 무게로 내려오므로 세워서 써요.",
        f"지레 각 {alpha_range()[0]:.2f}~{alpha_range()[1]:.2f}도, 뒤 막대 핀 {_SS['yb'][0]:.1f}~{_SS['yb'][1]:.1f}, 앞 막대 핀 {_SS['yf'][0]:.1f}~{_SS['yf'][1]:.1f} mm(실제 입체로 잼, 원본과 같음).",
    ], x=20)
    f.h = y_note + 4 * 18 + 24
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def _centered(g, cx, cy):
    return affinity.translate(g, -cx, -cy)


def _plan_box(f, g, ox, oy, s, fill, stroke, holes=()):
    cx, cy = (g.bounds[0] + g.bounds[2]) / 2, (g.bounds[1] + g.bounds[3]) / 2
    f.at(ox, oy, s)
    f.path(_centered(g, cx, cy), fill, stroke, 1.0)
    for h, dash in holes:
        f.path(_centered(h, cx, cy), "none", stroke, 0.9, 1.0, dash)
    return cx, cy


def draw_parts():
    f = K.Fig(1000, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    f.text(20, 62, "① 받침 1개 (뒷면이 바닥, 굴대 둘이 위)", "t", "start", px=True)
    _plan_box(f, base2d(), 150, 136, 1.05, C_BASE[0], C_BASE[1])
    f.text(20, 212, f"판 두께 {PAD_T:g}, 굴대 지름 {JD:g}", "s", "start", px=True)
    f.text(20, 228, f"캠 굴대 높이 {HEAD_TOP:.1f}(끝에 창), 지레 굴대 높이 {PJ_TIP:.1f}", "s", "start", px=True)
    f.text(330, 62, "② 뒤 지레 1개 (판 뒷면이 바닥, 허브·기둥이 위)", "t", "start", px=True)
    _plan_box(f, unary_union([lever_plan(PIN_B), circ(RR, 64, *RC0)]), 480, 140, 1.6, C_LEV[0], C_LEV[1], [(circ(RR, 64, *RC0), "3 2")])
    f.text(340, 212, f"길이 {L_LEV:g}, 핀 구멍 받침점에서 {PIN_B:g}, 판 {LV_T:g}, 허브 길이 {HUB_B1 - LB0:.1f}", "s", "start", px=True)
    f.text(640, 250, "③ 앞 지레 1개 (판 뒷면이 바닥, 허브·기둥이 위)", "t", "start", px=True)
    _plan_box(f, unary_union([lever_plan(PIN_F), circ(RR, 64, *RC0)]), 790, 320, 1.6, "#fde68a", "#b45309", [(circ(RR, 64, *RC0), "3 2")])
    f.text(640, 385, f"핀 구멍 받침점에서 {PIN_F:g}, 허브 길이 {HUB_F2 - LF0:.1f}(앞 구멍 지름 {LIP_D:g})", "s", "start", px=True)
    f.text(20, 250, "④ 뒤 캠 1개 (달걀 판이 바닥, 허브가 위)", "t", "start", px=True)
    cb = LOBE.difference(bore0())
    f.at(120, 350, 3.0)
    f.path(cb, C_CAM[0], C_CAM[1], 1.0)
    f.path(d_plan(HUB_R, FLAT_DF, KB), "none", C_CAM[1], 1.0, 1.0, "3 2")
    f.dimension(-RBASE, -CAM_R - 3, CAM_R, -CAM_R - 3, f"바탕 원 {RBASE:g}, 꼭대기 {CAM_R:g}", (0, 14))
    f.text(20, 350 + 3.0 * CAM_R + 50, f"판 {TC_B:g}, 허브 높이 {HUB_CB_TOP - CB0:.1f}, 구멍 지름 {BORE_D:g}", "s", "start", px=True)
    f.text(330, 250, "⑤ 앞 캠 1개 (앞면이 바닥, 반달 꼴 홈이 위)", "t", "start", px=True)
    f.at(430, 350, 3.0)
    f.path(LOBE.difference(bore0()).difference(K.fit_hole(HR, 0.0)), "#bfdbfe", "#1e3a8a", 1.0)
    f.path(d_plan(HUB_R + 0.2, FLAT_DF + 0.2, 0.0), "none", "#1e3a8a", 1.0, 1.0, "3 2")
    f.path(K.fit_hole(HR, 0.0), "#ffffff", "#1e3a8a", 1.0)
    f.text(330, 350 + 3.0 * CAM_R + 50, f"판 {TC_F:g}, 손잡이 구멍 축에서 {HR:g}(깊이 {H_DEPTH:g}), 홈 깊이 {SOCK_D:g}", "s", "start", px=True)
    f.text(20, 540, "⑥ 뒤 막대 1개 (핀이 위로)", "t", "start", px=True)
    f.at(120, 600, 3.0)
    f.path(rod_plan(PIN_B, GB, ROD_B), C_ROD[0], C_ROD[1], 1.0)
    f.path(circ(PIN_D / 2, 64), "#ddd6fe", C_ROD[1], 1.0)
    f.text(120, 600 + 3.0 * ROD_B + 20, f"길이 {ROD_B:g}, 폭 {ROD_W:g}, 판 {TR:g}, 핀 지름 {PIN_D:g}", "s", "middle", px=True)
    f.text(330, 540, "⑦ 앞 막대 1개 (핀이 위로)", "t", "start", px=True)
    f.at(430, 600, 3.0)
    f.path(rod_plan(PIN_F, GF, ROD_F), C_ROD[0], C_ROD[1], 1.0)
    f.path(circ(PIN_D / 2, 64), "#ddd6fe", C_ROD[1], 1.0)
    f.text(430, 600 + 3.0 * ROD_F + 20, f"길이 {ROD_F:g}, 긴 홈 폭 {SLOT_W:g}", "s", "middle", px=True)
    f.text(20, 860, "⑧ 축 빗장 1개 (납작하게)", "t", "start", px=True)
    f.at(120, 905, 3.0)
    f.path(bar_plan(), C_BAR[0], C_BAR[1], 1.0)
    f.text(120, 950, f"길이 {2 * BAR_R:g}, 폭 {2 * BAR_HW:.1f}, 두께 {BAR_T:g}", "s", "middle", px=True)
    f.text(330, 860, "⑨ 막대 덮개 1개 (납작하게)", "t", "start", px=True)
    f.at(430, 905, 3.0)
    f.path(affinity.rotate(affinity.translate(cover_plan(), -(GB[0] + GF[0]) / 2, -(GB[1] + GF[1]) / 2), math.degrees(math.atan2(GB[1] - GF[1], GF[0] - GB[0])), origin=(0, 0)), C_STOP[0], C_STOP[1], 1.0)
    f.text(430, 950, f"구멍 사이 {math.dist(GB, GF):.1f}, 두께 {COVER_T:g}", "s", "middle", px=True)
    f.text(640, 830, "⑩ 넓은 고리 1개 (넓은 면이 바닥, 통이 위)", "t", "start", px=True)
    f.at(740, 890, 3.0)
    f.path(affinity.translate(wide2d(), -GF[0], -GF[1]), C_STOP[0], C_STOP[1], 1.0)
    f.path(circ(5.0, 64), "none", C_STOP[1], 1.0, 1.0, "3 2")
    f.text(740, 953, f"지름 {2 * WIDE_R:g}, 판 {WIDE_T:g}, 통까지 높이 {WIDE_H:g}", "s", "middle", px=True)
    x0, y0 = 600, 440
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 32 + 44 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ": 앞 캠 앞면 구멍"), "t", "start", px=True)
        f.text(x0 + 8, yy + 18, sk["use"], "s", "start", px=True)
    yb = y0 + 32 + 44 * len(SKEWERS) + 10
    f.text(x0, yb, f"멈춤 고리 얇은 것 2 mm: {RINGS[2]}개. 두꺼운 것: 없음. 더 살 것: 없음.", "t", "start", px=True)
    big = max(max(p["make"]().bounding_box()[3] - p["make"]().bounding_box()[0], p["make"]().bounding_box()[4] - p["make"]().bounding_box()[1]) for p in PARTS)
    f.text(x0, yb + 24, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것 {big:.0f} mm).", "s", "start", px=True)
    f.h = max(yb + 50, 975)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    a = PHI_FIG
    ab, af = alphas(a)
    bs, lb, lf = base2d(), lever2d("뒤", ab), lever2d("앞", af)
    rb, rf, cb, cf = rod2d("뒤", ab), rod2d("앞", af), cam2d("뒤", a), cam2d("앞", a)
    rg = lambda *hs: [cover_plan() if h == GB else wide2d() if h == GF else ring2d(*h) for h in hs]
    hx, hy = handle_xy(a)
    hand = circ(K.SKEWER_D / 2 + 0.4, 24, hx, hy)
    allsk = [P_H, GB_H, GF_H]
    ttl = "캠 축 꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    base_stack = [("뒤판", K.BOARD_T, "board"), ("받침 판", PAD_T, "old")]
    steps = [
        dict(cap=GUIDE_CAP0, text=[(-10.0, 100.0, "뒤판이 위를 봐요")]),
        dict(cap=f"받침을 대고 꼬치 셋을 꽂아요: 지레 축 {P_H}({SK_LEN['p']}), {GB_H}({SK_LEN['gb']}), {GF_H}({SK_LEN['gf']}).", new=[bs], sk=allsk),
        dict(cap=f"뒤 지레를 {P_H} 굴대에, 뒤 막대 핀을 지레 구멍에, 긴 홈을 {GB_H} 꼬치에 끼워요. 막대 덮개를 {GB_H}·{GF_H} 꼬치에.", new=[lb, rb] + rg(GB), old=[bs], sk_old=allsk),
        dict(cap="뒤 캠을 캠 굴대에 끼워 받침 목에 닿게 밀어요. 반달 꼴 허브가 앞이에요.", new=[cb], old=[bs, lb, rb] + rg(GB), sk_old=allsk,
             stack=base_stack + [("받침 목", CB0 - PAD_T, "old"), ("뒤 캠", HUB_CB_TOP - CB0, "new")], stack_title=ttl),
        dict(cap=f"앞 막대 긴 홈을 {GF_H} 꼬치에, 앞 지레를 {P_H} 굴대에(막대 핀이 지레 구멍으로). {GF_H} 에 넓은 고리, {P_H} 에 멈춤 고리.", new=[rf, lf] + rg(GF, P), old=[bs, lb, rb, cb] + rg(GB), sk_old=allsk),
        dict(cap="앞 캠의 반달 꼴 홈을 뒤 캠 허브에 맞춰 끼워요. 각이 안 맞으면 안 들어가요.", new=[cf], old=[bs, lb, rb, cb, rf, lf] + rg(GB, GF, P), sk_old=allsk,
             stack=base_stack + [("받침 목", CB0 - PAD_T, "old"), ("뒤 캠", CF0 - CB0, "old"), ("앞 캠", CF1 - CF0, "new")], stack_title=ttl),
        dict(cap=f"축 빗장을 굴대 끝의 창에 오른쪽에서 밀어 넣고, {SK_LEN['c']} mm 꼬치를 {C_H} 굴대 구멍으로 빗장까지 꿰어 꽂아요.", new=[bar2d()], old=[bs, lb, rb, cb, rf, lf, cf] + rg(GB, GF, P), sk=[C_H], sk_old=allsk,
             arrows=[(C[0] + 34, C[1], C[0] + 14, C[1])],
             stack=base_stack + [("받침 목", CB0 - PAD_T, "old"), ("뒤 캠", CF0 - CB0, "old"), ("앞 캠", CF1 - CF0, "old"), ("", BAR_Z0 - CF1, "gap"), ("빗장", BAR_T, "new")], stack_title=ttl),
        dict(cap=f"{HANDLE_LEN} mm 손잡이 꼬치를 앞 캠 앞면 구멍에 끝까지 꽂아요.", new=[hand], old=[bs, lb, rb, cb, rf, lf, cf, bar2d()] + rg(GB, GF, P), sk_old=allsk + [C_H]),
        dict(cap="무대를 세우고 손잡이를 돌려요. 두 막대가 번갈아 오르내려요.", old=[bs, lb, rb, cb, rf, lf, cf, bar2d(), hand] + rg(GB, GF, P), sk_old=allsk + [C_H],
             spin=[(C[0], C[1], 40.0, 120, 200)], arrows=[(GB[0] + 12, GB[1] + 12, GB[0] + 12, GB[1] + 26), (GF[0] + 12, GF[1] + 26, GF[0] + 12, GF[1] + 12)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("B", "T"), rows=(1, 14), turn=0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 그림은 무대를 세운 모습으로 그렸어요."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    a = PHI_FIG
    S = GUIDE["steps"]
    d = dynamics(a)
    sk3 = [dict(kind="skewer", len=SK_LEN["p"], at=P_H, solid=p_skewer()),
           dict(kind="skewer", len=SK_LEN["gb"], at=GB_H, solid=gb_skewer()), dict(kind="skewer", len=SK_LEN["gf"], at=GF_H, solid=gf_skewer())]
    return dict(
        turn=0,
        view=dict(az=-30, el=16, zoom=1.4),
        steps=[
            dict(text=S[0], add=[]),
            dict(text=S[1], add=[dict(kind="print", file="149-base.stl", solid=base_solid())] + sk3),
            dict(text=S[2], add=[dict(kind="print", file="149-lever-back.stl", solid=d["뒤 지레"]), dict(kind="print", file="149-rod-back.stl", solid=d["뒤 막대"]), dict(kind="print", file="149-rod-cover.stl", solid=cover_solid())]),
            dict(text=S[3], add=[dict(kind="print", file="149-cam-back.stl", solid=d["뒤 캠"])]),
            dict(text=S[4], add=[dict(kind="print", file="149-rod-front.stl", solid=d["앞 막대"]), dict(kind="print", file="149-lever-front.stl", solid=d["앞 지레"]),
                                 dict(kind="print", file="149-bigring.stl", solid=wide_ring()), dict(kind="ring", t=2, solid=p_ring())]),
            dict(text=S[5], add=[dict(kind="print", file="149-cam-front.stl", solid=d["앞 캠"])]),
            dict(text=S[6], add=[dict(kind="print", file="149-bar.stl", solid=bar_solid()), dict(kind="skewer", len=SK_LEN["c"], at=C_H, solid=c_skewer())]),
            dict(text=S[7], add=[dict(kind="skewer", len=HANDLE_LEN, solid=d["손잡이 꼬치"])]),
            dict(text=S[8], add=[]),
        ])
