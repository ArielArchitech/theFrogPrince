/*-- gameEngine.js | The Frog Prince – A Royal Crossing --*/
/*-- Frogger-style canvas game, fairy-tale themed, no pixel art --*/

'use strict';

/*-- Utility: Clamp --*/
const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

/*-- Utility: Random Range --*/
const randRange = (min, max) => min + Math.random() * (max - min);

/*-- Utility: Random Integer --*/
const randInt = (min, max) => Math.floor(randRange(min, max + 1));

/*-- Game Constants --*/
const GAME_CONFIG = {
    cols: 13,        /*--! Horizontal grid cells --*/
    rows: 14,        /*--! Total vertical rows (0 = palace/goal, 13 = start) --*/
    baseSpeed: 2.0,       /*--! Base obstacle speed multiplier --*/
    speedIncrement: 0.35,      /*--! Speed added per level --*/
    lives: 3,
    maxLevel: 5,
    riverStart: 2,         /*--! Row index where river begins --*/
    riverEnd: 6,         /*--! Row index where river ends --*/
    roadStart: 8,         /*--! Row index where road begins --*/
    roadEnd: 12,        /*--! Row index where road ends --*/
    goalRow: 0,
    startRow: 13,
    safeRows: [0, 1, 7, 13],  /*--! Rows with no hazards --*/
    logBonus: 10,
    stepBonus: 5,
    goalBonus: 100,
    lifeDeductScore: 20,
};

/*-- Colour Palette (matches CSS theme) --*/
const PALETTE = {
    night: '#0a0f1a',
    forest: '#0d2213',
    forestDark: '#091810',
    safeGrass: '#1c4520',
    safeGrassAlt: '#163818',
    river: '#0e2744',
    riverAlt: '#0a1f38',
    road: '#1e1e2e',
    roadAlt: '#181826',
    roadMarkings: '#3a3a5a',
    gold: '#e8c84a',
    goldLight: '#f5e08a',
    goldDark: '#a8892a',
    parchment: '#f5ead0',
    royalPurple: '#3d1a5c',
    emerald: '#2d6a3f',
    scarlet: '#8b1a1a',
    frogGreen: '#4caf50',
    frogDark: '#2e7d32',
    frogEye: '#1a3a1a',
    frogBelly: '#a5d6a7',
    logBrown: '#6d4c1f',
    logLight: '#8b6332',
    logDark: '#4a3010',
    lilyGreen: '#3a7a3a',
    lilyPink: '#d4748a',
    carriage1: '#8b1a1a',
    carriage2: '#1a3a8b',
    carriage3: '#8b6a1a',
    wheel: '#2a2a2a',
    wheelSpoke: '#555',
    horseDark: '#5a3a1a',
    horseLight: '#7a5a2a',
};

/*-- Global State --*/
let canvas, ctx;
let gameState = 'splash';   /*--! splash | running | dead | victory | paused --*/
let score = 0;
let lives = GAME_CONFIG.lives;
let level = 1;
let animFrameId = null;
let lastTime = 0;

/*-- Player State --*/
const player = {
    col: 6,
    row: GAME_CONFIG.startRow,
    size: 1,           /*--! grid-cell fraction --*/
    isOnLog: false,
    logVelX: 0,
    moving: false,
    moveTimer: 0,
    moveDelay: 120,         /*--! ms between key presses --*/
    deathAnim: 0,
    crownAnim: 0,
};

/*-- Obstacle Lanes --*/
let riverLanes = [];
let roadLanes = [];

/*-- Canvas Sizing --*/
let cellW = 0;
let cellH = 0;
let canvasW = 0;
let canvasH = 0;

/*-- Toast Timer --*/
let toastTimer = null;

/*-- Input State --*/
const keys = { up: false, down: false, left: false, right: false };
let keyHandled = { up: false, down: false, left: false, right: false };


/*---------------------------------------------------------------*/
/*-- Section: Initialisation --*/
/*---------------------------------------------------------------*/

function initGame() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');

    sizeCanvas();
    setupLanes();
    bindInput();
    bindMobileControls();
    bindUIButtons();

    window.addEventListener('resize', onResize);
}

/*-- Canvas Sizing: fills available space while keeping 13:14 ratio --*/
function sizeCanvas() {
    const container = document.getElementById('canvasContainer');
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    const ratio = GAME_CONFIG.cols / GAME_CONFIG.rows;

    let w = cw;
    let h = w / ratio;
    if (h > ch) { h = ch; w = h * ratio; }

    canvas.width = Math.floor(w);
    canvas.height = Math.floor(h);
    canvasW = canvas.width;
    canvasH = canvas.height;
    cellW = canvasW / GAME_CONFIG.cols;
    cellH = canvasH / GAME_CONFIG.rows;
}

function onResize() {
    sizeCanvas();
    buildLanes(); /*--! Rebuild with new cell dimensions --*/
}

/*-- Start / Restart --*/
function startGame() {
    score = 0;
    lives = GAME_CONFIG.lives;
    level = 1;
    resetPlayer();
    buildLanes();
    updateHud();
    gameState = 'running';
    hideAllOverlays();
    if (animFrameId) cancelAnimationFrame(animFrameId);
    lastTime = performance.now();
    animFrameId = requestAnimationFrame(gameLoop);
}

function resetPlayer() {
    player.col = Math.floor(GAME_CONFIG.cols / 2);
    player.row = GAME_CONFIG.startRow;
    player.isOnLog = false;
    player.logVelX = 0;
    player.deathAnim = 0;
    player.crownAnim = 0;
}


/*---------------------------------------------------------------*/
/*-- Section: Lane / Obstacle Setup --*/
/*---------------------------------------------------------------*/

function setupLanes() {
    buildLanes();
}

function buildLanes() {
    const speed = GAME_CONFIG.baseSpeed + (level - 1) * GAME_CONFIG.speedIncrement;
    riverLanes = [];
    roadLanes = [];

    /*--! River rows 2-6: logs and lily pads flowing --*/
    const riverRows = [2, 3, 4, 5, 6];
    riverRows.forEach((row, i) => {
        const dir = i % 2 === 0 ? 1 : -1;
        const type = i % 3 === 0 ? 'lilyPad' : 'log';
        const laneSpeed = speed * (0.7 + i * 0.15) * dir;
        riverLanes.push(createLane(row, type, laneSpeed));
    });

    /*--! Road rows 8-12: royal carriages moving --*/
    const roadRows = [8, 9, 10, 11, 12];
    roadRows.forEach((row, i) => {
        const dir = i % 2 === 0 ? -1 : 1;
        const laneSpeed = speed * (0.8 + i * 0.2) * dir;
        roadLanes.push(createLane(row, 'carriage', laneSpeed));
    });
}

function createLane(row, type, velX) {
    const obstacles = [];
    const count = type === 'log' ? randInt(2, 3) : randInt(2, 4);
    const spacing = canvasW / count;

    for (let i = 0; i < count; i++) {
        const w = type === 'log' ? cellW * randRange(2.4, 3.8) :
            type === 'lilyPad' ? cellW * randRange(1.0, 1.6) :
                cellW * randRange(2.0, 3.2);
        obstacles.push({
            x: i * spacing + randRange(-spacing * 0.15, spacing * 0.15),
            y: row * cellH,
            w,
            h: cellH * 0.78,
            velX,
            type,
            variant: randInt(0, 2),
        });
    }
    return { row, type, velX, obstacles };
}


/*---------------------------------------------------------------*/
/*-- Section: Game Loop --*/
/*---------------------------------------------------------------*/

function gameLoop(timestamp) {
    const dt = Math.min(timestamp - lastTime, 50); /*--! cap dt at 50ms --*/
    lastTime = timestamp;

    if (gameState === 'running') {
        update(dt);
        draw();
    } else if (gameState === 'dead') {
        updateDeath(dt);
        draw();
    }

    animFrameId = requestAnimationFrame(gameLoop);
}


/*---------------------------------------------------------------*/
/*-- Section: Update Logic --*/
/*---------------------------------------------------------------*/

function update(dt) {
    updateObstacles(dt);
    handleInput();
    resolvePlayerPosition();
}

function updateObstacles(dt) {
    const allLanes = [...riverLanes, ...roadLanes];
    allLanes.forEach(lane => {
        lane.obstacles.forEach(obs => {
            obs.x += obs.velX * (dt / 16);
            /*--! Wrap obstacles horizontally --*/
            if (obs.velX > 0 && obs.x > canvasW + obs.w) obs.x = -obs.w;
            if (obs.velX < 0 && obs.x + obs.w < 0) obs.x = canvasW + obs.w;
        });
    });
}

function handleInput() {
    if (player.moveTimer > 0) { player.moveTimer -= 16; return; }

    const dirs = ['up', 'down', 'left', 'right'];
    let moved = false;

    dirs.forEach(dir => {
        if (keys[dir] && !keyHandled[dir] && !moved) {
            moved = true;
            keyHandled[dir] = true;
            movePlayer(dir);
        }
        if (!keys[dir]) keyHandled[dir] = false;
    });
}

function movePlayer(dir) {
    const { cols, rows } = GAME_CONFIG;
    let newCol = player.col;
    let newRow = player.row;

    if (dir === 'up') newRow--;
    if (dir === 'down') newRow++;
    if (dir === 'left') newCol--;
    if (dir === 'right') newCol++;

    newCol = clamp(newCol, 0, cols - 1);
    newRow = clamp(newRow, 0, rows - 1);

    player.col = newCol;
    player.row = newRow;
    player.moveTimer = player.moveDelay;
    player.isOnLog = false;
    player.logVelX = 0;

    score += GAME_CONFIG.stepBonus;
    updateHud();

    /*--! Check if reached the palace (goal row) --*/
    if (player.row === GAME_CONFIG.goalRow) {
        reachGoal();
    }
}

function resolvePlayerPosition() {
    const { safeRows } = GAME_CONFIG;
    if (safeRows.includes(player.row)) { player.isOnLog = false; return; }

    const isRiverRow = player.row >= GAME_CONFIG.riverStart && player.row <= GAME_CONFIG.riverEnd;
    const isRoadRow = player.row >= GAME_CONFIG.roadStart && player.row <= GAME_CONFIG.roadEnd;

    if (isRiverRow) {
        resolveRiver();
    } else if (isRoadRow) {
        resolveRoad();
    }
}

function resolveRiver() {
    const lane = riverLanes.find(l => l.row === player.row);
    if (!lane) return;

    const px = player.col * cellW + cellW / 2;
    const py = player.row * cellH + cellH / 2;
    let onSomething = false;

    lane.obstacles.forEach(obs => {
        if (px >= obs.x && px <= obs.x + obs.w &&
            py >= obs.y && py <= obs.y + obs.h) {
            onSomething = true;
            player.isOnLog = true;
            player.logVelX = obs.velX;
        }
    });

    if (onSomething) {
        /*--! Drift player with log --*/
        const drift = player.logVelX * (16 / 16);
        const rawCol = player.col + drift / cellW;
        player.col = rawCol;

        /*--! Fell off side --*/
        if (player.col < 0 || player.col >= GAME_CONFIG.cols) {
            triggerDeath('sweptAway');
        }
    } else {
        triggerDeath('drowned');
    }
}

function resolveRoad() {
    const lane = roadLanes.find(l => l.row === player.row);
    if (!lane) return;

    const px = Math.round(player.col) * cellW + cellW / 2;
    const py = player.row * cellH + cellH / 2;

    lane.obstacles.forEach(obs => {
        const hitPadding = cellW * 0.25;
        if (px >= obs.x + hitPadding && px <= obs.x + obs.w - hitPadding &&
            py >= obs.y + cellH * 0.1 && py <= obs.y + obs.h - cellH * 0.1) {
            triggerDeath('crushed');
        }
    });
}

function triggerDeath(cause) {
    if (gameState !== 'running') return;
    lives--;
    score = Math.max(0, score - GAME_CONFIG.lifeDeductScore);
    player.deathAnim = 1200; /*--! ms --*/
    gameState = 'dead';

    const msgs = {
        drowned: 'The prince fell into the river… 💧',
        sweptAway: 'Swept away by the current… 🌊',
        crushed: 'A royal carriage blocked the path… 🪨',
    };
    showToast(msgs[cause] || 'The curse struck again…');
    updateHud();
}

function updateDeath(dt) {
    player.deathAnim -= dt;
    if (player.deathAnim <= 0) {
        if (lives <= 0) {
            endGame();
        } else {
            resetPlayer();
            gameState = 'running';
        }
    }
}

function reachGoal() {
    score += GAME_CONFIG.goalBonus * level;
    player.crownAnim = 1500;
    showToast('The princess awaits! 👑');

    if (level >= GAME_CONFIG.maxLevel) {
        setTimeout(triggerVictory, 1200);
    } else {
        level++;
        updateHud();
        showToast(`Level ${level}! The road grows harder… 🐸`);
        setTimeout(() => {
            buildLanes();
            resetPlayer();
        }, 1000);
    }
    updateHud();
}

function endGame() {
    gameState = 'gameover';
    document.getElementById('finalScore').textContent = score;
    showOverlay('gameOverScreen');
    cancelAnimationFrame(animFrameId);
}

function triggerVictory() {
    gameState = 'victory';
    document.getElementById('victoryScore').textContent = score;
    showOverlay('victoryScreen');
    cancelAnimationFrame(animFrameId);
}


/*---------------------------------------------------------------*/
/*-- Section: Drawing --*/
/*---------------------------------------------------------------*/

function draw() {
    ctx.clearRect(0, 0, canvasW, canvasH);
    /*--! Background image is rendered by CSS on #canvasContainer; canvas is transparent --*/
    drawZones();
    drawRiverLanes();
    drawRoadLanes();
    drawPalace();
    drawSafeIsland();
    drawPlayer();
}

/*-- Draw Zone Bands --*/
function drawZones() {
    const { rows, riverStart, riverEnd, roadStart, roadEnd } = GAME_CONFIG;

    for (let row = 0; row < rows; row++) {
        const y = row * cellH;
        const isRiver = row >= riverStart && row <= riverEnd;
        const isRoad = row >= roadStart && row <= roadEnd;

        if (isRiver) {
            /*--! River: deep blue gradient bands --*/
            const rGrad = ctx.createLinearGradient(0, y, canvasW, y + cellH);
            rGrad.addColorStop(0, row % 2 === 0 ? PALETTE.river : PALETTE.riverAlt);
            rGrad.addColorStop(1, row % 2 === 0 ? PALETTE.riverAlt : PALETTE.river);
            ctx.fillStyle = rGrad;
            ctx.fillRect(0, y, canvasW, cellH);
            drawWaterShimmer(y, cellH, row);
        } else if (isRoad) {
            /*--! Road: dark cobblestone --*/
            ctx.fillStyle = row % 2 === 0 ? PALETTE.road : PALETTE.roadAlt;
            ctx.fillRect(0, y, canvasW, cellH);
            drawRoadMarkings(y, cellH);
        } else if (row === 0) {
            /*--! Palace / goal row drawn separately --*/
        } else {
            /*--! Safe grass banks --*/
            const gGrad = ctx.createLinearGradient(0, y, canvasW, y + cellH);
            gGrad.addColorStop(0, row % 2 === 0 ? PALETTE.safeGrass : PALETTE.safeGrassAlt);
            gGrad.addColorStop(1, row % 2 === 0 ? PALETTE.safeGrassAlt : PALETTE.safeGrass);
            ctx.fillStyle = gGrad;
            ctx.fillRect(0, y, canvasW, cellH);
        }
    }
}

/*-- Water Shimmer Lines --*/
function drawWaterShimmer(y, h, row) {
    ctx.save();
    ctx.globalAlpha = 0.06;
    const offset = (Date.now() / (300 + row * 80)) % (cellW * 2);
    ctx.strokeStyle = '#6ab4e8';
    ctx.lineWidth = 1.5;
    for (let x = -cellW * 2 + offset; x < canvasW + cellW; x += cellW * 1.8) {
        ctx.beginPath();
        ctx.moveTo(x, y + h * 0.35);
        ctx.bezierCurveTo(x + cellW * 0.4, y + h * 0.25, x + cellW * 0.8, y + h * 0.5, x + cellW * 1.4, y + h * 0.4);
        ctx.stroke();
    }
    ctx.restore();
}

/*-- Road Markings --*/
function drawRoadMarkings(y, h) {
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = PALETTE.roadMarkings;
    ctx.lineWidth = 1;
    ctx.setLineDash([cellW * 0.5, cellW * 0.5]);
    ctx.beginPath();
    ctx.moveTo(0, y + h * 0.5);
    ctx.lineTo(canvasW, y + h * 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
}

/*-- Palace Row (row 0 – the goal) --*/
function drawPalace() {
    const y = 0;
    const h = cellH;

    /*--! Palace gradient --*/
    const pGrad = ctx.createLinearGradient(0, y, 0, y + h);
    pGrad.addColorStop(0, '#2a1840');
    pGrad.addColorStop(0.5, '#3d1a5c');
    pGrad.addColorStop(1, '#1a0d2e');
    ctx.fillStyle = pGrad;
    ctx.fillRect(0, y, canvasW, h);

    /*--! Gold border on bottom --*/
    ctx.fillStyle = PALETTE.gold;
    ctx.globalAlpha = 0.7;
    ctx.fillRect(0, y + h - 3, canvasW, 3);
    ctx.globalAlpha = 1;

    /*--! Drawers / castle turrets across top --*/
    const turretCount = GAME_CONFIG.cols;
    const tW = canvasW / turretCount;
    const tH = h * 0.55;
    for (let i = 0; i < turretCount; i++) {
        const tx = i * tW;
        ctx.fillStyle = i % 2 === 0 ? '#3d1a5c' : '#2d1240';
        ctx.fillRect(tx, y, tW - 2, tH);

        /*--! Notch (merlon) --*/
        ctx.fillStyle = '#0a0f1a';
        ctx.fillRect(tx + tW * 0.3, y, tW * 0.4, tH * 0.45);
    }

    /*--! Crown + "Palace" label in center --*/
    ctx.font = `bold ${h * 0.42}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.shadowColor = PALETTE.gold;
    ctx.shadowBlur = 12;
    ctx.fillText('👑 Royal Palace 👑', canvasW / 2, y + h * 0.73);
    ctx.shadowBlur = 0;
}

/*-- Safe Island (row 7, between river and road) --*/
function drawSafeIsland() {
    const row = 7;
    const y = row * cellH;

    const iGrad = ctx.createLinearGradient(0, y, 0, y + cellH);
    iGrad.addColorStop(0, '#1c4520');
    iGrad.addColorStop(1, '#163818');
    ctx.fillStyle = iGrad;
    ctx.fillRect(0, y, canvasW, cellH);

    /*--! Decorative flowers --*/
    const flowerColors = ['#d4748a', '#a0c060', '#e8c84a', '#7ab8d8'];
    for (let i = 0; i < 20; i++) {
        const fx = (i / 20) * canvasW + cellW * 0.25;
        const fy = y + cellH * (0.3 + (i % 3) * 0.2);
        const fr = cellH * 0.1;
        ctx.fillStyle = flowerColors[i % flowerColors.length];
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    /*--! Label --*/
    ctx.font = `italic ${cellH * 0.3}px 'Lora', serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.goldLight;
    ctx.globalAlpha = 0.6;
    ctx.fillText('~ Safe Haven ~', canvasW / 2, y + cellH * 0.5);
    ctx.globalAlpha = 1;
}

/*-- River Lane Obstacles (Logs & Lily Pads) --*/
function drawRiverLanes() {
    riverLanes.forEach(lane => {
        lane.obstacles.forEach(obs => {
            if (obs.type === 'log') {
                drawLog(obs);
            } else {
                drawLilyPad(obs);
            }
        });
    });
}

function drawLog(obs) {
    const { x, y, w, h } = obs;
    const r = h * 0.38;

    ctx.save();

    /*--! Log body --*/
    ctx.fillStyle = PALETTE.logBrown;
    roundRect(ctx, x, y + h * 0.1, w, h * 0.8, r);
    ctx.fill();

    /*--! Wood grain lines --*/
    ctx.strokeStyle = PALETTE.logDark;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.35;
    const grainCount = Math.floor(w / (cellW * 0.55));
    for (let i = 1; i < grainCount; i++) {
        const gx = x + (w / grainCount) * i;
        ctx.beginPath();
        ctx.moveTo(gx, y + h * 0.15);
        ctx.lineTo(gx, y + h * 0.85);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;

    /*--! End caps --*/
    ctx.fillStyle = PALETTE.logLight;
    ctx.beginPath();
    ctx.ellipse(x + r, y + h * 0.5, r, h * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.logLight;
    ctx.beginPath();
    ctx.ellipse(x + w - r, y + h * 0.5, r, h * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    /*--! Moss / vine decoration --*/
    ctx.fillStyle = '#3a6a2a';
    ctx.globalAlpha = 0.4;
    for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(x + w * (0.2 + i * 0.3), y + h * 0.18, h * 0.1, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
}

function drawLilyPad(obs) {
    const { x, y, w, h } = obs;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const rx = w / 2;
    const ry = h / 2 * 0.7;

    ctx.save();

    /*--! Pad --*/
    ctx.fillStyle = PALETTE.lilyGreen;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    /*--! Notch --*/
    ctx.fillStyle = PALETTE.river;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, rx * 0.35, -Math.PI / 2, -Math.PI / 2 + 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    /*--! Flower on top --*/
    if (obs.variant !== 2) {
        ctx.fillStyle = PALETTE.lilyPink;
        ctx.beginPath();
        ctx.arc(cx, cy - ry * 0.2, ry * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f5e08a';
        ctx.beginPath();
        ctx.arc(cx, cy - ry * 0.2, ry * 0.12, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

/*-- Road Lane Obstacles (Royal Carriages) --*/
function drawRoadLanes() {
    roadLanes.forEach(lane => {
        lane.obstacles.forEach(obs => {
            drawCarriage(obs);
        });
    });
}

function drawCarriage(obs) {
    const { x, y, w, h, variant } = obs;
    const bodyY = y + h * 0.18;
    const bodyH = h * 0.58;
    const wheelR = h * 0.22;
    const bodyColor = [PALETTE.carriage1, PALETTE.carriage2, PALETTE.carriage3][variant];

    ctx.save();

    /*--! Horse --*/
    const horseW = w * 0.28;
    const horseH = bodyH * 0.75;
    const horseX = obs.velX > 0 ? x - horseW - 4 : x + w + 4;
    const horseY = bodyY + bodyH * 0.05;

    ctx.fillStyle = PALETTE.horseDark;
    roundRect(ctx, horseX, horseY, horseW, horseH, horseH * 0.3);
    ctx.fill();

    /*--! Horse head --*/
    const headX = obs.velX > 0 ? horseX : horseX + horseW;
    const headDir = obs.velX > 0 ? -1 : 1;
    ctx.fillStyle = PALETTE.horseLight;
    ctx.beginPath();
    ctx.ellipse(headX + headDir * horseW * 0.3, horseY + horseH * 0.18, horseW * 0.25, horseH * 0.2, 0.3 * headDir, 0, Math.PI * 2);
    ctx.fill();

    /*--! Carriage body --*/
    ctx.fillStyle = bodyColor;
    roundRect(ctx, x, bodyY, w, bodyH, h * 0.12);
    ctx.fill();

    /*--! Gold trim --*/
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.8;
    roundRect(ctx, x + 2, bodyY + 2, w - 4, bodyH - 4, h * 0.1);
    ctx.stroke();
    ctx.globalAlpha = 1;

    /*--! Window --*/
    const winW = Math.min(w * 0.3, cellW * 0.9);
    const winH = bodyH * 0.45;
    const winX = x + w / 2 - winW / 2;
    const winY = bodyY + bodyH * 0.15;
    ctx.fillStyle = '#c8e8f5';
    ctx.globalAlpha = 0.5;
    roundRect(ctx, winX, winY, winW, winH, winH * 0.2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1;
    roundRect(ctx, winX, winY, winW, winH, winH * 0.2);
    ctx.stroke();

    /*--! Wheels --*/
    const wheelY = y + h * 0.72;
    const wheelPositions = [x + w * 0.2, x + w * 0.8];
    wheelPositions.forEach(wx => {
        ctx.fillStyle = PALETTE.wheel;
        ctx.beginPath();
        ctx.arc(wx, wheelY, wheelR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = PALETTE.wheelSpoke;
        ctx.lineWidth = 1;
        for (let s = 0; s < 6; s++) {
            const angle = (s / 6) * Math.PI * 2 + (Date.now() / 200);
            ctx.beginPath();
            ctx.moveTo(wx, wheelY);
            ctx.lineTo(wx + Math.cos(angle) * wheelR * 0.85, wheelY + Math.sin(angle) * wheelR * 0.85);
            ctx.stroke();
        }
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.arc(wx, wheelY, wheelR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
    });

    ctx.restore();
}

/*-- Draw Player (The Frog Prince) --*/
function drawPlayer() {
    const isDead = gameState === 'dead';
    const col = Math.round(player.col);
    const px = col * cellW + cellW / 2;
    const py = player.row * cellH + cellH / 2;
    const r = Math.min(cellW, cellH) * 0.35;
    const deathFade = isDead ? clamp(player.deathAnim / 600, 0, 1) : 1;

    ctx.save();
    ctx.globalAlpha = deathFade;

    if (isDead) {
        /*--! Spinning death spiral --*/
        const spin = (1 - deathFade) * Math.PI * 4;
        ctx.translate(px, py);
        ctx.rotate(spin);
        ctx.translate(-px, -py);
    }

    /*--! Body --*/
    ctx.fillStyle = isDead ? PALETTE.scarlet : PALETTE.frogGreen;
    ctx.beginPath();
    ctx.ellipse(px, py, r, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();

    /*--! Belly --*/
    ctx.fillStyle = isDead ? '#c0a0a0' : PALETTE.frogBelly;
    ctx.beginPath();
    ctx.ellipse(px, py + r * 0.12, r * 0.58, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    /*--! Eyes --*/
    const eyeOff = r * 0.42;
    const eyeR = r * 0.24;
    [-1, 1].forEach(side => {
        ctx.fillStyle = '#d4f0b0';
        ctx.beginPath();
        ctx.arc(px + side * eyeOff, py - r * 0.55, eyeR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = PALETTE.frogEye;
        ctx.beginPath();
        ctx.arc(px + side * eyeOff, py - r * 0.55, eyeR * 0.55, 0, Math.PI * 2);
        ctx.fill();

        /*--! Pupil glint --*/
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = isDead ? 0 : 0.8;
        ctx.beginPath();
        ctx.arc(px + side * eyeOff + eyeR * 0.18, py - r * 0.55 - eyeR * 0.18, eyeR * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = deathFade;
    });

    /*--! Smile --*/
    ctx.strokeStyle = PALETTE.frogDark;
    ctx.lineWidth = r * 0.1;
    ctx.beginPath();
    ctx.arc(px, py + r * 0.05, r * 0.3, 0.15, Math.PI - 0.15);
    ctx.stroke();

    /*--! Crown (when alive or victorious) --*/
    if (!isDead) {
        const crownY = py - r - r * 0.55;
        ctx.fillStyle = PALETTE.gold;
        ctx.font = `${r * 0.9}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.shadowColor = PALETTE.gold;
        ctx.shadowBlur = 8;
        ctx.fillText('👑', px, crownY + r * 0.2);
        ctx.shadowBlur = 0;
    }

    /*--! Death X eyes --*/
    if (isDead && deathFade > 0.3) {
        ctx.strokeStyle = '#ff4444';
        ctx.lineWidth = r * 0.14;
        [-1, 1].forEach(side => {
            const ex = px + side * eyeOff;
            const ey = py - r * 0.55;
            const cr = eyeR * 0.55;
            ctx.beginPath();
            ctx.moveTo(ex - cr, ey - cr); ctx.lineTo(ex + cr, ey + cr);
            ctx.moveTo(ex + cr, ey - cr); ctx.lineTo(ex - cr, ey + cr);
            ctx.stroke();
        });
    }

    ctx.restore();
}


/*---------------------------------------------------------------*/
/*-- Section: HUD Update --*/
/*---------------------------------------------------------------*/

function updateHud() {
    document.getElementById('scoreDisplay').textContent = score;
    document.getElementById('currentLevel').textContent = level;
    document.getElementById('livesDisplay').textContent = '🐸 '.repeat(Math.max(lives, 0)).trim();
}


/*---------------------------------------------------------------*/
/*-- Section: Toast Notifications --*/
/*---------------------------------------------------------------*/

function showToast(msg) {
    const toast = document.getElementById('toastMsg');
    toast.textContent = msg;
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('visible'), 2800);
}


/*---------------------------------------------------------------*/
/*-- Section: Overlay Management --*/
/*---------------------------------------------------------------*/

function showOverlay(id) {
    hideAllOverlays();
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
}

function hideAllOverlays() {
    document.querySelectorAll('.screenOverlay').forEach(el => el.classList.remove('active'));
}


/*---------------------------------------------------------------*/
/*-- Section: Input Binding --*/
/*---------------------------------------------------------------*/

function bindInput() {
    const keyMap = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
        KeyW: 'up',
        KeyS: 'down',
        KeyA: 'left',
        KeyD: 'right',
        'w': 'up',
        's': 'down',
        'a': 'left',
        'd': 'right',
    };

    document.addEventListener('keydown', e => {
        const dir = keyMap[e.code] || keyMap[e.key];
        if (dir) {
            e.preventDefault();
            keys[dir] = true;
        }
    });

    document.addEventListener('keyup', e => {
        const dir = keyMap[e.code] || keyMap[e.key];
        if (dir) keys[dir] = false;
    });
}

/*-- Mobile D-Pad --*/
function bindMobileControls() {
    const dPadBtns = document.querySelectorAll('.dPadBtn');

    const pressDir = dir => { keys[dir] = true; };
    const releaseDir = dir => { keys[dir] = false; };

    dPadBtns.forEach(btn => {
        const dir = btn.dataset.dir;

        btn.addEventListener('touchstart', e => {
            e.preventDefault();
            btn.classList.add('pressed');
            pressDir(dir);
        }, { passive: false });

        btn.addEventListener('touchend', e => {
            e.preventDefault();
            btn.classList.remove('pressed');
            releaseDir(dir);
        }, { passive: false });

        btn.addEventListener('mousedown', () => { btn.classList.add('pressed'); pressDir(dir); });
        btn.addEventListener('mouseup', () => { btn.classList.remove('pressed'); releaseDir(dir); });
        btn.addEventListener('mouseleave', () => { btn.classList.remove('pressed'); releaseDir(dir); });
    });

    /*--! Show D-pad on touch devices --*/
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
        document.getElementById('mobileControls').style.display = 'flex';
    }
}

/*-- UI Buttons --*/
function bindUIButtons() {
    document.getElementById('startBtn').addEventListener('click', startGame);
    document.getElementById('retryBtn').addEventListener('click', startGame);
    document.getElementById('playAgainBtn').addEventListener('click', startGame);
}


/*---------------------------------------------------------------*/
/*-- Section: Helpers --*/
/*---------------------------------------------------------------*/

/*-- Rounded Rect Path Helper --*/
function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}


/*---------------------------------------------------------------*/
/*-- Section: Bootstrap --*/
/*---------------------------------------------------------------*/

window.addEventListener('DOMContentLoaded', initGame);