// ==========================================
// MODULE: START SCREEN (js/start.js)
// Contains: Start Game, Multiplayer, Options,
// Account (Sign In / Profile) & Exit Game
// ==========================================

window.StartModule = (() => {
    let startEl = null;
    let exitEl = null;
    let heroLabelEl = null;
    let levelLabelEl = null;
    let accountBtnEl = null;

    let callbacks = {
        onStart: () => {},
        onMultiplayer: () => {},
        onOptions: () => {},
        onAccount: () => {},
        onExit: () => {},
        onReturn: () => {}
    };

    function init(opts = {}) {
        callbacks = { ...callbacks, ...opts };
        startEl = document.getElementById("startOverlay");
        exitEl = document.getElementById("exitOverlay");

        if (!startEl) return;

        startEl.innerHTML = `
            <button id="btnStartAccount" class="account-chip">🔐 Sign In</button>
            <div class="start-badge" id="startLevelLabel">Level 1 • Breeze</div>
            <h2 class="game-title">🐠 Flappy Fish</h2>
            <p class="start-hero-pill" id="startHeroLabel">🐠 Sunny Clownfish</p>
            <div class="start-menu-buttons">
                <button id="btnStartGame" class="primary-btn menu-btn">▶ Start Game</button>
                <button id="btnStartMulti" class="multi-btn menu-btn">⚔️ Multiplayer</button>
                <button id="btnStartOptions" class="secondary-btn menu-btn">⚙️ Options</button>
                <button id="btnExitGame" class="exit-btn menu-btn">✖ Exit Game</button>
            </div>
        `;

        heroLabelEl = document.getElementById("startHeroLabel");
        levelLabelEl = document.getElementById("startLevelLabel");
        accountBtnEl = document.getElementById("btnStartAccount");

        accountBtnEl.addEventListener("click", e => {
            e.stopPropagation();
            if (window.MusicModule) MusicModule.playClick();
            callbacks.onAccount();
        });

        document.getElementById("btnStartGame").addEventListener("click", e => {
            e.stopPropagation();
            if (window.MusicModule) MusicModule.playClick();
            callbacks.onStart();
        });

        document.getElementById("btnStartMulti").addEventListener("click", e => {
            e.stopPropagation();
            if (window.MusicModule) MusicModule.playClick();
            callbacks.onMultiplayer();
        });

        document.getElementById("btnStartOptions").addEventListener("click", e => {
            e.stopPropagation();
            if (window.MusicModule) MusicModule.playClick();
            callbacks.onOptions();
        });

        document.getElementById("btnExitGame").addEventListener("click", e => {
            e.stopPropagation();
            if (window.MusicModule) MusicModule.playClick();
            showExitScreen();
            callbacks.onExit();
        });

        if (exitEl) {
            exitEl.innerHTML = `
                <div class="exit-icon">👋</div>
                <h2>Thanks for Playing!</h2>
                <p>Flappy Fish has paused. You can safely close this tab or jump back in.</p>
                <button id="btnReturnToTitle" class="primary-btn menu-btn">↩ Back to Menu</button>
            `;

            document.getElementById("btnReturnToTitle").addEventListener("click", e => {
                e.stopPropagation();
                if (window.MusicModule) MusicModule.playClick();
                hideExitScreen();
                show();
                callbacks.onReturn();
            });
        }

        updateSummary();
    }

    function updateSummary(levelObj) {
        if (heroLabelEl && levelLabelEl) {
            const char = window.CharacterModule ? CharacterModule.getCurrent() : { icon: "🐠", name: "Sunny Clownfish" };
            const lvl = levelObj || (window.LevelModule ? LevelModule.getStartLevel() : { level: 1, name: "Breeze" });
            heroLabelEl.textContent = `${char.icon} ${char.name}`;
            levelLabelEl.textContent = `Level ${lvl.level} • ${lvl.name}`;
        }
        if (accountBtnEl && window.AuthModule) {
            const user = AuthModule.getUser();
            if (user) {
                accountBtnEl.textContent = `👤 ${user.displayName} (Best ${user.stats.bestScore})`;
                accountBtnEl.classList.add("signed-in");
            } else {
                accountBtnEl.textContent = "🔐 Sign In / Sign Up";
                accountBtnEl.classList.remove("signed-in");
            }
        }
    }

    function show() {
        updateSummary();
        if (exitEl) exitEl.classList.remove("show");
        if (startEl) startEl.classList.add("show");
    }

    function hide() {
        if (startEl) startEl.classList.remove("show");
    }

    function showExitScreen() {
        if (startEl) startEl.classList.remove("show");
        if (exitEl) exitEl.classList.add("show");
        try {
            window.close();
        } catch {}
    }

    function hideExitScreen() {
        if (exitEl) exitEl.classList.remove("show");
    }

    function isVisible() {
        return Boolean(
            (startEl && startEl.classList.contains("show")) ||
            (exitEl && exitEl.classList.contains("show"))
        );
    }

    return {
        init,
        show,
        hide,
        showExitScreen,
        hideExitScreen,
        updateSummary,
        isVisible
    };
})();
