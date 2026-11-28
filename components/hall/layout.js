// 世界座標（米）。大廳在北邊（z 負方向），海濱長廊在南邊（z 正方向）。y = 向上。
export const HALL = { W: 16, H: 8.5, Z_FRONT: 14, Z_END: -48 };
export const DOOR = { w: 5, h: 3.8 };
export const ELEVATOR = { x: -7.9, z: 6, w: 2.6, h: 3.3 };
export const SPAWN = { x: -5.4, z: 6.0 };
export const FLOOR_GAP = 5;                         // 每層樓離地高度（影響窗外景觀）

// ---- 貼牆格仔展示牆（追思牆）----
// 一塊板 = 4 列 × 3 行 = 12 格，每格 1 隻毛孩；每層 10 塊板（左右牆各 5 塊）= 120 位。
// 單格內部 0.80 闊 × 0.50 高 × 0.35 深；整塊板含底座約 1.88 m 高（頂行中心約 1.6 m = 平視高度）。
// 局部編號 i：板 p = floor(i/12)（p 偶數＝左牆、奇數＝右牆，row = p>>1 由入口向內），格 j = i%12：行 = floor(j/4)（0＝頂）、列 = j%4（0＝觀看者左邊）
export const WALL_X = 7.75;                          // 板中心離中線嘅距離（牆內面在 ±8）
export const CASE = {
  cols: 4, rows: 3, w: 0.80, h: 0.61, d: 0.35,       // 單格內部尺寸（第六輪：加高）
  pw: 0.83, ph: 0.64,                                // 格距（含 0.03 間隔木板）
  y0: 0.30,                                          // 底座高度
};
export const PANEL_W = CASE.cols * CASE.pw + 0.03;   // 3.35 m（格仔陣列）
export const CASE_TOP = CASE.y0 + CASE.rows * CASE.ph + 0.04;   // 1.88 m
export const D_CASE = CASE.d;
export const DECK_TOP = CASE.y0 + CASE.rows * CASE.ph + 0.115;   // 櫃頂平台頂面（放蠟燭）≈ 2.34 m
export const BACK = -(8 - WALL_X) + 0.012;           // 背板喺局部座標嘅位置（離牆 1.2 cm，避免共面）
export const PANEL_ROWS = 5, K_PITCH = 4.6, K_Z0 = -4.1;   // 板中心剛好喺兩條黃銅壁柱（每 4.6 m 一條，z = 12 − 4.6k）中間，唔會同壁柱相撞
export const PER_PANEL = CASE.cols * CASE.rows;       // 12
export const NPANELS = 2 * PANEL_ROWS;                // 10
export const PER_FLOOR = NPANELS * PER_PANEL;         // 120
export function panelPlacement(p) {
  const left = (p & 1) === 0, row = p >> 1, x = left ? -WALL_X : WALL_X, z = K_Z0 - (row + (left ? 0 : 1)) * K_PITCH;   // 右牆由玻璃窗盡頭（z=-3.5）之後先開始排，唔遮住玻璃
  return { p, row, left, x, z, rotY: left ? Math.PI / 2 : -Math.PI / 2, nx: left ? 1 : -1 };     // 正面朝向中央走廊
}
export const PANELS = Array.from({ length: NPANELS }, (_, p) => panelPlacement(p));
export function kioskPlacement(local) {
  const p = Math.floor(local / PER_PANEL), j = local % PER_PANEL, row = Math.floor(j / CASE.cols), col = j % CASE.cols, P = PANELS[p];
  const ox = (col - (CASE.cols - 1) / 2) * CASE.pw, c = Math.cos(P.rotY), s = Math.sin(P.rotY);
  const y = CASE.y0 + (CASE.rows - 1 - row) * CASE.ph;               // 該格底部離地
  return { ...P, x: P.x + ox * c, z: P.z - ox * s, px: P.x, pz: P.z, col, row, tier: row, y, cy: y + CASE.h / 2 };
}
export const PLACEMENTS = Array.from({ length: PER_FLOOR }, (_, i) => kioskPlacement(i));

// ---- 中央走廊家具：悼念長凳、銅製燭台／獻花台、吊掛式主殿通告板 ----
export const STATION_Z = [-10, -20, -30, -40];          // 獻花點燈台（正中心，紅地毯上）
export const STAND_Z = [-5, -15, -25, -35];             // 銅製落地燭台（地毯兩旁）
export const STAND_X = 1.95;
export const BENCH_X = 3.1;
// 梳化：矮身圓角暖色布面（第十一輪取代長櫈）。走廊兩側各 3 張（面向中央走廊，中間通道保持暢通）＋尾段休息角 2 張
export const BENCH_Z = [-10, -20, -30];
export const SOFAS = [
  ...BENCH_Z.flatMap((z) => [{ x: -BENCH_X, z, rotY: Math.PI / 2 }, { x: BENCH_X, z, rotY: -Math.PI / 2 }]),
  { x: 5.2, z: -35.6, rotY: Math.PI }, { x: 5.2, z: -39.4, rotY: 0 },          // 尾段休息角（右側）：兩張梳化相對
];
export const BENCHES = SOFAS;
export const TABLES = [...BENCH_Z.flatMap((z) => [{ x: -BENCH_X - 0.1, z: z + 1.75 }, { x: BENCH_X + 0.1, z: z + 1.75 }]), { x: 5.2, z: -37.5 }];
export const REST = { x: 5.2, z: -37.5 };                                         // 休息角中心（右側）
export const WISHTREE = { x: -5.3, z: -38.5 };                                    // 思念樹（左側，避開盡頭玻璃同今日紀念畫架）
export const STANDS = STAND_Z.flatMap((z) => [{ x: -STAND_X, z }, { x: STAND_X, z }]);
// ── 1F 大廳三樣物件（方向：由入口行入大廳、面向紅地氈盡頭；右手＝+x、左手＝-x、前方＝-z）。位置／大小只改呢度 ──
export const BOARD = { x: 3.8, y: 0.7, z: 1.2, w: 1.1, h: 1.3, rotY: -Math.PI / 4 }; // 通告板：位置不變，從原方向向左轉 90 度
export const DESK = { x: 5.0, z: 5.25, rotY: -Math.PI / 2 };                    // 服務台：移至入口後右側玻璃窗中段，離右側玻璃約 3 m（與入口右側第一堆蠟燭相同距離），面向大廳
export const TODAY = { x: 0, z: -42.8, rotY: 0, scale: 2 };                      // 今日思念：大廳盡頭落地玻璃前方中央，面向入口；按參考截圖還原，scale＝放大倍數
export const CARPET_END = HALL.Z_END + 4.0;                                      // 紅地氈盡頭（唔再跟畫架）
export const DESK_HINT_DIST = 4.5;                                               // 「撳一下了解更多」出現距離（約 3 個身位）

// ---- 島嶼 ----
export const ISLAND = { x0: -82, x1: 82, z0: -60, z1: 98 };
export const PROM = { z0: 84, z1: 92, x0: -72, x1: 72 };            // 海濱長廊木板道
export const PATH_W = 7;                                           // 主木板道寬度
export const CHAPEL = { x0: -53, x1: -35, z0: 38, z1: 50, h: 7, ridge: 12.2, doorZ0: 41.5, doorZ1: 46.5 };
export const TEMPLE = { x0: 35, x1: 53, z0: 36, z1: 52, doorZ0: 42, doorZ1: 46 };
export const ROCKET = { x: 26, z: 66, r: 6.5 };
export const INCENSE = { x: 30, z: 44 };
// 市集：一字排開，全部在海濱長廊北側，面向南（海）；玩家沿長廊行一次就睇晒
// 攤位正面（local +z）轉向北面＝玩家由主路走落嚟嗰邊；玩家沿 LANE_Z 行過，背後係大海
export const MARKET_Z = 89.2;
export const LANE_Z = 86.1;
// R50：戶外市集 4 個小攤檔，排成微彎小街（中間低、兩端微向後），面向 -z（玩家沿 LANE_Z 行過）
const stallAt = (x) => ({ x, z: +(MARKET_Z - 0.8 + 0.012 * x * x).toFixed(3), rot: +(Math.PI + 0.045 * x).toFixed(4) });
export const STALLS = [
  { id: 'watercolor', ...stallAt(-4.5), special: false, color: '#f4a6c0', title: '水彩畫像', line: '把毛孩畫成柔和嘅水彩小畫，掛起來就係窗邊一抹溫柔。' },
  { id: 'felt',       ...stallAt(-1.5), special: false, color: '#9fdcc0', title: '羊毛氈公仔', line: '用羊毛氈手作毛孩模樣，軟綿綿、摸落暖暖地。' },
  { id: 'figure',     ...stallAt(1.5),  special: false, color: '#f6e08e', title: '3D 手辦', line: '按毛孩相片做成小小立體手辦，企喺底座上陪住你。' },
  { id: 'album',      ...stallAt(4.5),  special: false, color: '#a9d2f2', title: '紀念相冊', line: '將最愛嘅相片裝成一本實體相冊，慢慢翻、慢慢想。' },
];
// 攤檔之間嘅小燈柱／小盆栽（x 座標，沿同一條弧線）
export const STALL_FIXTURES = [{ k: 'lamp', x: -6.3 }, { k: 'pot', x: -3 }, { k: 'lamp', x: 0 }, { k: 'pot', x: 3 }, { k: 'lamp', x: 6.3 }].map((f) => ({ ...f, z: +(MARKET_Z - 0.8 + 0.012 * f.x * f.x - 0.25).toFixed(3) }));
export const GATE = { x: 0, z: 14 };
// ---- 門口佈置 ----
export const ENTRY_TREES = [{ x: -6.7, z: 12.6 }, { x: 6.7, z: 12.6 }];
export const ENTRY_CANDLES = [{ x: -5.0, z: 13.1 }, { x: 5.0, z: 13.1 }, { x: -7.3, z: 9.9 }, { x: 7.3, z: 9.9 }];
// 局部（板／台）座標 → 世界座標
export const rotLocal = (cx, cz, rotY, lx, lz) => [cx + lx * Math.cos(rotY) + lz * Math.sin(rotY), cz - lx * Math.sin(rotY) + lz * Math.cos(rotY)];

// ---- 碰撞：AABB 牆 + 圓形障礙 ----
const box = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });
export function islandColliders(floor) {
  const t = 0.35, H = HALL, hw = H.W / 2, dw = DOOR.w / 2;
  const boxes = [
    box(-hw - t, -hw, H.Z_END - t, H.Z_FRONT + t), box(hw, hw + t, H.Z_END - t, H.Z_FRONT + t),
    box(-hw, hw, H.Z_END - t, H.Z_END),
    box(-hw, -dw, H.Z_FRONT, H.Z_FRONT + t), box(dw, hw, H.Z_FRONT, H.Z_FRONT + t),
    // 禮拜堂
    box(CHAPEL.x0 - t, CHAPEL.x1 + t, CHAPEL.z0 - t, CHAPEL.z0), box(CHAPEL.x0 - t, CHAPEL.x1 + t, CHAPEL.z1, CHAPEL.z1 + t),
    box(CHAPEL.x0 - t, CHAPEL.x0, CHAPEL.z0, CHAPEL.z1),
    box(CHAPEL.x1, CHAPEL.x1 + t, CHAPEL.z0, CHAPEL.doorZ0), box(CHAPEL.x1, CHAPEL.x1 + t, CHAPEL.doorZ1, CHAPEL.z1),
    // 廟宇
    box(TEMPLE.x0 - t, TEMPLE.x1 + t, TEMPLE.z0 - t, TEMPLE.z0), box(TEMPLE.x0 - t, TEMPLE.x1 + t, TEMPLE.z1, TEMPLE.z1 + t),
    box(TEMPLE.x1, TEMPLE.x1 + t, TEMPLE.z0, TEMPLE.z1),
    box(TEMPLE.x0 - t, TEMPLE.x0, TEMPLE.z0, TEMPLE.doorZ0), box(TEMPLE.x0 - t, TEMPLE.x0, TEMPLE.doorZ1, TEMPLE.z1),
  ];
  if (floor > 0) boxes.push(box(-dw, dw, H.Z_FRONT, H.Z_FRONT + t));          // 上層沒有出口
  // R51：主館門口花槽／長櫈
  boxes.push(box(-7.9, -4.0, HALL.Z_FRONT + 0.4, HALL.Z_FRONT + 1.0), box(4.0, 7.9, HALL.Z_FRONT + 0.4, HALL.Z_FRONT + 1.0), box(5.2, 7.2, HALL.Z_FRONT + 1.7, HALL.Z_FRONT + 2.3));
  for (const s of STALLS) {
    const w = 1.1, d = 0.6;                                                          // 攤位（闊約 2.2、深 1.2；微轉角度取外接框）
    boxes.push(box(s.x - w - 0.2, s.x + w + 0.2, s.z - d - 0.2, s.z + d + 0.2));
  }
  for (const b of SOFAS) { const side = Math.abs(Math.sin(b.rotY)) > 0.5; boxes.push(side ? box(b.x - 0.5, b.x + 0.5, b.z - 1.0, b.z + 1.0) : box(b.x - 1.0, b.x + 1.0, b.z - 0.5, b.z + 0.5)); }
  const circles = [
    ...STANDS.map((p) => ({ x: p.x, z: p.z, r: 0.38 })), ...TABLES.map((t) => ({ x: t.x, z: t.z, r: 0.42 })), { x: WISHTREE.x, z: WISHTREE.z, r: 0.9 },
    ...ENTRY_TREES.map((t) => ({ x: t.x, z: t.z, r: 0.55 })), ...ENTRY_CANDLES.map((c) => ({ x: c.x, z: c.z, r: 0.5 })),
    { x: -3.4, z: HALL.Z_FRONT + 1.7, r: 0.5 }, { x: 3.4, z: HALL.Z_FRONT + 1.7, r: 0.5 }, { x: -4.5, z: HALL.Z_FRONT + 2.7, r: 0.2 }, { x: 4.5, z: HALL.Z_FRONT + 2.7, r: 0.2 },
    { x: INCENSE.x, z: INCENSE.z, r: 1.1 }, { x: ROCKET.x, z: ROCKET.z, r: 1.7 },
  ];
  if (floor === 0) { const c = Math.abs(Math.cos(DESK.rotY)), n = Math.abs(Math.sin(DESK.rotY)); boxes.push(box(DESK.x - (1.1 * n + 0.5 * c), DESK.x + (1.1 * n + 0.5 * c), DESK.z - (1.1 * c + 0.5 * n), DESK.z + (1.1 * c + 0.5 * n))); }   // 1F 服務台
  boxes.push(box(BOARD.x - 0.8, BOARD.x + 0.8, BOARD.z - 0.8, BOARD.z + 0.8));   // 通告板（放大 1.5 倍）
  boxes.push(box(TODAY.x - 1.5 * TODAY.scale, TODAY.x + 1.5 * TODAY.scale, TODAY.z - 0.55 * TODAY.scale, TODAY.z + 1.1 * TODAY.scale));   // 今日紀念畫架
  PANELS.forEach((c) => boxes.push(box(c.left ? -8 : 7.6, c.left ? -7.6 : 8, c.z - PANEL_W / 2 - 0.05, c.z + PANEL_W / 2 + 0.05)));   // 貼牆櫃
  return { boxes, circles, bounds: { x0: ISLAND.x0 + 2, x1: ISLAND.x1 - 2, z0: H.Z_END + 0.8, z1: PROM.z1 + 0.6 } };
}
// 哪個區域
export function zoneAt(x, z) {
  const H = HALL;
  if (x > -H.W / 2 && x < H.W / 2 && z > H.Z_END && z < H.Z_FRONT) return 'hall';
  if (x > CHAPEL.x0 && x < CHAPEL.x1 && z > CHAPEL.z0 && z < CHAPEL.z1) return 'chapel';
  if (x > TEMPLE.x0 && x < TEMPLE.x1 && z > TEMPLE.z0 && z < TEMPLE.z1) return 'temple';
  if (z > PROM.z0 - 1) return 'promenade';
  return 'outdoor';
}
// 傳送點
// 教堂／廟宇正中嘅「供奉相架」（顯示訪客揀咗嘅毛孩）
export const SHRINE_STANDS = {
  chapel: { x: CHAPEL.x0 + 1.85, z: (CHAPEL.z0 + CHAPEL.z1) / 2, rotY: Math.PI / 2, y: 1.045 - 0.414, bare: true },   // 直接放喺祭壇台面（神父後面）
  temple: { x: TEMPLE.x1 - 2.7, z: (TEMPLE.z0 + TEMPLE.z1) / 2 + 1.9, rotY: -Math.PI / 2, y: 1.26 - 0.414, bare: true },
};
export const TELEPORTS = {
  hall:     { x: SPAWN.x, z: SPAWN.z, label: '🏛 紀念大廳' },
  promenade:{ x: 0, z: 80, label: '🌊 海濱長廊' },
  chapel:   { x: -41, z: 44, label: '⛪ 禮拜堂' },
  temple:   { x: 41, z: 44, label: '🏯 廟宇' },
  market:   { x: 0, z: LANE_Z, label: '🛍 市集長廊' },
  rocket:   { x: ROCKET.x - 8, z: ROCKET.z + 4, label: '🚀 火箭站' },
};
