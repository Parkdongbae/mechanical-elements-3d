# 064 점프 운동(웜과 캠) — 웜이 웜 기어를 천천히 돌리고, 웜 기어 축에 박힌 핀이 헛도는 달팽이 캠을 민다.
# 캠이 가장 높은 모서리를 넘는 순간 눌러 주는 힘(책: 잎스프링, 여기: 고무줄)에 캠이 혼자 앞으로 툭 떨어지고,
# 핀이 따라잡을 때까지 멈춘다. 설계표: docs/mm507-sheets/064.md
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 64
NAME = "점프 운동(웜과 캠)"

# 그림 좌표(앞에서 본 모습): 11×15 틀(세움) 아랫변 구멍 줄 y 0, 왼변 x 0. 캠 축 (40, 0), 지레 축 (0, 24).
# 11×15 틀은 네 변의 홀수 번 구멍만 틀 면에 수직(앞뒤)으로 뚫리고 짝수 번은 옆 구멍이다(holes.py). 캠 축 자리(아랫변 6번)·지레 축 자리(왼변 4번)는
# 짝수라 축을 앞뒤로 꽂을 수 없다. 그래서 틀 앞면에 빔을 덧대 그 구멍을 쓴다: 아랫변을 따라 11칸 빔(틀 아랫변 1번·11번에 핀) — 캠 축(빔 6번)과
# 웜 받침 핀(빔 3번·9번), 왼변에 세운 5칸 빔(틀 왼변 3번·5번에 핀) — 지레 축(빔 3번). 움직이는 부품은 모두 빔 두께(8 mm)만큼 앞으로 나왔고
# 서로의 자리는 그대로다. 캠 축·지레 축의 뒤 끝은 틀 앞면에 막혀 뒤로 빠지지 않는다.
CAM_C = (40.0, 0.0)
PIV = (0.0, 24.0)
LEVER_N = 11                 # 지레 = 11칸 빔
R_MIN, R_MAX = 13.0, 26.0    # 달팽이 캠 반지름
PUSH = 250.0                 # 나선 구간(핀이 밀며 지레를 올리는 각); 나머지는 곧은 변(떨어지는 곳)
SLOT_R = 8.0                 # 홈 가운데 반지름 = 2칸 빔의 두 구멍 사이
SLOT_HW = 2.65               # 홈 반폭(핀 Ø4.8 + 틈)
SLOT_A0 = 40.0               # 홈 시작 각(캠 로컬)
ZW = 7.9                     # 웜 축 높이(틀 앞면에서): 반 부시 4 + 웜 기어 두께의 반 3.9
WORM_Y = -CM.WM_A            # 웜 축은 캠 축 16 mm 아래
EAR_X0, EAR_X1 = 8.3, 12.3   # 웜 받침 귀(캠 축 기준 x, 양쪽 대칭)
EAR_Y0, EAR_Y1 = -21.0, -11.0
EAR_TOP = 13.5
PAD = [(-24.0, 0.0), (24.0, 0.0)]   # 받침 핀 구멍 = 덧댄 11칸 빔 3번·9번 구멍(틀 아랫변 3번·9번 바로 앞)
BASE_T = 3.5
BAND_PIN = (80.0, 0.0)               # 고무줄 핀 = 11칸 빔 ↔ 틀 아랫변 11번(모서리)을 잇는 3칸 핀의 앞으로 나온 끝

# ── 조립 자리(단계 그림·겹침 검사, 틀 좌표 mm): x 오른쪽, y 뒤(앞 = −y), z 위. 틀 y 0~8, 덧댄 빔 y −8~0 ──
# 그림 좌표 (x, 높이 h, 앞으로 나온 깊이 d — 덧댄 빔 앞면 0) → 틀 좌표 (x, −8 − d, h)  (돌림, 거울 아님)
FT = H.THICK
FRAME = H.Frame("frame11x15", at=(0.0, FT / 2, 0.0), i="+x", j="+z")   # 세운 11×15 틀, 구멍 축 y, 아랫변 1번 = (0, 4, 0)
LEG_X = (-8.0, 88.0)                          # 다리(9칸 빔, 구멍 축 x) 가운데 x −8 / 88 — 틀 왼변·오른변 바깥
FOOT_X = (-16.0, 96.0)                        # 발(9칸 빔, 옆으로 세워 앞뒤로 뻗음) 가운데 x
LEG_Z = [24.0 - STUD * k for k in range(9)]   # 다리 구멍 z 24 ~ −40 (위 1번·3번이 틀 왼변·오른변 4번·2번 옆 구멍에 핀)
FOOT_Z = LEG_Z[-1]                            # −40
FOOT_Y = [FT / 2 + STUD * (k - 6) for k in range(9)]   # 발 구멍 y −44 ~ 20(앞에서 일곱째 = 다리 맨 아래 구멍)
DESK = FOOT_Z - 3.6                           # 책상 −43.6
D_HB1, D_WHEEL, D_HB2, D_ARM2, D_CAM, D_BUSH = (0.0, 4.0), (4.0, 4.0 + T), (4.0 + T, 8.0 + T), (8.0 + T, 16.0 + T), (16.0 + T, 16.0 + 2 * T), (16.0 + 2 * T, 24.0 + 2 * T)
D_PIV_BUSH, D_LEVER, D_LEVER_BUSH = (0.0, 24.0), (24.0, 32.0), (32.0, 40.0)
WORM_AX_X = (16.0, 80.0)                      # 8칸 축(웜 축) x
D_HANDLE = (72.0, 80.0)                       # 12이 기어 손잡이 x(축 오른쪽 끝)


def W(x, h, d=0.0):
    """그림 좌표(x, 높이, 덧댄 빔 앞면에서 앞으로 d) → 틀 좌표"""
    return (float(x), -FT - float(d), float(h))


FS = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]       # 그림 좌표 → 틀 좌표 돌림(z_그림 = d)


def to_frame(m):
    """그림 좌표로 만든 입체(평면 x·높이, 위로 d)를 틀 좌표로"""
    return m.transform(CM.mat(FS, (0.0, -FT, 0.0)))


def cam_r(th):
    """캠 로컬 각 th(0~PUSH) 의 나선 반지름: 0° 가 가장 높은 모서리"""
    return R_MAX - (R_MAX - R_MIN) * th / PUSH


@lru_cache(None)
def cam_body():
    pts = [(cam_r(t) * math.cos(math.radians(t)), cam_r(t) * math.sin(math.radians(t))) for t in np.linspace(0, PUSH, 501)]
    return Polygon(pts).buffer(0)   # 끝점(가장 낮은 곳)에서 모서리로 돌아오는 곧은 변이 저절로 생긴다


def slot(travel):
    arc = LineString([(SLOT_R * math.cos(math.radians(a)), SLOT_R * math.sin(math.radians(a)))
                      for a in np.linspace(SLOT_A0, SLOT_A0 + travel, 120)])
    return arc.buffer(SLOT_HW, 32)


@lru_cache(None)
def lever_table():
    """캠 각 α(0~359, 반시계) → 지레 각 γ(도). 지레 빔이 캠에 닿지 않는 가장 낮은 각"""
    out = []
    for a in range(0, 360):
        cam = mv(rot(cam_body(), a), *CAM_C)
        out.append(follower_angle(cam, PIV[0], PIV[1], length=(LEVER_N - 1) * STUD, start=-45, stop=45))
    return out


def jump_info():
    """나선(오름) 구간과 떨어짐 구간. 떨어짐 = γ 가 줄어드는 곳(눌러 주는 힘이 캠을 앞으로 돌린다)"""
    g = lever_table()
    imax = max(range(360), key=lambda i: g[i])
    # 꼭대기에서 앞으로 가며 γ 가 줄어드는 동안 = 떨어짐
    j = 0
    while g[(imax + j + 1) % 360] < g[(imax + j) % 360] - 1e-6:
        j += 1
    return imax, j, g


def travel():
    _, j, _ = jump_info()
    return j + 25.0


def cam_plan():
    return cam_body().difference(P.round_hole()).difference(slot(travel()))


# ── 웜 받침(출력) ─────────────────────────────────────────────
def _teardrop(cy, cz, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cy, cz).buffer(r, 48), Polygon([(cy - s, cz + s), (cy, cz + r * math.sqrt(2)), (cy + s, cz + s), (cy, cz)])])


def bracket_base():
    side = []
    for sx in (1, -1):
        # 바닥판 발은 귀보다 0.3 넓게(귀 옆면과 바닥판 옆면이 한 면에 겹치면 STL 이 물 샐 틈 없는 겉면이 안 된다)
        ear = box(min(sx * EAR_X0, sx * EAR_X1) - 0.3, EAR_Y0 - 0.3, max(sx * EAR_X0, sx * EAR_X1) + 0.3, EAR_Y1 + 0.3)
        side.append(unary_union([Point(sx * 24.0, 0).buffer(5.0, 48), ear]).convex_hull)
    bar = box(-EAR_X1, -31.0, EAR_X1, -25.0)
    legs = [box((EAR_X0 if sx > 0 else -EAR_X1) - 0.3, -31.0, (EAR_X1 if sx > 0 else -EAR_X0) + 0.3, EAR_Y0) for sx in (1, -1)]
    return unary_union(side + [bar] + legs).difference(unary_union([P.round_hole(x, y) for x, y in PAD]))


def bracket_pads():
    return unary_union([Point(x, y).buffer(5.0, 48) for x, y in PAD]).difference(unary_union([P.round_hole(x, y) for x, y in PAD]))


def ear_profile():
    """귀 옆모습(가로 y, 세로 z) — 웜 축 구멍은 물방울 꼴(위가 45° 지붕이라 지지대 없이 뽑힘)"""
    return box(EAR_Y0, 0, EAR_Y1, EAR_TOP).difference(_teardrop(WORM_Y, ZW, P.PIN_D / 2))


def _bracket_make():
    base = CM.layers([(bracket_base(), 0, BASE_T), (bracket_pads(), BASE_T, T)])
    pr = CM.cross_section(ear_profile()).extrude(EAR_X1 - EAR_X0)
    M = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]
    e1 = pr.transform(CM.mat(M, (EAR_X0, 0, 0)))
    e2 = pr.transform(CM.mat(M, (-EAR_X1, 0, 0)))
    return base + e1 + e2


PARTS = [
    dict(file="064-snail-cam.stl", label="달팽이 캠(둥근 구멍, 핀 홈)", count=1, make=lambda: CM.layers([(cam_plan(), 0, T)]),
         probe=[(0, 0), (SLOT_R * math.cos(math.radians(SLOT_A0 + 10)), SLOT_R * math.sin(math.radians(SLOT_A0 + 10)))]),
    dict(file="064-worm-bracket.stl", label="웜 받침", count=1, make=_bracket_make, probe=PAD),
]

GUIDE = dict(
    principle="웜이 웜 기어를 아주 천천히 돌려요. 웜 기어 축에 박힌 핀이 캠을 밀어 지레를 조금씩 들어 올리다가, 캠의 가장 높은 모서리를 넘는 순간 고무줄이 누르는 힘에 캠이 혼자 앞으로 툭 떨어져요. 그다음 핀이 따라잡을 때까지 캠은 멈춰 있어요. 천천히 돌려도 떨어질 때는 갑자기 빨라요.",
    lego=[("frame11x15", 1, "세움"), ("beam9", 4, "다리 2·발 2"), ("beam11", 2, "아랫변 덧댐·지레"), ("beam5", 1, "지레 축 받이(왼변 덧댐)"),
          ("beam2", 1, "핀 받이"), ("axle6", 2, "캠 축·지레 축"), ("axle8", 1, "웜 축"), ("half_bush", 4), ("bush", 5, "캠 1·지레 4"),
          ("pin", 13), ("pin3", 1, "덧댄 빔 오른쪽 끝·고무줄 걸이"), ("gear12", 1, "손잡이"), ("band_white", 1)],
    common=["903"],
    steps=[
        "11×15 틀(하늘색)을 짧은 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이고, 홀수 번만 앞뒤로 뚫려 있어요(짝수 번은 옆으로 뚫림). "
        "9칸 빔(검정) 두 개를 틀 왼쪽·오른쪽 바깥에 세워 왼변·오른변 2번·4번 옆 구멍에 핀으로 달아 다리로 쓰고, 다리 맨 아래 구멍에 다른 9칸 빔을 옆으로 세워 앞뒤로 뻗게 핀으로 달아 발로 써요(웜이 틀 아래로 내려와 틀을 들어 올려요).",
        "11칸 빔(자홍)을 틀 아랫변 앞에 대고 왼쪽 끝은 핀(검정), 오른쪽 끝은 3칸 핀(파랑, 한 칸이 앞으로 나옴)으로 아랫변 1번·11번에 달아요. 5칸 빔(자홍)을 왼변 앞에 세워 왼변 3번·5번에 핀으로 달아요.",
        "웜 받침의 핀 구멍 두 개를 11칸 빔 3번·9번에 핀으로 고정해요. 공용 903 의 웜을 8칸 축(검정)에 끼워 받침의 두 귀 구멍에 꿰고, 귀 바깥에 반 부시(노랑)를 하나씩, 오른쪽 끝에 12이 기어 손잡이를 끼워요.",
        "11칸 빔 6번 구멍에 6칸 축(빨강)을 꽂고(뒤 끝이 틀 앞면에 닿음) 앞으로 반 부시 → 903 웜 기어(웜과 맞물리게) → 반 부시 → 2칸 빔(십자 구멍 쪽, 둥근 구멍에 핀을 앞으로) → 달팽이 캠(둥근 구멍, 핀이 홈에 들어가게) → 부시 순으로 끼워요.",
        "다른 6칸 축을 5칸 빔 3번 구멍(틀 왼변 4번 앞)에 꽂고 부시 3개 → 11칸 빔(지레, 1번 구멍) → 부시. 지레가 캠 위에 얹혀요. 지레 10번 구멍에 핀을 뒤로 꽂고, 아랫변 오른쪽 끝 3칸 핀의 앞으로 나온 끝과 고무줄(흰색 Ø15)로 이어 지레를 아래로 눌러요.",
        "손잡이를 한쪽으로(캠이 앞에서 볼 때 반시계로 돌게) 천천히 돌려요. 지레가 천천히 올라가다 툭 떨어지는 것을 봐요.",
    ],
    ask=["손잡이를 같은 빠르기로 돌리는데도 캠은 어느 때 갑자기 빨라질까요? 그때 핀은 어디에 있나요?",
         "캠이 떨어진 뒤 다시 움직이기 시작할 때까지 손잡이를 몇 바퀴쯤 돌려야 할까요? 왜 그럴까요?"],
    note="달팽이 캠은 눕혀서, 웜 받침은 바닥판이 프린터 바닥에 오게(귀가 위) 뽑아요. 귀의 웜 축 구멍은 위가 뾰족한 물방울 꼴이라 지지대 없이 뽑혀요.",
    simplify=["책 그림의 잎스프링 대신 상자의 고무줄이 지레를 눌러요(하는 일은 같아요).",
              "책 그림의 반쯤 잘린 속 빈 축 대신, 캠의 둥근 구멍이 축 위에서 헛돌고 2칸 빔의 핀이 캠의 굽은 홈을 밀어요. 핀이 홈 안에서 노는 만큼(약 70°) 캠이 혼자 떨어질 수 있어요.",
              "책은 지레 끝의 롤러가 캠을 누르지만, 여기서는 11칸 빔의 아랫면이 캠에 얹혀요. 그래서 떨어지는 각이 책(110°)보다 작은 약 45° 예요. 떨어질 때 지레 끝이 30 mm 쯤 툭 내려오는 것은 같아요.",
              "책의 웜 기어는 이가 24개이지만 공용 903 웜 기어(이 20개)를 써요. 웜 한 바퀴에 한 이씩 도는 것은 같아요.",
              "11×15 틀은 짝수 번 구멍이 옆으로 뚫려 있어서, 캠 축·지레 축·받침 핀은 틀 앞면에 덧댄 11칸 빔·5칸 빔의 구멍에 꽂았어요."],
)


def _scene(f, a, title, pin_a):
    for k, x in enumerate(LEG_X):   # 다리(9칸 빔, 앞에서 보면 옆면)·발(9칸 빔, 앞뒤로 뻗어 앞에서 보면 끝면)
        xf = FOOT_X[k]
        f.lego(box(xf - FT / 2, DESK, xf + FT / 2, DESK + 7.2), "beam9", 0.9, 0.9)
        f.lego(box(x - FT / 2, LEG_Z[-1] - 3.6, x + FT / 2, LEG_Z[0] + 3.6), "beam9", 0.9, 0.9)
        e = 0.0 if x < 40 else 80.0                          # 틀 왼변·오른변 구멍 줄
        for z in (LEG_Z[0], LEG_Z[2]):                       # 다리 1번·3번 ↔ 틀 4번·2번 옆 구멍 핀
            f.lego(box(min(x, e) - FT / 2, z - 2.4, max(x, e) + FT / 2, z + 2.4), "pin", 1.0, 0.7)
        f.lego(box(min(x, xf) - FT / 2, FOOT_Z - 2.4, max(x, xf) + FT / 2, FOOT_Z + 2.4), "pin", 1.0, 0.7)
    fr, bot, left, right, top = frame(11, 15)
    f.lego(fr, "frame11x15", 0.9)
    hole_numbers(f, bot, dy=-6.2)
    hole_numbers(f, left[:7], dx=-7.0, dy=-1.0)
    g11, _ = beam(11, 0, 0)
    f.lego(g11, "beam11", 0.6, 0.9)
    g5, _ = beam(5, 0, 8, 90)
    f.lego(g5, "beam5", 0.6, 0.9)
    cx, cy = CAM_C
    # 웜 받침(바닥판·귀) — 앞에서 본 모습
    f.printed(mv(bracket_base(), cx, cy), 0.8)
    for x, y in PAD:
        f.pin(cx + x, cy + y)
    # 웜(옆에서 본 모습)과 웜 축
    f.lego(box(cx - 30, WORM_Y - 2.4, cx + 30, WORM_Y + 2.4), "axle8", 1.0, 0.9)
    f.printed(box(cx - CM.WM_LEN / 2, WORM_Y - 7, cx + CM.WM_LEN / 2, WORM_Y + 7), 1.0, "hp2")
    for x0 in (EAR_X0, -EAR_X1):
        f.printed(box(cx + x0, EAR_Y0, cx + x0 + (EAR_X1 - EAR_X0), EAR_Y1), 1.0)
    f.lego(box(cx + 30, WORM_Y - 7, cx + 38, WORM_Y + 7), "gear12", 1.0, 0.9)   # 12이 기어 손잡이(옆모습)
    # 웜 기어(캠 뒤)
    f.path(Point(cx, cy).buffer(CM.WHEEL_RA, 96), LC.PRINT_FILL, LC.PRINT_STROKE, 0.9, 0.5)
    # 2칸 빔과 핀(캠 홈 속)
    pa = pin_a   # 핀(웜 기어와 함께 도는 2칸 빔)의 각
    bm2 = rot(LineString([(0, 0), (STUD, 0)]).buffer(3.6, 24), pa)
    f.lego(mv(bm2, cx, cy), "beam2", 0.9, 0.9)
    # 캠
    f.printed(mv(rot(cam_plan(), a), cx, cy), 0.92)
    f.pin(cx + SLOT_R * math.cos(math.radians(pa)), cy + SLOT_R * math.sin(math.radians(pa)))
    f.axle(cx, cy, a, key="axle6")
    # 지레
    g = lever_table()[int(round(a)) % 360]
    bm, pts = beam(LEVER_N)
    f.lego(mv(rot(bm, g, 0, 0), *PIV), "beam11", 0.95, 1.1)
    f.axle(PIV[0], PIV[1], 0, key="axle6")
    hx, hy = PIV[0] + 9 * STUD * math.cos(math.radians(g)), PIV[1] + 9 * STUD * math.sin(math.radians(g))
    f.pin(hx, hy)
    f.pin(*BAND_PIN, "pin3")
    f.raw(f'<line x1="{f.xy(hx, hy)[0]:.1f}" y1="{f.xy(hx, hy)[1]:.1f}" x2="{f.xy(*BAND_PIN)[0]:.1f}" y2="{f.xy(*BAND_PIN)[1]:.1f}" '
          f'stroke="{LC.color_of("band_white")[1]}" stroke-width="3"/>')
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 38, title, "t", px=True)
    return g


def draw():
    out = []
    imax, j, g = jump_info()
    # ── 부품 그림 ──
    f = Fig(820, 540)
    f.text(20, 32, "064 달팽이 캠 1개 + 웜 받침 1개 (웜·웜 기어는 공용 903)", "h", "start", px=True)
    f.at(230, 230, 5.0)
    f.printed(cam_plan())
    round_mark(f, 0, 0)
    f.label(R_MAX, 0, 18, 30, f"가장 높은 모서리(반지름 {R_MAX:.0f})", "start")
    f.label(cam_r(PUSH) * math.cos(math.radians(PUSH)), cam_r(PUSH) * math.sin(math.radians(PUSH)), -44, -36, f"가장 낮은 곳({R_MIN:.0f})", "start")
    mid = ((R_MAX + cam_r(PUSH) * math.cos(math.radians(PUSH))) / 2, cam_r(PUSH) * math.sin(math.radians(PUSH)) / 2)
    f.label(mid[0], mid[1], 16, -30, "곧은 변(여기서 툭 떨어짐)", "start")
    sa = SLOT_A0 + travel() / 2
    f.label(SLOT_R * math.cos(math.radians(sa)), SLOT_R * math.sin(math.radians(sa)), -44, 31, f"핀 홈(핀이 {travel():.0f}° 놂)", "start")
    f.label(0, -2.5, -44, -24, "둥근 구멍(축 위에서 헛돎)", "start")
    f.arc_arrow(0, 0, 30, 100, 150)
    f.text(-12, 34, "반시계", "s", "end")
    # 웜 받침: 위에서 본 모습 + 옆모습
    f.at(610, 230, 3.6)
    f.printed(bracket_base(), 0.7)
    f.printed(bracket_pads(), 1.0, "hp2")
    for x0 in (EAR_X0, -EAR_X1):
        f.printed(box(x0, EAR_Y0, x0 + EAR_X1 - EAR_X0, EAR_Y1), 1.0, "hp2")
    for x, y in PAD:
        round_mark(f, x, y)
    f.path(Point(0, 0).buffer(CM.WHEEL_RA, 96), "none", C["dim"], 0.8, dash="3 2")
    f.text(0, 2, "웜 기어 자리", "n")
    f.line(-EAR_X0, WORM_Y, EAR_X0, WORM_Y, "dim")
    f.text(0, WORM_Y + 1.5, "웜", "n")
    f.label(24, 3, 16, 22, "핀 구멍(틀 아랫변 3번·9번, 48 mm 사이)", "middle")
    f.label(EAR_X1, (EAR_Y0 + EAR_Y1) / 2, 22, -14, "귀 2개(웜 축 구멍)", "start")
    f.text(0, -37, "웜 받침 — 위에서 본 모습(바닥판 3.5, 핀 받이 7.8)", "s")
    f.at(640, 480, 3.6)
    f.printed(ear_profile())
    f.text(-16, -4.5, "귀 옆모습: 물방울 구멍(높이 7.9)", "s")
    f.dimension(EAR_Y1 + 2, 0, EAR_Y1 + 2, ZW, "7.9", (14, 4))
    out.append(f.save("064-parts.svg", "064 달팽이 캠과 웜 받침 부품 그림"))

    # ── 조립 그림 ──
    f = Fig(990, 700)
    f.text(20, 32, "064 조립 — 앞에서 본 모습(웜 기어는 캠 뒤라 흐리게)", "h", "start", px=True)
    a_up = (imax - 2) % 360
    a_dn = (imax + j + 4) % 360
    f.at(70, 420, 3.0)
    pin_up = SLOT_A0 + travel() + a_up   # 미는 동안 핀은 홈 앞쪽 끝을 민다
    g1 = _scene(f, a_up, "떨어지기 직전(지레가 가장 높음)", pin_up)
    f.at(470, 420, 3.0)
    g2 = _scene(f, a_dn, "툭 떨어진 뒤(캠만 앞서 감, 핀은 그대로)", pin_up)
    f.label(0, 24, 20, 70, "덧댄 5칸 빔 3번: 지레 축(부시 3개)", "start")
    f.label(CAM_C[0] + 2, 2, 104, -10, "덧댄 11칸 빔 6번: 캠 축", "start")
    f.label(80, 0, 104, 20, "고무줄(흰색 Ø15)", "start")
    f.text(f.xy(104, 20)[0] + 4, f.xy(104, 20)[1] + 20, "지레 10번 ↔ 아랫변 11번 3칸 핀", "s", "start", px=True)
    f.label(CAM_C[0] + 24, 0, 104, -24, "웜 받침(11칸 빔 3·9번 핀)", "start")
    tip_up = PIV[1] + 80 * math.sin(math.radians(g1))
    tip_dn = PIV[1] + 80 * math.sin(math.radians(g2))
    y = notes(f, 576, [
        f"계산: 캠이 핀에 밀려 {360 - j}° 도는 동안 지레 끝이 천천히 오르고, 모서리를 넘으면 {j}° 를 혼자 떨어져 지레 끝이 {tip_up - tip_dn:.0f} mm 내려온다.",
        "캠 축 순서(뒤 → 앞): 덧댄 11칸 빔(틀 앞면에 닿음) → 반 부시 → 903 웜 기어 → 반 부시 → 2칸 빔(하늘색, 핀은 앞으로) → 달팽이 캠 → 부시.",
        "웜: 웜 받침 귀 사이(아랫변 6번 바로 아래 16 mm). 웜 축 = 8칸 축, 귀 바깥에 반 부시, 오른쪽 끝에 12이 기어 손잡이.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "달팽이 캠", "1개", cam_plan()), ("print", "웜 받침", "1개", bracket_base()),
             ("print", "903 웜·웜 기어", "한 벌", Point(0, 0).buffer(CM.WHEEL_RA, 64))])
    out.append(f.save("064-assembly.svg", "064 점프 운동 조립 그림"))
    return out


# ═════════════ 조립 자리의 입체(단계 그림·겹침 검사, 틀 좌표) ═════════════
BAND_DD = 16.0     # 고무줄 두 끝의 앞뒤 어긋남: 지레 핀 뒤로 나온 곳(d 20) ↔ 3칸 핀 앞으로 나온 곳(d 4)


def show_pose():
    """그림·검사 자세: 떨어지기 직전(지레가 가장 높음). (캠 각, 핀 각, 지레 각)"""
    imax, j, g = jump_info()
    a = (imax - 2) % 360
    return a, SLOT_A0 + travel() + a, g[a]


def cam_at(a=None):
    a = show_pose()[0] if a is None else a
    return to_frame(CM.layers([(cam_plan(), 0, T)]).rotate((0, 0, a)).translate((CAM_C[0], CAM_C[1], D_CAM[0])))


def bracket_at():
    return to_frame(_bracket_make().translate((CAM_C[0], CAM_C[1], 0.0)))


def _plan_prism(g, d0, d1):
    return to_frame(CM.prism(g, d0, d1))


def lever_plan(gdeg=None):
    gdeg = show_pose()[2] if gdeg is None else gdeg
    return beam(LEVER_N, PIV[0], PIV[1], gdeg)[0]


def arm2_plan(pa=None):
    pa = show_pose()[1] if pa is None else pa
    g = LineString([(0, 0), (STUD, 0)]).buffer(3.6, 32).difference(Point(0, 0).buffer(2.45, 24)).difference(Point(STUD, 0).buffer(2.45, 24))
    return mv(rot(g, pa, 0, 0), *CAM_C)


def lever_pin_xy(gdeg=None):
    gdeg = show_pose()[2] if gdeg is None else gdeg
    return (PIV[0] + 9 * STUD * math.cos(math.radians(gdeg)), PIV[1] + 9 * STUD * math.sin(math.radians(gdeg)))


def arm_pin_xy(pa=None):
    pa = show_pose()[1] if pa is None else pa
    return (CAM_C[0] + SLOT_R * math.cos(math.radians(pa)), CAM_C[1] + SLOT_R * math.sin(math.radians(pa)))


def inserts():
    """틀 구멍에 꽂는 것(이름, 자리, 꽂는 방향) — 캠 축·지레 축·받침 핀은 틀이 아니라 덧댄 빔에 꽂음"""
    return [("아랫변 덧댄 빔 왼쪽 핀", ("아랫변", 1), "y"), ("아랫변 덧댄 빔 오른쪽 3칸 핀", ("아랫변", 11), "y"),
            ("왼변 5칸 빔 핀 아래", ("왼변", 3), "y"), ("왼변 5칸 빔 핀 위", ("왼변", 5), "y"),
            ("왼쪽 다리 핀 아래", ("왼변", 2), "x"), ("왼쪽 다리 핀 위", ("왼변", 4), "x"),
            ("오른쪽 다리 핀 아래", ("오른변", 2), "x"), ("오른쪽 다리 핀 위", ("오른변", 4), "x")]


def _ycyl(x, h, d0, d1, r=2.4, r_in=None):
    return S.tube(W(x, h, d0), W(x, h, d1), r, r_in) if r_in else S.cylinder(W(x, h, d0), W(x, h, d1), r)


def _xcyl(x0, x1, y, z, r=2.4, r_in=None):
    return S.tube((x0, y, z), (x1, y, z), r, r_in) if r_in else S.cylinder((x0, y, z), (x1, y, z), r)


def _leg(x):
    m = S.box((x - FT / 2, FT / 2 - 3.6, DESK), (x + FT / 2, FT / 2 + 3.6, LEG_Z[0] + 3.6))
    for z in LEG_Z:
        m = m - _xcyl(x - 5, x + 5, FT / 2, z, 2.45)
    return m


def _foot(x):
    m = S.box((x - FT / 2, FOOT_Y[0] - 3.6, DESK), (x + FT / 2, FOOT_Y[-1] + 3.6, DESK + 7.2))
    for y in FOOT_Y:
        m = m - _xcyl(x - 5, x + 5, y, FOOT_Z, 2.45)
    return m


@lru_cache(None)
def solids():
    cx, cy = CAM_C
    ear_in = cx - EAR_X1 - 4.0
    out = [("틀", S.frame(FRAME)),
           ("아랫변 덧댄 11칸 빔", _plan_prism(beam(11, 0, 0)[0], -FT, 0.0)),
           ("왼변 덧댄 5칸 빔", _plan_prism(beam(5, 0, 8, 90)[0], -FT, 0.0)),
           ("덧댄 빔 왼쪽 핀", _ycyl(0, 0, -2 * FT, 0)), ("덧댄 빔 오른쪽 3칸 핀", _ycyl(80, 0, -2 * FT, FT)),
           ("5칸 빔 핀 아래", _ycyl(0, 16, -2 * FT, 0)), ("5칸 빔 핀 위", _ycyl(0, 32, -2 * FT, 0)),
           ("웜 받침", bracket_at())]
    out += [(f"받침 핀 x{cx + x:.0f}", _ycyl(cx + x, y, -FT, FT)) for x, y in PAD]
    out += [("캠 축", _ycyl(cx, cy, -FT, D_BUSH[1])), ("반 부시 1", _ycyl(cx, cy, *D_HB1, 3.6, 2.45)),
            ("903 웜 기어", _ycyl(cx, cy, *D_WHEEL, CM.WHEEL_RA, 2.45)), ("반 부시 2", _ycyl(cx, cy, *D_HB2, 3.6, 2.45)),
            ("2칸 빔", _plan_prism(arm2_plan(), *D_ARM2)), ("2칸 빔 핀", _ycyl(*arm_pin_xy(), D_ARM2[0], D_CAM[1])),
            ("달팽이 캠", cam_at()), ("캠 부시", _ycyl(cx, cy, *D_BUSH, 3.6, 2.45))]
    wy = W(0, WORM_Y, ZW)
    out += [("8칸 축(웜 축)", _xcyl(*WORM_AX_X, wy[1], wy[2])),
            ("903 웜", _xcyl(cx - CM.WM_LEN / 2, cx + CM.WM_LEN / 2, wy[1], wy[2], CM.WM_RP + CM.WM_M, 2.45)),
            ("웜 축 반 부시 왼쪽", _xcyl(ear_in, ear_in + 4.0, wy[1], wy[2], 3.6, 2.45)),
            ("웜 축 반 부시 오른쪽", _xcyl(cx + EAR_X1, cx + EAR_X1 + 4.0, wy[1], wy[2], 3.6, 2.45)),
            ("12이 기어 손잡이", _xcyl(*D_HANDLE, wy[1], wy[2], 7.0, 2.45))]
    out += [("지레 축", _ycyl(*PIV, -FT, D_LEVER_BUSH[1])), ("지레 축 부시 3개", _ycyl(*PIV, *D_PIV_BUSH, 3.6, 2.45)),
            ("지레(11칸 빔)", _plan_prism(lever_plan(), *D_LEVER)), ("지레 축 앞 부시", _ycyl(*PIV, *D_LEVER_BUSH, 3.6, 2.45)),
            ("지레 고무줄 핀", _ycyl(*lever_pin_xy(), D_LEVER[0] - FT, D_LEVER[1]))]
    for k, x in enumerate(LEG_X):
        side = -1 if k == 0 else 1
        edge = 0.0 if k == 0 else 80.0
        out += [(f"다리 {k + 1}", _leg(x)), (f"발 {k + 1}", _foot(FOOT_X[k])),
                (f"다리 {k + 1} 발 핀", _xcyl(min(x, FOOT_X[k]) - FT / 2, max(x, FOOT_X[k]) + FT / 2, FT / 2, FOOT_Z))]
        for z in (8.0, 24.0):
            a, b = edge - side * FT / 2, x + side * FT / 2
            out.append((f"다리 {k + 1} 핀 z{z:.0f}", _xcyl(min(a, b), max(a, b), FT / 2, z)))
    return out


ALLOWED = {("903 웜", "903 웜 기어"), ("캠 축", "903 웜 기어"), ("8칸 축(웜 축)", "903 웜"), ("8칸 축(웜 축)", "12이 기어 손잡이")}


def overlaps():
    sol = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v, hit = S.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.1f}")
    return bad, worst, n


def check():
    imax, j, g = jump_info()
    push = 360 - j
    rising = sum(1 for i in range(360) if g[(i + 1) % 360] > g[i] + 1e-6)
    tip = [PIV[1] + 80 * math.sin(math.radians(v)) for v in g]
    drop = tip[imax] - tip[(imax + j) % 360]
    # 떨어지는 동안 지레가 캠을 앞으로 돌리는 쪽인지(γ 가 줄어듦 = 고무줄 힘이 캠을 반시계로)
    down = all(g[(imax + k + 1) % 360] <= g[(imax + k) % 360] + 1e-9 for k in range(j))
    tr = travel()
    cam = cam_plan()
    ch_wall = SLOT_R - SLOT_HW - P.PIN_D / 2
    rim = R_MIN - (SLOT_R + SLOT_HW)
    # 웜 받침과 웜·웜 기어·반 부시가 부딪지 않는지(평면·높이로)
    base = bracket_base()
    worm_x = (-CM.WM_LEN / 2, CM.WM_LEN / 2)
    ear_gap = EAR_X0 - worm_x[1]
    worm_bottom = ZW - (CM.WM_RP + CM.WM_M)
    base_to_worm = min(abs(-25.0 - WORM_Y) - (CM.WM_RP + CM.WM_M), 99)
    wheel_gap = Point(0, 0).distance(box(EAR_X0, EAR_Y0, EAR_X1, EAR_Y1)) - CM.WHEEL_RA
    hb_gap = base.distance(Point(0, 0)) - 3.6
    def band_at(gg):
        return math.hypot(math.dist((PIV[0] + 72 * math.cos(math.radians(gg)), PIV[1] + 72 * math.sin(math.radians(gg))), BAND_PIN), BAND_DD)
    band3, band_lo = band_at(g[imax]), band_at(min(g))
    bad_ov, worst_ov, nov = overlaps()
    lows = [(nm, m.bounding_box()[2]) for nm, m in solids() if not nm.startswith(("다리", "발"))]
    low_nm, low_z = min(lows, key=lambda t: t[1])
    feet_ok = FOOT_Y[0] - 3.6 <= -44 and FOOT_Y[-1] + 3.6 >= FT + 12
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(떨어지기 직전 자세)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.2f} mm³(틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("서 있음: 발(9칸 빔 둘)이 앞뒤로 뻗고, 웜·받침·손잡이는 책상에 안 닿음", feet_ok and low_z >= DESK + 3,
         f"발 y {FOOT_Y[0] - 3.6:.1f} ~ {FOOT_Y[-1] + 3.6:.1f}(틀 y 0~8, 캠 앞면 {W(0, 0, D_BUSH[1])[1]:.1f}), 책상 z {DESK:.1f}, 가장 낮은 것({low_nm}) z {low_z:.1f}"),
        ("축 길이: 캠 축·지레 축 6칸, 웜 축 8칸", D_BUSH[1] + FT <= 6 * STUD and D_LEVER_BUSH[1] + FT <= 6 * STUD and WORM_AX_X[1] - WORM_AX_X[0] == 8 * STUD,
         f"캠 축: 빔 8 + 반 부시 4 + 웜 기어 7.8 + 반 부시 4 + 2칸 빔 8 + 캠 7.8 + 부시 8 = {D_BUSH[1] + FT:.1f} ≤ 48, 지레 축: 빔 8 + 부시 24 + 지레 8 + 부시 8 = {D_LEVER_BUSH[1] + FT:.0f}"),
        ("나선 구간(지레가 오름)", 250 <= rising <= 330, f"{rising}°"),
        ("떨어지는 각(홈에서 핀이 노는 각보다 작아야)", j + 10 <= tr, f"떨어짐 {j}°, 핀이 노는 각 {tr:.0f}°"),
        ("떨어지는 동안 내내 지레가 내려감(고무줄이 캠을 앞으로 돌림)", down, f"{j}° 동안"),
        ("지레 끝(80 mm)이 떨어지는 높이", drop >= 10, f"{drop:.1f} mm"),
        ("지레 각 범위", True, f"{min(g):.1f}° ~ {max(g):.1f}°"),
        ("살 두께: 캠 둥근 구멍~핀 홈", ch_wall >= 2.0, f"{ch_wall:.2f} mm"),
        ("살 두께: 핀 홈~캠 가장 낮은 곳", rim >= 2.0, f"{rim:.2f} mm"),
        ("살 두께: 웜 받침 핀 구멍 둘레", min_wall(bracket_pads()) >= 2.0, f"{min_wall(bracket_pads()):.2f} mm"),
        ("살 두께: 귀의 웜 축 구멍 양옆·위", (EAR_Y1 - EAR_Y0) / 2 - P.PIN_D / 2 >= 2 and EAR_TOP - (ZW + P.PIN_D / 2 * math.sqrt(2)) >= 1.9,
         f"양옆 {(EAR_Y1 - EAR_Y0) / 2 - P.PIN_D / 2:.2f}, 위 {EAR_TOP - (ZW + P.PIN_D / 2 * math.sqrt(2)):.2f} mm"),
        ("웜~귀 안쪽 면", ear_gap >= 0.3, f"{ear_gap:.2f} mm"),
        ("웜 바닥~틀 앞면", worm_bottom >= 0.5, f"{worm_bottom:.2f} mm"),
        ("웜~받침 가로대", base_to_worm >= 1.0, f"{base_to_worm:.2f} mm"),
        ("웜 기어~귀", wheel_gap >= 1.0, f"{wheel_gap:.2f} mm"),
        ("반 부시~받침 바닥판", hb_gap >= 0.5, f"{hb_gap:.2f} mm"),
        ("2칸 빔 앞면~웜 꼭대기(높이)", 15.8 - (ZW + CM.WM_RP + CM.WM_M) >= 0.5, f"{15.8 - (ZW + CM.WM_RP + CM.WM_M):.2f} mm"),
        ("고무줄 늘어난 길이(Ø15 고리는 약 24)", 26 <= band3 <= 45,
         f"지레가 가장 높을 때 약 {band3:.0f} mm(떨어뜨리는 힘), 가장 낮을 때 {band_lo:.0f} mm — 낮을 때는 지레가 제 무게로 캠에 얹혀요"),
    ]
