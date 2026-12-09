# 369 사이클로이드 면 진자 — 매단 점 양쪽에 사이클로이드 모양으로 휜 두 볼(뺨)을 두면, 추가 옆으로 갈수록 줄이 볼에 감겨 흔들리는 길이가 짧아진다.
# 그러면 추는 원이 아니라 사이클로이드를 그리고, 크게 흔들리든 작게 흔들리든 한 번 오가는 시간이 같다(호이겐스의 등시 진자).
# 설계표: docs/mm507-sheets/369.md (굴림원 a = 0.60, 줄 길이 4a, 볼 P(τ) = (a(τ − sin τ), −a(1 − cos τ)), 추 Q(τ) = (a(τ + sin τ), −a(3 + cos τ))).
# 여기서는 a = 25 mm(줄 100 mm). 두 볼은 한 판(뺨 판)으로 뽑고, 볼 가장자리 한가운데에 줄이 앉는 45° V 홈을 낸다.
# 뺨 판은 11×15 틀(세움)의 윗변 1·3·9·11번(앞뒤로 뚫린 구멍)에 3칸 핀으로 꽂는다(판 뒤 받침 기둥 7.8 mm 로 줄이 틀에서 11.7 mm 앞에 옴).
# 틀 구멍(Studio 자료 39790): 네 변 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤), 짝수 번은 옆 구멍. 그래서 전에 쓰던 왼변·오른변 14번(옆 구멍)은 뺐고,
# 다리는 아랫변 2·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 15칸 빔 둘을 앞뒤로 눕혀 끼운다(직각 이음 없음).
# 좌표: 매단 점 O 를 원점, 위가 +y. 틀 좌표로는 O = (0, 136) — 11×15 틀 윗변(y 112)에서 24 mm 위.
# 3D(단계 그림·겹침 검사): x 오른쪽, y 뒤(앞 = −y), z 위 = 위 2D 의 y. 틀 y 0~8, 받침 기둥 y −7.8~0, 판 y −15.6~−7.8.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 369
NAME = "사이클로이드 면 진자"

A = 25.0                       # 굴림원 반지름
LSTR = 4 * A                   # 줄 길이(매단 점 ~ 추 가운데) 100
TMAX = 2 * math.pi / 3         # 볼 끝 τ = 120°(줄이 60° 까지 흔들림)
RS = 0.6                       # 줄 반지름(굵기 1.2)
DG = 1.2                       # V 홈 깊이(45° 벽)
O_FRAME = (0.0, 136.0)         # 매단 점(틀 좌표)
PL_X, PL_Y0, PL_Y1 = 46.0, -45.0, 12.0     # 뺨 판 바깥(매단 점 기준)
HOLES = [(-24, -24), (24, -24), (-40, -24), (40, -24)]   # 판 구멍(→ 틀 윗변 1·3·9·11번, y112)
BOSS_R = 5.0
STR_HOLE = 1.0                 # 줄 구멍 반지름(판 꼭대기 → O)
G = 9.81

# ── 3D 자리(틀 좌표 mm) ──
FT = HOL.THICK                     # 레고 틀 두께 8
FRAME = HOL.Frame("frame11x15", at=(-40.0, FT / 2, 0.0), i="+x", j="+z")   # 세운 틀(짧은 변이 아래), 구멍 (0,0) = (−40, 4, 0)
Y_FR = (0.0, FT)                   # 틀 앞면 ~ 뒷면
Y_BOSS = (-T, 0.0)                 # 받침 기둥
Y_PL = (-2 * T, -T)                # 판(앞면 −15.6)
Y_STR = Y_PL[0] + T / 2            # 줄 가운데(판 두께 가운데) −11.7
FEET_N = (2, 10)                   # 다리 핀: 아랫변 2·10번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FEET_N)   # −32, 32
RIM_Z = -FT / 2                    # 틀 아랫면 z −4
FOOT_TOP = RIM_Z                   # 다리 빔 윗면 = 틀 아랫면
DESK = FOOT_TOP - FT               # 책상 z −12
FOOT_Z = FOOT_TOP - FT / 2         # 다리 빔 가운데 −8
FOOT_PIN = (DESK, RIM_Z + FT)      # 다리 핀(2칸): 빔 8 + 틀 아랫변 8
FOOT_K = 9                         # 틀 가운데 면(y 4)에 오는 빔 구멍(앞에서 9번째) → 앞으로 64, 뒤로 48
FOOT_Y = (FT / 2 - STUD * (FOOT_K - 1), FT / 2 + STUD * (15 - FOOT_K))   # 15칸 빔 끝 구멍 y (−60, 52)
PIN_TOP = [n for n in (1, 3, 9, 11)]                                       # 뺨 판 3칸 핀: 윗변 번호


def S(t):
    """줄 가운데선이 감기는 사이클로이드(오른쪽 볼)"""
    return np.array([A * (t - math.sin(t)), -A * (1 - math.cos(t))])


def N(t):
    """볼 쪽(살 쪽) 법선"""
    return np.array([math.cos(t / 2), math.sin(t / 2)])


def Tn(t):
    """접선(줄이 풀려 내려가는 쪽)"""
    return np.array([math.sin(t / 2), -math.cos(t / 2)])


def Q_exact(t):
    return np.array([A * (t + math.sin(t)), -A * (3 + math.cos(t))])


def slot_poly(o):
    """두 볼 사이 빈 곳(줄·추가 지나는 곳): 볼 면이 줄 가운데선에서 살 쪽으로 o 만큼"""
    ts = np.linspace(0, TMAX, 241)
    right = [S(t) + o * N(t) for t in ts]
    right = [(max(p[0], 0.0), p[1]) for p in right]
    end = S(TMAX) + o * N(TMAX)
    far = end + 70 * Tn(TMAX)
    right += [(far[0], far[1]), (far[0], -120.0)]
    left = [(-x, y) for x, y in right[::-1]]
    return Polygon(right + left).buffer(0)


def plate_outline():
    return box(-PL_X, PL_Y0, PL_X, PL_Y1).buffer(-3, join_style=1).buffer(3, join_style=1)


def plate_plan(o):
    g = plate_outline().difference(slot_poly(o))
    return g.difference(unary_union([P.round_hole(x, y) for x, y in HOLES]))


O_FACE = RS * math.sqrt(2) - DG     # 홈 밖 볼 면(줄 가운데선 기준, 음수면 줄 쪽으로 나옴)
O_VERT = RS * math.sqrt(2)          # V 홈 바닥(줄이 두 벽에 닿는 자리)
ZM = T / 2                          # 홈 가운데 높이(판 두께 가운데)


@lru_cache(None)
def plate_solid():
    """뽑는 자세: 판 앞면이 바닥, 받침 기둥이 위. V 홈은 0.2 mm 층으로 쌓음"""
    lay = [(plate_plan(O_FACE), 0, ZM - DG)]
    n = int(round(2 * DG / 0.2))
    for i in range(n):
        z0 = ZM - DG + 2 * DG * i / n
        z1 = z0 + 2 * DG / n
        zc = (z0 + z1) / 2
        lay.append((plate_plan(O_FACE + max(0.0, DG - abs(zc - ZM))), z0, z1))
    lay.append((plate_plan(O_FACE), ZM + DG, T))
    bosses = unary_union([Point(x, y).buffer(BOSS_R, 48) for x, y in HOLES]).difference(unary_union([P.round_hole(x, y) for x, y in HOLES]))
    lay.append((bosses, T - 0.01, 2 * T))
    m = CM.layers(lay)
    hole = CM.cross_section(Point(0, ZM).buffer(STR_HOLE, 24)).extrude(PL_Y1 + 2).rotate((-90, 0, 0)).translate((0, -0.5, 0))
    return m - hole


PARTS = [dict(file="369-cheek-plate.stl", label="사이클로이드 뺨 판(볼 둘 + 줄 홈)", count=1, make=plate_solid, probe=[])]

GUIDE = dict(
    principle="매단 점 양쪽의 볼은 사이클로이드 모양으로 휘어 있어요. 추가 오른쪽으로 가면 줄이 오른쪽 볼에 감겨 흔들리는 줄이 짧아지고, 왼쪽으로 가면 왼쪽 볼에 감겨요. "
              "그래서 추는 둥근 호가 아니라 사이클로이드를 그려요. 이 길에서는 추를 가운데로 되돌리는 힘이 떨어진 길이에 꼭 비례해서, "
              "크게 흔들리든 작게 흔들리든 한 번 오가는 시간이 같아요. 보통 진자는 크게 흔들수록 조금씩 느려져요.",
    lego=[("frame11x15", 1, "세움(긴 변이 세로)"), ("pin", 2, "다리 핀"), ("beam15", 2, "다리(앞뒤로 눕힘)"), ("pin3", 4, "뺨 판")],
    buy=[("끈", "30 cm(굵기 1 mm 쯤, 잘 안 늘어나는 것)"), ("추", "50 g 고리 추(지름 20 mm 아래)")],
    steps=[
        "11×15 틀(하늘색)을 짧은 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~11번이고, 2번·10번은 위아래로 뚫린 옆 구멍이에요. 여기에 핀(검정)을 아래에서 꽂고, "
        "15칸 빔(검정) 두 개를 앞뒤로 눕혀 앞에서 아홉째 구멍을 두 핀에 끼워 다리로 받쳐요(앞쪽으로 더 길게).",
        "끈 한쪽 끝을 뺨 판 꼭대기 가운데 작은 구멍에 넣어 볼 사이 뾰족한 곳(매단 점)으로 빼고, 꼭대기 쪽에 매듭을 지어 빠지지 않게 해요.",
        "틀 윗변 1·3·9·11번 구멍(앞뒤로 뚫린 구멍)에 3칸 핀(파랑) 4개를 뒤에서 꽂아 두 칸이 앞으로 나오게 하고, 뺨 판의 받침 기둥이 틀 쪽으로 오게 대어 네 핀에 끼워요.",
        f"매단 점에서 추 가운데까지가 {LSTR:.0f} mm 가 되게 끈 끝에 50 g 추를 매달아요(줄 길이 = 굴림원 반지름 {A:.0f} 의 4배).",
        "추를 조금(줄이 10° 쯤) 당겼다 놓고 10번 오가는 시간을 재요. 다음에는 크게(줄이 50° 쯤, 볼에 많이 감기게) 당겼다 놓고 다시 재어 견주어요.",
    ],
    ask=["크게 흔들 때와 작게 흔들 때 10번 오가는 시간이 같았나요? 뺨 판을 빼고 같은 길이 보통 진자로 재면 어떻게 다를까요?",
         "추가 오른쪽 끝에 있을 때 줄은 어디까지 볼에 감겨 있나요? 그때 흔들리는 줄 길이는 얼마일까요?"],
    note="뺨 판은 앞면을 바닥에 눕혀 뽑고 받침 기둥이 위로 와요. 볼 가장자리의 V 홈 벽은 45° 라 지지대가 필요 없어요. 줄 구멍(지름 2)은 판 속을 가로지르는 작은 구멍이에요.",
    common=[],
    simplify=["판화의 두 볼과 버팀 틀을 한 장의 뺨 판으로 만들어 틀에 꽂았어요. 볼은 줄이 60° 까지 흔들리는 데 쓰는 부분(τ 120°)까지만 있어요.",
              f"크기를 줄였어요: 굴림원 반지름 {A:.0f} mm, 줄 {LSTR:.0f} mm. 그래서 한 번 오가는 시간은 약 {2 * math.pi * math.sqrt(LSTR / 1000 / G):.2f} 초로 짧아요(10번 재기).",
              "줄 굵기와 추 크기, 줄이 늘어나는 것 때문에 실제로는 시간이 아주 조금 다를 수 있어요.",
              "틀 구멍은 홀수 번만 앞뒤로 뚫려 있어서 뺨 판은 윗변 1·3·9·11번 네 곳에만 꽂아요. 다리는 아랫변 2·10번(위아래로 뚫린 옆 구멍)의 핀에 15칸 빔을 끼웠어요."],
)


# ═════════════ 계산 ═════════════
@lru_cache(None)
def bob_path(n=721):
    """판의 줄 가운데선(사이클로이드)을 따라 줄을 감으며 추 자리를 계산: [(τ, 감긴 길이, 추 x, 추 y)]"""
    ts = np.linspace(0, TMAX, n)
    pts = np.array([S(t) for t in ts])
    seg = np.hypot(*np.diff(pts, axis=0).T)
    sw = np.concatenate([[0.0], np.cumsum(seg)])
    out = []
    for t, s_, p in zip(ts, sw, pts):
        q = p + (LSTR - s_) * Tn(t)
        out.append((t, s_, q[0], q[1]))
    return out


def period_on_path(s_of, h_of, s_max, n=2000):
    """길이 s 를 따라 높이 h(s) 인 길에서 s_max 부터 놓았을 때 한 번 오가는 시간(4 × 끝 → 가운데)"""
    hm = h_of(s_max)
    tot = 0.0
    for i in range(n):
        ph = (i + 0.5) / n * math.pi / 2
        s = s_max * math.sin(ph)
        dh = hm - h_of(s)
        tot += s_max * math.cos(ph) / math.sqrt(max(2 * G * dh, 1e-18)) * (math.pi / 2 / n)
    return 4 * tot


def cyc_period(tau_max):
    """판에서 계산한 추의 길(bob_path)을 따라 잰 주기"""
    bp = bob_path()
    qs = np.array([(b[2], b[3]) for b in bp])
    arc = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(qs, axis=0).T))]) / 1000.0
    hs = (qs[:, 1] - qs[0, 1]) / 1000.0
    ts = np.array([b[0] for b in bp])
    smax = float(np.interp(tau_max, ts, arc))
    return period_on_path(lambda s: s, lambda s: float(np.interp(s, arc, hs)), smax)


def simple_period(theta):
    L = LSTR / 1000.0
    return period_on_path(lambda s: s, lambda s: L * (1 - math.cos(s / L)), L * theta)


def _frame_xy(p):
    return (p[0] + O_FRAME[0], p[1] + O_FRAME[1])


def draw():
    out = []
    f = Fig(900, 640)
    f.text(20, 32, "369 사이클로이드 뺨 판 1개 — 볼 둘과 받침 기둥 한 몸", "h", "start", px=True)
    f.at(270, 260, 3.6)
    f.printed(plate_plan(O_FACE))
    f.path(slot_poly(O_VERT).intersection(plate_outline()), "none", LC.PRINT_STROKE, 0.8, dash="2 2")
    for x, y in HOLES:
        f.path(Point(x, y).buffer(BOSS_R, 32), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.path(box(-STR_HOLE, 0, STR_HOLE, PL_Y1), "#ffffff", LC.PRINT_STROKE, 0.8, dash="2 2")
    f.text(0, PL_Y0 - 14, "앞에서 본 모습(점선 = 홈 바닥 · 받침 기둥 · 줄 구멍)", "s")
    f.dimension(-PL_X, PL_Y1 + 5, PL_X, PL_Y1 + 5, f"{2 * PL_X:.0f}", (0, -6))
    f.dimension(PL_X + 5, PL_Y0, PL_X + 5, PL_Y1, f"{PL_Y1 - PL_Y0:.0f}", (16, 4))
    f.label(0, 0, -22, 6, "매단 점 O(볼 꼭지)", "end")
    e = S(TMAX)
    f.label(e[0] + 1, e[1] + 1, PL_X + 10, -36, f"볼 끝(τ {math.degrees(TMAX):.0f}°)", "start")
    f.label(S(1.2)[0] + 1.5, S(1.2)[1], 22, -6, "사이클로이드 볼", "start")
    # V 홈 단면
    f.at(620, 220, 9.0)
    sec = Polygon([(0, 0), (8, 0), (8, T), (0, T), (0, ZM + DG), (DG, ZM), (0, ZM - DG)])
    f.printed(sec)
    f.printed(box(0, T, 8, 2 * T).intersection(box(3, T, 8, 2 * T)), 1.0, "hp2")
    f.path(Point(DG - RS * math.sqrt(2), ZM).buffer(RS, 24), "#6b4f2a", "#3b2a14", 0.8)
    f.text(4, -3.5, "볼 가장자리를 자른 모습(크게)", "s")
    f.label(DG - 0.2, ZM + 0.2, 10, ZM + 3, "45° V 홈(깊이 1.2)", "start")
    f.label(DG - RS * math.sqrt(2) - 0.4, ZM - 0.3, -4, ZM - 4, "줄(굵기 1.2)", "end")
    f.label(5.5, 1.5 * T, 10, 1.6 * T, "받침 기둥(틀 쪽)", "start")
    t_s, t_l = cyc_period(math.radians(20)), cyc_period(TMAX)
    p_s, p_l = simple_period(math.radians(10)), simple_period(math.radians(60))
    notes(f, 520, [f"줄 가운데선 = 굴림원 반지름 {A:.0f} 의 사이클로이드. 줄 길이 4 × {A:.0f} = {LSTR:.0f} mm.",
                   f"한 번 오가는 시간(계산): 사이클로이드 길 — 작게(줄 10°) {t_s:.4f} 초, 크게(줄 60°) {t_l:.4f} 초 → 같아요.",
                   f"같은 길이 보통 진자 — 10° 에서 {p_s:.4f} 초, 60° 에서 {p_l:.4f} 초({(p_l / p_s - 1) * 100:.1f}% 느림).",
                   "판은 앞면을 바닥에 눕혀 뽑아요(받침 기둥이 위)."], x=30)
    out.append(f.save("369-parts.svg", "369 사이클로이드 면 진자 부품 그림"))

    f = Fig(900, 760)
    f.text(20, 32, "369 조립 — 틀 앞에서 본 모습: 추의 길(굵은 점선)은 사이클로이드, 보통 진자의 호(가는 점선)보다 안쪽", "h", "start", px=True)
    f.at(450, 520, 2.9)
    fr, bot, left, right, top = frame(11, 15, -40, 0)
    f.lego(fr, "frame11x15", 0.9)
    for x in FOOT_X:
        f.lego(box(x - 3.6, DESK, x + 3.6, FOOT_TOP), "beam15", 0.9, 0.8)
    f.line(-90, DESK, 90, DESK, "dim")
    f.text(80, DESK - 6, "책상", "s")
    f.label(FOOT_X[1], FOOT_Z, 52, -22, "다리: 15칸 빔 2개(앞뒤로 눕힘, 아랫변 2·10번 핀)", "start")
    f.path(mv(plate_plan(O_FACE), *O_FRAME), LC.PRINT_FILL, LC.PRINT_STROKE, 1.0, 0.85)
    f.printed(mv(plate_plan(O_FACE), *O_FRAME), 0.9)
    for x, y in HOLES:
        f.pin(x + O_FRAME[0], y + O_FRAME[1], "pin3")
    bp = bob_path()
    qs = [(b[2], b[3]) for b in bp]
    path = [_frame_xy((-x, y)) for x, y in qs[::-1]] + [_frame_xy(q) for q in qs]
    f.polyline(path, C["red"], 2.0, dash="6 3")
    L = LSTR
    arc = [_frame_xy((L * math.sin(th), -L * math.cos(th))) for th in np.linspace(-math.pi / 3, math.pi / 3, 61)]
    f.polyline(arc, C["dim"], 1.0, dash="2 3")
    for tau, op in ((0.0, 1.0), (math.radians(90), 0.6), (TMAX, 0.4)):
        ts = np.linspace(0, tau, 40)
        wrap = [_frame_xy(S(t)) for t in ts]
        q = Q_exact(tau)
        if len(wrap) > 1:
            f.polyline(wrap, "#3b2a14", 2.2)
        f.line(*wrap[-1], *_frame_xy(q), "dim", extra=' style="stroke:#3b2a14;stroke-width:1.6"')
        f.path(Point(*_frame_xy(q)).buffer(8, 32), "#9ca3af", "#374151", 1.0, op)
    f.label(*_frame_xy(Q_exact(0)), 36, 18, "50 g 추(가운데)", "start")
    qq = Q_exact(TMAX)
    f.label(*_frame_xy(qq), 76, 60, "줄이 볼에 감긴 끝 자리", "start")
    f.label(*_frame_xy((-40, -26)), -70, 152, "뺨 판(3칸 핀 4개, 윗변 1·3·9·11번)", "end")
    f.label(-40, 40, -64, 40, "11×15 틀(세움)", "end")
    f.label(*_frame_xy(Q_exact(1.4) * np.array([-1, 1])), -70, 76, "사이클로이드(추의 길)", "end")
    f.label(*_frame_xy((-L * math.sin(1.0), -L * math.cos(1.0))), -74, 64, "보통 진자의 호", "end")
    hole_numbers(f, top, dy=5.6)
    y = notes(f, 620, [f"줄 길이 {LSTR:.0f} mm(매단 점 ~ 추 가운데). 매단 점은 틀 윗변보다 {O_FRAME[1] - 112:.0f} mm 위, 추 맨 아래 가운데는 틀 아랫변보다 {O_FRAME[1] - LSTR:.0f} mm 위.",
                       "줄은 판의 볼 사이 V 홈 속을 지나요. 추는 판 앞(틀에서 11.7 mm 앞)에서 흔들려요."])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("buy", "끈", "30 cm"), ("buy", "50 g 고리 추", "1개"),
                                                                              ("print", "뺨 판", "1개", plate_plan(O_FACE))])
    out.append(f.save("369-assembly.svg", "369 사이클로이드 면 진자 조립 그림"))
    return out


# ═════════════ 3D 자리·겹침(solids.py) ═════════════
def plate_at():
    """뽑는 자세(앞면 z 0, 받침 기둥 위) → 조립 자리: 앞면 y −15.6, 기둥이 뒤(틀 쪽). 판은 좌우 대칭이라 x 를 뒤집어 돌림으로 놓음(거울 아님)"""
    return plate_solid().transform(CM.mat([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], (O_FRAME[0], Y_PL[0], O_FRAME[1])))


def inserts():
    return ([(f"다리 핀 아랫변 {n}번", ("아랫변", n), "z") for n in FEET_N]
            + [(f"뺨 판 3칸 핀 윗변 {n}번", ("윗변", n), "y") for n in PIN_TOP])


def solids3d():
    import solids as SD
    out = [("틀", SD.frame(FRAME))]
    for n in PIN_TOP:
        x, _, z = FRAME.hole("윗변", n)
        out.append((f"3칸 핀 {n}번", SD.cylinder((x, Y_FR[1], z), (x, Y_PL[0] + 0.4, z), 2.4)))
    for x in FOOT_X:
        out.append((f"다리 핀 x{x:.0f}", SD.cylinder((x, FT / 2, FOOT_PIN[0]), (x, FT / 2, FOOT_PIN[1]), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, DESK), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(15):
            y = FOOT_Y[0] + STUD * k
            bm = bm - SD.cylinder((x, y, DESK - 1), (x, y, FOOT_TOP + 1), 2.45)
        out.append((f"다리 15칸 빔 x{x:.0f}", bm))
    out.append(("뺨 판", plate_at()))
    return out


def overlaps3d():
    import solids as SD
    sol = solids3d()
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            v, hit = SD.overlap(sol[i][1], sol[j][1])
            worst = max(worst, v)
            if hit:
                bad.append(f"{sol[i][0]}↔{sol[j][0]} {v:.2f}")
    return bad, worst, len(sol)


def check():
    bad3, worst3, n3 = overlaps3d()
    pb = plate_at().bounding_box()
    bob_y = (Y_STR - 10.0, Y_STR + 10.0)                     # 추(지름 20) 앞뒤 자리
    feet_ok = FOOT_Y[0] - 3.6 <= bob_y[0] - 10 and FOOT_Y[1] + 3.6 >= Y_FR[1] + 20
    bob_desk = (O_FRAME[1] - LSTR - 10.0) - DESK
    pin_len = FOOT_PIN[1] - FOOT_PIN[0]
    rows3d = [
        FRAME.check_row(inserts()),     # 다리 핀은 위아래로 뚫린 옆 구멍에, 뺨 판 핀은 앞뒤로 뚫린 구멍에(holes.py)
        ("틀·핀·다리 빔·뺨 판끼리 겹치지 않음(입체)", not bad3,
         "; ".join(bad3) if bad3 else f"입체 {n3}개 짝마다 겹친 부피 최대 {worst3:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("뺨 판 자리: 받침 기둥 뒷면 = 틀 앞면, 줄 가운데 = 틀에서 11.7 mm 앞", abs(pb[4] - Y_FR[0]) < 0.01 and abs(pb[1] - Y_PL[0]) < 0.01,
         f"판 y {pb[1]:.1f} ~ {pb[4]:.1f}, 줄 가운데 y {Y_STR:.1f}"),
        ("다리 핀 길이 = 다리 빔 + 틀 아랫변", abs(pin_len - 2 * STUD) < 1e-9, f"2칸 핀 {pin_len:.0f} mm"),
        ("다리: 15칸 빔 둘이 틀 앞뒤로 받쳐 서 있음(추보다 앞까지)", feet_ok and FOOT_X[1] - FOOT_X[0] >= 4 * STUD,
         f"다리 y {FOOT_Y[0] - 3.6:.1f} ~ {FOOT_Y[1] + 3.6:.1f}(틀 y 0 ~ {FT:.0f}, 추 y {bob_y[0]:.1f} ~ {bob_y[1]:.1f}), 두 다리 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm"),
        ("추(지름 20)가 책상에 닿지 않음", bob_desk >= 20, f"추 아래 끝 ~ 책상 {bob_desk:.0f} mm"),
    ]
    bp = bob_path()
    dev = max(math.hypot(b[2] - Q_exact(b[0])[0], b[3] - Q_exact(b[0])[1]) for b in bp)
    wrap_err = max(abs(b[1] - 4 * A * (1 - math.cos(b[0] / 2))) for b in bp)
    t_s, t_m, t_l = cyc_period(math.radians(20)), cyc_period(math.radians(70)), cyc_period(TMAX)
    t_th = 2 * math.pi * math.sqrt(LSTR / 1000 / G)
    p_s, p_l = simple_period(math.radians(10)), simple_period(math.radians(60))
    holes_clear = min(slot_poly(O_VERT).distance(P.round_hole(x, y)) for x, y in HOLES)
    pl = plate_plan(O_FACE)
    wall = min(min_wall(pl) or 99, 99)
    cusp_w = 2 * O_VERT
    swing = math.degrees(TMAX / 2)
    return rows3d + [
        ("감긴 줄 길이 = 4a(1 − cos τ/2)(판 곡선에서 잰 값)", wrap_err < 0.01, f"차이 최대 {wrap_err:.4f} mm"),
        ("추의 길이 사이클로이드 Q(τ) = (a(τ + sin τ), −a(3 + cos τ))", dev < 0.05, f"판의 볼을 감아 구한 추 자리와 차이 최대 {dev:.4f} mm(τ 0 ~ 120°)"),
        ("줄 길이 = 4a 일정", abs(LSTR - 4 * A) < 1e-9, f"{LSTR:.0f} mm = 4 × {A:.0f}"),
        ("흔들림 폭이 달라도 주기가 같음(사이클로이드)", abs(t_l / t_s - 1) < 0.002 and abs(t_m / t_s - 1) < 0.002,
         f"줄 10°: {t_s:.4f} 초, 35°: {t_m:.4f} 초, 60°: {t_l:.4f} 초(이론 2π√(4a/g) = {t_th:.4f})"),
        ("보통 진자는 크게 흔들면 느려짐(견줌)", p_l / p_s - 1 > 0.05, f"같은 길이 {LSTR:.0f} mm: 10° {p_s:.4f} 초 → 60° {p_l:.4f} 초({(p_l / p_s - 1) * 100:.1f}% 늘어남)"),
        ("줄이 흔들릴 수 있는 폭", swing >= 50, f"볼 끝 τ {math.degrees(TMAX):.0f}° → 줄이 ±{swing:.0f}° 까지 볼을 따라 감김"),
        ("매단 점(볼 꼭지)에서 홈 바닥 사이 = 줄 굵기에 맞음", abs(cusp_w - 2 * RS * math.sqrt(2)) < 1e-9, f"V 홈 바닥 사이 {cusp_w:.2f} mm(줄 굵기 {2 * RS} 가 두 벽에 닿음)"),
        ("판 구멍이 볼 사이 빈 곳과 떨어짐", holes_clear >= 2.0, f"가장 가까운 거리 {holes_clear:.2f} mm"),
        ("살 두께: 판 구멍 둘레", wall >= 2.0, f"{wall:.2f} mm"),
        ("살 두께: 받침 기둥(구멍 둘레)", BOSS_R - P.PIN_D / 2 >= 2.0, f"{BOSS_R - P.PIN_D / 2:.2f} mm"),
        ("지지대 없이 뽑힘: V 홈 벽", True, "45°(0.2 mm 층으로 쌓음)"),
        ("3칸 핀 길이 = 틀 + 받침 기둥 + 판", FT + 2 * T <= 3 * STUD, f"{FT:.0f} + 7.8 × 2 = {FT + 2 * T:.1f} ≤ 24 mm"),
    ]
