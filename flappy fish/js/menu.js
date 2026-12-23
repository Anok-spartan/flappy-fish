// ==========================================
// MODULE: OPTIONS MENU (js/menu.js)
// Modal tabbed menu for Theme, Waters, Fish,
// Levels, Music, Leaderboard & Graphics
// ==========================================

window.MenuModule = (() => {
    let modalEl = null;
    let activeTab = "panelThemes";
    let callbacks = {
        onChange: () => {},
        onCharacterChange: () => {},
        onLevelChange: () => {},
        onThemeChange: () => {},
        onWaterChange: () => {},
        onLeaderboardClear: () => {},
        onClose: () => {},
        onToast: () => {}
    };

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function init(opts = {}) {
        callbacks = { ...callbacks, ...opts };
        modalEl = document.getElementById("optionsModal");
        if (!modalEl) return;

        modalEl.innerHTML = `
            <div class="menu-dialog" role="dialog" aria-modal="true" aria-label="Options Menu">
                <header class="menu-header">
                    <h2>⚙️ Options</h2>
                    <button id="btnCloseOptions" class="icon-btn" title="Close Menu (Esc)">✖</button>
                </header>

                <nav class="tab-bar" role="tablist">
                    <button class="tab-btn active" data-tab="panelThemes">🎨<span>Theme</span></button>
                    <button class="tab-btn" data-tab="panelWaters">🌊<span>Waters</span></button>
                    <button class="tab-btn" data-tab="panelCharacters">🐠<span>Fish</span></button>
                    <button class="tab-btn" data-tab="panelLevels">⭐<span>Levels</span></button>
                    <button class="tab-btn" data-tab="panelMusic">🎵<span>Music</span></button>
                    <button class="tab-btn" data-tab="panelLeaderboard">🏆<span>Ranks</span></button>
                    <button class="tab-btn" data-tab="panelGraphics">🖥️<span>Graphics</span></button>
                </nav>

                <div class="panel-body">
                    <div id="panelThemes" class="tab-panel active"></div>
                    <div id="panelWaters" class="tab-panel"></div>
                    <div id="panelCharacters" class="tab-panel"></div>
                    <div id="panelLevels" class="tab-panel"></div>
                    <div id="panelMusic" class="tab-panel"></div>
                    <div id="panelLeaderboard" class="tab-panel"></div>
                    <div id="panelGraphics" class="tab-panel"></div>
                </div>

                <footer class="menu-footer">
                    <button id="btnDoneOptions" class="primary-btn">Done</button>
                </footer>
            </div>
        `;

        // Close handlers
        document.getElementById("btnCloseOptions").addEventListener("click", () => {
            if (window.MusicModule) MusicModule.playClick();
            close();
        });
        document.getElementById("btnDoneOptions").addEventListener("click", () => {
            if (window.MusicModule) MusicModule.playClick();
            close();
        });
        modalEl.addEventListener("click", e => {
            if (e.target === modalEl) {
                if (window.MusicModule) MusicModule.playClick();
                close();
            }
        });

        // Tabs
        modalEl.querySelectorAll(".tab-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                if (window.MusicModule) MusicModule.playClick();
                switchTab(btn.dataset.tab);
            });
        });

        renderAll();
    }

    function switchTab(tabId) {
        if (!modalEl) return;
        activeTab = tabId;
        modalEl.querySelectorAll(".tab-btn").forEach(b => {
            b.classList.toggle("active", b.dataset.tab === tabId);
        });
        modalEl.querySelectorAll(".tab-panel").forEach(p => {
            p.classList.toggle("active", p.id === tabId);
        });
    }

    function open(tabId, currentLevelNum, isStarted = false) {
        if (!modalEl) return;
        renderAll(currentLevelNum, isStarted);
        if (tabId) switchTab(tabId);
        modalEl.classList.add("show");
    }

    function close() {
        if (!modalEl) return;
        modalEl.classList.remove("show");
        callbacks.onClose();
    }

    function isOpen() {
        return Boolean(modalEl && modalEl.classList.contains("show"));
    }

    function renderAll(currentLevelNum, isStarted = false) {
        renderThemes();
        renderWaters();
        renderCharacters();
        renderLevels(currentLevelNum, isStarted);
        renderMusic();
        renderLeaderboard();
        renderGraphics();
    }

    function renderThemes() {
        const container = document.getElementById("panelThemes");
        if (!container) return;
        const activeId = ThemeModule.getCurrent().id;

        container.innerHTML = ThemeModule.list.map(t => `
            <button class="option-card ${t.id === activeId ? "active" : ""}" data-theme="${t.id}">
                <span class="swatch" style="background:${t.swatch}"></span>
                <span class="opt-info">
                    <strong>${t.icon} ${t.name}</strong>
                    <small>${t.scenery === "city" ? "Underwater ruins" : "Ocean hills"} • ${t.musicMood}</small>
                </span>
            </button>
        `).join("");

        container.querySelectorAll("[data-theme]").forEach(btn => {
            btn.addEventListener("click", () => {
                MusicModule.playClick();
                ThemeModule.setTheme(btn.dataset.theme);
                MusicModule.onThemeChanged();
                renderThemes();
                renderMusic();
                callbacks.onThemeChange();
                callbacks.onChange();
            });
        });
    }

    function renderWaters() {
        const container = document.getElementById("panelWaters");
        if (!container) return;
        const activeId = CurrentModule.getCurrent().id;
        const auto = CurrentModule.isAutoCycle();

        container.innerHTML = `
            <label class="toggle-row">
                <span>🌊 Auto-shift every 10 pts</span>
                <input type="checkbox" id="chkAutoWater" ${auto ? "checked" : ""}>
            </label>
            <div class="grid-2">
                ${CurrentModule.list.map(w => `
                    <button class="season-card ${w.id === activeId ? "active" : ""}" data-water="${w.id}">
                        <span class="big-icon">${w.icon}</span>
                        <strong>${w.name}</strong>
                        <small>${w.desc}</small>
                    </button>
                `).join("")}
            </div>
        `;

        document.getElementById("chkAutoWater").addEventListener("change", e => {
            MusicModule.playClick();
            CurrentModule.setAutoCycle(e.target.checked);
            if (e.target.checked) callbacks.onToast("🌊 Auto ocean currents enabled!");
        });

        container.querySelectorAll("[data-water]").forEach(btn => {
            btn.addEventListener("click", () => {
                MusicModule.playClick();
                CurrentModule.setWater(btn.dataset.water);
                renderWaters();
                callbacks.onWaterChange();
                callbacks.onChange();
            });
        });
    }

    function renderCharacters() {
        const container = document.getElementById("panelCharacters");
        if (!container) return;
        const activeId = CharacterModule.getCurrent().id;

        container.innerHTML = `<div class="grid-2">${CharacterModule.list.map(c => `
            <button class="char-card ${c.id === activeId ? "active" : ""}" data-char="${c.id}">
                <canvas class="char-preview" width="68" height="52" data-preview="${c.id}"></canvas>
                <strong>${c.name}</strong>
                <small>${c.trait}</small>
            </button>
        `).join("")}</div>`;

        container.querySelectorAll(".char-preview").forEach(cv => {
            CharacterModule.renderPreview(cv, cv.dataset.preview);
        });

        container.querySelectorAll("[data-char]").forEach(btn => {
            btn.addEventListener("click", () => {
                MusicModule.playClick();
                CharacterModule.setCharacter(btn.dataset.char);
                renderCharacters();
                callbacks.onCharacterChange();
                callbacks.onChange();
            });
        });
    }

    function renderLevels(currentLevelNum, isStarted) {
        const container = document.getElementById("panelLevels");
        if (!container) return;
        const startLvl = LevelModule.getStartLevel().level;
        const activeLvl = currentLevelNum || startLvl;

        container.innerHTML = `
            <p class="panel-hint">Pick your starting level. Levels auto-advance as you score!</p>
            <div class="level-list">
                ${LevelModule.list.map(l => {
                    const isStart = l.level === startLvl;
                    const isActive = l.level === activeLvl;
                    return `
                        <button class="level-card ${isStart ? "active" : ""} ${isActive ? "playing" : ""}" data-level="${l.level}">
                            <span class="lvl-badge" style="background:${l.color}">LV ${l.level}</span>
                            <span class="opt-info">
                                <strong>${l.name} ${isActive && isStarted ? "• NOW" : ""}</strong>
                                <small>Speed ${l.pipeSpeed.toFixed(1)} • Gap ${l.gap}px ${l.movingPipes ? "• Moving" : ""}</small>
                            </span>
                            <span class="lvl-req">${l.minScore === 0 ? "Start" : l.minScore + "+ pts"}</span>
                        </button>
                    `;
                }).join("")}
            </div>
        `;

        container.querySelectorAll("[data-level]").forEach(btn => {
            btn.addEventListener("click", () => {
                MusicModule.playClick();
                const picked = Number(btn.dataset.level);
                LevelModule.setStartLevel(picked);
                callbacks.onLevelChange(picked);
                renderLevels(isStarted ? activeLvl : picked, isStarted);
                callbacks.onChange();
            });
        });
    }

    function renderMusic() {
        const container = document.getElementById("panelMusic");
        if (!container) return;
        const a = MusicModule.getSettings();
        const activeTrack = MusicModule.getActiveTrack();

        container.innerHTML = `
            <label class="toggle-row">
                <span>🎵 Background Music</span>
                <input type="checkbox" id="chkMusic" ${a.musicOn ? "checked" : ""}>
            </label>
            <label class="toggle-row">
                <span>🔊 Sound Effects</span>
                <input type="checkbox" id="chkSfx" ${a.sfxOn ? "checked" : ""}>
            </label>
            <div class="slider-block">
                <div class="slider-head">
                    <span>Master Volume</span>
                    <strong id="volVal">${Math.round(a.volume * 100)}%</strong>
                </div>
                <input type="range" id="rngVolume" min="0" max="100" value="${Math.round(a.volume * 100)}">
            </div>
            <div class="slider-block">
                <span class="slider-label">Music Track</span>
                <div class="pill-group">
                    ${[
                        ["auto", "Auto"],
                        ["bright", "Sunny"],
                        ["chill", "Chill"],
                        ["arcade", "Arcade"],
                        ["lofi", "Lo-Fi"]
                    ].map(([id, label]) => `
                        <button class="pill-btn ${a.trackMode === id ? "active" : ""}" data-track="${id}">${label}</button>
                    `).join("")}
                </div>
                <small class="track-now">Now set: <strong>${activeTrack.name}</strong></small>
            </div>
        `;

        document.getElementById("chkMusic").addEventListener("change", e => {
            MusicModule.setMusicOn(e.target.checked);
            if (e.target.checked) MusicModule.unlock();
            callbacks.onChange();
        });
        document.getElementById("chkSfx").addEventListener("change", e => {
            MusicModule.setSfxOn(e.target.checked);
            if (e.target.checked) MusicModule.playClick();
        });
        document.getElementById("rngVolume").addEventListener("input", e => {
            const v = Number(e.target.value);
            document.getElementById("volVal").textContent = `${v}%`;
            MusicModule.setVolume(v / 100);
        });
        container.querySelectorAll("[data-track]").forEach(btn => {
            btn.addEventListener("click", () => {
                MusicModule.playClick();
                MusicModule.setTrackMode(btn.dataset.track);
                renderMusic();
            });
        });
    }

    function renderLeaderboard() {
        const container = document.getElementById("panelLeaderboard");
        if (!container) return;
        const entries = LeaderboardModule.getEntries();

        if (!entries.length) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>🏆</p>
                    <strong>No scores yet!</strong>
                    <small>Play a round and save your score to claim #1.</small>
                </div>
            `;
            return;
        }

        const medals = ["🥇", "🥈", "🥉"];
        container.innerHTML = `
            <div class="lb-list">
                ${entries.map((entry, i) => `
                    <div class="lb-row ${i < 3 ? "top" : ""}">
                        <span class="lb-rank">${medals[i] || i + 1}</span>
                        <span class="lb-name">
                            <strong>${entry.characterIcon} ${escapeHtml(entry.name)}</strong>
                            <small>LV ${entry.level} • ${entry.seasonIcon} ${escapeHtml(entry.date)}</small>
                        </span>
                        <span class="lb-score">${entry.score}</span>
                    </div>
                `).join("")}
            </div>
            <button class="danger-btn" id="btnClearLeaderboard">Clear Leaderboard</button>
        `;

        document.getElementById("btnClearLeaderboard").addEventListener("click", () => {
            MusicModule.playClick();
            LeaderboardModule.clear();
            renderLeaderboard();
            callbacks.onLeaderboardClear();
            callbacks.onToast("Leaderboard cleared");
        });
    }

    function renderGraphics() {
        const container = document.getElementById("panelGraphics");
        if (!container) return;
        const g = GraphicsModule.getSettings();

        container.innerHTML = `
            <div class="slider-block">
                <span class="slider-label">Quality Preset</span>
                <div class="pill-group">
                    ${["low", "medium", "high"].map(p => `
                        <button class="pill-btn ${g.preset === p ? "active" : ""}" data-preset="${p}">${p.toUpperCase()}</button>
                    `).join("")}
                </div>
            </div>
            <div class="slider-block">
                <div class="slider-head">
                    <span>Collision Radius</span>
                    <strong id="hitboxVal">${g.hitboxRadius}px</strong>
                </div>
                <input type="range" id="rngHitbox" min="6" max="15" step="1" value="${g.hitboxRadius}">
                <small class="track-now">Smaller radius = more forgiving hitbox</small>
            </div>
            <label class="toggle-row">
                <span>🎯 Show Hitbox Overlay</span>
                <input type="checkbox" data-gfx="showHitbox" ${g.showHitbox ? "checked" : ""}>
            </label>
            <label class="toggle-row">
                <span>✨ Bubbles & Weather</span>
                <input type="checkbox" data-gfx="particles" ${g.particles ? "checked" : ""}>
            </label>
            <label class="toggle-row">
                <span>🫧 Background Bubbles</span>
                <input type="checkbox" data-gfx="clouds" ${g.clouds ? "checked" : ""}>
            </label>
            <label class="toggle-row">
                <span>⛰️ Parallax Reef</span>
                <input type="checkbox" data-gfx="parallax" ${g.parallax ? "checked" : ""}>
            </label>
            <label class="toggle-row">
                <span>💥 Screen Shake</span>
                <input type="checkbox" data-gfx="screenShake" ${g.screenShake ? "checked" : ""}>
            </label>
            <label class="toggle-row">
                <span>🌟 Glow & Shadows</span>
                <input type="checkbox" data-gfx="shadows" ${g.shadows ? "checked" : ""}>
            </label>
            <label class="toggle-row">
                <span>📊 Show FPS Counter</span>
                <input type="checkbox" data-gfx="showFps" ${g.showFps ? "checked" : ""}>
            </label>
        `;

        container.querySelectorAll("[data-preset]").forEach(btn => {
            btn.addEventListener("click", () => {
                MusicModule.playClick();
                GraphicsModule.applyPreset(btn.dataset.preset);
                renderGraphics();
            });
        });

        document.getElementById("rngHitbox").addEventListener("input", e => {
            const val = Number(e.target.value);
            document.getElementById("hitboxVal").textContent = `${val}px`;
            GraphicsModule.updateSetting("hitboxRadius", val);
        });

        container.querySelectorAll("[data-gfx]").forEach(chk => {
            chk.addEventListener("change", e => {
                MusicModule.playClick();
                GraphicsModule.updateSetting(chk.dataset.gfx, e.target.checked);
                if (["particles", "clouds", "parallax", "screenShake", "shadows"].includes(chk.dataset.gfx)) {
                    renderGraphics();
                }
            });
        });
    }

    return {
        init,
        open,
        close,
        isOpen,
        switchTab,
        renderAll,
        renderLevels,
        renderWaters,
        renderMusic,
        renderLeaderboard
    };
})();
