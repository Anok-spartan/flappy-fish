// ==========================================
// MAIN GAME ENGINE — FLAPPY FISH (js/game.js)
// Self-contained HUD inside the game screen +
// Solo, Auth/Account Saves, 1v1 Live Race &
// Knockout Tournament Mode
// ==========================================

(() => {
    const W = 380;
    const H = 620;
    const GROUND_HEIGHT = 48;
    const PIPE_WIDTH = 56;
    const CAP_HEIGHT = 18;
    const CAP_EXTEND = 6;

    const canvas = document.getElementById("gameCanvas");
    const ctx = canvas.getContext("2d");

    function setupCanvas() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    setupCanvas();

    // In-screen HUD references
    const inGameHud = document.getElementById("inGameHud");
    const hudScore = document.getElementById("hudScore");
    const hudBest = document.getElementById("hudBest");
    const hudLevel = document.getElementById("hudLevel");
    const hudLevelFill = document.getElementById("hudLevelFill");
    const btnPause = document.getElementById("btnPause");

    // In-screen 1v1 VS bar
    const raceVsBar = document.getElementById("raceVsBar");
    const vsMyName = document.getElementById("vsMyName");
    const vsMyScore = document.getElementById("vsMyScore");
    const vsOppName = document.getElementById("vsOppName");
    const vsOppScore = document.getElementById("vsOppScore");
    const vsRoundBadge = document.getElementById("vsRoundBadge");
    const vsStatusText = document.getElementById("vsStatusText");
    const countdownOverlay = document.getElementById("countdownOverlay");

    // Overlays
    const pauseOverlay = document.getElementById("pauseOverlay");
    const btnResume = document.getElementById("btnResume");
    const btnPauseOptions = document.getElementById("btnPauseOptions");
    const btnPauseMenu = document.getElementById("btnPauseMenu");

    const gameOverPanel = document.getElementById("gameOverPanel");
    const gameOverTitle = document.getElementById("gameOverTitle");
    const raceResultBadge = document.getElementById("raceResultBadge");
    const finalScoreLabel = document.getElementById("finalScoreLabel");
    const finalBestLabel = document.getElementById("finalBestLabel");
    const finalScoreEl = document.getElementById("finalScore");
    const finalBestEl = document.getElementById("finalBest");
    const finalLevelEl = document.getElementById("finalLevel");
    const newRecordBadge = document.getElementById("newRecordBadge");
    const saveRowBox = document.getElementById("saveRowBox");
    const playerNameInput = document.getElementById("playerNameInput");
    const btnSaveScore = document.getElementById("btnSaveScore");
    const saveStatusEl = document.getElementById("saveStatus");
    const btnRestart = document.getElementById("btnRestart");
    const btnOverBracket = document.getElementById("btnOverBracket");
    const btnOverMenu = document.getElementById("btnOverMenu");

    const toastEl = document.getElementById("canvasToast");

    // Deep-sea stars / plankton
    const stars = Array.from({ length: 42 }, () => ({
        x: Math.random() * W,
        y: Math.random() * (H * 0.72),
        r: Math.random() * 1.8 + 0.6,
        twinkle: Math.random() * Math.PI * 2
    }));

    // Underwater ruins / skyline
    const skyline = [];
    for (let x = 0; x < W + 120; ) {
        const w = 26 + Math.floor(Math.random() * 28);
        const h = 70 + Math.floor(Math.random() * 115);
        skyline.push({ x, w, h });
        x += w + 2;
    }

    // Ambient ocean bubbles
    const bubbles = Array.from({ length: 14 }, () => ({
        x: Math.random() * W,
        y: Math.random() * (H - GROUND_HEIGHT),
        r: Math.random() * 8 + 4,
        speedY: Math.random() * 0.45 + 0.25,
        wobble: Math.random() * Math.PI * 2
    }));

    // Game State
    let fish;
    let pipes = [];
    let fxParticles = [];
    let floatTexts = [];
    let trail = [];

    let score = 0;
    let best = LeaderboardModule.getBestScore();
    let beatBest = false;
    let currentLevel = LevelModule.getStartLevel();
    let started = false;
    let paused = false;
    let gameOver = false;
    let countingDown = false;
    let scoreSavedForRun = false;

    // Multiplayer Match State
    let gameMode = "solo"; // solo | race | tournament
    let isOnlineRace = false;
    let roundLabel = "";
    let pipeRng = Math.random;
    let opponent = null;
    let lastSendTime = 0;
    let countdownTimer = null;
    let matchEnded = false;

    let frame = 0;
    let pipeTimer = 0;
    let groundOffset = 0;
    let parallaxFar = 0;
    let parallaxNear = 0;
    let shakeTime = 0;
    let shakeMag = 0;
    let toastTimer = null;

    // FPS Counter
    let lastTime = performance.now();
    let fpsFrames = 0;
    let fpsValue = 60;
    let fpsTimer = 0;

    // ==========================================
    // HELPERS
    // ==========================================

    function showToast(text, duration = 1800) {
        toastEl.textContent = text;
        toastEl.classList.add("show");
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toastEl.classList.remove("show");
        }, duration);
    }

    function triggerShake(magnitude = 7, frames = 14) {
        if (!GraphicsModule.getSettings().screenShake) return;
        shakeMag = magnitude;
        shakeTime = frames;
    }

    function spawnBurst(x, y, colors, count = 10, speed = 3.2) {
        if (!GraphicsModule.getSettings().particles) return;
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const mag = Math.random() * speed + 0.8;
            fxParticles.push({
                x,
                y,
                vx: Math.cos(angle) * mag,
                vy: Math.sin(angle) * mag - 0.8,
                size: Math.random() * 3.5 + 2,
                color: colors[Math.floor(Math.random() * colors.length)],
                life: 1,
                decay: Math.random() * 0.03 + 0.025
            });
        }
    }

    function spawnFloatText(x, y, text, color = "#ffffff") {
        floatTexts.push({ x, y, text, color, life: 1 });
    }

    function getActiveBest(includeCached = true) {
        const user = AuthModule.getUser();
        const acctBest = user && user.stats ? user.stats.bestScore : 0;
        return Math.max(LeaderboardModule.getBestScore(), acctBest, includeCached ? best : 0);
    }

    function updateHud() {
        hudScore.textContent = score;
        hudBest.textContent = best;
        hudLevel.textContent = `LV ${currentLevel.level}`;
        hudLevel.style.color = currentLevel.color;

        const prog = LevelModule.getProgress(score, currentLevel);
        hudLevelFill.style.width = `${Math.round(prog * 100)}%`;
        hudLevelFill.style.background = currentLevel.color;

        btnPause.textContent = paused ? "▶" : "⏸";

        const showHud = !StartModule.isVisible() && !gameOver;
        inGameHud.classList.toggle("show", showHud);

        if (gameMode !== "solo" && opponent && showHud) {
            raceVsBar.classList.add("show");
            vsMyName.textContent = AuthModule.getDisplayName();
            vsMyScore.textContent = score;
            vsOppName.textContent = opponent.name || "RIVAL";
            vsOppScore.textContent = opponent.score || 0;
            vsRoundBadge.textContent = roundLabel ? roundLabel.toUpperCase() : "1v1 LIVE RACE";

            vsStatusText.classList.remove("behind", "crashed");
            if (!opponent.alive) {
                vsStatusText.textContent = "RIVAL CRASHED!";
                vsStatusText.classList.add("crashed");
            } else if (score > opponent.score) {
                vsStatusText.textContent = "AHEAD 🔥";
            } else if (score < opponent.score) {
                vsStatusText.textContent = "BEHIND";
                vsStatusText.classList.add("behind");
            } else {
                vsStatusText.textContent = "TIED";
            }
        } else {
            raceVsBar.classList.remove("show");
        }

        StartModule.updateSummary(currentLevel);
    }

    // ==========================================
    // GAME LIFECYCLE
    // ==========================================

    function clearCountdown() {
        if (countdownTimer) {
            clearInterval(countdownTimer);
            countdownTimer = null;
        }
        countingDown = false;
        countdownOverlay.classList.remove("show");
    }

    function prepareRun(showStartScreen = true) {
        clearCountdown();
        if (isOnlineRace && !matchEnded) {
            MultiplayerModule.leaveOnlineRace();
        }

        const char = CharacterModule.getCurrent();
        gameMode = "solo";
        isOnlineRace = false;
        roundLabel = "";
        opponent = null;
        matchEnded = false;
        pipeRng = Math.random;

        currentLevel = LevelModule.getStartLevel();
        best = getActiveBest();

        fish = {
            x: 84,
            y: H * 0.42,
            velocity: 0,
            baseGravity: 0.39,
            baseJump: -6.9,
            gravity: 0.39 * char.gravityMult,
            jump: -6.9 * char.jumpMult,
            rotation: 0
        };

        pipes = [];
        fxParticles = [];
        floatTexts = [];
        trail = [];

        score = 0;
        beatBest = false;
        pipeTimer = 0;
        started = false;
        paused = false;
        gameOver = false;
        scoreSavedForRun = false;
        shakeTime = 0;

        pauseOverlay.classList.remove("show");
        gameOverPanel.classList.remove("show");
        newRecordBadge.classList.remove("show");
        raceResultBadge.className = "race-result-badge";
        btnOverBracket.style.display = "none";
        saveRowBox.style.display = "flex";
        saveStatusEl.textContent = "";
        btnSaveScore.disabled = false;
        btnSaveScore.textContent = "Save";

        if (showStartScreen) {
            MusicModule.stopMusic();
            StartModule.show();
        } else {
            StartModule.hide();
        }

        updateHud();
    }

    function startGameRun() {
        prepareRun(false);
        MusicModule.unlock();
        started = true;
        fish.velocity = fish.jump * 0.72;
        MusicModule.startMusic();
        MusicModule.playFlap();
        updateHud();
    }

    function startMultiplayerRace(config) {
        prepareRun(false);
        gameMode = config.mode || "race";
        isOnlineRace = Boolean(config.online);
        roundLabel = config.roundLabel || "";
        pipeRng = MultiplayerModule.createSeededRandom(config.seed || Date.now());
        opponent = {
            name: config.opponent.name || "RIVAL",
            fishId: config.opponent.fishId || "clownfish",
            icon: config.opponent.icon || "🐠",
            y: H * 0.42,
            vy: 0,
            rot: 0,
            score: 0,
            alive: true,
            skill: config.opponent.skill || 0.7,
            crashChance: config.opponent.crashChance || 0.04,
            jitter: config.opponent.jitter || 12,
            flapCooldown: 0,
            targetOffset: 0,
            isBot: !isOnlineRace
        };

        // Always start races on Level 1 speed/gap so 1v1 is fair
        currentLevel = LevelModule.getByNumber(1);
        StartModule.hide();
        updateHud();

        // 3 - 2 - 1 - GO countdown
        let count = 3;
        countingDown = true;
        countdownOverlay.textContent = String(count);
        countdownOverlay.classList.add("show");
        MusicModule.playClick();

        countdownTimer = setInterval(() => {
            count--;
            if (count > 0) {
                countdownOverlay.textContent = String(count);
                MusicModule.playClick();
            } else if (count === 0) {
                countdownOverlay.textContent = "GO!";
                MusicModule.playLevelUp();
                countingDown = false;
                started = true;
                fish.velocity = fish.jump * 0.68;
                MusicModule.startMusic();
            } else {
                clearCountdown();
            }
        }, 750);
    }

    function openOptionsMenu(tabId) {
        if (started && !gameOver && !paused && !isOnlineRace) {
            paused = true;
            pauseOverlay.classList.add("show");
            MusicModule.stopMusic();
            updateHud();
        }
        MenuModule.open(tabId, currentLevel.level, started);
    }

    function applyCharacterPhysics() {
        if (!fish) return;
        const char = CharacterModule.getCurrent();
        fish.gravity = fish.baseGravity * char.gravityMult;
        fish.jump = fish.baseJump * char.jumpMult;
    }

    function swim() {
        if (
            MenuModule.isOpen() ||
            AuthModule.isOpen() ||
            MultiplayerModule.isOpen() ||
            StartModule.isVisible() ||
            countingDown ||
            gameOver ||
            paused
        ) return;

        MusicModule.unlock();

        if (!started) {
            started = true;
            MusicModule.startMusic();
        }

        fish.velocity = fish.jump;
        MusicModule.playFlap();

        const char = CharacterModule.getCurrent();
        spawnBurst(fish.x - 14, fish.y + 4, [char.trailColor, "#e0f7fa"], 5, 1.9);
    }

    function togglePause() {
        if (!started || gameOver || MenuModule.isOpen() || AuthModule.isOpen() || MultiplayerModule.isOpen() || StartModule.isVisible()) return;
        if (isOnlineRace) {
            showToast("Cannot pause an online 1v1 match!");
            return;
        }
        paused = !paused;
        pauseOverlay.classList.toggle("show", paused);
        if (paused) MusicModule.stopMusic();
        else MusicModule.startMusic();
        updateHud();
    }

    function showResultModal({ title, badgeClass = "", badgeText = "", isRace = false, won = false, oppScore = 0 }) {
        gameOverTitle.textContent = title;
        raceResultBadge.className = "race-result-badge";
        if (badgeClass) {
            raceResultBadge.classList.add(badgeClass);
            raceResultBadge.textContent = badgeText;
        }

        const isNewBest = beatBest && score > 0;
        newRecordBadge.classList.toggle("show", isNewBest);

        if (isRace) {
            finalScoreLabel.textContent = "Your Score";
            finalBestLabel.textContent = opponent ? opponent.name : "Rival";
            finalScoreEl.textContent = score;
            finalBestEl.textContent = oppScore;
            btnRestart.textContent = isOnlineRace ? "⚔️ Rematch" : (gameMode === "tournament" ? "🔄 Rematch" : "⚔️ Race Again");
        } else {
            finalScoreLabel.textContent = "Score";
            finalBestLabel.textContent = "Best";
            finalScoreEl.textContent = score;
            finalBestEl.textContent = best;
            btnRestart.textContent = "🔄 Play Again";
        }

        finalLevelEl.textContent = `${currentLevel.level} (${currentLevel.name})`;

        // Show bracket button during local tournament
        if (gameMode === "tournament" && !isOnlineRace) {
            btnOverBracket.style.display = "inline-block";
            btnRestart.style.display = "none";
        } else {
            btnOverBracket.style.display = "none";
            btnRestart.style.display = "inline-block";
        }

        // Auto-save to logged-in account
        const signedIn = Boolean(AuthModule.getUser());
        if (signedIn) {
            saveRowBox.style.display = "none";
            saveStatusEl.textContent = "✅ Saved to account @" + AuthModule.getUser().username;
            AuthModule.recordRun({
                score,
                level: currentLevel.level,
                mode: gameMode,
                won,
                opponent: opponent ? opponent.name : null,
                characterIcon: CharacterModule.getCurrent().icon,
                seasonIcon: CurrentModule.getCurrent().icon
            });
            if (score > 0) {
                LeaderboardModule.addScore({
                    name: AuthModule.getDisplayName(),
                    score,
                    level: currentLevel.level,
                    characterIcon: CharacterModule.getCurrent().icon,
                    themeName: ThemeModule.getCurrent().name,
                    seasonIcon: CurrentModule.getCurrent().icon
                });
            }
        } else {
            saveRowBox.style.display = "flex";
            playerNameInput.value = LeaderboardModule.getPlayerName();
            if (score <= 0) {
                btnSaveScore.disabled = true;
                saveStatusEl.textContent = "Sign in to auto-save every run!";
            } else {
                btnSaveScore.disabled = false;
                saveStatusEl.textContent = "";
            }
        }

        gameOverPanel.classList.add("show");
        updateHud();
    }

    function endBotMatchWithPlayerWin() {
        if (gameOver || matchEnded || !opponent) return;
        matchEnded = true;
        gameOver = true;
        paused = false;
        clearCountdown();

        MusicModule.playLevelUp();
        MusicModule.stopMusic();
        spawnBurst(fish.x + 28, opponent.y, ["#00f5d4", "#ff5252", "#ffd93d"], 18, 3.8);
        spawnBurst(fish.x, fish.y, ["#ffd93d", "#69f0ae", "#ffffff"], 18, 4.2);

        if (beatBest && score > 0) {
            try { localStorage.setItem("flappyBest", String(best)); } catch {}
        }

        const oppScore = opponent.score || 0;
        let badgeClass = "win";
        let badgeText = `🏆 ${opponent.name.toUpperCase()} CRASHED — VICTORY!`;

        if (gameMode === "tournament") {
            const tr = MultiplayerModule.recordLocalTournamentResult(true, score, oppScore);
            if (tr && tr.champion) {
                badgeText = "🏆 TOURNAMENT CHAMPION!";
            } else if (tr && tr.advanced) {
                badgeText = `🏆 ADVANCED TO ${tr.nextRound.toUpperCase()}!`;
            }
        }

        showResultModal({
            title: "YOU WIN!",
            badgeClass,
            badgeText,
            isRace: true,
            won: true,
            oppScore
        });
    }

    function endGame() {
        if (gameOver) return;
        gameOver = true;
        paused = false;
        clearCountdown();

        MusicModule.playCrash();
        MusicModule.stopMusic();
        triggerShake(9, 16);
        spawnBurst(fish.x, fish.y, ["#ff5252", "#ffd93d", "#e0f7fa"], 18, 4.4);

        if (beatBest && score > 0) {
            try { localStorage.setItem("flappyBest", String(best)); } catch {}
        }

        // Handle Online 1v1 Race crash
        if (gameMode !== "solo" && isOnlineRace) {
            MultiplayerModule.sendState({
                y: fish.y,
                rot: fish.rotation,
                score,
                alive: false,
                fishId: CharacterModule.getCurrent().id
            });
            if (opponent && opponent.alive && score >= opponent.score) {
                showToast("Waiting for rival to finish...", 3000);
                // Show provisional waiting panel until server sends race:end
                gameOverTitle.textContent = "CRASHED!";
                raceResultBadge.className = "race-result-badge tie";
                raceResultBadge.textContent = "⏳ WAITING FOR RIVAL...";
                finalScoreLabel.textContent = "Your Score";
                finalBestLabel.textContent = opponent.name;
                finalScoreEl.textContent = score;
                finalBestEl.textContent = opponent.score;
                finalLevelEl.textContent = `${currentLevel.level} (${currentLevel.name})`;
                saveRowBox.style.display = "none";
                gameOverPanel.classList.add("show");
                updateHud();
                return;
            }
            return;
        }

        // Handle Offline AI 1v1 Race or Tournament when PLAYER crashes first
        if (gameMode !== "solo" && !isOnlineRace && opponent) {
            matchEnded = true;
            const oppScore = opponent.score || 0;
            const won = !opponent.alive;

            let badgeClass = won ? "win" : "lose";
            let badgeText = won ? "🏆 VICTORY!" : "DEFEAT";

            if (gameMode === "tournament") {
                const tr = MultiplayerModule.recordLocalTournamentResult(won, score, oppScore);
                if (tr && tr.champion) {
                    badgeClass = "win";
                    badgeText = "🏆 TOURNAMENT CHAMPION!";
                } else if (tr && tr.advanced) {
                    badgeText = `🏆 ADVANCED TO ${tr.nextRound.toUpperCase()}!`;
                } else if (tr && tr.eliminated) {
                    badgeText = "KNOCKED OUT";
                }
            }

            showResultModal({
                title: won ? "YOU WIN!" : "DEFEAT",
                badgeClass,
                badgeText,
                isRace: true,
                won,
                oppScore
            });
            return;
        }

        // Solo game over
        showResultModal({
            title: "GAME OVER",
            isRace: false
        });
    }

    function finishRaceByServer(msg) {
        if (matchEnded) return;
        matchEnded = true;
        gameOver = true;
        paused = false;
        clearCountdown();
        MusicModule.stopMusic();

        const badgeClass = msg.won ? "win" : msg.tie ? "tie" : "lose";
        const badgeText = msg.won ? "🏆 VICTORY!" : msg.tie ? "🤝 DRAW!" : "DEFEAT";

        showResultModal({
            title: msg.won ? "YOU WIN!" : msg.tie ? "TIE MATCH" : "DEFEAT",
            badgeClass,
            badgeText,
            isRace: true,
            won: msg.won,
            oppScore: msg.oppScore ?? (opponent ? opponent.score : 0)
        });
    }

    // ==========================================
    // PIPES & COLLISION
    // ==========================================

    function createPipe() {
        const gap = currentLevel.gap;
        const minTop = 82; // leave clean room under in-screen HUD
        const maxTop = H - GROUND_HEIGHT - gap - 66;
        const baseTop = pipeRng() * Math.max(40, maxTop - minTop) + minTop;

        pipes.push({
            x: W + 16,
            baseTop,
            top: baseTop,
            bottom: baseTop + gap,
            gap,
            width: PIPE_WIDTH,
            passed: false,
            oppPassed: false,
            moving: currentLevel.movingPipes,
            moveSpeed: currentLevel.moveSpeed,
            moveRange: currentLevel.moveRange,
            phase: pipeRng() * Math.PI * 2
        });
    }

    function circleRectHit(cx, cy, r, rx, ry, rw, rh) {
        const closestX = Math.max(rx, Math.min(cx, rx + rw));
        const closestY = Math.max(ry, Math.min(cy, ry + rh));
        const dx = cx - closestX;
        const dy = cy - closestY;
        return (dx * dx + dy * dy) < (r * r);
    }

    function checkPipeCollision(pipe, radius) {
        const fx = fish.x;
        const fy = fish.y;

        const upperBodyHit = circleRectHit(fx, fy, radius, pipe.x, 0, pipe.width, Math.max(0, pipe.top - CAP_HEIGHT));
        const upperCapHit = circleRectHit(fx, fy, radius, pipe.x - CAP_EXTEND, pipe.top - CAP_HEIGHT, pipe.width + CAP_EXTEND * 2, CAP_HEIGHT);

        const lowerTop = pipe.bottom;
        const lowerCapHit = circleRectHit(fx, fy, radius, pipe.x - CAP_EXTEND, lowerTop, pipe.width + CAP_EXTEND * 2, CAP_HEIGHT);
        const lowerBodyHit = circleRectHit(fx, fy, radius, pipe.x, lowerTop + CAP_HEIGHT, pipe.width, H - GROUND_HEIGHT - (lowerTop + CAP_HEIGHT));

        return upperBodyHit || upperCapHit || lowerCapHit || lowerBodyHit;
    }

    // ==========================================
    // UPDATE SIMULATION
    // ==========================================

    function update() {
        const gfx = GraphicsModule.getSettings();

        if (!paused && !gameOver) {
            bubbles.forEach(b => {
                b.wobble += 0.03;
                b.y -= b.speedY * (started ? 1.1 : 0.6);
                b.x += Math.sin(b.wobble) * 0.25 - (started ? 0.45 : 0.1);
                if (b.y < -15) {
                    b.y = H - GROUND_HEIGHT + 12;
                    b.x = Math.random() * W;
                }
                if (b.x < -15) b.x = W + 10;
            });
        }

        if (!started || paused || gameOver || countingDown) {
            if ((!started || countingDown) && !gameOver) {
                fish.y = H * 0.42 + Math.sin(frame * 0.06) * 9;
                fish.rotation = Math.sin(frame * 0.06) * 0.08;
                if (opponent && opponent.isBot) {
                    opponent.y = H * 0.42 + Math.sin(frame * 0.06 + 1.2) * 9;
                }
            }
            updateEffects();
            return;
        }

        // Player fish physics
        fish.velocity += fish.gravity;
        fish.velocity = Math.min(fish.velocity, 10.5);
        fish.y += fish.velocity;
        fish.rotation = Math.min(0.75, Math.max(-0.48, fish.velocity * 0.08));

        // Bubble trail
        if (gfx.particles) {
            if (frame % 3 === 0) {
                trail.push({
                    x: fish.x - 16,
                    y: fish.y + (Math.random() - 0.5) * 6,
                    r: Math.random() * 3 + 2.2,
                    life: 1
                });
                if (trail.length > 16) trail.shift();
            }
        } else {
            trail.length = 0;
        }

        const spd = currentLevel.pipeSpeed;
        groundOffset = (groundOffset + spd) % 32;
        parallaxFar = (parallaxFar + spd * 0.16) % W;
        parallaxNear = (parallaxNear + spd * 0.36) % W;

        // Spawn pipes
        pipeTimer++;
        if (pipeTimer >= currentLevel.spawnFrames) {
            createPipe();
            pipeTimer = 0;
        }

        // Step local AI bot opponent
        if (opponent && opponent.isBot && opponent.alive) {
            MultiplayerModule.stepBot(opponent, pipes, fish.x, H - GROUND_HEIGHT);
        }

        const hitRadius = gfx.hitboxRadius;

        for (const pipe of pipes) {
            pipe.x -= spd;

            if (pipe.moving) {
                pipe.phase += 0.025 * pipe.moveSpeed;
                const offset = Math.sin(pipe.phase) * pipe.moveRange;
                const clampedTop = Math.max(80, Math.min(H - GROUND_HEIGHT - pipe.gap - 50, pipe.baseTop + offset));
                pipe.top = clampedTop;
                pipe.bottom = clampedTop + pipe.gap;
            }

            // Player score
            if (!pipe.passed && pipe.x + pipe.width < fish.x) {
                pipe.passed = true;
                score++;
                MusicModule.playScore();
                spawnFloatText(fish.x + 12, fish.y - 24, "+1", "#ffd93d");

                if (score > best) {
                    best = score;
                    beatBest = true;
                }

                // Level progression (disabled in online races so both stay matched)
                if (gameMode === "solo") {
                    const newLvl = LevelModule.getForScore(score);
                    if (newLvl.level > currentLevel.level) {
                        currentLevel = newLvl;
                        MusicModule.playLevelUp();
                        showToast(`⭐ Level ${currentLevel.level}: ${currentLevel.name}!`);
                        spawnBurst(fish.x, fish.y, [currentLevel.color, "#ffffff", "#ffd93d"], 18, 4.2);
                        MenuModule.renderLevels(currentLevel.level, started);
                    }
                }

                if (CurrentModule.cycleByScore(score)) {
                    const w = CurrentModule.getCurrent();
                    showToast(`${w.icon} Current shifted: ${w.name}!`);
                    MenuModule.renderWaters();
                }

                updateHud();
            }

            // Bot opponent passing pipe
            if (opponent && opponent.isBot && opponent.alive && !pipe.oppPassed && pipe.x + pipe.width < fish.x) {
                pipe.oppPassed = true;
                if (Math.random() < opponent.crashChance) {
                    opponent.alive = false;
                    updateHud();
                    endBotMatchWithPlayerWin();
                    return;
                } else {
                    opponent.score++;
                }
                updateHud();
            }

            if (checkPipeCollision(pipe, hitRadius)) {
                endGame();
                return;
            }
        }

        pipes = pipes.filter(p => p.x + p.width + 20 > 0);

        if (fish.y + hitRadius >= H - GROUND_HEIGHT) {
            fish.y = H - GROUND_HEIGHT - hitRadius;
            endGame();
        } else if (fish.y - hitRadius <= 0) {
            fish.y = hitRadius;
            fish.velocity = Math.max(0, fish.velocity);
        }

        // Stream live state to online opponent (~20Hz)
        if (isOnlineRace && !gameOver) {
            const now = performance.now();
            if (now - lastSendTime >= 50) {
                lastSendTime = now;
                MultiplayerModule.sendState({
                    y: Math.round(fish.y),
                    rot: Number(fish.rotation.toFixed(2)),
                    score,
                    alive: true,
                    fishId: CharacterModule.getCurrent().id
                });
            }
        }

        updateEffects();
    }

    function updateEffects() {
        for (let i = fxParticles.length - 1; i >= 0; i--) {
            const p = fxParticles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.08;
            p.life -= p.decay;
            if (p.life <= 0) fxParticles.splice(i, 1);
        }

        for (let i = floatTexts.length - 1; i >= 0; i--) {
            const t = floatTexts[i];
            t.y -= 1.1;
            t.life -= 0.025;
            if (t.life <= 0) floatTexts.splice(i, 1);
        }

        for (let i = trail.length - 1; i >= 0; i--) {
            trail[i].x -= 1.4;
            trail[i].y -= 0.6;
            trail[i].life -= 0.04;
            if (trail[i].life <= 0) trail.splice(i, 1);
        }

        if (shakeTime > 0) shakeTime--;
    }

    // ==========================================
    // RENDERING
    // ==========================================

    function drawBackground(theme, gfx) {
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, theme.sky[0]);
        grad.addColorStop(1, theme.sky[1]);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        if (gfx.shadows) {
            ctx.save();
            ctx.globalAlpha = 0.07;
            ctx.fillStyle = "#e0fbff";
            for (let i = 0; i < 4; i++) {
                const rx = ((frame * 0.2 + i * 115) % (W + 140)) - 70;
                ctx.beginPath();
                ctx.moveTo(rx, 0);
                ctx.lineTo(rx + 36, 0);
                ctx.lineTo(rx - 52, H);
                ctx.lineTo(rx - 88, H);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();
        }

        if (theme.stars) {
            stars.forEach(s => {
                const alpha = 0.35 + Math.abs(Math.sin(frame * 0.03 + s.twinkle)) * 0.65;
                ctx.fillStyle = `rgba(200, 255, 250, ${alpha.toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
                ctx.fill();
            });
        }

        const cel = theme.celestial;
        if (gfx.shadows) {
            const glowGrad = ctx.createRadialGradient(cel.x, cel.y, cel.r * 0.4, cel.x, cel.y, cel.r * 2.4);
            glowGrad.addColorStop(0, cel.glow);
            glowGrad.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = glowGrad;
            ctx.beginPath();
            ctx.arc(cel.x, cel.y, cel.r * 2.4, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = cel.color;
        ctx.beginPath();
        ctx.arc(cel.x, cel.y, cel.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (gfx.clouds) {
            bubbles.forEach(b => {
                ctx.save();
                ctx.fillStyle = theme.cloudColor;
                ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
                ctx.beginPath();
                ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.32, b.r * 0.22, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            });
        }

        if (gfx.parallax) {
            if (theme.scenery === "city") drawRuinsParallax(theme);
            else drawReefParallax(theme);
        }
    }

    function drawReefParallax(theme) {
        ctx.fillStyle = theme.hillsFar;
        for (let rep = 0; rep < 2; rep++) {
            const ox = rep * W - parallaxFar;
            ctx.beginPath();
            ctx.moveTo(ox, H - GROUND_HEIGHT);
            ctx.quadraticCurveTo(ox + 95, H - 220, ox + 190, H - 140);
            ctx.quadraticCurveTo(ox + 285, H - 235, ox + W, H - GROUND_HEIGHT);
            ctx.closePath();
            ctx.fill();
        }

        ctx.fillStyle = theme.hillsNear;
        for (let rep = 0; rep < 2; rep++) {
            const ox = rep * W - parallaxNear;
            ctx.beginPath();
            ctx.moveTo(ox, H - GROUND_HEIGHT);
            ctx.quadraticCurveTo(ox + 75, H - 145, ox + 160, H - 98);
            ctx.quadraticCurveTo(ox + 270, H - 165, ox + W, H - GROUND_HEIGHT);
            ctx.closePath();
            ctx.fill();
        }
    }

    function drawRuinsParallax(theme) {
        const baseY = H - GROUND_HEIGHT;
        ctx.fillStyle = theme.hillsFar;
        for (let rep = 0; rep < 2; rep++) {
            const shift = rep * (W + 120) - parallaxFar * 0.6;
            for (let i = 0; i < skyline.length; i += 2) {
                const b = skyline[i];
                ctx.fillRect(b.x + shift, baseY - b.h * 1.12, b.w + 8, b.h * 1.12);
            }
        }

        for (let rep = 0; rep < 2; rep++) {
            const shift = rep * (W + 120) - parallaxNear * 0.9;
            skyline.forEach((b, idx) => {
                const bx = b.x + shift;
                const by = baseY - b.h;
                ctx.fillStyle = theme.hillsNear;
                ctx.fillRect(bx, by, b.w, b.h);

                ctx.fillStyle = idx % 3 === 0 ? "rgba(0, 245, 212, 0.24)" : "rgba(255, 234, 0, 0.18)";
                for (let wy = by + 10; wy < baseY - 14; wy += 14) {
                    for (let wx = bx + 5; wx < bx + b.w - 7; wx += 9) {
                        if ((wx + wy + idx) % 3 !== 0) {
                            ctx.fillRect(wx, wy, 4, 6);
                        }
                    }
                }
            });
        }
    }

    function drawPipeSegment(x, y, width, height, upsideDown, theme, gfx) {
        if (height <= 0) return;
        ctx.save();
        if (gfx.shadows && theme.id === "neon") {
            ctx.shadowColor = theme.pipeHighlight;
            ctx.shadowBlur = 10;
        }
        ctx.fillStyle = theme.pipeBody;
        ctx.fillRect(x, y, width, height);

        ctx.fillStyle = theme.pipeHighlight;
        ctx.fillRect(x + 7, y, 9, height);

        ctx.fillStyle = theme.pipeDark;
        ctx.fillRect(x + width - 8, y, 8, height);

        const capY = upsideDown ? y + height - CAP_HEIGHT : y;
        ctx.fillStyle = theme.pipeCap;
        ctx.fillRect(x - CAP_EXTEND, capY, width + CAP_EXTEND * 2, CAP_HEIGHT);

        ctx.strokeStyle = theme.pipeBorder;
        ctx.lineWidth = 2;
        ctx.strokeRect(x - CAP_EXTEND, capY, width + CAP_EXTEND * 2, CAP_HEIGHT);
        ctx.restore();
    }

    function drawPipes(theme, gfx) {
        pipes.forEach(p => {
            drawPipeSegment(p.x, 0, p.width, p.top, true, theme, gfx);
            drawPipeSegment(p.x, p.bottom, p.width, H - GROUND_HEIGHT - p.bottom, false, theme, gfx);
        });
    }

    function drawGround(theme) {
        const gy = H - GROUND_HEIGHT;
        ctx.fillStyle = theme.groundTop;
        ctx.fillRect(0, gy, W, 12);

        ctx.fillStyle = theme.groundSoil;
        ctx.fillRect(0, gy + 12, W, GROUND_HEIGHT - 12);

        ctx.fillStyle = theme.groundAccent;
        for (let x = -32; x < W + 32; x += 32) {
            ctx.fillRect(x - groundOffset, gy, 16, 6);
        }

        ctx.fillStyle = theme.groundPattern;
        for (let x = -32; x < W + 32; x += 32) {
            ctx.fillRect(x - groundOffset, gy + 24, 16, 6);
        }

        CurrentModule.drawSeafloor(ctx, W, H, GROUND_HEIGHT, frame);
    }

    function drawOpponentGhost() {
        if (gameMode === "solo" || !opponent) return;
        const oppChar = CharacterModule.characters[opponent.fishId] || CharacterModule.characters.clownfish;
        const gx = fish.x + 28;
        const gy = opponent.y;

        ctx.save();
        ctx.globalAlpha = opponent.alive ? 0.48 : 0.2;
        ctx.translate(gx, gy);
        ctx.rotate(opponent.rot || 0);
        oppChar.draw(ctx, frame, Math.sin(frame * 0.3) * 4);
        ctx.restore();

        // Rival name tag above ghost fish
        ctx.save();
        ctx.font = "bold 10px 'Segoe UI', Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
        const label = opponent.alive ? `${opponent.name} (${opponent.score})` : `${opponent.name} ✖`;
        const tw = ctx.measureText(label).width + 10;
        ctx.beginPath();
        ctx.roundRect(gx - tw / 2, gy - 32, tw, 16, 6);
        ctx.fill();
        ctx.fillStyle = opponent.alive ? "#80ffdb" : "#ff8a80";
        ctx.fillText(label, gx, gy - 20);
        ctx.restore();
    }

    function drawFishAndEffects(gfx) {
        const char = CharacterModule.getCurrent();

        // Draw rival ghost behind player fish
        drawOpponentGhost();

        trail.forEach(pt => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, pt.life * 0.68);
            ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
            ctx.strokeStyle = char.trailColor;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        });

        const finWave = Math.sin(frame * (started && !paused ? 0.34 : 0.14)) * 5;
        ctx.save();
        ctx.translate(fish.x, fish.y);
        ctx.rotate(fish.rotation);
        if (gfx.shadows) {
            ctx.shadowColor = "rgba(0,0,0,0.3)";
            ctx.shadowBlur = 8;
            ctx.shadowOffsetY = 4;
        }
        char.draw(ctx, frame, finWave);
        ctx.restore();

        if (gfx.showHitbox) {
            ctx.save();
            ctx.strokeStyle = "#00f5d4";
            ctx.fillStyle = "rgba(0, 245, 212, 0.22)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(fish.x, fish.y, gfx.hitboxRadius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#ff2a85";
            ctx.beginPath();
            ctx.arc(fish.x, fish.y, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        fxParticles.forEach(p => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        floatTexts.forEach(t => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, t.life);
            ctx.font = "bold 20px 'Segoe UI', Arial, sans-serif";
            ctx.textAlign = "center";
            ctx.strokeStyle = "rgba(0,0,0,0.55)";
            ctx.lineWidth = 3;
            ctx.strokeText(t.text, t.x, t.y);
            ctx.fillStyle = t.color;
            ctx.fillText(t.text, t.x, t.y);
            ctx.restore();
        });
    }

    function drawFpsCounter() {
        ctx.save();
        ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
        ctx.beginPath();
        ctx.roundRect(8, H - GROUND_HEIGHT - 28, 68, 22, 6);
        ctx.fill();
        ctx.font = "bold 11px monospace";
        ctx.fillStyle = fpsValue >= 50 ? "#69f0ae" : fpsValue >= 30 ? "#ffd740" : "#ff5252";
        ctx.fillText(`FPS: ${fpsValue}`, 16, H - GROUND_HEIGHT - 13);
        ctx.restore();
    }

    function loop(now) {
        frame++;
        const dt = now - lastTime;
        lastTime = now;
        fpsFrames++;
        fpsTimer += dt;
        if (fpsTimer >= 500) {
            fpsValue = Math.round((fpsFrames * 1000) / fpsTimer);
            fpsFrames = 0;
            fpsTimer = 0;
        }

        const theme = ThemeModule.getCurrent();
        const gfx = GraphicsModule.getSettings();

        update();

        ctx.save();
        if (shakeTime > 0) {
            const sx = (Math.random() - 0.5) * shakeMag * (shakeTime / 16);
            const sy = (Math.random() - 0.5) * shakeMag * (shakeTime / 16);
            ctx.translate(sx, sy);
        }

        drawBackground(theme, gfx);
        CurrentModule.updateAndDraw(ctx, W, H - GROUND_HEIGHT, frame, gfx.particles ? gfx.weatherDensity : 0);
        drawPipes(theme, gfx);
        drawGround(theme);
        drawFishAndEffects(gfx);

        if (gfx.showFps) drawFpsCounter();
        ctx.restore();

        requestAnimationFrame(loop);
    }

    // ==========================================
    // INPUT & EVENTS
    // ==========================================

    canvas.addEventListener("pointerdown", e => {
        e.preventDefault();
        swim();
    });

    btnPause.addEventListener("click", e => {
        e.stopPropagation();
        MusicModule.playClick();
        togglePause();
    });

    btnResume.addEventListener("click", () => {
        MusicModule.playClick();
        togglePause();
    });

    btnPauseOptions.addEventListener("click", () => {
        MusicModule.playClick();
        openOptionsMenu();
    });

    btnPauseMenu.addEventListener("click", () => {
        MusicModule.playClick();
        prepareRun(true);
    });

    btnRestart.addEventListener("click", () => {
        MusicModule.playClick();
        if (gameMode === "race" && isOnlineRace) {
            if (MultiplayerModule.requestRematch()) {
                btnRestart.textContent = "⏳ Waiting...";
                return;
            }
        }
        if (gameMode !== "solo") {
            gameOverPanel.classList.remove("show");
            MultiplayerModule.open(gameMode === "tournament" ? "tournament" : "race");
        } else {
            startGameRun();
        }
    });

    btnOverBracket.addEventListener("click", () => {
        MusicModule.playClick();
        gameOverPanel.classList.remove("show");
        prepareRun(true);
        MultiplayerModule.open("tournament");
    });

    btnOverMenu.addEventListener("click", () => {
        MusicModule.playClick();
        prepareRun(true);
    });

    btnSaveScore.addEventListener("click", () => {
        if (scoreSavedForRun || score <= 0) return;
        MusicModule.playClick();
        const result = LeaderboardModule.addScore({
            name: playerNameInput.value,
            score,
            level: currentLevel.level,
            characterIcon: CharacterModule.getCurrent().icon,
            themeName: ThemeModule.getCurrent().name,
            seasonIcon: CurrentModule.getCurrent().icon
        });
        if (result.saved) {
            scoreSavedForRun = true;
            btnSaveScore.disabled = true;
            btnSaveScore.textContent = "Saved ✓";
            saveStatusEl.textContent = "Added to leaderboard!";
            best = getActiveBest();
            updateHud();
            MenuModule.renderLeaderboard();
        }
    });

    document.addEventListener("keydown", e => {
        const typing = document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName);
        if (typing) return;

        if (e.code === "Escape") {
            if (AuthModule.isOpen()) { AuthModule.close(); return; }
            if (MultiplayerModule.isOpen()) { MultiplayerModule.close(); return; }
            if (MenuModule.isOpen()) { MenuModule.close(); return; }
            togglePause();
            return;
        }

        if (MenuModule.isOpen() || AuthModule.isOpen() || MultiplayerModule.isOpen()) return;

        if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
            e.preventDefault();
            if (StartModule.isVisible() || gameOver) return;
            swim();
        } else if (e.code === "KeyP") {
            togglePause();
        } else if (e.code === "KeyM") {
            const audio = MusicModule.getSettings();
            MusicModule.setMusicOn(!audio.musicOn);
            MenuModule.renderMusic();
            updateHud();
        } else if (e.code === "KeyR" && gameOver && gameMode === "solo") {
            startGameRun();
        }
    });

    // ==========================================
    // BOOTSTRAP ALL MODULES
    // ==========================================

    ThemeModule.applyCssVars();
    CurrentModule.seedParticles(W, H - GROUND_HEIGHT, GraphicsModule.getSettings().weatherDensity);

    AuthModule.init({
        onAuthChange: user => {
            best = getActiveBest();
            updateHud();
            if (user && MenuModule.isOpen()) {
                MenuModule.renderLeaderboard();
            }
        },
        onToast: msg => showToast(msg)
    });

    MultiplayerModule.init({
        onStartRace: cfg => startMultiplayerRace(cfg),
        onOpponentUpdate: data => {
            if (!opponent) return;
            const wasAlive = opponent.alive;
            opponent.y = data.y;
            opponent.rot = data.rot;
            opponent.score = data.score;
            opponent.alive = data.alive;
            if (data.fishId) opponent.fishId = data.fishId;
            if (data.name) opponent.name = data.name;
            if (wasAlive && !opponent.alive) {
                showToast(`💥 ${opponent.name} crashed at ${opponent.score}!`);
            }
            updateHud();
        },
        onRaceEnd: msg => finishRaceByServer(msg),
        onTournamentChampion: msg => {
            showToast(msg.isMe ? "🏆 YOU WON THE TOURNAMENT!" : `🏆 ${msg.champion} won the tournament!`, 3200);
        },
        onRematchInvite: msg => {
            if (gameOver && isOnlineRace) {
                btnRestart.textContent = `⚔️ Accept (${msg.fromName})`;
            }
        },
        onToast: msg => showToast(msg)
    });

    StartModule.init({
        onStart: () => startGameRun(),
        onMultiplayer: () => MultiplayerModule.open("race"),
        onOptions: () => openOptionsMenu(),
        onAccount: () => AuthModule.open(),
        onExit: () => MusicModule.stopMusic(),
        onReturn: () => prepareRun(true)
    });

    MenuModule.init({
        onChange: () => updateHud(),
        onCharacterChange: () => applyCharacterPhysics(),
        onLevelChange: picked => {
            if (!started) currentLevel = LevelModule.getByNumber(picked);
            else showToast(`Next run starts at LV ${picked}`);
            updateHud();
        },
        onLeaderboardClear: () => {
            best = getActiveBest(false);
            updateHud();
        },
        onToast: msg => showToast(msg),
        onClose: () => updateHud()
    });

    prepareRun(true);
    requestAnimationFrame(loop);
})();
