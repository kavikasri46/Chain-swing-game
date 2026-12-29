// ==========================================
// 2D Chain Swing Game - Full-Screen Engine
// ==========================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const scoreEl = document.getElementById('score');
const bestScoreEl = document.getElementById('bestScore');
const finalScoreEl = document.getElementById('finalScore');
const levelNumEl = document.getElementById('levelNum');
const timerHudEl = document.getElementById('timer-hud');
const timerEl = document.getElementById('timer');
const progressFillEl = document.getElementById('progressFill');
const progressTextEl = document.getElementById('progressText');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const startBtn = document.getElementById('startBtn');
const soundToggleBtn = document.getElementById('soundToggleBtn');
const levelBtns = document.querySelectorAll('.level-btn');
const restartBtn = document.getElementById('restartBtn');
const hudRestartBtn = document.getElementById('hudRestartBtn');
const hudPauseBtn = document.getElementById('hudPauseBtn');
const pauseScreen = document.getElementById('pause-screen');
const resumeBtn = document.getElementById('resumeBtn');
const pauseRestartBtn = document.getElementById('pauseRestartBtn');
const nextLevelBtn = document.getElementById('nextLevelBtn');
const endMessageEl = document.getElementById('end-message');
const introBanner = document.getElementById('level-intro-banner');
const introLevelNumEl = document.getElementById('intro-level-num');
const introLevelTitleEl = document.getElementById('intro-level-title');
const introLevelDescEl = document.getElementById('intro-level-desc');
let introTimeout = null;

// Responsive Viewport Dimensions
let WIDTH = window.innerWidth;
let HEIGHT = window.innerHeight;
let GROUND_HEIGHT = 72;

function resizeCanvas() {
    WIDTH = window.innerWidth;
    HEIGHT = window.innerHeight;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    GROUND_HEIGHT = Math.max(60, Math.min(90, HEIGHT * 0.11));

    // Keep platforms and swing points aligned to single-screen layout
    if (startPlatform) {
        startPlatform.y = HEIGHT - GROUND_HEIGHT - startPlatform.height;
    }
    if (finishPlatform) {
        finishPlatform.x = WIDTH - finishPlatform.width - 40;
        finishPlatform.y = HEIGHT - GROUND_HEIGHT - finishPlatform.height;
    }
    if (anchors.length === 2) {
        anchors[0].x = WIDTH * 0.38;
        anchors[0].y = HEIGHT * 0.28;
        anchors[1].x = WIDTH * 0.62;
        anchors[1].y = HEIGHT * 0.28;
    }
}

window.addEventListener('resize', resizeCanvas);

// Game Constants
const GRAVITY = 1200;
const AIR_DRAG = 0.998;
const PUMP_FORCE = 450;
const GRAPPLE_RANGE = 340;
const CHAIN_LINKS = 12;
const LEVEL_LENGTH = 2600;

// Level Management System (5 Playable Levels)
const TOTAL_LEVELS = 5;
let currentLevel = 1;
let completedLevels = JSON.parse(localStorage.getItem('chainSwingCompleted') || '[]');

function getLevelConfig(levelNum) {
    const configs = {
        1: {
            name: 'Training Gap',
            intro: 'Hold Click or Space to swing across the gap using the two linked anchors.',
            singleScreen: true,
            grappleRange: 340,
            timeLimit: 0,
            width: WIDTH,
            anchors: [
                { x: WIDTH * 0.38, y: HEIGHT * 0.28, radius: 12 },
                { x: WIDTH * 0.62, y: HEIGHT * 0.28, radius: 12 }
            ],
            blockers: [],
            coins: [
                { x: WIDTH * 0.50, y: HEIGHT * 0.50, radius: 10, collected: false }
            ]
        },
        2: {
            name: 'Moving Blockers',
            intro: 'Time your swings past the moving blockers before the 25s timer runs out.',
            singleScreen: false,
            grappleRange: 275,
            timeLimit: 25.0,
            width: Math.max(WIDTH * 1.65, 1750),
            anchors: [
                { x: 380, y: HEIGHT * 0.26, radius: 11 },
                { x: 660, y: HEIGHT * 0.22, radius: 11 },
                { x: 960, y: HEIGHT * 0.28, radius: 11 },
                { x: 1260, y: HEIGHT * 0.22, radius: 11 }
            ],
            blockers: [
                { x: 510, y: HEIGHT * 0.38, baseY: HEIGHT * 0.38, width: 32, height: 110, speed: 2.4, amp: 85, phase: 0 },
                { x: 810, y: HEIGHT * 0.32, baseY: HEIGHT * 0.32, width: 32, height: 120, speed: 2.9, amp: 95, phase: Math.PI },
                { x: 1110, y: HEIGHT * 0.36, baseY: HEIGHT * 0.36, width: 32, height: 110, speed: 3.2, amp: 90, phase: 1.2 }
            ],
            coins: [
                { x: 525, y: HEIGHT * 0.25, radius: 10, collected: false },
                { x: 825, y: HEIGHT * 0.52, radius: 10, collected: false },
                { x: 1125, y: HEIGHT * 0.26, radius: 10, collected: false }
            ]
        },
        3: {
            name: 'Skyline Sprint',
            intro: 'Chain moving swing points and land on moving platforms across the chasm.',
            singleScreen: false,
            grappleRange: 270,
            timeLimit: 32.0,
            width: Math.max(WIDTH * 2.2, 2350),
            anchors: [
                { x: 360, y: HEIGHT * 0.24, baseX: 360, baseY: HEIGHT * 0.24, radius: 11, moveAmpX: 45, moveSpeed: 1.8, movePhase: 0 },
                { x: 690, y: HEIGHT * 0.26, baseX: 690, baseY: HEIGHT * 0.26, radius: 11, moveAmpY: 40, moveSpeed: 2.2, movePhase: 1.0 },
                { x: 1050, y: HEIGHT * 0.22, baseX: 1050, baseY: HEIGHT * 0.22, radius: 11, moveAmpX: 55, moveSpeed: 2.0, movePhase: 2.1 },
                { x: 1410, y: HEIGHT * 0.28, baseX: 1410, baseY: HEIGHT * 0.28, radius: 11, moveAmpY: 45, moveSpeed: 2.4, movePhase: 0.5 },
                { x: 1760, y: HEIGHT * 0.22, baseX: 1760, baseY: HEIGHT * 0.22, radius: 11, moveAmpX: 50, moveSpeed: 2.1, movePhase: 1.7 }
            ],
            movingPlatforms: [
                { x: 830, y: HEIGHT * 0.68, baseX: 830, baseY: HEIGHT * 0.68, width: 140, height: 20, ampX: 70, speed: 1.6, phase: 0 },
                { x: 1540, y: HEIGHT * 0.64, baseX: 1540, baseY: HEIGHT * 0.64, width: 140, height: 20, ampY: 55, speed: 2.0, phase: 1.2 }
            ],
            blockers: [
                // Horizontal sweeper
                { x: 510, y: HEIGHT * 0.42, baseX: 510, baseY: HEIGHT * 0.42, width: 90, height: 26, speed: 2.6, ampX: 75, amp: 0, phase: 0 },
                // Vertical gate
                { x: 1230, y: HEIGHT * 0.36, baseX: 1230, baseY: HEIGHT * 0.36, width: 32, height: 130, speed: 3.3, amp: 95, phase: 1.4 },
                // Horizontal sweeper
                { x: 1590, y: HEIGHT * 0.34, baseX: 1590, baseY: HEIGHT * 0.34, width: 90, height: 26, speed: 2.9, ampX: 80, amp: 0, phase: 2.5 }
            ],
            coins: [
                { x: 525, y: HEIGHT * 0.22, radius: 10, collected: false },
                { x: 900, y: HEIGHT * 0.56, radius: 10, collected: false },
                { x: 1245, y: HEIGHT * 0.20, radius: 10, collected: false },
                { x: 1610, y: HEIGHT * 0.48, radius: 10, collected: false }
            ]
        },
        4: {
            name: 'High Wire',
            intro: 'Navigate fast sweepers and stick the landing on the narrow finish platform.',
            singleScreen: false,
            grappleRange: 250,
            timeLimit: 32.0,
            finishPlatWidth: 110, // Narrow landing platform
            width: Math.max(WIDTH * 2.3, 2500),
            anchors: [
                { x: 340, y: HEIGHT * 0.22, baseX: 340, baseY: HEIGHT * 0.22, radius: 10, moveAmpY: 35, moveSpeed: 2.3, movePhase: 0 },
                { x: 640, y: HEIGHT * 0.16, radius: 10 },
                { x: 960, y: HEIGHT * 0.28, baseX: 960, baseY: HEIGHT * 0.28, radius: 10, moveAmpX: 50, moveSpeed: 2.4, movePhase: 1.1 },
                { x: 1300, y: HEIGHT * 0.18, radius: 10 },
                { x: 1620, y: HEIGHT * 0.26, baseX: 1620, baseY: HEIGHT * 0.26, radius: 10, moveAmpY: 45, moveSpeed: 2.6, movePhase: 2.0 },
                { x: 1960, y: HEIGHT * 0.20, radius: 10 }
            ],
            movingPlatforms: [
                { x: 1080, y: HEIGHT * 0.66, baseX: 1080, baseY: HEIGHT * 0.66, width: 95, height: 18, ampX: 65, speed: 2.1, phase: 0.4 }
            ],
            blockers: [
                { x: 480, y: HEIGHT * 0.34, baseY: HEIGHT * 0.34, width: 32, height: 135, speed: 4.1, amp: 110, phase: 0 },
                { x: 780, y: HEIGHT * 0.36, baseX: 780, baseY: HEIGHT * 0.36, width: 95, height: 24, speed: 3.8, ampX: 85, amp: 0, phase: 1.5 },
                { x: 1140, y: HEIGHT * 0.32, baseY: HEIGHT * 0.32, width: 32, height: 135, speed: 4.3, amp: 115, phase: 2.8 },
                { x: 1460, y: HEIGHT * 0.38, baseX: 1460, baseY: HEIGHT * 0.38, width: 95, height: 24, speed: 4.0, ampX: 90, amp: 0, phase: 0.9 },
                { x: 1790, y: HEIGHT * 0.32, baseY: HEIGHT * 0.32, width: 32, height: 140, speed: 4.5, amp: 115, phase: 2.2 }
            ],
            coins: [
                { x: 495, y: HEIGHT * 0.18, radius: 10, collected: false },
                { x: 1125, y: HEIGHT * 0.54, radius: 10, collected: false },
                { x: 1805, y: HEIGHT * 0.18, radius: 10, collected: false }
            ]
        },
        5: {
            name: 'Master Gauntlet',
            intro: 'The final challenge! Conquer the giant gap and reach the elevated finish.',
            singleScreen: false,
            grappleRange: 245,
            timeLimit: 35.0,
            finishPlatWidth: 95, // Narrow, challenging finish platform
            finishPlatY: HEIGHT - GROUND_HEIGHT - 95, // Elevated finish platform
            width: Math.max(WIDTH * 2.6, 2800),
            anchors: [
                { x: 340, y: HEIGHT * 0.22, baseX: 340, baseY: HEIGHT * 0.22, radius: 10, moveAmpY: 40, moveSpeed: 2.5, movePhase: 0 },
                { x: 650, y: HEIGHT * 0.16, baseX: 650, baseY: HEIGHT * 0.16, radius: 10, moveAmpX: 55, moveSpeed: 2.3, movePhase: 1.0 },
                { x: 980, y: HEIGHT * 0.26, radius: 10 },
                { x: 1320, y: HEIGHT * 0.18, baseX: 1320, baseY: HEIGHT * 0.18, radius: 10, moveAmpY: 45, moveSpeed: 2.7, movePhase: 2.0 },
                { x: 1660, y: HEIGHT * 0.26, baseX: 1660, baseY: HEIGHT * 0.26, radius: 10, moveAmpX: 60, moveSpeed: 2.5, movePhase: 0.6 },
                { x: 2010, y: HEIGHT * 0.18, radius: 10 },
                { x: 2340, y: HEIGHT * 0.22, baseX: 2340, baseY: HEIGHT * 0.22, radius: 10, moveAmpY: 35, moveSpeed: 2.8, movePhase: 1.4 }
            ],
            movingPlatforms: [
                { x: 1120, y: HEIGHT * 0.66, baseX: 1120, baseY: HEIGHT * 0.66, width: 85, height: 18, ampX: 70, speed: 2.4, phase: 0 },
                { x: 1820, y: HEIGHT * 0.62, baseX: 1820, baseY: HEIGHT * 0.62, width: 85, height: 18, ampY: 60, speed: 2.6, phase: 1.5 }
            ],
            blockers: [
                { x: 480, y: HEIGHT * 0.34, baseY: HEIGHT * 0.34, width: 34, height: 140, speed: 4.3, amp: 115, phase: 0 },
                { x: 800, y: HEIGHT * 0.36, baseX: 800, baseY: HEIGHT * 0.36, width: 100, height: 24, speed: 4.1, ampX: 90, amp: 0, phase: 1.2 },
                { x: 1160, y: HEIGHT * 0.30, baseY: HEIGHT * 0.30, width: 34, height: 140, speed: 4.5, amp: 115, phase: 2.4 },
                { x: 1490, y: HEIGHT * 0.38, baseX: 1490, baseY: HEIGHT * 0.38, width: 100, height: 24, speed: 4.3, ampX: 95, amp: 0, phase: 0.7 },
                { x: 1850, y: HEIGHT * 0.32, baseY: HEIGHT * 0.32, width: 34, height: 145, speed: 4.7, amp: 120, phase: 1.9 },
                { x: 2170, y: HEIGHT * 0.36, baseX: 2170, baseY: HEIGHT * 0.36, width: 100, height: 24, speed: 4.5, ampX: 90, amp: 0, phase: 3.1 }
            ],
            coins: [
                { x: 495, y: HEIGHT * 0.18, radius: 10, collected: false },
                { x: 1150, y: HEIGHT * 0.52, radius: 10, collected: false },
                { x: 1865, y: HEIGHT * 0.48, radius: 10, collected: false },
                { x: 2340, y: HEIGHT * 0.42, radius: 10, collected: false }
            ]
        }
    };
    return configs[levelNum] || configs[1];
}

// ==========================================
// Built-in Web Audio API Sound Effects
// ==========================================
let audioCtx = null;
let soundEnabled = localStorage.getItem('chainSwingSound') !== 'off';

function updateSoundUI() {
    if (soundToggleBtn) {
        soundToggleBtn.textContent = soundEnabled ? 'Sound: ON' : 'Sound: OFF';
    }
}
updateSoundUI();

function ensureAudio() {
    if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) audioCtx = new AudioContext();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function playTone(freqStart, freqEnd, duration, type = 'sine', volume = 0.15) {
    if (!soundEnabled) return;
    ensureAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
}

function playSwingSound() {
    playTone(260, 520, 0.12, 'triangle', 0.16);
}

function playReleaseSound() {
    playTone(420, 180, 0.10, 'sine', 0.12);
}

function playLandSound() {
    playTone(150, 55, 0.11, 'sine', 0.18);
}

function playWinSound() {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        setTimeout(() => playTone(freq, freq * 1.02, 0.18, 'triangle', 0.16), i * 80);
    });
}

function playLoseSound() {
    playTone(300, 95, 0.35, 'sawtooth', 0.14);
}

// Game State
let gameState = 'START'; // 'START', 'PLAYING', 'WIN', 'GAMEOVER'
let lastTime = 0;
let score = 0;
let levelStartScore = 0;
let timeLeft = 0;
let activeGrappleRange = GRAPPLE_RANGE;
let bestScore = Number(localStorage.getItem('chainSwingBest')) || 0;
bestScoreEl.textContent = bestScore;

// Input State
const input = {
    grapple: false,
    left: false,
    right: false
};

// Camera
const camera = {
    x: 0,
    y: 0
};

// Player Object
const player = {
    x: 140,
    y: 250,
    vx: 0,
    vy: 0,
    radius: 15,
    attachedAnchor: null,
    lastAnchor: null,
    chainLength: 0,
    state: 'idle', // 'idle', 'falling', 'swinging'
    animTime: 0,
    angle: 0,
    facing: 1,
    trail: []
};

// Platforms
let startPlatform = { x: 40, y: 0, width: 220, height: 28 };
let finishPlatform = { x: LEVEL_LENGTH, y: 0, width: 240, height: 28 };

// World Entities
let anchors = [];
let coins = [];
let blockers = [];
let movingPlatforms = [];
let particles = [];
let clouds = [];

// ==========================================
// Initialization & World Generation
// ==========================================

function initClouds() {
    clouds = [];
    for (let i = 0; i < 12; i++) {
        clouds.push({
            x: Math.random() * (LEVEL_LENGTH + 800),
            y: 50 + Math.random() * (HEIGHT * 0.35),
            scale: 0.7 + Math.random() * 0.8,
            speed: 8 + Math.random() * 14
        });
    }
}

function initGame(level = currentLevel) {
    const prevLevel = currentLevel;
    const wasStart = gameState === 'START';
    currentLevel = Math.max(1, Math.min(TOTAL_LEVELS, level));
    levelNumEl.textContent = currentLevel;
    resizeCanvas();

    const cfg = getLevelConfig(currentLevel);
    const platWidth = Math.min(200, WIDTH * 0.18);

    startPlatform = {
        x: 40,
        y: HEIGHT - GROUND_HEIGHT - 28,
        width: platWidth,
        height: 28
    };

    const finishWidth = cfg.finishPlatWidth || platWidth;
    const finishY = cfg.finishPlatY !== undefined ? cfg.finishPlatY : (HEIGHT - GROUND_HEIGHT - 28);
    finishPlatform = {
        x: cfg.width - finishWidth - 40,
        y: finishY,
        width: finishWidth,
        height: 28
    };

    player.x = startPlatform.x + startPlatform.width / 2;
    player.y = startPlatform.y - player.radius;
    player.vx = 0;
    player.vy = 0;
    player.attachedAnchor = null;
    player.lastAnchor = null;
    player.chainLength = 0;
    player.state = 'idle';
    player.angle = 0;
    player.trail = [];

    camera.x = 0;
    camera.y = 0;
    particles = [];

    activeGrappleRange = cfg.grappleRange;
    timeLeft = cfg.timeLimit;
    if (timeLeft > 0) {
        timerEl.textContent = `${timeLeft.toFixed(1)}s`;
    } else {
        timerEl.textContent = '--';
    }
    if (progressFillEl) progressFillEl.style.width = '0%';
    if (progressTextEl) progressTextEl.textContent = '0%';

    anchors = cfg.anchors.map(a => ({ ...a }));
    blockers = cfg.blockers.map(b => ({ ...b }));
    movingPlatforms = (cfg.movingPlatforms || []).map(p => ({ ...p }));
    coins = cfg.coins.map(c => ({ ...c }));

    if (wasStart || (currentLevel === 1 && prevLevel !== 1)) {
        score = 0;
        levelStartScore = 0;
    } else if (currentLevel !== prevLevel) {
        // Advancing to a new level: save score at the start of this level
        levelStartScore = score;
    } else {
        // Restarting the current level: restore score to what it was at level start
        score = levelStartScore;
    }

    scoreEl.textContent = score;
    initClouds();
}

// ==========================================
// Input Handling
// ==========================================

function handleGrappleStart() {
    if (gameState !== 'PLAYING') return;

    // Countdown Timer (Levels 2-5)
    if (timeLeft > 0) {
        timeLeft -= dt;
        if (timeLeft <= 0) {
            timeLeft = 0;
            timerEl.textContent = '0.0';
            triggerEndScreen('TIME UP!');
            return;
        }
        timerEl.textContent = timeLeft.toFixed(1);
    }

    // Update Moving Swing Points
    for (const a of anchors) {
        if (a.moveAmpX) {
            a.x = a.baseX + Math.sin(player.animTime * a.moveSpeed + a.movePhase) * a.moveAmpX;
        }
        if (a.moveAmpY) {
            a.y = a.baseY + Math.sin(player.animTime * a.moveSpeed + a.movePhase) * a.moveAmpY;
        }
    }

    // Update Moving Platforms & carry player horizontally when standing on top
    let onMovingPlat = false;
    for (const mp of movingPlatforms) {
        const prevX = mp.x;
        if (mp.ampX) {
            mp.x = mp.baseX + Math.sin(player.animTime * mp.speed + mp.phase) * mp.ampX;
        }
        if (mp.ampY) {
            mp.y = mp.baseY + Math.sin(player.animTime * mp.speed + mp.phase) * mp.ampY;
        }
        if (resolveSolidRect(mp)) {
            onMovingPlat = true;
            player.x += mp.x - prevX;
        }
    }

    // Update Moving Blockers
    for (const b of blockers) {
        if (b.ampX) {
            b.x = b.baseX + Math.sin(player.animTime * b.speed + b.phase) * b.ampX;
        }
        if (b.amp) {
            b.y = b.baseY + Math.sin(player.animTime * b.speed + b.phase) * b.amp;
        }
        resolveSolidRect(b);
    }
    input.grapple = true;
    attachNearestAnchor();
}

function handleGrappleEnd() {
    input.grapple = false;
    if (player.attachedAnchor) {
        player.lastAnchor = player.attachedAnchor;
        playReleaseSound();
    }
    player.attachedAnchor = null;
}

window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
        e.preventDefault();
        if (!input.grapple) handleGrappleStart();
    }
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = true;
    if (e.code === 'KeyR' && (gameState === 'GAMEOVER' || gameState === 'WIN')) startGame(currentLevel);
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
});

window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') handleGrappleEnd();
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = false;
});

canvas.addEventListener('mousedown', handleGrappleStart);
window.addEventListener('mouseup', handleGrappleEnd);

canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    handleGrappleStart();
}, { passive: false });
window.addEventListener('touchend', handleGrappleEnd);

// On-Screen Mobile Touch Controls
const btnLeft = document.getElementById('btn-left');
const btnRight = document.getElementById('btn-right');
const btnGrapple = document.getElementById('btn-grapple');

function bindTouchButton(btn, onStart, onEnd) {
    if (!btn) return;
    const start = (e) => {
        e.preventDefault();
        btn.classList.add('active');
        onStart();
    };
    const end = (e) => {
        e.preventDefault();
        btn.classList.remove('active');
        onEnd();
    };
    btn.addEventListener('touchstart', start, { passive: false });
    btn.addEventListener('touchend', end, { passive: false });
    btn.addEventListener('touchcancel', end, { passive: false });
    btn.addEventListener('mousedown', start);
    window.addEventListener('mouseup', () => {
        btn.classList.remove('active');
        onEnd();
    });
}

bindTouchButton(btnLeft, () => { input.left = true; }, () => { input.left = false; });
bindTouchButton(btnRight, () => { input.right = true; }, () => { input.right = false; });
bindTouchButton(btnGrapple, handleGrappleStart, handleGrappleEnd);

let selectedLevel = 1;
levelBtns.forEach((btn) => {
    const lvl = Number(btn.dataset.level);
    if (completedLevels.includes(lvl)) btn.classList.add('completed');
    btn.addEventListener('click', () => {
        selectedLevel = lvl;
        levelBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
    });
});

if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        localStorage.setItem('chainSwingSound', soundEnabled ? 'on' : 'off');
        updateSoundUI();
    });
}

startBtn.addEventListener('click', () => startGame(selectedLevel));
restartBtn.addEventListener('click', () => startGame(currentLevel));
if (hudRestartBtn) {
    hudRestartBtn.addEventListener('click', () => startGame(currentLevel));
}
if (hudPauseBtn) {
    hudPauseBtn.addEventListener('click', togglePause);
}
if (resumeBtn) {
    resumeBtn.addEventListener('click', togglePause);
}
if (pauseRestartBtn) {
    pauseRestartBtn.addEventListener('click', () => {
        pauseScreen.classList.add('hidden');
        startGame(currentLevel);
    });
}
if (nextLevelBtn) {
    nextLevelBtn.addEventListener('click', () => startGame(currentLevel + 1));
}

function showLevelIntro(levelNum, cfg) {
    if (!introBanner) return;
    clearTimeout(introTimeout);
    introLevelNumEl.textContent = levelNum;
    introLevelTitleEl.textContent = cfg.name;
    introLevelDescEl.textContent = cfg.intro || '';
    introBanner.classList.remove('hidden');
    introTimeout = setTimeout(() => {
        introBanner.classList.add('hidden');
    }, 2400);
}

function togglePause() {
    if (gameState === 'PLAYING') {
        gameState = 'PAUSED';
        if (pauseScreen) pauseScreen.classList.remove('hidden');
    } else if (gameState === 'PAUSED') {
        gameState = 'PLAYING';
        if (pauseScreen) pauseScreen.classList.add('hidden');
        lastTime = performance.now();
    }
}

function startGame(level = currentLevel) {
    initGame(level);
    gameState = 'PLAYING';
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    if (pauseScreen) pauseScreen.classList.add('hidden');
    showLevelIntro(currentLevel, getLevelConfig(currentLevel));
}

function addScore(points) {
    score += points;
    scoreEl.textContent = score;
}

function triggerEndScreen(titleText, isWin = false, message = '') {
    gameState = isWin ? 'WIN' : 'GAMEOVER';
    if (isWin) playWinSound();
    else playLoseSound();
    if (introBanner) introBanner.classList.add('hidden');
    if (score > bestScore) {
        bestScore = score;
        localStorage.setItem('chainSwingBest', bestScore);
        bestScoreEl.textContent = bestScore;
    }
    const heading = gameOverScreen.querySelector('h2');
    heading.textContent = titleText;
    heading.style.color = isWin ? '#3fb950' : '#ff6b6b';
    if (endMessageEl) {
        endMessageEl.textContent = message;
    }
    finalScoreEl.textContent = score;

    if (nextLevelBtn) {
        if (isWin && currentLevel < TOTAL_LEVELS) {
            nextLevelBtn.classList.remove('hidden');
        } else {
            nextLevelBtn.classList.add('hidden');
        }
    }
    gameOverScreen.classList.remove('hidden');
}

// ==========================================
// Physics & Update Loop
// ==========================================

function attachNearestAnchor() {
    let bestAnchor = null;
    let bestScore = Infinity;

    for (const anchor of anchors) {
        const dx = anchor.x - player.x;
        const dy = anchor.y - player.y;
        const dist = Math.hypot(dx, dy);

        if (dist < activeGrappleRange && dx > -140) {
            // Prefer anchors ahead when moving forward, and avoid immediately re-attaching to the just-released anchor
            let score = dist;
            if (anchor === player.lastAnchor && player.vx > 40) {
                score += 180;
            }
            if (dx > 0 && player.vx >= 0) {
                score -= 40;
            }

            if (score < bestScore) {
                bestScore = score;
                bestAnchor = anchor;
            }
        }
    }

    if (bestAnchor) {
        const isNewSwing = bestAnchor !== player.attachedAnchor;
        player.attachedAnchor = bestAnchor;
        player.lastAnchor = null;
        const actualDist = Math.hypot(bestAnchor.x - player.x, bestAnchor.y - player.y);
        // Clamp rope length for stable, natural pendulum arcs
        player.chainLength = Math.max(85, Math.min(actualDist, activeGrappleRange * 0.88));
        spawnParticles(bestAnchor.x, bestAnchor.y, '#ffd166', 10);
        if (isNewSwing) {
            addScore(15); // Reward successful swing
            playSwingSound();
        }
    }
}

function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 50 + Math.random() * 150;
        particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0.4 + Math.random() * 0.3,
            maxLife: 0.7,
            color
        });
    }
}

function resolveSolidRect(rect) {
    // Find closest point on the rectangle to the circle center
    const closestX = Math.max(rect.x, Math.min(player.x, rect.x + rect.width));
    const closestY = Math.max(rect.y, Math.min(player.y, rect.y + rect.height));

    const dx = player.x - closestX;
    const dy = player.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq >= player.radius * player.radius) {
        return false;
    }

    const dist = Math.sqrt(distSq);
    let nx = 0;
    let ny = 0;
    let overlap = 0;

    if (dist > 0.0001) {
        nx = dx / dist;
        ny = dy / dist;
        overlap = player.radius - dist;
    } else {
        // Fallback if center is inside rect: push out along shallowest axis
        const leftPen = player.x - rect.x;
        const rightPen = rect.x + rect.width - player.x;
        const topPen = player.y - rect.y;
        const bottomPen = rect.y + rect.height - player.y;
        const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

        if (minPen === topPen) { ny = -1; overlap = topPen + player.radius; }
        else if (minPen === bottomPen) { ny = 1; overlap = bottomPen + player.radius; }
        else if (minPen === leftPen) { nx = -1; overlap = leftPen + player.radius; }
        else { nx = 1; overlap = rightPen + player.radius; }
    }

    // Push player out of solid object
    player.x += nx * overlap;
    player.y += ny * overlap;

    // Cancel velocity into the surface
    const velIntoSurface = player.vx * nx + player.vy * ny;
    if (velIntoSurface < 0) {
        player.vx -= velIntoSurface * nx;
        player.vy -= velIntoSurface * ny;
    }

    // Apply ground/platform friction when resting on top
    if (ny < -0.5) {
        player.vx *= 0.9;
        return true; // Landed on top
    }
    return false;
}

function update(dt) {
    // Drift clouds gently even on start screen
    for (const c of clouds) {
        c.x -= c.speed * dt;
        if (c.x < -200) c.x = LEVEL_LENGTH + 600;
    }

    if (gameState !== 'PLAYING') return;

    // Countdown Timer (Levels 2-5)
    if (timeLeft > 0) {
        timeLeft -= dt;
        if (timeLeft <= 0) {
            timeLeft = 0;
            timerEl.textContent = '0.0';
            triggerEndScreen('TIME UP!');
            return;
        }
        timerEl.textContent = timeLeft.toFixed(1);
    }

    // Update Moving Swing Points
    for (const a of anchors) {
        if (a.moveAmpX) {
            a.x = a.baseX + Math.sin(player.animTime * a.moveSpeed + a.movePhase) * a.moveAmpX;
        }
        if (a.moveAmpY) {
            a.y = a.baseY + Math.sin(player.animTime * a.moveSpeed + a.movePhase) * a.moveAmpY;
        }
    }

    // Update Moving Platforms & carry player horizontally when standing on top
    let onMovingPlat = false;
    for (const mp of movingPlatforms) {
        const prevX = mp.x;
        if (mp.ampX) {
            mp.x = mp.baseX + Math.sin(player.animTime * mp.speed + mp.phase) * mp.ampX;
        }
        if (mp.ampY) {
            mp.y = mp.baseY + Math.sin(player.animTime * mp.speed + mp.phase) * mp.ampY;
        }
        if (resolveSolidRect(mp)) {
            onMovingPlat = true;
            player.x += mp.x - prevX;
        }
    }

    // Update Moving Blockers
    for (const b of blockers) {
        if (b.ampX) {
            b.x = b.baseX + Math.sin(player.animTime * b.speed + b.phase) * b.ampX;
        }
        if (b.amp) {
            b.y = b.baseY + Math.sin(player.animTime * b.speed + b.phase) * b.amp;
        }
        resolveSolidRect(b);
    }

    // Sub-stepped Physics for Stable Rope & Momentum
    const SUBSTEPS = 3;
    const subDt = dt / SUBSTEPS;

    for (let s = 0; s < SUBSTEPS; s++) {
        // Gravity
        player.vy += GRAVITY * subDt;

        if (player.attachedAnchor) {
            const ax = player.attachedAnchor.x;
            const ay = player.attachedAnchor.y;
            const dx = player.x - ax;
            const dy = player.y - ay;
            const dist = Math.hypot(dx, dy) || 1;
            const nx = dx / dist;
            const ny = dy / dist;

            // Tangential pumping along the swing arc
            const tx = -ny;
            const ty = nx;
            const pumpDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
            if (pumpDir !== 0) {
                // Ensure pumpDir pushes in the intuitive left/right direction
                const sign = ty >= 0 ? 1 : -1;
                player.vx += tx * pumpDir * sign * PUMP_FORCE * 1.15 * subDt;
                player.vy += ty * pumpDir * sign * PUMP_FORCE * 1.15 * subDt;
            }
        } else {
            // Air control when not attached
            if (input.left) player.vx -= PUMP_FORCE * 0.8 * subDt;
            if (input.right) player.vx += PUMP_FORCE * 0.8 * subDt;
        }

        // Subtle air drag
        const drag = Math.pow(AIR_DRAG, subDt * 60);
        player.vx *= drag;
        player.vy *= drag;

        // Integrate position
        player.x += player.vx * subDt;
        player.y += player.vy * subDt;

        // Enforce rope length constraint
        if (player.attachedAnchor) {
            const ax = player.attachedAnchor.x;
            const ay = player.attachedAnchor.y;
            const dx = player.x - ax;
            const dy = player.y - ay;
            const dist = Math.hypot(dx, dy) || 1;

            if (dist > player.chainLength) {
                const nx = dx / dist;
                const ny = dy / dist;
                player.x = ax + nx * player.chainLength;
                player.y = ay + ny * player.chainLength;

                // Remove outward radial velocity, preserving tangential momentum
                const radialVel = player.vx * nx + player.vy * ny;
                if (radialVel > 0) {
                    player.vx -= radialVel * nx;
                    player.vy -= radialVel * ny;
                }
            }
        }
    }

    // Solid Collisions: Platforms & Ground
    const groundY = HEIGHT - GROUND_HEIGHT;
    const leftGround = { x: 0, y: groundY, width: startPlatform.x + startPlatform.width + 40, height: GROUND_HEIGHT };
    const rightGround = { x: finishPlatform.x - 40, y: groundY, width: WIDTH - (finishPlatform.x - 40), height: GROUND_HEIGHT };

    const onStartPlat = resolveSolidRect(startPlatform);
    const onFinishPlat = resolveSolidRect(finishPlatform);
    const onLeftGround = resolveSolidRect(leftGround);
    const onRightGround = resolveSolidRect(rightGround);

    if (onFinishPlat) {
        const timeBonus = timeLeft > 0 ? Math.round(timeLeft * 5) : 0;
        addScore(200 + timeBonus); // Reward level completion + time bonus
        if (!completedLevels.includes(currentLevel)) {
            completedLevels.push(currentLevel);
            localStorage.setItem('chainSwingCompleted', JSON.stringify(completedLevels));
        }
        const cfg = getLevelConfig(currentLevel);
        const winTitle = currentLevel === TOTAL_LEVELS
            ? 'ALL 5 LEVELS COMPLETE!'
            : `LEVEL ${currentLevel} COMPLETE!`;
        const winMsg = currentLevel === TOTAL_LEVELS
            ? `Congratulations! You conquered "${cfg.name}" and mastered every level!`
            : `Great job! You cleared "${cfg.name}". Ready for Level ${currentLevel + 1}?`;
        triggerEndScreen(winTitle, true, winMsg);
        return;
    }

    // Fall into the gap
    if (player.y - player.radius > HEIGHT + 40) {
        triggerEndScreen('FELL INTO THE GAP');
        return;
    }

    // Single-screen level: keep camera fixed at 0
    camera.x = 0;

    // Trail
    player.trail.push({ x: player.x, y: player.y });
    if (player.trail.length > 16) player.trail.shift();

    // Update Player Animation State & Facing
    player.animTime += dt;
    if (Math.abs(player.vx) > 10) {
        player.facing = player.vx >= 0 ? 1 : -1;
    }

    const onSurface = onStartPlat || onFinishPlat || onLeftGround || onRightGround || onMovingPlat;

    if (onSurface && player.state === 'falling') {
        playLandSound();
    }

    if (player.attachedAnchor) {
        player.state = 'swinging';
    } else if (!onSurface) {
        player.state = 'falling';
    } else {
        player.state = 'idle';
    }

    // Smooth Player Rotation
    let targetAngle = 0;
    if (player.state === 'swinging' && player.attachedAnchor) {
        const dx = player.x - player.attachedAnchor.x;
        const dy = player.y - player.attachedAnchor.y;
        // Align body with the rope + slight momentum lean
        targetAngle = Math.atan2(dy, dx) - Math.PI / 2;
        targetAngle = Math.max(-0.85, Math.min(0.85, targetAngle));
    } else if (player.state === 'falling') {
        targetAngle = Math.max(-0.45, Math.min(0.45, player.vx * 0.0009));
    }
    player.angle += (targetAngle - player.angle) * Math.min(1, 10 * dt);

    // Camera Follow: fixed on Level 1, smooth scrolling on Level 2
    if (currentLevel === 1) {
        camera.x = 0;
    } else {
        const maxCamX = Math.max(0, finishPlatform.x + finishPlatform.width + 40 - WIDTH);
        const targetCamX = Math.max(0, Math.min(player.x - WIDTH * 0.3, maxCamX));
        camera.x += (targetCamX - camera.x) * 7 * dt;
    }

    // Update Player Progress Bar
    const startX = startPlatform.x + startPlatform.width / 2;
    const endX = finishPlatform.x + finishPlatform.width / 2;
    const progress = Math.max(0, Math.min(1, (player.x - startX) / Math.max(1, endX - startX)));
    const pct = Math.round(progress * 100);
    if (progressFillEl) progressFillEl.style.width = `${pct}%`;
    if (progressTextEl) progressTextEl.textContent = `${pct}%`;

    // Distance Score
    const distScore = Math.max(0, Math.floor((player.x - 150) / 20));
    if (distScore > score) {
        score = distScore;
        scoreEl.textContent = score;
    }

    // Checkpoint / Coin Collection (+50 pts)
    for (const coin of coins) {
        if (!coin.collected) {
            const dist = Math.hypot(player.x - coin.x, player.y - coin.y);
            if (dist < player.radius + coin.radius + 4) {
                coin.collected = true;
                addScore(50);
                spawnParticles(coin.x, coin.y, '#ffd166', 12);
            }
        }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
    }
}

// ==========================================
// Rendering
// ==========================================

function drawSky() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT - GROUND_HEIGHT);
    skyGrad.addColorStop(0, '#1a365d');
    skyGrad.addColorStop(0.55, '#3b82f6');
    skyGrad.addColorStop(1, '#93c5fd');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Sun with soft glow
    const sunX = WIDTH * 0.82;
    const sunY = HEIGHT * 0.18;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 15, sunX, sunY, 110);
    sunGlow.addColorStop(0, 'rgba(255, 238, 173, 0.95)');
    sunGlow.addColorStop(0.4, 'rgba(255, 214, 102, 0.35)');
    sunGlow.addColorStop(1, 'rgba(255, 214, 102, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 110, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
}

function drawClouds() {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    for (const c of clouds) {
        const cx = c.x - camera.x * 0.35; // Parallax
        const cy = c.y;
        const s = c.scale;
        if (cx < -180 || cx > WIDTH + 180) continue;

        ctx.beginPath();
        ctx.arc(cx, cy, 24 * s, 0, Math.PI * 2);
        ctx.arc(cx + 22 * s, cy - 10 * s, 28 * s, 0, Math.PI * 2);
        ctx.arc(cx + 48 * s, cy, 22 * s, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawHills() {
    const baseY = HEIGHT - GROUND_HEIGHT;
    ctx.fillStyle = '#4a7c59';
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= WIDTH + 100; x += 60) {
        const worldX = x + camera.x * 0.25;
        const hillY = baseY - 45 - Math.sin(worldX * 0.004) * 35 - Math.cos(worldX * 0.009) * 20;
        ctx.lineTo(x, hillY);
    }
    ctx.lineTo(WIDTH, baseY);
    ctx.closePath();
    ctx.fill();
}

function drawGround() {
    const groundY = HEIGHT - GROUND_HEIGHT;
    const leftWidth = startPlatform.x + startPlatform.width + 40;
    const rightX = finishPlatform.x - 40;
    const rightWidth = WIDTH - rightX;

    // Left ground under start platform
    ctx.fillStyle = '#5c4033';
    ctx.fillRect(0, groundY, leftWidth, GROUND_HEIGHT);
    ctx.fillStyle = '#2ea043';
    ctx.fillRect(0, groundY, leftWidth, 14);
    ctx.fillStyle = '#3fb950';
    ctx.fillRect(0, groundY, leftWidth, 4);

    // Right ground under finish platform
    ctx.fillStyle = '#5c4033';
    ctx.fillRect(rightX, groundY, rightWidth, GROUND_HEIGHT);
    ctx.fillStyle = '#2ea043';
    ctx.fillRect(rightX, groundY, rightWidth, 14);
    ctx.fillStyle = '#3fb950';
    ctx.fillRect(rightX, groundY, rightWidth, 4);
}

function drawPlatform(plat, label, accentColor) {
    // Platform body
    ctx.fillStyle = '#334155';
    ctx.fillRect(plat.x, plat.y, plat.width, plat.height);

    // Top trim
    ctx.fillStyle = accentColor;
    ctx.fillRect(plat.x, plat.y, plat.width, 6);

    // Border
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.strokeRect(plat.x, plat.y, plat.width, plat.height);

    // Label
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, plat.x + plat.width / 2, plat.y + 20);
}

function drawFinishFlag() {
    const flagX = finishPlatform.x + finishPlatform.width / 2;
    const flagBottomY = finishPlatform.y;
    const poleHeight = 76;
    const wave = Math.sin(player.animTime * 5) * 4;

    // Pole
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(flagX, flagBottomY);
    ctx.lineTo(flagX, flagBottomY - poleHeight);
    ctx.stroke();

    // Waving Flag
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(flagX, flagBottomY - poleHeight);
    ctx.quadraticCurveTo(flagX + 22, flagBottomY - poleHeight + 8 + wave, flagX + 44, flagBottomY - poleHeight + 16 - wave * 0.5);
    ctx.quadraticCurveTo(flagX + 22, flagBottomY - poleHeight + 24 + wave, flagX, flagBottomY - poleHeight + 32);
    ctx.closePath();
    ctx.fill();
}

function drawChain(x1, y1, x2, y2) {
    const speed = Math.hypot(player.vx, player.vy);
    const sag = Math.max(0, 14 - speed * 0.025);
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2 + sag;

    // Outer glow
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(midX, midY, x2, y2);
    ctx.stroke();

    // Core rope
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(midX, midY, x2, y2);
    ctx.stroke();

    // Animated chain links along the curve
    for (let i = 1; i < CHAIN_LINKS; i++) {
        const t = i / CHAIN_LINKS;
        const inv = 1 - t;
        const lx = inv * inv * x1 + 2 * inv * t * midX + t * t * x2;
        const ly = inv * inv * y1 + 2 * inv * t * midY + t * t * y2;
        ctx.beginPath();
        ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#f8fafc';
        ctx.fill();
    }
}

function drawPlayer() {
    const t = player.animTime;
    const f = player.facing;

    ctx.save();
    ctx.translate(player.x, player.y);

    // State-based body bobbing and limb animation
    let bobY = 0;
    let armAngle = 0;
    let legSwing = 0;

    if (player.state === 'idle') {
        bobY = Math.sin(t * 4) * 2;
        armAngle = Math.sin(t * 4) * 0.15;
    } else if (player.state === 'falling') {
        armAngle = -1.2 + Math.sin(t * 16) * 0.35; // Arms raised & flailing
        legSwing = Math.sin(t * 14) * 0.4;
    } else if (player.state === 'swinging') {
        armAngle = -1.4; // Reaching up toward the chain
        legSwing = Math.sin(t * 8) * 0.25 + (player.vx * 0.001);
    }

    ctx.translate(0, bobY);
    ctx.rotate(player.angle);

    // Legs
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(-4, 6);
    ctx.lineTo(-5 + Math.sin(legSwing) * 8, 15);
    ctx.moveTo(4, 6);
    ctx.lineTo(5 - Math.sin(legSwing) * 8, 15);
    ctx.stroke();

    // Torso
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-8, -6, 16, 15, 6);
    ctx.fill();
    ctx.stroke();

    // Arms
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-7, -2);
    ctx.lineTo(-7 + Math.cos(armAngle) * -9, -2 + Math.sin(armAngle) * 10);
    ctx.moveTo(7, -2);
    ctx.lineTo(7 + Math.cos(armAngle) * 9, -2 + Math.sin(armAngle) * 10);
    ctx.stroke();

    // Head
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -12, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes (facing direction)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(f * 3 - 1.5, -13, 1.4, 0, Math.PI * 2);
    ctx.arc(f * 3 + 2.5, -13, 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function render() {
    drawSky();
    drawClouds();
    drawHills();
    drawGround();

    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    // Platforms
    drawPlatform(startPlatform, 'START', '#38bdf8');
    drawPlatform(finishPlatform, 'FINISH', '#ffd166');
    drawFinishFlag();

    // Linked bar connecting swing points
    if (anchors.length >= 2) {
        ctx.save();
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(anchors[0].x, anchors[0].y);
        for (let i = 1; i < anchors.length; i++) {
            ctx.lineTo(anchors[i].x, anchors[i].y);
        }
        ctx.stroke();
        ctx.restore();
    }

    // Moving Platforms
    for (const mp of movingPlatforms) {
        drawPlatform(mp, '', '#a855f7');
    }

    // Moving Blockers with animated hazard core
    const pulse = 0.75 + Math.sin(player.animTime * 6) * 0.25;
    for (const b of blockers) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(b.x, b.y, b.width, b.height);

        ctx.fillStyle = `rgba(254, 202, 202, ${pulse * 0.55})`;
        ctx.fillRect(b.x + 5, b.y + 5, Math.max(2, b.width - 10), Math.max(2, b.height - 10));

        ctx.strokeStyle = '#991b1b';
        ctx.lineWidth = 3;
        ctx.strokeRect(b.x, b.y, b.width, b.height);
    }

    // Anchors
    for (const anchor of anchors) {
        const dist = Math.hypot(anchor.x - player.x, anchor.y - player.y);
        const inRange = dist < activeGrappleRange && anchor.x - player.x > -140;

        ctx.beginPath();
        ctx.arc(anchor.x, anchor.y, anchor.radius, 0, Math.PI * 2);
        ctx.fillStyle = player.attachedAnchor === anchor ? '#ffd166' : (inRange ? '#4ade80' : '#64748b');
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        if (inRange && !player.attachedAnchor) {
            ctx.beginPath();
            ctx.arc(anchor.x, anchor.y, anchor.radius + 7, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(74, 222, 128, 0.5)';
            ctx.stroke();
        }
    }

    // Coins
    for (const coin of coins) {
        if (coin.collected) continue;
        ctx.beginPath();
        ctx.arc(coin.x, coin.y, coin.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd166';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#d97706';
        ctx.stroke();
    }

    // Chain
    if (player.attachedAnchor) {
        drawChain(player.attachedAnchor.x, player.attachedAnchor.y, player.x, player.y);
    }

    // Player Trail
    for (let i = 0; i < player.trail.length; i++) {
        const t = player.trail[i];
        const alpha = (i / player.trail.length) * 0.45;
        ctx.beginPath();
        ctx.arc(t.x, t.y, player.radius * (i / player.trail.length), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(56, 189, 248, ${alpha})`;
        ctx.fill();
    }

    // Player
    drawPlayer();

    // Particles
    for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
}

// ==========================================
// Main Game Loop
// ==========================================

function gameLoop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;

    update(dt);
    render();

    requestAnimationFrame(gameLoop);
}

initGame();
requestAnimationFrame((ts) => {
    lastTime = ts;
    gameLoop(ts);
});
