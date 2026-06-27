// ============================================
// 幻境征途 · Canvas 渲染
// ============================================
import type {
  AoEZone,
  BossDefinition,
  Chest,
  DropItem,
  FloatingText,
  Monster,
  Particle,
  Player,
  Portal,
  Projectile,
  Room,
  ZoneState,
} from "./types";
import { RARITY_COLORS, ZONES } from "./data";

// ============ 像素精灵绘制 ============
function drawPlayerSprite(ctx: CanvasRenderingContext2D, p: Player, t: number) {
  const cls = p.classId;
  const baseColor =
    cls === "warrior" ? "#d63030" : cls === "mage" ? "#4fc3f7" : "#76ff03";
  const accent =
    cls === "warrior" ? "#ff8a65" : cls === "mage" ? "#b388ff" : "#c46bff";

  ctx.save();
  ctx.translate(p.x, p.y);
  // 影子
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(0, 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 走路晃动
  const moving = Math.abs(p.moveDir.x) + Math.abs(p.moveDir.y) > 0.1;
  const bob = moving ? Math.sin(t * 0.018) * 1.5 : Math.sin(t * 0.005) * 0.5;
  ctx.translate(0, bob);

  // 受击闪白
  if (p.hitFlash > 0) {
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 12;
  }

  // 身体（像素方块组合）
  const px = 3;
  // 腿
  ctx.fillStyle = "#2a2030";
  ctx.fillRect(-5, 6, 4, 6);
  ctx.fillRect(1, 6, 4, 6);
  // 身体
  ctx.fillStyle = baseColor;
  ctx.fillRect(-7, -4, 14, 12);
  // 高光
  ctx.fillStyle = accent;
  ctx.fillRect(-7, -4, 14, 2);
  // 头
  ctx.fillStyle = "#e0c0a0";
  ctx.fillRect(-5, -12, 10, 8);
  // 头发/帽子
  ctx.fillStyle = accent;
  ctx.fillRect(-6, -14, 12, 4);
  // 眼睛
  ctx.fillStyle = "#000";
  const eyeOff = p.facing > 0 ? 1 : -1;
  ctx.fillRect(-3 + eyeOff, -9, 2, 2);
  ctx.fillRect(1 + eyeOff, -9, 2, 2);
  // 武器
  ctx.fillStyle = "#cfcfcf";
  if (cls === "warrior") {
    ctx.fillRect(7, -6, 3, 14);
    ctx.fillStyle = "#8a6e1f";
    ctx.fillRect(6, 0, 5, 2);
  } else if (cls === "mage") {
    ctx.fillRect(8, -10, 2, 18);
    ctx.fillStyle = "#b388ff";
    ctx.beginPath();
    ctx.arc(9, -12, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "#cfcfcf";
    ctx.fillRect(7, -2, 6, 2);
    ctx.fillRect(7, 2, 6, 2);
  }

  // 攻击动画：挥砍弧
  if (p.attackAnim > 0) {
    const a = (1 - p.attackAnim) * Math.PI * 1.3 - Math.PI * 0.4;
    const dir = p.facing > 0 ? 1 : -1;
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 24, a, a + Math.PI * 0.6 * dir);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,215,106,0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 30, a, a + Math.PI * 0.6 * dir);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMonsterSprite(ctx: CanvasRenderingContext2D, m: Monster, t: number) {
  ctx.save();
  ctx.translate(m.x, m.y);

  // 影子
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(0, m.size * 0.7, m.size * 0.7, m.size * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();

  // 出生动画：从小放大
  const spawnScale = m.spawnAnim < 1 ? 0.3 + m.spawnAnim * 0.7 : 1;
  ctx.scale(spawnScale, spawnScale);

  const bob = Math.sin(t * 0.012 + m.x * 0.1) * 1.5;
  ctx.translate(0, bob);

  // 受击闪白
  const flash = m.hitFlash > 0;

  const s = m.size;
  const drawSprite = () => {
    switch (m.sprite) {
      case "blob": {
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, s, s * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.beginPath();
        ctx.ellipse(-s * 0.3, -s * 0.3, s * 0.3, s * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#000";
        ctx.fillRect(-4, -2, 2, 3);
        ctx.fillRect(2, -2, 2, 3);
        break;
      }
      case "bat": {
        const wing = Math.sin(t * 0.04) * 0.5 + 0.5;
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 0.5, s * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // 翅膀
        ctx.beginPath();
        ctx.moveTo(-2, 0);
        ctx.lineTo(-s - 6, -2 - wing * 6);
        ctx.lineTo(-s - 2, 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(s + 6, -2 - wing * 6);
        ctx.lineTo(s + 2, 2);
        ctx.fill();
        ctx.fillStyle = "#ff3030";
        ctx.fillRect(-3, -1, 2, 2);
        ctx.fillRect(1, -1, 2, 2);
        break;
      }
      case "skeleton": {
        ctx.fillStyle = m.color;
        // 头
        ctx.fillRect(-5, -s, 10, 8);
        ctx.fillStyle = "#000";
        ctx.fillRect(-3, -s + 2, 2, 3);
        ctx.fillRect(1, -s + 2, 2, 3);
        // 肋骨
        ctx.fillStyle = m.color;
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(-6, -s + 10 + i * 4, 12, 2);
        }
        // 腿
        ctx.fillRect(-4, 4, 3, 8);
        ctx.fillRect(1, 4, 3, 8);
        // 弓
        if (m.archetypeId === "archer") {
          ctx.strokeStyle = "#8a6a3a";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(8, 0, 8, -Math.PI / 2, Math.PI / 2);
          ctx.stroke();
        }
        break;
      }
      case "spider": {
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, s, s * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        // 腿
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI - Math.PI * 0.1;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * (s + 8), Math.sin(a) * (s + 8));
          ctx.moveTo(0, 0);
          ctx.lineTo(-Math.cos(a) * (s + 8), Math.sin(a) * (s + 8));
          ctx.stroke();
        }
        ctx.fillStyle = "#ff3030";
        ctx.fillRect(-3, -2, 2, 2);
        ctx.fillRect(1, -2, 2, 2);
        break;
      }
      case "ghost": {
        ctx.fillStyle = `rgba(179, 136, 255, 0.7)`;
        ctx.beginPath();
        ctx.arc(0, -2, s, Math.PI, 0);
        ctx.lineTo(s, s);
        for (let i = 0; i < 3; i++) {
          ctx.quadraticCurveTo(s - i * s * 0.7 - s * 0.35, s + 4, s - (i + 1) * s * 0.7, s);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(-3, -3, 1.5, 0, Math.PI * 2);
        ctx.arc(3, -3, 1.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "wisp": {
        const pulse = Math.sin(t * 0.02) * 0.3 + 0.7;
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 2);
        grad.addColorStop(0, `rgba(255, 200, 100, ${pulse})`);
        grad.addColorStop(0.4, `rgba(255, 107, 53, ${pulse * 0.6})`);
        grad.addColorStop(1, "rgba(255, 107, 53, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, s * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff8a0";
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "golem": {
        ctx.fillStyle = m.color;
        ctx.fillRect(-s, -s, s * 2, s * 2);
        ctx.fillStyle = "rgba(0,0,0,0.4)";
        ctx.fillRect(-s + 3, -s + 3, 4, 4);
        ctx.fillRect(s - 7, -s + 3, 4, 4);
        ctx.fillRect(-3, 0, 6, 3);
        // 裂纹火光
        ctx.fillStyle = "#ff6b35";
        ctx.fillRect(-s + 2, s - 4, 4, 2);
        ctx.fillRect(s - 6, s - 4, 4, 2);
        ctx.fillRect(-2, s - 2, 4, 2);
        break;
      }
    }
  };

  if (flash) {
    ctx.shadowColor = "#fff";
    ctx.shadowBlur = 10;
    ctx.globalCompositeOperation = "source-over";
    drawSprite();
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillRect(-m.size * 2, -m.size * 2, m.size * 4, m.size * 4);
  } else {
    drawSprite();
  }

  ctx.restore();

  // 血条
  if (m.hp < m.maxHp && m.state !== "dead") {
    const w = Math.max(28, m.size * 2);
    const x = m.x - w / 2;
    const y = m.y - m.size - 12;
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(x - 1, y - 1, w + 2, 5);
    ctx.fillStyle = m.isBoss ? "#ffae42" : m.isElite ? "#c46bff" : "#d63030";
    ctx.fillRect(x, y, w * (m.hp / m.maxHp), 3);
  }

  // 精英标记
  if (m.isElite && !m.isBoss) {
    ctx.fillStyle = "#c46bff";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("★", m.x, m.y - m.size - 16);
  }

  // 状态图标
  const statuses = m.statuses;
  if (statuses.length > 0) {
    let sx = m.x - statuses.length * 5;
    for (const st of statuses) {
      const color =
        st.type === "burn" ? "#ff6b35" :
        st.type === "chill" ? "#4fc3f7" :
        st.type === "shock" ? "#b388ff" :
        st.type === "stun" ? "#ffd76a" :
        "#d63030";
      ctx.fillStyle = color;
      ctx.fillRect(sx, m.y - m.size - 22, 4, 4);
      sx += 6;
    }
  }
}

function drawBossSprite(ctx: CanvasRenderingContext2D, m: Monster, boss: BossDefinition, t: number) {
  ctx.save();
  ctx.translate(m.x, m.y);

  // 影子
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.beginPath();
  ctx.ellipse(0, 50, 60, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  const flash = m.hitFlash > 0;
  const bob = Math.sin(t * 0.008) * 3;
  ctx.translate(0, bob);

  const drawBoss = () => {
    switch (boss.sprite) {
      case "guardian": {
        // 树形 Boss
        ctx.fillStyle = "#2a1a10";
        ctx.fillRect(-12, -40, 24, 80); // 主干
        ctx.fillStyle = boss.color;
        // 树冠
        ctx.beginPath();
        ctx.arc(-30, -50, 30, 0, Math.PI * 2);
        ctx.arc(30, -50, 30, 0, Math.PI * 2);
        ctx.arc(0, -70, 36, 0, Math.PI * 2);
        ctx.fill();
        // 眼睛
        ctx.fillStyle = boss.accentColor;
        ctx.beginPath();
        ctx.arc(-12, -20, 5, 0, Math.PI * 2);
        ctx.arc(12, -20, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#000";
        ctx.beginPath();
        ctx.arc(-12, -20, 2, 0, Math.PI * 2);
        ctx.arc(12, -20, 2, 0, Math.PI * 2);
        ctx.fill();
        // 根须
        ctx.strokeStyle = "#2a1a10";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-12, 30);
        ctx.lineTo(-30, 50);
        ctx.moveTo(12, 30);
        ctx.lineTo(30, 50);
        ctx.stroke();
        break;
      }
      case "golem": {
        // 火焰魔像
        ctx.fillStyle = boss.color;
        ctx.fillRect(-40, -50, 80, 100);
        // 头
        ctx.fillRect(-25, -75, 50, 35);
        // 火焰裂纹
        ctx.fillStyle = boss.accentColor;
        ctx.fillRect(-20, -40, 8, 40);
        ctx.fillRect(12, -40, 8, 40);
        ctx.fillRect(-5, -10, 10, 50);
        // 眼睛
        ctx.fillStyle = "#fff";
        ctx.fillRect(-15, -65, 6, 6);
        ctx.fillRect(9, -65, 6, 6);
        // 手臂
        ctx.fillStyle = boss.color;
        ctx.fillRect(-65, -30, 25, 50);
        ctx.fillRect(40, -30, 25, 50);
        break;
      }
      case "phantom": {
        // 虚空幻影
        const pulse = Math.sin(t * 0.05) * 0.3 + 0.7;
        ctx.fillStyle = `rgba(106, 58, 170, ${pulse})`;
        ctx.beginPath();
        ctx.moveTo(0, -60);
        ctx.quadraticCurveTo(40, -40, 35, 20);
        ctx.quadraticCurveTo(20, 50, 0, 40);
        ctx.quadraticCurveTo(-20, 50, -35, 20);
        ctx.quadraticCurveTo(-40, -40, 0, -60);
        ctx.fill();
        // 镜面
        ctx.fillStyle = boss.accentColor;
        ctx.beginPath();
        ctx.ellipse(-12, -30, 5, 8, 0, 0, Math.PI * 2);
        ctx.ellipse(12, -30, 5, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.ellipse(-12, -30, 2, 4, 0, 0, Math.PI * 2);
        ctx.ellipse(12, -30, 2, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "lord": {
        // 深渊君主
        ctx.fillStyle = "#0a0510";
        ctx.beginPath();
        ctx.arc(0, 0, 55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = boss.color;
        ctx.beginPath();
        ctx.arc(0, 0, 50, 0, Math.PI * 2);
        ctx.fill();
        // 王冠
        ctx.fillStyle = boss.accentColor;
        ctx.beginPath();
        ctx.moveTo(-40, -55);
        ctx.lineTo(-30, -75);
        ctx.lineTo(-15, -60);
        ctx.lineTo(0, -80);
        ctx.lineTo(15, -60);
        ctx.lineTo(30, -75);
        ctx.lineTo(40, -55);
        ctx.closePath();
        ctx.fill();
        // 火焰眼
        const eyePulse = Math.sin(t * 0.1) * 0.5 + 0.5;
        ctx.fillStyle = `rgba(255, 69, 0, ${0.7 + eyePulse * 0.3})`;
        ctx.beginPath();
        ctx.ellipse(-15, -10, 8, 5, 0, 0, Math.PI * 2);
        ctx.ellipse(15, -10, 8, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        // 嘴
        ctx.fillStyle = boss.accentColor;
        ctx.beginPath();
        ctx.moveTo(-20, 15);
        ctx.lineTo(-10, 30);
        ctx.lineTo(0, 18);
        ctx.lineTo(10, 30);
        ctx.lineTo(20, 15);
        ctx.fill();
        // 周围光环
        ctx.strokeStyle = `rgba(255, 69, 0, ${0.3 + eyePulse * 0.2})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(0, 0, 65 + i * 8 + eyePulse * 4, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }
    }
  };

  if (flash) {
    ctx.shadowColor = "#fff";
    ctx.shadowBlur = 20;
    drawBoss();
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(-80, -100, 160, 200);
  } else {
    drawBoss();
  }
  ctx.restore();
}

function drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile) {
  ctx.save();
  // 拖尾
  ctx.fillStyle = p.color;
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.arc(p.x - p.vx * 0.5, p.y - p.vy * 0.5, p.radius * 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // 主体
  const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 1.6);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.5, p.color);
  grad.addColorStop(1, "transparent");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAoE(ctx: CanvasRenderingContext2D, a: AoEZone, t: number) {
  ctx.save();
  const progress = 1 - a.life / a.maxLife;
  if (a.type === "circle") {
    // 警告圈
    if (a.life > a.maxLife * 0.5) {
      ctx.strokeStyle = a.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const grad = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, a.radius);
      grad.addColorStop(0, `${a.color}cc`);
      grad.addColorStop(0.7, `${a.color}66`);
      grad.addColorStop(1, "transparent");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (a.type === "beam") {
    const ang = a.angle ?? 0;
    const len = a.length ?? 200;
    ctx.translate(a.x, a.y);
    ctx.rotate(ang);
    const grad = ctx.createLinearGradient(0, -8, 0, 8);
    grad.addColorStop(0, "transparent");
    grad.addColorStop(0.5, `${a.color}cc`);
    grad.addColorStop(1, "transparent");
    ctx.fillStyle = grad;
    ctx.fillRect(0, -8, len, 16);
    // 中心亮线
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, -2, len, 4);
  }
  ctx.restore();
}

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle) {
  const alpha = p.life / p.maxLife;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = p.color;
  if (p.shape === "circle") {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.shape === "square") {
    ctx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
  } else if (p.shape === "spark") {
    ctx.fillRect(p.x - p.size, p.y - 1, p.size * 2, 2);
    ctx.fillRect(p.x - 1, p.y - p.size, 2, p.size * 2);
  } else if (p.shape === "star") {
    ctx.translate(p.x, p.y);
    ctx.rotate(p.life * 0.1);
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? p.size : p.size * 0.4;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawFloatingText(ctx: CanvasRenderingContext2D, f: FloatingText) {
  const alpha = Math.min(1, f.life / f.maxLife * 1.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `bold ${f.size}px "ZCOOL KuaiLe", sans-serif`;
  ctx.textAlign = "center";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0,0,0,0.85)";
  ctx.strokeText(f.text, f.x, f.y);
  ctx.fillStyle = f.color;
  if (f.crit) {
    ctx.shadowColor = f.color;
    ctx.shadowBlur = 8;
  }
  ctx.fillText(f.text, f.x, f.y);
  ctx.restore();
}

function drawChest(ctx: CanvasRenderingContext2D, c: Chest, t: number) {
  ctx.save();
  ctx.translate(c.x, c.y);
  if (c.opened) {
    ctx.fillStyle = "#3a2818";
    ctx.fillRect(-12, -4, 24, 12);
    ctx.fillStyle = "#1a0e08";
    ctx.fillRect(-12, -10, 24, 8);
  } else {
    const bob = Math.sin(t * 0.005 + c.x) * 2;
    ctx.translate(0, bob);
    const color = RARITY_COLORS[c.rarity];
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#5a3a20";
    ctx.fillRect(-14, -8, 28, 16);
    ctx.fillStyle = color;
    ctx.fillRect(-14, -12, 28, 6);
    ctx.fillStyle = "#ffd76a";
    ctx.fillRect(-2, -4, 4, 6);
  }
  ctx.restore();
}

function drawPortal(ctx: CanvasRenderingContext2D, p: Portal, t: number) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const pulse = Math.sin(t * 0.008) * 0.3 + 0.7;
  for (let i = 0; i < 4; i++) {
    const r = 18 + i * 6 + Math.sin(t * 0.01 + i) * 3;
    ctx.strokeStyle = `rgba(90, 169, 255, ${pulse * (1 - i * 0.2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
  grad.addColorStop(0, `rgba(180, 220, 255, ${pulse * 0.5})`);
  grad.addColorStop(1, "transparent");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDropItem(ctx: CanvasRenderingContext2D, d: DropItem, t: number) {
  ctx.save();
  const bob = Math.sin(t * 0.008 + d.equipment.id.length) * 2;
  ctx.translate(d.x, d.y + bob);
  const color = RARITY_COLORS[d.equipment.rarity];
  // 光晕
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.fillStyle = color;
  ctx.fillRect(-6, -6, 12, 12);
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillRect(-5, -5, 4, 4);
  ctx.restore();
}

// ============ 主渲染函数 ============
export interface RenderOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  camera: { x: number; y: number; shakeX: number; shakeY: number };
  zone: ZoneState;
  player: Player;
  monsters: Monster[];
  projectiles: Projectile[];
  aoes: AoEZone[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  drops: DropItem[];
  time: number;
  flash: { color: string; alpha: number } | null;
  boss: { monster: Monster; def: BossDefinition } | null;
  vignette: number;
}

export function renderWorld(opts: RenderOptions) {
  const { ctx, width, height, camera, zone, player, monsters, projectiles, aoes, particles, floatingTexts, drops, time, flash, boss, vignette } = opts;

  const zoneDef = ZONES[zone.zoneId];

  // 清屏
  ctx.fillStyle = zoneDef.wallColor;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(-camera.x + camera.shakeX, -camera.y + camera.shakeY);

  // 绘制房间地板
  for (const r of zone.rooms) {
    // 地板渐变
    const grad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    grad.addColorStop(0, zoneDef.floor);
    grad.addColorStop(1, zoneDef.floorAccent);
    ctx.fillStyle = grad;
    ctx.fillRect(r.x, r.y, r.w, r.h);

    // 地砖纹理
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    for (let x = r.x; x < r.x + r.w; x += 32) {
      ctx.fillRect(x, r.y, 1, r.h);
    }
    for (let y = r.y; y < r.y + r.h; y += 32) {
      ctx.fillRect(r.x, y, r.w, 1);
    }

    // 房间类型装饰
    if (r.type === "boss" && !r.cleared) {
      // Boss 房有暗红地面
      ctx.fillStyle = "rgba(180, 30, 60, 0.18)";
      ctx.fillRect(r.x, r.y, r.w, r.h);
    } else if (r.type === "treasure") {
      ctx.fillStyle = "rgba(255, 215, 106, 0.08)";
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
  }

  // 走廊地板
  for (const c of zone.corridors) {
    ctx.fillStyle = zoneDef.floor;
    ctx.fillRect(c.x, c.y, c.w, c.h);
  }

  // 绘制墙壁
  ctx.fillStyle = zoneDef.wallColor;
  ctx.strokeStyle = "rgba(0,0,0,0.6)";
  ctx.lineWidth = 1;
  const gridStep = 16;
  for (const key of zone.walls) {
    const [wx, wy] = key.split(",").map(Number);
    ctx.fillRect(wx, wy, gridStep, gridStep);
  }
  // 墙体高光（仅靠近 floor 的边缘）
  ctx.fillStyle = `rgba(255,255,255,0.04)`;
  for (const key of zone.walls) {
    const [wx, wy] = key.split(",").map(Number);
    ctx.fillRect(wx, wy, gridStep, 2);
  }

  // 雾
  ctx.fillStyle = zoneDef.fogColor;
  ctx.fillRect(camera.x - 100, camera.y - 100, width + 200, height + 200);

  // 房间标识（提示）
  for (const r of zone.rooms) {
    if (r.type === "boss" && !r.cleared) {
      ctx.fillStyle = "rgba(255, 70, 70, 0.5)";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⚠ BOSS", r.x + r.w / 2, r.y + 18);
    } else if (r.type === "treasure" && !r.cleared) {
      ctx.fillStyle = "rgba(255, 215, 106, 0.5)";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("★ 宝箱", r.x + r.w / 2, r.y + 18);
    }
  }

  // 宝箱
  for (const c of zone.chests) drawChest(ctx, c, time);
  // 传送门
  for (const p of zone.portals) drawPortal(ctx, p, time);
  // 掉落物
  for (const d of drops) drawDropItem(ctx, d, time);

  // AoE 区域
  for (const a of aoes) drawAoE(ctx, a, time);

  // 怪物
  for (const m of monsters) {
    if (m.state === "dead") continue;
    if (m.isBoss && boss) drawBossSprite(ctx, m, boss.def, time);
    else drawMonsterSprite(ctx, m, time);
  }

  // 玩家
  drawPlayerSprite(ctx, player, time);

  // 投射物
  for (const p of projectiles) drawProjectile(ctx, p);

  // 粒子
  for (const p of particles) drawParticle(ctx, p);

  // 飘字
  for (const f of floatingTexts) drawFloatingText(ctx, f);

  ctx.restore();

  // 屏幕闪光
  if (flash && flash.alpha > 0) {
    ctx.fillStyle = flash.color;
    ctx.globalAlpha = flash.alpha;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  }

  // 渐变 vignette（暗角）
  if (vignette > 0) {
    const grad = ctx.createRadialGradient(width / 2, height / 2, height * 0.3, width / 2, height / 2, height * 0.75);
    grad.addColorStop(0, "transparent");
    grad.addColorStop(1, `rgba(0, 0, 0, ${vignette})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
}

// 像素绘制小地图
export function renderMinimap(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rooms: Room[],
  playerPos: { x: number; y: number },
  monsters: { x: number; y: number; isBoss: boolean }[],
  chests: Chest[],
  portals: Portal[],
  bossPoint: { x: number; y: number } | null,
  zoneW: number,
  zoneH: number,
) {
  ctx.save();
  // 背景
  ctx.fillStyle = "rgba(8, 6, 16, 0.92)";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#d4af37";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);

  const scale = Math.min(w / zoneW, h / zoneH);
  const offX = x + (w - zoneW * scale) / 2;
  const offY = y + (h - zoneH * scale) / 2;

  // 房间
  for (const r of rooms) {
    let color = "rgba(80, 70, 100, 0.6)";
    if (r.type === "boss" && !r.cleared) color = "rgba(180, 30, 60, 0.85)";
    else if (r.type === "treasure" && !r.cleared) color = "rgba(255, 215, 106, 0.7)";
    else if (r.cleared) color = "rgba(60, 100, 70, 0.5)";
    ctx.fillStyle = color;
    ctx.fillRect(offX + r.x * scale, offY + r.y * scale, r.w * scale, r.h * scale);
  }

  // 宝箱
  for (const c of chests) {
    if (c.opened) continue;
    ctx.fillStyle = "#ffd76a";
    ctx.fillRect(offX + c.x * scale - 1.5, offY + c.y * scale - 1.5, 3, 3);
  }
  // 传送门
  for (const p of portals) {
    ctx.fillStyle = "#5aa9ff";
    ctx.beginPath();
    ctx.arc(offX + p.x * scale, offY + p.y * scale, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // 怪物
  for (const m of monsters) {
    ctx.fillStyle = m.isBoss ? "#c46bff" : "#d63030";
    ctx.fillRect(offX + m.x * scale - 1, offY + m.y * scale - 1, 2, 2);
  }
  // 玩家
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(offX + playerPos.x * scale, offY + playerPos.y * scale, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
}
