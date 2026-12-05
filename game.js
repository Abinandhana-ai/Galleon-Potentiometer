"use strict";

// ======================================================
// AQUAVOLT - GALLEON POTENTIOMETER
// Campaign | Missions | Save | Achievements | Ambience
// ======================================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

let W = 0, H = 0, scale = 1;
let screen = "menu";
let level = 0;

let mouse = { x: 0, y: 0 };
let dragging = false;

let particles = [];
let stars = [];
let bubbles = [];
let confetti = [];
let floatingTexts = [];

let lastTime = 0;
let elapsed = 0;
let shake = 0;
let waveOffset = 0;

let soundOn = true;
let audioCtx = null;

// Ambient sound variables
let ambientNoise = null;
let ambientFilter = null;
let ambientGain = null;
let ambientOsc = null;
let ambientOscGain = null;
let ambientStarted = false;
let ambientTimer = 0;

let score = 0;
let totalScore = 0;
let campaignBest = 0;

let voltageA = 50;
let voltageB = 50;
let targetVoltage = 65;

let stability = 0;
let stabilityRequired = 3;

let danger = 0;
let hull = 100;
let timer = 75;

let eventActive = false;
let eventTimer = 0;
let eventCooldown = 0;
let eventIndex = 0;
let eventMessage = "";
let eventBonus = 0;

let pausedFrom = "game";
let transitionAlpha = 0;
let previousDrawScreen = screen;
let missionStartTime = 0;
let alignmentTime = 0;
let perfectTime = 0;

let screenFlash = 0;
let damageFlash = 0;
let successFlash = 0;

let starsEarned = 0;
let missionScores = [];

let lockedMessage = "";
let lockedMessageTimer = 0;

// ======================================================
// SAVE SYSTEM
// ======================================================

const SAVE_KEY = "galleon_potentiometer_save_v2";

let saveData = {
    unlockedLevel: 0,
    stars: [0, 0, 0],
    bestScores: [0, 0, 0],
    campaignBest: 0,
    soundOn: true,
    achievements: []
};

function loadSave() {
    try {
        const saved = localStorage.getItem(SAVE_KEY);

        if (saved) {
            const parsed = JSON.parse(saved);

            saveData.unlockedLevel = clamp(
                Number(parsed.unlockedLevel) || 0,
                0,
                levels.length - 1
            );

            saveData.stars = Array.isArray(parsed.stars)
                ? parsed.stars.slice(0, 3)
                : [0, 0, 0];

            saveData.bestScores = Array.isArray(parsed.bestScores)
                ? parsed.bestScores.slice(0, 3)
                : [0, 0, 0];

            while (saveData.stars.length < 3) saveData.stars.push(0);
            while (saveData.bestScores.length < 3) saveData.bestScores.push(0);
                 saveData.played = Array.isArray(parsed.played)
                     ? parsed.played.slice(0, 3).map(v => v === true)
                     : [false, false, false];

            while (saveData.played.length < 3) {
              saveData.played.push(false);
}      

            saveData.stars = saveData.stars.map(v => clamp(Number(v) || 0, 0, 3));
            saveData.bestScores = saveData.bestScores.map(v => Math.max(0, Number(v) || 0));

            saveData.campaignBest = Math.max(0, Number(parsed.campaignBest) || 0);
            saveData.soundOn = parsed.soundOn !== false;

            saveData.achievements = Array.isArray(parsed.achievements)
                ? parsed.achievements
                : [];
        }
    } catch (e) {
        console.warn("Save data could not be loaded.");
    }

    soundOn = saveData.soundOn;
    campaignBest = saveData.campaignBest;
}

function saveProgress() {
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
    } catch (e) {
        console.warn("Progress could not be saved.");
    }
}

function getTotalStars() {
    return saveData.stars.reduce(
        (sum, value, i) => sum + (saveData.played[i] ? value : 0),
        0
    );
}
function resetSaveData() {
    saveData = {
        unlockedLevel: 0,
        stars: [0, 0, 0],
        bestScores: [0, 0, 0],
        played: [false, false, false],
        campaignBest: 0,
        soundOn: soundOn,
        achievements: []
    };

    saveProgress();
}

// ======================================================
// ACHIEVEMENTS
// ======================================================

const achievementList = [
    {
        id: "first_mission",
        name: "FIRST VOYAGE",
        description: "Complete your first mission",
        icon: "⚓"
    },
    {
        id: "perfect_mission",
        name: "PERFECT ENGINE",
        description: "Earn 3 stars in any mission",
        icon: "⭐"
    },
    {
        id: "emergency_hero",
        name: "EMERGENCY HERO",
        description: "Successfully stabilize an emergency",
        icon: "🛡"
    },
    {
        id: "campaign_complete",
        name: "MASTER CAPTAIN",
        description: "Complete all three missions",
        icon: "🏆"
    },
    {
        id: "star_collector",
        name: "STAR COLLECTOR",
        description: "Collect all 9 stars",
        icon: "🌟"
    }
];

function unlockAchievement(id) {
    if (saveData.achievements.includes(id)) return;

    saveData.achievements.push(id);
    saveProgress();

    const achievement = achievementList.find(a => a.id === id);

    if (achievement) {
        addFloatingText(
            "ACHIEVEMENT UNLOCKED: " + achievement.name,
            W / 2,
            H * 0.35,
            COLORS.gold
        );

        playSound("success");
    }
}

function drawAchievements() {
    drawBackground();

    glowText("ACHIEVEMENTS", W / 2, 65, Math.min(34, W * 0.06), COLORS.gold);

    text(
        `${saveData.achievements.length} / ${achievementList.length} UNLOCKED`,
        W / 2,
        105,
        16,
        COLORS.cyan,
        "center",
        "Orbitron"
    );

    const cardW = Math.min(500, W - 35);
    const cardH = 65;
    const gap = 12;
    const startX = W / 2 - cardW / 2;
    const totalH = achievementList.length * (cardH + gap);
    const startY = Math.max(130, H / 2 - totalH / 2);

    for (let i = 0; i < achievementList.length; i++) {
        const a = achievementList[i];
        const unlocked = saveData.achievements.includes(a.id);
        const y = startY + i * (cardH + gap);

        roundedRect(
            startX, y, cardW, cardH, 12,
            unlocked ? "rgba(20,55,45,0.9)" : "rgba(8,18,30,0.85)",
            unlocked ? "rgba(100,255,180,0.5)" : "rgba(120,140,160,0.2)"
        );

        text(
            unlocked ? a.icon : "LOCKED",
            startX + 35,
            y + 23,
            unlocked ? 22 : 12,
            unlocked ? COLORS.gold : "#788997",
            "center",
            "Orbitron"
        );

        text(
            a.name,
            startX + 70,
            y + 22,
            16,
            unlocked ? COLORS.green : "#8999a5",
            "left",
            "Orbitron"
        );

        text(
            a.description,
            startX + 70,
            y + 45,
            13,
            "#b5dbe8",
            "left"
        );
    }

    button(W / 2 - 110, H - 55, 220, 42, "BACK TO MENU", COLORS.cyan);
}

// ======================================================
// HOW TO PLAY
// ======================================================

function drawHowToPlay() {
    drawBackground();

    glowText("HOW TO PLAY", W / 2, 75, Math.min(34, W * 0.06), COLORS.cyan);

    const x = W / 2;
    const startY = H / 2 - 150;

    const instructions = [
        ["MISSION", "Restore the ship's engine power."],
        ["OBJECTIVE", "Match Motor A with the target voltage."],
        ["STABILITY", "Keep voltage within 5% of target."],
        ["SURVIVE", "Protect Hull Integrity and Ballast."],
        ["EMERGENCIES", "Align the power and press E to stabilize."],
        ["A / D", "Adjust power using keyboard."],
        ["ARROW KEYS", "Fine-tune the power balance."],
        ["MOUSE", "Drag the slider to adjust power."],
        ["ESC", "Pause or resume the game."]
    ];

    for (let i = 0; i < instructions.length; i++) {
        const y = startY + i * 32;

        text(instructions[i][0], x - 190, y, 15, COLORS.gold, "left", "Orbitron");
        text(instructions[i][1], x - 55, y, 15, "#d7edf5", "left");
    }

    roundedRect(
        W / 2 - 220,
        H - 95,
        440,
        45,
        12,
        "rgba(20,80,100,0.25)",
        "rgba(80,220,255,0.35)"
    );

    text(
        "ALIGN → STABILIZE → SURVIVE → WIN!",
        W / 2,
        H - 72,
        16,
        COLORS.green,
        "center",
        "Orbitron"
    );

    button(W / 2 - 100, H - 42, 200, 32, "BACK TO MENU", COLORS.cyan);
}

// ======================================================
// SETTINGS
// ======================================================

function drawSettings() {
    drawBackground();

    glowText("SETTINGS", W / 2, H / 2 - 120, 36, COLORS.cyan);

    panel(W / 2 - 190, H / 2 - 75, 380, 180, "GAME OPTIONS");

    text("SOUND EFFECTS", W / 2, H / 2 - 25, 19, "#ffffff", "center", "Orbitron");

    button(
        W / 2 - 100,
        H / 2 + 5,
        200,
        45,
        soundOn ? "SOUND ON" : "SOUND OFF",
        soundOn ? COLORS.green : COLORS.red
    );

    text("Keyboard: A / D or Arrow Keys", W / 2, H / 2 + 85, 15, "#b5dbe8");
    text("Emergency: E    |    Pause: ESC", W / 2, H / 2 + 110, 15, "#b5dbe8");

    button(W / 2 - 100, H / 2 + 150, 200, 42, "BACK TO MENU", COLORS.cyan);
}

// ======================================================
// MISSIONS
// ======================================================

const levels = [
    {
        name: "POWER RESTORATION",
        subtitle: "Restore the main engine",
        target: 65,
        time: 75,
        hold: 3,
        events: [22, 48],
        eventNames: ["POWER SURGE", "BALLAST LEAK"],
        difficulty: 1,
        description: "Bring the main engine back online."
    },
    {
        name: "BALLAST CONTROL",
        subtitle: "Balance the ship before sinking",
        target: 72,
        time: 80,
        hold: 4,
        events: [20, 46],
        eventNames: ["BALLAST LEAK", "HULL PRESSURE ALERT"],
        difficulty: 1.35,
        description: "Correct the ballast and stabilize the hull."
    },
    {
        name: "EMERGENCY REACTOR",
        subtitle: "Save the galleon from destruction",
        target: 58,
        time: 90,
        hold: 5,
        events: [18, 42, 65],
        eventNames: [
            "REACTOR FLUCTUATION",
            "POWER SURGE",
            "HULL PRESSURE ALERT"
        ],
        difficulty: 1.8,
        description: "Survive the reactor crisis and save the ship."
    }
];

const COLORS = {
    cyan: "#50e5ff",
    blue: "#168dff",
    gold: "#ffd166",
    red: "#ff5265",
    green: "#63ffb0",
    white: "#ffffff",
    dark: "#061522"
};

// ======================================================
// RESPONSIVE CANVAS
// ======================================================

function resizeCanvas() {
    W = window.innerWidth;
    H = window.innerHeight;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);

    canvas.style.width = W + "px";
    canvas.style.height = H + "px";

    scale = dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    createBackground();
}

window.addEventListener("resize", resizeCanvas);

// ======================================================
// HELPERS
// ======================================================

function random(min, max) {
    return Math.random() * (max - min) + min;
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function roundedRect(x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);

    if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
    }

    if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }
}

function text(str, x, y, size, color = "#fff", align = "center", font = "Rajdhani") {
    ctx.font = `600 ${size}px ${font}, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(str, x, y);
}

function glowText(str, x, y, size, color) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    text(str, x, y, size, color, "center", "Orbitron");
    ctx.restore();
}

function button(x, y, w, h, label, color = COLORS.cyan) {
    const hovered =
        mouse.x >= x && mouse.x <= x + w &&
        mouse.y >= y && mouse.y <= y + h;

    roundedRect(
        x, y, w, h, 10,
        hovered ? "rgba(50,160,190,0.35)" : "rgba(10,35,55,0.9)",
        hovered ? color : "rgba(100,210,240,0.4)"
    );

    ctx.save();
    ctx.shadowColor = hovered ? color : "transparent";
    ctx.shadowBlur = hovered ? 15 : 0;

    text(
        label,
        x + w / 2,
        y + h / 2,
        Math.max(13, Math.min(20, w * 0.09)),
        hovered ? "#ffffff" : color,
        "center",
        "Orbitron"
    );

    ctx.restore();
}

function panel(x, y, w, h, titleText) {
    roundedRect(
        x, y, w, h, 14,
        "rgba(4,18,32,0.78)",
        "rgba(80,220,255,0.2)"
    );

    text(titleText, x + 16, y + 22, 13, COLORS.cyan, "left", "Orbitron");
}

function addFloatingText(message, x, y, color = COLORS.gold) {
    floatingTexts.push({
        message,
        x,
        y,
        color,
        life: 1.5,
        maxLife: 1.5
    });
}

function updateFloatingTexts(dt) {
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const f = floatingTexts[i];

        f.y -= 25 * dt;
        f.life -= dt;

        if (f.life <= 0) floatingTexts.splice(i, 1);
    }
}

function drawFloatingTexts() {
    for (const f of floatingTexts) {
        ctx.save();
        ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
        glowText(f.message, f.x, f.y, 18, f.color);
        ctx.restore();
    }
}

// ======================================================
// BACKGROUND
// ======================================================

function createBackground() {
    particles = [];
    stars = [];
    bubbles = [];

    for (let i = 0; i < 110; i++) {
        particles.push({
            x: random(0, W),
            y: random(0, H),
            r: random(1, 3),
            speed: random(10, 35),
            alpha: random(0.15, 0.65)
        });
    }

    for (let i = 0; i < 45; i++) {
        stars.push({
            x: random(0, W),
            y: random(0, H),
            size: random(1, 2.5),
            alpha: random(0.1, 0.7)
        });
    }

    for (let i = 0; i < 22; i++) {
        bubbles.push({
            x: random(0, W),
            y: random(0, H),
            r: random(2, 8),
            speed: random(15, 50)
        });
    }
}

function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);

    gradient.addColorStop(0, "#092c43");
    gradient.addColorStop(0.45, "#0a2438");
    gradient.addColorStop(1, "#020914");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    const isReactor = level === 2 && screen !== "menu";

    if (level === 1 && screen !== "menu") {
        const pulse = 0.035 + Math.sin(elapsed * 2) * 0.025;
        ctx.fillStyle = `rgba(0,100,130,${pulse})`;
        ctx.fillRect(0, 0, W, H);
    }

    if (isReactor) {
        const pulse = 0.04 + Math.sin(elapsed * 3) * 0.035;
        ctx.fillStyle = `rgba(150,10,25,${pulse})`;
        ctx.fillRect(0, 0, W, H);
    }

    // Light rays
    ctx.save();

    for (let i = 0; i < 6; i++) {
        const rayX = W * (0.08 + i * 0.17);
        const sway = Math.sin(elapsed * 0.35 + i) * 50;

        ctx.globalAlpha = 0.045 + Math.sin(elapsed + i) * 0.015;
        ctx.fillStyle = isReactor ? "#ff5265" : "#6eeaff";

        ctx.beginPath();
        ctx.moveTo(rayX - 35 + sway, 0);
        ctx.lineTo(rayX + 45 + sway, 0);
        ctx.lineTo(rayX + 190 + sway, H);
        ctx.lineTo(rayX - 130 + sway, H);
        ctx.closePath();
        ctx.fill();
    }

    ctx.restore();

    // Ambient glow
    const glow = ctx.createRadialGradient(
        W * 0.5, H * 0.25, 20,
        W * 0.5, H * 0.25, H * 0.7
    );

    glow.addColorStop(0, "rgba(35,130,160,0.16)");
    glow.addColorStop(1, "rgba(0,0,0,0)");

    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Surface shimmer
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = "#8deeff";
    ctx.lineWidth = 1;

    for (let row = 0; row < 5; row++) {
        ctx.beginPath();

        for (let x = 0; x <= W; x += 12) {
            const y = 30 + row * 14 +
                Math.sin(x * 0.012 + elapsed * 1.5 + row) * 5;

            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }

        ctx.stroke();
    }

    ctx.restore();

    // Particles
    for (const p of particles) {
        ctx.fillStyle = `rgba(160,230,255,${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
    }

    // Bubbles
    for (const b of bubbles) {
        ctx.strokeStyle = "rgba(130,220,255,0.25)";
        ctx.lineWidth = 1;

        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "rgba(180,240,255,0.12)";

        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.25, 0, Math.PI * 2);
        ctx.fill();
    }

    drawOceanFloor();

    // Emergency vignette
    if (eventActive) {
        const pulse = 0.1 + Math.sin(elapsed * 8) * 0.07;

        const vignette = ctx.createRadialGradient(
            W / 2, H / 2, H * 0.2,
            W / 2, H / 2, H * 0.8
        );

        vignette.addColorStop(0, "rgba(255,0,0,0)");
        vignette.addColorStop(1, `rgba(255,20,30,${pulse})`);

        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, W, H);
    }

    // Alignment glow
    if (screen === "game" && Math.abs(voltageA - targetVoltage) <= 5) {
        const pulse = 0.035 + Math.sin(elapsed * 4) * 0.025;
        ctx.fillStyle = `rgba(30,255,140,${pulse})`;
        ctx.fillRect(0, 0, W, H);
    }
}

function drawOceanFloor() {
    const floorY = H * 0.87;

    ctx.fillStyle = "#07121b";
    ctx.beginPath();
    ctx.moveTo(0, floorY);

    for (let x = 0; x <= W; x += 30) {
        ctx.lineTo(x, floorY + Math.sin(x * 0.015) * 15);
    }

    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Seaweed
    for (let i = 0; i < 12; i++) {
        const x = i * (W / 12);
        const height = 30 + Math.sin(i * 2) * 20;

        ctx.strokeStyle = "#0c302b";
        ctx.lineWidth = 5;

        ctx.beginPath();
        ctx.moveTo(x, H);

        ctx.quadraticCurveTo(
            x + Math.sin(elapsed + i) * 15,
            H - height * 0.5,
            x + Math.sin(elapsed * 0.7 + i) * 20,
            H - height
        );

        ctx.stroke();
    }
}

function updateBackground(dt) {
    for (const p of particles) {
        p.y -= p.speed * dt;
        p.x += Math.sin(elapsed + p.y * 0.01) * 5 * dt;

        if (level === 2 && screen !== "menu") {
            p.x += random(-15, 15) * dt;
        }

        if (p.y < -10) {
            p.y = H + 10;
            p.x = random(0, W);
        }
    }

    for (const b of bubbles) {
        b.y -= b.speed * dt;
        b.x += Math.sin(elapsed * 2 + b.y) * 12 * dt;

        if (b.y < -20) {
            b.y = H + 20;
            b.x = random(0, W);
        }
    }

    shake = Math.max(0, shake - dt * 25);
    screenFlash = Math.max(0, screenFlash - dt * 2);
    damageFlash = Math.max(0, damageFlash - dt * 3);
    successFlash = Math.max(0, successFlash - dt * 2);

    if (lockedMessageTimer > 0) lockedMessageTimer -= dt;
}

// ======================================================
// AMBIENT SOUND
// ======================================================

function startAmbientSound() {
    if (!soundOn) return;

    try {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }

        if (audioCtx.state === "suspended") audioCtx.resume();

        if (ambientStarted) {
            syncAmbientSound();
            return;
        }

        const bufferSize = audioCtx.sampleRate * 3;
        const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const channel = noiseBuffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            channel[i] = (Math.random() * 2 - 1) * 0.5;
        }

        ambientNoise = audioCtx.createBufferSource();
        ambientNoise.buffer = noiseBuffer;
        ambientNoise.loop = true;

        ambientFilter = audioCtx.createBiquadFilter();
        ambientFilter.type = "lowpass";
        ambientFilter.frequency.value = 350;
        ambientFilter.Q.value = 0.7;

        ambientGain = audioCtx.createGain();
        ambientGain.gain.value = 0;

        ambientNoise.connect(ambientFilter);
        ambientFilter.connect(ambientGain);
        ambientGain.connect(audioCtx.destination);

        ambientNoise.start();

        ambientOsc = audioCtx.createOscillator();
        ambientOsc.type = "sine";
        ambientOsc.frequency.value = 55;

        ambientOscGain = audioCtx.createGain();
        ambientOscGain.gain.value = 0;

        ambientOsc.connect(ambientOscGain);
        ambientOscGain.connect(audioCtx.destination);
        ambientOsc.start();

        ambientStarted = true;
        ambientTimer = random(5, 10);

        syncAmbientSound();
    } catch (e) {
        console.log("Underwater ambience unavailable.");
    }
}

function syncAmbientSound() {
    if (!audioCtx || !ambientStarted) return;

    const now = audioCtx.currentTime;

    if (soundOn) {
        ambientGain.gain.cancelScheduledValues(now);
        ambientGain.gain.setTargetAtTime(0.035, now, 1.2);

        ambientOscGain.gain.cancelScheduledValues(now);
        ambientOscGain.gain.setTargetAtTime(0.012, now, 1.5);
    } else {
        ambientGain.gain.cancelScheduledValues(now);
        ambientGain.gain.setTargetAtTime(0, now, 0.25);

        ambientOscGain.gain.cancelScheduledValues(now);
        ambientOscGain.gain.setTargetAtTime(0, now, 0.25);
    }
}

function playBubbleSound() {
    if (!soundOn || !audioCtx) return;

    try {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(random(180, 380), now);
        osc.frequency.exponentialRampToValueAtTime(random(450, 750), now + 0.12);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.025, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(now);
        osc.stop(now + 0.27);
    } catch (e) {}
}

function playSonarSound() {
    if (!soundOn || !audioCtx) return;

    try {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.7);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.045, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(now);
        osc.stop(now + 1.35);
    } catch (e) {}
}

function updateAmbientSound(dt) {
    if (!soundOn || !ambientStarted) return;

    ambientTimer -= dt;

    if (ambientTimer <= 0) {
        if (Math.random() < 0.72) playBubbleSound();
        else playSonarSound();

        ambientTimer = random(5, 11);
    }
}

// ======================================================
// SOUND EFFECTS
// ======================================================

function playSound(type) {
    if (!soundOn) return;

    try {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }

        if (audioCtx.state === "suspended") audioCtx.resume();

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        const now = audioCtx.currentTime;

        if (type === "success") {
            osc.type = "sine";
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.setValueAtTime(660, now + 0.12);
            osc.frequency.setValueAtTime(880, now + 0.24);

            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

            osc.start(now);
            osc.stop(now + 0.4);

        } else if (type === "warning") {
            osc.type = "square";
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.setValueAtTime(550, now + 0.15);

            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

            osc.start(now);
            osc.stop(now + 0.3);

        } else if (type === "fail") {
            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(240, now);
            osc.frequency.exponentialRampToValueAtTime(70, now + 0.5);

            gain.gain.setValueAtTime(0.13, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

            osc.start(now);
            osc.stop(now + 0.5);

        } else {
            osc.type = "sine";
            osc.frequency.setValueAtTime(500, now);

            gain.gain.setValueAtTime(0.06, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

            osc.start(now);
            osc.stop(now + 0.1);
        }
    } catch (err) {
        console.log("Audio unavailable");
    }
}

// ======================================================
// MENU
// ======================================================

function drawMenu() {
    drawBackground();

    const cx = W / 2;

    // Main branding
    glowText(
        "THE SUNKEN GALLEON",
        cx,
        H * 0.12,
        Math.min(23, W * 0.04),
        COLORS.cyan
    );

    text(
        "GALLEON POTENTIOMETER",
        cx,
        H * 0.205,
        Math.min(70, W * 0.12),
        COLORS.white
    );


    text(
        "CONTROL THE POWER  •  STABILIZE THE SHIP  •  SURVIVE THE DEEP",
        cx,
        H * 0.315,
        Math.min(14, W * 0.023),
        "#b5dbe8"
    );

    // Main buttons
    const mainW = Math.min(280, W * 0.65);

    button(
        cx - mainW / 2,
        H * 0.355,
        mainW,
        50,
        "BEGIN VOYAGE",
        COLORS.cyan
    );

    button(
        cx - mainW / 2,
        H * 0.415,
        mainW,
        43,
        "MISSION SELECT",
        COLORS.gold
    );

    // Decorative ship
    drawWake();
    drawShip();

    // Corner buttons
    button(20, 25, 140, 42, "HOW TO PLAY", COLORS.cyan);
    button(W - 160, 25, 140, 42, "SETTINGS", COLORS.gold);

    button(
        20,
        H - 75,
        160,
        42,
        "ACHIEVEMENTS",
        COLORS.green
    );

    // Campaign progress
    const progressW = Math.min(280, W * 0.6);

    roundedRect(
        cx - progressW / 2,
        H - 77,
        progressW,
        35,
        10,
        "rgba(5,22,38,0.8)",
        "rgba(80,220,255,0.25)"
    );

    text(
        `PROGRESS: ${getTotalStars()} / 9 STARS`,
        cx,
        H - 59,
        15,
        COLORS.green,
        "center",
        "Orbitron"
    );

    text(
        `BEST CAMPAIGN: ${saveData.campaignBest}`,
        cx,
        H - 28,
        13,
        "#91b9c8"
    );

    drawSoundButton();
}

function drawSoundButton() {
    button(
        W - 115,
        80,
        95,
        38,
        soundOn ? "SOUND ON" : "SOUND OFF",
        soundOn ? COLORS.green : COLORS.red
    );
}

// ======================================================
// MISSION SELECT
// ======================================================

function missionCardBounds(index) {
    if (W > 850) {
        const cardW = Math.min(300, (W - 100) / 3);
        const gap = 20;
        const total = cardW * 3 + gap * 2;
        const startX = W / 2 - total / 2;

        return {
            x: startX + index * (cardW + gap),
            y: H / 2 - 115,
            w: cardW,
            h: 280
        };
    }

    const cardW = Math.min(W - 40, 500);
    const cardH = 130;
    const gap = 12;

    return {
        x: W / 2 - cardW / 2,
        y: H / 2 - 210 + index * (cardH + gap),
        w: cardW,
        h: cardH
    };
}

function drawMissionSelect() {
    drawBackground();

    glowText(
        "MISSION SELECT",
        W / 2,
        75,
        Math.min(34, W * 0.06),
        COLORS.cyan
    );

    text(
        "SELECT YOUR DESTINATION",
        W / 2,
        115,
        17,
        "#b5dbe8",
        "center",
        "Orbitron"
    );

    for (let i = 0; i < levels.length; i++) {
        const b = missionCardBounds(i);
        const unlocked = i <= saveData.unlockedLevel;
        const cardColor = unlocked ? COLORS.cyan : "#667785";

        roundedRect(
            b.x, b.y, b.w, b.h, 15,
            unlocked ? "rgba(5,25,42,0.92)" : "rgba(10,15,25,0.88)",
            unlocked ? "rgba(80,220,255,0.55)" : "rgba(100,110,125,0.3)"
        );

        if (unlocked) {
            ctx.save();
            ctx.shadowColor = COLORS.cyan;
            ctx.shadowBlur = 12;
            ctx.strokeStyle = "rgba(80,220,255,0.25)";
            ctx.strokeRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8);
            ctx.restore();
        }

        const compact = W <= 850;

        text(
            `MISSION ${i + 1}`,
            b.x + b.w / 2,
            b.y + (compact ? 23 : 34),
            14,
            cardColor,
            "center",
            "Orbitron"
        );

        text(
            levels[i].name,
            b.x + b.w / 2,
            b.y + (compact ? 48 : 75),
            Math.min(19, b.w * 0.075),
            unlocked ? "#ffffff" : "#7b8c98",
            "center",
            "Orbitron"
        );

        if (compact) {
            text(levels[i].subtitle, b.x + b.w / 2, b.y + 68, 13, "#b5dbe8");

           drawStars(
    saveData.played[i] ? saveData.stars[i] : 0,
    b.x + b.w / 2,
    b.y + 92,
    12,
    saveData.played[i]
);

if (saveData.played[i]) {
    text(
        `BEST: ${saveData.bestScores[i]}`,
        b.x + b.w / 2,
        b.y + 113,
        12,
        COLORS.gold
    );
}
        } else {
            text(levels[i].subtitle, b.x + b.w / 2, b.y + 105, 15, "#b5dbe8");

            drawStars(
    saveData.played[i] ? saveData.stars[i] : 0,
    b.x + b.w / 2,
    b.y + 145,
    19,
    saveData.played[i]
);

if (saveData.played[i]) {
    text(
        `BEST SCORE: ${saveData.bestScores[i]}`,
        b.x + b.w / 2,
        b.y + 180,
        15,
        COLORS.gold
    );
}
            text(
                `TARGET: ${levels[i].target}%`,
                b.x + b.w / 2,
                b.y + 205,
                14,
                COLORS.green
            );
        }

        const btnY = compact ? b.y + b.h - 34 : b.y + b.h - 55;
        const btnH = compact ? 28 : 42;
        const btnW = compact ? Math.min(140, b.w - 25) : b.w - 40;

        button(
            b.x + b.w / 2 - btnW / 2,
            btnY,
            btnW,
            btnH,
            unlocked ? "PLAY MISSION" : "LOCKED",
            unlocked ? COLORS.green : COLORS.red
        );

        if (!unlocked) {
            text(
                `COMPLETE MISSION ${i} TO UNLOCK`,
                b.x + b.w / 2,
                b.y + b.h - (compact ? 50 : 30),
                compact ? 10 : 12,
                COLORS.red
            );
        }
    }

    text(`TOTAL STARS: ${getTotalStars()} / 9`, W / 2, H - 65, 17, COLORS.gold, "center", "Orbitron");

    button(W / 2 - 100, H - 42, 200, 32, "BACK TO MENU", COLORS.cyan);

    if (lockedMessageTimer > 0) {
        glowText(lockedMessage, W / 2, H - 95, 17, COLORS.red);
    }

    drawSoundButton();
}

// ======================================================
// CAMPAIGN
// ======================================================

function startCampaign() {
    // Reset campaign unlocks for a fresh playthrough
    saveData.unlockedLevel = 0;
    saveData.played = [false, false, false];
    saveProgress();

    level = 0;
    totalScore = 0;
    missionScores = [];

    startLevel();
}

function playSelectedMission(index) {
    if (index > saveData.unlockedLevel) {
        lockedMessage = "MISSION LOCKED! COMPLETE PREVIOUS MISSIONS.";
        lockedMessageTimer = 2.5;
        playSound("warning");
        return;
    }

    level = index;
    totalScore = 0;
    missionScores = [];

    startLevel();
    playSound("click");
}

function startLevel() {
    const data = levels[level];

    screen = "game";

    voltageA = 50;
    voltageB = 50;

    targetVoltage = data.target;

    stability = 0;
    stabilityRequired = data.hold;

    danger = 0;
    hull = 100;
    timer = data.time;

    eventActive = false;
    eventTimer = 0;
    eventCooldown = 0;
    eventIndex = 0;
    eventMessage = "";
    eventBonus = 0;

    score = 0;
    shake = 0;
    dragging = false;

    missionStartTime = elapsed;
    alignmentTime = 0;
    perfectTime = 0;

    floatingTexts = [];
    successFlash = 0;
    damageFlash = 0;
    screenFlash = 0;

    confetti = [];
}

// ======================================================
// HUD
// ======================================================

function drawHUD() {
    const margin = 22;

    roundedRect(
        margin, margin, W - margin * 2, 65, 12,
        "rgba(3,17,29,0.82)",
        "rgba(70,210,255,0.25)"
    );

    text(`MISSION ${level + 1}`, margin + 20, margin + 24, 15, COLORS.cyan, "left", "Orbitron");

    text(
        levels[level].name,
        W / 2,
        margin + 24,
        Math.min(20, W * 0.03),
        "#ffffff",
        "center",
        "Orbitron"
    );

    text(
        `SCORE ${totalScore + score}`,
        W - margin - 120,
        margin + 24,
        16,
        COLORS.gold,
        "right",
        "Orbitron"
    );

    button(W - margin - 75, margin + 36, 75, 28, "PAUSE", COLORS.gold);

    const meterW = Math.min(220, W * 0.26);
    const meterH = 170;
    const meterY = H * 0.20;

    drawMotorMeter(
        W / 2 - meterW - 18,
        meterY,
        meterW,
        meterH,
        "MOTOR A",
        voltageA,
        targetVoltage,
        COLORS.cyan
    );

    drawMotorMeter(
        W / 2 + 18,
        meterY,
        meterW,
        meterH,
        "MOTOR B",
        voltageB,
        100 - targetVoltage,
        COLORS.gold
    );

    drawSlider();
    drawStability();
    drawStatus();
    drawHull();
    drawDanger();
    drawTimer();
    drawEmergency();
    drawSoundButton();
    drawFloatingTexts();
}

function drawMotorMeter(x, y, w, h, titleText, value, target, color) {
    panel(x, y, w, h, titleText);

    const cx = x + w / 2;
    const cy = y + 94;
    const radius = Math.min(50, w * 0.28);

    ctx.lineWidth = 10;
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI * 0.75, Math.PI * 2.25);
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(
        cx, cy, radius,
        Math.PI * 0.75,
        Math.PI * 0.75 + (Math.PI * 1.5) * value / 100
    );

    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;

    text(`${Math.round(value)}%`, cx, cy, 28, "#ffffff", "center", "Orbitron");

    text(`TARGET ${target}%`, cx, y + h - 25, 14, color);
}

function drawSlider() {
    const w = Math.min(440, W * 0.65);
    const x = W / 2 - w / 2;
    const y = H * 0.57;

    panel(x - 22, y - 35, w + 44, 110, "POWER BALANCE");

    const trackY = y + 20;

    roundedRect(x, trackY - 7, w, 14, 7, "rgba(255,255,255,0.12)");

    const gradient = ctx.createLinearGradient(x, 0, x + w, 0);
    gradient.addColorStop(0, "#ffd166");
    gradient.addColorStop(0.5, "#50e5ff");
    gradient.addColorStop(1, "#ff5265");

    roundedRect(x, trackY - 5, w, 10, 5, gradient);

    const targetX = x + w * targetVoltage / 100;

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);

    ctx.beginPath();
    ctx.moveTo(targetX, trackY - 22);
    ctx.lineTo(targetX, trackY + 25);
    ctx.stroke();

    ctx.setLineDash([]);

    const knobX = x + w * voltageA / 100;

    ctx.beginPath();
    ctx.arc(knobX, trackY, 17, 0, Math.PI * 2);

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = COLORS.cyan;
    ctx.shadowBlur = 18;
    ctx.fill();

    ctx.shadowBlur = 0;

    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 4;
    ctx.stroke();

    text("0%", x, trackY + 36, 14, "#91b9c8");
    text("100%", x + w, trackY + 36, 14, "#91b9c8", "right");

    text(`POWER: ${Math.round(voltageA)}%`, W / 2, y - 3, 18, COLORS.cyan, "center", "Orbitron");
}

function drawStability() {
    const w = Math.min(330, W * 0.45);
    const x = W / 2 - w / 2;
    const y = H * 0.72;

    text("ENGINE STABILITY", W / 2, y, 15, "#b5dbe8", "center", "Orbitron");

    roundedRect(x, y + 17, w, 16, 8, "rgba(255,255,255,0.1)");

    const fillW = w * Math.min(1, stability / stabilityRequired);

    if (fillW > 0) {
        roundedRect(
            x, y + 17, fillW, 16, 8,
            stability >= stabilityRequired ? COLORS.green : COLORS.cyan
        );
    }

    text(
        `${stability.toFixed(1)} / ${stabilityRequired.toFixed(1)} SEC`,
        W / 2,
        y + 47,
        14,
        COLORS.white
    );
}

function drawStatus() {
    const diff = Math.abs(voltageA - targetVoltage);

    let status = "ADJUST POWER";
    let color = COLORS.gold;

    if (diff <= 3) {
        status = "PERFECT ALIGNMENT";
        color = COLORS.green;
    } else if (diff <= 8) {
        status = "STABLE";
        color = COLORS.cyan;
    } else if (diff <= 15) {
        status = "WARNING";
        color = COLORS.gold;
    } else {
        status = "CRITICAL IMBALANCE";
        color = COLORS.red;
    }

    glowText(status, W / 2, H * 0.82, 17, color);
}

function drawHull() {
    const w = 180;
    const x = 25;
    const y = H - 85;

    text("HULL INTEGRITY", x, y - 18, 14, "#b5dbe8", "left", "Orbitron");

    roundedRect(x, y, w, 13, 6, "rgba(255,255,255,0.1)");

    const color = hull > 50 ? COLORS.green : hull > 25 ? COLORS.gold : COLORS.red;

    roundedRect(x, y, w * hull / 100, 13, 6, color);

    text(`${Math.round(hull)}%`, x + w + 12, y + 6, 14, color, "left");
}

function drawDanger() {
    const w = 180;
    const x = 25;
    const y = H - 45;

    text("BALLAST DANGER", x, y - 17, 14, "#b5dbe8", "left", "Orbitron");

    roundedRect(x, y, w, 12, 6, "rgba(255,255,255,0.1)");

    const color = danger > 70 ? COLORS.red : danger > 40 ? COLORS.gold : COLORS.green;

    roundedRect(x, y, w * danger / 100, 12, 6, color);
}

function drawTimer() {
    const x = W - 110;
    const y = H - 65;
    const color = timer < 15 ? COLORS.red : COLORS.cyan;

    glowText(`${Math.ceil(timer)}s`, x, y, 28, color);
}

function drawEmergency() {
    if (!eventActive) return;

    const w = Math.min(360, W * 0.8);
    const h = 100;

    const x = W / 2 - w / 2;
    const y = H * 0.86 - h / 2;

    roundedRect(
        x, y, w, h, 12,
        "rgba(70,8,18,0.94)",
        COLORS.red
    );

    glowText(eventMessage, W / 2, y + 23, 17, COLORS.red);
    text(`TIME: ${Math.ceil(eventTimer)}s`, W / 2, y + 48, 16, "#ffffff");

    button(W / 2 - 100, y + 65, 200, 30, "STABILIZE [E]", COLORS.gold);
}

// ======================================================
// GAME LOGIC
// ======================================================

function updateGame(dt) {
    timer -= dt;

    const diff = Math.abs(voltageA - targetVoltage);
    voltageB = 100 - voltageA;

    if (diff <= 8) alignmentTime += dt;
    if (diff <= 3) perfectTime += dt;

    if (diff <= 5) {
        stability += dt;
    } else {
        stability = Math.max(0, stability - dt * 1.5);
    }

    const difficulty = levels[level].difficulty;

    if (diff > 15) {
        danger += dt * 7 * difficulty;
        hull -= dt * 1.5 * difficulty;
    } else if (diff > 8) {
        danger += dt * 2 * difficulty;
    } else {
        danger -= dt * 8;
    }

    danger = clamp(danger, 0, 100);
    hull = clamp(hull, 0, 100);

    if (diff > 20) shake = Math.max(shake, diff * 0.12);

    const data = levels[level];

    if (
        !eventActive &&
        eventIndex < data.events.length &&
        timer <= data.time - data.events[eventIndex] &&
        eventCooldown <= 0
    ) {
        triggerEvent();
    }

    if (eventCooldown > 0) eventCooldown -= dt;

    if (eventActive) {
        eventTimer -= dt;

        if (eventTimer <= 0) failEvent();
    }

    if (hull <= 0 || danger >= 100) {
        screen = "gameover";
        playSound("fail");
        return;
    }

    if (timer <= 0) {
        screen = "gameover";
        playSound("fail");
        return;
    }

    if (stability >= stabilityRequired) completeLevel();
}

function triggerEvent() {
    const data = levels[level];

    eventActive = true;
    eventTimer = level === 2 ? 7 : 9;
    eventMessage = data.eventNames[eventIndex];

    eventIndex++;

    playSound("warning");
    shake = 10;
    screenFlash = 0.6;

    addFloatingText("EMERGENCY!", W / 2, H * 0.7, COLORS.red);
}

function stabilizeEvent() {
    if (!eventActive) return;

    const diff = Math.abs(voltageA - targetVoltage);

    if (diff <= 8) {
        eventActive = false;
        eventCooldown = 5;

        danger = Math.max(0, danger - 25);
        hull = Math.min(100, hull + 10);

        score += 250;
        eventBonus++;

        unlockAchievement("emergency_hero");

        playSound("success");

        shake = 3;
        successFlash = 0.8;

        addFloatingText("+250 EMERGENCY BONUS", W / 2, H * 0.72, COLORS.green);
    } else {
        shake = 8;
        playSound("warning");

        addFloatingText("ALIGN VOLTAGE FIRST!", W / 2, H * 0.72, COLORS.gold);
    }
}

function failEvent() {
    eventActive = false;
    eventCooldown = 6;

    danger += 25;
    hull -= 20;

    shake = 18;
    damageFlash = 1;

    playSound("fail");

    addFloatingText("EMERGENCY FAILED!", W / 2, H * 0.72, COLORS.red);
}

// ======================================================
// SCORE + STARS
// ======================================================

function completeLevel() {
    screen = "levelcomplete";

    const timeBonus = Math.max(0, Math.floor(timer * 10));
    const hullBonus = Math.floor(hull * 5);
    const cleanBonus = danger < 20 ? 300 : 0;
    const alignmentBonus = Math.floor(alignmentTime * 5);
    const perfectBonus = Math.floor(perfectTime * 10);

    score += timeBonus + hullBonus + cleanBonus + alignmentBonus + perfectBonus;

    starsEarned = 1;

    if (hull >= 50 && danger < 65) starsEarned = 2;

    if (
        hull >= 75 &&
        danger < 35 &&
        perfectTime >= stabilityRequired * 0.5
    ) {
        starsEarned = 3;
    }

    totalScore += score;

    missionScores.push({
        mission: level + 1,
        score,
        stars: starsEarned,
        hull: Math.round(hull),
        emergencies: eventBonus
    });

    saveData.stars[level] = Math.max(saveData.stars[level], starsEarned);
    saveData.bestScores[level] = Math.max(saveData.bestScores[level], score);
    saveData.played[level] = true;

    if (level < levels.length - 1) {
        saveData.unlockedLevel = Math.max(saveData.unlockedLevel, level + 1);
    }

    saveProgress();

    unlockAchievement("first_mission");

    if (starsEarned === 3) unlockAchievement("perfect_mission");
    if (level === levels.length - 1) unlockAchievement("campaign_complete");
    if (getTotalStars() >= 9) unlockAchievement("star_collector");

    playSound("success");

    successFlash = 1;
    createConfetti();
}

// ======================================================
// CONFETTI
// ======================================================

function createConfetti() {
    confetti = [];

    for (let i = 0; i < 130; i++) {
        confetti.push({
            x: random(0, W),
            y: random(-H, 0),
            vx: random(-70, 70),
            vy: random(80, 260),
            size: random(3, 8),
            rotation: random(0, Math.PI * 2),
            spin: random(-6, 6),
            color: [
                COLORS.cyan,
                COLORS.gold,
                COLORS.green,
                COLORS.red,
                "#ffffff",
                "#b58cff"
            ][Math.floor(random(0, 6))]
        });
    }
}

function updateConfetti(dt) {
    for (const c of confetti) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rotation += c.spin * dt;
    }

    confetti = confetti.filter(c => c.y < H + 50);
}

function drawConfetti() {
    for (const c of confetti) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rotation);

        ctx.fillStyle = c.color;
        ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size * 1.8);

        ctx.restore();
    }
}

// ======================================================
// STARS
// ======================================================

function drawStars(count, x, y, size, unlocked = true) {
    for (let i = 0; i < 3; i++) {
        const sx = x + (i - 1) * size * 2;
        const earned = i < count;

        const color = unlocked && earned
            ? COLORS.gold
            : "rgba(255,255,255,0.18)";

        drawStar(sx, y, size, color, unlocked && earned);
    }
}

function drawStar(x, y, r, color, glow = true) {
    ctx.save();

    ctx.fillStyle = color;
    ctx.shadowColor = glow ? color : "transparent";
    ctx.shadowBlur = glow ? 15 : 0;

    ctx.beginPath();

    for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + i * Math.PI / 5;
        const radius = i % 2 === 0 ? r : r * 0.45;

        const px = x + Math.cos(angle) * radius;
        const py = y + Math.sin(angle) * radius;

        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
    }

    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

// ======================================================
// GAME DRAWING
// ======================================================

function drawGame() {
    drawBackground();

    drawWake();
    drawShip();
    drawHUD();

    if (damageFlash > 0) {
        ctx.fillStyle = `rgba(255,0,0,${damageFlash * 0.12})`;
        ctx.fillRect(0, 0, W, H);
    }

    if (successFlash > 0) {
        ctx.fillStyle = `rgba(30,255,150,${successFlash * 0.08})`;
        ctx.fillRect(0, 0, W, H);
    }
}

function drawWake() {
    const cx = W * 0.5;
    const cy = screen === "menu" ? H * 0.82 : H * 0.77;

    ctx.save();

    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = "#70dfff";
    ctx.lineWidth = 2;

    for (let i = 0; i < 4; i++) {
        const ripple = (elapsed * 25 + i * 40) % 100;

        ctx.beginPath();

        ctx.ellipse(
            cx,
            cy + 80,
            90 + ripple,
            14 + ripple * 0.1,
            0,
            0,
            Math.PI * 2
        );

        ctx.stroke();
    }

    ctx.restore();
}

function drawShip() {
    const cx = W * 0.5;
    const cy = screen === "menu" ? H * 0.82 : H * 0.77;

    const difference = voltageA - targetVoltage;
    const imbalance = Math.abs(difference);

    const shakeIntensity = Math.min(imbalance * 0.12, 8);

    const shipShakeX = Math.sin(elapsed * 28) * shakeIntensity;
    const shipShakeY = Math.cos(elapsed * 23) * shakeIntensity * 0.5;

    const shipWidth = screen === "menu"
        ? Math.min(W * 0.42, 440)
        : Math.min(W * 0.65, 620);

    const shipHeight = shipWidth * 0.48;

    const bobStrength = level === 0 ? 7 : level === 1 ? 11 : 15;
    const bob = Math.sin(elapsed * 1.7) * bobStrength;

    const tiltAmount = Math.min(imbalance / 100, 0.12);
    const signedTilt = difference > 0 ? tiltAmount : -tiltAmount;

    const stormTilt = level === 2
        ? Math.sin(elapsed * 2.8) * 0.025
        : level === 1
            ? Math.sin(elapsed * 1.8) * 0.015
            : 0;

    const tilt = Math.sin(elapsed * 1.4) * 0.025 + signedTilt + stormTilt;

    ctx.save();

    ctx.translate(cx + shipShakeX, cy + bob + shipShakeY);
    ctx.rotate(tilt);

    if (screen !== "menu" && imbalance <= 5) {
        ctx.shadowColor = COLORS.green;
        ctx.shadowBlur = 25;
    }

    // Shadow
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = "#000";

    ctx.beginPath();
    ctx.ellipse(0, shipHeight * 0.42, shipWidth * 0.55, shipHeight * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Hull
    const hullGradient = ctx.createLinearGradient(0, 0, 0, shipHeight);

    hullGradient.addColorStop(0, "#68462b");
    hullGradient.addColorStop(0.4, "#38291e");
    hullGradient.addColorStop(1, "#120e0a");

    ctx.fillStyle = hullGradient;

    ctx.beginPath();
    ctx.moveTo(-shipWidth * 0.48, 0);
    ctx.lineTo(shipWidth * 0.48, 0);
    ctx.lineTo(shipWidth * 0.36, shipHeight * 0.32);
    ctx.lineTo(shipWidth * 0.20, shipHeight * 0.43);
    ctx.lineTo(-shipWidth * 0.24, shipHeight * 0.43);
    ctx.lineTo(-shipWidth * 0.40, shipHeight * 0.28);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;

    // Hull outline
    ctx.strokeStyle = screen === "menu" ? "#a77b49" : hull > 50 ? "#a77b49" : "#ff655b";
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(-shipWidth * 0.48, 0);
    ctx.lineTo(-shipWidth * 0.40, shipHeight * 0.28);
    ctx.lineTo(-shipWidth * 0.24, shipHeight * 0.43);
    ctx.lineTo(shipWidth * 0.20, shipHeight * 0.43);
    ctx.lineTo(shipWidth * 0.36, shipHeight * 0.32);
    ctx.lineTo(shipWidth * 0.48, 0);
    ctx.stroke();

    // Planks
    ctx.strokeStyle = "rgba(200,145,90,0.35)";
    ctx.lineWidth = 1.5;

    for (let i = 1; i <= 5; i++) {
        const plankY = shipHeight * (i * 0.065);

        ctx.beginPath();
        ctx.moveTo(-shipWidth * 0.43, plankY);
        ctx.lineTo(shipWidth * 0.43, plankY);
        ctx.stroke();
    }

    // Deck
    ctx.fillStyle = "#76512f";

    ctx.beginPath();
    ctx.moveTo(-shipWidth * 0.38, -shipHeight * 0.08);
    ctx.lineTo(shipWidth * 0.38, -shipHeight * 0.08);
    ctx.lineTo(shipWidth * 0.32, shipHeight * 0.08);
    ctx.lineTo(-shipWidth * 0.32, shipHeight * 0.08);
    ctx.closePath();
    ctx.fill();

    // Rail
    ctx.strokeStyle = "#c39a61";
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(-shipWidth * 0.4, -shipHeight * 0.05);
    ctx.lineTo(shipWidth * 0.4, -shipHeight * 0.05);
    ctx.stroke();

    // Masts
    const mastPositions = [
        -shipWidth * 0.20,
        0,
        shipWidth * 0.20
    ];

    for (let i = 0; i < mastPositions.length; i++) {
        const mastX = mastPositions[i];

        const mastHeight = i === 1
            ? shipHeight * 1.45
            : shipHeight * 1.05;

        ctx.fillStyle = "#4b321e";

        ctx.fillRect(mastX - 4, -mastHeight, 8, mastHeight);

        ctx.fillStyle = "#b18a54";
        ctx.fillRect(mastX - 1, -mastHeight, 2, mastHeight);

        // Cross beams
        ctx.fillStyle = "#654323";

        ctx.fillRect(
            mastX - shipWidth * 0.12,
            -mastHeight * 0.65,
            shipWidth * 0.24,
            5
        );

        ctx.fillRect(
            mastX - shipWidth * 0.09,
            -mastHeight * 0.35,
            shipWidth * 0.18,
            4
        );

        // Sails
        const flutterSpeed = level === 2 ? 3 : 1.2;
        const flutterAmount = level === 2 ? 18 : 8;

        const sailWave = Math.sin(elapsed * flutterSpeed + i) * flutterAmount;

        ctx.fillStyle = "rgba(185,205,190,0.65)";

        ctx.beginPath();
        ctx.moveTo(mastX, -mastHeight * 0.95);

        ctx.lineTo(
            mastX + shipWidth * 0.12,
            -mastHeight * 0.65 + sailWave
        );

        ctx.lineTo(mastX + shipWidth * 0.10, -mastHeight * 0.35);
        ctx.lineTo(mastX, -mastHeight * 0.35);

        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = "rgba(220,235,220,0.4)";
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    // Ropes
    ctx.strokeStyle = "rgba(170,190,180,0.45)";
    ctx.lineWidth = 1;

    ctx.beginPath();

    ctx.moveTo(-shipWidth * 0.20, -shipHeight * 1.05);
    ctx.lineTo(-shipWidth * 0.40, -shipHeight * 0.08);

    ctx.moveTo(0, -shipHeight * 1.45);
    ctx.lineTo(shipWidth * 0.38, -shipHeight * 0.08);

    ctx.moveTo(shipWidth * 0.20, -shipHeight * 1.05);
    ctx.lineTo(shipWidth * 0.40, -shipHeight * 0.08);

    ctx.stroke();

    // Windows
    for (let i = -3; i <= 3; i++) {
        const wx = i * shipWidth * 0.10;
        const wy = shipHeight * 0.17;

        ctx.fillStyle = screen !== "menu" && danger > 70 ? "#ff453a" : "#ffb347";
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 12;

        ctx.beginPath();
        ctx.arc(wx, wy, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
    }

    // Bow
    ctx.fillStyle = "#c49a62";

    ctx.beginPath();
    ctx.moveTo(shipWidth * 0.48, 0);
    ctx.lineTo(shipWidth * 0.56, -shipHeight * 0.12);
    ctx.lineTo(shipWidth * 0.48, shipHeight * 0.05);
    ctx.closePath();
    ctx.fill();

    // Damage cracks - disabled in menu
    if (screen !== "menu" && hull < 65) {
        const crackAlpha = clamp((65 - hull) / 65, 0.15, 0.8);

        ctx.save();
        ctx.globalAlpha = crackAlpha;
        ctx.strokeStyle = "#ff625a";
        ctx.lineWidth = 2;

        ctx.beginPath();

        ctx.moveTo(-shipWidth * 0.15, shipHeight * 0.15);
        ctx.lineTo(-shipWidth * 0.10, shipHeight * 0.20);
        ctx.lineTo(-shipWidth * 0.18, shipHeight * 0.28);
        ctx.lineTo(-shipWidth * 0.12, shipHeight * 0.34);

        ctx.moveTo(shipWidth * 0.12, shipHeight * 0.17);
        ctx.lineTo(shipWidth * 0.18, shipHeight * 0.23);
        ctx.lineTo(shipWidth * 0.13, shipHeight * 0.30);

        ctx.stroke();
        ctx.restore();
    }

    // Sparks - disabled in menu
    if (screen !== "menu" && danger > 55) {
        for (let i = 0; i < 5; i++) {
            const sparkX = random(-shipWidth * 0.3, shipWidth * 0.3);
            const sparkY = random(0, shipHeight * 0.25);

            ctx.fillStyle = Math.random() > 0.5 ? "#ff9d43" : "#ff4d32";

            ctx.beginPath();
            ctx.arc(sparkX, sparkY, random(1, 3), 0, Math.PI * 2);
            ctx.fill();
        }
    }

    ctx.restore();
}

// ======================================================
// PAUSE
// ======================================================

function drawPause() {
    drawGame();

    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(0, 0, W, H);

    glowText("PAUSED", W / 2, H / 2 - 70, 42, COLORS.gold);

    button(W / 2 - 110, H / 2 - 15, 220, 52, "RESUME", COLORS.green);
    button(W / 2 - 110, H / 2 + 55, 220, 52, "RESTART LEVEL", COLORS.cyan);
    button(W / 2 - 110, H / 2 + 125, 220, 52, "MAIN MENU", COLORS.red);
}

// ======================================================
// MISSION COMPLETE
// ======================================================

function drawLevelComplete() {
    drawBackground();
    drawConfetti();

    const cx = W / 2;
    const cy = H / 2;

    glowText("MISSION COMPLETE", cx, cy - 140, 34, COLORS.green);

    text(levels[level].name, cx, cy - 95, 20, COLORS.cyan, "center", "Orbitron");

    drawStars(starsEarned, cx, cy - 55, 24);

    text(`SCORE: ${score}`, cx, cy - 10, 25, COLORS.gold, "center", "Orbitron");
    text(`HULL: ${Math.round(hull)}%`, cx, cy + 30, 18, "#ffffff");
    text(`EMERGENCIES SAVED: ${eventBonus}`, cx, cy + 62, 17, COLORS.green);
    text(`TIME BONUS: ${Math.max(0, Math.floor(timer * 10))}`, cx, cy + 90, 15, "#b5dbe8");

    if (level < levels.length - 1) {
        button(cx - 120, cy + 130, 240, 55, "NEXT MISSION", COLORS.cyan);
    } else {
        button(cx - 120, cy + 130, 240, 55, "CAMPAIGN RESULTS", COLORS.gold);
    }

    button(cx - 100, cy + 195, 200, 38, "MISSION SELECT", COLORS.green);
}

// ======================================================
// CAMPAIGN RESULTS
// ======================================================

function drawResults() {
    drawBackground();

    const cx = W / 2;
    const cy = H / 2;

    glowText("CAMPAIGN RESULTS", cx, cy - 155, 34, COLORS.gold);

    text("YOUR VOYAGE SUMMARY", cx, cy - 115, 18, COLORS.cyan, "center", "Orbitron");

    for (let i = 0; i < levels.length; i++) {
        const rowY = cy - 65 + i * 55;

        text(`MISSION ${i + 1}`, cx - 180, rowY, 15, COLORS.cyan, "left", "Orbitron");
        text(levels[i].name, cx - 80, rowY, 13, "#ffffff", "left");

        drawStars(saveData.stars[i], cx + 90, rowY, 13);

        text(`${saveData.bestScores[i]} PTS`, cx + 180, rowY, 13, COLORS.gold, "right");
    }

    text(`TOTAL STARS: ${getTotalStars()} / 9`, cx, cy + 110, 22, COLORS.gold, "center", "Orbitron");
    text(`CAMPAIGN SCORE: ${totalScore}`, cx, cy + 145, 20, COLORS.green, "center", "Orbitron");
    text(`PERSONAL BEST: ${saveData.campaignBest}`, cx, cy + 175, 15, "#b5dbe8");

    button(cx - 155, cy + 215, 310, 48, "FINAL CELEBRATION", COLORS.green);
    button(cx - 115, cy + 270, 230, 42, "MISSION SELECT", COLORS.cyan);
}

// ======================================================
// VICTORY
// ======================================================

function drawVictory() {
    drawBackground();
    drawConfetti();

    glowText(
        "THE GALLEON IS SAVED!",
        W / 2,
        H / 2 - 120,
        Math.min(38, W * 0.055),
        COLORS.green
    );

    text("ALL MISSIONS COMPLETED", W / 2, H / 2 - 65, 22, COLORS.cyan, "center", "Orbitron");

    drawStars(getTotalStars(), W / 2, H / 2 - 20, 18);

    text(`FINAL SCORE: ${totalScore}`, W / 2, H / 2 + 25, 30, COLORS.gold, "center", "Orbitron");

    text("YOU MASTERED THE POTENTIOMETER!", W / 2, H / 2 + 70, 18, "#ffffff");

    button(W / 2 - 115, H / 2 + 115, 230, 55, "PLAY AGAIN", COLORS.cyan);
    button(W / 2 - 115, H / 2 + 180, 230, 42, "MISSION SELECT", COLORS.gold);
}

// ======================================================
// GAME OVER
// ======================================================

function drawGameOver() {
    drawBackground();

    glowText("MISSION FAILED", W / 2, H / 2 - 100, 40, COLORS.red);

    let reason = "TIME EXPIRED";

    if (hull <= 0) reason = "HULL DESTROYED";
    else if (danger >= 100) reason = "BALLAST CRITICAL";

    text(reason, W / 2, H / 2 - 45, 22, COLORS.gold, "center", "Orbitron");

    text(`SCORE: ${totalScore + score}`, W / 2, H / 2 + 10, 25, "#ffffff", "center", "Orbitron");

    button(W / 2 - 115, H / 2 + 75, 230, 55, "RETRY MISSION", COLORS.cyan);
    button(W / 2 - 115, H / 2 + 145, 230, 55, "MAIN MENU", COLORS.red);
}

// ======================================================
// INPUT
// ======================================================

function getMousePosition(e) {
    const rect = canvas.getBoundingClientRect();

    return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
    };
}

function sliderBounds() {
    const w = Math.min(440, W * 0.65);

    return {
        x: W / 2 - w / 2,
        y: H * 0.57 + 20,
        w
    };
}

function updateSliderFromMouse() {
    const bounds = sliderBounds();
    const value = (mouse.x - bounds.x) / bounds.w;

    voltageA = clamp(value * 100, 0, 100);
    voltageB = 100 - voltageA;
}

canvas.addEventListener("pointermove", (e) => {
    mouse = getMousePosition(e);

    if (dragging && screen === "game") {
        updateSliderFromMouse();
    }
});

canvas.addEventListener("pointerdown", (e) => {
    mouse = getMousePosition(e);

    // Audio starts after first interaction
    if (soundOn) startAmbientSound();

    if (screen === "game") {
        const bounds = sliderBounds();

        if (
            mouse.x >= bounds.x - 20 &&
            mouse.x <= bounds.x + bounds.w + 20 &&
            mouse.y >= bounds.y - 30 &&
            mouse.y <= bounds.y + 40
        ) {
            dragging = true;
            updateSliderFromMouse();

            canvas.setPointerCapture?.(e.pointerId);
        }
    }
});

canvas.addEventListener("pointerup", () => {
    dragging = false;
});

canvas.addEventListener("pointercancel", () => {
    dragging = false;
});

canvas.addEventListener("click", handleClick);

// ======================================================
// CLICK HANDLER
// ======================================================

function inside(x, y, w, h) {
    return mouse.x >= x && mouse.x <= x + w &&
        mouse.y >= y && mouse.y <= y + h;
}

function handleClick() {
    const cx = W / 2;
    const cy = H / 2;

    if (soundOn) startAmbientSound();

    // Sound button
    if (
        mouse.x > W - 125 &&
        mouse.x < W - 15 &&
        mouse.y > 75 &&
        mouse.y < 125
    ) {
        soundOn = !soundOn;
        saveData.soundOn = soundOn;
        saveProgress();

        if (soundOn) {
            startAmbientSound();
            syncAmbientSound();
            playSound("click");
        } else {
            syncAmbientSound();
        }

        return;
    }

    // MENU
    if (screen === "menu") {
        const mainW = Math.min(280, W * 0.65);

        if (inside(cx - mainW / 2, H * 0.355, mainW, 50)) {
            startCampaign();
            playSound("click");
            return;
        }

        if (inside(cx - mainW / 2, H * 0.415, mainW, 43)) {
            screen = "missions";
            playSound("click");
            return;
        }

        if (inside(20, 25, 140, 42)) {
            screen = "howto";
            playSound("click");
            return;
        }

        if (inside(W - 160, 25, 140, 42)) {
            screen = "settings";
            playSound("click");
            return;
        }

        if (inside(20, H - 75, 160, 42)) {
            screen = "achievements";
            playSound("click");
            return;
        }

        return;
    }

    // HOW TO PLAY
    if (screen === "howto") {
        if (inside(cx - 100, H - 42, 200, 32)) {
            screen = "menu";
            playSound("click");
        }

        return;
    }

    // SETTINGS
    if (screen === "settings") {
        if (inside(cx - 100, cy + 5, 200, 45)) {
            soundOn = !soundOn;
            saveData.soundOn = soundOn;
            saveProgress();

            if (soundOn) {
                startAmbientSound();
                syncAmbientSound();
                playSound("click");
            } else {
                syncAmbientSound();
            }

            return;
        }

        if (inside(cx - 100, cy + 150, 200, 42)) {
            screen = "menu";
            playSound("click");
        }

        return;
    }

    // ACHIEVEMENTS
    if (screen === "achievements") {
        if (inside(cx - 110, H - 55, 220, 42)) {
            screen = "menu";
            playSound("click");
        }

        return;
    }

    // MISSION SELECT
    if (screen === "missions") {
        if (inside(cx - 100, H - 42, 200, 32)) {
            screen = "menu";
            playSound("click");
            return;
        }

        for (let i = 0; i < levels.length; i++) {
            const b = missionCardBounds(i);
            const compact = W <= 850;

            const btnY = compact ? b.y + b.h - 34 : b.y + b.h - 55;
            const btnH = compact ? 28 : 42;
            const btnW = compact ? Math.min(140, b.w - 25) : b.w - 40;
            const btnX = b.x + b.w / 2 - btnW / 2;

            if (inside(btnX, btnY, btnW, btnH)) {
                playSelectedMission(i);
                return;
            }
        }

        return;
    }

    // GAME
    if (screen === "game") {
        if (mouse.x > W - 110 && mouse.y > 45 && mouse.y < 95) {
            screen = "paused";
            pausedFrom = "game";
            playSound("click");
            return;
        }

        if (eventActive) {
            const buttonX = cx - 100;
            const buttonY = H * 0.86 + 15;

            if (inside(buttonX, buttonY, 200, 30)) {
                stabilizeEvent();
            }
        }

        return;
    }

    // PAUSE
    if (screen === "paused") {
        if (inside(cx - 110, cy - 15, 220, 52)) {
            screen = "game";
            playSound("click");
        } else if (inside(cx - 110, cy + 55, 220, 52)) {
            startLevel();
            playSound("click");
        } else if (inside(cx - 110, cy + 125, 220, 52)) {
            screen = "menu";
            playSound("click");
        }

        return;
    }

    // LEVEL COMPLETE
    if (screen === "levelcomplete") {
        if (inside(cx - 120, cy + 130, 240, 55)) {
            if (level < levels.length - 1) {
                level++;
                startLevel();
            } else {
                screen = "results";

                saveData.campaignBest = Math.max(saveData.campaignBest, totalScore);
                campaignBest = saveData.campaignBest;

                saveProgress();
            }

            playSound("click");
            return;
        }

        if (inside(cx - 100, cy + 195, 200, 38)) {
            screen = "missions";
            playSound("click");
        }

        return;
    }

        // RESULTS
    if (screen === "results") {
        if (inside(cx - 155, cy + 215, 310, 48)) {
            screen = "victory";
            createConfetti();
            playSound("success");
        } else if (inside(cx - 115, cy + 270, 230, 42)) {
            saveData.unlockedLevel = 0;
            saveProgress();

            screen = "missions";
            playSound("click");
        }

        return;
    }

    // VICTORY
    if (screen === "victory") {
        if (inside(cx - 115, cy + 115, 230, 55)) {
            startCampaign();
            playSound("click");
        } else if (inside(cx - 115, cy + 180, 230, 42)) {
            saveData.unlockedLevel = 0;
            saveProgress();

            screen = "missions";
            playSound("click");
        }

        return;
    }

    // GAME OVER
    if (screen === "gameover") {
        if (inside(cx - 115, cy + 75, 230, 55)) {
            startLevel();
            playSound("click");
        } else if (inside(cx - 115, cy + 145, 230, 55)) {
            screen = "menu";
            playSound("click");
        }
    }
}

// ======================================================
// KEYBOARD
// ======================================================

window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();

   if (
    key === "arrowleft" ||
    key === "arrowright" ||
    key === "arrowup" ||
    key === "arrowdown" ||
    key === " "
) {
    e.preventDefault();
}

    if (soundOn) startAmbientSound();

    if (screen === "menu") {
        if (key === "enter") startCampaign();
        if (key === "m") screen = "missions";
        if (key === "h") screen = "howto";
        if (key === "s") screen = "settings";
        if (key === "a") screen = "achievements";

        return;
    }

    if (screen === "missions") {
        if (key === "escape") screen = "menu";

        if (key >= "1" && key <= "3") {
            playSelectedMission(Number(key) - 1);
        }

        return;
    }
    if (key === "p" && screen === "game") {
    togglePause();
    return;
}

    if (
        screen === "howto" ||
        screen === "settings" ||
        screen === "achievements"
    ) {
        if (key === "escape") {
            screen = "menu";
            playSound("click");
        }

        return;
    }

    if (screen === "game") {
        if (key === "a" || key === "arrowleft") {
            voltageA = Math.max(0, voltageA - (e.shiftKey ? 5 : 1));
        }

        if (key === "d" || key === "arrowright") {
            voltageA = Math.min(100, voltageA + (e.shiftKey ? 5 : 1));
        }

        voltageB = 100 - voltageA;

        if (key === "e") stabilizeEvent();

        if (key === "escape") {
            screen = "paused";
            playSound("click");
        }

        return;
    }

    if (screen === "paused") {
        if (key === "escape" || key === "enter") screen = "game";
        return;
    }

    if (screen === "gameover") {
        if (key === "r") startLevel();
        if (key === "escape") screen = "menu";
    }

    if (screen === "levelcomplete" && key === "enter") {
        if (level < levels.length - 1) {
            level++;
            startLevel();
        } else {
            screen = "results";

            saveData.campaignBest = Math.max(saveData.campaignBest, totalScore);
            campaignBest = saveData.campaignBest;

            saveProgress();
        }
    }

    if (screen === "results" && key === "enter") {
        screen = "victory";
        createConfetti();
    }

    if (screen === "victory" && key === "enter") {
        startCampaign();
    }
});

// ======================================================
// MAIN LOOP
// ======================================================

function update(dt) {
    elapsed += dt;
    waveOffset += dt;

    updateBackground(dt);
    updateAmbientSound(dt);
    transitionAlpha = Math.max(0, transitionAlpha - dt * 2.8);
    if (screen === "game") {
        updateGame(dt);
        updateFloatingTexts(dt);
    }

    if (
        screen === "levelcomplete" ||
        screen === "victory" ||
        screen === "results"
    ) {
        updateConfetti(dt);
    }
}

function draw() {
    if (screen === "menu") {
        drawMenu();
    } else if (screen === "missions") {
        drawMissionSelect();
    } else if (screen === "howto") {
        drawHowToPlay();
    } else if (screen === "settings") {
        drawSettings();
    } else if (screen === "achievements") {
        drawAchievements();
    } else if (screen === "game") {
        drawGame();
    } else if (screen === "paused") {
        drawPause();
    } else if (screen === "levelcomplete") {
        drawLevelComplete();
    } else if (screen === "results") {
        drawResults();
    } else if (screen === "victory") {
        drawVictory();
    } else if (screen === "gameover") {
        drawGameOver();
    }
}

function loop(timestamp) {
    const dt = Math.min(
        (timestamp - lastTime) / 1000 || 0,
        0.05
    );

    lastTime = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(loop);
}

// ======================================================
// INITIALIZE
// ======================================================

loadSave();
resizeCanvas();

screen = "menu";

requestAnimationFrame(loop);