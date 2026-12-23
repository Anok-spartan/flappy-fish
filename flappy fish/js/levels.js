// ==========================================
// MODULE: LEVELS (js/levels.js)
// Progressive difficulty tiers & pipe dynamics
// ==========================================

window.LevelModule = (() => {
    const STORAGE_KEY = "flappy_start_level";

    const levels = [
        {
            level: 1,
            name: "Breeze",
            minScore: 0,
            pipeSpeed: 2.3,
            gap: 168,
            spawnFrames: 105,
            movingPipes: false,
            moveSpeed: 0,
            moveRange: 0,
            color: "#69f0ae"
        },
        {
            level: 2,
            name: "Skyline",
            minScore: 8,
            pipeSpeed: 2.7,
            gap: 156,
            spawnFrames: 96,
            movingPipes: false,
            moveSpeed: 0,
            moveRange: 0,
            color: "#40c4ff"
        },
        {
            level: 3,
            name: "Tailwind",
            minScore: 18,
            pipeSpeed: 3.1,
            gap: 146,
            spawnFrames: 88,
            movingPipes: true,
            moveSpeed: 0.7,
            moveRange: 26,
            color: "#ffd740"
        },
        {
            level: 4,
            name: "Stormfront",
            minScore: 30,
            pipeSpeed: 3.5,
            gap: 138,
            spawnFrames: 82,
            movingPipes: true,
            moveSpeed: 1.0,
            moveRange: 36,
            color: "#ff9100"
        },
        {
            level: 5,
            name: "Supersonic",
            minScore: 45,
            pipeSpeed: 3.9,
            gap: 130,
            spawnFrames: 76,
            movingPipes: true,
            moveSpeed: 1.35,
            moveRange: 44,
            color: "#ff5252"
        },
        {
            level: 6,
            name: "Legend",
            minScore: 65,
            pipeSpeed: 4.35,
            gap: 124,
            spawnFrames: 70,
            movingPipes: true,
            moveSpeed: 1.65,
            moveRange: 52,
            color: "#ea80fc"
        }
    ];

    let startLevelNum = loadStartLevel();

    function loadStartLevel() {
        try {
            const val = Number(localStorage.getItem(STORAGE_KEY));
            return val >= 1 && val <= levels.length ? val : 1;
        } catch {
            return 1;
        }
    }

    function setStartLevel(num) {
        const clamped = Math.max(1, Math.min(levels.length, Number(num) || 1));
        startLevelNum = clamped;
        try { localStorage.setItem(STORAGE_KEY, String(clamped)); } catch {}
        return getByNumber(clamped);
    }

    function getStartLevel() {
        return getByNumber(startLevelNum);
    }

    function getByNumber(num) {
        return levels.find(l => l.level === num) || levels[0];
    }

    function getForScore(score) {
        let active = getStartLevel();
        for (const lvl of levels) {
            if (lvl.level >= startLevelNum && score >= lvl.minScore) {
                active = lvl;
            }
        }
        return active;
    }

    function getNextLevel(currentLevelNum) {
        return levels.find(l => l.level === currentLevelNum + 1) || null;
    }

    function getProgress(score, currentLevelObj) {
        const next = getNextLevel(currentLevelObj.level);
        if (!next) return 1;
        const start = currentLevelObj.minScore;
        const span = Math.max(1, next.minScore - start);
        return Math.max(0, Math.min(1, (score - start) / span));
    }

    return {
        list: levels,
        getStartLevel,
        setStartLevel,
        getByNumber,
        getForScore,
        getNextLevel,
        getProgress
    };
})();
