// ==========================================
// MODULE: MULTIPLAYER (js/multiplayer.js)
// True Online Multiplayer via WebSocket:
//   - Create / Join Private Friend Rooms (code + ?room= link)
//   - Open Rooms browser + Live online player count
//   - 1v1 Quick Match Queue & Instant Rematch
//   - 2-4 Player Live Online Knockout Tournament
//   - Seamless fallback to live AI rivals offline
// ==========================================

window.MultiplayerModule = (() => {
    const BOT_POOL = [
        { name: "CoralKing", fishId: "clownfish", icon: "🐠", skill: 0.72 },
        { name: "NeoFin", fishId: "betta", icon: "💠", skill: 0.85 },
        { name: "ReefDash", fishId: "koi", icon: "🐟", skill: 0.65 },
        { name: "BubblePro", fishId: "puffer", icon: "🐡", skill: 0.58 },
        { name: "TideHunter", fishId: "shark", icon: "🦈", skill: 0.92 },
        { name: "AbyssAce", fishId: "angler", icon: "🏮", skill: 0.8 },
        { name: "GoldScale", fishId: "koi", icon: "🐟", skill: 0.76 }
    ];

    const DIFFICULTIES = {
        easy: { label: "Easy", skill: 0.48, crashChance: 0.085, jitter: 20 },
        medium: { label: "Medium", skill: 0.7, crashChance: 0.042, jitter: 12 },
        hard: { label: "Hard", skill: 0.86, crashChance: 0.022, jitter: 7 },
        pro: { label: "Pro", skill: 0.95, crashChance: 0.011, jitter: 4 }
    };

    let modalEl = null;
    let activeTab = "race"; // race | tournament
    let botDiff = "medium";

    let ws = null;
    let myClientId = null;
    let wsConnected = false;
    let wsQueueing = false;
    let onlineTournWaiting = false;
    let hostedRoomCode = null;
    let roomError = "";
    let rematchWaiting = false;

    // Live presence from server
    let onlineCount = 0;
    let queueSize = 0;
    let openRooms = [];
    let lanUrls = [];
    let tournCount = 0;

    // Tournament states
    let localTourn = null;
    let onlineTournBracket = null;
    let onlineTournPlayers = [];
    let onlineTournHostId = null;
    let onlineTournStatus = "idle";

    let pendingRoomCode = null;

    let callbacks = {
        onStartRace: () => {},
        onOpponentUpdate: () => {},
        onRaceEnd: () => {},
        onTournamentChampion: () => {},
        onRematchInvite: () => {},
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

    function createSeededRandom(seed) {
        let s = (Number(seed) || 12345) >>> 0;
        return () => {
            s = (Math.imul(1664525, s) + 1013904223) >>> 0;
            return s / 4294967296;
        };
    }

    function getShareBaseUrl() {
        if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
            if (lanUrls.length > 0) return lanUrls[0];
        }
        return location.origin;
    }

    function buildInviteLink(code) {
        return `${getShareBaseUrl()}/?room=${encodeURIComponent(code)}`;
    }

    function copyText(text, successMsg) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text)
                .then(() => callbacks.onToast(successMsg))
                .catch(() => fallbackCopy(text, successMsg));
        } else {
            fallbackCopy(text, successMsg);
        }
    }

    function fallbackCopy(text, successMsg) {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
            document.execCommand("copy");
            callbacks.onToast(successMsg);
        } catch {
            callbacks.onToast(text, 3000);
        }
        ta.remove();
    }

    // ==========================================
    // WEBSOCKET CONNECTION
    // ==========================================

    function connectWs() {
        if (location.protocol === "file:" || !window.AuthModule || !AuthModule.isServerOnline()) {
            return null;
        }
        if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
            return ws;
        }
        const proto = location.protocol === "https:" ? "wss:" : "ws:";
        try {
            ws = new WebSocket(`${proto}//${location.host}/ws`);
        } catch {
            return null;
        }

        ws.addEventListener("open", () => {
            wsConnected = true;
            ws.send(JSON.stringify({
                type: "hello",
                name: AuthModule.getDisplayName(),
                fishId: CharacterModule.getCurrent().id
            }));
            if (pendingRoomCode) {
                const code = pendingRoomCode;
                pendingRoomCode = null;
                sendJoinRoom(code);
            }
            if (isOpen()) render();
        });

        ws.addEventListener("message", ev => {
            let msg;
            try { msg = JSON.parse(ev.data); } catch { return; }

            if (msg.type === "welcome") {
                myClientId = msg.id;
                onlineCount = msg.online || 1;
                if (Array.isArray(msg.lanUrls)) lanUrls = msg.lanUrls;
                if (isOpen()) render();
            } else if (msg.type === "presence:update") {
                onlineCount = msg.online || 0;
                queueSize = msg.queueSize || 0;
                openRooms = Array.isArray(msg.openRooms) ? msg.openRooms : [];
                tournCount = msg.tournamentPlayers || 0;
                if (isOpen()) render();
            } else if (msg.type === "room:created") {
                hostedRoomCode = msg.code;
                roomError = "";
                wsQueueing = false;
                if (isOpen()) render();
            } else if (msg.type === "room:error") {
                roomError = msg.error || "Room error.";
                rematchWaiting = false;
                callbacks.onToast(roomError, 2600);
                if (isOpen()) render();
            } else if (msg.type === "room:closed") {
                hostedRoomCode = null;
                roomError = msg.reason || "Room closed.";
                if (isOpen()) render();
            } else if (msg.type === "race:waiting") {
                wsQueueing = true;
                hostedRoomCode = null;
                roomError = "";
                render();
            } else if (msg.type === "race:matched") {
                wsQueueing = false;
                hostedRoomCode = null;
                roomError = "";
                rematchWaiting = false;
                close();
                callbacks.onStartRace({
                    mode: msg.mode || "race",
                    online: true,
                    seed: msg.seed,
                    startAt: msg.startAt,
                    roundLabel: msg.roundLabel || "",
                    roomCode: msg.code || null,
                    opponent: msg.opponent
                });
            } else if (msg.type === "race:opponent") {
                callbacks.onOpponentUpdate(msg);
            } else if (msg.type === "race:end") {
                rematchWaiting = false;
                callbacks.onRaceEnd(msg);
            } else if (msg.type === "race:rematch_waiting") {
                rematchWaiting = true;
                callbacks.onToast("Rematch sent! Waiting for rival...", 2400);
            } else if (msg.type === "race:rematch_invite") {
                callbacks.onToast(`⚔️ ${msg.fromName} wants a rematch!`, 3200);
                callbacks.onRematchInvite(msg);
            } else if (msg.type === "tourn:update") {
                onlineTournPlayers = msg.players || [];
                onlineTournBracket = msg.bracket || null;
                onlineTournHostId = msg.hostId || null;
                onlineTournStatus = msg.status || "waiting";
                onlineTournWaiting = msg.status === "waiting" || msg.status === "running";
                if (isOpen()) render();
            } else if (msg.type === "tourn:champion") {
                onlineTournWaiting = false;
                onlineTournStatus = "finished";
                callbacks.onTournamentChampion(msg);
            }
        });

        ws.addEventListener("close", () => {
            wsConnected = false;
            wsQueueing = false;
            hostedRoomCode = null;
            onlineTournWaiting = false;
            rematchWaiting = false;
            if (isOpen()) render();
        });

        return ws;
    }

    function sendWsJson(obj) {
        const sock = connectWs();
        if (!sock) return false;
        const doSend = () => sock.send(JSON.stringify(obj));
        if (sock.readyState === WebSocket.OPEN) doSend();
        else sock.addEventListener("open", doSend, { once: true });
        return true;
    }

    function sendCreateRoom() {
        roomError = "";
        sendWsJson({
            type: "room:create",
            name: AuthModule.getDisplayName(),
            fishId: CharacterModule.getCurrent().id
        });
    }

    function sendJoinRoom(code) {
        const clean = String(code || "").trim().toUpperCase();
        if (!clean) {
            roomError = "Enter a room code.";
            if (isOpen()) render();
            return;
        }
        roomError = "";
        sendWsJson({
            type: "room:join",
            code: clean,
            name: AuthModule.getDisplayName(),
            fishId: CharacterModule.getCurrent().id
        });
    }

    function sendLeaveRoom() {
        hostedRoomCode = null;
        if (ws && wsConnected && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "room:leave" }));
        }
    }

    function sendState(state) {
        if (ws && wsConnected && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "race:state", ...state }));
        }
    }

    function requestRematch() {
        if (ws && wsConnected && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "race:rematch" }));
            return true;
        }
        return false;
    }

    function leaveOnlineRace() {
        wsQueueing = false;
        hostedRoomCode = null;
        rematchWaiting = false;
        if (ws && wsConnected && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "race:leave" }));
        }
    }

    // ==========================================
    // LOCAL AI RIVAL (offline fallback)
    // ==========================================

    function createBotOpponent(diffKey, customBot = null) {
        const diff = DIFFICULTIES[diffKey] || DIFFICULTIES.medium;
        const pick = customBot || BOT_POOL[Math.floor(Math.random() * BOT_POOL.length)];
        return {
            name: pick.name,
            fishId: pick.fishId,
            icon: pick.icon,
            y: 252,
            vy: 0,
            rot: 0,
            score: 0,
            alive: true,
            skill: customBot ? customBot.skill : diff.skill,
            crashChance: customBot ? Math.max(0.012, (1 - customBot.skill) * 0.12) : diff.crashChance,
            jitter: diff.jitter,
            flapCooldown: 0,
            targetOffset: (Math.random() - 0.5) * diff.jitter,
            isBot: true
        };
    }

    function stepBot(bot, pipes, fishX, groundY) {
        if (!bot || !bot.alive) return;

        const nextPipe = pipes.find(p => p.x + p.width >= fishX - 12);
        const targetY = nextPipe
            ? (nextPipe.top + nextPipe.bottom) * 0.5 + bot.targetOffset
            : 250 + Math.sin(Date.now() * 0.003) * 35;

        bot.vy += 0.39;
        bot.vy = Math.min(bot.vy, 9.5);
        bot.flapCooldown = Math.max(0, bot.flapCooldown - 1);

        if (bot.y > targetY + 12 && bot.flapCooldown === 0) {
            bot.vy = -6.7;
            bot.flapCooldown = 10;
            bot.targetOffset = (Math.random() - 0.5) * bot.jitter * (1.2 - bot.skill * 0.4);
        }

        bot.y += bot.vy;
        bot.y = Math.max(24, Math.min(groundY - 14, bot.y));
        bot.rot = Math.min(0.68, Math.max(-0.45, bot.vy * 0.08));
    }

    // ==========================================
    // LOCAL 8-PLAYER KNOCKOUT TOURNAMENT
    // ==========================================

    function startLocalTournament() {
        const myName = AuthModule.getDisplayName();
        const myFish = CharacterModule.getCurrent();
        const shuffled = [...BOT_POOL].sort(() => Math.random() - 0.5);

        localTourn = {
            round: "QF",
            playerEliminated: false,
            champion: null,
            players: [
                { name: myName, fishId: myFish.id, icon: myFish.icon, isMe: true, skill: 1 },
                ...shuffled.slice(0, 7)
            ],
            qf: [],
            sf: [],
            final: null
        };

        for (let i = 0; i < 4; i++) {
            localTourn.qf.push({
                a: localTourn.players[i * 2],
                b: localTourn.players[i * 2 + 1],
                winner: null,
                scoreA: null,
                scoreB: null
            });
        }
        render();
    }

    function simBotMatch(match) {
        const sA = Math.max(1, Math.round(match.a.skill * 14 + Math.random() * 12));
        const sB = Math.max(1, Math.round(match.b.skill * 14 + Math.random() * 12));
        match.scoreA = sA;
        match.scoreB = sB === sA ? sB + 1 : sB;
        match.winner = match.scoreA >= match.scoreB ? match.a : match.b;
    }

    function getCurrentLocalMatch() {
        if (!localTourn || localTourn.playerEliminated || localTourn.round === "DONE") return null;
        if (localTourn.round === "QF") return localTourn.qf.find(m => m.a.isMe || m.b.isMe);
        if (localTourn.round === "SF") return localTourn.sf.find(m => m.a.isMe || m.b.isMe);
        if (localTourn.round === "F") return localTourn.final;
        return null;
    }

    function playNextLocalTournamentMatch() {
        const match = getCurrentLocalMatch();
        if (!match) return;
        const rival = match.a.isMe ? match.b : match.a;
        const diffKey = localTourn.round === "F" ? "hard" : localTourn.round === "SF" ? "medium" : "easy";
        const bot = createBotOpponent(diffKey, rival);
        close();
        callbacks.onStartRace({
            mode: "tournament",
            online: false,
            roundLabel: localTourn.round === "QF" ? "Quarterfinal" : localTourn.round === "SF" ? "Semifinal" : "GRAND FINAL",
            seed: Math.floor(Math.random() * 999999) + 1,
            opponent: bot
        });
    }

    function recordLocalTournamentResult(won, myScore, oppScore) {
        if (!localTourn) return null;
        const match = getCurrentLocalMatch();
        if (!match) return null;

        const me = match.a.isMe ? match.a : match.b;
        const opp = match.a.isMe ? match.b : match.a;
        match.scoreA = match.a.isMe ? myScore : oppScore;
        match.scoreB = match.b.isMe ? myScore : oppScore;
        match.winner = won ? me : opp;

        if (!won) {
            localTourn.playerEliminated = true;
            localTourn.round = "DONE";
            return { eliminated: true, champion: null };
        }

        if (localTourn.round === "QF") {
            localTourn.qf.forEach(m => { if (!m.winner) simBotMatch(m); });
            localTourn.sf = [
                { a: localTourn.qf[0].winner, b: localTourn.qf[1].winner, winner: null, scoreA: null, scoreB: null },
                { a: localTourn.qf[2].winner, b: localTourn.qf[3].winner, winner: null, scoreA: null, scoreB: null }
            ];
            localTourn.round = "SF";
            return { advanced: true, nextRound: "Semifinal" };
        }

        if (localTourn.round === "SF") {
            localTourn.sf.forEach(m => { if (!m.winner) simBotMatch(m); });
            localTourn.final = {
                a: localTourn.sf[0].winner,
                b: localTourn.sf[1].winner,
                winner: null,
                scoreA: null,
                scoreB: null
            };
            localTourn.round = "F";
            return { advanced: true, nextRound: "GRAND FINAL" };
        }

        if (localTourn.round === "F") {
            localTourn.champion = me;
            localTourn.round = "DONE";
            return { champion: me };
        }

        return null;
    }

    // ==========================================
    // MODAL UI
    // ==========================================

    function init(opts = {}) {
        callbacks = { ...callbacks, ...opts };
        modalEl = document.getElementById("multiModal");
        if (!modalEl) return;

        modalEl.addEventListener("click", e => {
            if (e.target === modalEl) {
                if (wsQueueing) leaveOnlineRace();
                if (hostedRoomCode) sendLeaveRoom();
                close();
            }
        });

        // Support invite links: http://host/?room=XXXX
        const params = new URLSearchParams(location.search);
        const roomParam = params.get("room");
        if (roomParam) {
            pendingRoomCode = roomParam.trim().toUpperCase().slice(0, 6);
            // Wait briefly for AuthModule.checkServer() then auto-join
            setTimeout(async () => {
                if (window.AuthModule) await AuthModule.checkServer();
                if (AuthModule.isServerOnline()) {
                    open("race");
                    connectWs();
                } else {
                    callbacks.onToast("Run node server.js to join online room " + pendingRoomCode, 3500);
                }
            }, 400);
        }
    }

    function open(tab = "race") {
        if (!modalEl) return;
        activeTab = tab;
        if (window.AuthModule && AuthModule.isServerOnline()) {
            connectWs();
        }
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

    function renderBracketBox(title, match) {
        if (!match) return "";
        const winA = match.winner && match.winner.name === match.a.name;
        const winB = match.winner && match.winner.name === match.b.name;
        return `
            <div class="bracket-match">
                <small class="bm-title">${title}</small>
                <div class="bm-row ${match.a.isMe ? "me" : ""} ${winA ? "win" : ""}">
                    <span>${match.a.icon || "🐠"} ${escapeHtml(match.a.name)}</span>
                    <strong>${match.scoreA ?? "-"}</strong>
                </div>
                <div class="bm-row ${match.b.isMe ? "me" : ""} ${winB ? "win" : ""}">
                    <span>${match.b.icon || "🐠"} ${escapeHtml(match.b.name)}</span>
                    <strong>${match.scoreB ?? "-"}</strong>
                </div>
            </div>
        `;
    }

    function renderOnlineBracketBox(title, m) {
        if (!m) return "";
        return `
            <div class="bracket-match">
                <small class="bm-title">${title}</small>
                <div class="bm-row ${m.winner === m.a ? "win" : ""}">
                    <span>${escapeHtml(m.a)}</span>
                    <strong>${m.winner === m.a ? "W" : ""}</strong>
                </div>
                <div class="bm-row ${m.winner === m.b ? "win" : ""}">
                    <span>${escapeHtml(m.b)}</span>
                    <strong>${m.winner === m.b ? "W" : ""}</strong>
                </div>
            </div>
        `;
    }

    function render() {
        if (!modalEl) return;
        const online = window.AuthModule && AuthModule.isServerOnline();

        modalEl.innerHTML = `
            <div class="menu-dialog multi-dialog" role="dialog" aria-modal="true" aria-label="Multiplayer Hub">
                <header class="menu-header">
                    <h2>⚔️ Multiplayer</h2>
                    <button id="btnCloseMulti" class="icon-btn">✖</button>
                </header>

                <div class="auth-tabs">
                    <button class="auth-tab ${activeTab === "race" ? "active" : ""}" data-mtab="race">⚔️ 1v1 Live</button>
                    <button class="auth-tab ${activeTab === "tournament" ? "active" : ""}" data-mtab="tournament">🏆 Tournament ${tournCount > 0 ? `(${tournCount})` : ""}</button>
                </div>

                <div class="panel-body">
                    <div class="presence-bar ${online ? "online" : "local"}">
                        <span>${online
                            ? `🟢 <strong>${onlineCount}</strong> online • <strong>${queueSize}</strong> searching • <strong>${openRooms.length}</strong> open rooms`
                            : `🟡 Offline — run <code>node server.js</code> for real players`}</span>
                        ${online && lanUrls.length ? `<button id="btnCopyServerUrl" class="mini-copy-btn">📋 Copy LAN Link</button>` : ""}
                    </div>

                    ${roomError ? `<p class="auth-error">${escapeHtml(roomError)}</p>` : ""}

                    ${activeTab === "race" ? renderRaceHtml(online) : renderTournamentHtml(online)}
                </div>
            </div>
        `;

        document.getElementById("btnCloseMulti").addEventListener("click", () => {
            if (wsQueueing) leaveOnlineRace();
            if (hostedRoomCode) sendLeaveRoom();
            close();
        });

        const copyLanBtn = document.getElementById("btnCopyServerUrl");
        if (copyLanBtn) {
            copyLanBtn.addEventListener("click", () => {
                copyText(getShareBaseUrl(), "📋 Share link copied! Send to friends.");
            });
        }

        modalEl.querySelectorAll("[data-mtab]").forEach(btn => {
            btn.addEventListener("click", () => {
                if (window.MusicModule) MusicModule.playClick();
                activeTab = btn.dataset.mtab;
                render();
            });
        });

        bindRaceEvents();
        bindTournamentEvents();
    }

    function renderRaceHtml(online) {
        if (online && hostedRoomCode) {
            const link = buildInviteLink(hostedRoomCode);
            return `
                <div class="mp-card">
                    <div class="waiting-box room-code-box">
                        <small>SHARE THIS ROOM CODE</small>
                        <div class="room-code-big">${escapeHtml(hostedRoomCode)}</div>
                        <small class="invite-preview">${escapeHtml(link)}</small>
                        <div class="over-actions">
                            <button id="btnCopyInvite" class="primary-btn">📋 Copy Invite Link</button>
                            <button id="btnLeaveRoom" class="exit-btn">Cancel</button>
                        </div>
                        <small>Waiting for your friend to join...</small>
                    </div>
                </div>
            `;
        }

        return `
            <div class="mp-card">
                ${online ? `
                    <h3>🌐 Play Real Players Live</h3>
                    <div class="grid-2">
                        <button id="btnCreateRoom" class="primary-btn menu-btn">🏠 Create Room</button>
                        ${wsQueueing
                            ? `<button id="btnCancelQueue" class="exit-btn menu-btn">Cancel (${queueSize})</button>`
                            : `<button id="btnJoinOnlineRace" class="multi-btn menu-btn">🔎 Quick Match</button>`
                        }
                    </div>

                    <div class="save-row" style="max-width:100%">
                        <input id="joinRoomInput" type="text" maxlength="6" placeholder="Room code (e.g. K7P2)" style="text-transform:uppercase">
                        <button id="btnJoinRoomCode" class="secondary-btn">Join</button>
                    </div>

                    ${openRooms.length ? `
                        <div class="open-rooms-box">
                            <span class="slider-label">Open Friend Rooms</span>
                            <div class="lb-list">
                                ${openRooms.map(r => `
                                    <div class="lb-row">
                                        <span class="lb-name">
                                            <strong>${escapeHtml(r.hostName)}</strong>
                                            <small>Room ${escapeHtml(r.code)}</small>
                                        </span>
                                        <button class="secondary-btn mini-join-btn" data-join-code="${escapeHtml(r.code)}">Join</button>
                                    </div>
                                `).join("")}
                            </div>
                        </div>
                    ` : ""}

                    <div class="divider-label">or practice vs AI bot</div>
                ` : `
                    <h3>⚔️ 1v1 Live Race</h3>
                    <p class="panel-hint">To race real friends on Wi-Fi or online, double-click <code>START_ONLINE_SERVER.bat</code> (or run <code>node server.js</code>) and open <code>http://localhost:3000</code>.</p>
                `}

                <span class="slider-label">AI Rival Difficulty</span>
                <div class="pill-group">
                    ${Object.entries(DIFFICULTIES).map(([k, d]) => `
                        <button class="pill-btn ${botDiff === k ? "active" : ""}" data-diff="${k}">${d.label}</button>
                    `).join("")}
                </div>
                <button id="btnStartBotRace" class="secondary-btn menu-btn">🤖 Race Live Bot (${DIFFICULTIES[botDiff].label})</button>
            </div>
        `;
    }

    function renderTournamentHtml(online) {
        if (online && onlineTournWaiting) {
            const isHost = onlineTournHostId && myClientId === onlineTournHostId;
            return `
                <div class="mp-card">
                    <h3>🌐 Live Online Tournament</h3>
                    <p class="panel-hint">Players in lobby: <strong>${onlineTournPlayers.length}/4</strong> (host can start with 2+ players!)</p>
                    <div class="lb-list">
                        ${onlineTournPlayers.map((p, idx) => `
                            <div class="lb-row">
                                <span class="lb-rank">${idx === 0 ? "👑" : idx + 1}</span>
                                <strong>${escapeHtml(p.name)}</strong>
                            </div>
                        `).join("")}
                    </div>
                    ${onlineTournBracket ? `
                        <div class="bracket-grid">
                            ${renderOnlineBracketBox("Semi 1", onlineTournBracket.semi1)}
                            ${renderOnlineBracketBox("Semi 2", onlineTournBracket.semi2)}
                        </div>
                        ${renderOnlineBracketBox("GRAND FINAL", onlineTournBracket.final)}
                    ` : ""}
                    ${isHost && onlineTournPlayers.length >= 2 && onlineTournStatus === "waiting"
                        ? `<button id="btnStartOnlineTournNow" class="primary-btn menu-btn">▶ Start Tournament (${onlineTournPlayers.length} Players)</button>`
                        : ""}
                    ${onlineTournStatus === "waiting"
                        ? `<button id="btnLeaveOnlineTourn" class="exit-btn menu-btn">Leave Lobby</button>`
                        : ""}
                </div>
            `;
        }

        if (localTourn) {
            const nextMatch = getCurrentLocalMatch();
            const roundTitle = localTourn.round === "QF" ? "Quarterfinals" : localTourn.round === "SF" ? "Semifinals" : localTourn.round === "F" ? "GRAND FINAL" : "Tournament Complete";
            return `
                <div class="mp-card">
                    <h3>🏆 8-Player Knockout — ${roundTitle}</h3>
                    <div class="bracket-grid">
                        ${localTourn.qf.map((m, i) => renderBracketBox(`QF ${i + 1}`, m)).join("")}
                    </div>
                    ${localTourn.sf.length ? `
                        <div class="bracket-grid">
                            ${localTourn.sf.map((m, i) => renderBracketBox(`Semi ${i + 1}`, m)).join("")}
                        </div>
                    ` : ""}
                    ${localTourn.final ? renderBracketBox("GRAND FINAL", localTourn.final) : ""}

                    ${localTourn.champion ? `<div class="champion-banner">🎉 CHAMPION: ${escapeHtml(localTourn.champion.name)} 🏆</div>` : ""}
                    ${localTourn.playerEliminated ? `<div class="elim-banner">Eliminated! Start a new tournament to try again.</div>` : ""}

                    ${nextMatch ? `<button id="btnPlayNextMatch" class="primary-btn menu-btn">▶ Play ${roundTitle} Match</button>` : ""}
                    <button id="btnNewLocalTourn" class="secondary-btn menu-btn">🔄 New Bracket</button>
                </div>
            `;
        }

        return `
            <div class="mp-card">
                <h3>🏆 Knockout Tournament</h3>
                <p class="panel-hint">Survive the knockout bracket round by round! Win the Grand Final to earn a 🏆 Trophy on your account.</p>
                ${online ? `<button id="btnJoinOnlineTourn" class="primary-btn menu-btn">🌐 Join Online Tournament (2-4 Players)</button>` : ""}
                <button id="btnStartLocalTourn" class="${online ? "secondary-btn" : "primary-btn"} menu-btn">🐠 Start Offline 8-Player Tournament</button>
            </div>
        `;
    }

    function bindRaceEvents() {
        const btnCreate = document.getElementById("btnCreateRoom");
        if (btnCreate) {
            btnCreate.addEventListener("click", () => {
                if (window.MusicModule) MusicModule.playClick();
                sendCreateRoom();
            });
        }

        const btnCopyInvite = document.getElementById("btnCopyInvite");
        if (btnCopyInvite) {
            btnCopyInvite.addEventListener("click", () => {
                copyText(buildInviteLink(hostedRoomCode), "📋 Invite link copied!");
            });
        }

        const btnLeaveRoom = document.getElementById("btnLeaveRoom");
        if (btnLeaveRoom) {
            btnLeaveRoom.addEventListener("click", () => {
                sendLeaveRoom();
                render();
            });
        }

        const btnJoinCode = document.getElementById("btnJoinRoomCode");
        if (btnJoinCode) {
            btnJoinCode.addEventListener("click", () => {
                const input = document.getElementById("joinRoomInput");
                if (window.MusicModule) MusicModule.playClick();
                sendJoinRoom(input ? input.value : "");
            });
        }

        const joinInput = document.getElementById("joinRoomInput");
        if (joinInput) {
            joinInput.addEventListener("keydown", e => {
                if (e.key === "Enter") {
                    sendJoinRoom(joinInput.value);
                }
            });
        }

        modalEl.querySelectorAll("[data-join-code]").forEach(btn => {
            btn.addEventListener("click", () => {
                if (window.MusicModule) MusicModule.playClick();
                sendJoinRoom(btn.dataset.joinCode);
            });
        });

        modalEl.querySelectorAll("[data-diff]").forEach(btn => {
            btn.addEventListener("click", () => {
                if (window.MusicModule) MusicModule.playClick();
                botDiff = btn.dataset.diff;
                render();
            });
        });

        const btnBot = document.getElementById("btnStartBotRace");
        if (btnBot) {
            btnBot.addEventListener("click", () => {
                if (window.MusicModule) MusicModule.playClick();
                const opp = createBotOpponent(botDiff);
                close();
                callbacks.onStartRace({
                    mode: "race",
                    online: false,
                    seed: Math.floor(Math.random() * 999999) + 1,
                    opponent: opp
                });
            });
        }

        const btnOnline = document.getElementById("btnJoinOnlineRace");
        if (btnOnline) {
            btnOnline.addEventListener("click", () => {
                if (window.MusicModule) MusicModule.playClick();
                sendWsJson({
                    type: "race:join",
                    name: AuthModule.getDisplayName(),
                    fishId: CharacterModule.getCurrent().id
                });
                wsQueueing = true;
                render();
            });
        }

        const btnCancel = document.getElementById("btnCancelQueue");
        if (btnCancel) {
            btnCancel.addEventListener("click", () => {
                leaveOnlineRace();
                render();
            });
        }
    }

    function bindTournamentEvents() {
        const btnLocal = document.getElementById("btnStartLocalTourn");
        if (btnLocal) {
            btnLocal.addEventListener("click", () => {
                if (window.MusicModule) MusicModule.playClick();
                startLocalTournament();
            });
        }

        const btnNew = document.getElementById("btnNewLocalTourn");
        if (btnNew) {
            btnNew.addEventListener("click", () => {
                if (window.MusicModule) MusicModule.playClick();
                startLocalTournament();
            });
        }

        const btnNext = document.getElementById("btnPlayNextMatch");
        if (btnNext) {
            btnNext.addEventListener("click", () => {
                if (window.MusicModule) MusicModule.playClick();
                playNextLocalTournamentMatch();
            });
        }

        const btnOnlineTourn = document.getElementById("btnJoinOnlineTourn");
        if (btnOnlineTourn) {
            btnOnlineTourn.addEventListener("click", () => {
                if (window.MusicModule) MusicModule.playClick();
                sendWsJson({
                    type: "tourn:join",
                    name: AuthModule.getDisplayName(),
                    fishId: CharacterModule.getCurrent().id
                });
                onlineTournWaiting = true;
                render();
            });
        }

        const btnStartNow = document.getElementById("btnStartOnlineTournNow");
        if (btnStartNow) {
            btnStartNow.addEventListener("click", () => {
                if (window.MusicModule) MusicModule.playClick();
                sendWsJson({ type: "tourn:start" });
            });
        }

        const btnLeaveTourn = document.getElementById("btnLeaveOnlineTourn");
        if (btnLeaveTourn) {
            btnLeaveTourn.addEventListener("click", () => {
                onlineTournWaiting = false;
                sendWsJson({ type: "tourn:leave" });
                render();
            });
        }
    }

    return {
        init,
        open,
        close,
        isOpen,
        createSeededRandom,
        stepBot,
        sendState,
        requestRematch,
        leaveOnlineRace,
        recordLocalTournamentResult,
        isRematchWaiting: () => rematchWaiting,
        hasActiveLocalTournament: () => Boolean(localTourn && !localTourn.playerEliminated && localTourn.round !== "DONE")
    };
})();
