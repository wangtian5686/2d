// ============================================
// 幻境征途 · 关卡生成
// ============================================
import type { Chest, Portal, Room, Vec2, ZoneState } from "./types";
import { ZONES } from "./data";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateZone(zoneId: string, level: number): ZoneState {
  const zone = ZONES[zoneId];
  const rand = mulberry32(
    Math.floor(Math.random() * 1e9) + zoneId.length * 1000 + level * 31,
  );
  const W = 2400;
  const H = 1800;
  const walls = new Set<string>();

  // 生成 6~8 个房间
  const roomCount = 6 + Math.floor(rand() * 3);
  const rooms: Room[] = [];
  const cellSize = 32;

  let attempts = 0;
  while (rooms.length < roomCount && attempts < 200) {
    attempts++;
    const rw = (5 + Math.floor(rand() * 6)) * cellSize;
    const rh = (5 + Math.floor(rand() * 5)) * cellSize;
    const rx = 100 + Math.floor(rand() * (W - rw - 200));
    const ry = 100 + Math.floor(rand() * (H - rh - 200));
    const overlap = rooms.some(
      (r) =>
        rx < r.x + r.w + cellSize * 2 &&
        rx + rw + cellSize * 2 > r.x &&
        ry < r.y + r.h + cellSize * 2 &&
        ry + rh + cellSize * 2 > r.y,
    );
    if (overlap) continue;

    let type: Room["type"] = "normal";
    if (rooms.length === 0) type = "normal"; // 出生房
    else if (rooms.length === roomCount - 1) type = "boss";
    else if (rand() < 0.18) type = "treasure";
    else if (rand() < 0.32) type = "elite";

    rooms.push({
      x: rx,
      y: ry,
      w: rw,
      h: rh,
      type,
      cleared: type === "normal" ? rand() < 0.4 : false,
      monsterCount: type === "boss" ? 0 : type === "elite" ? 4 : 3 + Math.floor(rand() * 3),
    });
  }

  // 连通房间（按距离顺序）
  rooms.sort((a, b) => a.x + a.y - (b.x + b.y));
  const corridors: { x: number; y: number; w: number; h: number }[] = [];
  for (let i = 1; i < rooms.length; i++) {
    const a = rooms[i - 1];
    const b = rooms[i];
    const ax = a.x + a.w / 2;
    const ay = a.y + a.h / 2;
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;
    const cw = 4 * cellSize;
    // 水平走廊
    corridors.push({
      x: Math.min(ax, bx) - cw / 2,
      y: ay - cw / 2,
      w: Math.abs(bx - ax) + cw,
      h: cw,
    });
    // 垂直走廊
    corridors.push({
      x: bx - cw / 2,
      y: Math.min(ay, by) - cw / 2,
      w: cw,
      h: Math.abs(by - ay) + cw,
    });
  }

  // 生成墙壁：将整个区域标记为墙，然后挖空房间与走廊
  const isFloor = (x: number, y: number) => {
    for (const r of rooms) {
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return true;
    }
    for (const c of corridors) {
      if (x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h) return true;
    }
    return false;
  };

  // 墙壁：不在 floor 内且为 floor 的邻居（避免遍历整个区域）
  // 为了高效碰撞，我们用栅格存储
  const gridStep = 16;
  const grid: boolean[][] = [];
  const gw = Math.ceil(W / gridStep);
  const gh = Math.ceil(H / gridStep);
  for (let gy = 0; gy < gh; gy++) {
    grid[gy] = new Array(gw).fill(false);
  }
  // 标记 floor
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const x = gx * gridStep + gridStep / 2;
      const y = gy * gridStep + gridStep / 2;
      if (isFloor(x, y)) grid[gy][gx] = true;
    }
  }

  // 标记墙壁（floor 邻居的非 floor 格）
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      if (!grid[gy][gx]) {
        // 检查八方向是否有 floor
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++) {
          for (let dx = -1; dx <= 1 && !near; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = gx + dx;
            const ny = gy + dy;
            if (nx >= 0 && nx < gw && ny >= 0 && ny < gh && grid[ny][nx]) near = true;
          }
        }
        if (near) {
          walls.add(`${gx * gridStep},${gy * gridStep}`);
        }
      }
    }
  }

  // 找出生点（出生房中心）
  const spawnRoom = rooms[0];
  const spawnPoint: Vec2 = { x: spawnRoom.x + spawnRoom.w / 2, y: spawnRoom.y + spawnRoom.h / 2 };

  // 找出 Boss 房
  const bossRoom = rooms.find((r) => r.type === "boss") ?? rooms[rooms.length - 1];
  const bossPoint: Vec2 = { x: bossRoom.x + bossRoom.w / 2, y: bossRoom.y + bossRoom.h / 2 };

  // 宝箱
  const chests: Chest[] = [];
  for (const r of rooms) {
    if (r.type === "treasure" && !r.cleared) {
      const count = 1 + Math.floor(rand() * 2);
      for (let i = 0; i < count; i++) {
        const tx = r.x + r.w * (0.25 + rand() * 0.5);
        const ty = r.y + r.h * (0.25 + rand() * 0.5);
        const rarityRoll = rand();
        const rarity =
          rarityRoll < 0.05 ? "legend" : rarityRoll < 0.25 ? "epic" : rarityRoll < 0.6 ? "rare" : "fine";
        chests.push({ x: tx, y: ty, opened: false, rarity });
      }
    }
  }

  // 传送门：Boss 房外通向下一区域
  const portals: Portal[] = [];
  const zoneOrder = ["twilight", "lavaforge", "voidrift", "abyss"];
  const idx = zoneOrder.indexOf(zoneId);
  if (idx < zoneOrder.length - 1) {
    portals.push({
      x: bossRoom.x + bossRoom.w / 2,
      y: bossRoom.y + bossRoom.h / 2 - 80,
      targetZoneId: zoneOrder[idx + 1],
      isExit: false,
    });
  }
  // 回上一区域的传送门（出生房）
  if (idx > 0) {
    portals.push({
      x: spawnRoom.x + spawnRoom.w / 2,
      y: spawnRoom.y + spawnRoom.h / 2 - 80,
      targetZoneId: zoneOrder[idx - 1],
      isExit: true,
    });
  }

  return {
    zoneId,
    width: W,
    height: H,
    rooms,
    corridors,
    spawnPoint,
    bossPoint,
    chests,
    portals,
    walls,
  };
}

// 检测某位置是否被墙阻挡
export function isWallAt(zone: ZoneState, x: number, y: number, radius = 10): boolean {
  const gridStep = 16;
  // 检查 4 个角
  const checks = [
    { x: x - radius, y: y - radius },
    { x: x + radius, y: y - radius },
    { x: x - radius, y: y + radius },
    { x: x + radius, y: y + radius },
  ];
  for (const c of checks) {
    if (c.x < 0 || c.y < 0 || c.x > zone.width || c.y > zone.height) return true;
    const gx = Math.floor(c.x / gridStep) * gridStep;
    const gy = Math.floor(c.y / gridStep) * gridStep;
    if (zone.walls.has(`${gx},${gy}`)) return true;
  }
  return false;
}

// 找到某房间里的随机可达点
export function randomPointInRoom(room: Room, rand: () => number = Math.random): Vec2 {
  const margin = 30;
  return {
    x: room.x + margin + rand() * (room.w - margin * 2),
    y: room.y + margin + rand() * (room.h - margin * 2),
  };
}
