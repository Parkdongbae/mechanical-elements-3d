# 139 내부 랙 틀과 피니언 — 긴 고리(스타디움) 꼴 랙의 안둘레 전체에 이가 나 있고, 고정 축의 피니언이 그 안에서 돈다.
# 랙은 틀에 실려 위아래로 미끄러질 수 있고(피니언이 윗변·아랫변 어느 쪽과도 물리게), 틀은 좌우로만 움직인다.
# 피니언이 계속 같은 쪽으로 돌면 틀이 좌우로 왕복한다.
# 설계표: docs/mm507-sheets/139.md (b 0.42, 피니언 0.192, 랙 이 41개, 둘레 = 이 수 × π × 모듈)
# 여기서는 피니언을 상자 12이 기어(모듈 1, 피치 반지름 6)로, 랙 이는 피니언을 굴려 깎아 낸 모양(창성)으로 만든다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 139
NAME = "내부 랙 틀과 피니언"

M = 1.0
ZP = 12
RP = ZP * M / 2                  # 피니언 피치 반지름 6
DY = 8.0                         # 랙이 틀 안에서 위아래로 미끄러지는 폭(±)
B = RP + DY                      # 끝 반원 피치 반지름 14
NR = 44                          # 랙 이 수
L = (NR * math.pi * M - 2 * math.pi * B) / 2   # 곧은 변 길이 25.13
PER = NR * math.pi * M           # 피치선 둘레
CLR = 0.15                       # 깎을 때 피니언을 이만큼 키움(틈)
RIM = 3.0
R_OUT = B + 1.25 * M + RIM       # 랙 바깥(가운데 선분에서) 18.25
XT = 5 * STUD                    # 랙 귀 긴 구멍 / 틀 핀 구멍 x 40
SLOT_W = 5.2
SX = L / 2 + DY                  # 틀 좌우 행정(±) 20.57
GY = STUD                        # 틀 안내 긴 구멍 y(±8)
AX_SLOT_W = 5.6
TAB_H = DY + SLOT_W / 2 + 0.5 + 2.5
FR_X = XT + SLOT_W / 2 + 2.5
FR_Y = GY + SLOT_W / 2 + 2.5


# ── 피치선(랙 로컬, 가운데 원점, 반시계) ─────────────────────────
def path(s):
    """둘레 위치 s → (점, 바깥 법선, 접선 각)"""
    s = s % PER
    a = math.pi * B
    if s < L:                                   # 아랫변
        return (-L / 2 + s, -B), (0.0, -1.0), 0.0
    s -= L
    if s < a:                                   # 오른쪽 반원
        t = -math.pi / 2 + s / B
        return (L / 2 + B * math.cos(t), B * math.sin(t)), (math.cos(t), math.sin(t)), t + math.pi / 2
    s -= a
    if s < L:                                   # 윗변
        return (L / 2 - s, B), (0.0, 1.0), math.pi
    s -= L
    t = math.pi / 2 + s / B                     # 왼쪽 반원
    return (-L / 2 + B * math.cos(t), B * math.sin(t)), (math.cos(t), math.sin(t)), t + math.pi / 2


def unwrap_psi(s):
    """접선 각을 둘레를 돌며 이어지게(한 바퀴 2π)"""
    k = math.floor(s / PER)
    return path(s)[2] + 2 * math.pi * k


def pose(s):
    """피니언 중심(랙 로컬)과 피니언 각(도) — 피치선을 미끄러짐 없이 구른다"""
    (px, py), (nx, ny), _ = path(s)
    th = -s / RP + unwrap_psi(s)
    return (px - nx * RP, py - ny * RP), math.degrees(th)


@lru_cache(None)
def _pin_g(buf=0.0):
    g = CM.pinion(ZP)
    return g.buffer(buf, 16) if buf else g


def pinion_at(s, buf=0.0):
    (cx, cy), th = pose(s)
    return mv(rot(_pin_g(buf), th, 0, 0), cx, cy)


@lru_cache(None)
def sweep():
    n = int(PER / 0.2)
    return unary_union([pinion_at(PER * i / n, CLR) for i in range(n)])


@lru_cache(None)
def rack_body():
    core = LineString([(-L / 2, 0), (L / 2, 0)])
    ring = core.buffer(R_OUT, 128).difference(core.buffer(B - M, 128))
    tabs = unary_union([box(L / 2 + B, -TAB_H, XT + SLOT_W / 2 + 2.5, TAB_H), box(-XT - SLOT_W / 2 - 2.5, -TAB_H, -L / 2 - B, TAB_H)])
    tabs = tabs.buffer(1.5, 16).buffer(-1.5, 16)
    slots = unary_union([LineString([(x, -DY - 0.5), (x, DY + 0.5)]).buffer(SLOT_W / 2, 24) for x in (XT, -XT)])
    return ring.union(tabs).difference(slots).difference(sweep()).buffer(0)


def frame_plan():
    """틀(랙을 싣고 좌우로 움직임): 가운데 축 긴 구멍, 안내 긴 구멍 둘, 랙 핀 구멍 둘"""
    g = box(-FR_X, -FR_Y, FR_X, FR_Y).buffer(2.0, 16).buffer(-2.0, 16)
    cut = [LineString([(-SX, 0), (SX, 0)]).buffer(AX_SLOT_W / 2, 24)]
    cut += [LineString([(-SX - 0.5, y), (SX + 0.5, y)]).buffer(SLOT_W / 2, 24) for y in (GY, -GY)]
    cut += [P.round_hole(XT, 0), P.round_hole(-XT, 0)]
    return g.difference(unary_union(cut))


PARTS = [
    dict(file="139-internal-rack.stl", label="안쪽 이 스타디움 랙", count=1, make=lambda: CM.layers([(rack_body(), 0, T)]), probe=[]),
    dict(file="139-sliding-frame.stl", label="직사각형 틀(좌우로 움직임)", count=1, make=lambda: CM.layers([(frame_plan(), 0, T)]),
         probe=[(XT, 0), (-XT, 0), (0, 0), (0, GY), (0, -GY)]),
]


def world(s):
    """피니언 축이 원점일 때 랙(=틀) 자리 X, 랙 Y, 피니언 각"""
    (cx, cy), th = pose(s)
    return -cx, -cy, th


GUIDE = dict(
    principle="피니언은 고정된 축에서 같은 쪽으로만 돌아요. 랙의 안둘레 전체에 이가 있어서, 피니언이 아랫변과 물리면 틀이 한쪽으로, 끝 반원을 돌아 "
              "윗변과 물리면 반대쪽으로 가요. 그때 랙은 틀 안에서 위아래로 미끄러져 피니언이 반대쪽 변에 닿게 해요. 그래서 고른 회전이 틀의 좌우 왕복이 돼요.",
    lego=[("frame7x11", 1, "뒤판(가로로 세움)"), ("beam7", 1, "세로 축 받침"), ("pin", 2), ("pin3_bush", 4, "틀·랙 거는 핀"), ("axle5", 1, "피니언 축"),
          ("bush", 1), ("gear12", 2, "피니언 1 · 손잡이 1")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 7칸 빔(하늘색)을 세로로 대고 1번·7번 구멍을 틀 아랫변·윗변 6번 구멍에 핀(검정)으로 달아요. 빔 구멍은 아래부터 1~7번이에요.",
        "부시 달린 3칸 핀(연회색) 두 개를 7칸 빔 3번·5번 구멍에 뒤에서 꽂아(부시가 뒤) 앞으로 나오게 하고, 직사각형 틀의 위·아래 긴 구멍을 걸어요.",
        "5칸 축(연회색)을 뒤에서 부시 → 7칸 빔 4번 → 틀 가운데 긴 구멍 → 12이 기어(피니언) 순으로 꽂아요.",
        "랙을 피니언에 끼우면서 랙 양 끝 긴 구멍을 틀의 둥근 구멍에 맞추고, 부시 달린 3칸 핀을 앞에서 꽂아(부시가 앞) 랙을 틀에 걸어요. 축 앞에 12이 기어 손잡이를 끼워요.",
        "손잡이를 시계로 고르게 돌리며 틀이 좌우로, 랙이 틀 안에서 위아래로 움직이는 것을 봐요.",
    ],
    ask=["피니언이 랙의 끝 반원을 지날 때 틀은 어떻게 움직이나요? 왜 그 동안은 피니언이 곧은 변에서보다 천천히 나아갈까요?",
         "랙이 틀 안에서 위아래로 움직이지 못하게 막으면 어떻게 될까요?"],
    note="랙과 틀 모두 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요. 랙의 이는 작아서(모듈 1) 0.2 mm 층으로 뽑으면 좋아요.",
    common=[],
    simplify=["책에는 틀 밑의 바퀴 두 개와 위쪽의 크랭크·막대(랙을 매다는 것)가 있어요. 여기서는 틀이 긴 구멍으로 핀 위를 미끄러져 좌우로만 움직이고, "
              "랙은 양 끝 긴 구멍으로 틀의 핀에 걸려 위아래로만 미끄러져요. 하는 일(틀은 좌우, 랙은 틀 안에서 위아래)은 같아요.",
              "피니언은 상자의 12이 기어예요. 그래서 랙 이 수는 책의 41개 대신 44개이고, 끝 반원도 그에 맞췄어요.",
              "랙의 이는 피니언을 피치선을 따라 굴려 깎은 모양이에요(곧은 변과 반원이 이어지는 곳까지 맞물림이 맞아요).",
              "책에는 손잡이가 없어요. 피니언 축 앞에 12이 기어 손잡이를 달았어요."],
)


# ── 그림 ─────────────────────────────────────────────
def _scene(f, s, title):
    X, Y, th = world(s)
    fr, bot, left, right, top = frame(11, 7, -40, -24)
    f.lego(fr, "frame7x11", 0.4, 0.9, dash="4 2")
    g, pts = beam(7, 0, -24, 90)
    f.lego(g, "beam7", 0.45, 0.9, dash="4 2")
    f.printed(mv(frame_plan(), X, 0), 0.55, "hp2")
    f.pin(0, GY, "pin3_bush")
    f.pin(0, -GY, "pin3_bush")
    f.printed(mv(rack_body(), X, Y), 0.95)
    f.lego(rot(CM.pinion(ZP).difference(P.cross_hole(0, 0, 4.8, 1.8)), th, 0, 0), "gear12", 1.0, 0.8)
    f.axle(0, 0, th, key="axle5")
    for x in (XT, -XT):
        f.lego(Point(X + x, 0).buffer(3.6, 32), "pin3_bush", 1.0, 0.8)
    f.arc_arrow(0, 0, 9, 120, 40)
    Xp, _ = f.xy(0, 0)
    f.text(Xp, f.oy + f.s * 40, title, "t", px=True)


def draw():
    out = []
    f = Fig(860, 520)
    f.text(20, 32, "139 안쪽 이 스타디움 랙 + 직사각형 틀 — 1개씩 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(230, 170, 4.0)
    f.printed(rack_body())
    f.polyline([path(PER * i / 400)[0] for i in range(400)], C["red"], 0.8, dash="3 3", close=True)
    f.dimension(-L / 2, -R_OUT - 4, L / 2, -R_OUT - 4, f"곧은 변 {L:.1f}", (0, 14))
    f.label(L / 2 + B * 0.7, B * 0.7, 18, 31, f"끝 반원(피치 반지름 {B:.0f})", "start")
    f.label(XT, -DY, XT + 4, -26, "긴 구멍(랙이 위아래 ±8)", "start")
    f.text(-20, R_OUT + 8, f"랙: 이 {NR}개(모듈 1), 빨간 점선 = 피치선", "s")
    f.at(230, 380, 3.0)
    f.printed(frame_plan())
    f.label(SX, 0, 30, -22, "축 긴 구멍(틀이 좌우 ±20.6)", "start")
    f.label(XT, 0, XT + 4, 22, "랙 핀 구멍", "start")
    f.label(-SX, GY, -62, 24, "안내 긴 구멍(핀에 걸림)", "start")
    f.text(0, -FR_Y - 9, f"직사각형 틀 {2 * FR_X:.0f} × {2 * FR_Y:.0f}", "s")
    f.at(690, 200, 7.0)
    f.printed(rack_body().intersection(box(-4, -R_OUT - 1, 16, -B + 6)))
    f.lego(mv(rot(CM.pinion(ZP), pose(L / 2 + 3)[1], 0, 0), *pose(L / 2 + 3)[0]).intersection(box(-4, -R_OUT - 1, 16, -B + 6)), "gear12", 0.85, 0.8)
    f.text(6, -B + 9, "가까이: 아랫변 끝에서 반원으로", "s")
    f.text(6, -B + 7.2, "넘어가는 곳의 이(피니언으로 깎은 모양)", "s")
    out.append(f.save("139-parts.svg", "139 내부 랙 틀과 피니언 부품 그림"))

    f = Fig(860, 700)
    f.text(20, 32, "139 조립 — 앞에서 본 모습(뒤판·세로 빔·틀은 흐리게)", "h", "start", px=True)
    f.at(210, 200, 2.6)
    _scene(f, L / 2, "아랫변과 물림: 틀이 왼쪽으로")
    f.label(0, 0, -30, 44, "피니언 축: 7칸 빔 4번", "middle")
    f.label(0, GY, 30, 44, "핀: 빔 3번·5번", "middle")
    f.at(640, 200, 2.6)
    _scene(f, L + math.pi * B + L / 2, "윗변과 물림: 틀이 오른쪽으로")
    y = notes(f, 320, [
        "층(뒤 → 앞): 7×11 틀 → 세로 7칸 빔(아랫변·윗변 6번에 핀) → 직사각형 틀 → 랙 · 12이 기어(피니언) → 12이 기어 손잡이, 랙 핀의 부시.",
        "부시 달린 3칸 핀: 빔 3번·5번(뒤에서, 틀을 거는 핀), 랙 양 끝(앞에서, 틀의 둥근 구멍에 꽂혀 랙을 거는 핀).",
        "피니언은 앞에서 볼 때 시계로. 피니언이 랙 안둘레를 한 바퀴 돌 때(피니언 2.67바퀴) 틀이 한 번 왕복해요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "안쪽 이 랙", "1개", rack_body()), ("print", "직사각형 틀", "1개", frame_plan())])
    out.append(f.save("139-assembly.svg", "139 내부 랙 틀과 피니언 조립 그림"))
    return out


def check():
    rk = rack_body()
    n = 1100
    ov, gmin = 0.0, 9e9
    for i in range(n):
        s = PER * (i + 0.37) / n
        pg = pinion_at(s)
        ov = max(ov, pg.intersection(rk).area)
        gmin = min(gmin, pg.distance(rk))
    # 피니언이 랙 이에 늘 걸려 있음: 피니언을 제자리에서 ±2° 돌리면 닿는다(헐거움)
    loose = []
    for i in range(0, 60):
        s = PER * (i + 0.5) / 60
        (cx, cy), th = pose(s)
        free = [d for d in np.arange(-6, 6.01, 0.25) if mv(rot(_pin_g(), th + d, 0, 0), cx, cy).intersection(rk).area <= 1e-6]
        loose.append(max(free) - min(free) if free else -1)
    teeth = len(polys(rk.intersection(LineString([(-L / 2, 0), (L / 2, 0)]).buffer(B - 0.2, 128))))
    Xs = [world(PER * i / 400)[0] for i in range(400)]
    Ys = [world(PER * i / 400)[1] for i in range(400)]
    turns = (pose(0)[1] - pose(PER - 1e-9)[1]) / 360
    w_frame = min_wall(frame_plan())
    thin_f = thin_area(frame_plan())
    core = LineString([(-L / 2, 0), (L / 2, 0)])
    thin_r = thin_area(rk.difference(core.buffer(B + 1.25 * M + 0.3, 128)))
    pin_room = (DY + 0.5) - max(abs(v) for v in Ys)
    slot_room = SX - max(abs(v) for v in Xs)
    tab_gap = XT - SLOT_W / 2 - 2.5 - (L / 2 + B)
    return [
        ("한 바퀴(1100 자세) 피니언 ↔ 랙 겹침 없음", ov < 1e-4, f"겹친 넓이 최대 {ov:.5f} mm², 가장 가까운 거리 {gmin:.2f} mm"),
        ("늘 물려 있음(헐거움)", min(loose) >= 0 and max(loose) < 8, f"피니언 헐거움 {min(loose):.1f}~{max(loose):.1f}°"),
        ("랙 이 수", teeth == NR, f"{teeth}개 (둘레 {PER:.1f} = {NR} × π)"),
        ("틀 좌우 행정 / 랙 위아래 미끄럼", abs(max(Xs) - SX) < 0.05 and abs(max(Ys) - DY) < 0.05,
         f"틀 x ±{max(Xs):.2f} mm(왕복 {max(Xs) - min(Xs):.1f}), 랙 y ±{max(Ys):.2f} mm"),
        ("한 번 왕복에 피니언 바퀴 수", abs(turns - (NR - ZP) / ZP) < 0.01, f"{turns:.3f} 바퀴 = ({NR} − {ZP}) / {ZP}"),
        ("랙 핀이 긴 구멍 안 / 축이 틀 긴 구멍 안", pin_room >= 0.4 and slot_room >= -1e-6, f"남는 길이 {pin_room:.1f} / {slot_room:.2f} mm"),
        ("살 두께: 틀 구멍 둘레 / 얇은 곳", w_frame >= 2.0 and thin_f < 0.5, f"{w_frame:.2f} mm / {thin_f:.2f} mm²"),
        ("살 두께: 랙 테·귀(이 빼고)", RIM >= 2.0 and thin_r < 0.5 and tab_gap >= 0, f"테 {RIM:.1f} mm, 얇은 곳 {thin_r:.2f} mm²"),
    ]
