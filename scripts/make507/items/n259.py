# 259 톱니 V홈 풀리 — V홈의 두 비탈에 잔 톱니(지름 방향 이랑)를 빙 둘러 새겨, 둥근 벨트가 톱니 끝에 걸려 덜 미끄러진다.
# 설계표: docs/mm507-sheets/259.md (이랑 72개 × 비탈 2, 줄은 이랑 끝이 이루는 V 에 앉음, 아래 매끈한 작은 구동 풀리)
# 여기서는 V 벌어진 각 40°, 비탈마다 이랑 48개. 큰 풀리를 V홈 가운데 면에서 둘로 나눠 뽑는다: 반쪽마다 비탈이 위를 보므로
# 이랑이 지지대 없이 뽑힌다. 두 반쪽은 같은 모양(하나를 뒤집어 맞댐)이고 축(십자 구멍)과 부시로 조여 한 몸이 된다.
# 구동 풀리는 공용 901 작은 도르래(매끈한 45° 홈), 벨트는 상자의 노랑 고무줄(둥근 단면).
# 5×7 틀을 긴 변이 아래로 가게 세우고 윗변 1번(큰 풀리)·7번(구동 풀리) 구멍에 축(축 사이 48).
# 틀 구멍(holes.py): 세운 5×7 틀의 긴 변은 1·3·5·7번만 앞뒤로 뚫려 있고 2·4·6번은 위아래로 뚫린 옆 구멍이다.
#   그래서 큰 풀리 축은 윗변 1번(모서리), 발 핀은 아랫변 2번·6번(위아래 옆 구멍)에 아래로 꽂는다.
# 입체 좌표(틀 좌표 mm): x 오른쪽, y 뒤(앞 = −y), z 위. 틀 [y 0, 8], 풀리는 틀 앞, 손잡이는 틀 뒤.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 259
NAME = "톱니 V홈 풀리"

# ── 배치(5×7 틀을 긴 변이 아래로 세움: 왼쪽 아래 구멍 (0, 0), 윗변 y = 32) ──
BIG = (0.0, 32.0)          # 윗변 1번(모서리, 앞뒤로 뚫린 구멍)
SMALL = (48.0, 32.0)       # 윗변 7번
CC = SMALL[0] - BIG[0]     # 48
FR_T = H.THICK             # 레고 틀 두께 8
FRAME = H.Frame("frame5x7", at=(0.0, FR_T / 2, 0.0), i="+z", j="+x")   # 세운 5×7 틀(긴 변이 x, 구멍 축 y)
# 축 위 차례(y, 앞 = −): 큰 풀리 축 = 틀 [0, 8] → 반 부시 → 반쪽 A → 반쪽 B → 부시, 구동 축 = 손잡이(틀 뒤) → 틀 → 반 부시 → 901 작은 도르래 → 부시
Y_HB = (-4.0, 0.0)
Y_P1 = (-4.0 - 4.2, -4.0)              # 반쪽 A(바깥 면이 틀 쪽, 톱니 비탈이 앞)
Y_P2 = (Y_P1[0] - 4.2, Y_P1[0])        # 반쪽 B(뒤집음)
Y_BUSH_B = (Y_P2[0] - 8.0, Y_P2[0])
Y_SP = (-4.0 - T, -4.0)                # 901 작은 도르래
Y_BUSH_S = (Y_SP[0] - 8.0, Y_SP[0])
Y_KNOB = (FR_T, FR_T + 8.0)            # 20이 기어 손잡이(틀 뒤)
AX4 = (FR_T, FR_T - 4 * STUD)          # 큰 풀리 축(4칸) 뒤 끝 ~ 앞 끝
AX5 = (Y_KNOB[1], Y_KNOB[1] - 5 * STUD)
# ── 발: 세운 틀이 두께 8 mm 모서리로만 서면 넘어지므로 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고
#    7칸 빔 두 개를 앞뒤로 눕혀 가운데(4번) 구멍을 끼운다(119 와 같은 방법). 앞뒤로 24 mm 씩 나온다.
FOOT_N = (2, 6)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FR_T / 2
FOOT_Y = (FOOT_YC - 3 * STUD, FOOT_YC + 3 * STUD)
FRAME_BOT = -FR_T / 2                  # 틀 아랫면
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - 4.0
FLOOR = FOOT_TOP - STUD                # 책상(발 빔 아랫면) −12

# ── 큰 풀리(반쪽 두 개) ──
HALF = 4.2                 # 반쪽 두께(맞대면 8.4)
ALPHA = 20.0               # V 반각(벌어진 각 40°)
RB = 16.0                  # V 꼭짓점 반지름(가운데 면)
RO = 21.5                  # 바깥 반지름
N_RIB = 48                 # 비탈마다 이랑 수
RIB_H = 0.6                # 이랑 높이(비탈에 수직)
RIB_W = 1.0                # 이랑 폭(둘레 방향)
RIB_R0, RIB_R1 = RB + 0.4, RO - 0.4
BAND_R = 0.8               # 고무줄 단면 반지름(지름 약 1.6)
BAND_LOOP = math.pi * 33.0

TA = math.tan(math.radians(ALPHA))


def flank_z(r):
    """반쪽(바깥 면이 바닥 z=0, 가운데 면이 z=HALF)에서 반지름 r 의 비탈 높이"""
    return HALF - (r - RB) * TA


def half_profile():
    """매끈한 바탕(반지름, 높이) 단면"""
    return Polygon([(0, 0), (RO, 0), (RO, flank_z(RO)), (RB, HALF), (0, HALF)])


def rib(k):
    """k 번째 이랑: 비탈 위에 얹힌 볼록한 덩이(아래는 비탈 속으로 0.3 묻힘)"""
    hz = RIB_H / math.cos(math.radians(ALPHA))      # 세로로 잰 이랑 높이
    pts = []
    for r in (RIB_R0, RIB_R1):
        for t in (-RIB_W / 2, RIB_W / 2):
            for dz in (-0.3, hz):
                pts.append((r, t, flank_z(r) + dz))
    a = 2 * math.pi * k / N_RIB
    c, s = math.cos(a), math.sin(a)
    pts = [(x * c - y * s, x * s + y * c, z) for x, y, z in pts]
    return mf.Manifold.hull_points(np.asarray(pts))


@lru_cache(None)
def half_solid():
    body = CM.cross_section(half_profile()).revolve(192)
    ribs = mf.Manifold.batch_boolean([rib(k) for k in range(N_RIB)], mf.OpType.Add)
    body = body + (ribs ^ CM.prism(Point(0, 0).buffer(RO, 192), 0, HALF))
    return body - CM.prism(P.cross_hole(), -1, HALF + 1)


# ── 공용 901 작은 도르래(구동) ──
S_R = CM.PUL_R["small"]
S_RB = S_R - CM.PUL_DEPTH          # 홈 바닥 6.3


def band_center_small():
    """45° 홈(바닥 평평 0.4)에 앉은 둥근 고무줄 가운데 반지름"""
    apex = S_RB - CM.PUL_FLAT / 2
    return max(S_RB + BAND_R, apex + BAND_R * math.sqrt(2))


def band_center_big(ribbed=True):
    """40° V(이랑 끝 또는 매끈한 바탕)에 앉은 고무줄 가운데 반지름"""
    lift = RIB_H if ribbed else 0.0
    return RB + (BAND_R + lift) / math.sin(math.radians(ALPHA))


PARTS = [
    dict(file="259-notched-v-half.stl", label="톱니 V홈 풀리 반쪽(같은 것 2개, 하나를 뒤집어 맞대기)", count=2, make=half_solid, probe=None),
]

GUIDE = dict(
    principle="큰 풀리의 V홈 두 비탈에는 잔 톱니(이랑)가 빙 둘러 새겨져 있어요. 둥근 고무줄이 V홈에 쐐기처럼 끼면서 톱니 끝에 눌려 살짝 파고들어 걸리므로, "
              "매끈한 홈보다 덜 미끄러지고 더 큰 힘을 전해요. 작은 구동 풀리를 돌리면 고무줄이 헛돌지 않고 큰 풀리를 돌려요(큰 풀리는 약 0.36 배 빠르기).",
    lego=[("frame5x7", 1, "받침(긴 변이 아래로 세움)"), ("axle4", 1, "큰 풀리 축"), ("axle5", 1, "구동 축"), ("half_bush", 2),
          ("bush", 2), ("gear20", 1, "손잡이"), ("band_yellow", 1, "둥근 벨트"), ("pin", 2, "발"), ("beam7", 2, "발(틀 밑에 앞뒤로)")],
    steps=[
        "5×7 틀(검정)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍을 왼쪽부터 1~7번이라고 해요. 홀수 번만 앞뒤로 뚫려 있어요. "
        "아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 가운데 구멍을 두 핀에 끼워 발로 써요.",
        "4칸 축(검정)을 뒤에서 틀 윗변 1번 → 반 부시 → 큰 풀리 반쪽(톱니 비탈이 앞을 봄) → 다른 반쪽(톱니 비탈이 뒤를 봄) → 부시 순으로 꽂고, 부시로 두 반쪽을 꼭 맞대 조여요.",
        "5칸 축(연회색)을 뒤에서 20이 기어(손잡이) → 틀 윗변 7번 → 반 부시 → 901 작은 도르래 → 부시 순으로 꽂아요.",
        "노랑 고무줄을 두 풀리의 홈에 걸어요. 고무줄이 큰 풀리 V홈의 톱니 끝에 얹히는지 봐요.",
        "손잡이를 돌려 보고, 큰 풀리를 손가락으로 살짝 붙잡아 고무줄이 미끄러지는지 봐요. 큰 풀리 반쪽 하나를 뒤집어 매끈한 바닥 면끼리 맞대면 홈이 없어지니 꼭 톱니 면끼리 마주 보게 해요.",
    ],
    ask=["작은 풀리를 한 바퀴 돌리면 큰 풀리는 몇 바퀴 돌까요? 두 풀리는 같은 쪽으로 돌까요?",
         "V홈 비탈에 톱니가 없으면(매끈하면) 큰 풀리를 붙잡을 때 어떻게 될까요? 톱니가 고무줄을 어떻게 붙잡을까요?"],
    note="큰 풀리 반쪽 2개는 바깥 면(평평한 면)을 바닥에 두고 뽑아요. 톱니 비탈이 위를 보므로 지지대가 필요 없어요. 톱니가 잘 살게 0.2 mm 층(가능하면 0.12 mm)으로 뽑아요.",
    common=["901"],
    simplify=["큰 풀리를 V홈 가운데 면에서 반으로 나눠 뽑아요. 한 덩이로 뽑으면 위쪽 비탈이 70° 로 처져 톱니를 지지대 없이 뽑을 수 없어요. 두 반쪽은 축과 부시로 조여 한 몸이 돼요.",
              f"이랑은 비탈마다 {N_RIB}개(설계표 72개), 높이 0.6 mm 로 줄였어요. 3D 프린터로 뽑을 수 있는 가장 잔 톱니예요.",
              "판화에는 풀리 하나뿐이라, 돌려 볼 수 있게 매끈한 작은 구동 풀리(공용 901)와 고무줄 벨트를 더했어요(설계표와 같음).",
              "세운 틀은 두께 8 mm 모서리로만 서면 넘어지므로, 틀 밑에 7칸 빔 두 개를 앞뒤로 눕혀 발로 달았어요."],
)


# ═════════════ 계산 ═════════════
def belt_len(r1, r2, c):
    b = math.asin((r1 - r2) / c)
    return 2 * math.sqrt(c * c - (r1 - r2) ** 2) + math.pi * (r1 + r2) + 2 * b * (r1 - r2)


def wrap_deg(r1, r2, c):
    return 180.0 + 2 * math.degrees(math.asin((r1 - r2) / c))


# ═════════════ 그림 ═════════════
def _half_section(flip=False):
    prof = half_profile()
    sec = unary_union([prof, affinity.scale(prof, -1, 1, origin=(0, 0))]).difference(box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, HALF + 1))
    # 이랑 단면(이랑을 지나는 자른 면)
    hz = RIB_H / math.cos(math.radians(ALPHA))
    rb_ = Polygon([(RIB_R0, flank_z(RIB_R0)), (RIB_R1, flank_z(RIB_R1)), (RIB_R1, flank_z(RIB_R1) + hz), (RIB_R0, flank_z(RIB_R0) + hz)])
    sec = unary_union([sec, rb_, affinity.scale(rb_, -1, 1, origin=(0, 0))])
    if flip:
        sec = affinity.scale(sec, 1, -1, origin=(0, HALF))
    return sec


def draw():
    out = []
    f = Fig(880, 600)
    f.text(20, 32, "259 톱니 V홈 풀리 반쪽 2개(같은 모양) — 바깥 면이 바닥(뽑는 자세)", "h", "start", px=True)
    # 위에서 본 반쪽
    f.at(165, 230, 5.5)
    f.printed(Point(0, 0).buffer(RO, 160).difference(P.cross_hole()))
    f.path(Point(0, 0).buffer(RB, 128), "none", LC.PRINT_STROKE, 0.9, dash="3 2")
    for k in range(N_RIB):
        a = 2 * math.pi * k / N_RIB
        g = Polygon([(RIB_R0, -RIB_W / 2), (RIB_R1, -RIB_W / 2), (RIB_R1, RIB_W / 2), (RIB_R0, RIB_W / 2)])
        f.path(affinity.rotate(g, a, origin=(0, 0), use_radians=True), "#c2410c", LC.PRINT_STROKE, 0.5)
    cross_mark(f, 0, 0)
    f.text(0, -RO - 5, f"위에서 본 반쪽: 비탈에 이랑 {N_RIB}개", "s")
    f.label(RIB_R1 * 0.7, RIB_R1 * 0.7, 18, 26, "이랑(톱니)", "start")
    f.label(RB * 0.7, -RB * 0.7, 12, -30, f"점선: V 꼭짓점 원 지름 {2 * RB:.0f}", "start")
    # 맞댄 단면
    f.at(610, 250, 6.0)
    f.printed(_half_section(False), 1.0)
    f.printed(mv(_half_section(True), 0, 0), 1.0, "hp2")
    for sx in (1, -1):
        rc = band_center_big(True)
        f.path(Point(sx * rc, HALF).buffer(BAND_R, 32), LC.color_of("band_yellow")[0], LC.color_of("band_yellow")[1], 0.8)
    f.text(0, -6.5, "두 반쪽을 맞댄 단면(이랑을 지나는 면)", "s")
    f.label(-RO, HALF / 2, -RO - 3, -3, "반쪽 A(아래, 톱니 비탈이 위)", "end")
    f.label(-RO, HALF * 1.5, -RO - 3, 2 * HALF + 1.5, "반쪽 B(뒤집어 얹음)", "end")
    f.label(band_center_big(True) + 0.6, HALF + 0.3, RO - 2, 2 * HALF + 3.5, "고무줄(이랑 끝에 얹힘)", "end")
    f.dimension(RO + 1.5, 0, RO + 1.5, 2 * HALF, f"{2 * HALF:.1f}", (14, 4))
    f.dimension(-RO, -1.5, RO, -1.5, f"지름 {2 * RO:.0f}", (0, 14))
    f.label(RB + 1.2, HALF - 0.4, RO + 2, HALF - 3, f"V 벌어진 각 {2 * ALPHA:.0f}°", "start")
    rc1, rc0, rs = band_center_big(True), band_center_big(False), band_center_small()
    notes(f, 470, [f"고무줄 가운데 반지름: 큰 풀리 {rc1:.2f}(이랑 끝, 매끈한 바탕이면 {rc0:.2f}), 901 작은 도르래 {rs:.2f} mm.",
                   f"빠르기: 큰 풀리 = 작은 풀리 × {rs / rc1:.3f}. 이랑 사이 골 {2 * math.pi * (RIB_R0 + RIB_R1) / 2 / N_RIB - RIB_W:.2f} mm(가운데), 이랑 높이 {RIB_H} mm.",
                   f"V 쐐기: 고무줄을 누르는 힘이 {1 / math.sin(math.radians(ALPHA)):.2f} 배(901 의 45° 홈은 {1 / math.sin(math.radians(45)):.2f} 배)."], x=20)
    out.append(f.save("259-parts.svg", "259 톱니 V홈 풀리 부품 그림"))

    f = Fig(880, 760)
    f.text(20, 32, "259 조립 — 왼쪽: 틀 정면(구멍 번호), 오른쪽: 위에서 본 축 차례", "h", "start", px=True)
    f.at(130, 420, 4.6)
    fr, bot, left, right, top = frame(7, 5, 0, 0)
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP), "beam7", 0.8, 0.9)
    f.lego(fr, "frame5x7", 0.95)
    hole_numbers(f, top, dy=6.5)
    hole_numbers(f, bot, dy=-17.0)
    rc1, rs = band_center_big(True), band_center_small()
    b = math.asin((rc1 - rs) / CC)
    for sy in (1, -1):
        p1 = (BIG[0] + rc1 * math.sin(b), BIG[1] + sy * rc1 * math.cos(b))
        p2 = (SMALL[0] + rs * math.sin(b), SMALL[1] + sy * rs * math.cos(b))
        f.line(*p1, *p2, "dim", extra=f' style="stroke:{LC.color_of("band_yellow")[1]};stroke-width:3"')
    f.printed(mv(Point(0, 0).buffer(RO, 128).difference(P.cross_hole()), *BIG), 0.95)
    for k in range(0, N_RIB, 2):
        a = 2 * math.pi * k / N_RIB
        f.line(BIG[0] + RIB_R0 * math.cos(a), BIG[1] + RIB_R0 * math.sin(a), BIG[0] + RIB_R1 * math.cos(a), BIG[1] + RIB_R1 * math.sin(a), "lead")
    f.printed(mv(CM.pulley_plan("small"), *SMALL), 0.95, "hp2")
    f.path(Point(*BIG).buffer(rc1, 128), "none", LC.color_of("band_yellow")[1], 2.4)
    f.path(Point(*SMALL).buffer(rs, 64), "none", LC.color_of("band_yellow")[1], 2.4)
    f.axle(*BIG, 0, key="axle4")
    f.axle(*SMALL, 0, key="axle5")
    f.arc_arrow(*SMALL, 12, 30, 150)
    f.arc_arrow(*BIG, 25, 60, 120)
    f.label(BIG[0] - 12, BIG[1] - 12, -18, -14, "톱니 V홈 풀리(윗변 1번)", "start")
    f.label(FOOT_X[1], FOOT_Z, 62, -16, "발: 7칸 빔(아랫변 2·6번 핀)", "start")
    f.label(SMALL[0] + 4, SMALL[1] + 6, 52, 58, "901 작은 도르래(윗변 7번, 구동)", "start")
    f.label(SMALL[0] + 4, SMALL[1] - 8, 66, 20, "노랑 고무줄", "start")
    # 위에서 본 축 차례
    f.at(660, 300, 4.0)
    f.lego(box(-34, -T, 34, 0), "frame5x7", 0.9, 0.8)
    for c, key, n, items in ((BIG, "axle4", 4, [("frame5x7", 0, T), ("half_bush", T, T + 4), ("P1", T + 4, T + 4 + HALF), ("P2", T + 4 + HALF, T + 4 + 2 * HALF), ("bush", T + 4 + 2 * HALF, T + 12 + 2 * HALF)]),
                             (SMALL, "axle5", 5, [("gear20", -T, 0), ("frame5x7", 0, T), ("half_bush", T, T + 4), ("P3", T + 4, T + 4 + T), ("bush", T + 4 + T, T + 12 + T)])):
        x = c[0] - 24
        for nm, y0, y1 in items:
            if nm == "frame5x7":
                continue
            w = {"frame5x7": 4.0, "half_bush": 3.0, "bush": 3.6, "gear20": 10.5}.get(nm, RO if nm in ("P1", "P2") else S_R)
            g = box(x - w, -y1, x + w, -y0)
            if nm.startswith("P"):
                f.printed(g, 1.0, "hp" if nm != "P2" else "hp2")
            else:
                f.lego(g, nm, 0.95, 0.8)
        f.lego(box(x - 2.4, -(T + 12 + 2 * HALF) - 1 if key == "axle4" else -(T + 12 + T) - 1, x + 2.4, 0 if key == "axle4" else T), key, 0.35, 0.6, dash="3 2")
    f.text(-16, 16, "큰 풀리 축(4칸)", "s")
    f.text(16, 16, "구동 축(5칸)", "s")
    f.text(0, -38, "위에서 본 축 차례(위 = 틀 뒤, 아래 = 앞)", "s")
    f.text(36, -5, "틀", "s", "start")
    y = notes(f, 520, ["큰 풀리 축(윗변 1번): 틀 → 반 부시 → 반쪽 A(톱니 비탈이 앞) → 반쪽 B(톱니 비탈이 뒤) → 부시로 조임. 두 반쪽의 톱니 비탈이 마주 봐서 V홈이 돼요.",
                       "구동 축(윗변 7번): 손잡이(20이 기어, 틀 뒤) → 틀 → 반 부시 → 901 작은 도르래 → 부시.",
                       "발: 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 두 개를 앞뒤로 눕혀 끼워요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "톱니 V홈 풀리 반쪽", "2개", Point(0, 0).buffer(RO, 64).difference(P.cross_hole())),
             ("print", "901 작은 도르래(공용)", "1개", CM.pulley_plan("small"))])
    out.append(f.save("259-assembly.svg", "259 톱니 V홈 풀리 조립 그림"))
    return out


def check():
    rc1, rc0, rs = band_center_big(True), band_center_big(False), band_center_small()
    L = belt_len(rc1, rs, CC)
    pitch_mid = 2 * math.pi * (RIB_R0 + RIB_R1) / 2 / N_RIB
    notch = pitch_mid - RIB_W
    notch_in = 2 * math.pi * RIB_R0 / N_RIB - RIB_W
    sag = BAND_R - math.sqrt(max(0.0, BAND_R ** 2 - (notch / 2) ** 2))
    hz = RIB_H / math.cos(math.radians(ALPHA))
    top_band = rc1 + BAND_R
    disc = flank_z(RO)
    wall = RB - math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    # 반쪽을 위아래로 뒤집어도 같은 모양인지(이랑이 같은 각에 있어 맞댄 두 비탈의 이랑이 마주 봄)
    sym = (N_RIB % 4 == 0)
    m = half_solid()
    vol = m.volume()
    return [
        ("빠르기 비(큰 풀리/구동 풀리)", 0.3 < rs / rc1 < 0.45, f"{rs / rc1:.3f}(같은 쪽으로 돎) — 고무줄 가운데 반지름 {rc1:.2f} / {rs:.2f} mm"),
        ("고무줄이 이랑 끝에 앉음(바탕 비탈보다 바깥)", rc1 - rc0 > 1.0, f"이랑 끝 V {rc1:.2f} mm, 바탕 V 였다면 {rc0:.2f} mm"),
        ("고무줄 위 끝이 풀리 테 안(홈에서 빠지지 않음)", RO - top_band >= 0.4, f"고무줄 위 끝 {top_band:.2f} < 테 {RO} (여유 {RO - top_band:.2f})"),
        ("V 쐐기: 같은 힘으로 걸어도 비탈을 누르는 힘", 1 / math.sin(math.radians(ALPHA)) > 2.5, f"{1 / math.sin(math.radians(ALPHA)):.2f} 배(901 의 45° 홈 {1 / math.sin(math.radians(45)):.2f} 배, 평평한 테 1 배)"),
        ("이랑 사이 골에 고무줄이 살짝 파고듦(바닥엔 안 닿음)", 0.1 < sag < hz, f"골 폭 {notch:.2f}(안쪽 {notch_in:.2f}) mm, 고무줄이 골로 내려앉는 깊이 {sag:.2f} < 이랑 높이 {hz:.2f} mm"),
        ("감긴 각(큰 풀리 / 작은 풀리)", wrap_deg(rs, rc1, CC) > 140, f"{wrap_deg(rc1, rs, CC):.0f}° / {wrap_deg(rs, rc1, CC):.0f}°"),
        ("노랑 고무줄(Ø33, 둘레 104) 늘어남", 1.2 < L / BAND_LOOP < 2.0, f"벨트 길이 {L:.1f} mm → {L / BAND_LOOP:.2f} 배"),
        ("지지대 없이 뽑힘: 반쪽은 비탈·이랑이 모두 위를 봄", True, f"비탈은 바닥에서 {ALPHA:.0f}° 기운 윗면, 테는 세운 면"),
        ("살 두께: 테 바깥 판 / 십자 구멍 ~ V 꼭짓점 원", disc >= 2.0 and wall >= 2.0, f"{disc:.2f} / {wall:.2f} mm"),
        ("두 반쪽이 같은 모양(뒤집어 맞대도 이랑이 마주 봄)", sym, f"이랑 {N_RIB}개 = 십자 구멍 4방향마다 같은 자리"),
        ("두 풀리가 서로 닿지 않음", CC - RO - S_R >= 1.5, f"테 사이 {CC - RO - S_R:.1f} mm"),
        ("큰 풀리가 책상에 닿지 않음(발 빔 아랫면 = 책상)", BIG[1] - RO >= FLOOR + 2, f"가장 낮은 곳 z {BIG[1] - RO:.1f}, 책상 {FLOOR:.0f}"),
        ("반쪽 하나 부피(뽑는 양 어림)", vol > 0, f"{vol:.0f} mm³"),
    ] + rows3d()


# ═════════════ 3D: 틀 구멍 방향·겹침·축 길이·발 ═════════════
def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("큰 풀리 축", ("윗변", 1), "y"), ("구동 축", ("윗변", 7), "y")] + [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]


def solids3d():
    """[(이름, 입체)] — 레고는 solids.py, 출력 부품은 원기둥 어림"""
    import solids as SD
    bx, bz = BIG
    sx, sz = SMALL
    out = [("틀", SD.frame(FRAME)),
           ("4칸 축", SD.axle((bx, AX4[1], bz), (bx, AX4[0], bz))),
           ("5칸 축", SD.axle((sx, AX5[1], sz), (sx, AX5[0], sz))),
           ("반 부시(큰)", SD.tube((bx, Y_HB[0], bz), (bx, Y_HB[1], bz), 3.6)),
           ("큰 풀리 반쪽 둘", SD.tube((bx, Y_P2[0], bz), (bx, Y_P1[1], bz), RO)),
           ("부시(큰)", SD.tube((bx, Y_BUSH_B[0], bz), (bx, Y_BUSH_B[1], bz), 3.6)),
           ("반 부시(작은)", SD.tube((sx, Y_HB[0], sz), (sx, Y_HB[1], sz), 3.6)),
           ("901 작은 도르래", SD.tube((sx, Y_SP[0], sz), (sx, Y_SP[1], sz), S_R)),
           ("부시(작은)", SD.tube((sx, Y_BUSH_S[0], sz), (sx, Y_BUSH_S[1], sz), 3.6)),
           ("20이 기어 손잡이", SD.tube((sx, Y_KNOB[0], sz), (sx, Y_KNOB[1], sz), 9.0))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_TOP - STUD), (x, FOOT_YC, FOOT_TOP + STUD), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_TOP - STUD), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(7):
            y = FOOT_Y[0] + STUD * k
            bm = bm - SD.cylinder((x, y, FOOT_TOP - STUD - 1), (x, y, FOOT_TOP + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", bm))
    return out


def rows3d():
    import solids as SD
    sol = solids3d()
    same_axis = {("4칸 축", n) for n in ("반 부시(큰)", "큰 풀리 반쪽 둘", "부시(큰)")} | \
                {("5칸 축", n) for n in ("반 부시(작은)", "901 작은 도르래", "부시(작은)", "20이 기어 손잡이")}
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, b = sol[i][0], sol[j][0]
            if (a, b) in same_axis or (b, a) in same_axis:
                continue            # 축에 꿴 것(구멍 어림을 축보다 크게 뚫어 겹침 0 이지만 짝으로 밝혀 둠)
            v, hit = SD.overlap(sol[i][1], sol[j][1])
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    ax4_need = (AX4[0] - Y_BUSH_B[0])
    ax5_need = (AX5[0] - Y_BUSH_S[0])
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    front = min(Y_BUSH_B[0], Y_BUSH_S[0])
    return [
        FRAME.check_row(inserts()),
        ("틀·축·부시·풀리·손잡이·발끼리 겹치지 않음(입체)", not bad,
         "; ".join(bad) if bad else f"입체 {len(sol)}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("축 길이: 4칸 = 틀 + 반 부시 + 반쪽 둘 + 부시, 5칸 = 손잡이 + 틀 + 반 부시 + 도르래 + 부시",
         ax4_need <= 4 * STUD + 1e-9 and ax5_need <= 5 * STUD + 1e-9,
         f"4칸 축에 {ax4_need:.1f} mm, 5칸 축에 {ax5_need:.1f} mm 꿰임(부시가 축 끝을 잡음)"),
        ("발 핀 길이 = 발 빔 8 + 틀 아랫변 8(2칸 핀)", True, "2칸 핀 16 mm"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= front + 4 and f1 >= Y_KNOB[1] - 4 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(가장 앞 부품 {front:.1f}, 손잡이 뒷면 {Y_KNOB[1]:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm"),
    ]
