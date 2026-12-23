// ==========================================
// MODULE: SEASONS (js/seasons.js)
// Weather particles, tinting & optional auto-cycle
// ==========================================

window.SeasonModule = (() => {
    const STORAGE_KEY = "flappy_season";
    const AUTO_KEY = "flappy_season_auto";

    const seasons = {
        spring: {
            id: "spring",
            name: "Spring",
            icon: "🌸",
            desc: "Blossom petals drifting",
            tint: "rgba(255, 192, 203, 0.08)",
            particleType: "petal",
            colors: ["#ffb7c5", "#ffd1dc", "#ff99b4", "#fff0f5"],
            speedY: [0.6, 1.4],
            speedX: [-1.1, -0.3],
            size: [3, 6],
            groundSnow: false
        },
        summer: {
            id: "summer",
            name: "Summer",
            icon: "🌻",
            desc: "Warm golden sun motes",
            tint: "rgba(255, 224, 102, 0.09)",
            particleType: "sparkle",
            colors: ["#fff3b0", "#ffe66d", "#ffffff"],
            speedY: [-0.4, 0.3],
            speedX: [-0.6, -0.1],
            size: [2, 4.5],
            groundSnow: false
        },
        autumn: {
            id: "autumn",
            name: "Autumn",
            icon: "🍂",
            desc: "Crisp falling leaves",
            tint: "rgba(235, 125, 40, 0.11)",
            particleType: "leaf",
            colors: ["#e85d04", "#f48c06", "#dc2f02", "#faa307"],
            speedY: [0.9, 1.9],
            speedX: [-1.5, -0.4],
            size: [4, 7],
            groundSnow: false
        },
        winter: {
            id: "winter",
            name: "Winter",
            icon: "❄️",
            desc: "Gentle falling snow",
            tint: "rgba(180, 225, 255, 0.14)",
            particleType: "snow",
            colors: ["#ffffff", "#e3f4ff", "#cceaff"],
            speedY: [0.8, 2.0],
            speedX: [-0.8, 0.3],
            size: [2, 5],
            groundSnow: true
        }
    };

    const order = ["spring", "summer", "autumn", "winter"];
    const list = order.map(id => seasons[id]);

    let currentId = loadSaved();
    let autoCycle = loadAuto();
    let particles = [];

    function loadSaved() {
        try {
            const s = localStorage.getItem(STORAGE_KEY);
            return s && seasons[s] ? s : "spring";
        } catch {
            return "spring";
        }
    }

    function loadAuto() {
        try {
            return localStorage.getItem(AUTO_KEY) === "true";
        } catch {
            return false;
        }
    }

    function setSeason(id) {
        if (!seasons[id]) return getCurrent();
        currentId = id;
        try { localStorage.setItem(STORAGE_KEY, id); } catch {}
        seedParticles(360, 600, 32);
        return seasons[currentId];
    }

    function setAutoCycle(enabled) {
        autoCycle = Boolean(enabled);
        try { localStorage.setItem(AUTO_KEY, String(autoCycle)); } catch {}
    }

    function isAutoCycle() {
        return autoCycle;
    }

    function getCurrent() {
        return seasons[currentId] || seasons.spring;
    }

    function cycleByScore(score) {
        if (!autoCycle) return false;
        // Switch season every 10 points
        const idx = Math.floor(score / 10) % order.length;
        const target = order[idx];
        if (target !== currentId) {
            currentId = target;
            seedParticles(360, 600, 32);
            return true;
        }
        return false;
    }

    function rand(min, max) {
        return Math.random() * (max - min) + min;
    }

    function createParticle(W, H, spawnTop = false) {
        const s = getCurrent();
        return {
            x: spawnTop ? rand(0, W + 40) : rand(0, W),
            y: spawnTop ? rand(-30, -5) : rand(0, H),
            vx: rand(s.speedX[0], s.speedX[1]),
            vy: rand(s.speedY[0], s.speedY[1]),
            size: rand(s.size[0], s.size[1]),
            color: s.colors[Math.floor(Math.random() * s.colors.length)],
            angle: rand(0, Math.PI * 2),
            spin: rand(-0.04, 0.04),
            wobble: rand(0, Math.PI * 2)
        };
    }

    function seedParticles(W, H, count = 28) {
        particles = [];
        for (let i = 0; i < count; i++) {
            particles.push(createParticle(W, H, false));
        }
    }

    function updateAndDraw(ctx, W, H, frame, densityCount = 28) {
        const s = getCurrent();

        // Atmospheric tint
        ctx.fillStyle = s.tint;
        ctx.fillRect(0, 0, W, H);

        // Adjust particle count for graphics preset
        while (particles.length < densityCount) {
            particles.push(createParticle(W, H, false));
        }
        if (particles.length > densityCount) {
            particles.length = densityCount;
        }

        // Summer subtle sunbeams
        if (s.id === "summer" && densityCount > 0) {
            ctx.save();
            ctx.globalAlpha = 0.07;
            ctx.fillStyle = "#fff5b8";
            for (let i = 0; i < 3; i++) {
                const bx = ((frame * 0.15 + i * 140) % (W + 180)) - 90;
                ctx.beginPath();
                ctx.moveTo(bx, 0);
                ctx.lineTo(bx + 45, 0);
                ctx.lineTo(bx - 65, H);
                ctx.lineTo(bx - 110, H);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();
        }

        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            p.wobble += 0.04;
            p.x += p.vx + Math.sin(p.wobble) * 0.35;
            p.y += p.vy;
            p.angle += p.spin;

            if (p.y > H + 15 || p.x < -20) {
                particles[i] = createParticle(W, H, true);
            } else if (p.y < -40) {
                p.y = H + 5;
            }

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.fillStyle = p.color;

            if (s.particleType === "snow") {
                ctx.globalAlpha = 0.85;
                ctx.beginPath();
                ctx.arc(0, 0, p.size * 0.7, 0, Math.PI * 2);
                ctx.fill();
            } else if (s.particleType === "petal") {
                ctx.globalAlpha = 0.82;
                ctx.beginPath();
                ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
                ctx.fill();
            } else if (s.particleType === "leaf") {
                ctx.globalAlpha = 0.9;
                ctx.beginPath();
                ctx.moveTo(0, -p.size);
                ctx.quadraticCurveTo(p.size, 0, 0, p.size);
                ctx.quadraticCurveTo(-p.size, 0, 0, -p.size);
                ctx.fill();
            } else {
                // Summer sparkle mote
                ctx.globalAlpha = 0.35 + Math.abs(Math.sin(p.wobble)) * 0.5;
                ctx.beginPath();
                ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();
        }
    }

    function drawGroundCap(ctx, W, H, groundHeight) {
        if (!getCurrent().groundSnow) return;
        ctx.fillStyle = "rgba(245, 251, 255, 0.92)";
        ctx.fillRect(0, H - groundHeight, W, 6);
        for (let x = 0; x < W; x += 22) {
            ctx.beginPath();
            ctx.arc(x + 11, H - groundHeight + 6, 7, 0, Math.PI);
            ctx.fill();
        }
    }

    return {
        list,
        seasons,
        getCurrent,
        setSeason,
        setAutoCycle,
        isAutoCycle,
        cycleByScore,
        seedParticles,
        updateAndDraw,
        drawGroundCap
    };
})();
