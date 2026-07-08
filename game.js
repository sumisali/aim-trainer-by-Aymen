class AimTrainer {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        
        this.screens = {
            menu: document.getElementById('menu-screen'),
            game: document.getElementById('game-screen'),
            results: document.getElementById('results-screen')
        };
        
        this.state = {
            mode: 'gridshot',
            duration: 30,
            sensitivity: 10,
            targetSize: 'medium',
            targetSpeed: 'medium',
            isPlaying: false,
            timeLeft: 30,
            score: 0,
            hits: 0,
            misses: 0,
            streak: 0,
            bestStreak: 0,
            targets: [],
            reactionTimes: [],
            lastTargetTime: 0
        };
        
        this.controller = {
            connected: false,
            index: -1,
            leftStick: { x: 0, y: 0 },
            rightStick: { x: 0, y: 0 },
            triggers: { left: 0, right: 0 },
            buttons: {},
            prevButtons: {}
        };
        
        this.crosshair = { x: 0, y: 0 };
        this.mousePos = { x: 0, y: 0 };
        this.isControllerMode = false;
        
        this.init();
    }
    
    init() {
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
        
        this.setupEventListeners();
        this.setupController();
        this.selectMode('gridshot');
        this.gameLoop();
    }
    
    resizeCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }
    
    setupEventListeners() {
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.selectMode(btn.dataset.mode);
            });
        });
        
        document.getElementById('sensitivity').addEventListener('input', (e) => {
            this.state.sensitivity = parseInt(e.target.value);
            document.getElementById('sens-value').textContent = e.target.value;
        });
        
        document.getElementById('duration').addEventListener('change', (e) => {
            this.state.duration = parseInt(e.target.value);
        });
        
        document.getElementById('target-size').addEventListener('change', (e) => {
            this.state.targetSize = e.target.value;
        });
        
        document.getElementById('target-speed').addEventListener('change', (e) => {
            this.state.targetSpeed = e.target.value;
        });
        
        document.getElementById('start-btn').addEventListener('click', () => {
            this.startGame();
        });
        
        document.getElementById('retry-btn').addEventListener('click', () => {
            this.startGame();
        });
        
        document.getElementById('menu-btn').addEventListener('click', () => {
            this.showScreen('menu');
        });
        
        this.canvas.addEventListener('mousemove', (e) => {
            if (!this.isControllerMode) {
                this.mousePos.x = e.clientX;
                this.mousePos.y = e.clientY;
                this.crosshair.x = e.clientX;
                this.crosshair.y = e.clientY;
                this.updateCrosshair();
            }
        });
        
        this.canvas.addEventListener('click', (e) => {
            if (!this.isControllerMode && this.state.isPlaying) {
                this.shoot(e.clientX, e.clientY);
            }
        });
    }
    
    setupController() {
        window.addEventListener('gamepadconnected', (e) => {
            this.controller.connected = true;
            this.controller.index = e.gamepad.index;
            this.updateControllerStatus(true);
        });
        
        window.addEventListener('gamepaddisconnected', () => {
            this.controller.connected = false;
            this.controller.index = -1;
            this.updateControllerStatus(false);
        });
    }
    
    updateControllerStatus(connected) {
        const statusEl = document.getElementById('controller-status');
        const statusText = document.getElementById('status-text');
        const statusIcon = document.getElementById('status-icon');
        
        if (connected) {
            statusEl.classList.add('connected');
            statusText.textContent = 'Controller connected - Use right stick to aim, RT to shoot';
            statusIcon.textContent = '&#9989;';
        } else {
            statusEl.classList.remove('connected');
            statusText.textContent = 'Connect a controller to use gamepad input';
            statusIcon.textContent = '&#127918;';
        }
    }
    
    readController() {
        if (!this.controller.connected) return;
        
        const gamepads = navigator.getGamepads();
        const gamepad = gamepads[this.controller.index];
        
        if (!gamepad) return;
        
        this.controller.prevButtons = { ...this.controller.buttons };
        
        this.controller.leftStick.x = gamepad.axes[0] || 0;
        this.controller.leftStick.y = gamepad.axes[1] || 0;
        this.controller.rightStick.x = gamepad.axes[2] || 0;
        this.controller.rightStick.y = gamepad.axes[3] || 0;
        
        this.controller.triggers.left = gamepad.buttons[6] ? gamepad.buttons[6].value : 0;
        this.controller.triggers.right = gamepad.buttons[7] ? gamepad.buttons[7].value : 0;
        
        gamepad.buttons.forEach((button, index) => {
            this.controller.buttons[index] = button.pressed;
        });
        
        this.isControllerMode = (
            Math.abs(this.controller.rightStick.x) > 0.1 ||
            Math.abs(this.controller.rightStick.y) > 0.1 ||
            this.controller.triggers.right > 0.1
        );
        
        if (this.isControllerMode && this.state.isPlaying) {
            const speed = this.state.sensitivity * 2;
            this.crosshair.x += this.controller.rightStick.x * speed;
            this.crosshair.y += this.controller.rightStick.y * speed;
            
            this.crosshair.x = Math.max(0, Math.min(this.canvas.width, this.crosshair.x));
            this.crosshair.y = Math.max(0, Math.min(this.canvas.height, this.crosshair.y));
            
            this.updateCrosshair();
            this.updateStickVisuals();
            
            const rtPressed = this.controller.triggers.right > 0.5;
            const rtWasPressed = this.controller.prevButtons && this.controller.prevButtons[7];
            
            if (rtPressed && !rtWasPressed) {
                this.shoot(this.crosshair.x, this.crosshair.y);
            }
        }
    }
    
    updateStickVisuals() {
        const leftStick = document.getElementById('left-stick');
        const rightStick = document.getElementById('right-stick');
        
        const leftDot = leftStick.querySelector('.stick-dot');
        const rightDot = rightStick.querySelector('.stick-dot');
        
        leftDot.style.transform = `translate(calc(-50% + ${this.controller.leftStick.x * 15}px), calc(-50% + ${this.controller.leftStick.y * 15}px))`;
        rightDot.style.transform = `translate(calc(-50% + ${this.controller.rightStick.x * 15}px), calc(-50% + ${this.controller.rightStick.y * 15}px))`;
    }
    
    updateCrosshair() {
        const crosshair = document.getElementById('crosshair');
        crosshair.style.left = `${this.crosshair.x}px`;
        crosshair.style.top = `${this.crosshair.y}px`;
    }
    
    selectMode(mode) {
        this.state.mode = mode;
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.classList.toggle('selected', btn.dataset.mode === mode);
        });
    }
    
    showScreen(screen) {
        Object.values(this.screens).forEach(s => s.classList.add('hidden'));
        this.screens[screen].classList.remove('hidden');
    }
    
    startGame() {
        this.state.isPlaying = true;
        this.state.timeLeft = this.state.duration;
        this.state.score = 0;
        this.state.hits = 0;
        this.state.misses = 0;
        this.state.streak = 0;
        this.state.bestStreak = 0;
        this.state.targets = [];
        this.state.reactionTimes = [];
        this.state.lastTargetTime = Date.now();
        
        this.showScreen('game');
        this.resizeCanvas();
        this.crosshair.x = this.canvas.width / 2;
        this.crosshair.y = this.canvas.height / 2;
        this.updateCrosshair();
        
        this.spawnTargets();
        
        this.timerInterval = setInterval(() => {
            this.state.timeLeft--;
            document.getElementById('timer').textContent = this.state.timeLeft;
            
            if (this.state.timeLeft <= 0) {
                this.endGame();
            }
        }, 1000);
    }
    
    endGame() {
        this.state.isPlaying = false;
        clearInterval(this.timerInterval);
        
        document.getElementById('final-score').textContent = this.state.score;
        document.getElementById('final-hits').textContent = this.state.hits;
        document.getElementById('final-misses').textContent = this.state.misses;
        
        const accuracy = this.state.hits + this.state.misses > 0 
            ? Math.round((this.state.hits / (this.state.hits + this.state.misses)) * 100) 
            : 0;
        document.getElementById('final-accuracy').textContent = `${accuracy}%`;
        
        const tps = (this.state.hits / this.state.duration).toFixed(2);
        document.getElementById('final-tps').textContent = tps;
        
        const avgReact = this.state.reactionTimes.length > 0
            ? Math.round(this.state.reactionTimes.reduce((a, b) => a + b, 0) / this.state.reactionTimes.length)
            : 0;
        document.getElementById('final-react').textContent = `${avgReact}ms`;
        
        document.getElementById('final-streak').textContent = this.state.bestStreak;
        document.getElementById('results-mode').textContent = this.state.mode.toUpperCase();
        
        this.showScreen('results');
    }
    
    spawnTargets() {
        const sizeMap = { small: 20, medium: 35, large: 50 };
        const size = sizeMap[this.state.targetSize];
        
        switch (this.state.mode) {
            case 'gridshot':
                this.spawnGridTargets(size);
                break;
            case 'tracking':
                this.spawnTrackingTargets(size);
                break;
            case 'flick':
                this.spawnFlickTargets(size);
                break;
            case 'reaction':
                this.spawnReactionTargets(size);
                break;
            case 'speed':
                this.spawnSpeedTargets(size);
                break;
            case 'precision':
                this.spawnPrecisionTargets(size * 0.5);
                break;
        }
    }
    
    spawnGridTargets(size) {
        this.state.targets = [];
        const cols = 6;
        const rows = 4;
        const padding = 80;
        const cellWidth = (this.canvas.width - padding * 2) / cols;
        const cellHeight = (this.canvas.height - padding * 2) / rows;
        
        for (let i = 0; i < cols * rows; i++) {
            const col = i % cols;
            const row = Math.floor(i / cols);
            this.state.targets.push({
                x: padding + col * cellWidth + cellWidth / 2,
                y: padding + row * cellHeight + cellHeight / 2,
                size: size,
                active: true,
                type: 'static'
            });
        }
    }
    
    spawnTrackingTargets(size) {
        this.state.targets = [];
        const speedMap = { slow: 1, medium: 2.5, fast: 4 };
        const speed = speedMap[this.state.targetSpeed];
        
        for (let i = 0; i < 3; i++) {
            this.state.targets.push({
                x: Math.random() * (this.canvas.width - 200) + 100,
                y: Math.random() * (this.canvas.height - 200) + 100,
                size: size * 1.5,
                active: true,
                type: 'moving',
                vx: (Math.random() - 0.5) * speed,
                vy: (Math.random() - 0.5) * speed,
                health: 5
            });
        }
    }
    
    spawnFlickTargets(size) {
        this.state.targets = [];
        for (let i = 0; i < 1; i++) {
            this.state.targets.push({
                x: Math.random() * (this.canvas.width - 200) + 100,
                y: Math.random() * (this.canvas.height - 200) + 100,
                size: size * 0.8,
                active: true,
                type: 'flick',
                lifetime: 800
            });
        }
        this.state.lastTargetTime = Date.now();
    }
    
    spawnReactionTargets(size) {
        this.state.targets = [];
        setTimeout(() => {
            if (this.state.isPlaying && this.state.mode === 'reaction') {
                this.state.targets.push({
                    x: Math.random() * (this.canvas.width - 200) + 100,
                    y: Math.random() * (this.canvas.height - 200) + 100,
                    size: size,
                    active: true,
                    type: 'reaction',
                    lifetime: 1500
                });
                this.state.lastTargetTime = Date.now();
            }
        }, 500 + Math.random() * 2000);
    }
    
    spawnSpeedTargets(size) {
        this.state.targets = [];
        for (let i = 0; i < 10; i++) {
            this.state.targets.push({
                x: Math.random() * (this.canvas.width - 100) + 50,
                y: Math.random() * (this.canvas.height - 100) + 50,
                size: size * 0.7,
                active: true,
                type: 'speed'
            });
        }
    }
    
    spawnPrecisionTargets(size) {
        this.state.targets = [];
        for (let i = 0; i < 8; i++) {
            this.state.targets.push({
                x: Math.random() * (this.canvas.width - 200) + 100,
                y: Math.random() * (this.canvas.height - 200) + 100,
                size: size,
                active: true,
                type: 'precision'
            });
        }
    }
    
    shoot(x, y) {
        if (!this.state.isPlaying) return;
        
        let hit = false;
        
        for (let i = this.state.targets.length - 1; i >= 0; i--) {
            const target = this.state.targets[i];
            if (!target.active) continue;
            
            const dx = x - target.x;
            const dy = y - target.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance <= target.size) {
                hit = true;
                
                if (target.type === 'tracking') {
                    target.health--;
                    if (target.health <= 0) {
                        this.hitTarget(i, 100);
                    } else {
                        this.state.score += 10;
                        this.createHitEffect(x, y, false);
                    }
                } else {
                    const reactionTime = Date.now() - this.state.lastTargetTime;
                    this.state.reactionTimes.push(reactionTime);
                    
                    let points = 100;
                    if (reactionTime < 200) points = 150;
                    else if (reactionTime < 300) points = 125;
                    
                    if (target.type === 'precision') points *= 2;
                    
                    this.hitTarget(i, points);
                }
                break;
            }
        }
        
        if (!hit) {
            this.state.misses++;
            this.state.streak = 0;
            this.createMissEffect(x, y);
        }
        
        this.updateHUD();
    }
    
    hitTarget(index, points) {
        const target = this.state.targets[index];
        
        this.state.hits++;
        this.state.score += points;
        this.state.streak++;
        
        if (this.state.streak > this.state.bestStreak) {
            this.state.bestStreak = this.state.streak;
        }
        
        this.createHitEffect(target.x, target.y, true);
        
        if (target.type === 'moving') {
            target.health = 5;
            target.x = Math.random() * (this.canvas.width - 200) + 100;
            target.y = Math.random() * (this.canvas.height - 200) + 100;
        } else if (target.type === 'flick' || target.type === 'reaction') {
            this.state.targets.splice(index, 1);
            this.spawnFlickTargets(this.getTargetSize());
        } else if (target.type === 'speed') {
            this.state.targets.splice(index, 1);
            if (this.state.targets.filter(t => t.active).length < 5) {
                for (let i = 0; i < 5; i++) {
                    this.state.targets.push({
                        x: Math.random() * (this.canvas.width - 100) + 50,
                        y: Math.random() * (this.canvas.height - 100) + 50,
                        size: this.getTargetSize() * 0.7,
                        active: true,
                        type: 'speed'
                    });
                }
            }
        } else {
            this.state.targets.splice(index, 1);
            this.spawnGridTargets(this.getTargetSize());
        }
    }
    
    getTargetSize() {
        const sizeMap = { small: 20, medium: 35, large: 50 };
        return sizeMap[this.state.targetSize];
    }
    
    createHitEffect(x, y, isKill) {
        const particles = [];
        const color = isKill ? '#00ff88' : '#ffaa00';
        
        for (let i = 0; i < (isKill ? 15 : 8); i++) {
            particles.push({
                x, y,
                vx: (Math.random() - 0.5) * (isKill ? 8 : 4),
                vy: (Math.random() - 0.5) * (isKill ? 8 : 4),
                life: 1,
                color
            });
        }
        
        this.particles = this.particles || [];
        this.particles.push(...particles);
    }
    
    createMissEffect(x, y) {
        const particles = [];
        for (let i = 0; i < 5; i++) {
            particles.push({
                x, y,
                vx: (Math.random() - 0.5) * 3,
                vy: (Math.random() - 0.5) * 3,
                life: 1,
                color: '#ff3366'
            });
        }
        this.particles = this.particles || [];
        this.particles.push(...particles);
    }
    
    updateParticles() {
        if (!this.particles) return;
        
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.03;
            
            if (p.life <= 0) {
                this.particles.splice(i, 1);
            }
        }
    }
    
    updateTargets() {
        const now = Date.now();
        
        this.state.targets.forEach((target, index) => {
            if (!target.active) return;
            
            if (target.type === 'moving') {
                target.x += target.vx;
                target.y += target.vy;
                
                if (target.x <= target.size || target.x >= this.canvas.width - target.size) {
                    target.vx *= -1;
                }
                if (target.y <= target.size || target.y >= this.canvas.height - target.size) {
                    target.vy *= -1;
                }
                
                target.x = Math.max(target.size, Math.min(this.canvas.width - target.size, target.x));
                target.y = Math.max(target.size, Math.min(this.canvas.height - target.size, target.y));
            }
            
            if ((target.type === 'flick' || target.type === 'reaction') && target.lifetime) {
                const age = now - this.state.lastTargetTime;
                if (age > target.lifetime) {
                    this.state.misses++;
                    this.state.streak = 0;
                    this.state.targets.splice(index, 1);
                    this.spawnFlickTargets(this.getTargetSize());
                    this.updateHUD();
                }
            }
        });
    }
    
    updateHUD() {
        document.getElementById('score').textContent = this.state.score;
        document.getElementById('hits').textContent = this.state.hits;
        document.getElementById('misses').textContent = this.state.misses;
        
        const accuracy = this.state.hits + this.state.misses > 0
            ? Math.round((this.state.hits / (this.state.hits + this.state.misses)) * 100)
            : 100;
        document.getElementById('accuracy').textContent = `${accuracy}%`;
    }
    
    render() {
        this.ctx.fillStyle = '#0f0f15';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
        this.ctx.lineWidth = 1;
        
        const gridSize = 50;
        for (let x = 0; x < this.canvas.width; x += gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.canvas.height);
            this.ctx.stroke();
        }
        for (let y = 0; y < this.canvas.height; y += gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.canvas.width, y);
            this.ctx.stroke();
        }
        
        this.state.targets.forEach(target => {
            if (!target.active) return;
            
            const gradient = this.ctx.createRadialGradient(
                target.x, target.y, 0,
                target.x, target.y, target.size
            );
            
            if (target.type === 'precision') {
                gradient.addColorStop(0, '#ff6600');
                gradient.addColorStop(0.7, '#ff3300');
                gradient.addColorStop(1, 'rgba(255, 51, 0, 0)');
            } else if (target.type === 'tracking') {
                gradient.addColorStop(0, '#ff00ff');
                gradient.addColorStop(0.7, '#aa00aa');
                gradient.addColorStop(1, 'rgba(170, 0, 170, 0)');
                
                this.ctx.beginPath();
                this.ctx.arc(target.x, target.y, target.size + 5, 0, Math.PI * 2);
                this.ctx.strokeStyle = 'rgba(255, 0, 255, 0.3)';
                this.ctx.lineWidth = 2;
                this.ctx.stroke();
            } else {
                gradient.addColorStop(0, '#ff3366');
                gradient.addColorStop(0.7, '#cc0033');
                gradient.addColorStop(1, 'rgba(204, 0, 51, 0)');
            }
            
            this.ctx.fillStyle = gradient;
            this.ctx.beginPath();
            this.ctx.arc(target.x, target.y, target.size, 0, Math.PI * 2);
            this.ctx.fill();
            
            this.ctx.fillStyle = '#fff';
            this.ctx.beginPath();
            this.ctx.arc(target.x, target.y, target.size * 0.3, 0, Math.PI * 2);
            this.ctx.fill();
        });
        
        if (this.particles) {
            this.particles.forEach(p => {
                this.ctx.globalAlpha = p.life;
                this.ctx.fillStyle = p.color;
                this.ctx.beginPath();
                this.ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
                this.ctx.fill();
            });
            this.ctx.globalAlpha = 1;
        }
    }
    
    gameLoop() {
        this.readController();
        
        if (this.state.isPlaying) {
            this.updateTargets();
            this.updateParticles();
            this.render();
        }
        
        requestAnimationFrame(() => this.gameLoop());
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new AimTrainer();
});
