// ==========================================
// MODULE: CHARACTERS (js/characters.js)
// Selectable fish heroes with custom canvas art
// ==========================================

window.CharacterModule = (() => {
    const STORAGE_KEY = "flappy_character";

    const characters = {
        clownfish: {
            id: "clownfish",
            name: "Sunny Clownfish",
            icon: "🐠",
            trait: "Balanced",
            gravityMult: 1.0,
            jumpMult: 1.0,
            trailColor: "rgba(210, 245, 255, 0.9)",
            draw(ctx, frame, finWave) {
                const tailSwing = Math.sin(frame * 0.28) * 3.5;

                // Tail fin
                ctx.fillStyle = "#ff6f00";
                ctx.beginPath();
                ctx.moveTo(-13, 0);
                ctx.lineTo(-27, -10 + tailSwing);
                ctx.lineTo(-23, tailSwing * 0.5);
                ctx.lineTo(-27, 10 + tailSwing);
                ctx.closePath();
                ctx.fill();

                // Dorsal fin
                ctx.fillStyle = "#e65100";
                ctx.beginPath();
                ctx.moveTo(-7, -10);
                ctx.quadraticCurveTo(0, -19, 8, -10);
                ctx.closePath();
                ctx.fill();

                // Body
                ctx.fillStyle = "#ff7a1a";
                ctx.beginPath();
                ctx.ellipse(0, 0, 17, 12.5, 0, 0, Math.PI * 2);
                ctx.fill();

                // White stripes
                ctx.save();
                ctx.beginPath();
                ctx.ellipse(0, 0, 17, 12.5, 0, 0, Math.PI * 2);
                ctx.clip();

                ctx.fillStyle = "#ffffff";
                ctx.fillRect(-10, -14, 4.5, 28);
                ctx.fillRect(1, -14, 5, 28);
                ctx.restore();

                // Side fin
                ctx.fillStyle = "#ffab40";
                ctx.beginPath();
                ctx.ellipse(-3, 4 + finWave * 0.4, 7.5, 4.5, -0.35, 0, Math.PI * 2);
                ctx.fill();

                // Eye
                ctx.fillStyle = "#ffffff";
                ctx.beginPath();
                ctx.arc(10, -3.5, 4.8, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = "#16202a";
                ctx.beginPath();
                ctx.arc(11.3, -3.5, 2.3, 0, Math.PI * 2);
                ctx.fill();

                // Smile
                ctx.strokeStyle = "#5c2600";
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(12, 3.5, 4, 0.1, 1.1);
                ctx.stroke();
            }
        },
        koi: {
            id: "koi",
            name: "Golden Koi",
            icon: "🐟",
            trait: "Graceful",
            gravityMult: 0.93,
            jumpMult: 0.96,
            trailColor: "#ffe082",
            draw(ctx, frame, finWave) {
                const tailSwing = Math.sin(frame * 0.24) * 4;

                // Flowing tail
                ctx.fillStyle = "#fff8e1";
                ctx.beginPath();
                ctx.moveTo(-13, 0);
                ctx.quadraticCurveTo(-24, -14 + tailSwing, -31, -8 + tailSwing);
                ctx.quadraticCurveTo(-22, 0 + tailSwing * 0.4, -31, 8 + tailSwing);
                ctx.quadraticCurveTo(-24, 14 + tailSwing, -13, 0);
                ctx.fill();

                // Dorsal fin
                ctx.fillStyle = "#ffe082";
                ctx.beginPath();
                ctx.moveTo(-9, -9);
                ctx.quadraticCurveTo(-1, -18, 7, -10);
                ctx.closePath();
                ctx.fill();

                // Body
                ctx.fillStyle = "#ffd54f";
                ctx.beginPath();
                ctx.ellipse(0, 0, 17, 11.5, 0, 0, Math.PI * 2);
                ctx.fill();

                // Koi markings
                ctx.save();
                ctx.beginPath();
                ctx.ellipse(0, 0, 17, 11.5, 0, 0, Math.PI * 2);
                ctx.clip();
                ctx.fillStyle = "#ff5722";
                ctx.beginPath();
                ctx.arc(-5, -5, 6, 0, Math.PI * 2);
                ctx.arc(5, -7, 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = "#fffdf5";
                ctx.beginPath();
                ctx.ellipse(1, 7, 12, 5, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();

                // Pectoral fin
                ctx.fillStyle = "rgba(255, 248, 225, 0.9)";
                ctx.beginPath();
                ctx.ellipse(-2, 5 + finWave * 0.45, 9, 4, -0.25, 0, Math.PI * 2);
                ctx.fill();

                // Whisker
                ctx.strokeStyle = "#fff8e1";
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(15, 2);
                ctx.quadraticCurveTo(21, 5, 23, 8);
                ctx.stroke();

                // Eye
                ctx.fillStyle = "#ffffff";
                ctx.beginPath();
                ctx.arc(10, -3, 4.3, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = "#111";
                ctx.beginPath();
                ctx.arc(11.2, -3, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }
        },
        betta: {
            id: "betta",
            name: "Neon Betta",
            icon: "💠",
            trait: "Snappy",
            gravityMult: 1.05,
            jumpMult: 1.04,
            trailColor: "#00f5d4",
            draw(ctx, frame, finWave) {
                const wave = Math.sin(frame * 0.3) * 4;

                // Dramatic fan tail
                ctx.fillStyle = "#ff2a85";
                ctx.beginPath();
                ctx.moveTo(-10, 0);
                ctx.quadraticCurveTo(-24, -18 + wave, -30, -10 + wave);
                ctx.quadraticCurveTo(-28, 0 + wave * 0.6, -30, 10 + wave);
                ctx.quadraticCurveTo(-24, 18 + wave, -10, 0);
                ctx.fill();

                // Tall dorsal fin
                ctx.fillStyle = "#7b2cbf";
                ctx.beginPath();
                ctx.moveTo(-10, -7);
                ctx.quadraticCurveTo(-2, -22, 9, -9);
                ctx.closePath();
                ctx.fill();

                // Lower ribbon fin
                ctx.fillStyle = "#00bbf9";
                ctx.beginPath();
                ctx.moveTo(-9, 8);
                ctx.quadraticCurveTo(-3, 20, 7, 9);
                ctx.closePath();
                ctx.fill();

                // Sleek body
                ctx.fillStyle = "#00f5d4";
                ctx.beginPath();
                ctx.ellipse(1, 0, 15, 10, 0, 0, Math.PI * 2);
                ctx.fill();

                // Iridescent sheen
                ctx.fillStyle = "rgba(123, 44, 191, 0.5)";
                ctx.beginPath();
                ctx.ellipse(-2, -2, 10, 5, -0.1, 0, Math.PI * 2);
                ctx.fill();

                // Side fin
                ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
                ctx.beginPath();
                ctx.ellipse(0, 3 + finWave * 0.4, 7, 3.5, -0.35, 0, Math.PI * 2);
                ctx.fill();

                // Eye
                ctx.fillStyle = "#140b2d";
                ctx.beginPath();
                ctx.arc(10, -2.5, 3.8, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = "#ffffff";
                ctx.beginPath();
                ctx.arc(11, -3.5, 1.4, 0, Math.PI * 2);
                ctx.fill();
            }
        },
        puffer: {
            id: "puffer",
            name: "Bubbly Puffer",
            icon: "🐡",
            trait: "Floaty",
            gravityMult: 0.9,
            jumpMult: 0.95,
            trailColor: "#b2ebf2",
            draw(ctx, frame, finWave) {
                const tailSwing = Math.sin(frame * 0.35) * 2.5;

                // Small tail
                ctx.fillStyle = "#fbc02d";
                ctx.beginPath();
                ctx.moveTo(-12, 0);
                ctx.lineTo(-22, -6 + tailSwing);
                ctx.lineTo(-22, 6 + tailSwing);
                ctx.closePath();
                ctx.fill();

                // Spikes around body
                ctx.fillStyle = "#f9a825";
                for (let i = 0; i < 10; i++) {
                    const a = (i / 10) * Math.PI * 2;
                    ctx.beginPath();
                    ctx.moveTo(Math.cos(a - 0.14) * 12, Math.sin(a - 0.14) * 11);
                    ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 16.5);
                    ctx.lineTo(Math.cos(a + 0.14) * 12, Math.sin(a + 0.14) * 11);
                    ctx.fill();
                }

                // Round body
                ctx.fillStyle = "#ffee58";
                ctx.beginPath();
                ctx.ellipse(0, 0, 14, 13, 0, 0, Math.PI * 2);
                ctx.fill();

                // Belly
                ctx.fillStyle = "#fffde7";
                ctx.beginPath();
                ctx.ellipse(2, 6, 10, 6, 0, 0, Math.PI * 2);
                ctx.fill();

                // Flutter fin
                ctx.fillStyle = "#fff176";
                ctx.strokeStyle = "#f57f17";
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.ellipse(-4, 2 + finWave * 0.5, 5.5, 3.8, -0.3, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                // Big cute eye
                ctx.fillStyle = "#ffffff";
                ctx.beginPath();
                ctx.arc(6.5, -4, 4.8, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = "#1a1a1a";
                ctx.beginPath();
                ctx.arc(8, -4, 2.4, 0, Math.PI * 2);
                ctx.fill();

                // Little "o" mouth
                ctx.fillStyle = "#f57f17";
                ctx.beginPath();
                ctx.ellipse(13.5, 2, 2.3, 2.8, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        },
        shark: {
            id: "shark",
            name: "Turbo Shark",
            icon: "🦈",
            trait: "Power",
            gravityMult: 1.07,
            jumpMult: 1.06,
            trailColor: "#90caf9",
            draw(ctx, frame, finWave) {
                const tailSwing = Math.sin(frame * 0.3) * 3.5;

                // Shark tail
                ctx.fillStyle = "#455a64";
                ctx.beginPath();
                ctx.moveTo(-14, 0);
                ctx.lineTo(-29, -11 + tailSwing);
                ctx.lineTo(-22, 0 + tailSwing * 0.5);
                ctx.lineTo(-27, 9 + tailSwing);
                ctx.closePath();
                ctx.fill();

                // Tall dorsal fin
                ctx.fillStyle = "#546e7a";
                ctx.beginPath();
                ctx.moveTo(-4, -9);
                ctx.lineTo(-10, -21);
                ctx.lineTo(5, -10);
                ctx.closePath();
                ctx.fill();

                // Torpedo body
                ctx.fillStyle = "#607d8b";
                ctx.beginPath();
                ctx.ellipse(1, 0, 18, 10.5, 0, 0, Math.PI * 2);
                ctx.fill();

                // Pale underside
                ctx.fillStyle = "#eceff1";
                ctx.beginPath();
                ctx.ellipse(2, 5.5, 13, 4.5, 0, 0, Math.PI * 2);
                ctx.fill();

                // Gill lines
                ctx.strokeStyle = "#37474f";
                ctx.lineWidth = 1.4;
                for (let gx = -2; gx <= 4; gx += 3) {
                    ctx.beginPath();
                    ctx.moveTo(gx, -2);
                    ctx.lineTo(gx - 1, 4);
                    ctx.stroke();
                }

                // Side fin
                ctx.fillStyle = "#455a64";
                ctx.beginPath();
                ctx.moveTo(-2, 3);
                ctx.lineTo(-10, 12 + finWave * 0.35);
                ctx.lineTo(4, 7);
                ctx.closePath();
                ctx.fill();

                // Sharp little smile
                ctx.fillStyle = "#ffffff";
                ctx.beginPath();
                ctx.moveTo(10, 4);
                ctx.lineTo(13, 6.5);
                ctx.lineTo(15, 4);
                ctx.closePath();
                ctx.fill();

                // Determined eye
                ctx.fillStyle = "#111";
                ctx.beginPath();
                ctx.arc(11, -3, 2.7, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = "#fff";
                ctx.beginPath();
                ctx.arc(11.8, -3.8, 0.9, 0, Math.PI * 2);
                ctx.fill();
            }
        },
        angler: {
            id: "angler",
            name: "Glow Angler",
            icon: "🏮",
            trait: "Feather",
            gravityMult: 0.94,
            jumpMult: 0.97,
            trailColor: "#80ffdb",
            draw(ctx, frame, finWave) {
                const tailSwing = Math.sin(frame * 0.25) * 3;
                const glowPulse = 0.7 + Math.sin(frame * 0.2) * 0.3;

                // Tail
                ctx.fillStyle = "#311b92";
                ctx.beginPath();
                ctx.moveTo(-12, 0);
                ctx.lineTo(-24, -8 + tailSwing);
                ctx.lineTo(-24, 8 + tailSwing);
                ctx.closePath();
                ctx.fill();

                // Lantern stalk
                ctx.strokeStyle = "#9575cd";
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(4, -10);
                ctx.quadraticCurveTo(10, -22, 20, -14);
                ctx.stroke();

                // Glowing lure bulb
                ctx.fillStyle = `rgba(128, 255, 219, ${glowPulse * 0.45})`;
                ctx.beginPath();
                ctx.arc(21, -13, 7, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = "#b9fff8";
                ctx.beginPath();
                ctx.arc(21, -13, 3.2, 0, Math.PI * 2);
                ctx.fill();

                // Body
                ctx.fillStyle = "#4527a0";
                ctx.beginPath();
                ctx.ellipse(0, 1, 15, 12, 0, 0, Math.PI * 2);
                ctx.fill();

                // Side fin
                ctx.fillStyle = "#7e57c2";
                ctx.beginPath();
                ctx.ellipse(-5, 3 + finWave * 0.4, 7, 4, -0.25, 0, Math.PI * 2);
                ctx.fill();

                // Glowing eye
                ctx.fillStyle = "#80ffdb";
                ctx.beginPath();
                ctx.arc(7, -3.5, 4, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = "#110a29";
                ctx.beginPath();
                ctx.arc(8.2, -3.5, 1.9, 0, Math.PI * 2);
                ctx.fill();

                // Goofy toothy grin
                ctx.fillStyle = "#1a0b3a";
                ctx.beginPath();
                ctx.arc(10, 5, 5.5, -0.1, 1.5);
                ctx.fill();
                ctx.fillStyle = "#ffffff";
                ctx.beginPath();
                ctx.moveTo(11, 5);
                ctx.lineTo(12.5, 2.5);
                ctx.lineTo(14, 5);
                ctx.fill();
            }
        }
    };

    const list = Object.values(characters);
    let currentId = loadSaved();

    function loadSaved() {
        try {
            const id = localStorage.getItem(STORAGE_KEY);
            return id && characters[id] ? id : "clownfish";
        } catch {
            return "clownfish";
        }
    }

    function setCharacter(id) {
        if (!characters[id]) return getCurrent();
        currentId = id;
        try { localStorage.setItem(STORAGE_KEY, id); } catch {}
        return characters[currentId];
    }

    function getCurrent() {
        return characters[currentId] || characters.clownfish;
    }

    function renderPreview(canvasEl, id) {
        const char = characters[id];
        if (!char || !canvasEl) return;
        const c = canvasEl.getContext("2d");
        c.clearRect(0, 0, canvasEl.width, canvasEl.height);
        c.save();
        c.translate(canvasEl.width / 2, canvasEl.height / 2 + 2);
        c.scale(0.85, 0.85);
        char.draw(c, 0, 0);
        c.restore();
    }

    return {
        list,
        characters,
        getCurrent,
        setCharacter,
        renderPreview
    };
})();
