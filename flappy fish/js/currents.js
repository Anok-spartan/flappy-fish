// ==========================================
// MODULE: OCEAN WATERS (js/currents.js)
// Underwater currents, particles & seafloor art
// Replaces Seasons for Flappy Fish!
// ==========================================

window.CurrentModule = (() => {
    const STORAGE_KEY = "flappy_water_zone";
    const AUTO_KEY = "flappy_water_auto";

    const waters = {
        lagoon: {
            id: "lagoon",
            name: "Calm Lagoon",
            icon: "🫧",
            desc: "Gentle plankton & swaying kelp",
            tint: "rgba(0, 210, 235, 0.06)",
            particleType: "plankton",
            colors: ["#caf0f8", "#90e0ef", "#ffffff"],
            speedY: [-0.55, -0.15],
            speedX: [-0.85, -0.25],
            size: [2, 4.2],
            floorType: "kelp"
        },
        storm: {
            id: "storm",
            name: "Bubble Storm",
            icon: "💨",
            desc: "Rushing jets & dense bubbles",
            tint: "rgba(72, 202, 228, 0.11)",
            particleType: "bubble",
            colors: ["#e0fbff", "#ade8f4", "#ffffff"],
            speedY: [-1.8, -0.75],
            speedX: [-2.4, -1.0],
            size: [2.5, 5.5],
            floorType: "foam"
        },
        biolum: {
            id: "biolum",
            name: "Bioluminescence",
            icon: "✨",
            desc: "Glowing sea sparks & coral",
            tint: "rgba(114, 9, 183, 0.13)",
            particleType: "spark",
            colors: ["#00f5d4", "#72efdd", "#c77dff", "#ff70a6"],
            speedY: [-0.7, 0.15],
            speedX: [-0.9, -0.2],
            size: [2.2, 4.8],
            floorType: "coral"
        },
        thermal: {
            id: "thermal",
            name: "Hydro Thermal",
            icon: "🌋",
            desc: "Warm vents & rising embers",
            tint: "rgba(255, 100, 30, 0.09)",
            particleType: "ember",
            colors: ["#ff9f1c", "#ff5400", "#ffd166", "#ffe5b4"],
            speedY: [-2.0, -0.8],
            speedX: [-0.9, -0.15],
            size: [2.4, 5.0],
            floorType: "vents"
        }
    };

    const order = ["lagoon", "storm", "biolum", "thermal"];
    const list = order.map(id => waters[id]);

    let currentId = loadSaved();
    let autoCycle = loadAuto();
    let particles = [];

    function loadSaved() {
        try {
            const s = localStorage.getItem(STORAGE_KEY);
            return s && waters[s] ? s : "lagoon";
        } catch {
            return "lagoon";
        }
    }

    function loadAuto() {
        try {
            return localStorage.getItem(AUTO_KEY) === "true";
        } catch {
            return false;
        }
    }

    function setWater(id) {
        if (!waters[id]) return getCurrent();
        currentId = id;
        try { localStorage.setItem(STORAGE_KEY, id); } catch {}
        seedParticles(380, 620, 32);
        return waters[currentId];
    }

    function setAutoCycle(enabled) {
        autoCycle = Boolean(enabled);
        try { localStorage.setItem(AUTO_KEY, String(autoCycle)); } catch {}
    }

    function isAutoCycle() {
        return autoCycle;
    }

    function getCurrent() {
        return waters[currentId] || waters.lagoon;
    }

    function cycleByScore(score) {
        if (!autoCycle) return false;
        const idx = Math.floor(score / 10) % order.length;
        const target = order[idx];
        if (target !== currentId) {
            currentId = target;
            seedParticles(380, 620, 32);
            return true;
        }
        return false;
    }

    function rand(min, max) {
        return Math.random() * (max - min) + min;
    }

    function createParticle(W, H, spawnBottom = false) {
        const w = getCurrent();
        return {
            x: spawnBottom ? rand(0, W + 40) : rand(0, W),
            y: spawnBottom ? rand(H - 6, H + 20) : rand(0, H),
            vx: rand(w.speedX[0], w.speedX[1]),
            vy: rand(w.speedY[0], w.speedY[1]),
            size: rand(w.size[0], w.size[1]),
            color: w.colors[Math.floor(Math.random() * w.colors.length)],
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
        const w = getCurrent();

        // Subtle water tint
        ctx.fillStyle = w.tint;
        ctx.fillRect(0, 0, W, H);

        while (particles.length < densityCount) {
            particles.push(createParticle(W, H, false));
        }
        if (particles.length > densityCount) {
            particles.length = densityCount;
        }

        // Fast rushing current streaks during Bubble Storm
        if (w.id === "storm" && densityCount > 0) {
            ctx.save();
            ctx.strokeStyle = "rgba(210, 248, 255, 0.22)";
            ctx.lineWidth = 1.5;
            for (let i = 0; i < 6; i++) {
                const sy = ((i * 92 + 45) % H);
                const sx = W - (((frame * 5.2 + i * 110) % (W + 120)) - 60);
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx + 48, sy);
                ctx.stroke();
            }
            ctx.restore();
        }

        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            p.wobble += 0.05;
            p.x += p.vx + Math.sin(p.wobble) * 0.28;
            p.y += p.vy;

            if (p.y < -15 || p.x < -25 || p.y > H + 25) {
                particles[i] = createParticle(W, H, true);
            }

            ctx.save();
            ctx.translate(p.x, p.y);

            if (w.particleType === "bubble") {
                ctx.globalAlpha = 0.72;
                ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
                ctx.strokeStyle = p.color;
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.arc(0, 0, p.size * 0.78, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            } else if (w.particleType === "spark") {
                const pulse = 0.4 + Math.abs(Math.sin(p.wobble)) * 0.6;
                ctx.globalAlpha = pulse;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(0, 0, p.size * 0.9, 0, Math.PI * 2);
                ctx.fill();
            } else if (w.particleType === "ember") {
                ctx.globalAlpha = 0.78;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.ellipse(0, 0, p.size * 0.6, p.size * 0.95, 0, 0, Math.PI * 2);
                ctx.fill();
            } else {
                // Calm Lagoon drifting plankton
                ctx.globalAlpha = 0.42 + Math.abs(Math.sin(p.wobble)) * 0.4;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();
        }
    }

    function drawSeafloor(ctx, W, H, groundHeight, frame = 0) {
        const w = getCurrent();
        const gy = H - groundHeight;

        if (w.floorType === "kelp") {
            ctx.save();
            ctx.strokeStyle = "#2ecc71";
            ctx.lineWidth = 4;
            ctx.lineCap = "round";
            for (let x = 22; x < W; x += 64) {
                const sway = Math.sin(frame * 0.04 + x * 0.1) * 7;
                ctx.beginPath();
                ctx.moveTo(x, gy + 2);
                ctx.quadraticCurveTo(x + sway, gy - 14, x - sway * 0.5, gy - 26);
                ctx.stroke();
            }
            ctx.restore();
        } else if (w.floorType === "coral") {
            ctx.save();
            for (let x = 28; x < W; x += 72) {
                ctx.fillStyle = (x / 72) % 2 === 0 ? "#00f5d4" : "#ff70a6";
                ctx.beginPath();
                ctx.arc(x, gy, 7, Math.PI, 0);
                ctx.arc(x + 9, gy, 5, Math.PI, 0);
                ctx.fill();
            }
            ctx.restore();
        } else if (w.floorType === "vents") {
            ctx.save();
            for (let x = 44; x < W; x += 110) {
                ctx.fillStyle = "#4a2c2a";
                ctx.beginPath();
                ctx.moveTo(x - 14, gy + 4);
                ctx.lineTo(x - 6, gy - 12);
                ctx.lineTo(x + 6, gy - 12);
                ctx.lineTo(x + 14, gy + 4);
                ctx.closePath();
                ctx.fill();

                // Glowing thermal core
                ctx.fillStyle = "rgba(255, 110, 20, 0.7)";
                ctx.beginPath();
                ctx.ellipse(x, gy - 12, 5, 2.5, 0, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        } else if (w.floorType === "foam") {
            ctx.save();
            ctx.fillStyle = "rgba(225, 250, 255, 0.5)";
            for (let x = 0; x < W; x += 26) {
                const wave = Math.sin(frame * 0.08 + x * 0.15) * 2;
                ctx.beginPath();
                ctx.arc(x + 13, gy + wave, 6, Math.PI, 0);
                ctx.fill();
            }
            ctx.restore();
        }
    }

    return {
        list,
        waters,
        getCurrent,
        setWater,
        setAutoCycle,
        isAutoCycle,
        cycleByScore,
        seedParticles,
        updateAndDraw,
        drawSeafloor
    };
})();
