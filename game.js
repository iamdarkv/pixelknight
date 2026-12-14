(function () {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const WIDTH = canvas.width; // 320
  const HEIGHT = canvas.height; // 192
  const TILE = 16;
  const COLS = WIDTH / TILE; // 20
  const ROWS = HEIGHT / TILE; // 12
  const ARENA_MIN_X = TILE + 6;
  const ARENA_MAX_X = WIDTH - TILE - 6;
  const ARENA_MIN_Y = TILE + 6;
  const ARENA_MAX_Y = HEIGHT - TILE - 6;

  // DOM elements
  const hudEl = document.getElementById("hud");
  const heartsEl = document.getElementById("hud-hearts");
  const dashFillEl = document.getElementById("dash-fill");
  const waveEl = document.getElementById("hud-wave");
  const comboEl = document.getElementById("hud-combo");
  const scoreEl = document.getElementById("hud-score");
  const bestEl = document.getElementById("hud-best");

  const screenStart = document.getElementById("screen-start");
  const screenPause = document.getElementById("screen-pause");
  const screenUpgrade = document.getElementById("screen-upgrade");
  const screenGameOver = document.getElementById("screen-gameover");
  const upgradeListEl = document.getElementById("upgrade-list");

  const finalScoreEl = document.getElementById("final-score");
  const finalWaveEl = document.getElementById("final-wave");
  const finalBestEl = document.getElementById("final-best");

  const btnSound = document.getElementById("btn-sound");
  const btnPause = document.getElementById("btn-pause");
  const btnStart = document.getElementById("btn-start");
  const btnResume = document.getElementById("btn-resume");
  const btnRestartPause = document.getElementById("btn-restart-pause");
  const btnRestart = document.getElementById("btn-restart");

  const STORAGE_KEY = "pixel_knight_best_v1";

  // Bản đồ nền cố định (giữ ổn định mỗi lần vẽ)
  const floorMap = [];
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      const seed = (r * 31 + c * 17) % 13;
      row.push(seed === 0 ? 2 : seed === 3 ? 3 : seed % 2);
    }
    floorMap.push(row);
  }

  const UPGRADES = [
    {
      id: "dmg",
      title: "Kiếm Sắc Bén",
      desc: "+1 sát thương mỗi nhát chém",
      apply(p) {
        p.damage += 1;
      },
    },
    {
      id: "atk_spd",
      title: "Vung Kiếm Nhanh",
      desc: "Giảm 18% thời gian hồi chém",
      apply(p) {
        p.attackCooldownMax = Math.max(0.14, p.attackCooldownMax * 0.82);
      },
    },
    {
      id: "reach",
      title: "Kiếm Dài Hơn",
      desc: "+5px tầm chém và quét rộng hơn",
      apply(p) {
        p.slashReach += 5;
      },
    },
    {
      id: "speed",
      title: "Bước Chân Nhẹ",
      desc: "+14% tốc độ di chuyển",
      apply(p) {
        p.speed = Math.round(p.speed * 1.14);
      },
    },
    {
      id: "dash",
      title: "Lướt Thần Tốc",
      desc: "Giảm 22% hồi chiêu Lướt",
      apply(p) {
        p.dashCooldownMax = Math.max(0.45, p.dashCooldownMax * 0.78);
      },
    },
    {
      id: "vitality",
      title: "Trái Tim Bền Bỉ",
      desc: "+1 máu tối đa và hồi 2 máu",
      apply(p) {
        p.maxHp = Math.min(10, p.maxHp + 1);
        p.hp = Math.min(p.maxHp, p.hp + 2);
      },
    },
  ];

  let state = "start"; // start | playing | paused | upgrade | gameover
  let bestScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
  let nextEnemyId = 1;
  let lastTime = 0;

  let player = null;
  let enemies = [];
  let pickups = [];
  let particles = [];
  let floatingTexts = [];
  let currentUpgradeChoices = [];

  let wave = 1;
  let score = 0;
  let combo = 1;
  let comboTimer = 0;
  let spawnQueue = [];
  let spawnTimer = 0;
  let shakeTimer = 0;
  let shakeMag = 0;

  const keys = new Set();

  function createPlayer() {
    return {
      x: WIDTH / 2,
      y: HEIGHT / 2,
      vx: 0,
      vy: 0,
      facing: 1, // 1 phải, -1 trái
      aimAngle: 0,
      speed: 74,
      hp: 5,
      maxHp: 5,
      damage: 1,
      slashReach: 24,
      attackCooldownMax: 0.32,
      attackCooldown: 0,
      slashTimer: 0,
      slashDuration: 0.14,
      slashAngle: 0,
      slashHitIds: new Set(),
      dashCooldownMax: 1.3,
      dashCooldown: 0,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      invulnTimer: 0,
      animTime: 0,
      moving: false,
    };
  }

  function startNewGame() {
    SFX.init();
    player = createPlayer();
    enemies = [];
    pickups = [];
    particles = [];
    floatingTexts = [];
    wave = 1;
    score = 0;
    combo = 1;
    comboTimer = 0;
    shakeTimer = 0;
    state = "playing";

    setupWave(wave);
    syncScreens();
    updateHud();
  }

  function setupWave(waveNum) {
    spawnQueue = [];
    const totalCount = 4 + Math.floor(waveNum * 2.2);

    if (waveNum % 5 === 0) {
      spawnQueue.push("boss");
    }

    for (let i = 0; i < totalCount; i++) {
      const r = Math.random();
      if (waveNum >= 3 && r < 0.25) {
        spawnQueue.push("red");
      } else if (waveNum >= 2 && r < 0.55) {
        spawnQueue.push("blue");
      } else {
        spawnQueue.push("green");
      }
    }
    spawnTimer = 0.25;
    addFloatingText(WIDTH / 2, 42, `ĐỢT ${waveNum}`, "#f4b41b");
  }

  function spawnEnemy(type, customX, customY) {
    let x = customX;
    let y = customY;
    if (x === undefined || y === undefined) {
      // Chọn vị trí ngẫu nhiên gần mép đấu trường, tránh sát người chơi
      for (let attempt = 0; attempt < 12; attempt++) {
        const edge = Math.floor(Math.random() * 4);
        if (edge === 0) {
          x = ARENA_MIN_X + 6 + Math.random() * (ARENA_MAX_X - ARENA_MIN_X - 12);
          y = ARENA_MIN_Y + 8;
        } else if (edge === 1) {
          x = ARENA_MIN_X + 6 + Math.random() * (ARENA_MAX_X - ARENA_MIN_X - 12);
          y = ARENA_MAX_Y - 8;
        } else if (edge === 2) {
          x = ARENA_MIN_X + 8;
          y = ARENA_MIN_Y + 6 + Math.random() * (ARENA_MAX_Y - ARENA_MIN_Y - 12);
        } else {
          x = ARENA_MAX_X - 8;
          y = ARENA_MIN_Y + 6 + Math.random() * (ARENA_MAX_Y - ARENA_MIN_Y - 12);
        }
        if (Math.hypot(x - player.x, y - player.y) > 48) break;
      }
    }

    const baseStats = {
      green: {
        hp: 2 + Math.floor(wave / 6),
        speed: 28 + Math.min(18, wave * 1.2),
        radius: 5,
        points: 10,
        kbResist: 1,
      },
      blue: {
        hp: 2 + Math.floor(wave / 7),
        speed: 40 + Math.min(16, wave),
        radius: 5,
        points: 20,
        kbResist: 0.9,
      },
      red: {
        hp: 4 + Math.floor(wave / 3),
        speed: 22 + Math.min(10, wave * 0.8),
        radius: 6,
        points: 30,
        kbResist: 0.45,
      },
      boss: {
        hp: 18 + wave * 3,
        speed: 25,
        radius: 8,
        points: 150,
        kbResist: 0.25,
      },
    }[type];

    enemies.push({
      id: nextEnemyId++,
      type,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: baseStats.hp,
      maxHp: baseStats.hp,
      speed: baseStats.speed,
      radius: baseStats.radius,
      points: baseStats.points,
      kbResist: baseStats.kbResist,
      facing: 1,
      spawnDelay: 0.45,
      flashTimer: 0,
      animTime: Math.random() * 2,
      aiTimer: 1 + Math.random(),
      lungeTimer: 0,
      lungeVx: 0,
      lungeVy: 0,
    });
  }

  function addParticles(x, y, color, count, speed = 45, life = 0.35) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        color,
        size: Math.random() < 0.5 ? 2 : 1,
        life,
        maxLife: life,
      });
    }
  }

  function addFloatingText(x, y, text, color = "#ffffff") {
    floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.75,
      maxLife: 0.75,
    });
  }

  function triggerShake(mag, time) {
    shakeMag = Math.max(shakeMag, mag);
    shakeTimer = Math.max(shakeTimer, time);
  }

  function triggerAttack(angleOverride) {
    if (state !== "playing" || !player) return;
    if (player.attackCooldown > 0) return;

    if (typeof angleOverride === "number") {
      player.aimAngle = angleOverride;
    }
    player.facing = Math.cos(player.aimAngle) >= 0 ? 1 : -1;
    player.attackCooldown = player.attackCooldownMax;
    player.slashTimer = player.slashDuration;
    player.slashAngle = player.aimAngle;
    player.slashHitIds = new Set();
    SFX.slash();
  }

  function triggerDash() {
    if (state !== "playing" || !player) return;
    if (player.dashCooldown > 0 || player.dashTimer > 0) return;

    let dx = 0;
    let dy = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) dy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) dy += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) dx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) dx += 1;

    let angle = player.aimAngle;
    if (dx !== 0 || dy !== 0) {
      angle = Math.atan2(dy, dx);
    }

    player.dashTimer = 0.16;
    player.dashCooldown = player.dashCooldownMax;
    player.invulnTimer = Math.max(player.invulnTimer, 0.22);
    player.dashVx = Math.cos(angle) * 210;
    player.dashVy = Math.sin(angle) * 210;
    SFX.dash();
    addParticles(player.x, player.y + 3, "#73eff7", 8, 35, 0.25);
  }

  function angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  }

  function damagePlayer(amount, knockX, knockY) {
    if (player.invulnTimer > 0) return;
    player.hp = Math.max(0, player.hp - amount);
    player.invulnTimer = 0.9;
    combo = 1;
    comboTimer = 0;
    SFX.hurt();
    triggerShake(3, 0.18);
    addParticles(player.x, player.y, "#e43b44", 10, 60, 0.35);

    const len = Math.hypot(knockX, knockY) || 1;
    player.vx = (knockX / len) * 90;
    player.vy = (knockY / len) * 90;

    updateHud();

    if (player.hp <= 0) {
      state = "gameover";
      SFX.gameOver();
      if (score > bestScore) {
        bestScore = score;
        localStorage.setItem(STORAGE_KEY, String(bestScore));
      }
      finalScoreEl.textContent = String(score);
      finalWaveEl.textContent = `Đợt ${wave}`;
      finalBestEl.textContent = String(bestScore);
      syncScreens();
    }
  }

  function openUpgradeScreen() {
    state = "upgrade";
    SFX.waveClear();

    const pool = [...UPGRADES];
    currentUpgradeChoices = [];
    for (let i = 0; i < 3 && pool.length > 0; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      currentUpgradeChoices.push(pool.splice(idx, 1)[0]);
    }

    upgradeListEl.innerHTML = "";
    currentUpgradeChoices.forEach((upg, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "upgrade-card";
      btn.innerHTML = `
        <span class="upgrade-key">[PHÍM ${index + 1}]</span>
        <span class="upgrade-title">${upg.title}</span>
        <span class="upgrade-desc">${upg.desc}</span>
      `;
      btn.addEventListener("click", () => chooseUpgrade(index));
      upgradeListEl.appendChild(btn);
    });

    syncScreens();
  }

  function chooseUpgrade(index) {
    if (state !== "upgrade") return;
    const upg = currentUpgradeChoices[index];
    if (!upg) return;

    upg.apply(player);
    SFX.heal();
    wave += 1;
    state = "playing";
    setupWave(wave);
    syncScreens();
    updateHud();
  }

  function update(dt) {
    if (state !== "playing") return;

    // Timers
    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
      if (shakeTimer === 0) shakeMag = 0;
    }

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        combo = 1;
        updateHud();
      }
    }

    // Spawn queue
    if (spawnQueue.length > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const nextType = spawnQueue.shift();
        spawnEnemy(nextType);
        spawnTimer = Math.max(0.28, 0.78 - wave * 0.04);
      }
    }

    // Player movement
    player.attackCooldown = Math.max(0, player.attackCooldown - dt);
    player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    player.invulnTimer = Math.max(0, player.invulnTimer - dt);

    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      player.x += player.dashVx * dt;
      player.y += player.dashVy * dt;
      if (Math.random() < 0.65) {
        addParticles(player.x, player.y + 3, "#73eff7", 1, 15, 0.18);
      }
    } else {
      let mx = 0;
      let my = 0;
      if (keys.has("KeyW") || keys.has("ArrowUp")) my -= 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) my += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;

      player.moving = mx !== 0 || my !== 0;
      if (player.moving) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        player.aimAngle = Math.atan2(my, mx);
        if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
        player.animTime += dt * 8;
      } else {
        player.animTime = 0;
      }

      player.x += (mx * player.speed + player.vx) * dt;
      player.y += (my * player.speed + player.vy) * dt;
      player.vx *= Math.pow(0.01, dt);
      player.vy *= Math.pow(0.01, dt);
    }

    // Clamp player in arena
    player.x = Math.max(ARENA_MIN_X, Math.min(ARENA_MAX_X, player.x));
    player.y = Math.max(ARENA_MIN_Y, Math.min(ARENA_MAX_Y, player.y));

    // Active sword slash hit detection
    if (player.slashTimer > 0) {
      player.slashTimer -= dt;
      for (const e of enemies) {
        if (e.spawnDelay > 0 || player.slashHitIds.has(e.id)) continue;
        const dx = e.x - player.x;
        const dy = e.y - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= player.slashReach + e.radius) {
          const ang = Math.atan2(dy, dx);
          if (dist < 10 || angleDiff(ang, player.slashAngle) <= 1.2) {
            player.slashHitIds.add(e.id);
            e.hp -= player.damage;
            e.flashTimer = 0.12;
            const kb = 120 * e.kbResist;
            const dLen = dist || 1;
            e.vx += (dx / dLen) * kb;
            e.vy += (dy / dLen) * kb;
            SFX.hit();
            triggerShake(1.6, 0.08);
            addParticles(e.x, e.y, "#ffffff", 5, 55, 0.25);
          }
        }
      }
    }

    // Update enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.animTime += dt * 5;
      if (e.flashTimer > 0) e.flashTimer -= dt;

      if (e.spawnDelay > 0) {
        e.spawnDelay -= dt;
        continue;
      }

      if (e.hp <= 0) {
        // Enemy defeated
        const gained = e.points * combo;
        score += gained;
        combo = Math.min(8, combo + 1);
        comboTimer = 2.6;
        SFX.slimePop();

        const popColor =
          e.type === "blue"
            ? "#73eff7"
            : e.type === "red"
            ? "#e43b44"
            : e.type === "boss"
            ? "#ff77a8"
            : "#a7f070";
        addParticles(e.x, e.y, popColor, e.type === "boss" ? 20 : 9, 65, 0.38);
        addFloatingText(e.x, e.y - 6, `+${gained}`, "#ffcd75");

        // Drops
        const dropRoll = Math.random();
        if (player.hp < player.maxHp && dropRoll < 0.14) {
          pickups.push({ type: "heart", x: e.x, y: e.y, life: 10, anim: 0 });
        } else if (dropRoll < 0.65 || e.type === "boss") {
          const count = e.type === "boss" ? 5 : 1;
          for (let c = 0; c < count; c++) {
            pickups.push({
              type: "coin",
              x: e.x + (Math.random() - 0.5) * 12,
              y: e.y + (Math.random() - 0.5) * 12,
              life: 12,
              anim: Math.random() * 3,
            });
          }
        }

        enemies.splice(i, 1);
        updateHud();
        continue;
      }

      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      e.facing = dx >= 0 ? 1 : -1;

      if (e.type === "blue") {
        e.aiTimer -= dt;
        if (e.lungeTimer > 0) {
          e.lungeTimer -= dt;
          e.x += e.lungeVx * dt;
          e.y += e.lungeVy * dt;
        } else if (e.aiTimer <= 0 && dist < 85) {
          e.lungeTimer = 0.28;
          e.lungeVx = (dx / dist) * 105;
          e.lungeVy = (dy / dist) * 105;
          e.aiTimer = 1.8 + Math.random() * 0.7;
        } else {
          e.x += ((dx / dist) * e.speed + e.vx) * dt;
          e.y += ((dy / dist) * e.speed + e.vy) * dt;
        }
      } else if (e.type === "boss") {
        e.aiTimer -= dt;
        if (e.lungeTimer > 0) {
          e.lungeTimer -= dt;
          e.x += e.lungeVx * dt;
          e.y += e.lungeVy * dt;
        } else if (e.aiTimer <= 0) {
          e.lungeTimer = 0.35;
          e.lungeVx = (dx / dist) * 115;
          e.lungeVy = (dy / dist) * 115;
          e.aiTimer = 2.4;
          if (enemies.length < 10) {
            spawnEnemy("green", e.x - 10, e.y);
            spawnEnemy("green", e.x + 10, e.y);
          }
        } else {
          e.x += ((dx / dist) * e.speed + e.vx) * dt;
          e.y += ((dy / dist) * e.speed + e.vy) * dt;
        }
      } else {
        e.x += ((dx / dist) * e.speed + e.vx) * dt;
        e.y += ((dy / dist) * e.speed + e.vy) * dt;
      }

      e.vx *= Math.pow(0.005, dt);
      e.vy *= Math.pow(0.005, dt);

      e.x = Math.max(ARENA_MIN_X, Math.min(ARENA_MAX_X, e.x));
      e.y = Math.max(ARENA_MIN_Y, Math.min(ARENA_MAX_Y, e.y));

      // Tách nhẹ các slime khỏi nhau
      for (let j = i - 1; j >= 0; j--) {
        const other = enemies[j];
        if (other.spawnDelay > 0) continue;
        const ox = e.x - other.x;
        const oy = e.y - other.y;
        const od = Math.hypot(ox, oy);
        const minDist = e.radius + other.radius;
        if (od > 0 && od < minDist) {
          const push = (minDist - od) * 0.5;
          e.x += (ox / od) * push;
          e.y += (oy / od) * push;
          other.x -= (ox / od) * push;
          other.y -= (oy / od) * push;
        }
      }

      // Va chạm người chơi
      const pd = Math.hypot(player.x - e.x, player.y - e.y);
      if (pd < e.radius + 4) {
        damagePlayer(1, player.x - e.x, player.y - e.y);
      }
    }

    // Pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.life -= dt;
      p.anim += dt * 6;
      if (p.life <= 0) {
        pickups.splice(i, 1);
        continue;
      }
      const dist = Math.hypot(player.x - p.x, player.y - p.y);
      // Hút nhẹ khi lại gần
      if (dist < 26 && dist > 1) {
        p.x += ((player.x - p.x) / dist) * 55 * dt;
        p.y += ((player.y - p.y) / dist) * 55 * dt;
      }
      if (dist < 10) {
        if (p.type === "coin") {
          const bonus = 15 * combo;
          score += bonus;
          SFX.coin();
          addFloatingText(p.x, p.y - 4, `+${bonus}`, "#f4b41b");
        } else if (p.type === "heart") {
          player.hp = Math.min(player.maxHp, player.hp + 1);
          SFX.heal();
          addFloatingText(p.x, p.y - 4, "+1 HP", "#63c74d");
        }
        pickups.splice(i, 1);
        updateHud();
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    // Floating texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life -= dt;
      ft.y -= 14 * dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    // Update dash bar smoothly
    const dashRatio =
      player.dashCooldown <= 0 ? 1 : 1 - player.dashCooldown / player.dashCooldownMax;
    dashFillEl.style.width = `${Math.round(dashRatio * 100)}%`;
    dashFillEl.classList.toggle("cooldown", player.dashCooldown > 0);

    // Check wave completion
    if (spawnQueue.length === 0 && enemies.length === 0) {
      openUpgradeScreen();
    }
  }

  function renderArena() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const isWall = r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1;
        const tile = isWall
          ? SPRITES.wallTile
          : SPRITES.floorTiles[floorMap[r][c]];
        ctx.drawImage(tile, c * TILE, r * TILE);
      }
    }
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      const sx = Math.round((Math.random() - 0.5) * 2 * shakeMag);
      const sy = Math.round((Math.random() - 0.5) * 2 * shakeMag);
      ctx.translate(sx, sy);
    }

    renderArena();

    if (!player) {
      // Vẽ minh họa nhẹ ở màn hình chờ
      ctx.drawImage(SPRITES.knightIdle.right, WIDTH / 2 - 6, HEIGHT / 2 - 7);
      ctx.drawImage(SPRITES.slimeGreen[0].left, WIDTH / 2 + 28, HEIGHT / 2 - 4);
      ctx.drawImage(SPRITES.slimeBlue[1].right, WIDTH / 2 - 40, HEIGHT / 2 - 4);
      ctx.restore();
      return;
    }

    // Pickups
    for (const p of pickups) {
      if (p.life < 2 && Math.floor(p.life * 10) % 2 === 0) continue;
      const bob = Math.round(Math.sin(p.anim) * 1);
      if (p.type === "coin") {
        const frame = Math.floor(p.anim) % 2;
        ctx.drawImage(SPRITES.coin[frame], Math.round(p.x - 4), Math.round(p.y - 4 + bob));
      } else {
        ctx.drawImage(SPRITES.heart, Math.round(p.x - 4), Math.round(p.y - 4 + bob));
      }
    }

    // Enemies
    for (const e of enemies) {
      const ex = Math.round(e.x);
      const ey = Math.round(e.y);

      if (e.spawnDelay > 0) {
        ctx.strokeStyle = "#f4b41b";
        ctx.lineWidth = 1;
        const r = Math.max(2, Math.round((1 - e.spawnDelay / 0.45) * e.radius));
        ctx.strokeRect(ex - r, ey - r, r * 2, r * 2);
        continue;
      }

      // Bóng dưới chân
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.fillRect(ex - e.radius + 1, ey + e.radius - 1, e.radius * 2 - 2, 2);

      const frameIdx = Math.floor(e.animTime) % 2;
      const spriteSet =
        e.type === "blue"
          ? SPRITES.slimeBlue
          : e.type === "red"
          ? SPRITES.slimeRed
          : e.type === "boss"
          ? SPRITES.slimeBoss
          : SPRITES.slimeGreen;

      const spr = e.facing >= 0 ? spriteSet[frameIdx].right : spriteSet[frameIdx].left;
      const drawW = spr.width;
      const drawH = spr.height;

      if (e.flashTimer > 0) {
        ctx.globalAlpha = 0.6;
        ctx.drawImage(spr, ex - Math.floor(drawW / 2), ey - Math.floor(drawH / 2));
        ctx.globalAlpha = 1;
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        ctx.fillRect(ex - 4, ey - 4, 8, 6);
      } else {
        ctx.drawImage(spr, ex - Math.floor(drawW / 2), ey - Math.floor(drawH / 2));
      }

      // Thanh máu nhỏ cho quái nhiều máu
      if (e.hp < e.maxHp) {
        const bw = e.type === "boss" ? 16 : 10;
        const bx = ex - Math.floor(bw / 2);
        const by = ey - Math.floor(drawH / 2) - 4;
        ctx.fillStyle = "#181425";
        ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
        ctx.fillStyle = "#e43b44";
        ctx.fillRect(bx, by, Math.max(1, Math.round((e.hp / e.maxHp) * bw)), 2);
      }
    }

    // Player shadow
    const px = Math.round(player.x);
    const py = Math.round(player.y);
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.fillRect(px - 4, py + 6, 8, 2);

    // Player sprite
    const blinkSkip =
      player.invulnTimer > 0 &&
      player.dashTimer <= 0 &&
      Math.floor(player.invulnTimer * 18) % 2 === 0;
    if (!blinkSkip) {
      const walking = player.moving && Math.floor(player.animTime) % 2 === 1;
      const knightSet = walking ? SPRITES.knightWalk : SPRITES.knightIdle;
      const knightSpr = player.facing >= 0 ? knightSet.right : knightSet.left;
      ctx.drawImage(knightSpr, px - 6, py - 7);
    }

    // Sword & Slash arc
    if (player.slashTimer > 0) {
      const progress = 1 - player.slashTimer / player.slashDuration;
      const swingAngle = player.slashAngle - 1.1 + progress * 2.2;

      // Vệt chém pixel
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        px,
        py,
        player.slashReach - 4,
        player.slashAngle - 1.0,
        player.slashAngle + 1.0
      );
      ctx.stroke();

      ctx.strokeStyle = "#73eff7";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(
        px,
        py,
        player.slashReach - 7,
        player.slashAngle - 0.85,
        player.slashAngle + 0.85
      );
      ctx.stroke();

      // Vẽ thanh kiếm xoay theo nhát chém
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(swingAngle);
      ctx.drawImage(SPRITES.sword, 6, -2);
      ctx.restore();
    } else {
      // Kiếm cầm trên tay khi đứng/chạy
      ctx.save();
      ctx.translate(px + player.facing * 4, py + 1);
      ctx.rotate(player.facing >= 0 ? -0.35 : Math.PI + 0.35);
      ctx.drawImage(SPRITES.sword, 0, -2);
      ctx.restore();
    }

    // Particles
    for (const pt of particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }

    // Floating pixel score popups
    ctx.font = "bold 7px monospace";
    ctx.textAlign = "center";
    for (const ft of floatingTexts) {
      ctx.fillStyle = "#181425";
      ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    }

    ctx.restore();
  }

  function updateHud() {
    if (!player) return;

    heartsEl.innerHTML = "";
    for (let i = 0; i < player.maxHp; i++) {
      const span = document.createElement("span");
      span.className = i < player.hp ? "heart" : "heart empty";
      heartsEl.appendChild(span);
    }

    waveEl.textContent = `ĐỢT ${wave}`;
    scoreEl.textContent = String(score);
    bestEl.textContent = String(Math.max(bestScore, score));

    if (combo > 1) {
      comboEl.textContent = `x${combo}`;
      comboEl.classList.remove("hidden");
    } else {
      comboEl.classList.add("hidden");
    }
  }

  function syncScreens() {
    hudEl.classList.toggle("hidden", state === "start");
    screenStart.classList.toggle("hidden", state !== "start");
    screenPause.classList.toggle("hidden", state !== "paused");
    screenUpgrade.classList.toggle("hidden", state !== "upgrade");
    screenGameOver.classList.toggle("hidden", state !== "gameover");
    btnPause.textContent = state === "paused" ? "Tiếp tục" : "Tạm dừng";
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      syncScreens();
    } else if (state === "paused") {
      state = "playing";
      syncScreens();
    }
  }

  function toggleSound() {
    const enabled = SFX.toggle();
    btnSound.textContent = enabled ? "Âm thanh: BẬT" : "Âm thanh: TẮT";
  }

  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min(0.05, (timestamp - lastTime) / 1000);
    lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Keyboard controls
  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);

    if (e.code === "KeyM") {
      toggleSound();
      return;
    }

    if (e.code === "KeyP" || e.code === "Escape") {
      togglePause();
      return;
    }

    if (state === "start" || state === "gameover") {
      if (e.code === "Enter" || e.code === "Space") {
        startNewGame();
      }
      return;
    }

    if (state === "upgrade") {
      if (e.code === "Digit1") chooseUpgrade(0);
      if (e.code === "Digit2") chooseUpgrade(1);
      if (e.code === "Digit3") chooseUpgrade(2);
      return;
    }

    if (state === "playing") {
      if (e.code === "Space" || e.code === "KeyJ") {
        triggerAttack();
      } else if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyK") {
        triggerDash();
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  // Mouse controls on canvas
  canvas.addEventListener("mousedown", (e) => {
    if (state !== "playing" || !player) return;
    SFX.init();
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * WIDTH;
    const my = ((e.clientY - rect.top) / rect.height) * HEIGHT;
    const ang = Math.atan2(my - player.y, mx - player.x);

    if (e.button === 0) {
      triggerAttack(ang);
    } else if (e.button === 2) {
      player.aimAngle = ang;
      triggerDash();
    }
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // Button listeners
  btnStart.addEventListener("click", startNewGame);
  btnRestart.addEventListener("click", startNewGame);
  btnRestartPause.addEventListener("click", startNewGame);
  btnResume.addEventListener("click", togglePause);
  btnPause.addEventListener("click", togglePause);
  btnSound.addEventListener("click", toggleSound);

  bestEl.textContent = String(bestScore);
  syncScreens();
  requestAnimationFrame(loop);
})();
