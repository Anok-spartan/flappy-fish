// ==========================================
// FLAPPY FISH - ZERO-DEPENDENCY GAME SERVER
// Run: node server.js
// Provides:
//   - Static file hosting (http://localhost:3000)
//   - Secure salted scrypt Auth & saved stats API
//   - Real-time WebSocket 1v1 Live Race &
//     4-Player Knockout Tournament Mode
// ==========================================

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const os = require("os");

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

function getLanUrls(port) {
    const urls = [];
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
        for (const net of nets[name] || []) {
            if (net.family === "IPv4" && !net.internal) {
                urls.push(`http://${net.address}:${port}`);
            }
        }
    }
    return urls;
}

const MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon"
};

// ==========================================
// PERSISTENT JSON DATABASE (data/db.json)
// ==========================================

function ensureDb() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
        fs.writeFileSync(DB_FILE, JSON.stringify({ users: {}, sessions: {}, leaderboard: [] }, null, 2));
    }
}

function readDb() {
    ensureDb();
    try {
        return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    } catch {
        return { users: {}, sessions: {}, leaderboard: [] };
    }
}

let db = readDb();

function saveDb() {
    ensureDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// Secure password hashing with built-in scrypt + per-user random salt
function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
    const derived = crypto.scryptSync(password, salt, 64).toString("hex");
    return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
    const [salt, keyHex] = String(storedHash).split(":");
    if (!salt || !keyHex) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, "hex");
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
}

function createSession(username) {
    const token = crypto.randomBytes(32).toString("hex");
    db.sessions[token] = {
        username,
        createdAt: Date.now()
    };
    saveDb();
    return token;
}

function publicUser(user) {
    return {
        username: user.username,
        displayName: user.displayName,
        createdAt: user.createdAt,
        stats: user.stats,
        recentMatches: (user.recentMatches || []).slice(0, 8)
    };
}

function getAuthUser(req) {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token || !db.sessions[token]) return null;
    const session = db.sessions[token];
    const user = db.users[session.username];
    return user ? { token, user } : null;
}

// ==========================================
// HTTP HELPERS
// ==========================================

function sendJson(res, status, payload) {
    const body = JSON.stringify(payload);
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
    });
    res.end(body);
}

function readJsonBody(req) {
    return new Promise((resolve, reject) => {
        let raw = "";
        req.on("data", chunk => {
            raw += chunk;
            if (raw.length > 65536) {
                reject(new Error("Body too large"));
                req.destroy();
            }
        });
        req.on("end", () => {
            try {
                resolve(raw ? JSON.parse(raw) : {});
            } catch {
                reject(new Error("Invalid JSON"));
            }
        });
        req.on("error", reject);
    });
}

function serveStatic(req, res, urlPath) {
    const safePath = urlPath === "/" ? "/index.html" : urlPath;
    const resolved = path.normalize(path.join(ROOT_DIR, safePath));
    if (!resolved.startsWith(ROOT_DIR) || resolved.startsWith(DATA_DIR)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
    }

    fs.readFile(resolved, (err, data) => {
        if (err) {
            res.writeHead(404);
            res.end("Not Found");
            return;
        }
        const ext = path.extname(resolved).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
        res.end(data);
    });
}

// ==========================================
// REST API ROUTER
// ==========================================

async function handleApi(req, res, pathname) {
    if (req.method === "OPTIONS") {
        sendJson(res, 200, { ok: true });
        return;
    }

    try {
        if (pathname === "/api/health" && req.method === "GET") {
            sendJson(res, 200, {
                ok: true,
                mode: "online",
                playersOnline: clients.size,
                raceQueue: raceQueue.length,
                openRooms: [...privateRooms.values()].filter(r => !r.started).length,
                tournamentPlayers: tournamentLobby && tournamentLobby.status === "waiting" ? tournamentLobby.players.length : 0,
                lanUrls: getLanUrls(PORT)
            });
            return;
        }

        if (pathname === "/api/signup" && req.method === "POST") {
            const body = await readJsonBody(req);
            const rawName = String(body.username || "").trim();
            const username = rawName.toLowerCase();
            const password = String(body.password || "");
            const displayName = String(body.displayName || rawName).trim().slice(0, 16);

            if (!/^[a-z0-9_]{3,18}$/.test(username)) {
                sendJson(res, 400, { error: "Username must be 3-18 letters, numbers, or _." });
                return;
            }
            if (password.length < 6) {
                sendJson(res, 400, { error: "Password must be at least 6 characters." });
                return;
            }
            if (db.users[username]) {
                sendJson(res, 409, { error: "Username already exists." });
                return;
            }

            const user = {
                username,
                displayName: displayName || rawName,
                passwordHash: hashPassword(password),
                createdAt: new Date().toISOString(),
                stats: {
                    bestScore: 0,
                    gamesPlayed: 0,
                    totalScore: 0,
                    highestLevel: 1,
                    racesPlayed: 0,
                    raceWins: 0,
                    tournamentsPlayed: 0,
                    tournamentsWon: 0
                },
                recentMatches: []
            };

            db.users[username] = user;
            const token = createSession(username);
            sendJson(res, 201, { token, user: publicUser(user) });
            return;
        }

        if (pathname === "/api/login" && req.method === "POST") {
            const body = await readJsonBody(req);
            const username = String(body.username || "").trim().toLowerCase();
            const password = String(body.password || "");
            const user = db.users[username];

            if (!user || !verifyPassword(password, user.passwordHash)) {
                sendJson(res, 401, { error: "Invalid username or password." });
                return;
            }

            const token = createSession(username);
            sendJson(res, 200, { token, user: publicUser(user) });
            return;
        }

        if (pathname === "/api/logout" && req.method === "POST") {
            const auth = getAuthUser(req);
            if (auth) {
                delete db.sessions[auth.token];
                saveDb();
            }
            sendJson(res, 200, { ok: true });
            return;
        }

        if (pathname === "/api/me" && req.method === "GET") {
            const auth = getAuthUser(req);
            if (!auth) {
                sendJson(res, 401, { error: "Not signed in." });
                return;
            }
            sendJson(res, 200, { user: publicUser(auth.user) });
            return;
        }

        if (pathname === "/api/stats" && req.method === "POST") {
            const auth = getAuthUser(req);
            if (!auth) {
                sendJson(res, 401, { error: "Not signed in." });
                return;
            }
            const body = await readJsonBody(req);
            const score = Math.max(0, Math.floor(Number(body.score) || 0));
            const level = Math.max(1, Math.floor(Number(body.level) || 1));
            const mode = String(body.mode || "solo");
            const won = Boolean(body.won);
            const opponent = body.opponent ? String(body.opponent).slice(0, 16) : null;
            const characterIcon = String(body.characterIcon || "🐠").slice(0, 4);
            const seasonIcon = String(body.seasonIcon || "🫧").slice(0, 4);

            const st = auth.user.stats;
            st.gamesPlayed += 1;
            st.totalScore += score;
            if (score > st.bestScore) st.bestScore = score;
            if (level > st.highestLevel) st.highestLevel = level;
            if (mode === "race") {
                st.racesPlayed += 1;
                if (won) st.raceWins += 1;
            } else if (mode === "tournament") {
                st.tournamentsPlayed += 1;
                if (won) st.tournamentsWon += 1;
            }

            auth.user.recentMatches = auth.user.recentMatches || [];
            auth.user.recentMatches.unshift({
                mode,
                score,
                level,
                won,
                opponent,
                date: new Date().toLocaleDateString()
            });
            auth.user.recentMatches = auth.user.recentMatches.slice(0, 12);

            if (score > 0) {
                db.leaderboard.push({
                    id: Date.now() + "-" + crypto.randomBytes(2).toString("hex"),
                    name: auth.user.displayName,
                    username: auth.user.username,
                    score,
                    level,
                    characterIcon,
                    seasonIcon,
                    date: new Date().toLocaleDateString()
                });
                db.leaderboard.sort((a, b) => b.score - a.score);
                db.leaderboard = db.leaderboard.slice(0, 20);
            }

            saveDb();
            sendJson(res, 200, { user: publicUser(auth.user), leaderboard: db.leaderboard });
            return;
        }

        if (pathname === "/api/leaderboard" && req.method === "GET") {
            sendJson(res, 200, { entries: db.leaderboard || [] });
            return;
        }

        sendJson(res, 404, { error: "API route not found." });
    } catch (err) {
        sendJson(res, 400, { error: err.message || "Bad request" });
    }
}

// ==========================================
// MINIMAL RFC 6455 WEBSOCKET IMPLEMENTATION
// ==========================================

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const clients = new Map(); // id -> { id, socket, name, fishId, roomId, buffer }

function encodeWsText(text) {
    const payload = Buffer.from(text, "utf8");
    const len = payload.length;
    let header;
    if (len < 126) {
        header = Buffer.alloc(2);
        header[0] = 0x81;
        header[1] = len;
    } else if (len < 65536) {
        header = Buffer.alloc(4);
        header[0] = 0x81;
        header[1] = 126;
        header.writeUInt16BE(len, 2);
    } else {
        header = Buffer.alloc(10);
        header[0] = 0x81;
        header[1] = 127;
        header.writeBigUInt64BE(BigInt(len), 2);
    }
    return Buffer.concat([header, payload]);
}

function sendWs(client, obj) {
    if (!client || client.socket.destroyed) return;
    try {
        client.socket.write(encodeWsText(JSON.stringify(obj)));
    } catch {}
}

function decodeWsFrames(client, chunk) {
    client.buffer = Buffer.concat([client.buffer, chunk]);
    const messages = [];

    while (client.buffer.length >= 2) {
        const byte0 = client.buffer[0];
        const byte1 = client.buffer[1];
        const opcode = byte0 & 0x0f;
        const masked = (byte1 & 0x80) !== 0;
        let payloadLen = byte1 & 0x7f;
        let offset = 2;

        if (payloadLen === 126) {
            if (client.buffer.length < 4) break;
            payloadLen = client.buffer.readUInt16BE(2);
            offset = 4;
        } else if (payloadLen === 127) {
            if (client.buffer.length < 10) break;
            payloadLen = Number(client.buffer.readBigUInt64BE(2));
            offset = 10;
        }

        const maskLen = masked ? 4 : 0;
        if (client.buffer.length < offset + maskLen + payloadLen) break;

        let maskKey = null;
        if (masked) {
            maskKey = client.buffer.slice(offset, offset + 4);
            offset += 4;
        }

        const payload = client.buffer.slice(offset, offset + payloadLen);
        client.buffer = client.buffer.slice(offset + payloadLen);

        if (opcode === 0x08) {
            client.socket.end();
            return messages;
        }
        if (opcode === 0x09) {
            // Ping -> Pong
            const pong = Buffer.alloc(2);
            pong[0] = 0x8a;
            pong[1] = 0;
            client.socket.write(pong);
            continue;
        }
        if (opcode !== 0x01) continue;

        if (masked && maskKey) {
            for (let i = 0; i < payload.length; i++) {
                payload[i] ^= maskKey[i % 4];
            }
        }
        messages.push(payload.toString("utf8"));
    }

    return messages;
}

// ==========================================
// REAL-TIME 1v1 RACE & TOURNAMENT MANAGER
// ==========================================

const raceQueue = [];
const rooms = new Map(); // roomId -> { id, players: [c1, c2], seed, scores, alive, finished, mode, roundLabel, code, tournament, matchIdx }
const privateRooms = new Map(); // code -> { code, host, guest, started, createdAt }
let tournamentLobby = null;

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function generateRoomCode() {
    for (let attempt = 0; attempt < 20; attempt++) {
        let code = "";
        for (let i = 0; i < 4; i++) {
            code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
        }
        if (!privateRooms.has(code)) return code;
    }
    return crypto.randomBytes(2).toString("hex").toUpperCase();
}

function broadcastPresence() {
    const payload = {
        type: "presence:update",
        online: clients.size,
        queueSize: raceQueue.length,
        openRooms: [...privateRooms.values()]
            .filter(r => !r.started && r.host && !r.host.socket.destroyed)
            .map(r => ({ code: r.code, hostName: r.host.name, hostFish: r.host.fishId })),
        tournamentPlayers: tournamentLobby && tournamentLobby.status === "waiting"
            ? tournamentLobby.players.length
            : 0
    };
    clients.forEach(c => sendWs(c, payload));
}

function removeFromQueue(client) {
    const idx = raceQueue.indexOf(client);
    if (idx !== -1) raceQueue.splice(idx, 1);
}

function cleanupPrivateRoom(client) {
    if (!client.privateCode) return;
    const pr = privateRooms.get(client.privateCode);
    if (pr) {
        if (pr.host && pr.host.id === client.id) {
            if (pr.guest && !pr.guest.socket.destroyed) {
                pr.guest.privateCode = null;
                sendWs(pr.guest, { type: "room:closed", code: pr.code, reason: "Host left the room." });
            }
            privateRooms.delete(pr.code);
        } else if (pr.guest && pr.guest.id === client.id) {
            pr.guest = null;
            if (pr.host && !pr.host.socket.destroyed) {
                sendWs(pr.host, { type: "room:update", code: pr.code, host: pr.host.name, guest: null });
            }
        }
    }
    client.privateCode = null;
}

function createRaceRoom(p1, p2, extra = {}) {
    const roomId = "race_" + crypto.randomBytes(4).toString("hex");
    const seed = Math.floor(Math.random() * 999999) + 1;
    const mode = extra.tournament ? "tournament" : "race";
    const roundLabel = extra.matchIdx === "semi1" ? "Semifinal 1"
        : extra.matchIdx === "semi2" ? "Semifinal 2"
        : extra.matchIdx === "final" ? "GRAND FINAL"
        : extra.code ? `Room ${extra.code}` : "";

    const room = {
        id: roomId,
        players: [p1, p2],
        seed,
        scores: { [p1.id]: 0, [p2.id]: 0 },
        alive: { [p1.id]: true, [p2.id]: true },
        finished: false,
        mode,
        roundLabel,
        ...extra
    };
    rooms.set(roomId, room);
    p1.roomId = roomId;
    p2.roomId = roomId;
    p1.lastOpponentId = p2.id;
    p2.lastOpponentId = p1.id;

    const startAt = Date.now() + 3000;
    sendWs(p1, {
        type: "race:matched",
        roomId,
        seed,
        startAt,
        mode,
        roundLabel,
        code: extra.code || null,
        opponent: { id: p2.id, name: p2.name, fishId: p2.fishId }
    });
    sendWs(p2, {
        type: "race:matched",
        roomId,
        seed,
        startAt,
        mode,
        roundLabel,
        code: extra.code || null,
        opponent: { id: p1.id, name: p1.name, fishId: p1.fishId }
    });
    return room;
}

function finishRaceRoom(room, winnerClient, loserClient, reason) {
    if (!room || room.finished) return;
    room.finished = true;

    const winScore = winnerClient ? (room.scores[winnerClient.id] || 0) : 0;
    const loseScore = loserClient ? (room.scores[loserClient.id] || 0) : 0;

    if (winnerClient) {
        winnerClient.roomId = null;
        sendWs(winnerClient, {
            type: "race:end",
            roomId: room.id,
            won: true,
            tie: false,
            reason,
            myScore: winScore,
            oppScore: loseScore
        });
    }
    if (loserClient) {
        loserClient.roomId = null;
        sendWs(loserClient, {
            type: "race:end",
            roomId: room.id,
            won: false,
            tie: false,
            reason,
            myScore: loseScore,
            oppScore: winScore
        });
    }

    if (room.tournament && winnerClient) {
        advanceOnlineTournament(room.tournament, room.matchIdx, winnerClient);
    }

    rooms.delete(room.id);
}

function evaluateRaceRoom(room) {
    if (!room || room.finished) return;
    const [p1, p2] = room.players;
    const a1 = room.alive[p1.id];
    const a2 = room.alive[p2.id];
    const s1 = room.scores[p1.id] || 0;
    const s2 = room.scores[p2.id] || 0;

    if (!a1 && a2 && s2 > s1) {
        finishRaceRoom(room, p2, p1, "passed");
    } else if (!a2 && a1 && s1 > s2) {
        finishRaceRoom(room, p1, p2, "passed");
    } else if (!a1 && !a2) {
        if (s1 > s2) finishRaceRoom(room, p1, p2, "higher_score");
        else if (s2 > s1) finishRaceRoom(room, p2, p1, "higher_score");
        else {
            // Tie-breaker: send tie result
            room.finished = true;
            p1.roomId = null;
            p2.roomId = null;
            sendWs(p1, { type: "race:end", roomId: room.id, won: false, tie: true, reason: "tie", myScore: s1, oppScore: s2 });
            sendWs(p2, { type: "race:end", roomId: room.id, won: false, tie: true, reason: "tie", myScore: s2, oppScore: s1 });
            if (room.tournament) {
                advanceOnlineTournament(room.tournament, room.matchIdx, p1);
            }
            rooms.delete(room.id);
        }
    }
}

function broadcastLobby() {
    if (!tournamentLobby) return;
    const payload = {
        type: "tourn:update",
        id: tournamentLobby.id,
        hostId: tournamentLobby.players[0] ? tournamentLobby.players[0].id : null,
        players: tournamentLobby.players.map(p => ({ id: p.id, name: p.name, fishId: p.fishId })),
        status: tournamentLobby.status,
        bracket: tournamentLobby.bracket
    };
    tournamentLobby.players.forEach(p => sendWs(p, payload));
    broadcastPresence();
}

function startOnlineTournament(tourn) {
    if (!tourn || tourn.status !== "waiting" || tourn.players.length < 2) return;
    tourn.status = "running";
    tourn.winners = {};
    const list = tourn.players;

    if (list.length === 2) {
        // Direct Grand Final!
        tourn.bracket = {
            semi1: null,
            semi2: null,
            final: { a: list[0].name, b: list[1].name, winner: null }
        };
        broadcastLobby();
        createRaceRoom(list[0], list[1], { tournament: tourn, matchIdx: "final" });
    } else if (list.length === 3) {
        // P0 gets a bye to the final; P1 vs P2 play Semifinal
        tourn.winners.semi1 = list[0];
        tourn.bracket = {
            semi1: { a: list[0].name, b: "BYE", winner: list[0].name },
            semi2: { a: list[1].name, b: list[2].name, winner: null },
            final: { a: list[0].name, b: "TBD", winner: null }
        };
        broadcastLobby();
        createRaceRoom(list[1], list[2], { tournament: tourn, matchIdx: "semi2" });
    } else {
        const [p0, p1, p2, p3] = list;
        tourn.bracket = {
            semi1: { a: p0.name, b: p1.name, winner: null },
            semi2: { a: p2.name, b: p3.name, winner: null },
            final: { a: "TBD", b: "TBD", winner: null }
        };
        broadcastLobby();
        createRaceRoom(p0, p1, { tournament: tourn, matchIdx: "semi1" });
        createRaceRoom(p2, p3, { tournament: tourn, matchIdx: "semi2" });
    }
}

function advanceOnlineTournament(tourn, matchIdx, winner) {
    if (!tourn) return;
    tourn.bracket[matchIdx].winner = winner.name;
    tourn.winners = tourn.winners || {};
    tourn.winners[matchIdx] = winner;

    if (matchIdx === "semi1") {
        tourn.bracket.final.a = winner.name;
    } else if (matchIdx === "semi2") {
        tourn.bracket.final.b = winner.name;
    } else if (matchIdx === "final") {
        tourn.status = "finished";
        broadcastLobby();
        tourn.players.forEach(p => {
            sendWs(p, {
                type: "tourn:champion",
                champion: winner.name,
                isMe: p.id === winner.id
            });
        });
        if (tournamentLobby && tournamentLobby.id === tourn.id) {
            tournamentLobby = null;
        }
        return;
    }

    broadcastLobby();

    if (tourn.winners.semi1 && tourn.winners.semi2 && !tourn.finalStarted) {
        tourn.finalStarted = true;
        setTimeout(() => {
            createRaceRoom(tourn.winners.semi1, tourn.winners.semi2, {
                tournament: tourn,
                matchIdx: "final"
            });
        }, 1600);
    }
}

function handleWsMessage(client, raw) {
    let msg;
    try {
        msg = JSON.parse(raw);
    } catch {
        return;
    }

    if (msg.type === "hello") {
        client.name = String(msg.name || "Fisher").slice(0, 16);
        client.fishId = String(msg.fishId || "clownfish");
        sendWs(client, {
            type: "welcome",
            id: client.id,
            online: clients.size,
            lanUrls: getLanUrls(PORT)
        });
        broadcastPresence();
        return;
    }

    if (msg.type === "room:create") {
        client.name = String(msg.name || client.name || "Fisher").slice(0, 16);
        client.fishId = String(msg.fishId || client.fishId || "clownfish");
        removeFromQueue(client);
        cleanupPrivateRoom(client);

        const code = generateRoomCode();
        privateRooms.set(code, {
            code,
            host: client,
            guest: null,
            started: false,
            createdAt: Date.now()
        });
        client.privateCode = code;
        sendWs(client, { type: "room:created", code, host: client.name });
        broadcastPresence();
        return;
    }

    if (msg.type === "room:join") {
        client.name = String(msg.name || client.name || "Fisher").slice(0, 16);
        client.fishId = String(msg.fishId || client.fishId || "clownfish");
        const code = String(msg.code || "").trim().toUpperCase().slice(0, 6);
        const pr = privateRooms.get(code);
        if (!pr || !pr.host || pr.host.socket.destroyed) {
            sendWs(client, { type: "room:error", error: `Room "${code}" not found.` });
            return;
        }
        if (pr.host.id === client.id) {
            sendWs(client, { type: "room:error", error: "You are already hosting this room." });
            return;
        }
        if (pr.started || pr.guest) {
            sendWs(client, { type: "room:error", error: `Room "${code}" is already full.` });
            return;
        }

        removeFromQueue(client);
        cleanupPrivateRoom(client);
        pr.guest = client;
        pr.started = true;
        client.privateCode = code;
        pr.host.privateCode = null;
        client.privateCode = null;
        privateRooms.delete(code);

        createRaceRoom(pr.host, client, { code });
        broadcastPresence();
        return;
    }

    if (msg.type === "room:leave") {
        cleanupPrivateRoom(client);
        broadcastPresence();
        return;
    }

    if (msg.type === "race:join") {
        client.name = String(msg.name || client.name || "Fisher").slice(0, 16);
        client.fishId = String(msg.fishId || client.fishId || "clownfish");
        removeFromQueue(client);
        cleanupPrivateRoom(client);
        if (raceQueue.length > 0) {
            const opponent = raceQueue.shift();
            if (opponent && opponent.id !== client.id && !opponent.socket.destroyed) {
                createRaceRoom(opponent, client);
                broadcastPresence();
                return;
            }
        }
        raceQueue.push(client);
        sendWs(client, { type: "race:waiting", queueSize: raceQueue.length });
        broadcastPresence();
        return;
    }

    if (msg.type === "race:rematch") {
        const opp = client.lastOpponentId ? clients.get(client.lastOpponentId) : null;
        if (!opp || opp.socket.destroyed || opp.roomId) {
            sendWs(client, { type: "room:error", error: "Opponent is no longer available for rematch." });
            return;
        }
        if (opp.wantsRematchFrom === client.id) {
            opp.wantsRematchFrom = null;
            client.wantsRematchFrom = null;
            createRaceRoom(opp, client);
            return;
        }
        client.wantsRematchFrom = opp.id;
        sendWs(client, { type: "race:rematch_waiting" });
        sendWs(opp, { type: "race:rematch_invite", fromName: client.name });
        return;
    }

    if (msg.type === "race:leave") {
        removeFromQueue(client);
        cleanupPrivateRoom(client);
        client.wantsRematchFrom = null;
        if (client.roomId && rooms.has(client.roomId)) {
            const room = rooms.get(client.roomId);
            const opp = room.players.find(p => p.id !== client.id);
            finishRaceRoom(room, opp, client, "forfeit");
        }
        broadcastPresence();
        return;
    }

    if (msg.type === "race:state") {
        const room = client.roomId ? rooms.get(client.roomId) : null;
        if (!room || room.finished) return;
        const score = Math.max(0, Math.floor(Number(msg.score) || 0));
        const alive = Boolean(msg.alive);
        room.scores[client.id] = score;
        room.alive[client.id] = alive;

        const opp = room.players.find(p => p.id !== client.id);
        if (opp) {
            sendWs(opp, {
                type: "race:opponent",
                y: Number(msg.y) || 250,
                rot: Number(msg.rot) || 0,
                score,
                alive,
                fishId: msg.fishId || client.fishId,
                name: client.name
            });
        }
        evaluateRaceRoom(room);
        return;
    }

    if (msg.type === "tourn:join") {
        client.name = String(msg.name || client.name || "Fisher").slice(0, 16);
        client.fishId = String(msg.fishId || client.fishId || "clownfish");
        if (!tournamentLobby || tournamentLobby.status !== "waiting") {
            tournamentLobby = {
                id: "tourn_" + crypto.randomBytes(3).toString("hex"),
                status: "waiting",
                players: [],
                bracket: null
            };
        }
        if (!tournamentLobby.players.find(p => p.id === client.id)) {
            tournamentLobby.players.push(client);
        }
        broadcastLobby();
        if (tournamentLobby.players.length >= 4) {
            startOnlineTournament(tournamentLobby);
        }
        return;
    }

    if (msg.type === "tourn:start") {
        if (tournamentLobby && tournamentLobby.status === "waiting") {
            const host = tournamentLobby.players[0];
            if (host && host.id === client.id && tournamentLobby.players.length >= 2) {
                startOnlineTournament(tournamentLobby);
            }
        }
        return;
    }

    if (msg.type === "tourn:leave") {
        if (tournamentLobby && tournamentLobby.status === "waiting") {
            tournamentLobby.players = tournamentLobby.players.filter(p => p.id !== client.id);
            broadcastLobby();
        }
        return;
    }
}

// ==========================================
// HTTP + WEBSOCKET SERVER BOOT
// ==========================================

const server = http.createServer((req, res) => {
    const parsed = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (parsed.pathname.startsWith("/api/")) {
        handleApi(req, res, parsed.pathname);
        return;
    }
    serveStatic(req, res, parsed.pathname);
});

server.on("upgrade", (req, socket) => {
    const key = req.headers["sec-websocket-key"];
    if (!key) {
        socket.destroy();
        return;
    }
    const accept = crypto.createHash("sha1").update(key + WS_GUID).digest("base64");
    socket.write([
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${accept}`,
        "\r\n"
    ].join("\r\n"));

    const client = {
        id: crypto.randomBytes(6).toString("hex"),
        socket,
        name: "Fisher",
        fishId: "clownfish",
        roomId: null,
        privateCode: null,
        lastOpponentId: null,
        wantsRematchFrom: null,
        buffer: Buffer.alloc(0)
    };
    clients.set(client.id, client);

    socket.on("data", chunk => {
        const msgs = decodeWsFrames(client, chunk);
        msgs.forEach(m => handleWsMessage(client, m));
    });

    socket.on("close", () => {
        removeFromQueue(client);
        cleanupPrivateRoom(client);
        if (client.roomId && rooms.has(client.roomId)) {
            const room = rooms.get(client.roomId);
            const opp = room.players.find(p => p.id !== client.id);
            finishRaceRoom(room, opp, client, "disconnect");
        }
        if (tournamentLobby && tournamentLobby.status === "waiting") {
            tournamentLobby.players = tournamentLobby.players.filter(p => p.id !== client.id);
            broadcastLobby();
        }
        clients.delete(client.id);
        broadcastPresence();
    });

    socket.on("error", () => {});
});

// Periodic WebSocket ping keepalive (25s) so NAT/mobile connections stay alive
setInterval(() => {
    const pingFrame = Buffer.from([0x89, 0x00]);
    clients.forEach(c => {
        if (!c.socket.destroyed) {
            try { c.socket.write(pingFrame); } catch {}
        }
    });
}, 25000);

server.listen(PORT, HOST, () => {
    const lanUrls = getLanUrls(PORT);
    console.log(`\n🐠 Flappy Fish TRUE MULTIPLAYER Server running!`);
    console.log(`   Local:   http://localhost:${PORT}`);
    if (lanUrls.length) {
        console.log(`   Wi-Fi / LAN (share with friends on same network):`);
        lanUrls.forEach(u => console.log(`            ${u}`));
    }
    console.log(`   Auth DB: ${DB_FILE}\n`);
});
