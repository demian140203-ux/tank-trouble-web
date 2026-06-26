class InputManager {
  constructor() {
    this.keys = new Map();
    this.justPressed = new Set();
    this.blocked = new Set([
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "Space",
      "Enter"
    ]);

    window.addEventListener("keydown", (e) => {
      const code = e.code;

      if (!this.keys.get(code)) {
        this.justPressed.add(code);
      }

      this.keys.set(code, true);

      if (this.blocked.has(code)) {
        e.preventDefault();
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keys.set(e.code, false);

      if (this.blocked.has(e.code)) {
        e.preventDefault();
      }
    });

    window.addEventListener("blur", () => {
      this.keys.clear();
      this.justPressed.clear();
    });
  }

  isDown(code) {
    return this.keys.get(code) === true;
  }

  consumePress(code) {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  endFrame() {
    this.justPressed.clear();
  }
}

class AudioSystem {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  setEnabled(value) {
    this.enabled = Boolean(value);
  }

  unlock() {
    if (!this.enabled) return;

    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }

    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  tone(type, frequency, duration, volume, ramp = true) {
    if (!this.ctx || !this.enabled) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);

    gain.gain.setValueAtTime(volume, now);
    if (ramp) {
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    }

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  shoot() {
    this.tone("square", 380, 0.05, 0.018);
  }

  machineGun() {
    this.tone("square", 520, 0.03, 0.014);
  }

  laser() {
    this.tone("sawtooth", 900, 0.08, 0.018);
    this.tone("triangle", 640, 0.09, 0.012);
  }

  pickup() {
    this.tone("triangle", 760, 0.05, 0.02);
    this.tone("triangle", 1020, 0.08, 0.016);
  }

  explode() {
    this.tone("sawtooth", 120, 0.24, 0.045);
    this.tone("triangle", 70, 0.3, 0.03);
    this.tone("square", 180, 0.08, 0.018);
  }
}

class Particle {
  constructor(x, y, vx, vy, size, life, color) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.size = size;
    this.life = life;
    this.maxLife = life;
    this.color = color;
    this.rotation = Math.random() * Math.PI * 2;
    this.spin = (Math.random() * 2 - 1) * 8;
    this.shape = "circle";
  }

  update(dt) {
    this.life -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rotation += this.spin * dt;
    this.vx *= 0.985;
    this.vy *= 0.985;
  }

  draw(ctx) {
    if (this.life <= 0) return;

    const alpha = Math.max(this.life / this.maxLife, 0);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    ctx.fillStyle = this.color;

    if (this.shape === "rect") {
      ctx.fillRect(-this.size, -this.size * 0.7, this.size * 2, this.size * 1.4);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, this.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  get dead() {
    return this.life <= 0;
  }
}

class Explosion {
  constructor(x, y, tankColor = "#ff8c2a") {
    this.x = x;
    this.y = y;
    this.life = 0.95;
    this.maxLife = 0.95;
    this.flashLife = 0.16;
    this.tankColor = tankColor;
    this.particles = [];

    for (let i = 0; i < 26; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 90 + Math.random() * 260;
      const size = 2 + Math.random() * 4;
      const life = 0.3 + Math.random() * 0.45;
      this.particles.push(
        new Particle(
          x,
          y,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          size,
          life,
          Math.random() > 0.5 ? "#ffb347" : "#ff6b1a"
        )
      );
    }

    for (let i = 0; i < 16; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 220;
      const size = 3 + Math.random() * 6;
      const life = 0.45 + Math.random() * 0.35;
      const fragment = new Particle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        size,
        life,
        i % 2 === 0 ? tankColor : "#5d6675"
      );
      fragment.shape = "rect";
      this.particles.push(fragment);
    }
  }

  update(dt) {
    this.life -= dt;
    this.flashLife -= dt;

    for (const p of this.particles) {
      p.update(dt);
    }

    this.particles = this.particles.filter((p) => !p.dead);
  }

  draw(ctx) {
    const t = 1 - Math.max(this.life / this.maxLife, 0);
    const radius = 18 + t * 44;

    ctx.save();
    ctx.globalAlpha = Math.max(this.life / this.maxLife, 0.3);
    ctx.fillStyle = "#ff8c2a";
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (this.flashLife > 0) {
      ctx.save();
      ctx.globalAlpha = this.flashLife / 0.16;
      ctx.fillStyle = "#fff5cc";
      ctx.beginPath();
      ctx.arc(this.x, this.y, 20 + (1 - this.flashLife / 0.16) * 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const p of this.particles) {
      p.draw(ctx);
    }
  }

  get dead() {
    return this.life <= 0 && this.particles.length === 0;
  }
}

class MuzzleFlash {
  constructor(x, y, angle, color) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.color = color;
    this.life = 0.05;
    this.maxLife = 0.05;
  }

  update(dt) {
    this.life -= dt;
  }

  draw(ctx) {
    if (this.life <= 0) return;

    const alpha = this.life / this.maxLife;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(12, -5);
    ctx.lineTo(24, 0);
    ctx.lineTo(12, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  get dead() {
    return this.life <= 0;
  }
}

class PowerUp {
  constructor(type, x, y) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.radius = 13;
    this.life = Infinity;
    this.pulse = Math.random() * Math.PI * 2;
  }

  update(dt) {
    this.pulse += dt * 4;
  }

  draw(ctx) {
    const style = POWERUP_TYPES[this.type];
    const pulseSize = Math.sin(this.pulse) * 1.8;

    ctx.save();
    ctx.translate(this.x, this.y);

    ctx.shadowColor = style.color;
    ctx.shadowBlur = 16;

    ctx.fillStyle = style.color;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + pulseSize, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#111";
    ctx.font = "bold 14px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(style.icon, 0, 1);

    ctx.restore();
  }
}

const POWERUP_TYPES = {
  double: {
    color: "#38bdf8",
    icon: "2",
    duration: 9,
    shots: 12
  },
  triple: {
    color: "#a78bfa",
    icon: "3",
    duration: 8,
    shots: 10
  },
  machine: {
    color: "#f59e0b",
    icon: "M",
    duration: 6,
    shots: 30
  },
  giant: {
    color: "#ef4444",
    icon: "G",
    duration: 8,
    shots: 8
  },
  fast: {
    color: "#22c55e",
    icon: "F",
    duration: 8,
    shots: 12
  },
  laser: {
    color: "#f472b6",
    icon: "L",
    duration: 6,
    shots: 8
  },
  shotgun: {
    color: "#fb7185",
    icon: "S",
    duration: 7,
    shots: 7
  },
  infiniteBounce: {
    color: "#facc15",
    icon: "B",
    duration: 7,
    shots: 12
  }
};

class Maze {
  constructor(width, height, cols, rows) {
    this.width = width;
    this.height = height;
    this.cols = cols;
    this.rows = rows;
    this.cellW = width / cols;
    this.cellH = height / rows;
    this.wallThickness = 8;
    this.grid = [];
    this.wallRects = [];
    this.generate();
  }

  generate() {
    this.grid = [];

    for (let y = 0; y < this.rows; y++) {
      const row = [];
      for (let x = 0; x < this.cols; x++) {
        row.push({
          x,
          y,
          visited: false,
          walls: { top: true, right: true, bottom: true, left: true }
        });
      }
      this.grid.push(row);
    }

    const stack = [];
    const start = this.grid[0][0];
    start.visited = true;
    stack.push(start);

    while (stack.length > 0) {
      const current = stack[stack.length - 1];
      const neighbors = this.getUnvisitedNeighbors(current);

      if (neighbors.length === 0) {
        stack.pop();
        continue;
      }

      const next = neighbors[Math.floor(Math.random() * neighbors.length)];
      this.removeWall(current, next);
      next.visited = true;
      stack.push(next);
    }

    this.removeRandomExtraWalls();
    this.buildWallRects();
  }

  getUnvisitedNeighbors(cell) {
    const result = [];
    const dirs = [
      { dx: 0, dy: -1 },
      { dx: 1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: -1, dy: 0 }
    ];

    for (const dir of dirs) {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;

      if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue;

      const neighbor = this.grid[ny][nx];
      if (!neighbor.visited) {
        result.push(neighbor);
      }
    }

    return result;
  }

  removeWall(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;

    if (dx === 1) {
      a.walls.right = false;
      b.walls.left = false;
    } else if (dx === -1) {
      a.walls.left = false;
      b.walls.right = false;
    } else if (dy === 1) {
      a.walls.bottom = false;
      b.walls.top = false;
    } else if (dy === -1) {
      a.walls.top = false;
      b.walls.bottom = false;
    }
  }

  removeRandomExtraWalls() {
    const attempts = Math.floor(this.cols * this.rows * 0.22);

    for (let i = 0; i < attempts; i++) {
      const x = Math.floor(Math.random() * this.cols);
      const y = Math.floor(Math.random() * this.rows);
      const cell = this.grid[y][x];
      const choices = [];

      if (x < this.cols - 1 && cell.walls.right) {
        choices.push("right");
      }

      if (y < this.rows - 1 && cell.walls.bottom) {
        choices.push("bottom");
      }

      if (choices.length === 0) continue;

      const pick = choices[Math.floor(Math.random() * choices.length)];

      if (pick === "right") {
        const other = this.grid[y][x + 1];
        cell.walls.right = false;
        other.walls.left = false;
      } else {
        const other = this.grid[y + 1][x];
        cell.walls.bottom = false;
        other.walls.top = false;
      }
    }
  }

  buildWallRects() {
    const t = this.wallThickness;
    const rects = [];

    rects.push({ x: 0, y: 0, w: this.width, h: t });
    rects.push({ x: 0, y: this.height - t, w: this.width, h: t });
    rects.push({ x: 0, y: 0, w: t, h: this.height });
    rects.push({ x: this.width - t, y: 0, w: t, h: this.height });

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const cell = this.grid[y][x];
        const px = x * this.cellW;
        const py = y * this.cellH;

        if (cell.walls.right) {
          rects.push({
            x: px + this.cellW - t / 2,
            y: py,
            w: t,
            h: this.cellH
          });
        }

        if (cell.walls.bottom) {
          rects.push({
            x: px,
            y: py + this.cellH - t / 2,
            w: this.cellW,
            h: t
          });
        }
      }
    }

    this.wallRects = this.mergeRects(rects);
  }

  mergeRects(rects) {
    let merged = rects.slice();
    let changed = true;

    while (changed) {
      changed = false;

      outer:
      for (let i = 0; i < merged.length; i++) {
        for (let j = i + 1; j < merged.length; j++) {
          const a = merged[i];
          const b = merged[j];

          const sameX = a.x === b.x && a.w === b.w && a.y + a.h === b.y;
          const sameY = a.y === b.y && a.h === b.h && a.x + a.w === b.x;
          const sameX2 = a.x === b.x && a.w === b.w && b.y + b.h === a.y;
          const sameY2 = a.y === b.y && a.h === b.h && b.x + b.w === a.x;

          if (sameX || sameX2) {
            const top = Math.min(a.y, b.y);
            const bottom = Math.max(a.y + a.h, b.y + b.h);
            merged[i] = { x: a.x, y: top, w: a.w, h: bottom - top };
            merged.splice(j, 1);
            changed = true;
            break outer;
          }

          if (sameY || sameY2) {
            const left = Math.min(a.x, b.x);
            const right = Math.max(a.x + a.w, b.x + b.w);
            merged[i] = { x: left, y: a.y, w: right - left, h: a.h };
            merged.splice(j, 1);
            changed = true;
            break outer;
          }
        }
      }
    }

    return merged;
  }

  draw(ctx) {
    ctx.fillStyle = "#666";
    for (const wall of this.wallRects) {
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
    }
  }

  isCircleColliding(x, y, radius) {
    for (const wall of this.wallRects) {
      const cx = clamp(x, wall.x, wall.x + wall.w);
      const cy = clamp(y, wall.y, wall.y + wall.h);
      const dx = x - cx;
      const dy = y - cy;

      if (dx * dx + dy * dy < radius * radius) {
        return true;
      }
    }

    return false;
  }

  findSpawnPoints(radius, minDistance) {
    const points = [];
    const margin = 24;

    for (let i = 0; i < 320; i++) {
      const x = margin + radius + Math.random() * (this.width - margin * 2 - radius * 2);
      const y = margin + radius + Math.random() * (this.height - margin * 2 - radius * 2);

      if (!this.isCircleColliding(x, y, radius)) {
        points.push({ x, y });
      }
    }

    let bestA = null;
    let bestB = null;
    let bestD = -1;

    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const a = points[i];
        const b = points[j];
        const d = distance(a.x, a.y, b.x, b.y);

        if (d > bestD && d >= minDistance) {
          bestD = d;
          bestA = a;
          bestB = b;
        }
      }
    }

    if (!bestA || !bestB) {
      bestA = { x: 120, y: 120 };
      bestB = { x: this.width - 120, y: this.height - 120 };
    }

    return [bestA, bestB];
  }

  findFreeSpot(radius) {
    const margin = 24;

    for (let i = 0; i < 300; i++) {
      const x = margin + radius + Math.random() * (this.width - margin * 2 - radius * 2);
      const y = margin + radius + Math.random() * (this.height - margin * 2 - radius * 2);

      if (!this.isCircleColliding(x, y, radius)) {
        return { x, y };
      }
    }

    return { x: this.width / 2, y: this.height / 2 };
  }
}
``
class Bullet {
  constructor(ownerId, x, y, angle, options = {}) {
    this.ownerId = ownerId;
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;

    this.radius = options.radius ?? 3.2;
    this.speed = options.speed ?? 380;
    this.vx = Math.cos(angle) * this.speed;
    this.vy = Math.sin(angle) * this.speed;

    this.color = options.color ?? "#111111";
    this.life = options.life ?? 10;
    this.bounces = 0;
    this.maxBounces = options.maxBounces ?? 10;
    this.dead = false;
    this.kind = options.kind ?? "normal";
  }

  update(dt, maze) {
    this.life -= dt;

    if (this.life <= 0) {
      this.dead = true;
      return;
    }

    this.prevX = this.x;
    this.prevY = this.y;

    let remaining = dt;
    let safety = 0;

    while (remaining > 0 && safety < 8) {
      safety++;
      const step = Math.min(remaining, 1 / 140);
      remaining -= step;

      this.x += this.vx * step;
      this.y += this.vy * step;

      for (const wall of maze.wallRects) {
        const hit = circleRectCollisionData(this.x, this.y, this.radius, wall);
        if (!hit.hit) continue;

        this.x += hit.normalX * hit.penetration;
        this.y += hit.normalY * hit.penetration;

        const dot = this.vx * hit.normalX + this.vy * hit.normalY;
        this.vx = this.vx - 2 * dot * hit.normalX;
        this.vy = this.vy - 2 * dot * hit.normalY;

        this.bounces++;

        if (this.bounces >= this.maxBounces) {
          this.dead = true;
          return;
        }

        break;
      }
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = this.color;
    ctx.shadowColor = "rgba(0,0,0,0.28)";
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class Tank {
  constructor(id, x, y, color, controls) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.angle = 0;
    this.color = color;
    this.controls = controls;

    this.radius = 18;
    this.bodyW = 32;
    this.bodyH = 22;
    this.barrelL = 24;

    this.velocity = 0;
    this.angularVelocity = 0;
    this.maxSpeed = 146;
    this.acceleration = 290;
    this.deceleration = 250;
    this.reverseFactor = 0.72;
    this.turnAcceleration = 12;
    this.turnFriction = 11;
    this.maxTurnSpeed = 3.2;

    this.cooldown = 0;
    this.reload = 0.2;
    this.alive = true;

    this.powerup = null;
    this.powerupTimer = 0;
    this.powerupShots = 0;
  }

  reset(x, y, angle) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.velocity = 0;
    this.angularVelocity = 0;
    this.cooldown = 0;
    this.alive = true;
    this.clearPowerup();
  }

  setColor(color) {
    this.color = color;
  }

  setPowerup(type) {
    const def = POWERUP_TYPES[type];
    this.powerup = type;
    this.powerupTimer = def.duration;
    this.powerupShots = def.shots;
  }

  clearPowerup() {
    this.powerup = null;
    this.powerupTimer = 0;
    this.powerupShots = 0;
  }

  update(dt, input, maze) {
    if (!this.alive) return;

    let moveIntent = 0;
    let turnIntent = 0;

    if (input.isDown(this.controls.forward)) moveIntent += 1;
    if (input.isDown(this.controls.backward)) moveIntent -= 1;
    if (input.isDown(this.controls.left)) turnIntent -= 1;
    if (input.isDown(this.controls.right)) turnIntent += 1;

    if (moveIntent > 0) {
      this.velocity += this.acceleration * dt;
    } else if (moveIntent < 0) {
      this.velocity -= this.acceleration * this.reverseFactor * dt;
    } else {
      this.velocity = approach(this.velocity, 0, this.deceleration * dt);
    }

    this.velocity = clamp(this.velocity, -this.maxSpeed * this.reverseFactor, this.maxSpeed);

    if (turnIntent !== 0) {
      this.angularVelocity += turnIntent * this.turnAcceleration * dt;
    } else {
      this.angularVelocity = approach(this.angularVelocity, 0, this.turnFriction * dt);
    }

    this.angularVelocity = clamp(this.angularVelocity, -this.maxTurnSpeed, this.maxTurnSpeed);

    this.angle += this.angularVelocity * dt;
    this.cooldown = Math.max(0, this.cooldown - dt);

    if (this.powerup) {
      this.powerupTimer -= dt;
      if (this.powerupTimer <= 0 || this.powerupShots <= 0) {
        this.clearPowerup();
      }
    }

    const dirX = Math.cos(this.angle);
    const dirY = Math.sin(this.angle);

    const dx = dirX * this.velocity * dt;
    const dy = dirY * this.velocity * dt;

    this.moveWithCollisions(dx, dy, maze);
  }

  moveWithCollisions(dx, dy, maze) {
    this.x += dx;
    this.resolveWallCollisions(maze);

    this.y += dy;
    this.resolveWallCollisions(maze);
  }

  resolveWallCollisions(maze) {
    for (const wall of maze.wallRects) {
      const hit = circleRectCollisionData(this.x, this.y, this.radius, wall);
      if (!hit.hit) continue;

      this.x += hit.normalX * hit.penetration;
      this.y += hit.normalY * hit.penetration;

      if (Math.abs(hit.normalX) > 0.1) {
        this.velocity *= 0.96;
      }

      if (Math.abs(hit.normalY) > 0.1) {
        this.velocity *= 0.96;
      }
    }
  }

  canShoot(activeBulletsCount) {
    return this.alive && this.cooldown <= 0 && activeBulletsCount < 5;
  }

  createBullet(angleOffset, overrides = {}) {
    const angle = this.angle + angleOffset;
    const muzzleX = this.x + Math.cos(angle) * (this.barrelL + 5);
    const muzzleY = this.y + Math.sin(angle) * (this.barrelL + 5);

    return new Bullet(this.id, muzzleX, muzzleY, angle, overrides);
  }

  shoot() {
    const bullets = [];
    const flashes = [];
    let soundType = "normal";

    const flashX = this.x + Math.cos(this.angle) * (this.barrelL + 4);
    const flashY = this.y + Math.sin(this.angle) * (this.barrelL + 4);

    const base = {
      color: "#111111",
      radius: 3.2,
      speed: 380,
      maxBounces: 10,
      life: 10,
      kind: "normal"
    };

    const type = this.powerup;

    if (!type) {
      bullets.push(this.createBullet(0, base));
    } else if (type === "double") {
      bullets.push(this.createBullet(-0.08, base));
      bullets.push(this.createBullet(0.08, base));
    } else if (type === "triple") {
      bullets.push(this.createBullet(-0.16, base));
      bullets.push(this.createBullet(0, base));
      bullets.push(this.createBullet(0.16, base));
    } else if (type === "machine") {
      bullets.push(this.createBullet(0, {
        ...base,
        speed: 410,
        life: 8
      }));
      this.cooldown = 0.08;
      soundType = "machine";
    } else if (type === "giant") {
      bullets.push(this.createBullet(0, {
        ...base,
        radius: 7.5,
        speed: 340,
        life: 10
      }));
    } else if (type === "fast") {
      bullets.push(this.createBullet(0, {
        ...base,
        speed: 560,
        life: 8.5
      }));
    } else if (type === "laser") {
      bullets.push(this.createBullet(0, {
        ...base,
        radius: 2.8,
        speed: 720,
        life: 0.95,
        maxBounces: 2,
        kind: "laser"
      }));
      this.cooldown = 0.12;
      soundType = "laser";
    } else if (type === "shotgun") {
      for (let i = -2; i <= 2; i++) {
        bullets.push(this.createBullet(i * 0.11, {
          ...base,
          radius: 2.9,
          speed: 330 + Math.random() * 60,
          life: 1.6,
          maxBounces: 3
        }));
      }
    } else if (type === "infiniteBounce") {
      bullets.push(this.createBullet(0, {
        ...base,
        maxBounces: 9999,
        life: 8
      }));
    } else {
      bullets.push(this.createBullet(0, base));
    }

    if (soundType === "normal") {
      this.cooldown = this.reload;
    }

    for (let i = 0; i < Math.max(1, Math.min(3, bullets.length)); i++) {
      flashes.push(new MuzzleFlash(flashX, flashY, this.angle, "#fff2a8"));
    }

    if (this.powerup) {
      this.powerupShots--;
      if (this.powerupShots <= 0) {
        this.clearPowerup();
      }
    }

    return { bullets, flashes, soundType };
  }

  draw(ctx) {
    if (!this.alive) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.shadowColor = "rgba(0,0,0,0.16)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    ctx.fillStyle = shadeColor(this.color, -22);
    roundRect(ctx, -16, -11, 32, 22, 6);
    ctx.fill();

    ctx.fillStyle = this.color;
    roundRect(ctx, -14, -10, 28, 20, 6);
    ctx.fill();

    ctx.fillStyle = "#2f2f2f";
    roundRect(ctx, -4, -5, 28, 10, 4);
    ctx.fill();

    ctx.fillStyle = shadeColor(this.color, 16);
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();

    if (this.powerup) {
      const def = POWERUP_TYPES[this.powerup];
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(0, -18, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = canvas.width;
    this.height = canvas.height;

    this.input = new InputManager();
    this.audio = new AudioSystem();

    this.scoreBlueEl = document.getElementById("scoreBlue");
    this.scoreRedEl = document.getElementById("scoreRed");
    this.nameBlueEl = document.getElementById("nameBlue");
    this.nameRedEl = document.getElementById("nameRed");
    this.pauseBadge = document.getElementById("pauseBadge");
    this.winnerBanner = document.getElementById("winnerBanner");

    this.mainMenu = document.getElementById("mainMenu");
    this.optionsMenu = document.getElementById("optionsMenu");
    this.creditsMenu = document.getElementById("creditsMenu");

    this.playBtn = document.getElementById("playBtn");
    this.optionsBtn = document.getElementById("optionsBtn");
    this.creditsBtn = document.getElementById("creditsBtn");
    this.saveOptionsBtn = document.getElementById("saveOptionsBtn");
    this.backFromOptionsBtn = document.getElementById("backFromOptionsBtn");
    this.backFromCreditsBtn = document.getElementById("backFromCreditsBtn");

    this.player1NameInput = document.getElementById("player1Name");
    this.player2NameInput = document.getElementById("player2Name");
    this.player1ColorInput = document.getElementById("player1Color");
    this.player2ColorInput = document.getElementById("player2Color");
    this.winScoreInput = document.getElementById("winScore");
    this.soundEnabledInput = document.getElementById("soundEnabled");
    this.friendlyFireInput = document.getElementById("friendlyFire");
    this.powerupsEnabledInput = document.getElementById("powerupsEnabled");

    this.settings = {
      player1Name: "Jugador Azul",
      player2Name: "Jugador Rojo",
      player1Color: "#2c7ef7",
      player2Color: "#e34b4b",
      winScore: 10,
      soundEnabled: true,
      friendlyFire: true,
      powerupsEnabled: true
    };

    this.lastTime = 0;
    this.started = false;
    this.paused = false;
    this.screenShake = 0;
    this.roundTransition = 0;
    this.roundOver = false;
    this.roundRestartTimer = 0;
    this.winnerShownTimer = 0;

    this.score = {
      blue: 0,
      red: 0
    };

    this.effects = [];
    this.bullets = [];
    this.powerups = [];
    this.powerupSpawnTimer = 4;

    this.tanks = [
      new Tank("blue", 120, 120, this.settings.player1Color, {
        forward: "KeyW",
        backward: "KeyS",
        left: "KeyA",
        right: "KeyD",
        fire: "Space"
      }),
      new Tank("red", 840, 520, this.settings.player2Color, {
        forward: "ArrowUp",
        backward: "ArrowDown",
        left: "ArrowLeft",
        right: "ArrowRight",
        fire: "Enter"
      })
    ];

    this.bindUI();
    this.applySettingsToUI();
    this.applySettings();
    this.startNewRound();
    requestAnimationFrame((t) => this.loop(t));
  }

  bindUI() {
    this.playBtn.addEventListener("click", () => {
      this.audio.unlock();
      this.showOnlyScreen(null);
      this.started = true;
      this.paused = false;
      this.winnerBanner.classList.add("hidden");
      this.resetScore();
    });

    this.optionsBtn.addEventListener("click", () => {
      this.showOnlyScreen(this.optionsMenu);
    });

    this.creditsBtn.addEventListener("click", () => {
      this.showOnlyScreen(this.creditsMenu);
    });

    this.backFromOptionsBtn.addEventListener("click", () => {
      this.showOnlyScreen(this.mainMenu);
    });

    this.backFromCreditsBtn.addEventListener("click", () => {
      this.showOnlyScreen(this.mainMenu);
    });

    this.saveOptionsBtn.addEventListener("click", () => {
      this.readSettingsFromUI();
      this.applySettings();
      this.showOnlyScreen(this.mainMenu);
    });
  }

  showOnlyScreen(screen) {
    const all = [this.mainMenu, this.optionsMenu, this.creditsMenu];
    for (const item of all) {
      item.classList.remove("visible");
    }

    if (screen) {
      screen.classList.add("visible");
    }
  }

  applySettingsToUI() {
    this.player1NameInput.value = this.settings.player1Name;
    this.player2NameInput.value = this.settings.player2Name;
    this.player1ColorInput.value = this.settings.player1Color;
    this.player2ColorInput.value = this.settings.player2Color;
    this.winScoreInput.value = String(this.settings.winScore);
    this.soundEnabledInput.checked = this.settings.soundEnabled;
    this.friendlyFireInput.checked = this.settings.friendlyFire;
    this.powerupsEnabledInput.checked = this.settings.powerupsEnabled;
  }

  readSettingsFromUI() {
    this.settings.player1Name = this.player1NameInput.value.trim() || "Jugador Azul";
    this.settings.player2Name = this.player2NameInput.value.trim() || "Jugador Rojo";
    this.settings.player1Color = this.player1ColorInput.value;
    this.settings.player2Color = this.player2ColorInput.value;
    this.settings.winScore = this.winScoreInput.value === "Infinity" ? Infinity : Number(this.winScoreInput.value);
    this.settings.soundEnabled = this.soundEnabledInput.checked;
    this.settings.friendlyFire = this.friendlyFireInput.checked;
    this.settings.powerupsEnabled = this.powerupsEnabledInput.checked;
  }

  applySettings() {
    this.nameBlueEl.textContent = this.settings.player1Name;
    this.nameRedEl.textContent = this.settings.player2Name;

    this.tanks[0].setColor(this.settings.player1Color);
    this.tanks[1].setColor(this.settings.player2Color);

    this.audio.setEnabled(this.settings.soundEnabled);
  }

  startNewRound() {
    this.maze = new Maze(this.width, this.height, 9, 6);
    this.bullets = [];
    this.effects = [];
    this.powerups = [];
    this.powerupSpawnTimer = 3 + Math.random() * 2;
    this.roundTransition = 0.4;
    this.roundOver = false;
    this.roundRestartTimer = 0;

    const [a, b] = this.maze.findSpawnPoints(22, 320);

    this.tanks[0].reset(a.x, a.y, Math.random() * Math.PI * 2);
    this.tanks[1].reset(b.x, b.y, Math.random() * Math.PI * 2);
  }

  resetScore() {
    this.score.blue = 0;
    this.score.red = 0;
    this.updateScoreUI();
    this.startNewRound();
  }

  updateScoreUI() {
    this.scoreBlueEl.textContent = String(this.score.blue);
    this.scoreRedEl.textContent = String(this.score.red);
  }
  handleGlobalInput() {
    if (!this.started) return;

    if (this.input.consumePress("KeyP")) {
      this.paused = !this.paused;
      this.pauseBadge.classList.toggle("hidden", !this.paused);

      if (!this.paused) {
        this.audio.unlock();
      }
    }

    if (this.input.consumePress("KeyR")) {
      this.resetScore();
      this.winnerBanner.classList.add("hidden");
    }
  }

  update(dt) {
    this.handleGlobalInput();

    if (!this.started || this.paused) {
      this.input.endFrame();
      return;
    }

    this.roundTransition = Math.max(0, this.roundTransition - dt);
    this.screenShake = Math.max(0, this.screenShake - dt * 4);
    this.winnerShownTimer = Math.max(0, this.winnerShownTimer - dt);

    if (this.roundOver) {
      for (const fx of this.effects) {
        fx.update(dt);
      }

      this.effects = this.effects.filter((fx) => !fx.dead);
      this.roundRestartTimer -= dt;

      if (this.roundRestartTimer <= 0) {
        this.startNewRound();
      }

      this.input.endFrame();
      return;
    }

    for (const tank of this.tanks) {
      tank.update(dt, this.input, this.maze);
    }

    this.handleShooting();

    for (const bullet of this.bullets) {
      bullet.update(dt, this.maze);
    }

    this.handleBulletVsBullet();
    this.handleBulletVsTank();

    this.bullets = this.bullets.filter((b) => !b.dead);

    this.updatePowerups(dt);
    this.handleTankPowerupPickup();

    for (const fx of this.effects) {
      fx.update(dt);
    }

    this.effects = this.effects.filter((fx) => !fx.dead);

    this.input.endFrame();
  }

  handleShooting() {
    for (const tank of this.tanks) {
      const active = this.bullets.filter((b) => b.ownerId === tank.id && !b.dead).length;

      if (this.input.consumePress(tank.controls.fire) && tank.canShoot(active)) {
        const shot = tank.shoot();

        for (const bullet of shot.bullets) {
          this.bullets.push(bullet);
        }

        for (const flash of shot.flashes) {
          this.effects.push(flash);
        }

        this.audio.unlock();

        if (shot.soundType === "machine") {
          this.audio.machineGun();
        } else if (shot.soundType === "laser") {
          this.audio.laser();
        } else {
          this.audio.shoot();
        }
      }
    }
  }

  handleBulletVsTank() {
    for (const bullet of this.bullets) {
      if (bullet.dead) continue;

      for (const tank of this.tanks) {
        if (!tank.alive) continue;

        if (!this.settings.friendlyFire && tank.id === bullet.ownerId) {
          continue;
        }

        const d = distance(bullet.x, bullet.y, tank.x, tank.y);

        if (d <= bullet.radius + tank.radius) {
          bullet.dead = true;
          this.destroyTank(tank, bullet.ownerId);
          return;
        }
      }
    }
  }

  destroyTank(tank, killerId) {
    tank.alive = false;

    if (killerId === "blue") {
      this.score.blue++;
    } else if (killerId === "red") {
      this.score.red++;
    }

    this.updateScoreUI();
    this.effects.push(new Explosion(tank.x, tank.y, tank.color));
    this.audio.unlock();
    this.audio.explode();
    this.screenShake = 0.8;
    this.roundOver = true;
    this.roundRestartTimer = 1.0;

    const winScore = this.settings.winScore;
    if (Number.isFinite(winScore)) {
      if (this.score.blue >= winScore || this.score.red >= winScore) {
        const winnerName = this.score.blue >= winScore
          ? this.settings.player1Name
          : this.settings.player2Name;

        this.winnerBanner.textContent = `${winnerName} gana la partida`;
        this.winnerBanner.classList.remove("hidden");
        this.winnerShownTimer = 2.4;
        setTimeout(() => {
          this.winnerBanner.classList.add("hidden");
        }, 2400);
      }
    }
  }

  handleBulletVsBullet() {
    for (let i = 0; i < this.bullets.length; i++) {
      const a = this.bullets[i];
      if (a.dead) continue;

      for (let j = i + 1; j < this.bullets.length; j++) {
        const b = this.bullets[j];
        if (b.dead) continue;

        const d = distance(a.x, a.y, b.x, b.y);

        if (d <= a.radius + b.radius) {
          a.dead = true;
          b.dead = true;
          this.effects.push(new Explosion((a.x + b.x) / 2, (a.y + b.y) / 2, "#ffd84d"));
        }
      }
    }
  }

  updatePowerups(dt) {
    if (!this.settings.powerupsEnabled) {
      this.powerups = [];
      return;
    }

    this.powerupSpawnTimer -= dt;

    if (this.powerups.length < 3 && this.powerupSpawnTimer <= 0) {
      const keys = Object.keys(POWERUP_TYPES);
      const type = keys[Math.floor(Math.random() * keys.length)];
      const spot = this.maze.findFreeSpot(16);

      if (
        distance(spot.x, spot.y, this.tanks[0].x, this.tanks[0].y) > 60 &&
        distance(spot.x, spot.y, this.tanks[1].x, this.tanks[1].y) > 60
      ) {
        this.powerups.push(new PowerUp(type, spot.x, spot.y));
      }

      this.powerupSpawnTimer = 4 + Math.random() * 4;
    }

    for (const powerup of this.powerups) {
      powerup.update(dt);
    }
  }

  handleTankPowerupPickup() {
    for (const tank of this.tanks) {
      if (!tank.alive) continue;

      for (let i = this.powerups.length - 1; i >= 0; i--) {
        const powerup = this.powerups[i];
        const d = distance(tank.x, tank.y, powerup.x, powerup.y);

        if (d <= tank.radius + powerup.radius) {
          tank.setPowerup(powerup.type);
          this.powerups.splice(i, 1);
          this.audio.unlock();
          this.audio.pickup();
        }
      }
    }
  }

  drawBackground() {
    const ctx = this.ctx;

    ctx.fillStyle = "#efefef";
    ctx.fillRect(0, 0, this.width, this.height);

    const size = 106;

    for (let y = 0; y < this.height; y += size) {
      for (let x = 0; x < this.width; x += size) {
        const odd = ((x / size) + (y / size)) % 2 === 0;
        ctx.fillStyle = odd ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.03)";
        ctx.fillRect(x, y, size, size);
      }
    }
  }

  drawPowerups() {
    for (const powerup of this.powerups) {
      powerup.draw(this.ctx);
    }
  }

  drawHUDOnCanvas() {
    const ctx = this.ctx;

    for (const tank of this.tanks) {
      if (!tank.alive || !tank.powerup) continue;

      const def = POWERUP_TYPES[tank.powerup];
      const ratio = tank.powerupShots > 0 ? Math.max(tank.powerupTimer / def.duration, 0) : 0;

      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.86)";
      roundRect(ctx, tank.x - 24, tank.y - 34, 48, 7, 4);
      ctx.fill();

      ctx.fillStyle = def.color;
      roundRect(ctx, tank.x - 24, tank.y - 34, 48 * ratio, 7, 4);
      ctx.fill();
      ctx.restore();
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    ctx.save();

    if (this.screenShake > 0) {
      const intensity = this.screenShake * 3;
      const ox = (Math.random() * 2 - 1) * intensity;
      const oy = (Math.random() * 2 - 1) * intensity;
      ctx.translate(ox, oy);
    }

    this.drawBackground();
    this.maze.draw(ctx);
    this.drawPowerups();

    for (const bullet of this.bullets) {
      bullet.draw(ctx);
    }

    for (const tank of this.tanks) {
      tank.draw(ctx);
    }

    for (const fx of this.effects) {
      fx.draw(ctx);
    }

    this.drawHUDOnCanvas();

    if (this.roundTransition > 0) {
      ctx.save();
      ctx.globalAlpha = this.roundTransition * 0.3;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

    ctx.restore();
  }

  loop(timestamp) {
    const dt = Math.min((timestamp - this.lastTime) / 1000 || 0, 0.033);
    this.lastTime = timestamp;

    this.update(dt);
    this.draw();

    requestAnimationFrame((t) => this.loop(t));
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function approach(value, target, amount) {
  if (value < target) return Math.min(value + amount, target);
  if (value > target) return Math.max(value - amount, target);
  return target;
}

function distance(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

function circleRectCollisionData(cx, cy, radius, rect) {
  const nearestX = clamp(cx, rect.x, rect.x + rect.w);
  const nearestY = clamp(cy, rect.y, rect.y + rect.h);

  let dx = cx - nearestX;
  let dy = cy - nearestY;
  let distSq = dx * dx + dy * dy;

  if (distSq >= radius * radius) {
    return { hit: false, normalX: 0, normalY: 0, penetration: 0 };
  }

  let dist = Math.sqrt(distSq);

  if (dist === 0) {
    const left = Math.abs(cx - rect.x);
    const right = Math.abs(cx - (rect.x + rect.w));
    const top = Math.abs(cy - rect.y);
    const bottom = Math.abs(cy - (rect.y + rect.h));
    const minSide = Math.min(left, right, top, bottom);

    if (minSide === left) {
      dx = -1;
      dy = 0;
      dist = 1;
    } else if (minSide === right) {
      dx = 1;
      dy = 0;
      dist = 1;
    } else if (minSide === top) {
      dx = 0;
      dy = -1;
      dist = 1;
    } else {
      dx = 0;
      dy = 1;
      dist = 1;
    }
  }

  const normalX = dx / dist;
  const normalY = dy / dist;
  const penetration = radius - dist;

  return {
    hit: true,
    normalX,
    normalY,
    penetration
  };
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function shadeColor(hex, amount) {
  const c = hex.replace("#", "");
  const num = parseInt(c, 16);

  let r = (num >> 16) + amount;
  let g = ((num >> 8) & 255) + amount;
  let b = (num & 255) + amount;

  r = clamp(r, 0, 255);
  g = clamp(g, 0, 255);
  b = clamp(b, 0, 255);

  return `rgb(${r}, ${g}, ${b})`;
}

const canvas = document.getElementById("gameCanvas");
new Game(canvas);
