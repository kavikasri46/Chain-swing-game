// ==========================================
// 2D Chain Swing Game - Core Engine
// ==========================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const scoreEl = document.getElementById('score');
const bestScoreEl = document.getElementById('bestScore');
const finalScoreEl = document.getElementById('finalScore');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');

// Canvas Dimensions
const WIDTH = 1000;
const HEIGHT = 600;
canvas.width = WIDTH;
canvas.height = HEIGHT;

// Game Constants
const GRAVITY = 1200; // px/s^2
const AIR_DRAG = 0.998;
const PUMP_FORCE = 450;
const GRAPPLE_RANGE = 320;
const CHAIN_LINKS = 12;

// Game State
let gameState = 'START'; // 'START', 'PLAYING', 'GAMEOVER'
let lastTime = 0;
let score = 0;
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
    x: 150,
    y: 250,
    vx: 250,
    vy: 0,
    radius: 14,
    attachedAnchor: null,
    chainLength: 0,
    trail: []
};

// World Entities
let anchors = [];
let coins = [];
let particles = [];
let nextSpawnX = 0;

// ==========================================
// Initialization & World Generation
// ==========================================

function initGame() {
    player.x = 150;
    player.y = 250;
    player.vx = 280;
    player.vy = -150;
    player.attachedAnchor = null;
    player.chainLength = 0;
    player.trail = [];

    camera.x = 0;
    camera.y = 0;

    anchors = [];
    coins = [];
    particles = [];
    score = 0;
    scoreEl.textContent = '0';

    // Initial starting anchors
    anchors.push({ x: 250, y: 120, radius: 10 });
    anchors.push({ x: 480, y: 150, radius: 10 });
    nextSpawnX = 700;

    generateWorldAhead();
}

function generateWorldAhead() {
    while (nextSpawnX < camera.x + WIDTH + 600) {
        const y = 80 + Math.random() * 160;
        anchors.push({
            x: nextSpawnX,
            y: y,
            radius: 10
        });

        // Spawn a coin arc below or between anchors
        if (Math.random() > 0.25) {
            coins.push({
                x: nextSpawnX + (Math.random() * 80 - 40),
                y: y + 140 + Math.random() * 100,
                radius: 10,
                collected: false
            });
        }

        nextSpawnX += 200 + Math.random() * 110;
    }

    // Cleanup entities far behind camera
    const cleanupX = camera.x - 300;
    anchors = anchors.filter(a => a.x > cleanupX);
    coins = coins.filter(c => c.x > cleanupX && !c.collected);
}

// ==========================================
// Input Handling
// ==========================================

function handleGrappleStart() {
    if (gameState !== 'PLAYING') return;
    input.grapple = true;
    attachNearestAnchor();
}

function handleGrappleEnd() {
    input.grapple = false;
    player.attachedAnchor = null;
}

window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
        e.preventDefault();
        if (!input.grapple) handleGrappleStart();
    }
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = true;
    if (e.code === 'KeyR' && gameState === 'GAMEOVER') startGame();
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

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

function startGame() {
    initGame();
    gameState = 'PLAYING';
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
}

function triggerGameOver() {
    gameState = 'GAMEOVER';
    if (score > bestScore) {
        bestScore = score;
        localStorage.setItem('chainSwingBest', bestScore);
        bestScoreEl.textContent = bestScore;
    }
    finalScoreEl.textContent = score;
    gameOverScreen.classList.remove('hidden');
}

// ==========================================
// Physics & Update Loop
// ==========================================

function attachNearestAnchor() {
    let nearest = null;
    let minDist = GRAPPLE_RANGE;

    for (const anchor of anchors) {
        const dx = anchor.x - player.x;
        const dy = anchor.y - player.y;
        const dist = Math.hypot(dx, dy);

        // Prefer anchors ahead or slightly behind
        if (dist < minDist && dx > -120) {
            minDist = dist;
            nearest = anchor;
        }
    }

    if (nearest) {
        player.attachedAnchor = nearest;
        player.chainLength = Math.max(60, minDist);
        spawnParticles(nearest.x, nearest.y, '#58a6ff', 8);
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

function update(dt) {
    if (gameState !== 'PLAYING') return;

    // Apply Gravity
    player.vy += GRAVITY * dt;

    // Apply Horizontal Swing Pumping
    if (input.left) player.vx -= PUMP_FORCE * dt;
    if (input.right) player.vx += PUMP_FORCE * dt;

    // Air drag
    player.vx *= AIR_DRAG;
    player.vy *= AIR_DRAG;

    // Integrate Position
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Chain Constraint
    if (player.attachedAnchor) {
        const ax = player.attachedAnchor.x;
        const ay = player.attachedAnchor.y;
        const dx = player.x - ax;
        const dy = player.y - ay;
        const dist = Math.hypot(dx, dy);

        if (dist > player.chainLength) {
            const nx = dx / dist;
            const ny = dy / dist;

            // Snap player back to chain radius
            player.x = ax + nx * player.chainLength;
            player.y = ay + ny * player.chainLength;

            // Remove outward radial velocity
            const radialVel = player.vx * nx + player.vy * ny;
            if (radialVel > 0) {
                player.vx -= radialVel * nx;
                player.vy -= radialVel * ny;
            }
        }
    }

    // Update Trail
    player.trail.push({ x: player.x, y: player.y });
    if (player.trail.length > 18) {
        player.trail.shift();
    }

    // Camera Follow (smooth horizontal tracking)
    const targetCamX = player.x - WIDTH * 0.3;
    if (targetCamX > camera.x) {
        camera.x += (targetCamX - camera.x) * 8 * dt;
    }

    // Score based on distance
    const distScore = Math.floor(player.x / 25);
    if (distScore > score) {
        score = distScore;
        scoreEl.textContent = score;
    }

    // Coin Collection
    for (const coin of coins) {
        if (!coin.collected) {
            const dist = Math.hypot(player.x - coin.x, player.y - coin.y);
            if (dist < player.radius + coin.radius + 4) {
                coin.collected = true;
                score += 25;
                scoreEl.textContent = score;
                spawnParticles(coin.x, coin.y, '#f2cc60', 12);
            }
        }
    }

    // Update Particles
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) {
            particles.splice(i, 1);
        }
    }

    // Generate upcoming world
    generateWorldAhead();

    // Check Fall Out of Bounds
    if (player.y - player.radius > HEIGHT + 40) {
        triggerGameOver();
    }
}

// ==========================================
// Rendering
// ==========================================

function render() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    // Draw subtle background grid
    drawGrid();

    // Draw Anchors & Grapple Range Indicator
    for (const anchor of anchors) {
        const dist = Math.hypot(anchor.x - player.x, anchor.y - player.y);
        const inRange = dist < GRAPPLE_RANGE && anchor.x - player.x > -120;

        ctx.beginPath();
        ctx.arc(anchor.x, anchor.y, anchor.radius, 0, Math.PI * 2);
        ctx.fillStyle = player.attachedAnchor === anchor ? '#58a6ff' : (inRange ? '#3fb950' : '#484f58');
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#e6edf3';
        ctx.stroke();

        if (inRange && !player.attachedAnchor) {
            ctx.beginPath();
            ctx.arc(anchor.x, anchor.y, anchor.radius + 6, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(63, 185, 80, 0.35)';
            ctx.stroke();
        }
    }

    // Draw Coins
    for (const coin of coins) {
        if (coin.collected) continue;
        ctx.beginPath();
        ctx.arc(coin.x, coin.y, coin.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#f2cc60';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#d29922';
        ctx.stroke();
    }

    // Draw Chain
    if (player.attachedAnchor) {
        drawChain(player.attachedAnchor.x, player.attachedAnchor.y, player.x, player.y);
    }

    // Draw Player Trail
    for (let i = 0; i < player.trail.length; i++) {
        const t = player.trail[i];
        const alpha = (i / player.trail.length) * 0.4;
        ctx.beginPath();
        ctx.arc(t.x, t.y, player.radius * (i / player.trail.length), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(88, 166, 255, ${alpha})`;
        ctx.fill();
    }

    // Draw Player
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#58a6ff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Draw Particles
    for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
}

function drawChain(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = '#8b949e';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Draw chain links along the line
    for (let i = 1; i < CHAIN_LINKS; i++) {
        const t = i / CHAIN_LINKS;
        const lx = x1 + (x2 - x1) * t;
        const ly = y1 + (y2 - y1) * t;
        ctx.beginPath();
        ctx.arc(lx, ly, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#c9d1d9';
        ctx.fill();
    }
}

function drawGrid() {
    const gridSize = 80;
    const startX = Math.floor(camera.x / gridSize) * gridSize;
    const endX = camera.x + WIDTH + gridSize;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;

    for (let x = startX; x < endX; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, HEIGHT);
        ctx.stroke();
    }

    for (let y = 0; y < HEIGHT; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(camera.x, y);
        ctx.lineTo(camera.x + WIDTH, y);
        ctx.stroke();
    }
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

// Start loop
initGame();
requestAnimationFrame((ts) => {
    lastTime = ts;
    gameLoop(ts);
});
