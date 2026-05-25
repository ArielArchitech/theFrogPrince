/*-- <> Game Entry Point --*/
'use strict';

document.addEventListener('DOMContentLoaded', () => {
    FrogPrinceGame.init();
});

/*-- <> Main Game Namespace --*/
const FrogPrinceGame = (() => {

    /*-- <> Canvas & Context --*/
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');

    /*-- <> Background Image --*/
    const bgImage = new Image();
    bgImage.src = 'image/froggerBGSettings.jpg';

    /*-- <> Grid Constants --*/
    const COLS = 9;
    const ROWS = 13;
    /*--! Logical cell size – canvas is scaled to fit container --*/
    const CELL = 60;
    const LOG_W = CELL;
    const LOG_H = CELL;

    /*-- <> Row Layout --*/
    /*--! Row 0  = frog prince zone (top) --*/
    /*--! Rows 1-5  = water / moat        --*/
    /*--! Row 6  = mid bank               --*/
    /*--! Rows 7-11 = road                --*/
    /*--! Row 12 = start (princess spawn) --*/
    const ROW_FROG_ZONE = 0;
    const ROW_WATER_S = 1;
    const ROW_WATER_E = 5;
    const ROW_MIDBANK = 6;
    const ROW_ROAD_S = 7;
    const ROW_ROAD_E = 11;
    const ROW_START = 12;

    const CW = COLS * CELL;   /*--! canvas width  = 540 --*/
    const CH = ROWS * CELL;   /*--! canvas height = 780 --*/

    /*-- <> Game Config --*/
    const MAX_LIVES = 3;
    const FROG_SLOTS = 5;   /*--! columns where frog prince sits --*/
    const FROG_COLS = [0, 2, 4, 6, 8];
    const SCORE_STEP = 10;
    const SCORE_CATCH = 80;
    const FROG_MOVE_MS = 1800; /*--! how often frog prince hops to new slot --*/

    /*-- <> Color Palette --*/
    const C = {
        goalBg: '#12082a',
        goalGlow: 'rgba(245,200,66,0.18)',
        waterDeep: '#062040',
        waterMid: '#0a3d6b',
        waterLight: '#1260a0',
        midBank: '#14260a',
        midBankLight: '#1e3810',
        roadDark: '#1a1208',
        roadMid: '#221810',
        startGrass: '#0a1f0a',
        logTop: '#7a4818',
        logMid: '#5a3010',
        logDark: '#3a1e08',
        logRing: '#8b6030',
        logHighlight: '#c08040',
        logShadow: 'rgba(0,0,0,0.5)',
        turtleGreen: '#2d7a2d',
        turtleLight: '#48b848',
        turtleDark: '#1a4a1a',
        turtleShell: '#3d6020',
        carriage1: '#8b1a1a',
        carriage2: '#1a3d8b',
        carriage3: '#6b3d8b',
        witch: '#3d0a60',
        gold: '#f5c842',
        goldLight: '#ffe88a',
        goldDark: '#b8860b',
        emerald: '#2ecc71',
        emeraldDk: '#1a7a43',
        text: '#f0e6c8',
        white: '#ffffff',
        shadow: 'rgba(0,0,0,0.65)',
        pink: '#e87090',
        princessRobe: '#c040a0',
        princessCrown: '#f5c842',
    };

    /*-- <> Lore Strings --*/
    const LORE = {
        death: [
            '"Courage, dear princess — rise again!"',
            '"The enchantress laughs… but the princess persists!"',
            '"Even royalty stumbles. Back on your feet!"',
        ],
        catch: [
            '"The prince leaps into your arms — almost free!"',
            '"Your eyes meet across the moat — so close!"',
            '"One kiss closer to breaking the curse!"',
        ],
        levelUp: [
            '"The spell weakens with every crossing!"',
            '"The prince watches from afar, hopeful…"',
            '"Braver with every step, dear princess!"',
        ],
    };

    /*-- <> State --*/
    let state = {};
    let playerName = 'Princess';

    /*-- <> UI References --*/
    const ui = {
        landingPage: document.getElementById('landingPage'),
        gameWrapper: document.getElementById('gameWrapper'),
        playerNameInput: document.getElementById('playerNameInput'),
        nameInputError: document.getElementById('nameInputError'),
        landingStartBtn: document.getElementById('landingStartBtn'),
        playerNameDisplay: document.getElementById('playerNameDisplay'),
        scoreDisplay: document.getElementById('scoreDisplay'),
        bestDisplay: document.getElementById('bestDisplay'),
        livesDisplay: document.getElementById('livesDisplay'),
        levelDisplay: document.getElementById('levelDisplay'),
        pauseScreen: document.getElementById('pauseScreen'),
        successScreen: document.getElementById('successScreen'),
        gameOverScreen: document.getElementById('gameOverScreen'),
        successMessage: document.getElementById('successMessage'),
        successScoreVal: document.getElementById('successScoreVal'),
        gameOverMessage: document.getElementById('gameOverMessage'),
        finalScoreVal: document.getElementById('finalScoreVal'),
        finalBestVal: document.getElementById('finalBestVal'),
        resumeBtn: document.getElementById('resumeBtn'),
        pauseRestartBtn: document.getElementById('pauseRestartBtn'),
        nextLevelBtn: document.getElementById('nextLevelBtn'),
        retryBtn: document.getElementById('retryBtn'),
        menuBtn: document.getElementById('menuBtn'),
        pauseBtn: document.getElementById('pauseBtn'),
        restartBtn: document.getElementById('restartBtn'),
        toastNotif: document.getElementById('toastNotification'),
        dUp: document.getElementById('dUp'),
        dDown: document.getElementById('dDown'),
        dLeft: document.getElementById('dLeft'),
        dRight: document.getElementById('dRight'),
    };

    /*-- <> Build Lane Obstacles per Level --*/
    function buildLanes(level) {
        /*--! Speed multiplier increases each level --*/
        const sm = 1 + (level - 1) * 0.22;

        /*--! Water lanes: logs go right, turtles go left alternating --*/
        const waterLanes = [
            { row: 1, dir: 1, speed: 1.6 * sm, obstacles: makeWaterLogs(3, 0) },
            { row: 2, dir: -1, speed: 1.9 * sm, obstacles: makeTurtles(3) },
            { row: 3, dir: 1, speed: 1.4 * sm, obstacles: makeWaterLogs(2, 1) },
            { row: 4, dir: -1, speed: 2.1 * sm, obstacles: makeTurtles(2) },
            { row: 5, dir: 1, speed: 1.7 * sm, obstacles: makeWaterLogs(3, 0) },
        ];

        /*--! Road lanes: royal carriages and witch wagons --*/
        const roadLanes = [
            { row: 7, dir: 1, speed: 1.8 * sm, obstacles: makeVehicles('carriage1', 2) },
            { row: 8, dir: -1, speed: 2.2 * sm, obstacles: makeVehicles('witch', 3) },
            { row: 9, dir: 1, speed: 1.5 * sm, obstacles: makeVehicles('carriage2', 2) },
            { row: 10, dir: -1, speed: 2.6 * sm, obstacles: makeVehicles('witch', 3) },
            { row: 11, dir: 1, speed: 2.0 * sm, obstacles: makeVehicles('carriage3', 2) },
        ];

        return [...waterLanes, ...roadLanes];
    }

    /*-- <> Factory: Water Logs (top-down cylindrical view) --*/
    function makeWaterLogs(count, offset) {
        const list = [];
        const gap = CW / count;
        for (let i = 0; i < count; i++) {
            const logLen = CELL * (2.2 + offset * 0.4 + (i % 2) * 0.6);
            list.push({ x: i * gap + offset * 25, w: logLen, type: 'log' });
        }
        return list;
    }

    /*-- <> Factory: Turtles --*/
    function makeTurtles(count) {
        const list = [];
        const gap = CW / count;
        for (let i = 0; i < count; i++) {
            list.push({ x: i * gap + 10, w: CELL * 1.2, type: 'turtle', frame: i });
        }
        return list;
    }

    /*-- <> Factory: Vehicles --*/
    function makeVehicles(vehicleType, count) {
        const list = [];
        const gap = CW / count;
        const wMap = { carriage1: CELL * 1.9, carriage2: CELL * 1.9, carriage3: CELL * 1.7, witch: CELL * 1.6 };
        for (let i = 0; i < count; i++) {
            list.push({ x: i * gap, w: wMap[vehicleType] || CELL * 1.8, type: vehicleType });
        }
        return list;
    }

    /*-- <> State Initializer --*/
    function initState(level = 1, score = 0, lives = MAX_LIVES) {
        const best = loadBest();
        state = {
            phase: 'playing',
            level,
            score,
            best: Math.max(score, best),
            lives,
            frog: {
                /*--! Frog prince bounces between FROG_COLS --*/
                colIdx: 0,
                x: FROG_COLS[0] * CELL + CELL / 2,
                targetX: FROG_COLS[0] * CELL + CELL / 2,
                lastMoveMs: 0,
                bounceDir: 1,
                bounceT: 0,
                caughtTimer: 0,
            },
            princess: {
                col: Math.floor(COLS / 2),
                row: ROW_START,
                rideVelX: 0,
                driftAcc: 0,
                spawnT: 0,
                deathT: -1,
            },
            lanes: buildLanes(level),
            flashText: null,
            flashTimer: 0,
            frameCount: 0,
            catchCount: 0,  /*--! catches needed per level = FROG_SLOTS --*/
            timeBonus: 60 * 30,
        };
    }

    /*-- <> Canvas Sizing --*/
    function resizeCanvas() {
        const container = document.getElementById('canvasContainer');
        const availW = container.clientWidth;
        const availH = container.clientHeight;
        const scale = Math.min(availW / CW, availH / CH);
        canvas.width = CW;
        canvas.height = CH;
        canvas.style.width = `${CW * scale}px`;
        canvas.style.height = `${CH * scale}px`;
    }

    /*--------------------------------------------------------------------------*/
    /*-- <> DRAW HELPERS --*/
    /*--------------------------------------------------------------------------*/

    /*-- <> Draw Top-Down Log (looks like looking straight down on a log) --*/
    function drawTopDownLog(x, y, w) {
        const h = CELL * 0.72;
        const cy = y + h / 2;
        const rx = h / 2 * 0.55;  /*--! ellipse x-radius for end caps --*/
        const ry = h / 2;

        ctx.save();

        /*--! Drop shadow --*/
        ctx.shadowColor = C.logShadow;
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 4;

        /*--! Main body gradient --*/
        const grad = ctx.createLinearGradient(x, y, x, y + h);
        grad.addColorStop(0, C.logHighlight);
        grad.addColorStop(0.18, C.logTop);
        grad.addColorStop(0.5, C.logMid);
        grad.addColorStop(0.82, C.logDark);
        grad.addColorStop(1, '#2a1206');
        ctx.fillStyle = grad;

        /*--! Body rectangle + rounded on right end --*/
        ctx.beginPath();
        ctx.moveTo(x + rx, y);
        ctx.lineTo(x + w - rx, y);
        ctx.ellipse(x + w - rx, cy, rx, ry, 0, -Math.PI / 2, Math.PI / 2);
        ctx.lineTo(x + rx, y + h);
        ctx.ellipse(x + rx, cy, rx, ry, 0, Math.PI / 2, -Math.PI / 2);
        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

        /*--! Left end cap (ellipse viewed from above = looks like cut end of log) --*/
        const endGrad = ctx.createRadialGradient(x + rx, cy, 2, x + rx, cy, ry);
        endGrad.addColorStop(0, C.logRing);
        endGrad.addColorStop(0.35, C.logTop);
        endGrad.addColorStop(0.7, C.logMid);
        endGrad.addColorStop(1, C.logDark);
        ctx.fillStyle = endGrad;
        ctx.beginPath();
        ctx.ellipse(x + rx, cy, rx * 1.08, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        /*--! Annual ring lines on the cut end --*/
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 0.8;
        for (let r = 0.25; r <= 0.9; r += 0.25) {
            ctx.beginPath();
            ctx.ellipse(x + rx, cy, rx * r, ry * r, 0, 0, Math.PI * 2);
            ctx.stroke();
        }

        /*--! Bark texture lines along top of log --*/
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 1;
        for (let bi = 1; bi <= 3; bi++) {
            const bx1 = x + rx * 2;
            const bx2 = x + w - rx * 2;
            const by = y + (bi / 4) * h;
            ctx.beginPath();
            ctx.moveTo(bx1, by);
            ctx.bezierCurveTo(bx1 + (bx2 - bx1) * 0.33, by - 2, bx1 + (bx2 - bx1) * 0.66, by + 2, bx2, by);
            ctx.stroke();
        }

        /*--! Highlight stripe along top edge --*/
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + rx * 1.5, y + 4);
        ctx.lineTo(x + w - rx * 1.5, y + 4);
        ctx.stroke();

        ctx.restore();
    }

    /*-- <> Draw Top-Down Turtle --*/
    function drawTopDownTurtle(x, y, w, frame) {
        const h = CELL * 0.8;
        const cx = x + w / 2;
        const cy = y + h / 2;
        const anim = (Date.now() / 800 + frame) % 1;  /*--! leg wiggle animation --*/

        ctx.save();

        /*--! Shadow --*/
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;

        /*--! Shell body --*/
        const shellGrad = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, Math.min(w, h) * 0.42);
        shellGrad.addColorStop(0, '#70b040');
        shellGrad.addColorStop(0.4, C.turtleShell);
        shellGrad.addColorStop(1, C.turtleDark);
        ctx.fillStyle = shellGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, w * 0.38, h * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

        /*--! Shell hexagonal plate pattern --*/
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1;
        const plateR = Math.min(w, h) * 0.12;
        const plateOffsets = [
            [0, 0], [-plateR * 1.2, -plateR * 1.1], [plateR * 1.2, -plateR * 1.1],
            [-plateR * 1.2, plateR * 1.1], [plateR * 1.2, plateR * 1.1],
            [0, -plateR * 2.0], [0, plateR * 2.0],
        ];
        plateOffsets.forEach(([ox, oy]) => {
            ctx.beginPath();
            for (let a = 0; a < 6; a++) {
                const ang = (a / 6) * Math.PI * 2 - Math.PI / 6;
                const px = cx + ox + Math.cos(ang) * plateR * 0.9;
                const py = cy + oy + Math.sin(ang) * plateR * 0.75;
                a === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
        });

        /*--! Shell highlight --*/
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.ellipse(cx - w * 0.08, cy - h * 0.1, w * 0.12, h * 0.09, -0.4, 0, Math.PI * 2);
        ctx.fill();

        /*--! Head (top center) --*/
        const headX = cx;
        const headY = y + h * 0.08;
        ctx.fillStyle = C.turtleGreen;
        ctx.beginPath();
        ctx.ellipse(headX, headY, w * 0.1, h * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        /*--! Eyes --*/
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(headX - 3, headY - 2, 2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(headX + 3, headY - 2, 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath(); ctx.arc(headX - 3, headY - 2, 1, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(headX + 3, headY - 2, 1, 0, Math.PI * 2); ctx.fill();

        /*--! 4 legs (wiggle with anim) --*/
        ctx.fillStyle = C.turtleGreen;
        const legWiggle = Math.sin(anim * Math.PI * 2) * 3;
        const legPositions = [
            { lx: x + w * 0.12, ly: y + h * 0.22, wx: 0.12, wy: 0.1, rot: -0.6 + legWiggle * 0.05 },
            { lx: x + w * 0.88, ly: y + h * 0.22, wx: 0.12, wy: 0.1, rot: 0.6 - legWiggle * 0.05 },
            { lx: x + w * 0.12, ly: y + h * 0.78, wx: 0.12, wy: 0.1, rot: 0.6 + legWiggle * 0.05 },
            { lx: x + w * 0.88, ly: y + h * 0.78, wx: 0.12, wy: 0.1, rot: -0.6 - legWiggle * 0.05 },
        ];
        legPositions.forEach(({ lx, ly, wx, wy, rot }) => {
            ctx.save();
            ctx.translate(lx, ly + legWiggle * 0.3);
            ctx.rotate(rot);
            ctx.beginPath();
            ctx.ellipse(0, 0, w * wx, h * wy, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        ctx.restore();
    }

    /*-- <> Draw Top-Down Vehicle (carriage / witch wagon) --*/
    function drawTopDownVehicle(obs, laneY, dir) {
        const { x, w, type } = obs;
        const h = CELL * 0.8;
        const y = laneY + (CELL - h) / 2;
        const cx = x + w / 2;
        const cy = y + h / 2;

        ctx.save();

        /*--! Shadow beneath vehicle --*/
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetX = dir * 3;
        ctx.shadowOffsetY = 5;

        const colorMap = {
            carriage1: { body: '#9b2020', roof: '#c03030', wheel: '#5a2a08', trim: C.gold },
            carriage2: { body: '#1a3d9b', roof: '#2050c0', wheel: '#1a1a50', trim: '#88aaff' },
            carriage3: { body: '#5a2a7a', roof: '#7040a0', wheel: '#3a1a50', trim: '#e0a0ff' },
            witch: { body: '#3d0a60', roof: '#5a1090', wheel: '#1a0a30', trim: '#c040ff' },
        };
        const col = colorMap[type] || colorMap.carriage1;

        /*--! Vehicle body --*/
        const bodyGrad = ctx.createLinearGradient(x, y, x, y + h);
        bodyGrad.addColorStop(0, lighten(col.body, 30));
        bodyGrad.addColorStop(0.5, col.body);
        bodyGrad.addColorStop(1, darken(col.body, 20));
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.roundRect(x + 6, y + 4, w - 12, h - 8, 6);
        ctx.fill();

        ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;

        /*--! Roof / top-view interior (window area) --*/
        ctx.fillStyle = col.roof;
        ctx.beginPath();
        ctx.roundRect(x + 12, y + 8, w - 24, h - 16, 4);
        ctx.fill();

        /*--! Window highlights --*/
        ctx.fillStyle = 'rgba(255,240,180,0.35)';
        const winW = (w - 32) * 0.42;
        ctx.beginPath(); ctx.roundRect(x + 14, y + 11, winW, h - 22, 3); ctx.fill();
        ctx.beginPath(); ctx.roundRect(x + 18 + winW, y + 11, winW, h - 22, 3); ctx.fill();

        /*--! Trim / outline --*/
        ctx.strokeStyle = col.trim;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 6, y + 4, w - 12, h - 8);

        /*--! 4 Wheels (top-down circles at corners) --*/
        const wheelR = 7;
        const wheelPositions = [
            [x + 10, y + 6],
            [x + w - 10, y + 6],
            [x + 10, y + h - 6],
            [x + w - 10, y + h - 6],
        ];
        wheelPositions.forEach(([wx, wy]) => {
            /*--! Tyre --*/
            ctx.fillStyle = '#1a1a1a';
            ctx.beginPath(); ctx.arc(wx, wy, wheelR, 0, Math.PI * 2); ctx.fill();
            /*--! Rim --*/
            ctx.fillStyle = col.wheel;
            ctx.beginPath(); ctx.arc(wx, wy, wheelR - 2.5, 0, Math.PI * 2); ctx.fill();
            /*--! Hub --*/
            ctx.fillStyle = col.trim;
            ctx.beginPath(); ctx.arc(wx, wy, 2.5, 0, Math.PI * 2); ctx.fill();
        });

        /*--! Direction arrow / emblem --*/
        if (type === 'witch') {
            ctx.font = `${h * 0.48}px serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('🧙', cx, cy);
        } else {
            ctx.font = `${h * 0.38}px serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('👑', cx, cy - 2);
        }

        ctx.restore();
    }

    /*--------------------------------------------------------------------------*/
    /*-- <> BACKGROUND DRAWING --*/
    /*--------------------------------------------------------------------------*/

    /*-- <> Draw Background Zones --*/
    function drawBackground() {
        const t = Date.now() / 1000;

        /*-- <> Draw Background Image stretched to canvas --*/
        if (bgImage.complete && bgImage.naturalWidth > 0) {
            ctx.drawImage(bgImage, 0, 0, CW, CH);
        } else {
            /*--! Fallback solid color while image loads --*/
            ctx.fillStyle = '#0a1520';
            ctx.fillRect(0, 0, CW, CH);
        }

        /*-- <> Animated Water Overlay (river rows only) --*/
        const waterTop = ROW_WATER_S * CELL;
        const waterBottom = (ROW_WATER_E + 1) * CELL;
        const waterHeight = waterBottom - waterTop;

        /*--! Clip to the water zone so effects don't bleed --*/
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, waterTop, CW, waterHeight);
        ctx.clip();

        /*--! Layer 1: flowing teal base wash (scrolls rightward) --*/
        const flowGrad = ctx.createLinearGradient(0, waterTop, 0, waterBottom);
        flowGrad.addColorStop(0, 'rgba(10, 60, 90, 0.38)');
        flowGrad.addColorStop(0.4, 'rgba(14, 90, 130, 0.28)');
        flowGrad.addColorStop(1, 'rgba(8,  50, 80, 0.42)');
        ctx.fillStyle = flowGrad;
        ctx.fillRect(0, waterTop, CW, waterHeight);

        /*--! Layer 2: horizontal shimmer bands that drift across --*/
        for (let band = 0; band < 8; band++) {
            const phase = band * 0.37;
            const bandY = waterTop + waterHeight * (band / 8);
            const scrollX = ((t * 55 + phase * CW) % (CW * 2)) - CW * 0.5;
            const alpha = 0.06 + 0.04 * Math.sin(t * 1.2 + phase);

            const bGrad = ctx.createLinearGradient(scrollX, 0, scrollX + CW * 0.9, 0);
            bGrad.addColorStop(0, 'rgba(80, 200, 230, 0)');
            bGrad.addColorStop(0.3, `rgba(80, 200, 230, ${alpha})`);
            bGrad.addColorStop(0.7, `rgba(120, 220, 255, ${alpha * 0.7})`);
            bGrad.addColorStop(1, 'rgba(80, 200, 230, 0)');
            ctx.fillStyle = bGrad;
            ctx.fillRect(scrollX, bandY, CW * 0.9, waterHeight / 7);
        }

        /*--! Layer 3: sine-wave ripple lines (classic water surface) --*/
        ctx.lineWidth = 1.4;
        for (let row = 0; row < 14; row++) {
            const lineY = waterTop + (row / 14) * waterHeight + CELL * 0.18;
            const speed = row % 2 === 0 ? 1 : -0.7;
            const waveAmp = 3 + 2 * Math.sin(row * 0.9);
            const waveLen = 60 + row * 8;
            const alpha = 0.12 + 0.06 * Math.sin(t * 0.8 + row);
            const offset = t * 40 * speed;

            ctx.beginPath();
            ctx.strokeStyle = `rgba(160, 230, 255, ${alpha})`;
            for (let x = -waveLen; x < CW + waveLen; x += 4) {
                const wx = x + (offset % waveLen);
                const wy = lineY + Math.sin((x / waveLen) * Math.PI * 2 + t * speed * 2) * waveAmp;
                x === -waveLen ? ctx.moveTo(wx, wy) : ctx.lineTo(wx, wy);
            }
            ctx.stroke();
        }

        /*--! Layer 4: sparkling glint points that appear and fade --*/
        const glintSeed = Math.floor(t * 3);
        for (let g = 0; g < 18; g++) {
            /*--! Pseudo-random stable position per glint index --*/
            const gx = ((glintSeed * 137 + g * 293) % CW);
            const gy = waterTop + ((glintSeed * 71 + g * 157) % waterHeight);
            const life = ((t * 3 + g * 0.618) % 1);
            const glintAlpha = life < 0.5 ? life * 2 : (1 - life) * 2;
            if (glintAlpha < 0.05) continue;

            ctx.save();
            ctx.globalAlpha = glintAlpha * 0.55;
            ctx.fillStyle = '#b0f0ff';
            ctx.shadowColor = '#60d8ff';
            ctx.shadowBlur = 6;
            ctx.beginPath();
            ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        /*--! Layer 5: subtle dark vignette at water edges for depth --*/
        const topFade = ctx.createLinearGradient(0, waterTop, 0, waterTop + CELL * 0.4);
        topFade.addColorStop(0, 'rgba(0,10,20,0.35)');
        topFade.addColorStop(1, 'rgba(0,10,20,0)');
        ctx.fillStyle = topFade;
        ctx.fillRect(0, waterTop, CW, CELL * 0.4);

        const botFade = ctx.createLinearGradient(0, waterBottom - CELL * 0.4, 0, waterBottom);
        botFade.addColorStop(0, 'rgba(0,10,20,0)');
        botFade.addColorStop(1, 'rgba(0,10,20,0.4)');
        ctx.fillStyle = botFade;
        ctx.fillRect(0, waterBottom - CELL * 0.4, CW, CELL * 0.4);

        ctx.restore(); /*--! end water clip --*/

        /*-- <> Road Semi-transparent Overlay (so cobbles read over the bg) --*/
        ctx.save();
        const roadTop = ROW_ROAD_S * CELL;
        const roadHeight = (ROW_ROAD_E - ROW_ROAD_S + 1) * CELL;
        ctx.fillStyle = 'rgba(20, 14, 8, 0.45)';
        ctx.fillRect(0, roadTop, CW, roadHeight);

        /*--! Lane divider dashes --*/
        ctx.globalAlpha = 0.3;
        ctx.setLineDash([16, 14]);
        ctx.strokeStyle = 'rgba(245, 200, 66, 0.6)';
        ctx.lineWidth = 1;
        for (let r = ROW_ROAD_S; r <= ROW_ROAD_E; r++) {
            ctx.beginPath();
            ctx.moveTo(0, r * CELL);
            ctx.lineTo(CW, r * CELL);
            ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
    }

    /*-- <> Draw Frog Prince Zone --*/
    function drawFrogZone() {
        const y = ROW_FROG_ZONE * CELL;

        /*--! Background image already paints this zone; just a subtle dark veil --*/
        ctx.fillStyle = 'rgba(5, 0, 18, 0.28)';
        ctx.fillRect(0, y, CW, CELL);

        /*--! 5 slot pads – styled as glowing enchanted arches matching bg image --*/
        FROG_COLS.forEach((col, idx) => {
            const cx = col * CELL + CELL / 2;
            const cy = y + CELL / 2;
            const isActive = idx === state.frog.colIdx;

            /*--! Arch glow colors cycling to match the coloured portals in the image --*/
            const archColors = ['#40ff80', '#c060ff', '#40c0ff', '#ffa020', '#ff4040'];
            const archColor = archColors[idx];

            /*--! Outer glow ring --*/
            ctx.save();
            const pulseAlpha = isActive ? 0.5 + 0.3 * Math.sin(Date.now() / 350) : 0.18;
            ctx.shadowColor = archColor;
            ctx.shadowBlur = isActive ? 28 : 10;
            ctx.globalAlpha = pulseAlpha;
            ctx.strokeStyle = archColor;
            ctx.lineWidth = isActive ? 3 : 1.5;
            ctx.beginPath();
            /*--! Arch shape: rounded rectangle taller than wide --*/
            const aw = CELL * 0.52, ah = CELL * 0.82;
            const ax = cx - aw / 2, ay = y + (CELL - ah) / 2;
            ctx.roundRect(ax, ay, aw, ah, [aw / 2, aw / 2, 4, 4]);
            ctx.stroke();
            ctx.restore();

            /*--! Inner arch fill (semi-transparent so bg forest shows through) --*/
            ctx.save();
            ctx.globalAlpha = isActive ? 0.22 : 0.08;
            const archFill = ctx.createLinearGradient(ax, ay, ax, ay + ah);
            archFill.addColorStop(0, archColor);
            archFill.addColorStop(1, 'transparent');
            ctx.fillStyle = archFill;
            ctx.beginPath();
            ctx.roundRect(ax, ay, aw, ah, [aw / 2, aw / 2, 4, 4]);
            ctx.fill();
            ctx.restore();

            /*--! Frog prince emoji in his active arch, bouncing --*/
            if (isActive) {
                const ft = Date.now() / 650;
                const fy = cy + Math.sin(ft) * 4;
                ctx.save();
                ctx.shadowColor = C.gold;
                ctx.shadowBlur = 20;
                ctx.font = `${CELL * 0.68}px serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('🐸', cx, fy);
                ctx.restore();
            }
        });
    }

    /*-- <> Draw Decorative Tree --*/
    /*--! Removed - background image provides forest scenery --*/

    /*-- <> Draw Grass / Mushrooms on Mid Bank --*/
    function drawMidBank() {
        const y = ROW_MIDBANK * CELL;

        /*--! Subtle green grass tint over the bg image mid-bank strip --*/
        const grassGrad = ctx.createLinearGradient(0, y, 0, y + CELL);
        grassGrad.addColorStop(0, 'rgba(10, 40, 10, 0.25)');
        grassGrad.addColorStop(1, 'rgba(10, 30, 8, 0.15)');
        ctx.fillStyle = grassGrad;
        ctx.fillRect(0, y, CW, CELL);

        /*--! Fairy lights / fireflies floating on the grass strip --*/
        const t = Date.now() / 1000;
        for (let f = 0; f < 6; f++) {
            const fx = (CW * (f / 6) + Math.sin(t * 0.8 + f * 1.3) * 18) % CW;
            const fy = y + CELL / 2 + Math.sin(t * 1.1 + f * 2.1) * 10;
            const alpha = 0.5 + 0.4 * Math.sin(t * 2.5 + f);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.shadowColor = '#a0ff60';
            ctx.shadowBlur = 8;
            ctx.fillStyle = '#c8ff80';
            ctx.beginPath();
            ctx.arc(fx, fy, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        /*--! Mushrooms as waypoints --*/
        [1, 4, 7].forEach(col => {
            ctx.font = `${CELL * 0.44}px serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🍄', col * CELL + CELL / 2, y + CELL / 2);
        });
    }

    /*-- <> Draw Princess (top-down) --*/
    function drawPrincess() {
        if (state.phase === 'gameOver') return;
        const p = state.princess;

        /*--! Death explosion animation --*/
        if (p.deathT >= 0) {
            const prog = p.deathT / 40;
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - prog * 2);
            const px = p.col * CELL + CELL / 2;
            const py = p.row * CELL + CELL / 2 - prog * 20;
            ctx.font = `${CELL * 0.8}px serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('💥', px, py);
            ctx.restore();
            return;
        }

        const px = p.col * CELL + CELL / 2;
        const py = p.row * CELL + CELL / 2;

        const spawnScale = Math.min(1, p.spawnT / 14);
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(spawnScale, spawnScale);
        ctx.translate(-px, -py);

        ctx.shadowColor = '#e070c0';
        ctx.shadowBlur = 14;
        ctx.font = `${CELL * 0.78}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👸', px, py + CELL * 0.04);
        ctx.restore();
    }

    /*-- <> Draw Water Obstacles --*/
    function drawWaterObstacles() {
        state.lanes.filter(l => l.row >= ROW_WATER_S && l.row <= ROW_WATER_E).forEach(lane => {
            lane.obstacles.forEach(obs => {
                const y = lane.row * CELL + CELL * 0.14;
                if (obs.type === 'log') {
                    drawTopDownLog(obs.x, y, obs.w);
                } else if (obs.type === 'turtle') {
                    drawTopDownTurtle(obs.x, y, obs.w, obs.frame);
                }
            });
        });
    }

    /*-- <> Draw Road Vehicles --*/
    function drawRoadVehicles() {
        state.lanes.filter(l => l.row >= ROW_ROAD_S && l.row <= ROW_ROAD_E).forEach(lane => {
            lane.obstacles.forEach(obs => {
                drawTopDownVehicle(obs, lane.row * CELL, lane.dir);
            });
        });
    }

    /*-- <> Draw Score Flash --*/
    function drawFlash() {
        if (state.flashTimer <= 0 || !state.flashText) return;
        const alpha = state.flashTimer / 35;
        const p = state.princess;
        const px = p.col * CELL + CELL / 2;
        const py = p.row * CELL - 8 - (1 - alpha) * 18;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `bold ${CELL * 0.4}px 'Cinzel Decorative', serif`;
        ctx.fillStyle = C.goldLight;
        ctx.textAlign = 'center';
        ctx.shadowColor = C.gold;
        ctx.shadowBlur = 10;
        ctx.fillText(state.flashText, px, py);
        ctx.restore();
    }

    /*-- <> Master Draw Call --*/
    function draw() {
        ctx.clearRect(0, 0, CW, CH);
        drawBackground();
        drawFrogZone();
        drawMidBank();
        drawWaterObstacles();
        drawRoadVehicles();
        drawPrincess();
        drawFlash();
    }

    /*--------------------------------------------------------------------------*/
    /*-- <> UPDATE / GAME LOGIC --*/
    /*--------------------------------------------------------------------------*/

    /*-- <> Update Frog Prince Movement --*/
    function updateFrogPrince() {
        const fp = state.frog;
        const now = Date.now();
        if (now - fp.lastMoveMs > FROG_MOVE_MS) {
            fp.lastMoveMs = now;
            /*--! Bounce between slots --*/
            fp.colIdx += fp.bounceDir;
            if (fp.colIdx >= FROG_SLOTS - 1) fp.bounceDir = -1;
            if (fp.colIdx <= 0) fp.bounceDir = 1;
        }
    }

    /*-- <> Update Obstacle Positions --*/
    function updateObstacles() {
        state.lanes.forEach(lane => {
            lane.obstacles.forEach(obs => {
                obs.x += lane.dir * lane.speed;
                if (lane.dir > 0 && obs.x > CW) obs.x = -obs.w;
                if (lane.dir < 0 && obs.x + obs.w < 0) obs.x = CW;
            });
        });
    }

    /*-- <> Update Princess Riding on Water --*/
    function updateRiding() {
        const p = state.princess;
        if (p.row < ROW_WATER_S || p.row > ROW_WATER_E) {
            p.rideVelX = 0;
            return;
        }
        const lane = state.lanes.find(l => l.row === p.row);
        if (!lane) { p.rideVelX = 0; return; }

        let riding = false;
        const px = p.col * CELL + CELL / 2;
        for (const obs of lane.obstacles) {
            if (px >= obs.x + 4 && px <= obs.x + obs.w - 4) {
                riding = true;
                p.rideVelX = lane.dir * lane.speed;
                break;
            }
        }
        if (!riding) p.rideVelX = 0;
    }

    /*-- <> Apply Drift from Riding --*/
    function applyRideDrift() {
        const p = state.princess;
        if (!p.rideVelX) return;
        p.driftAcc += p.rideVelX;
        const cells = Math.floor(Math.abs(p.driftAcc) / CELL);
        if (cells > 0) {
            p.col += Math.sign(p.driftAcc) * cells;
            p.driftAcc -= Math.sign(p.driftAcc) * cells * CELL;
        }
    }

    /*-- <> Check Collisions --*/
    function checkCollisions() {
        if (state.phase !== 'playing') return;
        const p = state.princess;
        const px = p.col * CELL + CELL / 2;
        const lane = state.lanes.find(l => l.row === p.row);

        /*--! Out of bounds horizontally --*/
        if (p.col < 0 || p.col >= COLS) {
            triggerDeath('Slipped off the edge!'); return;
        }

        /*--! Water: must be on log or turtle --*/
        if (p.row >= ROW_WATER_S && p.row <= ROW_WATER_E) {
            let safe = false;
            if (lane) {
                for (const obs of lane.obstacles) {
                    if (px >= obs.x + 4 && px <= obs.x + obs.w - 4) { safe = true; break; }
                }
            }
            if (!safe) { triggerDeath('Fell into the moat!'); return; }
        }

        /*--! Road: must NOT be inside a vehicle --*/
        if (p.row >= ROW_ROAD_S && p.row <= ROW_ROAD_E && lane) {
            for (const obs of lane.obstacles) {
                if (px >= obs.x + 8 && px <= obs.x + obs.w - 8) {
                    triggerDeath('The royal carriage got you!'); return;
                }
            }
        }

        /*--! Reached frog zone --*/
        if (p.row === ROW_FROG_ZONE) {
            /*--! Must land on the frog's current pad --*/
            const activeFrogCol = FROG_COLS[state.frog.colIdx];
            if (p.col === activeFrogCol) {
                catchFrогPrince();
            } else {
                triggerDeath('Missed the frog! Try the right pad.');
            }
        }
    }

    /*-- <> Catch the Frog Prince --*/
    function catchFrогPrince() {
        state.catchCount++;
        const pts = SCORE_CATCH + Math.floor(state.timeBonus / 60) * 3;
        addScore(pts);
        showFlash(`+${pts} 💛`);
        showToast(pickRandom(LORE.catch), 'success');

        /*--! Reset princess to start --*/
        state.princess.col = Math.floor(COLS / 2);
        state.princess.row = ROW_START;
        state.princess.spawnT = 0;
        state.princess.driftAcc = 0;
        state.princess.rideVelX = 0;
        state.timeBonus = 60 * 30;

        if (state.catchCount >= FROG_SLOTS) {
            setTimeout(triggerLevelClear, 400);
        }
    }

    /*-- <> Level Clear --*/
    function triggerLevelClear() {
        state.phase = 'levelClear';
        const bonus = 100 + (state.level - 1) * 50;
        addScore(bonus);
        ui.successMessage.textContent = LORE.levelUp[(state.level - 1) % LORE.levelUp.length];
        ui.successScoreVal.textContent = state.score;
        showOverlay('successScreen');
    }

    /*-- <> Trigger Death --*/
    function triggerDeath(reason) {
        if (state.phase !== 'playing') return;
        state.phase = 'dead';
        state.princess.deathT = 0;
        state.lives--;
        updateLivesUI();
        showToast(reason, 'error');

        if (state.lives <= 0) {
            setTimeout(triggerGameOver, 1200);
        } else {
            setTimeout(() => {
                state.princess.col = Math.floor(COLS / 2);
                state.princess.row = ROW_START;
                state.princess.spawnT = 0;
                state.princess.deathT = -1;
                state.princess.driftAcc = 0;
                state.princess.rideVelX = 0;
                state.timeBonus = 60 * 30;
                state.phase = 'playing';
            }, 1000);
        }
    }

    /*-- <> Game Over --*/
    function triggerGameOver() {
        state.phase = 'gameOver';
        saveBest(state.score);
        ui.gameOverMessage.textContent = pickRandom(LORE.death);
        ui.finalScoreVal.textContent = state.score;
        ui.finalBestVal.textContent = Math.max(state.score, loadBest());
        showOverlay('gameOverScreen');
    }

    /*--------------------------------------------------------------------------*/
    /*-- <> SCORE & PERSISTENCE --*/
    /*--------------------------------------------------------------------------*/

    function addScore(pts) {
        state.score += pts;
        state.best = Math.max(state.score, state.best);
        updateScoreUI();
    }

    function showFlash(txt) { state.flashText = txt; state.flashTimer = 35; }

    function saveBest(score) {
        try { localStorage.setItem('frogPrinceBest', String(Math.max(score, loadBest()))); } catch (_) { }
    }

    function loadBest() {
        try { return parseInt(localStorage.getItem('frogPrinceBest') || '0', 10); } catch (_) { return 0; }
    }

    /*--------------------------------------------------------------------------*/
    /*-- <> UI HELPERS --*/
    /*--------------------------------------------------------------------------*/

    function updateScoreUI() {
        ui.scoreDisplay.textContent = state.score;
        ui.bestDisplay.textContent = state.best;
        ui.levelDisplay.textContent = state.level;
    }

    function updateLivesUI() {
        ui.livesDisplay.innerHTML = '';
        for (let i = 0; i < MAX_LIVES; i++) {
            const span = document.createElement('span');
            span.className = 'lifeIcon' + (i >= state.lives ? ' lost' : '');
            span.textContent = '👸';
            span.setAttribute('aria-hidden', 'true');
            ui.livesDisplay.appendChild(span);
        }
    }

    function showOverlay(id) {
        ['pauseScreen', 'successScreen', 'gameOverScreen'].forEach(name => {
            document.getElementById(name).classList.toggle('hidden', name !== id);
        });
    }

    function hideAllOverlays() {
        ['pauseScreen', 'successScreen', 'gameOverScreen'].forEach(name => {
            document.getElementById(name).classList.add('hidden');
        });
    }

    let toastTimeout = null;
    function showToast(msg, type = 'info') {
        ui.toastNotif.textContent = msg;
        ui.toastNotif.className = `toastNotification toast${capitalize(type)} show`;
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => ui.toastNotif.classList.remove('show'), 2800);
    }

    /*--------------------------------------------------------------------------*/
    /*-- <> INPUT HANDLING --*/
    /*--------------------------------------------------------------------------*/

    function handleMove(dir) {
        if (state.phase !== 'playing') return;
        const p = state.princess;
        const prevRow = p.row;
        switch (dir) {
            case 'up': if (p.row > 0) { p.row--; p.driftAcc = 0; } break;
            case 'down': if (p.row < ROW_START) { p.row++; } break;
            case 'left': if (p.col > 0) { p.col--; } break;
            case 'right': if (p.col < COLS - 1) { p.col++; } break;
        }
        if (p.row < prevRow) {
            addScore(SCORE_STEP);
            p.spawnT = 14;
        }
    }

    function onKeyDown(e) {
        switch (e.key) {
            case 'ArrowUp': case 'w': case 'W': e.preventDefault(); handleMove('up'); break;
            case 'ArrowDown': case 's': case 'S': e.preventDefault(); handleMove('down'); break;
            case 'ArrowLeft': case 'a': case 'A': e.preventDefault(); handleMove('left'); break;
            case 'ArrowRight': case 'd': case 'D': e.preventDefault(); handleMove('right'); break;
            case 'p': case 'P': case 'Escape': togglePause(); break;
            case 'r': case 'R': restartGame(); break;
        }
    }

    let touchX0 = 0, touchY0 = 0;
    function onTouchStart(e) { touchX0 = e.changedTouches[0].clientX; touchY0 = e.changedTouches[0].clientY; }
    function onTouchEnd(e) {
        const dx = e.changedTouches[0].clientX - touchX0;
        const dy = e.changedTouches[0].clientY - touchY0;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 12) return;
        if (Math.abs(dx) > Math.abs(dy)) handleMove(dx > 0 ? 'right' : 'left');
        else handleMove(dy > 0 ? 'down' : 'up');
    }

    /*--------------------------------------------------------------------------*/
    /*-- <> GAME CONTROL FUNCTIONS --*/
    /*--------------------------------------------------------------------------*/

    function togglePause() {
        if (state.phase === 'playing') { state.phase = 'paused'; showOverlay('pauseScreen'); }
        else if (state.phase === 'paused') { state.phase = 'playing'; hideAllOverlays(); }
    }

    function restartGame() {
        initState(1, 0, MAX_LIVES);
        hideAllOverlays();
        updateScoreUI();
        updateLivesUI();
        showToast('"Once more, brave princess!"', 'info');
    }

    /*--------------------------------------------------------------------------*/
    /*-- <> GAME LOOP --*/
    /*--------------------------------------------------------------------------*/

    function gameLoop() {
        if (state.phase === 'playing' || state.phase === 'dead') {
            updateFrogPrince();
            updateObstacles();
            updateRiding();
            applyRideDrift();

            if (state.phase === 'playing') {
                checkCollisions();
                state.timeBonus = Math.max(0, state.timeBonus - 1);
            }

            if (state.phase === 'dead' && state.princess.deathT >= 0) {
                state.princess.deathT++;
            }

            if (state.flashTimer > 0) state.flashTimer--;
            if (state.princess.spawnT < 14) state.princess.spawnT++;
        }

        draw();
        requestAnimationFrame(gameLoop);
    }

    /*--------------------------------------------------------------------------*/
    /*-- <> BACKGROUND PARTICLES --*/
    /*--------------------------------------------------------------------------*/

    function spawnParticles() {
        const layer = document.getElementById('particlesLayer');
        for (let i = 0; i < 16; i++) {
            const p = document.createElement('div');
            p.className = 'particle';
            const size = 3 + Math.random() * 5;
            const hue = Math.random() < 0.5 ? 48 : 300;
            p.style.cssText = `
        width:${size}px;height:${size}px;left:${Math.random() * 100}%;
        background:hsl(${hue},70%,60%);
        animation-duration:${9 + Math.random() * 11}s;
        animation-delay:${Math.random() * 14}s;
        box-shadow:0 0 ${size * 2}px hsl(${hue},70%,60%);
      `;
            layer.appendChild(p);
        }
    }

    /*--------------------------------------------------------------------------*/
    /*-- <> UTILITIES --*/
    /*--------------------------------------------------------------------------*/

    function lighten(hex, amt) {
        const n = parseInt(hex.replace('#', ''), 16);
        return `rgb(${Math.min(255, (n >> 16) + amt)},${Math.min(255, ((n >> 8) & 0xff) + amt)},${Math.min(255, (n & 0xff) + amt)})`;
    }

    function darken(hex, amt) {
        const n = parseInt(hex.replace('#', ''), 16);
        return `rgb(${Math.max(0, (n >> 16) - amt)},${Math.max(0, ((n >> 8) & 0xff) - amt)},${Math.max(0, (n & 0xff) - amt)})`;
    }

    function pickRandom(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
    function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

    /*--------------------------------------------------------------------------*/
    /*-- <> PUBLIC INIT --*/
    /*--------------------------------------------------------------------------*/

    /*--! Single flag — game loop starts only once --*/
    let loopStarted = false;

    function init() {
        spawnParticles();

        /*--! Start the render loop immediately so background animates on landing --*/
        initState(1, 0, MAX_LIVES);
        state.phase = 'idle';
        gameLoop();
        loopStarted = true;

        /*--! Landing page — name entry --*/
        ui.landingStartBtn.addEventListener('click', () => {
            const name = ui.playerNameInput.value.trim();
            if (!name) {
                ui.nameInputError.classList.remove('hidden');
                ui.playerNameInput.focus();
                return;
            }
            ui.nameInputError.classList.add('hidden');
            playerName = name;
            ui.playerNameDisplay.textContent = playerName;

            /*--! Show game wrapper, then wait two frames for real dimensions --*/
            ui.gameWrapper.classList.remove('hidden');
            ui.landingPage.style.opacity = '0';
            ui.landingPage.style.transition = 'opacity 0.3s ease';

            requestAnimationFrame(() => requestAnimationFrame(() => {
                ui.landingPage.classList.add('hidden');
                resizeCanvas();
                initState(1, 0, MAX_LIVES);
                updateScoreUI();
                updateLivesUI();
                showToast(`"Welcome, ${playerName}! Brave the crossing!"`, 'info');
            }));
        });

        /*--! Allow Enter key to start --*/
        ui.playerNameInput.addEventListener('keydown', e => {
            if (e.key === 'Enter') ui.landingStartBtn.click();
            if (ui.playerNameInput.value.trim()) ui.nameInputError.classList.add('hidden');
        });

        /*--! Overlay buttons --*/
        ui.resumeBtn.addEventListener('click', () => { state.phase = 'playing'; hideAllOverlays(); });
        ui.pauseRestartBtn.addEventListener('click', restartGame);
        ui.nextLevelBtn.addEventListener('click', () => {
            const nextLvl = state.level + 1;
            initState(nextLvl, state.score, state.lives);
            hideAllOverlays();
            updateScoreUI();
            updateLivesUI();
            showToast(pickRandom(LORE.levelUp), 'info');
        });
        ui.retryBtn.addEventListener('click', restartGame);
        ui.menuBtn.addEventListener('click', () => {
            state.phase = 'idle';
            hideAllOverlays();
            ui.gameWrapper.classList.add('hidden');
            ui.landingPage.classList.remove('hidden');
            ui.landingPage.style.opacity = '1';
            ui.landingPage.style.transition = '';
        });
        ui.pauseBtn.addEventListener('click', togglePause);
        ui.restartBtn.addEventListener('click', restartGame);

        /*--! Keyboard & touch --*/
        window.addEventListener('keydown', onKeyDown);
        canvas.addEventListener('touchstart', onTouchStart, { passive: true });
        canvas.addEventListener('touchend', onTouchEnd, { passive: true });

        /*--! Mobile D-Pad --*/
        ui.dUp.addEventListener('click', () => handleMove('up'));
        ui.dDown.addEventListener('click', () => handleMove('down'));
        ui.dLeft.addEventListener('click', () => handleMove('left'));
        ui.dRight.addEventListener('click', () => handleMove('right'));

        /*--! Responsive resize --*/
        window.addEventListener('resize', resizeCanvas);
    }

    return { init };
})();