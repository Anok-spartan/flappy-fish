// ==========================================
// MODULE: LEADERBOARD (js/leaderboard.js)
// LocalStorage Top-10 score table & best score
// ==========================================

window.LeaderboardModule = (() => {
    const STORAGE_KEY = "flappy_leaderboard_v1";
    const NAME_KEY = "flappy_player_name";
    const MAX_ENTRIES = 10;

    function loadEntries() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function saveEntries(entries) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)));
        } catch {}
    }

    function getEntries() {
        return loadEntries();
    }

    function getBestScore() {
        const entries = loadEntries();
        const legacyBest = Number(localStorage.getItem("flappyBest")) || 0;
        const tableBest = entries.length ? entries[0].score : 0;
        return Math.max(legacyBest, tableBest);
    }

    function getPlayerName() {
        try {
            return localStorage.getItem(NAME_KEY) || "Player";
        } catch {
            return "Player";
        }
    }

    function setPlayerName(name) {
        const clean = (name || "Player").trim().slice(0, 14) || "Player";
        try { localStorage.setItem(NAME_KEY, clean); } catch {}
        return clean;
    }

    function addScore({ name, score, level, characterIcon, themeName, seasonIcon }) {
        const numericScore = Math.max(0, Math.floor(Number(score) || 0));
        if (numericScore <= 0) return { saved: false, entries: loadEntries() };

        const cleanName = setPlayerName(name);
        const entries = loadEntries();

        entries.push({
            id: Date.now() + "-" + Math.random().toString(36).slice(2, 6),
            name: cleanName,
            score: numericScore,
            level: level || 1,
            characterIcon: characterIcon || "🐠",
            themeName: themeName || "Coral Reef",
            seasonIcon: seasonIcon || "🫧",
            date: new Date().toLocaleDateString()
        });

        entries.sort((a, b) => b.score - a.score);
        const trimmed = entries.slice(0, MAX_ENTRIES);
        saveEntries(trimmed);

        try {
            if (numericScore > (Number(localStorage.getItem("flappyBest")) || 0)) {
                localStorage.setItem("flappyBest", String(numericScore));
            }
        } catch {}

        return { saved: true, entries: trimmed };
    }

    function clear() {
        try {
            localStorage.removeItem(STORAGE_KEY);
            localStorage.removeItem("flappyBest");
        } catch {}
    }

    return {
        getEntries,
        getBestScore,
        getPlayerName,
        setPlayerName,
        addScore,
        clear
    };
})();
