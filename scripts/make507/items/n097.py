# 097 홈이 파인 하트 캠 — 원판 앞면의 하트 모양 홈이 핀을 양쪽에서 잡아, 미끄럼 틀이 같은 빠르기로 오간다(스프링 없음).
# 설계표: docs/mm507-sheets/097.md (홈 가운데 선 r = r0 + L·|φ|/π, 두 벽은 그 선을 롤러 반지름+틈만큼 안팎으로 옮긴 것)
import math

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 97
NAME = "홈이 파인 하트 캠"

R_DISC = 32.0       # 원판 반지름
R0, LIFT = 8.5, 18.0   # 홈 가운데 선: 눈(가장 짧은 곳) 반지름, 오감 거리
PIN_R = 2.4         # 레고 핀 반지름(홈 속에 들어가는 쪽)
GW = 2.65           # 홈 반폭(핀과 틈 0.25)
FLOOR = 2.0         # 홈 바닥 두께
DEPTH = 8.6         # 홈 깊이(핀이 8 mm 나온다 → 끝과 바닥 사이 0.6)
TH = FLOOR + DEPTH  # 원판 두께 10.6
BUSH_R = 3.6

# ── 책상에 눕혀 놓은 자리(틀 좌표 mm: x 오른쪽, y 뒤, z 위, 책상 z 0) ──
# 층(아래 → 위): 7칸 빔 A·B(z 0~8) → 11칸 안내 빔·5×7 틀(8~16) → 5칸 빔(16~24, 틀 왼변 위) → 원판(24~34.6, 홈이 아래) → 부시 → 12이 기어.
# 5×7 틀의 짧은 변(왼변) 2·3·4번은 옆으로 뚫린 구멍이라 위로 핀을 못 꽂는다(holes.py). 그래서 5칸 빔을 왼변 위에 얹어
# 빔 1번·5번을 틀 왼변 1번·5번(모서리, 위아래로 뚫린 구멍)에 핀으로 달고, 빔 3번 구멍(= 왼변 가운데 바로 위)에 따라가는 핀을 꽂는다.
Z_AB, Z_FR, Z_B5 = 0.0, 8.0, 16.0      # 각 층 밑면
Z_DISC = 24.0                          # 원판 밑면(홈이 열린 면)
Z_BUSH2 = Z_DISC + TH                  # 원판 위 부시 밑면
Z_GEAR = Z_BUSH2 + 8.0                 # 12이 기어 밑면
AX7 = (Z_AB, Z_AB + 56.0)              # 7칸 축(A 밑면 ~ 위 끝)
A_X, B_X = 0.0, 40.0                   # 7칸 빔 A·B (y −24 ~ 24, 4번 구멍 = 원판 축)
GUIDE_Y = (-24.0, 24.0)                # 11칸 안내 빔(x −40 ~ 40)
PSI_FIG = 90.0                         # 단계 그림 자세(원판 돌림 각) — 핀이 가운데쯤


def r_of(phi_deg):
    """홈 가운데 선 반지름(φ: 원판 로컬 각, 눈이 0°)"""
    a = abs((phi_deg + 180.0) % 360.0 - 180.0)
    return R0 + LIFT * a / 180.0


def centerline():
    pts = [(r_of(a) * math.cos(math.radians(a)), r_of(a) * math.sin(math.radians(a))) for a in np.linspace(0, 360, 1441)[:-1]]
    return pts


def groove():
    from shapely.geometry import LinearRing
    return LinearRing(centerline()).buffer(GW, 32)


def disc_plan():
    return Point(0, 0).buffer(R_DISC, 180)


def groove_layer():
    """홈이 파인 층(바닥 위): 원판 − 홈 − 십자 구멍"""
    return disc_plan().difference(groove()).difference(P.cross_hole())


def _make():
    return CM.layers([(disc_plan().difference(P.cross_hole()), 0, FLOOR), (groove_layer(), FLOOR, TH)])


PARTS = [dict(file="097-grooved-heart-cam.stl", label="홈 파인 하트 캠", count=1, make=_make, probe=None)]

GUIDE = dict(
    principle="원판의 하트 모양 홈이 핀을 안쪽 벽과 바깥 벽으로 함께 잡아요. 원판을 고르게 돌리면 틀이 같은 빠르기로 나갔다 같은 빠르기로 돌아와요. 밀기도 당기기도 홈이 해서 스프링이 필요 없어요.",
    lego=[("beam7", 2, "바닥 받침 A·B"), ("beam11", 2, "안내 빔"), ("frame5x7", 1, "미끄럼 틀"), ("beam5", 1, "핀 받침(틀 왼변 위)"),
          ("pin", 7), ("axle7", 1), ("bush", 3), ("gear12", 1, "손잡이")],
    steps=[
        "7칸 빔(하늘색) 두 개를 책상에 눕혀 앞뒤로 길게 놓고, 5칸(40 mm) 떨어지게 해요. 왼쪽 빔을 A, 오른쪽 빔을 B 라고 해요(구멍은 앞쪽부터 1~7번).",
        "11칸 빔(자홍) 두 개를 A·B 위에 가로로 얹어요. 뒤 빔은 6번 구멍을 A 의 7번, 11번 구멍을 B 의 7번에 핀(검정)으로, 앞 빔은 6번을 A 의 1번, 11번을 B 의 1번에 핀으로 달아요. 이 두 빔이 안내 빔이에요.",
        "5×7 틀(검정)을 긴 변이 가로가 되게 두 안내 빔 사이에 눕혀 끼워요. 틀이 왼쪽·오른쪽으로만 미끄러지는지 봐요. "
        "틀 왼변 가운데 구멍은 옆으로 뚫려 있어 위로 핀을 못 꽂아요. 그래서 5칸 빔(자홍)을 왼변 위에 앞뒤로 얹어 1번·5번 구멍을 틀 왼변 1번·5번(모서리)에 핀으로 달고, "
        "빔 가운데 3번 구멍에 핀(검정)을 위로 반 나오게 꽂아요.",
        "7칸 축(노랑)을 A 의 4번 구멍에 아래에서 꽂고 부시(연회색) 두 개를 끼워요(틀 안 빈칸과 5칸 빔 높이). 원판을 홈이 아래(틀 쪽)를 보게 축에 끼우면서 5칸 빔의 핀을 홈에 넣어요.",
        "위에 부시와 12이 기어(검정)를 끼워 손잡이로 써요. 손잡이를 한쪽으로 고르게 돌리면서 틀이 오가는 것을 봐요.",
    ],
    ask=["원판을 반 바퀴 돌릴 때 틀은 얼마나 움직일까요? 나머지 반 바퀴에는요?",
         "096 하트 캠은 지레를 스프링이나 무게로 눌러야 했어요. 이 원판은 왜 누르지 않아도 틀이 돌아올까요?"],
    note="홈이 위로 오게(바닥이 프린터 바닥에) 눕혀 뽑아요. 지지대가 필요 없어요. 끼울 때는 뒤집어서 홈이 아래(틀 쪽)를 보게 해요.",
    simplify=["책 그림의 롤러 대신 레고 핀이 홈 속을 미끄러져요(구르지 않아 조금 뻑뻑할 수 있어요).",
              "책 그림의 둥근 막대와 안내 대신, 레고 틀이 두 빔 사이에서 미끄러져요. 하는 일은 같아요.",
              "틀 왼변 가운데 구멍은 옆으로 뚫려 있어서, 따라가는 핀은 틀 위에 덧댄 5칸 빔의 가운데 구멍에 꽂아요. 그래서 원판이 한 층 위에 있어요."],
)


def _pin_x(psi):
    """원판이 ψ(도, 반시계) 돌았을 때 핀 중심 x(핀은 축 왼쪽 가로선 위)"""
    return -r_of(180.0 - psi)


def _scene(f, psi, title):
    """위에서 본 조립(원판은 반투명, 밑 받침 빔은 점선)"""
    xp = _pin_x(psi)
    for xb in (0, 40):
        g, pts = beam(7, xb, -24, 90)
        f.lego(g, "beam7", 0.45, 0.9, dash="4 2")
    for yg in (-24, 24):
        g, pts = beam(11, -40, yg)
        f.lego(g, "beam11", 0.95)
        if yg == 24:
            hole_numbers(f, pts, dy=6.2)
    fr, bot, left, right, top = frame(7, 5, xp, -16)
    f.lego(fr, "frame5x7", 0.95)
    g5, _ = beam(5, xp, -16, 90)
    f.lego(g5, "beam5", 0.95)
    for yy in (-16, 16):
        f.pin(xp, yy)
    f.pin(xp, 0)
    f.lego(Point(0, 0).buffer(BUSH_R, 32), "bush", 1.0, 0.8)
    disc = rot(groove_layer(), psi)
    f.path(rot(disc_plan(), psi), LC.PRINT_FILL, "none", 0, 0.18)
    f.printed(disc, 0.4)
    f.path(rot(LineString(centerline() + [centerline()[0]]).buffer(0.25), psi), C["red"], "none", 0, 0.7)
    f.axle(0, 0, psi, key="axle6")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 47, title, "t", px=True)


def draw():
    out = []
    # ── 부품 그림 ──
    f = Fig(780, 470)
    f.text(20, 32, "097 홈 파인 하트 캠 — 1개 뽑기(두께 10.6, 홈 깊이 8.6)", "h", "start", px=True)
    f.at(200, 205, 3.6)
    f.printed(disc_plan().difference(P.cross_hole()), 0.35)
    f.printed(groove_layer())
    f.polyline(centerline(), C["red"], 0.9, dash="4 3", close=True)
    cross_mark(f, 0, 0)
    f.label(R0 + GW, 0, 34, 8, f"눈(반지름 {R0})", "start")
    f.label(-(R0 + LIFT), 0, -44, 30, f"뾰족한 끝({R0 + LIFT:.1f})", "start")
    f.label(0, r_of(90) + GW, 20, 40, f"홈 폭 {2 * GW:.1f}(핀 Ø4.8)", "start")
    f.line(-R_DISC, -2, -R_DISC, -R_DISC - 4, "lead")
    f.line(R_DISC, -2, R_DISC, -R_DISC - 4, "lead")
    f.dimension(-R_DISC, -R_DISC - 3, R_DISC, -R_DISC - 3, f"지름 {2 * R_DISC:.0f}", (0, 15))
    # 자른 모습
    f.at(610, 180, 3.0)
    rt = R0 + LIFT
    sec = box(-R_DISC, 0, R_DISC, TH).difference(box(-rt - GW, FLOOR, -rt + GW, TH + 1)).difference(box(R0 - GW, FLOOR, R0 + GW, TH + 1))
    sec = sec.difference(box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, TH + 1))
    f.printed(sec)
    f.text(0, TH + 5, "가운데로 자른 모습(가로: 왼쪽 끝 ↔ 눈)", "s")
    f.dimension(R_DISC + 3, 0, R_DISC + 3, FLOOR, "2", (10, 4))
    f.dimension(R_DISC + 3, FLOOR, R_DISC + 3, TH, f"{DEPTH}", (16, 4))
    f.text(-R_DISC - 2, FLOOR / 2 - 1, "바닥", "s", "end")
    f.text(-R_DISC - 2, FLOOR + 4, "홈 벽", "s", "end")
    notes(f, 370, ["홈 가운데 선(빨간 점선): 반지름이 눈 8.5 mm 에서 뾰족한 끝 26.5 mm 까지 반 바퀴 동안 고르게 늘고,",
                   "나머지 반 바퀴에 고르게 준다. 핀 중심이 이 선을 따라가므로 틀은 18 mm 를 같은 빠르기로 오간다.",
                   "홈 벽은 가운데 선을 2.65 mm 씩 안팎으로 옮긴 것(핀 지름 4.8 + 틈 0.25×2).",
                   "가운데 섬(십자 구멍 둘레)과 바깥 테는 바닥판으로 이어져 한 조각이다.",
                   "뽑기: 바닥판이 프린터 바닥, 홈이 위. 끼울 때는 뒤집어 홈이 틀(핀) 쪽을 보게 한다."], x=20)
    out.append(f.save("097-parts.svg", "097 홈 파인 하트 캠 부품 그림"))

    # ── 조립 그림 ──
    f = Fig(820, 560)
    f.text(20, 32, "097 조립 — 위에서 본 모습(책상에 눕힘, 원판은 비쳐 보이게, 밑 받침 빔은 점선)", "h", "start", px=True)
    f.at(215, 215, 3.4)
    _scene(f, 180, "핀이 눈에: 틀이 가장 오른쪽")
    hole_tag(f, -40, 24, "1", dy=6.2)
    f.label(0, -24, -14, -44, "A: 7칸 빔(밑) 1·4·7번", "end")
    f.label(-38, 24, -44, 40, "11칸 안내 빔(자홍)", "start")
    f.at(600, 215, 3.4)
    _scene(f, 0, "핀이 뾰족한 끝에: 가장 왼쪽")
    f.label(40, -24, 46, -44, "B: 7칸 빔(밑) 1·7번", "end")
    f.label(_pin_x(0), 0, -50, 30, "5칸 빔 3번 구멍의 핀(홈 속)", "start")
    f.line(_pin_x(0), -36, _pin_x(180), -36, "arr", True, True)
    f.text(-17, -41.5, "핀이 18 mm 를 같은 빠르기로 오감", "s")
    y = notes(f, 400, [
        "층(아래 → 위): 7칸 빔 A·B → 11칸 안내 빔·5×7 틀·부시 → 5칸 빔(틀 왼변 위)·부시 → 원판(홈이 아래) → 부시 → 12이 기어. 축은 7칸 축(노랑).",
        "뒤 안내 빔: 6번 구멍 → A 의 7번, 11번 구멍 → B 의 7번.  앞 안내 빔: 6번 → A 의 1번, 11번 → B 의 1번. 5칸 빔 1·5번 → 틀 왼변 1·5번(모두 핀).",
        "원판 축은 A 의 4번 구멍(가운데). 틀은 안내 빔 사이에서 위아래 틈 0.8 mm 로 가로로만 미끄러진다.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "홈 파인 하트 캠", "1개", groove_layer())])
    out.append(f.save("097-assembly.svg", "097 홈 파인 하트 캠 조립 그림"))
    return out


# ═════════════ 조립 자리(책상에 눕힌 자세) — 겹침 검사와 단계 그림이 같이 쓴다 ═════════════
def frame_at(psi=PSI_FIG):
    """원판이 psi 돌았을 때의 틀(holes.Frame): 왼변 가운데(3번) = 핀 자리 (x, 0), 7구멍 긴 변이 x"""
    return H.Frame("frame5x7", at=(_pin_x(psi), 16.0, Z_FR + H.THICK / 2), i="-y", j="+x")


def disc_at(psi=PSI_FIG):
    """원판: 뽑는 자세(바닥 z 0, 홈이 위)를 뒤집어 홈이 아래, 밑면 Z_DISC, psi 만큼 반시계(위에서 봄)로 돌림.
    홈 가운데 선은 x 축에 대해 대칭(r 이 |φ| 로만 정해짐)이라 뒤집어도 위에서 본 홈은 rot(groove(), psi) 와 같다."""
    return _make().transform(CM.mat([[1, 0, 0], [0, -1, 0], [0, 0, -1]], (0, 0, Z_DISC + TH))).rotate((0, 0, psi))


def inserts(psi=PSI_FIG):
    xp = _pin_x(psi)
    return [("5칸 빔 앞 핀(왼변 1번)", (xp, -16.0), "z"), ("5칸 빔 뒤 핀(왼변 5번)", (xp, 16.0), "z")]


def _beam_solid(p0, p1, z0):
    """눕힌 곧은 빔(구멍 축 z, 두께 8) — 구멍 r 2.45"""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    n = int(round(np.linalg.norm(p1 - p0) / STUD)) + 1
    g = LineString([tuple(p0), tuple(p1)]).buffer(3.6, 32)
    g = g.difference(unary_union([Point(*(p0 + (p1 - p0) * k / (n - 1))).buffer(2.45, 32) for k in range(n)]))
    return CM.prism(g, z0, z0 + H.THICK)


def lego_solids(psi=PSI_FIG):
    xp = _pin_x(psi)
    out = [("7칸 빔 A", _beam_solid((A_X, -24), (A_X, 24), Z_AB)), ("7칸 빔 B", _beam_solid((B_X, -24), (B_X, 24), Z_AB))]
    for y in GUIDE_Y:
        out.append((f"안내 빔 y{y:.0f}", _beam_solid((-40, y), (40, y), Z_FR)))
        for x in (A_X, B_X):
            out.append((f"안내 핀 ({x:.0f},{y:.0f})", S.axle((x, y, Z_AB), (x, y, Z_FR + H.THICK))))
    out.append(("5×7 틀", S.frame(frame_at(psi))))
    out.append(("5칸 빔", _beam_solid((xp, -16), (xp, 16), Z_B5)))
    for y in (-16.0, 16.0):
        out.append((f"5칸 빔 핀 y{y:.0f}", S.axle((xp, y, Z_FR), (xp, y, Z_B5 + H.THICK))))
    out.append(("따라가는 핀", S.axle((xp, 0, Z_B5), (xp, 0, Z_B5 + 16.0))))
    out.append(("7칸 축", S.axle((0, 0, AX7[0]), (0, 0, AX7[1]))))
    for z0 in (Z_FR, Z_B5, Z_BUSH2):
        out.append((f"부시 z{z0:.0f}", S.tube((0, 0, z0), (0, 0, z0 + 8.0), BUSH_R)))
    out.append(("12이 기어", S.tube((0, 0, Z_GEAR), (0, 0, Z_GEAR + 8.0), 6.5)))
    return out


def overlaps(psi):
    sol = lego_solids(psi) + [("하트 캠 원판", disc_at(psi))]
    allowed = {("7칸 축", "하트 캠 원판")}
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            (a, ma), (b, mb) = sol[i], sol[j]
            if (a, b) in allowed or (b, a) in allowed:
                continue
            v, hit = S.overlap(ma, mb)
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}~{b} {v:.1f}")
    return bad, worst


def check():
    gr = groove()
    rows = []
    worst_in, play_lo, play_hi, dev = 0.0, 9e9, 0.0, 0.0
    for psi in range(0, 360, 2):
        g = rot(gr, psi)
        x = _pin_x(psi)
        pin = Point(x, 0).buffer(PIN_R, 32)
        worst_in = max(worst_in, pin.difference(g).area)
        # 핀을 가로로 밀어 홈 벽에 닿을 때까지(헐거움)
        a = b = 0.0
        for sgn in (1, -1):
            l_, h_ = 0.0, 1.5
            for _ in range(24):
                m = (l_ + h_) / 2
                if Point(x + sgn * m, 0).buffer(PIN_R, 32).difference(g).area > 1e-5:
                    h_ = m
                else:
                    l_ = m
            if sgn == 1:
                a = l_
            else:
                b = l_
        play_lo, play_hi = min(play_lo, a + b), max(play_hi, a + b)
        dev = max(dev, abs((a - b) / 2))
    xs = [_pin_x(p) for p in range(0, 181, 10)]
    steps = [abs(xs[i] - xs[i + 1]) for i in range(len(xs) - 1)]
    gl = groove_layer()
    island = min(polys(gl), key=lambda p: p.distance(Point(0, 0)))
    wall = min_wall(island)
    rim = R_DISC - (R0 + LIFT) - GW
    clear_ax = min(R0 - 3.6, 44.4 - (R0 + LIFT)) - 2.56
    ov = {p: overlaps(p) for p in (0.0, PSI_FIG, 180.0)}
    ov_bad = [f"{p:.0f}°: " + "; ".join(b) for p, (b, w) in ov.items() if b]
    pin_tip = Z_B5 + 16.0
    rows += [
        frame_at().check_row(inserts()),
        ("부품끼리 겹치지 않음(원판 0°·90°·180°, 입체)", not ov_bad, "; ".join(ov_bad) or f"겹친 부피 최대 {max(w for b, w in ov.values()):.2f} mm³"),
        ("핀 끝 ~ 홈 바닥 / 7칸 축이 12이 기어 위까지", Z_DISC + DEPTH - pin_tip >= 0.4 and AX7[1] >= Z_GEAR + 8.0,
         f"{Z_DISC + DEPTH - pin_tip:.1f} mm / 축 끝 z {AX7[1]:.0f} ≥ 기어 윗면 {Z_GEAR + 8.0:.1f}"),
        ("5칸 빔과 축 부시 사이(가장 가까울 때)", R0 - 3.6 - BUSH_R >= 0.5, f"{R0 - 3.6 - BUSH_R:.2f} mm"),
        ("핀이 늘 홈 안에 있음(한 바퀴, 2° 마다)", worst_in < 1e-4, f"홈 밖으로 나간 넓이 최대 {worst_in:.5f} mm²"),
        ("가로 헐거움(0.2~1.0 mm)", 0.2 <= play_lo and play_hi <= 1.0, f"{play_lo:.2f}~{play_hi:.2f} mm"),
        ("핀이 홈 가운데 선을 따라감(꺾이는 눈·끝 빼면 0)", dev < 0.3, f"가운데에서 벗어남 최대 {dev:.3f} mm"),
        ("같은 빠르기(10° 마다 움직인 거리)", max(steps) - min(steps) < 1e-6, f"{steps[0]:.2f} mm / 10°, 오감 {LIFT:.0f} mm"),
        ("살 두께: 가운데 섬의 십자 구멍 둘레", wall >= 2.0, f"{wall:.2f} mm"),
        ("살 두께: 바깥 테", rim >= 2.0, f"{rim:.2f} mm"),
        ("홈 바닥 두께 / 핀 끝~바닥", FLOOR >= 2.0 and DEPTH - 8.0 >= 0.4, f"{FLOOR} mm / {DEPTH - 8.0:.1f} mm"),
        ("틀 안 빈칸에서 축과의 틈", clear_ax >= 0.5, f"{clear_ax:.2f} mm"),
        ("부시와 틀 왼변 사이(가장 가까울 때)", R0 - 3.6 - BUSH_R >= 0.5, f"{R0 - 3.6 - BUSH_R:.2f} mm"),
    ]
    return rows
