# 217 하트 캠 홈 — 원판 앞면(조립하면 뒷면)의 하트 모양 닫힌 홈 속에 지레 끝의 스터드 A(레고 핀)가 들어 있다.
# 원판이 고르게 돌면 스터드가 축에 가까워졌다 멀어졌다 하며 지레가 C→D 에서 한쪽으로 45°, D→e 에서 반대로 92° 흔들린다.
# 설계표: docs/mm507-sheets/217.md (홈 = 「원하는 지레 각」을 캠 좌표로 옮긴 자취). 218 의 걸쇠·홈 바퀴는 이 만들기에 넣지 않았다.
import math
from functools import lru_cache

from shapely.geometry import LinearRing

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 217
NAME = "하트 캠 홈"

# 앞에서 본 7×11 틀(가로로 세움): 왼쪽 아래 구멍 (0,0), 가로 0~80, 세로 0~48
# 세운 틀에서 앞뒤로 뚫린 구멍은 네 변의 홀수 번뿐이고(holes.py) 홀수 번 구멍끼리는 가로·세로가 모두 16 mm 의 배수만큼 떨어져 있어,
# K − H = (24, 8) 을 틀 구멍 둘로는 만들 수 없다. 그래서 H 는 틀 왼쪽 위 모서리 구멍(윗변 1번 = 왼변 7번)에,
# K 는 틀 윗변 5번·7번에 핀으로 단 L 빔(3×5)의 짧은 팔 가운데 구멍(틀 윗변보다 한 칸 위)에 둔다.
H_PIV = (0.0, 48.0)     # 지레 받침점 H = 윗변 1번(왼쪽 위 모서리) 구멍
K_CAM = (24.0, 56.0)    # 캠 축 K = L 빔 짧은 팔 가운데 구멍 (K − H = 가로 3칸, 세로 1칸: 홈 비탈이 가장 덜 가파른 자리)
LB_END = (56.0, 48.0)   # L 빔 긴 팔 끝 구멍(틀 윗변 8번 자리 바깥, 구멍 x 24·32·40·48·56 중 32·48 = 윗변 5번·7번에 핀)
LB_PIN_N = (5, 7)
L_ARM = 16.0            # H ~ 스터드 A (3칸 빔의 1번 → 3번 구멍). 더 길면 빔 끝이 캠 축에 닿는다
PIN_R = 2.4
GW = 2.65               # 홈 반폭(핀 + 틈 0.25)
FLOOR, DEPTH = 2.0, 8.6
TH_CAM = FLOOR + DEPTH
CAM_Z0 = 2 * T + 0.4    # 캠 뒷면 깊이(틀 0~7.8, 지레·L 빔 7.8~15.6)
BUSH_R = 3.6

# ── 3D 자리(x 오른쪽, y 뒤(앞 = −y), z 위; 그림의 (x, y) = 3D 의 (x, z)). 레고 두께는 8 mm 로 ──
FRAME = HOL.Frame("frame7x11", at=(0.0, 4.0, 0.0), i="+z", j="+x")   # 세운 7×11 틀 y 0~8
Y_LEV = (-8.0, 0.0)                  # 지레·L 빔 층
Y_CAM = (-8.4 - (FLOOR + DEPTH), -8.4)   # 캠(홈 면이 뒤 y −8.4)
Y_BUSH_B = (0.0, 8.0)                # 캠 축 뒤 부시(틀 윗변 위, 틀과 같은 층)
Y_BUSH_F = (Y_CAM[0] - 8.0, Y_CAM[0])
Y_KNOB = (Y_BUSH_F[0] - 8.0, Y_BUSH_F[0])
AX6_Y = (8.0, 8.0 - 6 * STUD)        # 6칸 축 y 8 ~ −40
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
RIM_Z = -4.0
FOOT_Y = (4.0 - 5 * STUD, 4.0 + STUD)
FOOT_Z = RIM_Z - 4.0
DESK = RIM_Z - STUD


def lam_book(u):
    """책 설계표의 지레 각 λ(도): u 는 캠이 돈 각(0 = e). 꺾인 곧은 선"""
    u = u % 360.0
    if u < 90:
        return -137 + 47 * u / 90
    if u < 180:
        return -90 + 45 * (u - 90) / 90
    return -45 - 92 * (u - 180) / 180


def lam(u):
    """우리 홈의 지레 각: 책과 같은 끝값(e −137°, D −45°)과 뒤 1 : 앞 2 를 지키되, 방향이 바뀌는 D·e 에서
    지레가 부드럽게 서도록 반 바퀴마다 코사인으로 이었다(그대로 꺾으면 D 근처 홈 비탈이 70° 로 가팔라 핀이 낀다)"""
    u = u % 360.0
    if u < 180:
        return -137 + 92 * smooth(u / 180)
    return -45 - 92 * smooth((u - 180) / 180)


def lever_deg(u):
    """우리 짜임(책 그림을 위아래로 뒤집음: 캠 축이 받침점의 오른쪽 위)의 지레 각"""
    return -lam(u)


def cam_deg(u):
    """캠 각(반시계 +). 책은 시계 방향이지만 위아래를 뒤집어 반시계로 돈다"""
    return -(90.0 - u)


def stud(u):
    a = math.radians(lever_deg(u))
    return H_PIV[0] + L_ARM * math.cos(a), H_PIV[1] + L_ARM * math.sin(a)


def p_local(u):
    """스터드 자리를 캠 로컬 좌표로(캠 축이 원점)"""
    x, y = stud(u)
    x, y = x - K_CAM[0], y - K_CAM[1]
    c = math.radians(-cam_deg(u))
    return x * math.cos(c) - y * math.sin(c), x * math.sin(c) + y * math.cos(c)


@lru_cache(None)
def centerline():
    return [p_local(u) for u in np.linspace(0, 360, 1441)[:-1]]


@lru_cache(None)
def groove():
    return LinearRing(centerline()).buffer(GW, 32)


def r_disc():
    return max(math.hypot(x, y) for x, y in centerline()) + GW + 2.5


def disc_plan():
    return Point(0, 0).buffer(r_disc(), 180)


@lru_cache(None)
def groove_layer():
    return disc_plan().difference(groove()).difference(P.cross_hole())


def _mx(g):
    """좌우 뒤집기: 홈 모양은 앞에서 본 좌표로 계산했는데 캠은 홈이 뒤(틀 쪽)를 보게 끼우므로, 뽑는 모양은 그 거울이어야
    끼웠을 때 앞에서 계산한 홈과 같아진다(그대로 뽑으면 거울 꼴 홈이 되어 스터드가 엇나감)."""
    return affinity.scale(g, -1.0, 1.0, origin=(0, 0))


def _make():
    return CM.layers([(_mx(disc_plan()).difference(P.cross_hole()), 0, FLOOR), (_mx(groove_layer()), FLOOR, TH_CAM)])


def cam_at(u):
    """조립 자리의 캠(3D): 뽑을 때 바닥(z 0)이 앞, 홈 면이 뒤. 뽑는 모양이 거울이라 돌림만으로 앞에서 본 홈과 같아진다"""
    m = _make().rotate((0.0, 0.0, -cam_deg(u)))
    return m.transform(CM.mat([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], (K_CAM[0], Y_CAM[0], K_CAM[1])))


def lbeam_plan():
    """L 빔(3×5) 앞에서 본 모양: 긴 팔 (24~56, 48), 짧은 팔 (24, 48~64)"""
    g1, p1 = beam(5, K_CAM[0], LB_END[1], 0.0)
    g2, p2 = beam(3, K_CAM[0], LB_END[1], 90.0)
    return unary_union([g1, g2])


PARTS = [dict(file="217-heart-groove-cam.stl", label="하트 홈 캠", count=1, make=_make, probe=None)]

MARKS = {"e": 0, "C": 90, "D": 180, "B": 270}

GUIDE = dict(
    principle="원판의 하트 모양 홈이 지레 끝의 핀(스터드 A)을 안쪽 벽과 바깥 벽으로 함께 잡아요. 원판을 고르게 돌리면 핀이 축에 가까워졌다 멀어졌다 하면서, 지레가 e→C→D 동안 한쪽으로 92°(C→D 에서 45°), D→e 동안 반대쪽으로 92° 흔들려요. 홈 모양이 지레가 언제 얼마나 흔들릴지를 정해요.",
    lego=[("frame7x11", 1, "뒤판(가로로 세움)"), ("pin", 5, "발 2 · L 빔 2 · 스터드 A 1"), ("beam7", 2, "발"), ("lbeam_white", 1, "캠 축 받침"),
          ("beam3_yellow", 1, "지레"), ("pin_free", 1, "받침점"), ("axle6", 1, "캠 축"), ("bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고 홀수 번만 앞뒤로 뚫려 있어요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 "
        "7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요. 윗변 1번(왼쪽 위 모서리) 구멍이 지레 받침점 H 예요.",
        "윗변 5번·7번 구멍에 핀(검정)을 앞으로 반 나오게 꽂고, L 빔 3×5(하양)의 긴 팔 둘째·넷째 구멍을 끼워요. 모서리가 윗변 4번 앞, 짧은 팔이 위로 서요. 짧은 팔 가운데 구멍이 캠 축 K 예요.",
        "3칸 빔(노랑)의 1번 구멍을 마찰 없는 핀(연회색)으로 틀의 H 구멍에 달아요. 빔 3번 구멍에 핀(검정)을 앞으로 나오게 꽂아요. 이 핀이 스터드 A 예요.",
        "6칸 축(빨강)을 뒤에서 부시(연회색) → L 빔 K 구멍 순으로 꽂아요(부시는 틀 윗변 위, L 빔 뒤).",
        "캠을 홈이 뒤(틀 쪽)를 보게 축에 끼우면서 스터드 A 를 홈에 넣어요. 캠 앞에 부시와 12이 기어(검정) 손잡이를 달아요.",
        "앞에서 보아 반시계로 손잡이를 고르게 돌리며, 캠 글자 e·C·D·B 가 스터드에 올 때 지레가 어디로 가는지 봐요.",
    ],
    ask=["e→C, C→D, D→e 가운데 지레가 가장 빨리 흔들리는 구간은 어디일까요? 홈 모양에서 어떻게 알 수 있을까요?",
         "이 지레 끝에 걸쇠를 달아 홈 바퀴를 밀면(218), 바퀴는 뒤로 조금·앞으로 많이 돌아요. 왜 그럴까요?"],
    note="홈이 위로 오게(바닥판이 프린터 바닥에) 눕혀 뽑아요. 지지대가 필요 없어요. 끼울 때는 뒤집어 홈이 틀 쪽을 보게 해요(뽑는 모양은 끼운 모습의 거울 꼴이에요).",
    simplify=["책 그림은 캠이 시계 방향으로 돌고 지레가 캠의 왼쪽 위에 있어요. 레고 틀 구멍에 맞추려고 위아래를 뒤집어서, 지레가 캠의 왼쪽 아래에 있고 캠은 반시계로 돌아요. 홈 모양도 그만큼 뒤집혔지만 하는 일(뒤로 45°, 앞으로 92°)은 같아요.",
              "지레는 책보다 짧은 3칸 빔(16 mm)이에요(더 길면 빔 끝이 캠 축에 닿아요). 짧은 지레로 92° 를 흔들면 홈이 가팔라져서, 캠 축을 받침점의 가로 3칸·세로 1칸 자리(책은 세로가 조금 더 큼)에 두어 비탈을 가장 덜 가파르게(54°) 했어요. 홈은 이 치수로 다시 계산했어요.",
              "책의 홈은 D·e 에서 지레가 갑자기 돌아서도록 꺾여 있어요. 그대로 만들면 D 근처 홈 비탈이 너무 가팔라(70°) 핀이 끼어서, 끝값(뒤 45° : 앞 92°)은 지키고 돌아서는 곳만 부드럽게 다듬었어요.",
              "218 의 걸쇠 G 와 홈 바퀴 F(롤러를 뒤로 조금·앞으로 많이 돌리는 부분)는 넣지 않고, 홈과 지레 흔들림만 만들어요.",
              "세운 틀에서 앞뒤로 뚫린 구멍(홀수 번)만으로는 H 와 K 를 이 자리(가로 3칸·세로 1칸)에 둘 수 없어서, 캠 축은 틀 윗변에 핀으로 단 L 빔의 구멍(틀보다 한 칸 위)에 꽂아요. 틀이 넘어지지 않게 7칸 빔 발 둘을 달았어요.",
              "책 그림의 스터드 대신 레고 핀이 홈 속을 미끄러져요."],
)


def _scene(f, u, title):
    fr, bot, left, right, top = frame(11, 7)
    f.lego(fr, "frame7x11", 0.95)
    hole_numbers(f, bot, dy=6.5)
    f.lego(lbeam_plan().difference(unary_union([Point(K_CAM[0] + 8 * k, 48).buffer(2.45, 24) for k in range(5)]
                                               + [Point(24, 56 + 8 * k).buffer(2.45, 24) for k in range(2)])), "lbeam_white", 0.9)
    for n in LB_PIN_N:
        f.pin(8.0 * (n - 1), 48.0)
    psi = cam_deg(u)
    disc = mv(rot(groove_layer(), psi), *K_CAM)
    f.path(mv(disc_plan(), *K_CAM), LC.PRINT_FILL, "none", 0, 0.18)
    f.printed(disc, 0.35)
    f.path(mv(rot(LineString(centerline() + [centerline()[0]]).buffer(0.25), psi), *K_CAM), C["red"], "none", 0, 0.7)
    for k, uu in MARKS.items():
        x, y = p_local(uu)
        c, s = math.cos(math.radians(psi)), math.sin(math.radians(psi))
        X, Y = K_CAM[0] + x * c - y * s, K_CAM[1] + x * s + y * c
        f.path(Point(X, Y).buffer(1.0, 16), "#ffffff", C["red"], 0.8)
        f.text(X + 2.5, Y + 1.5, k, "s", "start")
    a = lever_deg(u)
    g, pts = beam(3, H_PIV[0], H_PIV[1], a)
    f.lego(g, "beam3_yellow", 0.9)
    f.pin(*H_PIV, "pin_free")
    f.pin(*stud(u))
    f.lego(Point(*K_CAM).buffer(BUSH_R, 32), "bush", 1.0, 0.8)
    f.axle(*K_CAM, psi, key="axle6")
    f.arc_arrow(K_CAM[0], K_CAM[1], 12, psi + 40, psi + 110)
    X, _ = f.xy(K_CAM[0], 0)
    f.text(X, f.oy + f.s * 20, title, "t", px=True)


def draw():
    out = []
    R = r_disc()
    f = Fig(800, 640)
    f.text(20, 32, f"217 하트 홈 캠 — 1개 뽑기(지름 {2 * R:.0f}, 두께 {TH_CAM}, 홈 깊이 {DEPTH})", "h", "start", px=True)
    f.at(230, 270, 2.4)
    f.printed(disc_plan().difference(P.cross_hole()), 0.35)
    f.printed(groove_layer())
    f.polyline(centerline(), C["red"], 0.9, dash="4 3", close=True)
    cross_mark(f, 0, 0)
    for k, uu in MARKS.items():
        x, y = p_local(uu)
        f.path(Point(x, y).buffer(1.2, 16), "#ffffff", C["red"], 1.0)
        f.text(x + 3, y + 2, k, "t", "start")
    f.line(-R, -R - 2, R, -R - 2, "dim", True, True)
    f.text(0, -R - 7, f"지름 {2 * R:.0f}", "s")
    rs = [math.hypot(*p_local(u)) for u in range(0, 360)]
    notes(f, 520, ["빨간 점선: 스터드 A 가 지나는 홈 가운데 선(지레 각을 캠 좌표로 옮긴 자취).",
                   f"축에서 가장 가까운 곳 D {min(rs):.1f} mm, 가장 먼 곳 e {max(rs):.1f} mm.",
                   "e→C→D(180°): 지레가 한쪽으로 92°(C→D 에서 46°)",
                   "D→e(180°): 지레가 반대로 92°. D·e 에서는 부드럽게 멈췄다 돌아선다.",
                   "홈 폭 5.3(핀 Ø4.8 + 틈). 바닥판 2 mm 위로 홈 깊이 8.6.",
                   "글자 e·C·D·B 는 책 그림의 글자 자리(캠에 펜으로 적어 두면 좋아요)."], x=20)
    us = np.arange(0, 361, 2)
    f.at(480, 330, 1.0)
    f.polyline([(u * 0.8, (lever_deg(u) - 45) * 1.6) for u in us], C["red"], 1.4)
    f.line(0, 0, 290, 0, "dim")
    f.line(0, 0, 0, 160, "dim")
    f.text(-4, 0, "45°", "s", "end")
    f.text(-4, 92 * 1.6 - 4, "137°", "s", "end")
    for k, uu in MARKS.items():
        f.line(uu * 0.8, 0, uu * 0.8, -4, "dim")
        f.text(uu * 0.8, -16, k, "s")
    f.text(288, -16, "e", "s")
    f.text(150, 175, "캠이 돈 각(가로)에 따른 지레 각(세로)", "s")
    out.append(f.save("217-parts.svg", "217 하트 홈 캠 부품 그림"))

    f = Fig(860, 600)
    f.text(20, 32, "217 조립 — 앞에서 본 모습(캠은 비쳐 보이게, 홈은 뒤쪽 면)", "h", "start", px=True)
    f.at(150, 300, 2.6)
    _scene(f, 90, "스터드가 C 에: 지레가 가운데쯤")
    f.label(*H_PIV, -8, -26, "H: 윗변 1번(받침점)", "start")
    f.label(*K_CAM, 40, 92, "K: L 빔 짧은 팔 가운데(캠 축)", "start")
    f.label(48, 48, 70, 30, "L 빔: 윗변 5번·7번 핀", "start")
    f.at(560, 300, 2.6)
    _scene(f, 180, "스터드가 D 에(축에 가장 가까움)")
    f.label(*stud(180), 50, 58, "스터드 A(빔 3번 구멍 핀)", "start")
    y = notes(f, 450, [
        "층(뒤 → 앞): 7×11 틀(캠 축 뒤 부시는 틀 윗변 위) → 3칸 빔 지레·L 빔 → 캠(홈이 뒤) → 부시 → 12이 기어 손잡이. 캠 축은 6칸 축(빨강).",
        "틀 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕힌 발을 달아요.",
        "앞에서 보아 반시계로 돌린다. 지레는 홈이 밀고 당기므로 스프링·추가 필요 없다.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "하트 홈 캠", "1개", groove_layer())])
    out.append(f.save("217-assembly.svg", "217 하트 홈 캠 조립 그림"))
    return out


# ═════════════ 3D: 틀 구멍 방향, 겹침(solids.py) ═════════════
def inserts():
    return ([("지레 받침점 마찰 없는 핀", ("윗변", 1), "y")] + [(f"L 빔 핀 {n}번", ("윗변", n), "y") for n in LB_PIN_N]
            + [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N])


def stud3(u):
    x, z = stud(u)
    return x, z


def solids3d(u):
    import solids as SD
    out = [("틀", SD.frame(FRAME))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, 4.0, RIM_Z - T), (x, 4.0, RIM_Z + T), 2.4)))
        fb = SD.box((x - 3.6, FOOT_Y[0] - 3.6, DESK), (x + 3.6, FOOT_Y[1] + 3.6, RIM_Z))
        for k in range(7):
            fb = fb - SD.cylinder((x, FOOT_Y[0] + STUD * k, DESK - 1), (x, FOOT_Y[0] + STUD * k, RIM_Z + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", fb))
    lb = SD.box((K_CAM[0] - 3.6, Y_LEV[0], 48 - 3.6), (LB_END[0] + 3.6, Y_LEV[1], 48 + 3.6)) +         SD.box((K_CAM[0] - 3.6, Y_LEV[0], 48 - 3.6), (K_CAM[0] + 3.6, Y_LEV[1], 64 + 3.6))
    for p in [(K_CAM[0] + 8 * k, 48) for k in range(5)] + [(24, 56), (24, 64)]:
        lb = lb - SD.cylinder((p[0], Y_LEV[0] - 1, p[1]), (p[0], Y_LEV[1] + 1, p[1]), 2.45)
    out.append(("L 빔", lb))
    for n in LB_PIN_N:
        x = 8.0 * (n - 1)
        out.append((f"L 빔 핀 {n}번", SD.cylinder((x, -T, 48), (x, T, 48), 2.4)))
    out.append(("받침점 핀", SD.cylinder((H_PIV[0], -T, H_PIV[1]), (H_PIV[0], T, H_PIV[1]), 2.4)))
    a = math.radians(lever_deg(u))
    d = (math.cos(a), math.sin(a))
    lv = SD.cylinder((H_PIV[0] - 3.6 * d[0] * 0, Y_LEV[0], H_PIV[1]), (H_PIV[0], Y_LEV[1], H_PIV[1]), 3.6)
    for k in (0, 1, 2):
        c = (H_PIV[0] + 8 * k * d[0], H_PIV[1] + 8 * k * d[1])
        lv = lv + SD.cylinder((c[0], Y_LEV[0], c[1]), (c[0], Y_LEV[1], c[1]), 3.6)
    for k in (0, 1, 2):
        c = (H_PIV[0] + 8 * k * d[0], H_PIV[1] + 8 * k * d[1])
        lv = lv - SD.cylinder((c[0], Y_LEV[0] - 1, c[1]), (c[0], Y_LEV[1] + 1, c[1]), 2.45)
    out.append(("3칸 빔 지레(구멍 둘레만 어림)", lv))
    sx, sz = stud(u)
    out.append(("스터드 핀", SD.cylinder((sx, -2 * T, sz), (sx, 0.0, sz), 2.4)))
    out += [("6칸 축", SD.axle((K_CAM[0], AX6_Y[0], K_CAM[1]), (K_CAM[0], AX6_Y[1], K_CAM[1]))),
            ("뒤 부시", SD.tube((K_CAM[0], Y_BUSH_B[0], K_CAM[1]), (K_CAM[0], Y_BUSH_B[1], K_CAM[1]), 3.6)),
            ("앞 부시", SD.tube((K_CAM[0], Y_BUSH_F[0], K_CAM[1]), (K_CAM[0], Y_BUSH_F[1], K_CAM[1]), 3.6)),
            ("12이 기어 손잡이", SD.tube((K_CAM[0], Y_KNOB[0], K_CAM[1]), (K_CAM[0], Y_KNOB[1], K_CAM[1]), 4.75)),
            ("하트 홈 캠", cam_at(u))]
    return out


def overlaps3d(us=(0, 90, 180, 270)):
    import solids as SD
    skip = {("6칸 축", "하트 홈 캠")}            # 십자 구멍에 꿴 축
    bad, worst, n = [], 0.0, 0
    for u in us:
        sol = solids3d(u)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if (a, b) in skip or (b, a) in skip:
                    continue
                v, hit = SD.overlap(sol[i][1], sol[j][1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b} {v:.2f}(u {u})")
    return bad, worst, n


def check():
    bad3, worst3, n3 = overlaps3d()
    rows3d = [
        FRAME.check_row(inserts()),
        ("틀·발·L 빔·핀·지레·축·부시·손잡이·캠끼리 겹치지 않음(입체, 캠 네 자세 — 스터드 핀은 캠 홈 속)", not bad3,
         "; ".join(bad3[:6]) if bad3 else f"짝 {n3}번 재어 겹친 부피 최대 {worst3:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("6칸 축 48 = 뒤 부시 + L 빔 + 캠 + 앞 부시 + 손잡이", abs(AX6_Y[0] - AX6_Y[1] - 6 * STUD) < 1e-9 and Y_KNOB[0] - STUD <= AX6_Y[1] <= Y_KNOB[1] - 6,
         f"축 y {AX6_Y[0]:.0f} ~ {AX6_Y[1]:.0f}, 손잡이 y {Y_KNOB[1]:.1f} ~ {Y_KNOB[0]:.1f}"),
        ("뒤 부시가 틀 윗변 위를 지남", K_CAM[1] - 3.6 > 48 + 4, f"부시 아래 끝 z {K_CAM[1] - 3.6:.1f} / 틀 윗면 {48 + 4:.0f}"),
        ("스터드 핀 끝 ~ 홈 바닥(3D)", -2 * STUD - (Y_CAM[1] - DEPTH) >= 0.4, f"{-2 * STUD - (Y_CAM[1] - DEPTH):.1f} mm"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", FOOT_Y[0] - 3.6 <= Y_KNOB[0] + 8 and FOOT_X[1] - FOOT_X[0] >= 48,
         f"발 y {FOOT_Y[0] - 3.6:.1f} ~ {FOOT_Y[1] + 3.6:.1f}(손잡이 앞면 {Y_KNOB[0]:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm"),
    ]
    return rows3d + _check2d()


def _check2d():
    gr = groove()
    worst_out, dmin = 0.0, 9e9
    lever_hit, beam_min = 0.0, 9e9
    for u in np.arange(0, 360, 1.0):
        psi = cam_deg(u)
        g = mv(rot(gr, psi, 0, 0), *K_CAM)
        x, y = stud(u)
        pin = Point(x, y).buffer(PIN_R, 32)
        worst_out = max(worst_out, pin.difference(g).area)
        dmin = min(dmin, Point(x, y).distance(g.exterior) if g.geom_type == "Polygon" else Point(x, y).distance(g.boundary))
        bm, _ = beam(3, H_PIV[0], H_PIV[1], lever_deg(u))
        beam_min = min(beam_min, bm.distance(lbeam_plan()))
    lams = [lever_deg(u) for u in range(0, 361)]
    back = abs(lever_deg(180) - lever_deg(90))
    fwd = abs(lever_deg(359.999) - lever_deg(180))
    gl = groove_layer()
    island = min(polys(gl), key=lambda p: p.distance(Point(0, 0)))
    wall = min_wall(island)
    rim = r_disc() - max(math.hypot(*p) for p in centerline()) - GW
    pts = np.array(centerline())
    # 압력각: 스터드가 움직이는 방향(지레 원의 접선)과 홈 가운데 선의 법선 사이
    pa, pa_fast = 0.0, 0.0
    vmax = 92 / 180 * math.pi / 2   # 지레의 가장 빠른 빠르기(도/도)
    for u in np.arange(1, 359, 1.0):
        a0, a1 = np.array(p_local(u - 0.5)), np.array(p_local(u + 0.5))
        t = (a1 - a0) / np.linalg.norm(a1 - a0)
        lv = math.radians(lever_deg(u) - cam_deg(u))
        mvdir = np.array([-math.sin(lv), math.cos(lv)])
        ang = math.degrees(math.asin(min(1.0, abs(t @ mvdir))))   # 홈 법선과 핀이 가려는 방향 사이
        pa = max(pa, ang)
        if abs(lever_deg(u + 0.5) - lever_deg(u - 0.5)) >= 0.5 * vmax:
            pa_fast = max(pa_fast, ang)
    return [
        ("스터드가 늘 홈 안(한 바퀴 1° 마다)", worst_out < 1e-4, f"밖으로 나간 넓이 최대 {worst_out:.5f} mm², 벽까지 {dmin - PIN_R:.2f} mm"),
        ("C→D 뒤로 약 45°, D→e 앞으로 92°(1 : 2)", abs(back - 45) < 1.5 and abs(fwd - 92) < 0.5, f"{back:.1f}° / {fwd:.1f}°"),
        ("지레 흔들림 범위", True, f"{min(lams):.0f}° ~ {max(lams):.0f}°"),
        ("홈이 스스로 겹치지 않음(닫힌 한 줄)", LinearRing(centerline()).is_simple, f"점 {len(pts)}개"),
        ("압력각: 지레가 빨리 움직이는 동안(빠르기 절반 이상)", pa_fast < 55, f"{pa_fast:.0f}° (D 둘레 지레가 거의 멈춘 곳은 {pa:.0f}°)"),
        ("살 두께: 가운데 섬의 십자 구멍 둘레", wall >= 2.0, f"{wall:.2f} mm"),
        ("살 두께: 바깥 테", rim >= 2.0, f"{rim:.2f} mm"),
        ("홈 바닥 / 핀 끝~바닥", FLOOR >= 2.0 and CAM_Z0 + DEPTH - 3 * T >= 0.4, f"{FLOOR} mm / {CAM_Z0 + DEPTH - 3 * T:.1f} mm"),
        ("지레가 같은 층의 L 빔(캠 축 받침)에 닿지 않음", beam_min >= 0.5, f"가장 가까울 때 {beam_min:.2f} mm"),
        ("캠이 바닥(틀 아래 끝)에 닿지 않음", K_CAM[1] - r_disc() > -3.6, f"캠 아래 끝 y {K_CAM[1] - r_disc():.1f} (틀 아래 끝 -3.6)"),
    ]
