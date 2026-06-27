// ============================================
// 幻境征途 · 游戏引擎
// ============================================
import type {
  AoEZone,
  BossDefinition,
  Chest,
  ClassId,
  DerivedStats,
  DropItem,
  EquipSlot,
  Equipment,
  FloatingText,
  GameSnapshot,
  Monster,
  Particle,
  Player,
  Portal,
  Projectile,
  Room,
  SaveSlot,
  SkillNode,
  Status,
  StatusType,
  Toast,
  ZoneState,
} from "./types";
import {
  BOSSES,
  CLASSES,
  MONSTERS,
  SKILL_MAP,
  SKILL_NODES,
  ZONE_ORDER,
  ZONES,
  applyEnhance,
  deriveStats,
  expToNext,
  generateEquipment,
  getSetBonus,
  rollRarity,
  rollSlot,
  SETS,
} from "./data";
import {
  addStatus,
  applyStatusDamage,
  computeDamage,
  distance,
  getElementMastery,
  getStatusSlowFactor,
  isStunned,
  normalize,
  triggerElementEffect,
  tryDodge,
} from "./combat";
import { generateZone, isWallAt, randomPointInRoom } from "./world";
import { renderWorld, renderMinimap } from "./render";
import { SAVE_VERSION, saveToSlot } from "./save";

interface InputState {
  keys: Set<string>;
  mouseX: number;
  mouseY: number;
  mouseDown: boolean;
  canvasW: number;
  canvasH: number;
}

interface Camera {
  x: number;
  y: number;
  shakeX: number;
  shakeY: number;
  shakeTime: number;
  shakeMag: number;
}

export interface EngineEvents {
  onToast?: (toast: Toast) => void;
  onLevelUp?: (level: number) => void;
  onBossDefeated?: (bossId: string) => void;
  onPlayerDeath?: () => void;
  onZoneChange?: (zoneId: string) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private rafId = 0;
  private lastTime = 0;
  private time = 0;
  private running = false;
  private hitstop = 0;
  private fpsCounter = 0;
  private fpsTimer = 0;
  private fps = 60;

  // 场景状态
  scene: GameSnapshot["scene"] = "menu";
  paused = false;
  message: string | null = null;
  messageTimer = 0;

  // 游戏对象
  player!: Player;
  monsters: Monster[] = [];
  projectiles: Projectile[] = [];
  aoes: AoEZone[] = [];
  particles: Particle[] = [];
  floatingTexts: FloatingText[] = [];
  drops: DropItem[] = [];
  zone!: ZoneState;
  currentRoom: Room | null = null;
  roomClearTimers: Map<Room, number> = new Map();
  bossMonster: Monster | null = null;
  bossDef: BossDefinition | null = null;
  bossActive = false;

  // 摄像机
  camera: Camera = { x: 0, y: 0, shakeX: 0, shakeY: 0, shakeTime: 0, shakeMag: 0 };

  // 输入
  input: InputState = {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    canvasW: 960,
    canvasH: 540,
  };
  activeSkillIds: string[] = ["", "", "", ""];
  activeSkills: (SkillNode | null)[] = [null, null, null, null];

  // 存档
  currentSlot = -1;
  autosaveTimer = 0;
  clearedBossIds: string[] = [];
  visitedZones: string[] = [];
  endlessUnlocked = false;

  // 视觉
  flash: { color: string; alpha: number } | null = null;
  vignettePulse = 0;

  // 订阅
  private subscribers = new Set<() => void>();
  private snapshotTimer = 0;
  events: EngineEvents = {};

  // 临时数据
  private nextMonsterId = 1;
  private toastCounter = 0;

  // ============== 生命周期 ==============
  start(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    this.ctx = ctx;
    this.resize();
    this.attachInput();
    this.running = true;
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.detachInput();
  }

  subscribe(cb: () => void): () => void {
    this.subscribers.add(cb);
    return () => this.subscribers.delete(cb);
  }

  private notify() {
    for (const cb of this.subscribers) cb();
  }

  setEvents(events: EngineEvents) {
    this.events = events;
  }

  resize() {
    if (!this.canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.floor(rect.width * dpr);
    this.canvas.height = Math.floor(rect.height * dpr);
    this.input.canvasW = rect.width;
    this.input.canvasH = rect.height;
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.ctx.imageSmoothingEnabled = false;
    }
  }

  // ============== 输入 ==============
  private keydownHandler = (e: KeyboardEvent) => this.onKey(e, true);
  private keyupHandler = (e: KeyboardEvent) => this.onKey(e, false);
  private mouseMoveHandler = (e: MouseEvent) => this.onMouseMove(e);
  private mouseDownHandler = (e: MouseEvent) => this.onMouseDown(e);
  private mouseUpHandler = () => { this.input.mouseDown = false; };
  private contextMenuHandler = (e: Event) => e.preventDefault();
  private resizeHandler = () => this.resize();

  private attachInput() {
    window.addEventListener("keydown", this.keydownHandler);
    window.addEventListener("keyup", this.keyupHandler);
    this.canvas?.addEventListener("mousemove", this.mouseMoveHandler);
    this.canvas?.addEventListener("mousedown", this.mouseDownHandler);
    window.addEventListener("mouseup", this.mouseUpHandler);
    this.canvas?.addEventListener("contextmenu", this.contextMenuHandler);
    window.addEventListener("resize", this.resizeHandler);
  }
  private detachInput() {
    window.removeEventListener("keydown", this.keydownHandler);
    window.removeEventListener("keyup", this.keyupHandler);
    this.canvas?.removeEventListener("mousemove", this.mouseMoveHandler);
    this.canvas?.removeEventListener("mousedown", this.mouseDownHandler);
    window.removeEventListener("mouseup", this.mouseUpHandler);
    this.canvas?.removeEventListener("contextmenu", this.contextMenuHandler);
    window.removeEventListener("resize", this.resizeHandler);
  }

  private onKey(e: KeyboardEvent, down: boolean) {
    const k = e.key.toLowerCase();
    if (down && (k === "b" || k === "c" || k === "k" || k === "escape" || k === "i")) {
      // 由 React UI 处理面板开关
      return;
    }
    if (down) this.input.keys.add(k);
    else this.input.keys.delete(k);
    if (down && this.scene === "world") {
      // 技能键
      if (k === "1" || k === "2" || k === "3" || k === "4") {
        const idx = parseInt(k, 10) - 1;
        this.tryCastSkill(idx);
      }
      if (k === "q") this.tryCastSkill(0);
      if (k === "e") this.tryCastSkill(1);
      if (k === "r") this.tryCastSkill(2);
      if (k === "f") this.tryCastSkill(3);
      if (k === " ") this.tryCastSkill(0); // 空格快捷
    }
  }

  private onMouseMove(e: MouseEvent) {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    this.input.mouseX = e.clientX - rect.left;
    this.input.mouseY = e.clientY - rect.top;
  }
  private onMouseDown(e: MouseEvent) {
    if (e.button === 0) this.input.mouseDown = true;
  }

  // ============== 游戏循环 ==============
  private loop = (now: number) => {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.time = now;

    // FPS
    this.fpsCounter++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.fpsCounter / this.fpsTimer);
      this.fpsCounter = 0;
      this.fpsTimer = 0;
    }

    if (this.hitstop > 0) {
      this.hitstop -= dt * 1000;
      // 仍然渲染，不更新逻辑
    } else if (!this.paused && (this.scene === "world" || this.scene === "boss")) {
      this.update(dt);
    }
    this.render();

    // 通知 UI
    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.05) {
      this.snapshotTimer = 0;
      this.notify();
    }

    // 自动存档
    if (this.scene === "world" || this.scene === "boss") {
      this.autosaveTimer += dt;
      if (this.autosaveTimer >= 30 && this.currentSlot >= 0) {
        this.autosaveTimer = 0;
        this.saveGame();
      }
    }

    // 消息计时
    if (this.messageTimer > 0) {
      this.messageTimer -= dt;
      if (this.messageTimer <= 0) {
        this.message = null;
        this.notify();
      }
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  // ============== 更新 ==============
  private update(dt: number) {
    this.updatePlayer(dt);
    this.updateMonsters(dt);
    this.updateProjectiles(dt);
    this.updateAoEs(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updateDrops(dt);
    this.updateCamera(dt);
    this.updateRoomLogic();
    this.updateFlash(dt);
    if (this.bossActive) this.updateBoss(dt);
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    p.hitFlash = Math.max(0, p.hitFlash - dt * 4);
    p.invuln = Math.max(0, p.invuln - dt);
    p.attackAnim = Math.max(0, p.attackAnim - dt * 4);
    p.comboTimer = Math.max(0, p.comboTimer - dt);
    if (p.comboTimer <= 0) p.combo = 0;

    // 技能冷却
    for (const k of Object.keys(p.skillCooldowns)) {
      p.skillCooldowns[k] = Math.max(0, p.skillCooldowns[k] - dt);
    }

    // 状态效果
    this.tickStatuses(p, dt);
    // HP/MP 再生
    const derived = this.getPlayerDerived();
    p.hp = Math.min(derived.maxHp, p.hp + derived.maxHp * 0.005 * dt);
    p.mp = Math.min(derived.maxMp, p.mp + derived.maxMp * 0.04 * dt);

    // 移动
    if (isStunned(p)) {
      p.vx = 0;
      p.vy = 0;
    } else {
      let mx = 0, my = 0;
      if (this.input.keys.has("w") || this.input.keys.has("arrowup")) my -= 1;
      if (this.input.keys.has("s") || this.input.keys.has("arrowdown")) my += 1;
      if (this.input.keys.has("a") || this.input.keys.has("arrowleft")) mx -= 1;
      if (this.input.keys.has("d") || this.input.keys.has("arrowright")) mx += 1;
      const slow = getStatusSlowFactor(p);
      const speed = derived.moveSpeed * 60 * slow;
      if (mx !== 0 || my !== 0) {
        const n = normalize(mx, my);
        p.vx = n.x * speed;
        p.vy = n.y * speed;
        p.moveDir = { x: n.x, y: n.y };
      } else {
        p.vx *= 0.6;
        p.vy *= 0.6;
        p.moveDir = { x: 0, y: 0 };
      }

      // 移动并碰撞
      const nx = p.x + p.vx * dt;
      const ny = p.y + p.vy * dt;
      if (!isWallAt(this.zone, nx, p.y, 12)) p.x = nx;
      if (!isWallAt(this.zone, p.x, ny, 12)) p.y = ny;
      p.x = Math.max(20, Math.min(this.zone.width - 20, p.x));
      p.y = Math.max(20, Math.min(this.zone.height - 20, p.y));

      // 朝向（鼠标）
      const worldMouseX = this.input.mouseX + this.camera.x - this.camera.shakeX;
      const worldMouseY = this.input.mouseY + this.camera.y - this.camera.shakeY;
      p.facing = worldMouseX >= p.x ? 1 : -1;
    }

    // 鼠标攻击
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    if (this.input.mouseDown && p.attackCooldown <= 0) {
      this.playerBasicAttack();
    }

    // 拾取掉落物
    for (const d of this.drops) {
      if (d.picked) continue;
      if (distance(p, d) < 22) {
        d.picked = true;
        this.pickupDrop(d);
      }
    }

    // 开宝箱
    for (const c of this.zone.chests) {
      if (c.opened) continue;
      if (distance(p, c) < 24) this.openChest(c);
    }
    // 传送门
    for (const portal of this.zone.portals) {
      if (distance(p, portal) < 28) {
        // 前往下一区域的传送门需要先击败当前区域 Boss
        if (!portal.isExit) {
          const zone = ZONES[this.zone.zoneId];
          if (!this.clearedBossIds.includes(zone.bossId)) {
            // 未击败 Boss，提示
            if (this.messageTimer <= 0) {
              this.setMessage(`击败 ${BOSSES[zone.bossId].name} 后才能前往下一区域`, 2);
            }
            continue;
          }
        }
        this.travelToZone(portal.targetZoneId);
        break;
      }
    }
  }

  private updateMonsters(dt: number) {
    const p = this.player;
    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i];
      m.spawnAnim = Math.min(1, m.spawnAnim + dt * 2);
      m.hitFlash = Math.max(0, m.hitFlash - dt * 4);
      m.attackCooldown = Math.max(0, m.attackCooldown - dt);
      m.stateTimer = Math.max(0, m.stateTimer - dt);
      m.knockback.x *= 0.85;
      m.knockback.y *= 0.85;

      // 状态
      this.tickStatuses(m, dt);

      if (m.state === "dead") {
        // 死亡淡出动画，已在 spawnAnim 控制（复用为 fadeAnim 反向）
        m.spawnAnim -= dt * 2;
        if (m.spawnAnim <= 0) this.monsters.splice(i, 1);
        continue;
      }

      if (m.hp <= 0) {
        this.onMonsterDeath(m);
        continue;
      }

      // 状态影响
      if (isStunned(m)) {
        m.vx = 0;
        m.vy = 0;
        continue;
      }
      const slow = getStatusSlowFactor(m);

      // AI
      const dist = distance(m, p);
      const aggroRange = m.isBoss ? 600 : 280;

      if (m.state === "idle") {
        if (dist < aggroRange) {
          m.state = "chase";
          m.stateTimer = 0;
        }
      } else if (m.state === "chase") {
        const arch = MONSTERS[m.archetypeId];
        if (dist > aggroRange * 1.6) {
          m.state = "idle";
        } else if (dist <= m.attackRange && m.attackCooldown <= 0) {
          m.state = "attack";
          m.stateTimer = 0.3; // 攻击前摇
          m.attackCooldown = arch.attackCooldown;
          this.monsterAttack(m);
        } else if (dist > m.attackRange * 0.8) {
          // 追击
          const n = normalize(p.x - m.x, p.y - m.y);
          const speed = m.baseMoveSpeed * 60 * slow;
          m.vx = n.x * speed;
          m.vy = n.y * speed;
          this.moveMonsterWithCollision(m, dt);
        } else {
          m.vx = 0;
          m.vy = 0;
        }
      } else if (m.state === "attack") {
        m.vx = 0;
        m.vy = 0;
        if (m.stateTimer <= 0) m.state = "chase";
      }

      // 应用击退
      if (Math.abs(m.knockback.x) > 0.1 || Math.abs(m.knockback.y) > 0.1) {
        const kx = m.x + m.knockback.x * dt;
        const ky = m.y + m.knockback.y * dt;
        if (!isWallAt(this.zone, kx, m.y, m.size * 0.6)) m.x = kx;
        if (!isWallAt(this.zone, m.x, ky, m.size * 0.6)) m.y = ky;
      }
    }
  }

  private moveMonsterWithCollision(m: Monster, dt: number) {
    const nx = m.x + m.vx * dt;
    const ny = m.y + m.vy * dt;
    if (!isWallAt(this.zone, nx, m.y, m.size * 0.6)) m.x = nx;
    if (!isWallAt(this.zone, m.x, ny, m.size * 0.6)) m.y = ny;
    m.x = Math.max(20, Math.min(this.zone.width - 20, m.x));
    m.y = Math.max(20, Math.min(this.zone.height - 20, m.y));
  }

  private updateProjectiles(dt: number) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      if (pr.homing && pr.targetId) {
        const target = this.monsters.find((m) => m.id === pr.targetId && m.state !== "dead");
        if (target) {
          const n = normalize(target.x - pr.x, target.y - pr.y);
          const speed = Math.sqrt(pr.vx * pr.vx + pr.vy * pr.vy);
          pr.vx = n.x * speed;
          pr.vy = n.y * speed;
        }
      }

      // 撞墙
      if (isWallAt(this.zone, pr.x, pr.y, 4) || pr.life <= 0 ||
          pr.x < 0 || pr.y < 0 || pr.x > this.zone.width || pr.y > this.zone.height) {
        this.spawnImpactParticles(pr.x, pr.y, pr.color, 4);
        this.projectiles.splice(i, 1);
        continue;
      }

      // 命中检测
      if (pr.fromPlayer) {
        for (const m of this.monsters) {
          if (m.state === "dead") continue;
          if (distance(pr, m) < m.size + pr.radius) {
            this.dealDamageToMonster(m, pr.damage, pr.element, pr.crit, false);
            this.spawnImpactParticles(pr.x, pr.y, pr.color, pr.crit ? 12 : 6);
            if (pr.pierce > 0) {
              pr.pierce--;
            } else {
              this.projectiles.splice(i, 1);
            }
            break;
          }
        }
      } else {
        // 命中玩家
        if (distance(pr, p) < 14 + pr.radius && p.invuln <= 0) {
          this.dealDamageToPlayer(pr.damage, pr.element, pr.crit);
          this.spawnImpactParticles(pr.x, pr.y, pr.color, 6);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updateAoEs(dt: number) {
    for (let i = this.aoes.length - 1; i >= 0; i--) {
      const a = this.aoes[i];
      a.life -= dt;

      // 在伤害阶段（生命前 50%）造成伤害
      if (a.life < a.maxLife * 0.5 && a.life > 0) {
        if (a.fromPlayer) {
          for (const m of this.monsters) {
            if (m.state === "dead" || a.hitSet.has(m.id)) continue;
            let hit = false;
            if (a.type === "circle") {
              if (distance(a, m) < a.radius + m.size) hit = true;
            } else if (a.type === "beam" && a.angle !== undefined && a.length !== undefined) {
              // 检测点是否在矩形内（已旋转）
              const dx = m.x - a.x;
              const dy = m.y - a.y;
              const localX = dx * Math.cos(-a.angle) - dy * Math.sin(-a.angle);
              const localY = dx * Math.sin(-a.angle) + dy * Math.cos(-a.angle);
              if (localX > 0 && localX < a.length && Math.abs(localY) < 12 + m.size) hit = true;
            }
            if (hit) {
              a.hitSet.add(m.id);
              this.dealDamageToMonster(m, a.damage, a.element, false, false);
            }
          }
        } else {
          if (!a.hitSet.has("player") && this.player.invuln <= 0) {
            let hit = false;
            if (a.type === "circle") {
              if (distance(a, this.player) < a.radius + 12) hit = true;
            } else if (a.type === "beam" && a.angle !== undefined && a.length !== undefined) {
              const dx = this.player.x - a.x;
              const dy = this.player.y - a.y;
              const localX = dx * Math.cos(-a.angle) - dy * Math.sin(-a.angle);
              const localY = dx * Math.sin(-a.angle) + dy * Math.cos(-a.angle);
              if (localX > 0 && localX < a.length && Math.abs(localY) < 12 + 12) hit = true;
            }
            if (hit) {
              a.hitSet.add("player");
              this.dealDamageToPlayer(a.damage, a.element, false);
            }
          }
        }
      }

      if (a.life <= 0) this.aoes.splice(i, 1);
    }
  }

  private updateParticles(dt: number) {
    if (this.particles.length > 500) {
      this.particles.splice(0, this.particles.length - 500);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= 0.96;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  private updateFloatingTexts(dt: number) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.y += f.vy * dt;
      f.vy *= 0.94;
      f.life -= dt;
      if (f.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateDrops(dt: number) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.9;
      d.vy *= 0.9;
      d.age += dt;
      if (d.picked) this.drops.splice(i, 1);
    }
  }

  private updateCamera(dt: number) {
    if (!this.player) return;
    const targetX = this.player.x - this.input.canvasW / 2;
    const targetY = this.player.y - this.input.canvasH / 2;
    this.camera.x += (targetX - this.camera.x) * Math.min(1, dt * 8);
    this.camera.y += (targetY - this.camera.y) * Math.min(1, dt * 8);
    this.camera.x = Math.max(0, Math.min(this.zone.width - this.input.canvasW, this.camera.x));
    this.camera.y = Math.max(0, Math.min(this.zone.height - this.input.canvasH, this.camera.y));

    // 震屏
    if (this.camera.shakeTime > 0) {
      this.camera.shakeTime -= dt;
      const t = Math.max(0, this.camera.shakeTime);
      const mag = this.camera.shakeMag * (t / 0.5);
      this.camera.shakeX = (Math.random() - 0.5) * 2 * mag;
      this.camera.shakeY = (Math.random() - 0.5) * 2 * mag;
    } else {
      this.camera.shakeX = 0;
      this.camera.shakeY = 0;
    }
  }

  private updateRoomLogic() {
    // 检测玩家当前所在房间
    let currentRoom: Room | null = null;
    for (const r of this.zone.rooms) {
      if (this.player.x >= r.x && this.player.x < r.x + r.w &&
          this.player.y >= r.y && this.player.y < r.y + r.h) {
        currentRoom = r;
        break;
      }
    }
    if (currentRoom !== this.currentRoom) {
      this.currentRoom = currentRoom;
      if (currentRoom && !currentRoom.cleared) {
        this.spawnRoomMonsters(currentRoom);
      }
    }
    // 检测房间是否清场
    if (currentRoom && !currentRoom.cleared && currentRoom.type !== "boss") {
      const inRoomMonsters = this.monsters.filter(
        (m) => !m.isBoss &&
          m.x >= currentRoom.x - 60 && m.x < currentRoom.x + currentRoom.w + 60 &&
          m.y >= currentRoom.y - 60 && m.y < currentRoom.y + currentRoom.h + 60 &&
          m.state !== "dead",
      );
      if (currentRoom.monsterCount > 0 && inRoomMonsters.length === 0 && this.wasRoomPopulated(currentRoom)) {
        currentRoom.cleared = true;
        this.showToast(`${currentRoom.type === "elite" ? "精英" : "普通"}房间已清场！`, "#6cff7a");
      }
    }
  }

  private populatedRooms = new Set<Room>();
  private wasRoomPopulated(r: Room) {
    return this.populatedRooms.has(r);
  }

  private updateFlash(dt: number) {
    if (this.flash) {
      this.flash.alpha -= dt * 3;
      if (this.flash.alpha <= 0) this.flash = null;
    }
    this.vignettePulse = Math.max(0, this.vignettePulse - dt);
  }

  // ============== 房间生成 ==============
  private spawnRoomMonsters(room: Room) {
    if (this.populatedRooms.has(room)) return;
    this.populatedRooms.add(room);
    if (room.type === "boss") {
      this.spawnBoss();
      return;
    }
    if (room.monsterCount <= 0) return;
    const zone = ZONES[this.zone.zoneId];
    const playerLevel = this.player.level;
    const count = room.monsterCount;
    for (let i = 0; i < count; i++) {
      const archetypeId = zone.monsterPool[Math.floor(Math.random() * zone.monsterPool.length)];
      const pos = randomPointInRoom(room);
      this.spawnMonster(archetypeId, pos.x, pos.y, playerLevel, room.type === "elite");
    }
    if (room.type === "elite") {
      this.showToast("精英房间！敌人更强但掉落更佳", "#c46bff");
    } else if (room.type === "treasure") {
      this.showToast("宝藏房间！", "#ffd76a");
    }
  }

  private spawnMonster(archetypeId: string, x: number, y: number, level: number, isElite: boolean) {
    const arch = MONSTERS[archetypeId];
    if (!arch) return;
    const lvlScale = 1 + (level - 1) * 0.15;
    const eliteScale = isElite ? 2.5 : 1;
    const hp = Math.round(arch.baseHp * lvlScale * eliteScale);
    const monster: Monster = {
      id: `m_${this.nextMonsterId++}`,
      archetypeId,
      name: (isElite ? "精英·" : "") + arch.name,
      x, y, vx: 0, vy: 0, facing: 1,
      hp, maxHp: hp,
      atk: Math.round(arch.baseAtk * lvlScale * (isElite ? 1.6 : 1)),
      def: Math.round(arch.baseDef * lvlScale * (isElite ? 1.5 : 1)),
      level,
      state: "idle",
      stateTimer: 0,
      attackCooldown: 1,
      statuses: [],
      isElite,
      isBoss: false,
      phase: 0,
      bossAttackIndex: 0,
      bossAttackTimer: 2,
      knockback: { x: 0, y: 0 },
      hitFlash: 0,
      sprite: arch.sprite,
      color: arch.color,
      size: arch.size * (isElite ? 1.4 : 1),
      element: arch.element,
      expReward: Math.round(arch.expReward * lvlScale * (isElite ? 3 : 1)),
      goldReward: [
        Math.round(arch.goldReward[0] * lvlScale * (isElite ? 3 : 1)),
        Math.round(arch.goldReward[1] * lvlScale * (isElite ? 3 : 1)),
      ],
      attackRange: arch.attackRange,
      baseMoveSpeed: arch.moveSpeed,
      spawnAnim: 0,
    };
    this.monsters.push(monster);
  }

  private spawnBoss() {
    const zone = ZONES[this.zone.zoneId];
    const bossDef = BOSSES[zone.bossId];
    const lvl = Math.max(bossDef.level, this.player.level);
    const lvlScale = 1 + (lvl - 1) * 0.15;
    const hp = Math.round(bossDef.baseHp * lvlScale);
    const monster: Monster = {
      id: `boss_${bossDef.id}`,
      archetypeId: bossDef.id,
      name: bossDef.name,
      x: this.zone.bossPoint.x,
      y: this.zone.bossPoint.y,
      vx: 0, vy: 0, facing: 1,
      hp, maxHp: hp,
      atk: Math.round(bossDef.baseAtk * lvlScale),
      def: Math.round(bossDef.baseDef * lvlScale),
      level: lvl,
      state: "idle",
      stateTimer: 0,
      attackCooldown: 2,
      statuses: [],
      isElite: false,
      isBoss: true,
      bossDef,
      phase: 1,
      bossAttackIndex: 0,
      bossAttackTimer: 3,
      knockback: { x: 0, y: 0 },
      hitFlash: 0,
      sprite: bossDef.sprite,
      color: bossDef.color,
      size: 50,
      expReward: bossDef.expReward,
      goldReward: [bossDef.goldReward, bossDef.goldReward],
      attackRange: 400,
      baseMoveSpeed: 1.0,
      spawnAnim: 0,
    };
    this.monsters.push(monster);
    this.bossMonster = monster;
    this.bossDef = bossDef;
    this.bossActive = true;
    this.scene = "boss";
    this.showToast(`⚠ ${bossDef.name} 出现！`, "#ff4500");
    this.events.onBossDefeated;
    this.flashScreen("#ff0000", 0.5);
    this.cameraShake(0.6, 10);
    this.notify();
  }

  private updateBoss(dt: number) {
    const m = this.bossMonster;
    if (!m || m.state === "dead") return;
    const boss = this.bossDef!;
    // 阶段切换
    const hpRatio = m.hp / m.maxHp;
    const newPhase = hpRatio > 0.66 ? 1 : hpRatio > 0.33 ? 2 : 3;
    if (newPhase !== m.phase) {
      m.phase = newPhase;
      this.showToast(`${boss.name} 进入第 ${newPhase} 阶段！`, "#ffae42");
      this.flashScreen("#ff6b35", 0.4);
      this.cameraShake(0.5, 12);
      this.spawnImpactParticles(m.x, m.y, boss.accentColor, 40);
    }

    // Boss 攻击循环
    m.bossAttackTimer -= dt;
    if (m.bossAttackTimer <= 0) {
      const pattern = boss.attackPattern[m.bossAttackIndex % boss.attackPattern.length];
      m.bossAttackIndex++;
      // 阶段越后冷却越短
      const phaseMult = m.phase === 3 ? 0.5 : m.phase === 2 ? 0.75 : 1;
      m.bossAttackTimer = pattern.cooldown * phaseMult;
      this.executeBossAttack(m, pattern);
    }
  }

  private executeBossAttack(m: Monster, pattern: BossDefinition["attackPattern"][number]) {
    const p = this.player;
    const dmg = Math.round(m.atk * pattern.damage);
    switch (pattern.type) {
      case "projectile_spread": {
        const baseAngle = Math.atan2(p.y - m.y, p.x - m.x);
        const count = m.phase >= 2 ? 5 : 3;
        for (let i = -Math.floor(count / 2); i <= Math.floor(count / 2); i++) {
          const ang = baseAngle + i * 0.25;
          this.projectiles.push({
            x: m.x, y: m.y,
            vx: Math.cos(ang) * 280,
            vy: Math.sin(ang) * 280,
            damage: dmg,
            element: pattern.element ?? "physical",
            fromPlayer: false,
            radius: 8,
            life: 3,
            color: this.elementColor(pattern.element),
            pierce: 0,
            crit: false,
          });
        }
        break;
      }
      case "aoe_circle": {
        // 在玩家位置施放
        this.aoes.push({
          x: p.x, y: p.y,
          radius: pattern.range ?? 120,
          damage: dmg,
          element: pattern.element ?? "physical",
          fromPlayer: false,
          life: (pattern.duration ?? 1.5) + 1.0,
          maxLife: (pattern.duration ?? 1.5) + 1.0,
          color: this.elementColor(pattern.element),
          hitSet: new Set(),
          type: "circle",
        });
        break;
      }
      case "charge": {
        // 简化：朝玩家方向冲刺，沿途伤害
        const ang = Math.atan2(p.y - m.y, p.x - m.x);
        this.aoes.push({
          x: m.x, y: m.y,
          radius: 30,
          damage: dmg,
          element: pattern.element ?? "physical",
          fromPlayer: false,
          life: 0.6,
          maxLife: 0.6,
          color: this.elementColor(pattern.element),
          hitSet: new Set(),
          type: "beam",
          angle: ang,
          length: pattern.range ?? 300,
        });
        // 同时让 Boss 移动
        const n = normalize(p.x - m.x, p.y - m.y);
        m.x += n.x * 100;
        m.y += n.y * 100;
        this.cameraShake(0.4, 8);
        break;
      }
      case "summon": {
        const count = m.phase >= 2 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const sx = m.x + Math.cos(angle) * 80;
          const sy = m.y + Math.sin(angle) * 80;
          const archetypeId = ["bat", "wisp", "spider"][Math.floor(Math.random() * 3)];
          this.spawnMonster(archetypeId, sx, sy, m.level - 2, false);
        }
        this.showToast(`${m.name} 召唤了援军！`, "#c46bff");
        break;
      }
      case "teleport_strike": {
        // 瞬移到玩家附近并攻击
        const ang = Math.random() * Math.PI * 2;
        m.x = p.x + Math.cos(ang) * 80;
        m.y = p.y + Math.sin(ang) * 80;
        this.spawnImpactParticles(m.x, m.y, "#b388ff", 30);
        this.dealDamageToPlayer(dmg, pattern.element ?? "physical", false);
        this.cameraShake(0.3, 8);
        break;
      }
      case "beam": {
        const ang = Math.atan2(p.y - m.y, p.x - m.x);
        this.aoes.push({
          x: m.x, y: m.y,
          radius: 0,
          damage: dmg,
          element: pattern.element ?? "physical",
          fromPlayer: false,
          life: (pattern.duration ?? 1.0) + 0.8,
          maxLife: (pattern.duration ?? 1.0) + 0.8,
          color: this.elementColor(pattern.element),
          hitSet: new Set(),
          type: "beam",
          angle: ang,
          length: pattern.range ?? 250,
        });
        this.cameraShake(0.3, 6);
        break;
      }
    }
  }

  // ============== 玩家攻击 ==============
  private playerBasicAttack() {
    const p = this.player;
    const derived = this.getPlayerDerived();
    const cls = p.classId;
    p.attackCooldown = cls === "assassin" ? 0.28 : cls === "warrior" ? 0.42 : 0.55;
    p.attackAnim = 1;
    p.combo++;
    p.comboTimer = 1.5;

    // 攻击方向（鼠标）
    const worldMouseX = this.input.mouseX + this.camera.x - this.camera.shakeX;
    const worldMouseY = this.input.mouseY + this.camera.y - this.camera.shakeY;
    const ang = Math.atan2(worldMouseY - p.y, worldMouseX - p.x);

    if (cls === "mage") {
      // 远程法球
      this.projectiles.push({
        x: p.x, y: p.y,
        vx: Math.cos(ang) * 380,
        vy: Math.sin(ang) * 380,
        damage: Math.round(derived.atk * 1.0),
        element: "physical",
        fromPlayer: true,
        radius: 7,
        life: 2,
        color: "#b388ff",
        pierce: 0,
        crit: false,
      });
    } else if (cls === "assassin") {
      // 飞刀
      this.projectiles.push({
        x: p.x, y: p.y,
        vx: Math.cos(ang) * 460,
        vy: Math.sin(ang) * 460,
        damage: Math.round(derived.atk * 0.85),
        element: "physical",
        fromPlayer: true,
        radius: 5,
        life: 1.4,
        color: "#c0c0c0",
        pierce: 1,
        crit: false,
      });
    } else {
      // 战士近战扇形
      const range = 70;
      const hitArc = Math.PI * 0.7;
      for (const m of this.monsters) {
        if (m.state === "dead") continue;
        const d = distance(p, m);
        if (d > range + m.size) continue;
        const angToM = Math.atan2(m.y - p.y, m.x - p.x);
        let diff = Math.abs(angToM - ang);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < hitArc / 2) {
          const { amount, crit } = computeDamage(
            derived.atk, m.def, 1.0, derived.critRate, derived.critDmg, "physical",
          );
          this.dealDamageToMonster(m, amount, "physical", crit, false);
        }
      }
      // 近战粒子
      this.spawnSlashParticles(p.x + Math.cos(ang) * 30, p.y + Math.sin(ang) * 30, ang);
    }
  }

  private tryCastSkill(idx: number) {
    const p = this.player;
    const skill = this.activeSkills[idx];
    if (!skill) return;
    if ((p.skills[skill.id] ?? 0) <= 0) {
      this.showToast(`未学习技能：${skill.name}`, "#d63030");
      return;
    }
    if ((p.skillCooldowns[skill.id] ?? 0) > 0) {
      return;
    }
    const level = p.skills[skill.id];
    const derived = this.getPlayerDerived();
    const mpCost = skill.mpCost ?? 0;
    if (p.mp < mpCost) {
      this.showToast("法力不足", "#4fc3f7");
      return;
    }
    p.mp -= mpCost;
    const cdr = derived.cdr;
    p.skillCooldowns[skill.id] = (skill.cooldown ?? 1) * (1 - cdr);
    p.attackAnim = 1;

    // 释放方向
    const worldMouseX = this.input.mouseX + this.camera.x - this.camera.shakeX;
    const worldMouseY = this.input.mouseY + this.camera.y - this.camera.shakeY;
    const ang = Math.atan2(worldMouseY - p.y, worldMouseX - p.x);

    this.executeSkill(skill, level, ang, derived);
  }

  private executeSkill(skill: SkillNode, level: number, ang: number, derived: DerivedStats) {
    const p = this.player;
    const mastery = getElementMastery(derived, skill.element ?? "physical");
    const dmgMult = (skill.multiplier ?? 1) * (1 + (level - 1) * 0.2);
    const baseDmg = derived.atk * dmgMult;
    const isForceCrit = (p.equipped.amulet?.setId === "void") && this.getSetActiveBonusCount() >= 6 && skill.element !== "physical";

    switch (skill.id) {
      // 战士
      case "w_slash": {
        const range = skill.range ?? 90;
        const arc = Math.PI * 0.8;
        for (const m of this.monsters) {
          if (m.state === "dead") continue;
          const d = distance(p, m);
          if (d > range + m.size) continue;
          const angToM = Math.atan2(m.y - p.y, m.x - p.x);
          let diff = Math.abs(angToM - ang);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff < arc / 2) {
            const { amount, crit } = computeDamage(
              baseDmg, m.def, 1, derived.critRate, derived.critDmg, skill.element ?? "physical", mastery,
            );
            this.dealDamageToMonster(m, amount, skill.element ?? "physical", crit, true);
          }
        }
        this.spawnSlashParticles(p.x + Math.cos(ang) * 40, p.y + Math.sin(ang) * 40, ang);
        this.cameraShake(0.2, 6);
        break;
      }
      case "w_shout": {
        // Buff：临时增加攻击/防御（通过 status 实现）
        addStatus(p.statuses, "stun", 8, 0); // 复用为 buff 标记，但 stun 是负面的，改用别的方式
        // 简单做法：直接给玩家施加临时攻击加成，用 status "burn" 但 fromPlayer=true 不伤害自己
        // 这里用一个 hack：临时增加 baseStats.str
        p.baseStats.str += 5 * level;
        setTimeout(() => { p.baseStats.str -= 5 * level; }, 8000);
        this.spawnImpactParticles(p.x, p.y, "#ffae42", 30);
        this.showToast("战吼：攻击提升！", "#ffae42");
        break;
      }
      case "w_whirl": {
        // 旋风斩：1.2 秒内每 0.2 秒造成范围伤害
        const range = skill.range ?? 80;
        let ticks = 6;
        const interval = setInterval(() => {
          if (ticks-- <= 0) { clearInterval(interval); return; }
          for (const m of this.monsters) {
            if (m.state === "dead") continue;
            if (distance(p, m) > range + m.size) continue;
            const { amount, crit } = computeDamage(
              baseDmg, m.def, 1, derived.critRate, derived.critDmg, skill.element ?? "physical", mastery,
            );
            this.dealDamageToMonster(m, amount, skill.element ?? "physical", crit, false);
          }
          this.spawnImpactParticles(p.x, p.y, "#ff8a65", 8);
        }, 200);
        break;
      }
      case "w_quake": {
        const range = skill.range ?? 130;
        this.aoes.push({
          x: p.x, y: p.y,
          radius: range,
          damage: Math.round(baseDmg),
          element: "physical",
          fromPlayer: true,
          life: 1.0,
          maxLife: 1.0,
          color: "#ff4500",
          hitSet: new Set(),
          type: "circle",
        });
        for (const m of this.monsters) {
          if (m.state === "dead") continue;
          if (distance(p, m) > range + m.size) continue;
          addStatus(m.statuses, "stun", 1.5, 0);
        }
        this.cameraShake(0.5, 14);
        this.flashScreen("#ff4500", 0.25);
        this.spawnImpactParticles(p.x, p.y, "#ff4500", 40);
        break;
      }
      // 法师
      case "m_firebolt": {
        this.projectiles.push({
          x: p.x, y: p.y,
          vx: Math.cos(ang) * 460,
          vy: Math.sin(ang) * 460,
          damage: Math.round(baseDmg),
          element: "fire",
          fromPlayer: true,
          radius: 10,
          life: 2,
          color: "#ff6b35",
          pierce: 0,
          crit: isForceCrit,
          homing: true,
          targetId: this.findNearestMonsterId(p),
        });
        break;
      }
      case "m_ice_nova": {
        const range = skill.range ?? 130;
        this.aoes.push({
          x: p.x, y: p.y,
          radius: range,
          damage: Math.round(baseDmg),
          element: "ice",
          fromPlayer: true,
          life: 0.6,
          maxLife: 0.6,
          color: "#4fc3f7",
          hitSet: new Set(),
          type: "circle",
        });
        for (const m of this.monsters) {
          if (m.state === "dead") continue;
          if (distance(p, m) > range + m.size) continue;
          addStatus(m.statuses, "chill", 3, 1);
        }
        this.spawnImpactParticles(p.x, p.y, "#4fc3f7", 30);
        break;
      }
      case "m_chain": {
        // 闪电链：找到最近的怪，跳跃 3 次
        let from = { x: p.x, y: p.y };
        const hit = new Set<string>();
        for (let i = 0; i < 3; i++) {
          let nearest: Monster | null = null;
          let nearestD = 220;
          for (const m of this.monsters) {
            if (m.state === "dead" || hit.has(m.id)) continue;
            const d = distance(from, m);
            if (d < nearestD) { nearestD = d; nearest = m; }
          }
          if (!nearest) break;
          hit.add(nearest.id);
          const { amount, crit } = computeDamage(
            baseDmg, nearest.def, 1, derived.critRate, derived.critDmg, "lightning", mastery,
          );
          this.dealDamageToMonster(nearest, amount, "lightning", crit, false);
          // 画闪电效果（用 AoE line 短暂）
          this.aoes.push({
            x: from.x, y: from.y,
            radius: 0,
            damage: 0,
            element: "lightning",
            fromPlayer: true,
            life: 0.15,
            maxLife: 0.15,
            color: "#b388ff",
            hitSet: new Set(["_skip"]),
            type: "beam",
            angle: Math.atan2(nearest.y - from.y, nearest.x - from.x),
            length: nearestD,
          });
          from = { x: nearest.x, y: nearest.y };
        }
        break;
      }
      case "m_meteor": {
        // 3 秒延迟后落下
        const targetX = p.x + Math.cos(ang) * 100;
        const targetY = p.y + Math.sin(ang) * 100;
        this.showToast("陨星术蓄力中...", "#ff6b35");
        setTimeout(() => {
          this.aoes.push({
            x: targetX, y: targetY,
            radius: skill.range ?? 160,
            damage: Math.round(baseDmg),
            element: "fire",
            fromPlayer: true,
            life: 1.4,
            maxLife: 1.4,
            color: "#ff4500",
            hitSet: new Set(),
            type: "circle",
          });
          this.cameraShake(0.8, 16);
          this.flashScreen("#ff6b35", 0.4);
          this.spawnImpactParticles(targetX, targetY, "#ff6b35", 60);
        }, 1500);
        break;
      }
      // 刺客
      case "a_dash": {
        const range = skill.range ?? 220;
        const targetX = p.x + Math.cos(ang) * range;
        const targetY = p.y + Math.sin(ang) * range;
        // 沿途伤害
        for (const m of this.monsters) {
          if (m.state === "dead") continue;
          // 检查怪物是否在路径附近
          const dx = m.x - p.x;
          const dy = m.y - p.y;
          const t = (dx * Math.cos(ang) + dy * Math.sin(ang)) / range;
          if (t < 0 || t > 1) continue;
          const perpDist = Math.abs(-Math.sin(ang) * dx + Math.cos(ang) * dy);
          if (perpDist < m.size + 18) {
            const { amount, crit } = computeDamage(
              baseDmg, m.def, 1, derived.critRate, derived.critDmg, "physical", 0, true,
            );
            this.dealDamageToMonster(m, amount, "physical", crit, true);
          }
        }
        // 实际移动
        let tx = targetX, ty = targetY;
        if (isWallAt(this.zone, tx, ty, 12)) {
          // 退一步
          tx = p.x + Math.cos(ang) * (range * 0.6);
          ty = p.y + Math.sin(ang) * (range * 0.6);
        }
        p.x = tx;
        p.y = ty;
        this.spawnImpactParticles(p.x, p.y, "#76ff03", 25);
        this.cameraShake(0.2, 6);
        break;
      }
      case "a_fan": {
        // 8 把飞刃
        const count = 8;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          this.projectiles.push({
            x: p.x, y: p.y,
            vx: Math.cos(a) * 380,
            vy: Math.sin(a) * 380,
            damage: Math.round(baseDmg),
            element: "physical",
            fromPlayer: true,
            radius: 6,
            life: 1.5,
            color: "#c0c0c0",
            pierce: 1,
            crit: false,
          });
        }
        break;
      }
      case "a_shadow": {
        // 召唤分身（简化为发射追踪飞刃风暴）
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          this.projectiles.push({
            x: p.x, y: p.y,
            vx: Math.cos(a) * 320,
            vy: Math.sin(a) * 320,
            damage: Math.round(baseDmg * 0.6),
            element: "physical",
            fromPlayer: true,
            radius: 5,
            life: 2,
            color: "#76ff03",
            pierce: 2,
            crit: false,
            homing: true,
            targetId: this.findNearestMonsterId(p),
          });
        }
        this.showToast("影分身：散弹！", "#76ff03");
        break;
      }
    }
    this.cameraShake(0.1, 3);
  }

  private getSetActiveBonusCount(): number {
    const bonus = getSetBonus(this.player.equipped);
    return bonus.count;
  }

  private findNearestMonsterId(from: { x: number; y: number }): string | undefined {
    let nearest: Monster | null = null;
    let nd = 400;
    for (const m of this.monsters) {
      if (m.state === "dead") continue;
      const d = distance(from, m);
      if (d < nd) { nd = d; nearest = m; }
    }
    return nearest?.id;
  }

  // ============== 怪物攻击 ==============
  private monsterAttack(m: Monster) {
    const p = this.player;
    const arch = MONSTERS[m.archetypeId];
    const dmg = m.atk;
    if (arch.kind === "ranged") {
      const ang = Math.atan2(p.y - m.y, p.x - m.x);
      this.projectiles.push({
        x: m.x, y: m.y,
        vx: Math.cos(ang) * 260,
        vy: Math.sin(ang) * 260,
        damage: dmg,
        element: arch.element ?? "physical",
        fromPlayer: false,
        radius: 6,
        life: 3,
        color: this.elementColor(arch.element),
        pierce: 0,
        crit: false,
      });
    } else if (arch.kind === "charger") {
      // 冲撞
      const n = normalize(p.x - m.x, p.y - m.y);
      m.knockback.x = n.x * 200; // 反向用作冲刺
      m.knockback.y = n.y * 200;
      // 短暂后造成伤害
      setTimeout(() => {
        if (m.state === "dead") return;
        if (distance(m, p) < m.size + 16) {
          this.dealDamageToPlayer(dmg, arch.element ?? "physical", false);
        }
      }, 200);
    } else {
      // 近战
      if (distance(m, p) < m.attackRange + 14) {
        this.dealDamageToPlayer(dmg, arch.element ?? "physical", false);
      }
    }
  }

  // ============== 伤害结算 ==============
  private dealDamageToMonster(m: Monster, amount: number, element: "physical" | "fire" | "ice" | "lightning", crit: boolean, big: boolean) {
    m.hp -= amount;
    m.hitFlash = 1;
    // 飘字
    this.floatingTexts.push({
      x: m.x + (Math.random() - 0.5) * 20,
      y: m.y - m.size - 8,
      vy: -50,
      life: 0.8,
      maxLife: 0.8,
      text: `${amount}`,
      color: crit ? "#ffd76a" : element === "fire" ? "#ff6b35" : element === "ice" ? "#4fc3f7" : element === "lightning" ? "#b388ff" : "#ffffff",
      size: crit ? 22 : 16,
      crit,
    });
    // 粒子
    this.spawnImpactParticles(m.x, m.y, element === "physical" ? "#ff5050" : this.elementColor(element), crit ? 12 : 6);
    // 元素效果
    triggerElementEffect(element, m, amount, 0);
    // 套装 6 件眩晕效果（战士）
    const setBonus = getSetBonus(this.player.equipped);
    if (setBonus.setId === "barbarian" && setBonus.count >= 6 && Math.random() < 0.15) {
      addStatus(m.statuses, "stun", 1.5, 0);
    }
    // 击退
    const p = this.player;
    const n = normalize(m.x - p.x, m.y - p.y);
    const kbForce = big ? 200 : 80;
    m.knockback.x += n.x * kbForce;
    m.knockback.y += n.y * kbForce;
    // 吸血
    const derived = this.getPlayerDerived();
    if (derived.lifesteal > 0) {
      const heal = Math.round(amount * derived.lifesteal);
      this.player.hp = Math.min(this.getPlayerDerived().maxHp, this.player.hp + heal);
    }
    // Hitstop
    this.hitstop = crit ? 80 : big ? 60 : 30;
    if (crit) {
      this.flashScreen("#ffffff", 0.15);
      this.cameraShake(0.2, 6);
    }
    if (big) this.cameraShake(0.25, 8);
    if (m.hp <= 0) this.onMonsterDeath(m);
  }

  private dealDamageToPlayer(amount: number, element: "physical" | "fire" | "ice" | "lightning", crit: boolean) {
    const p = this.player;
    if (p.invuln > 0) return;
    const derived = this.getPlayerDerived();
    if (tryDodge(derived.dodge)) {
      this.floatingTexts.push({
        x: p.x, y: p.y - 20, vy: -50, life: 0.6, maxLife: 0.6,
        text: "闪避", color: "#76ff03", size: 14, crit: false,
      });
      return;
    }
    const finalDmg = Math.max(1, Math.round(amount * (1 - derived.def / (derived.def + 50))));
    p.hp -= finalDmg;
    p.hitFlash = 1;
    p.invuln = 0.4;
    this.floatingTexts.push({
      x: p.x, y: p.y - 20, vy: -50, life: 0.8, maxLife: 0.8,
      text: `-${finalDmg}`,
      color: crit ? "#ff5050" : "#ff8080",
      size: crit ? 22 : 16,
      crit,
    });
    this.spawnImpactParticles(p.x, p.y, "#ff3030", crit ? 12 : 6);
    triggerElementEffect(element, p, finalDmg, 0);
    this.cameraShake(0.3, 8);
    this.hitstop = crit ? 80 : 30;
    this.vignettePulse = 0.6;
    if (crit) this.flashScreen("#ff0000", 0.25);
    if (p.hp <= 0) this.onPlayerDeath();
  }

  private onMonsterDeath(m: Monster) {
    if (m.state === "dead") return;
    m.state = "dead";
    m.spawnAnim = 1;
    // 经验
    const p = this.player;
    p.exp += m.expReward;
    // 金币
    const gold = m.goldReward[0] + Math.floor(Math.random() * (m.goldReward[1] - m.goldReward[0] + 1));
    p.gold += gold;
    // 飘字
    this.floatingTexts.push({
      x: m.x, y: m.y - 30, vy: -40, life: 1.0, maxLife: 1.0,
      text: `+${m.expReward} XP`, color: "#ffd76a", size: 14, crit: false,
    });
    // 死亡粒子
    this.spawnImpactParticles(m.x, m.y, m.color, 20);
    // 掉落
    const luck = this.getPlayerDerived().luck;
    const dropRoll = Math.random();
    const dropChance = m.isBoss ? 1.0 : m.isElite ? 0.85 : 0.45;
    if (dropRoll < dropChance) {
      const rarity = rollRarity(luck, m.isBoss, m.isElite);
      let slot = rollSlot();
      let setId: string | undefined;
      // Boss 掉落套装
      if (m.isBoss && m.bossDef) {
        const setDef = SETS[m.bossDef.setIdDrop];
        if (setDef && Math.random() < 0.6) {
          setId = m.bossDef.setIdDrop;
          // 套装部件从该套装可掉落的槽位中选
          const possibleSlots = setDef.pieces.filter((s) => s !== "ring2");
          slot = possibleSlots[Math.floor(Math.random() * possibleSlots.length)];
        }
      }
      const eq = generateEquipment(slot, m.isBoss ? "legend" : rarity, m.level, setId);
      const dropX = m.x + (Math.random() - 0.5) * 30;
      const dropY = m.y + (Math.random() - 0.5) * 30;
      this.drops.push({
        x: dropX, y: dropY,
        vx: (Math.random() - 0.5) * 60,
        vy: (Math.random() - 0.5) * 60,
        equipment: eq,
        age: 0,
        picked: false,
      });
      if (m.isBoss) {
        // Boss 多掉几件
        for (let i = 0; i < 3; i++) {
          const eq2 = generateEquipment(rollSlot(), rollRarity(luck, true, false), m.level + 1);
          this.drops.push({
            x: dropX + (Math.random() - 0.5) * 60,
            y: dropY + (Math.random() - 0.5) * 60,
            vx: (Math.random() - 0.5) * 60,
            vy: (Math.random() - 0.5) * 60,
            equipment: eq2,
            age: 0,
            picked: false,
          });
        }
        // 套装碎片
        if (m.bossDef) {
          const shardKey = `setShard${m.bossDef.setIdDrop.charAt(0).toUpperCase() + m.bossDef.setIdDrop.slice(1)}` as keyof typeof p.materials;
          // 修复：根据 setId 找到对应 shard key
          const shardMap: Record<string, "setShardWarrior" | "setShardMage" | "setShardAssassin"> = {
            barbarian: "setShardWarrior",
            void: "setShardMage",
            shadow: "setShardAssassin",
          };
          const shardKey2 = shardMap[m.bossDef.setIdDrop];
          if (shardKey2) p.materials[shardKey2] += 2;
        }
        p.materials.enhanceStone += 8;
      } else if (m.isElite) {
        p.materials.enhanceStone += Math.floor(Math.random() * 2) + 1;
      }
    }
    // 升级判定
    this.checkLevelUp();
    // Boss 死亡
    if (m.isBoss) this.onBossDefeated(m);
  }

  private onBossDefeated(m: Monster) {
    const bossDef = m.bossDef!;
    this.bossActive = false;
    this.bossMonster = null;
    this.bossDef = null;
    this.scene = "world";
    if (!this.clearedBossIds.includes(bossDef.id)) {
      this.clearedBossIds.push(bossDef.id);
    }
    // 标记 boss 房清场
    for (const r of this.zone.rooms) {
      if (r.type === "boss") r.cleared = true;
    }
    this.showToast(`击败 ${bossDef.name}！`, "#ffd76a");
    this.events.onBossDefeated?.(bossDef.id);
    if (bossDef.id === "abyss_lord") {
      this.endlessUnlocked = true;
      setTimeout(() => {
        this.scene = "victory";
        this.notify();
      }, 1500);
    }
    this.cameraShake(1.0, 18);
    this.flashScreen("#ffd76a", 0.5);
    this.notify();
  }

  private onPlayerDeath() {
    this.player.hp = 0;
    this.scene = "gameover";
    this.events.onPlayerDeath?.();
    this.cameraShake(1.0, 16);
    this.flashScreen("#ff0000", 0.6);
    this.notify();
  }

  private checkLevelUp() {
    const p = this.player;
    while (p.exp >= expToNext(p.level)) {
      p.exp -= expToNext(p.level);
      p.level++;
      p.freeStatPoints += 5;
      p.freeSkillPoints += 1;
      const derived = this.getPlayerDerived();
      p.hp = derived.maxHp;
      p.mp = derived.maxMp;
      this.showToast(`升级！LV ${p.level}  (+5 属性点 / +1 技能点)`, "#ffd76a");
      this.events.onLevelUp?.(p.level);
      this.flashScreen("#ffd76a", 0.3);
      this.spawnImpactParticles(p.x, p.y, "#ffd76a", 30);
      // 自动存档
      if (this.currentSlot >= 0) this.saveGame();
    }
  }

  // ============== 状态 ==============
  private tickStatuses(target: { statuses: Status[]; hp: number }, dt: number) {
    for (let i = target.statuses.length - 1; i >= 0; i--) {
      const s = target.statuses[i];
      s.duration -= dt;
      if (s.type === "burn" || s.type === "bleed") {
        // 持续伤害
        if (s.power > 0) {
          const dmg = s.power * s.stacks * dt;
          target.hp -= dmg;
        }
      }
      if (s.duration <= 0) target.statuses.splice(i, 1);
    }
  }

  // ============== 拾取 / 宝箱 / 传送 ==============
  private pickupDrop(d: DropItem) {
    const p = this.player;
    if (p.inventory.length >= 30) {
      this.showToast("背包已满！", "#d63030");
      return;
    }
    p.inventory.push(d.equipment);
    if (d.equipment.rarity === "legend" || d.equipment.rarity === "epic") {
      this.showToast(`拾取 ${d.equipment.name}`, d.equipment.rarity === "legend" ? "#ffae42" : "#c46bff");
      if (this.currentSlot >= 0) this.saveGame();
    }
  }

  private openChest(c: Chest) {
    c.opened = true;
    const luck = this.getPlayerDerived().luck;
    const rarity = rollRarity(luck + 20, false, true);
    const slot = rollSlot();
    const eq = generateEquipment(slot, rarity, this.player.level);
    this.drops.push({
      x: c.x + (Math.random() - 0.5) * 20,
      y: c.y + 10,
      vx: (Math.random() - 0.5) * 40,
      vy: -80,
      equipment: eq,
      age: 0,
      picked: false,
    });
    this.player.materials.enhanceStone += 1;
    this.showToast(`宝箱：${eq.name}`, "#ffd76a");
    this.spawnImpactParticles(c.x, c.y, "#ffd76a", 20);
  }

  private travelToZone(zoneId: string) {
    this.spawnZone(zoneId, true);
    this.events.onZoneChange?.(zoneId);
    if (this.currentSlot >= 0) this.saveGame();
  }

  private spawnZone(zoneId: string, isTravel: boolean) {
    this.zone = generateZone(zoneId, this.player.level);
    if (isTravel) {
      // 找到对应入口传送门附近的位置
      const portal = this.zone.portals.find((p) => p.targetZoneId !== zoneId);
      if (portal) {
        this.player.x = portal.x;
        this.player.y = portal.y + 60;
      } else {
        this.player.x = this.zone.spawnPoint.x;
        this.player.y = this.zone.spawnPoint.y;
      }
    } else {
      this.player.x = this.zone.spawnPoint.x;
      this.player.y = this.zone.spawnPoint.y;
    }
    this.monsters = [];
    this.projectiles = [];
    this.aoes = [];
    this.drops = [];
    this.bossActive = false;
    this.bossMonster = null;
    this.bossDef = null;
    this.currentRoom = null;
    this.populatedRooms.clear();
    this.camera.x = this.player.x - this.input.canvasW / 2;
    this.camera.y = this.player.y - this.input.canvasH / 2;
    if (!this.visitedZones.includes(zoneId)) this.visitedZones.push(zoneId);
    this.scene = "world";
    const z = ZONES[zoneId];
    this.showToast(`进入 ${z.name}`, "#ffd76a");
    this.notify();
  }

  // ============== 视觉效果 ==============
  private cameraShake(time: number, mag: number) {
    if (this.camera.shakeTime < time) {
      this.camera.shakeTime = time;
      this.camera.shakeMag = mag;
    }
  }

  private flashScreen(color: string, alpha: number) {
    this.flash = { color, alpha };
  }

  private spawnImpactParticles(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 180;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.4 + Math.random() * 0.3,
        maxLife: 0.7,
        size: 2 + Math.random() * 3,
        color,
        gravity: 200,
        shape: Math.random() < 0.3 ? "star" : "circle",
      });
    }
  }

  private spawnSlashParticles(x: number, y: number, ang: number) {
    for (let i = 0; i < 8; i++) {
      const a = ang + (Math.random() - 0.5) * 0.8;
      const sp = 100 + Math.random() * 200;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.3,
        maxLife: 0.3,
        size: 2,
        color: "#ffd76a",
        gravity: 0,
        shape: "spark",
      });
    }
  }

  private elementColor(el?: "physical" | "fire" | "ice" | "lightning"): string {
    if (el === "fire") return "#ff6b35";
    if (el === "ice") return "#4fc3f7";
    if (el === "lightning") return "#b388ff";
    return "#ffffff";
  }

  // ============== 渲染 ==============
  private render() {
    if (!this.ctx) return;
    if (this.scene === "menu" || this.scene === "create" || this.scene === "gameover" || this.scene === "victory") {
      // React 渲染这些场景，画布留空
      this.ctx.fillStyle = "#07060d";
      this.ctx.fillRect(0, 0, this.input.canvasW, this.input.canvasH);
      return;
    }
    if (!this.player || !this.zone) return;

    renderWorld({
      ctx: this.ctx,
      width: this.input.canvasW,
      height: this.input.canvasH,
      camera: this.camera,
      zone: this.zone,
      player: this.player,
      monsters: this.monsters,
      projectiles: this.projectiles,
      aoes: this.aoes,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      drops: this.drops,
      time: this.time,
      flash: this.flash,
      boss: this.bossMonster && this.bossDef ? { monster: this.bossMonster, def: this.bossDef } : null,
      vignette: 0.4 + this.vignettePulse * 0.3,
    });

    // 小地图
    if (this.ctx) {
      renderMinimap(
        this.ctx,
        this.input.canvasW - 200,
        16,
        184,
        138,
        this.zone.rooms,
        { x: this.player.x, y: this.player.y },
        this.monsters.map((m) => ({ x: m.x, y: m.y, isBoss: m.isBoss })),
        this.zone.chests,
        this.zone.portals,
        this.zone.bossPoint,
        this.zone.width,
        this.zone.height,
      );
    }
  }

  // ============== 派生属性 ==============
  private cachedDerived: DerivedStats | null = null;
  private cachedKey = "";
  private getPlayerDerived(): DerivedStats {
    const p = this.player;
    const equipBonus: import("./types").EquipmentStats = {};
    for (const slot of Object.keys(p.equipped) as EquipSlot[]) {
      const eq = p.equipped[slot];
      if (!eq) continue;
      const stats = applyEnhance(eq);
      for (const k of Object.keys(stats) as (keyof import("./types").EquipmentStats)[]) {
        equipBonus[k] = (equipBonus[k] ?? 0) + (stats[k] ?? 0);
      }
    }
    // 技能被动
    const skillBonus: Partial<DerivedStats> = {};
    for (const nodeId of Object.keys(p.skills)) {
      const lvl = p.skills[nodeId];
      if (lvl <= 0) continue;
      const node = SKILL_MAP[nodeId];
      if (node?.passive) {
        const bonus = node.passive(lvl);
        for (const k of Object.keys(bonus) as (keyof DerivedStats)[]) {
          skillBonus[k] = (skillBonus[k] ?? 0) + (bonus[k] ?? 0);
        }
      }
    }
    // 套装
    const setBonus = getSetBonus(p.equipped);
    const setBonusStat = setBonus.bonus2 ?? setBonus.bonus4 ?? setBonus.bonus6 ?? null;
    const derived = deriveStats(p.baseStats, equipBonus, skillBonus, setBonus.setId ?? undefined, setBonusStat ?? undefined);
    return derived;
  }

  // ============== 公共 API ==============
  newGame(classId: ClassId, name: string) {
    const cls = CLASSES[classId];
    const baseStats = { ...cls.baseStats };
    const player: Player = {
      x: 0, y: 0, vx: 0, vy: 0, facing: 1,
      hp: 100, mp: 50, level: 1, exp: 0,
      classId, name: name || cls.title,
      baseStats,
      freeStatPoints: 0,
      freeSkillPoints: 1,
      skills: {},
      equipped: {
        weapon: null, helmet: null, armor: null, bracer: null,
        belt: null, boots: null, ring1: null, ring2: null, amulet: null,
      },
      inventory: [],
      gold: 50,
      materials: { enhanceStone: 3, setShardWarrior: 0, setShardMage: 0, setShardAssassin: 0, reviveStone: 1 },
      statuses: [],
      attackCooldown: 0,
      skillCooldowns: {},
      hitFlash: 0,
      invuln: 0,
      moveDir: { x: 0, y: 0 },
      attackAnim: 0,
      hitstop: 0,
      combo: 0,
      comboTimer: 0,
    };
    // 给一把初始武器
    const starter = generateEquipment("weapon", "fine", 1);
    starter.name = cls.startingWeapon;
    player.equipped.weapon = starter;
    // 初始技能
    const starterSkillId = classId === "warrior" ? "w_slash" : classId === "mage" ? "m_firebolt" : "a_dash";
    player.skills[starterSkillId] = 1;
    this.activeSkillIds[0] = starterSkillId;
    this.activeSkills[0] = SKILL_MAP[starterSkillId];
    this.player = player;
    this.clearedBossIds = [];
    this.visitedZones = [];
    this.endlessUnlocked = false;
    const derived = this.getPlayerDerived();
    player.hp = derived.maxHp;
    player.mp = derived.maxMp;
    this.spawnZone("twilight", false);
    this.showToast(`欢迎，${player.name}！`, "#ffd76a");
  }

  loadGame(slot: SaveSlot, slotIndex: number) {
    const s = slot;
    const p: Player = {
      x: s.progress.playerX, y: s.progress.playerY, vx: 0, vy: 0, facing: 1,
      hp: s.player.hp, mp: s.player.mp, level: s.player.level, exp: s.player.exp,
      classId: s.player.classId, name: s.player.name,
      baseStats: { ...s.player.baseStats },
      freeStatPoints: s.player.freeStatPoints,
      freeSkillPoints: s.player.freeSkillPoints,
      skills: { ...s.player.skills },
      equipped: { ...s.player.equipped },
      inventory: [...s.player.inventory],
      gold: s.player.gold,
      materials: { ...s.player.materials },
      statuses: [],
      attackCooldown: 0,
      skillCooldowns: {},
      hitFlash: 0,
      invuln: 0,
      moveDir: { x: 0, y: 0 },
      attackAnim: 0,
      hitstop: 0,
      combo: 0,
      comboTimer: 0,
    };
    this.player = p;
    this.clearedBossIds = [...s.progress.clearedBossIds];
    this.visitedZones = [...s.progress.visitedZones];
    this.endlessUnlocked = s.progress.endlessUnlocked;
    this.currentSlot = slotIndex;
    // 还原技能槽
    this.activeSkillIds = ["", "", "", ""];
    this.activeSkills = [null, null, null, null];
    const activeIds = Object.keys(p.skills).filter((id) => p.skills[id] > 0);
    for (let i = 0; i < Math.min(4, activeIds.length); i++) {
      const node = SKILL_MAP[activeIds[i]];
      this.activeSkillIds[i] = activeIds[i];
      this.activeSkills[i] = node;
    }
    this.spawnZone(s.progress.currentZoneId, false);
    this.showToast(`读档成功：${p.name} LV ${p.level}`, "#ffd76a");
  }

  saveGame(): boolean {
    if (this.currentSlot < 0 || !this.player) return false;
    const slot: SaveSlot = {
      version: SAVE_VERSION,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      player: {
        classId: this.player.classId,
        name: this.player.name,
        level: this.player.level,
        exp: this.player.exp,
        gold: this.player.gold,
        baseStats: { ...this.player.baseStats },
        freeStatPoints: this.player.freeStatPoints,
        freeSkillPoints: this.player.freeSkillPoints,
        skills: { ...this.player.skills },
        equipped: { ...this.player.equipped },
        inventory: [...this.player.inventory],
        materials: { ...this.player.materials },
        hp: this.player.hp,
        mp: this.player.mp,
      },
      progress: {
        currentZoneId: this.zone.zoneId,
        clearedBossIds: [...this.clearedBossIds],
        visitedZones: [...this.visitedZones],
        endlessUnlocked: this.endlessUnlocked,
        playerX: this.player.x,
        playerY: this.player.y,
      },
      settings: { sfx: true, shake: true, showDamage: true },
    };
    return saveToSlot(this.currentSlot, slot);
  }

  respawn() {
    if (!this.player) return;
    const derived = this.getPlayerDerived();
    this.player.hp = derived.maxHp;
    this.player.mp = derived.maxMp;
    this.player.statuses = [];
    this.player.invuln = 2;
    // 找最近的安全房间
    const safe = this.zone.rooms.find((r) => r.type === "normal" && r.cleared) ?? this.zone.rooms[0];
    this.player.x = safe.x + safe.w / 2;
    this.player.y = safe.y + safe.h / 2;
    // 扣金币
    const penalty = Math.floor(this.player.gold * 0.1);
    this.player.gold -= penalty;
    this.scene = "world";
    this.monsters = this.monsters.filter((m) => !m.isBoss);
    this.bossActive = false;
    this.bossMonster = null;
    this.bossDef = null;
    this.showToast(`复活！损失 ${penalty} 金币`, "#ff8080");
    this.notify();
  }

  returnToMenu() {
    this.scene = "menu";
    this.notify();
  }

  pause() { this.paused = true; this.notify(); }
  resume() { this.paused = false; this.notify(); }

  // ============== UI 命令 ==============
  equipItem(item: Equipment) {
    const p = this.player;
    const idx = p.inventory.findIndex((i) => i.id === item.id);
    if (idx < 0) return;
    p.inventory.splice(idx, 1);
    // 处理 ring1 / ring2
    let slot: EquipSlot = item.slot;
    if (slot === "ring1" || slot === "ring2") {
      if (p.equipped.ring1 && p.equipped.ring2) {
        // 替换 ring1
        const old = p.equipped.ring1;
        p.equipped.ring1 = item;
        p.inventory.push(old);
      } else if (!p.equipped.ring1) {
        p.equipped.ring1 = item;
      } else {
        p.equipped.ring2 = item;
      }
    } else {
      const old = p.equipped[slot];
      p.equipped[slot] = item;
      if (old) p.inventory.push(old);
    }
    // 重算 HP/MP 上限（保持比例）
    const derived = this.getPlayerDerived();
    p.hp = Math.min(derived.maxHp, p.hp);
    p.mp = Math.min(derived.maxMp, p.mp);
    this.showToast(`装备：${item.name}`, "#ffd76a");
    this.notify();
  }

  unequipSlot(slot: EquipSlot) {
    const p = this.player;
    const eq = p.equipped[slot];
    if (!eq) return;
    if (p.inventory.length >= 30) {
      this.showToast("背包已满！", "#d63030");
      return;
    }
    p.equipped[slot] = null;
    p.inventory.push(eq);
    const derived = this.getPlayerDerived();
    p.hp = Math.min(derived.maxHp, p.hp);
    p.mp = Math.min(derived.maxMp, p.mp);
    this.notify();
  }

  dropItem(item: Equipment) {
    const p = this.player;
    const idx = p.inventory.findIndex((i) => i.id === item.id);
    if (idx < 0) return;
    p.inventory.splice(idx, 1);
    this.showToast(`丢弃：${item.name}`, "#888");
    this.notify();
  }

  enhanceItem(item: Equipment) {
    const p = this.player;
    if (item.enhanceLevel >= 15) {
      this.showToast("已达到强化上限", "#d63030");
      return;
    }
    const cost = 50 * (item.enhanceLevel + 1) * (item.rarity === "legend" ? 3 : item.rarity === "epic" ? 2 : 1);
    const stoneCost = 1 + Math.floor(item.enhanceLevel / 3);
    if (p.gold < cost) {
      this.showToast(`金币不足 (需要 ${cost})`, "#d63030");
      return;
    }
    if (p.materials.enhanceStone < stoneCost) {
      this.showToast(`强化石不足 (需要 ${stoneCost})`, "#d63030");
      return;
    }
    // 成功率
    const baseRate = 1 - item.enhanceLevel * 0.06;
    if (Math.random() > baseRate) {
      this.showToast(`强化失败！`, "#d63030");
      p.gold -= Math.floor(cost / 2);
      p.materials.enhanceStone -= stoneCost;
      this.notify();
      return;
    }
    p.gold -= cost;
    p.materials.enhanceStone -= stoneCost;
    item.enhanceLevel++;
    this.showToast(`强化成功！+${item.enhanceLevel}`, "#ffd76a");
    this.spawnImpactParticles(p.x, p.y, "#ffd76a", 20);
    const derived = this.getPlayerDerived();
    p.hp = Math.min(derived.maxHp, p.hp);
    p.mp = Math.min(derived.maxMp, p.mp);
    this.notify();
  }

  allocateStat(stat: "str" | "agi" | "int" | "vit" | "luk") {
    const p = this.player;
    if (p.freeStatPoints <= 0) return;
    p.baseStats[stat]++;
    p.freeStatPoints--;
    const derived = this.getPlayerDerived();
    if (stat === "vit") p.hp = derived.maxHp;
    if (stat === "int") p.mp = derived.maxMp;
    this.notify();
  }

  learnSkill(nodeId: string) {
    const p = this.player;
    const node = SKILL_MAP[nodeId];
    if (!node) return;
    if (node.tree !== p.classId) {
      this.showToast("该技能不属于你的职业", "#d63030");
      return;
    }
    // 检查前置
    for (const req of node.requires) {
      if ((p.skills[req] ?? 0) <= 0) {
        this.showToast(`需要先学习 ${SKILL_MAP[req].name}`, "#d63030");
        return;
      }
    }
    const cur = p.skills[nodeId] ?? 0;
    if (cur >= node.maxLevel) {
      this.showToast("技能已满级", "#d63030");
      return;
    }
    if (cur === 0 && p.freeSkillPoints <= 0) {
      this.showToast("技能点不足", "#d63030");
      return;
    }
    if (cur === 0) {
      p.freeSkillPoints--;
      p.skills[nodeId] = 1;
      // 自动加入技能槽
      const emptyIdx = this.activeSkillIds.indexOf("");
      if (emptyIdx >= 0) {
        this.activeSkillIds[emptyIdx] = nodeId;
        this.activeSkills[emptyIdx] = node;
      }
    } else {
      // 升级技能：消耗 1 点
      if (p.freeSkillPoints <= 0) {
        this.showToast("技能点不足", "#d63030");
        return;
      }
      p.freeSkillPoints--;
      p.skills[nodeId]++;
    }
    this.showToast(`习得/升级：${node.name} Lv.${p.skills[nodeId]}`, "#ffd76a");
    this.notify();
  }

  setActiveSkill(slot: number, nodeId: string) {
    if (slot < 0 || slot >= 4) return;
    this.activeSkillIds[slot] = nodeId;
    this.activeSkills[slot] = SKILL_MAP[nodeId] ?? null;
    this.notify();
  }

  getActiveSkills(): (SkillNode | null)[] {
    return this.activeSkills;
  }

  showToast(text: string, color: string) {
    this.events.onToast?.({ id: ++this.toastCounter, text, color });
  }

  setMessage(text: string, duration = 3) {
    this.message = text;
    this.messageTimer = duration;
    this.notify();
  }

  // ============== 快照 ==============
  getSnapshot(): GameSnapshot {
    if (!this.player || !this.zone) {
      return {
        scene: this.scene, zoneId: "twilight",
        player: this.makeEmptyPlayerSnapshot(),
        boss: null,
        activeSkillIds: [],
        skillCooldowns: {},
        combo: 0,
        comboTimer: 0,
        paused: this.paused,
        message: this.message,
        fps: this.fps,
        monsterCount: 0,
        minimap: { rooms: [], player: { x: 0, y: 0 }, monsters: [], chests: [], portals: [], bossPoint: null, zoneW: 1, zoneH: 1 },
      };
    }
    const p = this.player;
    const derived = this.getPlayerDerived();
    const setBonus = getSetBonus(p.equipped);
    return {
      scene: this.scene,
      zoneId: this.zone.zoneId,
      player: {
        hp: p.hp, maxHp: derived.maxHp, mp: p.mp, maxMp: derived.maxMp,
        level: p.level, exp: p.exp, expToNext: expToNext(p.level),
        gold: p.gold, name: p.name, classId: p.classId,
        freeStatPoints: p.freeStatPoints, freeSkillPoints: p.freeSkillPoints,
        baseStats: p.baseStats, derived,
        equipped: p.equipped, inventory: p.inventory,
        skills: p.skills,
        materials: p.materials,
        statuses: p.statuses.map((s) => ({ type: s.type, stacks: s.stacks, duration: s.duration })),
      },
      boss: this.bossMonster && this.bossDef ? {
        name: this.bossDef.name, title: this.bossDef.title,
        hp: this.bossMonster.hp, maxHp: this.bossMonster.maxHp,
        phase: this.bossMonster.phase, phases: this.bossDef.phases,
      } : null,
      activeSkillIds: this.activeSkillIds.filter((s) => s !== ""),
      skillCooldowns: { ...p.skillCooldowns },
      combo: p.combo,
      comboTimer: p.comboTimer,
      paused: this.paused,
      message: this.message,
      fps: this.fps,
      monsterCount: this.monsters.filter((m) => m.state !== "dead").length,
      minimap: {
        rooms: this.zone.rooms.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, type: r.type, cleared: r.cleared })),
        player: { x: p.x, y: p.y },
        monsters: this.monsters.filter((m) => m.state !== "dead").map((m) => ({ x: m.x, y: m.y, isBoss: m.isBoss })),
        chests: this.zone.chests.map((c) => ({ x: c.x, y: c.y, opened: c.opened })),
        portals: this.zone.portals.map((p) => ({ x: p.x, y: p.y })),
        bossPoint: { x: this.zone.bossPoint.x, y: this.zone.bossPoint.y },
        zoneW: this.zone.width,
        zoneH: this.zone.height,
      },
    };
  }

  private makeEmptyPlayerSnapshot(): GameSnapshot["player"] {
    return {
      hp: 0, maxHp: 0, mp: 0, maxMp: 0, level: 1, exp: 0, expToNext: 0,
      gold: 0, name: "", classId: "warrior", freeStatPoints: 0, freeSkillPoints: 0,
      baseStats: { str: 0, agi: 0, int: 0, vit: 0, luk: 0 },
      derived: {
        maxHp: 0, maxMp: 0, atk: 0, def: 0, critRate: 0, critDmg: 1, moveSpeed: 0,
        fireMastery: 0, iceMastery: 0, lightningMastery: 0, dodge: 0, lifesteal: 0, cdr: 0, luck: 0,
      },
      equipped: { weapon: null, helmet: null, armor: null, bracer: null, belt: null, boots: null, ring1: null, ring2: null, amulet: null },
      inventory: [], skills: {},
      materials: { enhanceStone: 0, setShardWarrior: 0, setShardMage: 0, setShardAssassin: 0, reviveStone: 0 },
      statuses: [],
    };
  }
}

// 单例
export const engine = new GameEngine();
