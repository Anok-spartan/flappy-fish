// ==========================================
// MODULE: THEMES (js/themes.js)
// Underwater ocean palettes & reef/trench styles
// ==========================================

window.ThemeModule = (() => {
    const STORAGE_KEY = "flappy_theme";

    const themes = {
        classic: {
            id: "classic",
            name: "Coral Reef",
            icon: "🐠",
            accent: "#ffd93d",
            bgGradient: ["#023e8a", "#0077b6"],
            sky: ["#00b4d8", "#0353a4"],
            celestial: { type: "sun", color: "#fff3b0", glow: "rgba(180, 248, 255, 0.45)", x: 270, y: 55, r: 34 },
            stars: false,
            cloudColor: "rgba(210, 248, 255, 0.25)",
            hillsFar: "#0266a3",
            hillsNear: "#024c7f",
            scenery: "hills",
            pipeBody: "#16a085",
            pipeHighlight: "#48d8b7",
            pipeDark: "#0e6251",
            pipeCap: "#1abc9c",
            pipeBorder: "#094237",
            groundTop: "#f4d06f",
            groundAccent: "#e0b34c",
            groundSoil: "#c9973e",
            groundPattern: "#9e7226",
            musicMood: "bright",
            swatch: "linear-gradient(135deg, #00b4d8, #1abc9c)"
        },
        sunset: {
            id: "sunset",
            name: "Lagoon Dusk",
            icon: "🌅",
            accent: "#ff9f43",
            bgGradient: ["#2d142c", "#512b58"],
            sky: ["#ff7e67", "#2b4c7e"],
            celestial: { type: "sun", color: "#ffeaa7", glow: "rgba(255, 165, 100, 0.5)", x: 255, y: 120, r: 42 },
            stars: false,
            cloudColor: "rgba(255, 224, 196, 0.28)",
            hillsFar: "#6c3f6e",
            hillsNear: "#3c2348",
            scenery: "hills",
            pipeBody: "#d35400",
            pipeHighlight: "#f39c12",
            pipeDark: "#873600",
            pipeCap: "#e67e22",
            pipeBorder: "#542200",
            groundTop: "#e5a97c",
            groundAccent: "#c88659",
            groundSoil: "#7d4f3a",
            groundPattern: "#543225",
            musicMood: "chill",
            swatch: "linear-gradient(135deg, #ff7e67, #2b4c7e)"
        },
        neon: {
            id: "neon",
            name: "Abyssal Neon",
            icon: "🪼",
            accent: "#00f5d4",
            bgGradient: ["#060814", "#0f1035"],
            sky: ["#0b132b", "#1c2541"],
            celestial: { type: "moon", color: "#d8f3ff", glow: "rgba(0, 245, 212, 0.38)", x: 280, y: 78, r: 26 },
            stars: true,
            cloudColor: "rgba(0, 245, 212, 0.14)",
            hillsFar: "#1b1f4b",
            hillsNear: "#101432",
            scenery: "city",
            pipeBody: "#162447",
            pipeHighlight: "#00f5d4",
            pipeDark: "#0b1124",
            pipeCap: "#241654",
            pipeBorder: "#00f5d4",
            groundTop: "#00f5d4",
            groundAccent: "#ff2a85",
            groundSoil: "#161130",
            groundPattern: "#2e1c5e",
            musicMood: "arcade",
            swatch: "linear-gradient(135deg, #1c2541, #00f5d4)"
        },
        retro: {
            id: "retro",
            name: "Sunken Arcade",
            icon: "👾",
            accent: "#ffea00",
            bgGradient: ["#0f172a", "#1e1b4b"],
            sky: ["#1a1a2e", "#0f3460"],
            celestial: { type: "sun", color: "#ffea00", glow: "rgba(255, 234, 0, 0.28)", x: 280, y: 80, r: 28 },
            stars: true,
            cloudColor: "rgba(255, 255, 255, 0.13)",
            hillsFar: "#252b48",
            hillsNear: "#0f2a4a",
            scenery: "city",
            pipeBody: "#2d936c",
            pipeHighlight: "#7ae582",
            pipeDark: "#144d38",
            pipeCap: "#ffea00",
            pipeBorder: "#111111",
            groundTop: "#ff006e",
            groundAccent: "#ffea00",
            groundSoil: "#240046",
            groundPattern: "#3c096c",
            musicMood: "arcade",
            swatch: "linear-gradient(135deg, #ff006e, #ffea00)"
        },
        candy: {
            id: "candy",
            name: "Bubblegum Bay",
            icon: "🐚",
            accent: "#ff70a6",
            bgGradient: ["#3c1053", "#4a4e9b"],
            sky: ["#ff9a9e", "#6c63ff"],
            celestial: { type: "sun", color: "#fff8c9", glow: "rgba(255, 255, 255, 0.45)", x: 85, y: 78, r: 30 },
            stars: false,
            cloudColor: "rgba(255, 255, 255, 0.28)",
            hillsFar: "#a29bfe",
            hillsNear: "#8e44ad",
            scenery: "hills",
            pipeBody: "#7b61ff",
            pipeHighlight: "#b79cff",
            pipeDark: "#4e33c7",
            pipeCap: "#ff70a6",
            pipeBorder: "#4e1d5e",
            groundTop: "#70e1b5",
            groundAccent: "#ff70a6",
            groundSoil: "#c98bb9",
            groundPattern: "#a35d96",
            musicMood: "lofi",
            swatch: "linear-gradient(135deg, #ff70a6, #6c63ff)"
        }
    };

    const list = Object.values(themes);
    let currentId = loadSaved();

    function loadSaved() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            return saved && themes[saved] ? saved : "classic";
        } catch {
            return "classic";
        }
    }

    function setTheme(id) {
        if (!themes[id]) return getCurrent();
        currentId = id;
        try { localStorage.setItem(STORAGE_KEY, id); } catch {}
        applyCssVars();
        return themes[currentId];
    }

    function getCurrent() {
        return themes[currentId] || themes.classic;
    }

    function applyCssVars() {
        const t = getCurrent();
        const root = document.documentElement;
        root.style.setProperty("--accent", t.accent);
        root.style.setProperty("--bg-start", t.bgGradient[0]);
        root.style.setProperty("--bg-end", t.bgGradient[1]);
    }

    applyCssVars();

    return {
        list,
        themes,
        getCurrent,
        setTheme,
        applyCssVars
    };
})();
