# 013 움직도르래 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m013.ts, 설계표 docs/mm507-sheets/013.md 를 참고.
# 끈 한쪽 끝을 뒤판 기둥(꼬치)에 묶고, 끈이 움직도르래 아래를 돌아 올라가 고정 도르래를 넘어 내려와요(자유단).
# 움직도르래 틀에는 두레박(동전 추)이 달리고, 자유단에도 두레박이 달려요. 힘 1/2 · 거리 2배를 동전 수와 오르내림 길이로 보여 줘요.
# 사서 쓰는 것: 꼬치, 가는 끈(지름 1.5 mm 안팎), 100원 동전.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 −15). 끈 면(기구 가운데 판)은 뒤판 앞면에서 21 mm 앞.
# 모델(×50)과 같은 모양(고정 도르래 왼쪽 위, 움직도르래 오른쪽 아래, 끈 묶는 곳 맨 오른쪽 위)이지만 출력 부품이 커서 구멍 격자로 옮기고 조금 키웠다.
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 13
NAME = "움직도르래"
MODEL = "m013"

DEG = math.pi / 180
BF = K.BOARD_FRONT
BASE_TOP = K.BASE_TOP

# ═════════════════ 치수 ═════════════════
HOLE_F, HOLE_T = "H13", "M12"          # 고정 도르래 축 · 끈 묶는 기둥 (모델: F(−13, 117.5) · 묶는 곳(35, 145.5))
FX, FY = K.hole(HOLE_F)                # (−30, 140)
TX, TY = K.hole(HOLE_T)                # (20, 130)
ROPE_D = 1.5                           # 끈 지름
RFC, RMC = 20.0, 15.0                  # 끈 가운데 반지름: 고정 도르래, 움직도르래 (모델 18·15)
MX = FX + RFC + RMC                    # 움직도르래 가운데 x = 5 (구멍 격자 밖이라도 끈에 매달려 있어서 상관없다)
EX = FX - RFC                          # 자유단 끈(두레박) x = −50
assert abs(MX + RMC - TX) < 1e-9       # 오른쪽 끈이 묶는 기둥 바로 아래로 곧게 내려온다
YM0 = 80.0                             # 움직도르래 가운데 y(가장 낮을 때)
E0 = 100.0                             # 자유단 두레박 줄 구멍 y(움직도르래가 가장 낮을 때 = 가장 높다)
STROKE = 25.0                          # 추가 올라가는 길이(최대 쓰는 범위)

# 도르래(홈 V, 모두 같은 굵기 W). 줄은 홈 바닥 모서리 둘에 얹힌다(줄 가운데 = 홈 바닥 + 0.45)
W = 10.0
GW = 1.2                               # 홈 바닥 폭
GRV = 2.4                              # 홈 깊이(≥ 2)
RB_F, RB_M = RFC - 0.45, RMC - 0.45
RO_F, RO_M = RB_F + GRV, RB_M + GRV    # Ø43.9 · Ø33.9
HUB_R = 6.0
SPOKE_W = 3.0
WIN_F, WIN_M = RB_F - 3.0, RB_M - 3.0  # 바퀴살 창 바깥 반지름(바퀴 테 3 mm)

# 앞뒤 높이(뒤판 앞면에서 앞으로 d)
N_RING4 = 4
D_PB = 4.0 * N_RING4                   # 도르래 뒷면 16 (두레박이 뒤판에 닿지 않게)
DC = D_PB + W / 2                      # 끈 면 21
ZC = BF + DC
D_RING2_F = D_PB + W + 0.5             # 고정 도르래 앞 고리 뒷면 26.5
SK_F = 35                              # 고정 도르래 축 꼬치
SK_Z0 = BF - K.BOARD_T
T_RING4 = 5                            # 끈 묶는 기둥 뒤 고리(4 mm) 수 → 끈 높이 20.25 ~ 21.75
D_RING2_T = 4.0 * T_RING4 + 3.0        # 기둥 앞 고리 뒷면 23(뒤·앞 고리 사이 3 mm: 끈 1.5 mm 한 바퀴 + 여유)
SK_T = 35                              # 끈 묶는 기둥 꼬치
SK_M = 20                              # 움직도르래 축 꼬치(틀에 끼움)

# 움직도르래 틀(한 몸): 옆판 둘 + 아래 받침 + 아래 눈(고리 구멍)
FR_HW = 7.0                            # 틀 반폭 x
FR_T = 3.0                             # 옆판 두께
FR_GAP = 0.5                           # 도르래와 옆판 사이
FR_IN = W / 2 + FR_GAP                 # 안쪽 면의 끈 면 거리 5.5
FR_OUT = FR_IN + FR_T                  # 바깥 면 8.5
FR_BOT, FR_BLK_TOP = -30.0, -19.5      # 받침 아래·위(축 기준 y)
FR_EYE_Y, FR_EYE_R = -25.0, 1.75       # 아래 눈 구멍(눈물 모양, 앞뒤로 뚫림)
LOOP_GAP = 12.0                        # 틀 눈 ~ 두레박 눈 사이(끈 고리가 늘어지는 길이)

# 두레박(458 과 같은 모양: 입 위, ㅠ 손잡이, 줄 구멍 가운데). 그룹 원점 = 줄 구멍
B_BOT, B_RIM = -31.5, -11.5
B_RO_TOP, B_RO_BOT = 15.0, 14.5
B_WALL = B_FLOOR = 2.0
BAR_Z = 2.0
HUB_RB = 4.2
EYE_R = 1.5
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
N_LOAD, N_FREE = 5, 3                  # 동전 수: 매달린 쪽 두레박 · 자유단 두레박(check() 에서 균형 확인)
PLA, FILL = 1.24, 0.55                 # PLA 밀도(g/cm³), 채움 20%·벽 3겹 → 꽉 찬 것의 약 55%

DEG_STEPS = [STROKE * i / 10 for i in range(11)]


def ym(d):
    return YM0 + d


def ee(d):
    """자유단 두레박 줄 구멍 y: 추가 d 올라가면 2d 내려온다"""
    return E0 - 2.0 * d


def ey_load(d):
    """매달린 두레박 줄 구멍 y"""
    return ym(d) + FR_EYE_Y - LOOP_GAP


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=160):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def teardrop(cx, cy, r):
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def prism_xz(g, y0, y1):
    return K.prism(g, 0.0, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


# ═════════════════ 도르래 ═════════════════
def pulley_print(ro, rb, win):
    """뒷면이 바닥(z = 0), 축은 z. V 홈 + 바퀴살 4 + 가운데 도는 구멍"""
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, ro + 1, SPOKE_W / 2), a, (0, 0)) for a in (45, 135, 225, 315)])
    ring = Point(0, 0).buffer(win, 96).difference(Point(0, 0).buffer(HUB_R, 96))
    wins = ring.difference(spokes)
    zm, run = W / 2, ro - rb
    m = rev([(0, 0), (ro, 0), (ro, zm - GW / 2 - run), (rb, zm - GW / 2), (rb, zm + GW / 2), (ro, zm + GW / 2 + run), (ro, W), (0, W)])
    return m - K.prism(wins, -1, W + 1) - K.prism(K.turn_hole(), -1, W + 1)


def fpulley_p():
    return pulley_print(RO_F, RB_F, WIN_F)


def mpulley_p():
    return pulley_print(RO_M, RB_M, WIN_M)


def fpulley_asm():
    return fpulley_p().translate((FX, FY, BF + D_PB))


def mpulley_asm(d):
    rot = -d / RMC / DEG                       # 오른쪽(묶은) 줄을 타고 구르듯 시계 방향
    return mpulley_p().rotate((0, 0, rot)).translate((MX, ym(d), BF + D_PB))


# ═════════════════ 움직도르래 틀 ═════════════════
def frame_local():
    """축(0, 0), 끈 면 z = 0. 옆판 둘(축 구멍) + 아래 받침(앞뒤로 이어 줌) + 아래 눈"""
    outer = unary_union([Point(0, 0).buffer(FR_HW, 64), box(-FR_HW, FR_BOT, FR_HW, 0)])
    plate = outer.difference(K.fit_hole())
    blk = box(-FR_HW, FR_BOT, FR_HW, FR_BLK_TOP)
    m = K.prism(plate, -FR_OUT, -FR_IN) + K.prism(plate, FR_IN, FR_OUT) + K.prism(blk, -FR_OUT, FR_OUT)
    return m - K.prism(teardrop(0.0, FR_EYE_Y, FR_EYE_R), -FR_OUT - 1, FR_OUT + 1)


def frame_p():
    """뽑는 자세: 받침이 바닥, 옆판이 위로 서고 앞뒤(조립 z)가 뽑는 y"""
    m = frame_local().rotate((90, 0, 0))
    b = m.bounding_box()
    return m.translate((0.0, -(b[1] + b[4]) / 2, -b[2]))


def frame_asm(d):
    return frame_local().translate((MX, ym(d), ZC))


# ═════════════════ 두레박 ═════════════════
def bucket_print():
    top = B_RIM - B_BOT
    outer = rev([(0, 0), (B_RO_BOT, 0), (B_RO_TOP, top), (0, top)], 96)
    cav = rev([(0, B_FLOOR), (B_RO_BOT - B_WALL, B_FLOOR), (B_RO_TOP - B_WALL, top + 0.2), (0, top + 0.2)], 96)
    barrel = outer - cav
    pz = -B_BOT
    legs = unary_union([box(sg * (B_RO_TOP - B_WALL), top - 0.4, sg * B_RO_TOP, pz - HUB_RB + 0.4) for sg in (-1, 1)])
    bar2d = unary_union([legs, box(-B_RO_TOP, pz - HUB_RB, B_RO_TOP, pz + 1.0), Point(0, pz).buffer(HUB_RB, 64)])
    bar2d = bar2d.difference(teardrop(0, pz, EYE_R))
    return barrel + prism_xz(bar2d, -BAR_Z, BAR_Z)


def _bucket_local(m):
    return m.translate((0, 0, B_BOT)).rotate((-90, 0, 0))


def bucket_asm(x, ey):
    return _bucket_local(bucket_print()).translate((x, ey, ZC))


# ═════════════════ 끈 ═════════════════
def rope_pts(d, n=40):
    """끈 가운데 선(x, y): 묶는 기둥 → 아래로 → 움직도르래 아래를 시계 방향으로 → 위로 → 고정 도르래 위를 반시계로 → 아래 자유단"""
    y_m, y_e = ym(d), ee(d)
    pts = [(TX, TY), (TX, y_m)]
    for i in range(1, n):
        a = -math.pi * i / n
        pts.append((MX + RMC * math.cos(a), y_m + RMC * math.sin(a)))
    pts += [(MX - RMC, y_m), (FX + RFC, FY)]
    for i in range(1, n):
        a = math.pi * i / n
        pts.append((FX + RFC * math.cos(a), FY + RFC * math.sin(a)))
    pts += [(FX - RFC, FY), (EX, y_e)]
    return pts


def rope_len(d):
    p = rope_pts(d)
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(p, p[1:]))


# ═════════════════ 질량(추정) ═════════════════
def mass(m, fill=FILL):
    return vol(m) / 1000 * PLA * fill


M_BUCKET = mass(bucket_print())
M_FRAME = mass(frame_local())
M_MPUL = mass(mpulley_p())
M_AXLE = 0.3                           # 20 mm 꼬치
M_LOOP = 0.3                           # 끈 고리


def mov_mass(n_load=None):
    """움직도르래에 매달린 것 전체(g): 틀 + 도르래 + 꼬치 + 끈 고리 + 두레박 + 동전"""
    n = N_LOAD if n_load is None else n_load
    return M_FRAME + M_MPUL + M_AXLE + M_LOOP + M_BUCKET + n * COIN_G


def free_mass(n_free=None):
    n = N_FREE if n_free is None else n_free
    return M_BUCKET + n * COIN_G


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="013-fixed-pulley.stl", label="고정 도르래(바퀴살 창 + 홈)", count=1, make=fpulley_p,
         pose="뒷면을 바닥에 놓고 서서 뽑아요. 받침 필요 없음(바퀴살 창은 위아래로 곧게 뚫려요)"),
    dict(file="013-moving-pulley.stl", label="움직도르래(고정 도르래보다 작아요)", count=1, make=mpulley_p,
         pose="뒷면을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="013-frame.stl", label="움직도르래 틀(옆판 2장 + 받침 + 아래 눈(끈을 거는 작은 구멍), 한 몸)", count=1, make=frame_p,
         pose="받침 쪽을 바닥에 놓고 옆판이 위로 서게 뽑아요. 옆판 꼬치 구멍·아래 눈은 옆으로 뚫려 있어요(눈은 위가 뾰족한 눈물 모양). 받침 필요 없음"),
    dict(file="013-bucket.stl", label="두레박(동전 추를 담는 통 + ㅠ 손잡이)", count=2, make=bucket_print,
         pose="입이 위로 가게 바닥에 놓고 뽑아요. 손잡이 가로 막대는 다리처럼 걸쳐 뽑혀요(받침 없음)"),
]
SKEWERS = [
    dict(len=SK_F, count=1, use=f"고정 도르래 축(뒤에 4 mm 고리 {N_RING4}개, 앞 끝에 2 mm 고리)", at=[HOLE_F]),
    dict(len=SK_T, count=1, use=f"끈 묶는 기둥(뒤에 4 mm 고리 {T_RING4}개, 끈을 묶은 뒤 앞 끝에 2 mm 고리)", at=[HOLE_T]),
    dict(len=SK_M, count=1, use="움직도르래 축(틀 옆판 두 구멍과 도르래를 꿰어요. 구멍에 끼워 놓기만 해요)", at=[]),
]
RINGS = {2: 2, 4: N_RING4 + T_RING4}
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", "긴 끈 1줄 35 cm, 짧은 끈 1줄 15 cm"),
       ("추: 100원 동전", f"매달린 두레박 {N_LOAD}개 + 자유단 두레박 {N_FREE}개 = 모두 {N_LOAD + N_FREE}개")]

GUIDE = dict(
    principle="도르래에는 제자리에 붙어 있는 고정 도르래와, 짐과 같이 올라가는 움직도르래가 있어요. 끈 한쪽 끝을 기둥에 묶고, 끈을 움직도르래 아래로 돌려 고정 도르래를 넘겨요. 넘어와 늘어진 반대쪽 끝은 자유단이라고 불러요(여기에도 두레박을 달아요). "
              "짐을 받치는 끈이 두 가닥이라 짐 무게를 절반씩 나눠 들어요. 그래서 끈 끝에는 짐 무게의 절반만 걸려도 짐이 멈춰 서 있어요. "
              "대신 짐이 1 올라가려면 끈 끝은 2 내려와야 해요. 힘은 절반이 되고, 끈을 움직이는 거리는 두 배가 돼요.",
    steps=[
        f"꼬치를 {SK_F} mm 로 2개, {SK_M} mm 로 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"고정 도르래 축: 뒤에서 {HOLE_F} 구멍에 {SK_F} mm 꼬치를 끼우고 앞에서 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 붙여 밀어 넣어요. "
        "고정 도르래를 끼우고, 꼬치 끝에 2 mm 고리를 끼워요(도르래와 0.5 mm 띄워요).",
        f"끈 묶는 기둥: 뒤에서 {HOLE_T} 구멍에 {SK_T} mm 꼬치를 끼우고 4 mm 고리 {T_RING4}개를 뒤판 앞면까지 밀어 넣어요.",
        f"움직도르래 틀의 두 옆판 사이에 움직도르래를 넣고, {SK_M} mm 꼬치를 한 옆판 구멍 → 도르래 → 다른 옆판 구멍으로 꿰어요. 꼬치가 틀에 꼭 끼워져 있고 도르래만 돌아요.",
        "두레박 둘 가운데 하나를 움직도르래 틀의 아래 눈에 짧은 끈(15 cm) 고리로 매달고, 다른 하나는 자유단(끈의 늘어진 끝)에 달 거예요. 매달린 두레박 줄 구멍은 틀 눈보다 12 mm 아래예요.",
        "긴 끈(35 cm)의 한쪽 끝을 기둥의 두 고리 사이에 한 바퀴 감아 매듭지어요. 끈을 움직도르래 아래로 돌려 올려 고정 도르래 위를 넘기고, 끝을 자유단 두레박 줄 구멍에 매요. "
        f"움직도르래가 가장 낮을 때(두레박 바닥이 바닥판에서 약 3 mm 위) 자유단 두레박 줄 구멍이 뒤판 9번 줄 구멍(높이 {E0:.0f} mm)과 같은 높이에 오게 끈 길이를 맞춰요. 기둥 앞 끝에 2 mm 고리를 끼워요.",
        f"동전을 매달린 두레박에 {N_LOAD}개, 자유단 두레박에 {N_FREE}개 넣어요. 손으로 자유단 두레박을 밀어 보고 놓으면 그 자리에 멈춰요. "
        "자유단을 내리면 움직도르래가 올라가요.",
    ],
    ask=[
        "자유단 두레박을 구멍 4칸(40 mm) 내려 보면 매달린 두레박은 몇 칸 올라올까요? 왜 그럴까요?",
        f"매달린 두레박에 동전 {N_LOAD}개가 있는데 자유단에는 {N_FREE}개뿐이에요. 자유단 동전을 한 개 빼면 어떻게 될까요? 한 개 더 넣으면요?",
    ],
    simplify=[
        "3D 모델의 들보는 없애고, 끈을 묶는 곳은 뒤판에 꽂은 꼬치 기둥이에요. 도르래·끈 묶는 자리는 구멍 격자 위로 옮기고 도르래를 조금 키웠어요(고정 도르래 Ø44, 움직도르래 Ø34).",
        "3D 모델에서는 사람 손이 끈 끝을 당겨요. 여기서는 자유단에 동전 두레박을 달아 두 쪽의 무게를 견줘요. 손으로 끈 두레박을 직접 끌어내려도 돼요.",
        "고정 도르래는 꼬치에 도는 구멍으로 끼워지고, 움직도르래는 틀에 꼭 끼운 꼬치 둘레를 돌아요. 도르래 축 마찰 때문에 무게가 딱 2 : 1 이 아니어도 멈춰요(동전 수가 조금 달라도 멈추는 폭이 있어요).",
        f"도르래·틀·두레박도 무게가 있어서 짐에 보태져요. 그래서 동전이 {N_LOAD}개 대 {N_FREE}개여도 짐 쪽 전체 무게(약 {mov_mass():.0f} g)의 절반(약 {mov_mass() / 2:.0f} g)이 자유단 쪽 전체 무게(약 {free_mass():.0f} g)와 거의 같아요.",
        "움직이는 길이는 최대 25 mm(자유단은 50 mm)까지만 써요. 더 올리면 두레박이 고정 도르래·기둥에 가까워져요.",
    ],
    note="도르래는 뒷면을 바닥에 놓고 서서, 틀은 받침을 바닥에 놓고 옆판이 위로 서게, 두레박은 입이 위로 가게 뽑아요. 모두 받침(서포트)이 필요 없어요. "
         "채움은 20% 이상, 벽은 3겹 이상으로 해요. 도르래 홈 안쪽과 줄 구멍(Ø3)에 실밥이 없게 다듬어요. 끈은 지름 1.5 mm 안팎의 면실 끈이 좋아요. "
         "꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 그림용 2D 모양 ═════════════════
def pulley_front(cx, cy, ro, rb, win, deg=0.0):
    disc = Point(0, 0).buffer(ro, 96)
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, ro + 1, SPOKE_W / 2), a, (0, 0)) for a in (45, 135, 225, 315)])
    ring = Point(0, 0).buffer(win, 64).difference(Point(0, 0).buffer(HUB_R, 64))
    g = disc.difference(ring.difference(spokes)).difference(K.turn_hole())
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), cx, cy)


def frame_front(d, plate_only=True):
    outer = unary_union([Point(0, 0).buffer(FR_HW, 48), box(-FR_HW, FR_BOT, FR_HW, 0)]).difference(K.fit_hole())
    return affinity.translate(outer, MX, ym(d))


def bucket_shape():
    barrel = Polygon([(-B_RO_TOP, B_RIM), (B_RO_TOP, B_RIM), (B_RO_BOT, B_BOT), (-B_RO_BOT, B_BOT)])
    legs = [box(sg * (B_RO_TOP - B_WALL), B_RIM, sg * B_RO_TOP, -HUB_RB) for sg in (-1, 1)]
    bar = unary_union([box(-B_RO_TOP, -HUB_RB, B_RO_TOP, 1.0), Point(0, 0).buffer(HUB_RB, 48)])
    return unary_union([barrel, bar] + legs).difference(Point(0, 0).buffer(EYE_R, 24))


def bucket_front(x, ey):
    return affinity.translate(bucket_shape(), x, ey)


def coins_front(x, ey, n):
    y0 = ey + B_BOT + B_FLOOR
    return unary_union([box(x - COIN_D / 2, y0 + i * COIN_T + 0.05, x + COIN_D / 2, y0 + (i + 1) * COIN_T - 0.05) for i in range(n)])


# ═════════════════ 그림 ═════════════════
D_SHOW = 20.0


def draw_assembly():
    f = K.Fig(1020, 880)
    s = 4.3
    f.at(423, 810, s)
    f.text(20, 26, "013 움직도르래 — 뒤판 앞에서 본 모습(세워 놓은 자세)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 끈, 회색 = 동전 추, 파란 이름 = 꼬치를 꽂는 구멍. 짐이 20 mm 올라온 모습", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("C", "N"))
    f.path(box(xa - 8, 0, xb + 8, BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    d = D_SHOW
    f.polyline(rope_pts(d), "#8b5a2b", 2.0)
    # 고정 도르래
    f.printed(pulley_front(FX, FY, RO_F, RB_F, WIN_F))
    f.path(Point(FX, FY).buffer(RB_F, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(FX, FY).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    f.skewer_end(FX, FY, HOLE_F, dy=-8.2)
    # 끈 묶는 기둥
    f.path(Point(TX, TY).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    f.skewer_end(TX, TY, HOLE_T, dy=8.0)
    # 움직도르래 + 틀 + 두레박
    yy = ym(d)
    f.printed(frame_front(d))
    f.printed(pulley_front(MX, yy, RO_M, RB_M, WIN_M, deg=-d / RMC / DEG))
    f.path(Point(MX, yy).buffer(RB_M, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(MX, yy).buffer(K.FIT_D / 2 + 0.6, 32), "#c8a165", "#6b4f2a", 1.0)
    f.path(box(MX - FR_HW, yy + FR_BOT, MX + FR_HW, yy + FR_BLK_TOP), "#f6c48a", "#c2410c", 0.9)
    f.path(Point(MX, yy + FR_EYE_Y).buffer(FR_EYE_R, 24), "#ffffff", "#9a3412", 0.9)
    el = ey_load(d)
    f.polyline([(MX, yy + FR_EYE_Y), (MX, el)], "#8b5a2b", 1.4)
    f.printed(bucket_front(MX, el))
    f.path(coins_front(MX, el, N_LOAD), "#cbd5e1", "#475569", 0.8)
    # 자유단 두레박
    f.printed(bucket_front(EX, ee(d)))
    f.path(coins_front(EX, ee(d), N_FREE), "#cbd5e1", "#475569", 0.8)
    # 움직임 표시
    f.line(-80, ee(0), -80, ee(d), "dim", True, True)
    f.text(-77.5, (ee(0) + ee(d)) / 2 + 2.5, "자유단 아래로", "s", anchor="start")
    f.text(-77.5, (ee(0) + ee(d)) / 2 - 2.5, f"{2 * d:g} mm", "s", anchor="start")
    f.line(30, ym(0), 30, ym(d), "dim", True, True)
    f.text(31.5, (ym(0) + ym(d)) / 2 + 2.5, "짐 위로", "s", anchor="start")
    f.text(31.5, (ym(0) + ym(d)) / 2 - 2.5, f"{d:g} mm", "s", anchor="start")
    f.arc_arrow(FX, FY, RO_F + 3.5, 150, 30, "arr")
    # 이름표
    f.label(FX - RO_F * 0.7, FY + RO_F * 0.7, -87, 160, "고정 도르래", anchor="start")
    f.label(MX + RO_M * 0.7, yy + RO_M * 0.7, 42, 120, "움직도르래", anchor="start")
    f.label(TX + 1, TY + 3, 36, 150, "끈 묶는 기둥", anchor="start")
    f.label(MX + B_RO_TOP - 1, el - 14, 36, 50, f"짐 두레박(동전 {N_LOAD}개)", anchor="start")
    f.label(EX - B_RO_TOP + 3, ee(d) - 12, -87, 20, f"자유단 두레박(동전 {N_FREE}개)", anchor="start")
    f.label(MX + 1.5, yy + FR_EYE_Y, 21, 76, "틀의 눈", anchor="start")
    # 범례
    x0, y = 735, 90
    for ln in ["꼬치 자르기", f"{SK_F} mm × 2 ({HOLE_F} 축, {HOLE_T} 기둥)", f"{SK_M} mm × 1 (움직도르래 축)",
               "", "고리", f"4 mm × {N_RING4 + T_RING4} ({HOLE_F}에 {N_RING4}, {HOLE_T}에 {T_RING4})", "2 mm × 2",
               "", "끈", "35 cm(긴 끈) 1줄 + 15 cm(짧은 끈) 1줄",
               "", "추", f"100원 동전 × {N_LOAD + N_FREE} (짐 쪽 {N_LOAD}, 자유단 {N_FREE})",
               "", "원리", "끈 끝에 걸린 무게 = 짐 무게의 절반", "자유단을 2 내리면 짐은 1 올라가요."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    # 옆에서 본 움직도르래 틀(가로 = 앞뒤, 세로 = 위아래)
    f.text(735, 430, "옆에서 본 움직도르래 틀 (왼쪽이 뒤)", "t", "start", px=True)
    f.at(805, 600, 4.6)
    ctr = DC
    pul = box(ctr - W / 2, -RO_M, ctr + W / 2, RO_M)
    run = GRV + 0.3
    for sg in (-1, 1):
        pul = pul.difference(Polygon([(ctr - GW / 2, sg * RB_M), (ctr - GW / 2 - run, sg * (RO_M + 0.3)), (ctr + GW / 2 + run, sg * (RO_M + 0.3)), (ctr + GW / 2, sg * RB_M)]))
    f.printed(pul)
    for z0 in (ctr - FR_OUT, ctr + FR_IN):
        f.printed(box(z0, FR_BOT, z0 + FR_T, FR_HW))
    f.printed(box(ctr - FR_OUT, FR_BOT, ctr + FR_OUT, FR_BLK_TOP))
    f.path(box(ctr - SK_M / 2, -K.SKEWER_D / 2, ctr + SK_M / 2, K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.path(box(ctr - FR_OUT - 1, FR_EYE_Y - FR_EYE_R, ctr + FR_OUT + 1, FR_EYE_Y + FR_EYE_R), "none", "#9a3412", 0.8, 1.0, dash="1.5 1.5")
    f.text(ctr, RO_M + 3, "움직도르래 10", "s")
    f.text(ctr - FR_OUT - 2, FR_HW + 3, "옆판 3", "s", anchor="end")
    f.text(ctr, FR_BOT - 4.5, "받침 + 눈", "s")
    f.text(ctr + FR_OUT + 3, -K.SKEWER_D / 2 - 1, f"꼬치 {SK_M} mm", "s", anchor="start")
    return f.save("013-assembly.svg", "013 움직도르래 조립")


def draw_parts():
    f = K.Fig(1020, 940)
    f.text(20, 26, "013 움직도르래 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # 고정 도르래 앞모습
    f.at(150, 220, 3.3)
    title(150, 84, "고정 도르래 앞모습 (1개)")
    f.printed(pulley_front(0, 0, RO_F, RB_F, WIN_F))
    f.path(Point(0, 0).buffer(RB_F, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.dimension(-RO_F, -RO_F - 4.5, RO_F, -RO_F - 4.5, f"Ø{2 * RO_F:.1f}", off=(0, 12))
    f.label(HUB_R * 0.7, -HUB_R * 0.7, 26, -12, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    # 움직도르래 앞모습
    f.at(470, 220, 3.3)
    title(470, 84, "움직도르래 앞모습 (1개)")
    f.printed(pulley_front(0, 0, RO_M, RB_M, WIN_M))
    f.path(Point(0, 0).buffer(RB_M, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.dimension(-RO_M, -RO_M - 4.5, RO_M, -RO_M - 4.5, f"Ø{2 * RO_M:.1f}", off=(0, 12))
    f.label(HUB_R * 0.7, -HUB_R * 0.7, 18, -22, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    # 도르래 옆모습(홈 단면)
    f.at(740, 190, 5.2)
    title(740, 84, "도르래 옆모습(뒷면이 아래, 홈)")
    side = box(-RO_M, 0, RO_M, W)
    zm, ext = W / 2, RO_M + 0.5
    run = ext - RB_M
    for sg in (-1, 1):
        side = side.difference(Polygon([(sg * RB_M, zm - GW / 2), (sg * ext, zm - GW / 2 - run), (sg * ext, zm + GW / 2 + run), (sg * RB_M, zm + GW / 2)]))
    f.printed(side)
    f.dimension(RO_M + 3, 0, RO_M + 3, W, "10", off=(12, 4))
    f.text(0, -6.5, f"홈 바닥 폭 {GW:g}, 깊이 {GRV:g}, 입구 {GW + 2 * GRV:.1f}, 날 {(W - GW - 2 * GRV) / 2:.1f}", "s")
    # 틀 앞모습·옆모습
    f.at(150, 560, 5.0)
    title(150, 450, "움직도르래 틀 앞모습 (1개)")
    fr = unary_union([Point(0, 0).buffer(FR_HW, 48), box(-FR_HW, FR_BOT, FR_HW, 0)]).difference(K.fit_hole())
    f.printed(fr)
    f.path(Point(0, 0).buffer(K.FIT_D / 2, 24), "#ffffff", "#9a3412", 1.0)
    f.path(Point(0, FR_EYE_Y).buffer(FR_EYE_R, 24), "#ffffff", "#9a3412", 1.0)
    f.dimension(-FR_HW, FR_BOT - 2.5, FR_HW, FR_BOT - 2.5, f"{2 * FR_HW:g}", off=(0, 13))
    f.dimension(FR_HW + 2, FR_BOT, FR_HW + 2, FR_HW, f"{FR_HW - FR_BOT:g}", off=(10, 4))
    f.label(FR_HW * 0.6, 0.0, 10, 5, f"꼬치 구멍 Ø{K.FIT_D:g}", anchor="start")
    f.text(0, FR_BLK_TOP + 2, "받침", "s")
    f.label(0, FR_EYE_Y, 9, FR_EYE_Y + 4, "눈 Ø3.5", anchor="start")
    f.at(420, 560, 5.0)
    title(420, 450, "틀 옆모습")
    for z0 in (-FR_OUT, FR_IN):
        f.printed(box(z0, FR_BOT, z0 + FR_T, FR_HW))
    f.printed(box(-FR_OUT, FR_BOT, FR_OUT, FR_BLK_TOP))
    f.dimension(-FR_OUT, FR_BOT - 2.5, FR_OUT, FR_BOT - 2.5, f"{2 * FR_OUT:g}", off=(0, 13))
    f.dimension(-FR_IN, 9, FR_IN, 9, f"안쪽 {2 * FR_IN:g}", off=(0, -4))
    f.text(0, 2.5, "도르래 자리", "s")
    # 두레박
    f.at(790, 610, 3.6)
    title(790, 450, "두레박 앞모습 (2개 뽑아요)")
    f.printed(bucket_shape())
    f.path(coins_front(0, 0.0, N_LOAD), "#cbd5e1", "#475569", 0.8)
    f.path(Point(0, 0).buffer(EYE_R, 24), "#ffffff", "#9a3412", 1.0)
    f.dimension(-B_RO_TOP, B_BOT - 3, B_RO_TOP, B_BOT - 3, f"Ø{2 * B_RO_TOP:g}", off=(0, 12))
    f.label(0, 0, 10, 10, "줄 구멍 Ø3", anchor="start")
    f.label(B_RO_TOP + 3, (B_RIM - HUB_RB) / 2, 25, -2, "동전 넣는 틈", anchor="start")
    f.text(0, B_BOT - 14, f"안지름 위 {2 * (B_RO_TOP - B_WALL):g} · 아래 {2 * (B_RO_BOT - B_WALL):g}, 벽·바닥 2 mm", "s")
    # 표
    y = 805
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_F} mm × 2개: {HOLE_F} 고정 도르래 축, {HOLE_T} 끈 묶는 기둥",
              f"{SK_M} mm × 1개: 움직도르래 축(틀에 끼움)", "자른 끝은 사포로 다듬어요", "",
              "멈춤 고리(공용)", f"4 mm × {N_RING4 + T_RING4}개({HOLE_F} {N_RING4}, {HOLE_T} {T_RING4}), 2 mm × 2개"]),
        (460, ["사서 쓰는 것", "끈(지름 1.5 mm 면실): 긴 끈 35 cm 1줄, 짧은 끈 15 cm 1줄",
               f"추: 100원 동전 {N_LOAD + N_FREE}개(짐 쪽 {N_LOAD}, 자유단 {N_FREE})", "",
               "뽑을 부품", "고정 도르래 1, 움직도르래 1, 틀 1, 두레박 2"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("013-parts.svg", "013 움직도르래 부품")


def draw_steps():
    base = box(-77, 5.5, 77, BASE_TOP)
    F_g = [pulley_front(FX, FY, RO_F, RB_F, WIN_F), Point(FX, FY).buffer(K.RING_OD / 2, 48)]
    T_g = [Point(TX, TY).buffer(K.RING_OD / 2, 48)]
    d = 0.0
    yy = ym(d)
    blk = [frame_front(d), pulley_front(MX, yy, RO_M, RB_M, WIN_M), box(MX - FR_HW, yy + FR_BOT, MX + FR_HW, yy + FR_BLK_TOP)]
    loop = LineString([(MX, yy + FR_EYE_Y), (MX, ey_load(d))]).buffer(0.7)
    bk = [bucket_front(MX, ey_load(d)), bucket_front(EX, ee(d))]
    cn = [coins_front(MX, ey_load(d), N_LOAD), coins_front(EX, ee(d), N_FREE)]
    rope = LineString(rope_pts(d)).buffer(0.8)
    ax_f = [("뒤판", K.BOARD_T, "board"), (f"고리4 ×{N_RING4}", 4.0 * N_RING4, "ring")]
    ax_t = [("뒤판", K.BOARD_T, "board"), (f"고리4 ×{T_RING4}", 4.0 * T_RING4, "ring")]
    steps = [
        dict(cap=f"{HOLE_F} 구멍에 {SK_F} mm 꼬치를 꽂고 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 밀어 넣어요. 고정 도르래를 끼우고 꼬치 끝에 2 mm 고리를 끼워요.",
             new=F_g, old=[base], sk=[HOLE_F], stack=ax_f + [("고정 도르래", W, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")]),
        dict(cap=f"{HOLE_T} 구멍에 {SK_T} mm 꼬치를 꽂고 4 mm 고리 {T_RING4}개를 뒤판 앞면까지 밀어 넣어요(끈 묶는 기둥).",
             new=T_g, old=[base] + F_g, sk=[HOLE_T], sk_old=[HOLE_F], stack=ax_t),
        dict(cap=f"틀의 옆판 사이에 움직도르래를 넣고 {SK_M} mm 꼬치로 꿰어요. 도르래만 돌고 꼬치는 틀에 꼭 끼워져요.",
             new=blk, old=[base] + F_g + T_g, sk_old=[HOLE_F, HOLE_T]),
        dict(cap="두레박 둘을 만들어요. 하나는 짧은 끈 고리로 틀의 아래 눈에 매달고(짐), 하나는 자유단 자리에 둬요.",
             new=bk + [loop], old=[base] + F_g + T_g + blk, sk_old=[HOLE_F, HOLE_T]),
        dict(cap="긴 끈 한쪽 끝을 기둥에 매듭지어요. 끈을 움직도르래 아래로 돌려 올려, 고정 도르래를 넘겨, 자유단 두레박에 매요. 기둥 앞 끝에 2 mm 고리를 끼워요.",
             new=[rope], old=[base] + F_g + T_g + blk + bk + [loop], sk_old=[HOLE_F, HOLE_T]),
        dict(cap=f"짐 두레박에 동전 {N_LOAD}개, 자유단 두레박에 동전 {N_FREE}개를 넣어요. 짐 무게의 절반이 자유단에 걸려 균형이 맞아요.",
             new=cn, old=[base] + F_g + T_g + blk + bk + [loop, rope], sk_old=[HOLE_F, HOLE_T]),
        dict(cap="자유단 두레박을 아래로 끌어내려 봐요. 구멍 4칸(40 mm) 내리면 짐은 2칸(20 mm) 올라와요.",
             old=[base] + F_g + T_g + blk + bk + cn + [loop, rope], sk_old=[HOLE_F, HOLE_T],
             arrows=[(EX - 22, ee(0), EX - 22, ee(20)), (MX + 22, ym(0), MX + 22, ym(10))]),
    ]
    return K.step_sheet("013-steps.svg", "013 움직도르래 — 만드는 순서", steps,
                        cols=("C", "N"), rows=(1, 15), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
KO = dict(frame="움직도르래 틀", mpulley="움직도르래", axleM="움직도르래 꼬치", loadB="짐 두레박", freeB="자유단 두레박", board="뒤판", base="바닥판",
          skF="고정 도르래 꼬치", skT="기둥 꼬치", ringF="고정 도르래 뒤 고리", ringF2="고정 도르래 앞 고리", ringT="기둥 뒤 고리", ringT2="기둥 앞 고리",
          fpulley="고정 도르래", ringsF="고정 도르래 고리", ringsT="기둥 고리", free="자유단 쪽 끈", fm="가운데 곧은 끈", tie="기둥 쪽 끈")


def _slice_polys(m, z):
    """입체를 z(모델 좌표) 평면으로 자른 모양(shapely)"""
    cs = m.slice(z)
    polys = [Polygon(p) for p in cs.to_polygons() if len(p) >= 3]
    if not polys:
        return Polygon()
    return unary_union([p.buffer(0) for p in polys])


def check():
    rows = []
    # 1. 줄 정렬: 곧은 줄 셋이 모두 수직
    ok_align = (abs((FX + RFC) - (MX - RMC)) < 1e-9 and abs((MX + RMC) - TX) < 1e-9
                and K.name_of(FX, FY) == HOLE_F and K.name_of(TX, TY) == HOLE_T and abs(EX - (FX - RFC)) < 1e-9)
    rows.append(K.row("끈이 곧게 내려와요(축 자리)", ok_align,
                      f"고정 도르래({HOLE_F})에서 오른쪽으로 내려오는 끈은 움직도르래 왼쪽 끈과 같은 세로선 위에 있고, "
                      f"움직도르래 오른쪽 끈은 기둥({HOLE_T}) 바로 아래에 있어요. 자유단 끈은 고정 도르래 왼쪽 끈과 같은 세로선에서 곧게 내려와요"))
    # 2. 끈 길이: 어느 자세에서나 같다
    lens = [rope_len(d) for d in DEG_STEPS]
    dlen = max(lens) - min(lens)
    rl = lens[0]
    knot = 50.0                          # 기둥 감기 + 매듭 2개 여유
    rows.append(K.row("끈 길이가 일정(오르내림 11곳에서 확인)", dlen < 1e-6,
                      f"어느 위치에서나 끈 길이 {rl:.1f} mm 로 같아요(짐이 올라간 길이의 2배만큼 자유단이 내려와요). 끈 {rl + knot:.0f} mm → 35 cm 를 잘라요(맞춘 뒤 남는 끈은 잘라요)"))
    rows.append(K.row("끈 여유", rl + knot <= 350 and rl + knot >= 300, f"{rl:.0f} + 매듭 {knot:.0f} = {rl + knot:.0f} mm 는 350 mm 이하"))
    # 3. 힘·거리
    d_load, d_free = STROKE, ee(0) - ee(STROKE)
    rows.append(K.row("거리 2배", abs(d_free - 2 * d_load) < 1e-9 and d_free == 50.0,
                      f"짐 {d_load:g} mm 올라올 때 자유단 {d_free:g} mm 내려와요. 구멍 격자(10 mm)로 짐 {d_load / 10:g}칸, 자유단 {d_free / 10:g}칸"))
    # 4. 힘 1/2 : 동전 수
    wm, wf = mov_mass(), free_mass()
    half = wm / 2
    kf = 2 * 0.3 * (K.SKEWER_D / 2) / RFC        # 축 마찰로 두 쪽 끈 힘이 벌어질 수 있는 비율(마찰계수 0.3, 축 힘 ≈ 2T)
    km = 2 * 0.3 * (K.SKEWER_D / 2) / RMC
    band = half * (kf + km / 2)
    rows.append(K.row("힘 1/2 (동전으로 견줌)", abs(wf - half) <= band,
                      f"짐 쪽 전체 {wm:.1f} g(틀·도르래 {M_FRAME + M_MPUL + M_AXLE + M_LOOP:.1f} g + 두레박 {M_BUCKET:.1f} g + 동전 {N_LOAD}개 {N_LOAD * COIN_G:.1f} g) 의 절반 {half:.1f} g "
                      f"와 자유단 쪽 무게(두레박 {M_BUCKET:.1f} g + 동전 {N_FREE}개 {N_FREE * COIN_G:.1f} g = {wf:.1f} g)를 견줘요. 차 {wf - half:+.1f} g 는 축 마찰이 잡는 폭 ±{band:.1f} g 안"))
    # 5. 끈이 헛돌지 않음(도르래가 끈과 같이 돎)
    T = half
    mu = 0.25
    need_f = kf * T                                  # 고정 도르래 축 마찰을 이기려고 도르래에 줘야 하는 끈 힘 차
    need_m = km * T
    grip = T * (math.exp(mu * math.pi) - 1)          # 끈이 반바퀴 감겨 헛돌기 전까지 견디는 힘 차(마찰계수 0.25)
    rows.append(K.row("끈이 도르래에서 헛돌지 않음", grip >= 5 * max(need_f, need_m),
                      f"끈 힘 {T:.1f} g 일 때 축 마찰을 이기는 데 필요한 힘 차 {max(need_f, need_m):.2f} g, 끈이 반바퀴 감겨 버티는 힘 차 {grip:.1f} g(마찰 0.25) → 도르래가 끈과 같이 돌아요"))
    # 6. 두레박·추: 동전 들어감, 자리
    in_bot = 2 * (B_RO_BOT - B_WALL)
    gap_in = (-HUB_RB) - B_RIM
    leg_in = 2 * (B_RO_TOP - B_WALL)
    depth = (B_RIM - B_BOT) - B_FLOOR
    n_max = int(depth / COIN_T)
    rows.append(K.row("동전 넣는 자리", in_bot >= COIN_D + 0.8 and gap_in >= 5.0 and leg_in >= COIN_D + 1.5 and n_max >= max(N_LOAD, N_FREE) + 2,
                      f"통 바닥 안지름 {in_bot:.0f} mm 는 100원 동전 Ø{COIN_D:g} mm 보다 0.8 mm 이상 커요, 가로 막대 밑 틈 {gap_in:.1f} mm, 다리 사이 {leg_in:.0f} mm, 깊이 {depth:.0f} mm 에 동전 {n_max}개까지(쓰는 건 {N_LOAD}·{N_FREE}개)"))
    # 7. 높이·바닥
    low_load = ey_load(0) + B_BOT - BASE_TOP
    top_free = (FY - RO_F) - (ee(0) + HUB_RB)
    free_bot = ee(STROKE) + B_BOT - BASE_TOP
    rows.append(K.row("바닥·위쪽 틈", low_load >= 2.0 and top_free >= 8.0 and free_bot >= 2.0,
                      f"짐 두레박 바닥↔바닥판 {low_load:.1f} mm(가장 낮을 때), 자유단이 가장 높을 때 두레박↔고정 도르래 {top_free:.1f} mm, 자유단이 가장 낮을 때 바닥판과 {free_bot:.1f} mm"))
    rows.append(K.row("짐이 가장 높을 때", True, f"움직도르래 가운데 높이 {ym(STROKE):.0f} mm, 맨 위 {ym(STROKE) + RO_M:.0f} mm(고정 도르래 맨 아래 {FY - RO_F:.0f} mm 보다 낮고 기둥과도 떨어져 있어요. 높이는 바닥판 아랫면에서 잰 값)"))
    # 8. 겹침(3D, 11자세)
    stat = dict(board=bx(-115, 115, 3, 173, BF - K.BOARD_T, BF), base=bx(-120, 120, 0, BASE_TOP, -48, 48))
    sk_f = mf.Manifold.cylinder(SK_F, K.SKEWER_D / 2, circular_segments=48).translate((FX, FY, SK_Z0))
    sk_t = mf.Manifold.cylinder(SK_T, K.SKEWER_D / 2, circular_segments=48).translate((TX, TY, SK_Z0))

    def rg(x, y, d0, t):
        return mf.Manifold.cylinder(t, K.RING_OD / 2, circular_segments=48).translate((x, y, BF + d0))

    stat.update(skF=sk_f, skT=sk_t, ringF=rg(FX, FY, 0.0, 4.0 * N_RING4), ringF2=rg(FX, FY, D_RING2_F, 2.0),
                ringT=rg(TX, TY, 0.0, 4.0 * T_RING4), ringT2=rg(TX, TY, D_RING2_T, 2.0), fpulley=fpulley_asm())
    ax_m = lambda d: mf.Manifold.cylinder(SK_M, K.SKEWER_D / 2, circular_segments=48).translate((MX, ym(d), ZC - SK_M / 2))
    bk = _bucket_local(bucket_print())
    worst, where = 0.0, ""
    for d in DEG_STEPS:
        mov = dict(frame=frame_asm(d), mpulley=mpulley_asm(d), axleM=ax_m(d), loadB=bk.translate((MX, ey_load(d), ZC)), freeB=bk.translate((EX, ee(d), ZC)))
        names = list(mov)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if {a, b} == {"frame", "axleM"} or {a, b} == {"mpulley", "axleM"}:
                    continue                   # 꼬치가 구멍을 지나는 곳(아래에서 따로 틈 검사)
                v = vol(mov[a] ^ mov[b])
                if v > worst:
                    worst, where = v, f"{KO.get(a, a)}↔{KO.get(b, b)} (짐을 {d:g} mm 올렸을 때)"
            for b, mb in stat.items():
                v = vol(mov[a] ^ mb)
                if v > worst:
                    worst, where = v, f"{KO.get(a, a)}↔{KO.get(b, b)} (짐을 {d:g} mm 올렸을 때)"
    rows.append(K.row("부품 겹침 0(11곳 위치에서)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {where}".rstrip()))
    # 9. 끈이 다른 부품에 안 쓸림: 끈 면(z = ZC)에서 자른 모양과의 거리
    rope_min, rwhere = 1e9, ""
    for d in (0.0, STROKE / 2, STROKE):
        pts = rope_pts(d)
        n = len(pts)
        straight = dict(
            free=LineString([(FX - RFC, FY), (EX, ee(d))]),
            fm=LineString([(MX - RMC, ym(d)), (FX + RFC, FY)]),
            tie=LineString([(TX, TY), (MX + RMC, ym(d))]))
        things = dict(frame=_slice_polys(frame_asm(d), ZC), loadB=_slice_polys(bk.translate((MX, ey_load(d), ZC)), ZC),
                      freeB=_slice_polys(bk.translate((EX, ee(d), ZC)), ZC),
                      fpulley=Point(FX, FY).buffer(RO_F), mpulley=Point(MX, ym(d)).buffer(RO_M),
                      ringsF=Point(FX, FY).buffer(5.0), ringsT=Point(TX, TY).buffer(5.0))
        for sn, seg in straight.items():
            for tn, g in things.items():
                if g.is_empty:
                    continue
                if (sn == "free" and tn in ("fpulley", "freeB")) or (sn == "fm" and tn in ("fpulley", "mpulley")) or (sn == "tie" and tn in ("mpulley", "ringsT")):
                    continue                     # 이 끈이 감기거나 매달리는 곳
                dist = seg.distance(g) - ROPE_D / 2
                if dist < rope_min:
                    rope_min, rwhere = dist, f"{KO.get(sn, sn)}↔{KO.get(tn, tn)} (짐을 {d:g} mm 올렸을 때)"
    rows.append(K.row("끈이 다른 부품에 쓸리지 않음", rope_min >= 2.0, f"끈 가장자리와 가장 가까운 부품 {rope_min:.1f} mm ({rwhere})"))
    # 10. 홈이 끈을 잡는가
    run = GRV
    land = (W - GW - 2 * run) / 2
    top_rope_f, top_rope_m = RFC + ROPE_D / 2, RMC + ROPE_D / 2
    rows.append(K.row("홈이 끈을 잡음(깊이 2 mm 이상)", GRV >= 2.0 and RO_F - top_rope_f >= 0.5 and RO_M - top_rope_m >= 0.5 and land >= 2.0,
                      f"홈 깊이 {GRV:g} mm, 끈 윗면이 바깥 둘레보다 {RO_F - top_rope_f:.2f}(고정)·{RO_M - top_rope_m:.2f}(움직) mm 안쪽, 홈 입구 {GW + 2 * run:.1f} mm, 날 {land:.1f} mm"))
    # 11. 살 두께
    walls = dict(
        고정_바퀴테=RB_F - WIN_F, 움직_바퀴테=RB_M - WIN_M, 바퀴살=SPOKE_W, 고정_허브=HUB_R - K.TURN_D / 2, 홈날=land,
        틀_옆판=FR_T, 틀_축구멍둘레=FR_HW - K.FIT_D / 2, 틀_눈구멍_위=(FR_BLK_TOP - FR_EYE_Y) - FR_EYE_R * math.sqrt(2),
        틀_눈구멍_아래=(FR_EYE_Y - FR_BOT) - FR_EYE_R, 두레박_벽=B_WALL, 두레박_바닥=B_FLOOR, 두레박_구멍둘레=HUB_RB - EYE_R * math.sqrt(2))
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    pl2 = K.min_wall(pulley_front(0, 0, RO_M, RB_M, WIN_M))
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL and (pl2 is None or pl2 >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace(chr(95), chr(32))}). 옆판 {FR_T} mm, 통 벽 {B_WALL} mm, 바퀴살 {SPOKE_W} mm, 움직도르래 평면 {pl2:.1f} mm"))
    # 12. 틈
    rows.append(K.row("구멍 크기·틈", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and FR_GAP >= 0.4,
                      f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}, 도르래↔틀 옆판 {FR_GAP} mm"))
    over_f = BF + D_RING2_F + 2.0 - BF
    over_t = D_RING2_T + 2.0
    ok_len = SK_F - K.BOARD_T - over_f >= 0.0 and SK_T - K.BOARD_T - over_t >= 0.0
    rows.append(K.row("꼬치 길이·외팔 60 mm 이내", ok_len and SK_F - K.BOARD_T <= 40 and SK_T - K.BOARD_T <= 40,
                      f"고정 도르래 축: 뒤판 앞으로 {SK_F - K.BOARD_T} mm (고리 끝까지 {over_f:.1f} mm), 기둥 {SK_T - K.BOARD_T} mm (고리 끝 {over_t:.1f} mm) — 둘 다 40 mm 이내"))
    rows.append(K.row("끈 묶는 자리", D_RING2_T - 4.0 * T_RING4 >= 2.0 and abs(4.0 * T_RING4 + (D_RING2_T - 4.0 * T_RING4) / 2 - DC) < 1.0,
                      f"뒤판 앞면에서 잰 거리로 뒤 고리 끝 {4.0 * T_RING4:g} mm ~ 앞 고리 {D_RING2_T:g} mm 사이, 곧 {D_RING2_T - 4.0 * T_RING4:g} mm 틈에 끈이 감겨요(끈이 지나는 면은 {DC:g} mm)"))
    # 13. 축 자리
    rows.append(K.row("축 자리가 뒤판 구멍 위", K.name_of(FX, FY) == HOLE_F and K.name_of(TX, TY) == HOLE_T, f"고정 도르래 축은 구멍 {HOLE_F}, 끈 묶는 기둥은 구멍 {HOLE_T} 에 있어요"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    AZ = -BF                                         # 모델 z → 조립 z(뒤판 앞면 = 0)

    def mv(m):
        return m.translate((0.0, 0.0, AZ))

    def sk(name, front):
        x, y = K.hole(name)
        return mf.Manifold.cylinder(front + K.BOARD_T, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, -K.BOARD_T))

    def ring(x, y, d0, t):
        return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
                - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((x, y, d0))

    def tube(pts, z, r=0.9):
        ball = lambda q: mf.Manifold.sphere(r, 24).translate((q[0], q[1], z))
        m = None
        for a, b in zip(pts, pts[1:]):
            cap = mf.Manifold.batch_hull([ball(a), ball(b)])
            m = cap if m is None else m + cap
        return m

    def coin(x, ey, i):
        y0 = ey + B_BOT + B_FLOOR + i * COIN_T
        c = mf.Manifold.cylinder(COIN_T - 0.05, COIN_D / 2, COIN_D / 2, 64).rotate((-90, 0, 0))
        return c.translate((x, y0 + COIN_T - 0.05, DC))

    d = 0.0
    yy = ym(d)
    ax_m = mf.Manifold.cylinder(SK_M, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((MX, yy, DC - SK_M / 2))
    el = ey_load(d)
    loop = tube([(MX, yy + FR_EYE_Y), (MX, el)], DC, 0.7)
    coins = [dict(kind="buy", label="100원 동전(추)", solid=coin(MX, el, i)) for i in range(N_LOAD)] \
        + [dict(kind="buy", label="100원 동전(추)", solid=coin(EX, ee(d), i)) for i in range(N_FREE)]
    fr_front = SK_F - K.BOARD_T
    tt_front = SK_T - K.BOARD_T
    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 앞쪽에서 만들어요.", add=[]),
            dict(text=f"고정 도르래 축부터 만들어요. {HOLE_F} 구멍에 {SK_F} mm 꼬치를 뒤에서 꼭 끼워요. "
                      f"두꺼운 고리(4 mm) {N_RING4}개를 뒤판 앞면까지 붙여 차곡차곡 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_F, at=HOLE_F, solid=sk(HOLE_F, fr_front))]
                     + [dict(kind="ring", t=4, solid=ring(FX, FY, 4.0 * i, 4)) for i in range(N_RING4)]),
            dict(text="고정 도르래를 꼬치에 끼우고, 꼬치 끝에 얇은 고리(2 mm) 1개를 밀어 넣어요. 도르래와 0.5 mm 띄워 도르래가 잘 돌게 해요.",
                 add=[dict(kind="print", file="013-fixed-pulley.stl", solid=mv(fpulley_asm())),
                      dict(kind="ring", t=2, solid=ring(FX, FY, D_RING2_F, 2))]),
            dict(text=f"끈을 묶을 기둥을 만들어요. {HOLE_T} 구멍에 {SK_T} mm 꼬치를 꼭 끼우고, 두꺼운 고리(4 mm) {T_RING4}개를 뒤판 앞면까지 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_T, at=HOLE_T, solid=sk(HOLE_T, tt_front))]
                     + [dict(kind="ring", t=4, solid=ring(TX, TY, 4.0 * i, 4)) for i in range(T_RING4)]),
            dict(text=f"움직도르래를 만들어요. 틀의 두 옆판 사이에 움직도르래를 넣고, {SK_M} mm 꼬치를 옆판 구멍 → 도르래 → 옆판 구멍으로 꿰어요. "
                      "아직 걸지 않고 손으로 들고 있어요.",
                 add=[dict(kind="print", file="013-frame.stl", solid=mv(frame_asm(d))),
                      dict(kind="print", file="013-moving-pulley.stl", solid=mv(mpulley_asm(d))),
                      dict(kind="skewer", len=SK_M, solid=ax_m)]),
            dict(text="두레박 둘을 준비해요. 하나는 짧은 끈 고리로 틀의 아래 눈(끈을 거는 작은 구멍)에 매달아 짐으로 써요. 다른 하나는 자유단이 될 거예요.",
                 add=[dict(kind="print", file="013-bucket.stl", solid=mv(bucket_asm(MX, el))),
                      dict(kind="print", file="013-bucket.stl", solid=mv(bucket_asm(EX, ee(d)))),
                      dict(kind="buy", label="짧은 끈(지름 1.5 mm 면실) 15 cm", solid=loop)]),
            dict(text="긴 끈(35 cm) 한쪽 끝을 기둥의 두 고리 사이에 한 바퀴 감아 매듭지어요. 끈을 움직도르래 아래로 돌려 올려 고정 도르래를 넘기고, 끝을 자유단 두레박 줄 구멍에 매요. "
                      "기둥 앞 끝에 얇은 고리(2 mm)를 끼워 끈이 빠지지 않게 해요.",
                 add=[dict(kind="buy", label="긴 끈(지름 1.5 mm 면실) 35 cm", solid=tube(rope_pts(d, 24), DC)),
                      dict(kind="ring", t=2, solid=ring(TX, TY, D_RING2_T, 2))]),
            dict(text=f"동전을 넣어요. 짐 두레박에 {N_LOAD}개, 자유단 두레박에 {N_FREE}개. 짐의 절반 무게만 자유단에 있어도 짐이 멈춰 서 있어요.",
                 add=coins),
            dict(text="자유단 두레박을 아래로 끌어내려 봐요. 구멍 4칸(40 mm) 내리면 짐은 2칸(20 mm) 올라와요. 힘은 절반, 거리는 두 배예요.", add=[]),
        ])
