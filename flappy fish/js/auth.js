// ==========================================
// MODULE: AUTHENTICATION & SAVES (js/auth.js)
// Sign Up, Log In, Profile & Saved Stats
// Uses server scrypt API when online (http://)
// Falls back to salted SHA-256 localStorage offline
// ==========================================

window.AuthModule = (() => {
    const USERS_KEY = "flappy_fish_users_v1";
    const SESSION_KEY = "flappy_fish_session_v1";
    const TOKEN_KEY = "flappy_fish_token_v1";

    let modalEl = null;
    let activeTab = "login";
    let isOnline = false;
    let currentUser = null;
    let callbacks = {
        onAuthChange: () => {},
        onToast: () => {}
    };

    // Pure-JS SHA-256 fallback (in case file:// restricts crypto.subtle)
    function simpleFallbackHash(str) {
        let h1 = 0xdeadbeef ^ str.length;
        let h2 = 0x41c6ce57 ^ str.length;
        for (let i = 0; i < str.length; i++) {
            const ch = str.charCodeAt(i);
            h1 = Math.imul(h1 ^ ch, 2654435761);
            h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
        return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
    }

    async function hashPasswordLocal(password, salt) {
        const text = `${salt}::${password}`;
        if (window.crypto && window.crypto.subtle) {
            try {
                const enc = new TextEncoder().encode(text);
                const buf = await window.crypto.subtle.digest("SHA-256", enc);
                return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
            } catch {}
        }
        return simpleFallbackHash(text);
    }

    function randomSalt() {
        if (window.crypto && window.crypto.getRandomValues) {
            const arr = new Uint8Array(12);
            window.crypto.getRandomValues(arr);
            return Array.from(arr).map(b => b.toString(16).padStart(2, "0")).join("");
        }
        return Math.random().toString(36).slice(2) + Date.now().toString(36);
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function defaultStats() {
        return {
            bestScore: 0,
            gamesPlayed: 0,
            totalScore: 0,
            highestLevel: 1,
            racesPlayed: 0,
            raceWins: 0,
            tournamentsPlayed: 0,
            tournamentsWon: 0
        };
    }

    function loadLocalUsers() {
        try {
            const raw = localStorage.getItem(USERS_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    }

    function saveLocalUsers(users) {
        try { localStorage.setItem(USERS_KEY, JSON.stringify(users)); } catch {}
    }

    function getToken() {
        try { return localStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; }
    }

    function setToken(token) {
        try {
            if (token) localStorage.setItem(TOKEN_KEY, token);
            else localStorage.removeItem(TOKEN_KEY);
        } catch {}
    }

    async function checkServer() {
        if (location.protocol === "file:") {
            isOnline = false;
            return false;
        }
        try {
            const res = await fetch("/api/health", { cache: "no-store" });
            if (res.ok) {
                const data = await res.json();
                isOnline = Boolean(data && data.ok);
                return isOnline;
            }
        } catch {}
        isOnline = false;
        return false;
    }

    async function restoreSession() {
        await checkServer();
        if (isOnline) {
            const token = getToken();
            if (token) {
                try {
                    const res = await fetch("/api/me", {
                        headers: { Authorization: `Bearer ${token}` }
                    });
                    if (res.ok) {
                        const data = await res.json();
                        currentUser = data.user;
                        callbacks.onAuthChange(currentUser);
                        return currentUser;
                    } else {
                        setToken("");
                    }
                } catch {}
            }
            return null;
        }

        // Local offline session
        try {
            const uname = localStorage.getItem(SESSION_KEY);
            const users = loadLocalUsers();
            if (uname && users[uname]) {
                currentUser = sanitizeLocalUser(users[uname]);
                callbacks.onAuthChange(currentUser);
                return currentUser;
            }
        } catch {}
        return null;
    }

    function sanitizeLocalUser(u) {
        return {
            username: u.username,
            displayName: u.displayName || u.username,
            createdAt: u.createdAt,
            stats: { ...defaultStats(), ...(u.stats || {}) },
            recentMatches: (u.recentMatches || []).slice(0, 8)
        };
    }

    async function signup(rawUsername, displayName, password, confirm) {
        const cleanUser = String(rawUsername || "").trim().toLowerCase();
        const cleanDisplay = String(displayName || rawUsername || "").trim().slice(0, 16);

        if (!/^[a-z0-9_]{3,18}$/.test(cleanUser)) {
            return { error: "Username: 3-18 letters, numbers, or _ only." };
        }
        if (String(password || "").length < 6) {
            return { error: "Password must be at least 6 characters." };
        }
        if (password !== confirm) {
            return { error: "Passwords do not match." };
        }

        if (isOnline) {
            try {
                const res = await fetch("/api/signup", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ username: cleanUser, displayName: cleanDisplay, password })
                });
                const data = await res.json();
                if (!res.ok) return { error: data.error || "Sign up failed." };
                setToken(data.token);
                currentUser = data.user;
                callbacks.onAuthChange(currentUser);
                return { ok: true, user: currentUser };
            } catch {
                return { error: "Cannot reach server. Try again." };
            }
        }

        const users = loadLocalUsers();
        if (users[cleanUser]) {
            return { error: "Username already exists locally." };
        }
        const salt = randomSalt();
        const hash = await hashPasswordLocal(password, salt);
        users[cleanUser] = {
            username: cleanUser,
            displayName: cleanDisplay || cleanUser,
            passwordSalt: salt,
            passwordHash: hash,
            createdAt: new Date().toISOString(),
            stats: defaultStats(),
            recentMatches: []
        };
        saveLocalUsers(users);
        try { localStorage.setItem(SESSION_KEY, cleanUser); } catch {}
        currentUser = sanitizeLocalUser(users[cleanUser]);
        callbacks.onAuthChange(currentUser);
        return { ok: true, user: currentUser };
    }

    async function login(rawUsername, password) {
        const cleanUser = String(rawUsername || "").trim().toLowerCase();
        if (!cleanUser || !password) {
            return { error: "Enter username and password." };
        }

        if (isOnline) {
            try {
                const res = await fetch("/api/login", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ username: cleanUser, password })
                });
                const data = await res.json();
                if (!res.ok) return { error: data.error || "Invalid login." };
                setToken(data.token);
                currentUser = data.user;
                callbacks.onAuthChange(currentUser);
                return { ok: true, user: currentUser };
            } catch {
                return { error: "Cannot reach server. Try again." };
            }
        }

        const users = loadLocalUsers();
        const record = users[cleanUser];
        if (!record) return { error: "Account not found." };
        const hash = await hashPasswordLocal(password, record.passwordSalt);
        if (hash !== record.passwordHash) return { error: "Incorrect password." };

        try { localStorage.setItem(SESSION_KEY, cleanUser); } catch {}
        currentUser = sanitizeLocalUser(record);
        callbacks.onAuthChange(currentUser);
        return { ok: true, user: currentUser };
    }

    async function logout() {
        if (isOnline) {
            const token = getToken();
            if (token) {
                try {
                    await fetch("/api/logout", {
                        method: "POST",
                        headers: { Authorization: `Bearer ${token}` }
                    });
                } catch {}
            }
            setToken("");
        } else {
            try { localStorage.removeItem(SESSION_KEY); } catch {}
        }
        currentUser = null;
        callbacks.onAuthChange(null);
        render();
    }

    async function recordRun({ score, level, mode = "solo", won = false, opponent = null, characterIcon = "🐠", seasonIcon = "🫧" }) {
        if (!currentUser) return null;

        if (isOnline) {
            const token = getToken();
            if (!token) return null;
            try {
                const res = await fetch("/api/stats", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ score, level, mode, won, opponent, characterIcon, seasonIcon })
                });
                if (res.ok) {
                    const data = await res.json();
                    currentUser = data.user;
                    callbacks.onAuthChange(currentUser);
                    return currentUser;
                }
            } catch {}
            return null;
        }

        const users = loadLocalUsers();
        const record = users[currentUser.username];
        if (!record) return null;

        const st = record.stats || defaultStats();
        st.gamesPlayed += 1;
        st.totalScore += Math.max(0, score);
        if (score > st.bestScore) st.bestScore = score;
        if (level > st.highestLevel) st.highestLevel = level;
        if (mode === "race") {
            st.racesPlayed += 1;
            if (won) st.raceWins += 1;
        } else if (mode === "tournament") {
            st.tournamentsPlayed += 1;
            if (won) st.tournamentsWon += 1;
        }
        record.stats = st;
        record.recentMatches = record.recentMatches || [];
        record.recentMatches.unshift({
            mode,
            score,
            level,
            won,
            opponent,
            date: new Date().toLocaleDateString()
        });
        record.recentMatches = record.recentMatches.slice(0, 12);
        saveLocalUsers(users);
        currentUser = sanitizeLocalUser(record);
        callbacks.onAuthChange(currentUser);
        return currentUser;
    }

    function getUser() {
        return currentUser;
    }

    function getDisplayName() {
        return currentUser ? currentUser.displayName : (window.LeaderboardModule ? LeaderboardModule.getPlayerName() : "Player");
    }

    function getModeLabel() {
        return isOnline ? "🟢 Online Account" : "🟡 Local Save";
    }

    function isServerOnline() {
        return isOnline;
    }

    // ==========================================
    // MODAL UI
    // ==========================================

    function init(opts = {}) {
        callbacks = { ...callbacks, ...opts };
        modalEl = document.getElementById("authModal");
        if (!modalEl) return;

        modalEl.addEventListener("click", e => {
            if (e.target === modalEl) close();
        });

        restoreSession();
    }

    function open(defaultTab) {
        if (!modalEl) return;
        activeTab = currentUser ? "profile" : (defaultTab || "login");
        render();
        modalEl.classList.add("show");
    }

    function close() {
        if (!modalEl) return;
        modalEl.classList.remove("show");
    }

    function isOpen() {
        return Boolean(modalEl && modalEl.classList.contains("show"));
    }

    function render(errorMsg = "") {
        if (!modalEl) return;
        const modeNote = isOnline
            ? `<span class="conn-pill online">🟢 Online Server • scrypt Secured</span>`
            : `<span class="conn-pill local">🟡 Local Mode • Run <code>node server.js</code> for online</span>`;

        if (currentUser) {
            const st = currentUser.stats || defaultStats();
            const recent = (currentUser.recentMatches || []).slice(0, 5);
            modalEl.innerHTML = `
                <div class="menu-dialog auth-dialog" role="dialog" aria-modal="true" aria-label="Account Profile">
                    <header class="menu-header">
                        <h2>👤 ${escapeHtml(currentUser.displayName)}</h2>
                        <button id="btnCloseAuth" class="icon-btn">✖</button>
                    </header>
                    <div class="panel-body auth-body">
                        <div class="auth-meta">
                            <span>@${escapeHtml(currentUser.username)}</span>
                            ${modeNote}
                        </div>
                        <div class="stats-grid">
                            <div class="stat-tile"><small>Best Score</small><strong>${st.bestScore}</strong></div>
                            <div class="stat-tile"><small>Games</small><strong>${st.gamesPlayed}</strong></div>
                            <div class="stat-tile"><small>Max Level</small><strong>LV ${st.highestLevel}</strong></div>
                            <div class="stat-tile"><small>Total Pts</small><strong>${st.totalScore}</strong></div>
                            <div class="stat-tile"><small>1v1 Wins</small><strong>${st.raceWins}/${st.racesPlayed}</strong></div>
                            <div class="stat-tile"><small>Trophies</small><strong>🏆 ${st.tournamentsWon}</strong></div>
                        </div>
                        ${recent.length ? `
                            <div class="recent-box">
                                <span class="slider-label">Recent Runs</span>
                                ${recent.map(m => `
                                    <div class="recent-row">
                                        <span>${m.mode === "race" ? "⚔️" : m.mode === "tournament" ? "🏆" : "🐠"} ${escapeHtml(m.mode.toUpperCase())}${m.opponent ? " vs " + escapeHtml(m.opponent) : ""}</span>
                                        <strong>${m.score} pts ${m.mode !== "solo" ? (m.won ? "✅" : "❌") : ""}</strong>
                                    </div>
                                `).join("")}
                            </div>
                        ` : `<p class="panel-hint" style="text-align:center">Play a game to start building your match history!</p>`}
                        <button id="btnLogout" class="danger-btn">Sign Out</button>
                    </div>
                </div>
            `;

            document.getElementById("btnCloseAuth").addEventListener("click", close);
            document.getElementById("btnLogout").addEventListener("click", async () => {
                if (window.MusicModule) MusicModule.playClick();
                await logout();
                callbacks.onToast("Signed out");
            });
            return;
        }

        modalEl.innerHTML = `
            <div class="menu-dialog auth-dialog" role="dialog" aria-modal="true" aria-label="Sign In">
                <header class="menu-header">
                    <h2>🔐 Player Account</h2>
                    <button id="btnCloseAuth" class="icon-btn">✖</button>
                </header>
                <div class="auth-tabs">
                    <button class="auth-tab ${activeTab === "login" ? "active" : ""}" data-atab="login">Log In</button>
                    <button class="auth-tab ${activeTab === "signup" ? "active" : ""}" data-atab="signup">Sign Up</button>
                </div>
                <form id="authForm" class="panel-body auth-body">
                    ${modeNote}
                    <label class="field-group">
                        <span>Username</span>
                        <input id="authUsername" type="text" maxlength="18" autocomplete="username" placeholder="e.g. ocean_ace" required>
                    </label>
                    ${activeTab === "signup" ? `
                        <label class="field-group">
                            <span>Display Name</span>
                            <input id="authDisplay" type="text" maxlength="16" placeholder="Name shown in races">
                        </label>
                    ` : ""}
                    <label class="field-group">
                        <span>Password</span>
                        <input id="authPassword" type="password" minlength="6" autocomplete="${activeTab === "signup" ? "new-password" : "current-password"}" placeholder="Min 6 characters" required>
                    </label>
                    ${activeTab === "signup" ? `
                        <label class="field-group">
                            <span>Confirm Password</span>
                            <input id="authConfirm" type="password" minlength="6" autocomplete="new-password" placeholder="Repeat password" required>
                        </label>
                    ` : ""}
                    ${errorMsg ? `<p class="auth-error">${escapeHtml(errorMsg)}</p>` : ""}
                    <button type="submit" class="primary-btn menu-btn">${activeTab === "signup" ? "Create Account" : "Log In"}</button>
                    <p class="panel-hint">${isOnline
                        ? "Passwords are salted & hashed with scrypt on the server."
                        : "Stored locally with salted SHA-256 hashing. For real multi-device security, run node server.js."}</p>
                </form>
            </div>
        `;

        document.getElementById("btnCloseAuth").addEventListener("click", close);
        modalEl.querySelectorAll("[data-atab]").forEach(btn => {
            btn.addEventListener("click", () => {
                if (window.MusicModule) MusicModule.playClick();
                activeTab = btn.dataset.atab;
                render();
            });
        });

        document.getElementById("authForm").addEventListener("submit", async e => {
            e.preventDefault();
            const username = document.getElementById("authUsername").value;
            const password = document.getElementById("authPassword").value;

            let result;
            if (activeTab === "signup") {
                const displayName = document.getElementById("authDisplay").value;
                const confirm = document.getElementById("authConfirm").value;
                result = await signup(username, displayName, password, confirm);
            } else {
                result = await login(username, password);
            }

            if (result.error) {
                render(result.error);
            } else {
                if (window.MusicModule) MusicModule.playClick();
                callbacks.onToast(`Welcome, ${result.user.displayName}!`);
                close();
            }
        });
    }

    return {
        init,
        open,
        close,
        isOpen,
        getUser,
        getDisplayName,
        getModeLabel,
        isServerOnline,
        recordRun,
        checkServer
    };
})();
