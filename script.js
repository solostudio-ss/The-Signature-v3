const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const startScreen = document.getElementById('start-screen');
const uiOverlay = document.getElementById('ui-overlay');
const scoreEl = document.getElementById('score');
const stabilityFill = document.getElementById('stability-fill');
const levelEl = document.getElementById('level-num');
const targetEl = document.getElementById('target-score');

canvas.width = 800;
canvas.height = 600;

// --- AUDIO ENGINE ---
const AudioEngine = {
    ctx: null,
    init() { if(!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); },
    playTone(freq, type, duration, vol) {
        this.init();
        if(this.ctx.state === 'suspended') this.ctx.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
        osc.connect(gain); gain.connect(this.ctx.destination);
        osc.start(); osc.stop(this.ctx.currentTime + duration);
    },
    collect() { this.playTone(400 + (state.level * 50), 'triangle', 0.1, 0.1); },
    levelUp() { [523, 659, 783, 1046].forEach((f, i) => setTimeout(() => this.playTone(f, 'square', 0.4, 0.05), i * 100)); },
    death() { this.playTone(100, 'sawtooth', 0.8, 0.15); }
};

// --- LOGICA DE JUEGO ---
let state = {
    active: false,
    score: 0,
    stability: 100,
    level: 1,
    nodes: [],
    mouse: { x: 0, y: 0 }
};

function getLevelConfig(lvl) {
    return {
        target: lvl * 100,
        speed: 1.2 + (lvl * 0.7),
        decay: 0.07 + (lvl * 0.06),
        count: 10 + lvl,
        color: `hsl(${45 - (lvl * 4)}, 80%, 60%)`
    };
}

class Node {
    constructor(cfg) {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.max(3, 8 - state.level);
        this.vx = (Math.random() - 0.5) * cfg.speed;
        this.vy = (Math.random() - 0.5) * cfg.speed;
        this.color = cfg.color;
    }
    update() {
        this.x += this.vx; this.y += this.vy;
        if(this.x < 0 || this.x > canvas.width) this.vx *= -1;
        if(this.y < 0 || this.y > canvas.height) this.vy *= -1;
    }
    draw() {
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 10; ctx.shadowColor = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.shadowBlur = 0;
    }
}

function initLevel(lvl) {
    state.level = lvl;
    const cfg = getLevelConfig(lvl);
    state.nodes = Array.from({ length: cfg.count }, () => new Node(cfg));
    levelEl.innerText = lvl.toString().padStart(2, '0');
    targetEl.innerText = cfg.target;
    if(lvl > 1) AudioEngine.levelUp();
}

function animate() {
    if(!state.active) return;
    ctx.fillStyle = 'rgba(26, 21, 14, 0.25)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cfg = getLevelConfig(state.level);
    state.nodes.forEach((n, i) => {
        n.update(); n.draw();
        const d = Math.hypot(state.mouse.x - n.x, state.mouse.y - n.y);
        if(d < 85) {
            ctx.strokeStyle = cfg.color;
            ctx.beginPath(); ctx.moveTo(state.mouse.x, state.mouse.y); ctx.lineTo(n.x, n.y); ctx.stroke();
            if(d < 10) {
                state.score += 15;
                state.stability = Math.min(100, state.stability + 6);
                state.nodes[i] = new Node(cfg);
                scoreEl.innerText = state.score.toString().padStart(3, '0');
                AudioEngine.collect();
                if(state.score >= cfg.target) {
                    if(state.level < 10) initLevel(state.level + 1);
                    else endGame("NÚCLEO MAESTRO", "Has alcanzado la firma definitiva.", true);
                }
            }
        }
    });

    state.stability -= cfg.decay;
    stabilityFill.style.width = state.stability + '%';
    if(state.stability <= 0) endGame("COLAPSO CRÍTICO", "Estabilidad perdida en Nivel " + state.level, false);
    requestAnimationFrame(animate);
}

// --- LEADERBOARD ---
function saveAndShowLeaderboard(finalScore) {
    let scores = JSON.parse(localStorage.getItem('solo_scores')) || [];
    scores.push({ score: finalScore, date: new Date().toLocaleDateString() });
    scores.sort((a, b) => b.score - a.score);
    scores = scores.slice(0, 5);
    localStorage.setItem('solo_scores', JSON.stringify(scores));

    const list = document.getElementById('leaderboard-list');
    list.innerHTML = scores.map((s, i) => `
        <li class="leaderboard-entry">
            <span><span class="entry-rank">#${i+1}</span> ${s.date}</span>
            <span>${s.score}</span>
        </li>`).join('');
}

function endGame(title, desc, win) {
    state.active = false;
    AudioEngine.death();
    saveAndShowLeaderboard(state.score);
    document.getElementById('msg-title').innerText = title;
    document.getElementById('msg-desc').innerText = desc;
    document.getElementById('overlay-msg').classList.remove('hidden');
}

function resetGame() { location.reload(); }

document.getElementById('begin-button').addEventListener('click', () => {
    AudioEngine.init();
    startScreen.classList.add('hidden');
    uiOverlay.classList.remove('hidden');
    state.active = true;
    initLevel(1);
    animate();
});

canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    state.mouse.x = e.clientX - r.left;
    state.mouse.y = e.clientY - r.top;
});