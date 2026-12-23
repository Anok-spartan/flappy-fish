// ==========================================
// MODULE: GRAPHICS SETTINGS (js/graphics.js)
// Quality presets, visual toggles, FPS & hitbox
// ==========================================

window.GraphicsModule = (() => {
    const STORAGE_KEY = "flappy_graphics";

    const presets = {
        low: {
            preset: "low",
            particles: false,
            weatherDensity: 0,
            clouds: false,
            parallax: false,
            screenShake: false,
            shadows: false,
            showFps: false,
            showHitbox: false,
            hitboxRadius: 10
        },
        medium: {
            preset: "medium",
            particles: true,
            weatherDensity: 18,
            clouds: true,
            parallax: true,
            screenShake: true,
            shadows: false,
            showFps: false,
            showHitbox: false,
            hitboxRadius: 10
        },
        high: {
            preset: "high",
            particles: true,
            weatherDensity: 36,
            clouds: true,
            parallax: true,
            screenShake: true,
            shadows: true,
            showFps: false,
            showHitbox: false,
            hitboxRadius: 10
        }
    };

    let settings = loadSettings();

    function loadSettings() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? { ...presets.high, ...JSON.parse(raw) } : { ...presets.high };
        } catch {
            return { ...presets.high };
        }
    }

    function saveSettings() {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch {}
    }

    function applyPreset(name) {
        if (!presets[name]) return settings;
        const keepDebug = {
            showFps: settings.showFps,
            showHitbox: settings.showHitbox,
            hitboxRadius: settings.hitboxRadius
        };
        settings = { ...presets[name], ...keepDebug };
        saveSettings();
        return getSettings();
    }

    function updateSetting(key, value) {
        if (!(key in settings)) return settings;
        settings[key] = value;
        if (key === "particles" && !value) {
            settings.weatherDensity = 0;
        } else if (key === "particles" && value && settings.weatherDensity === 0) {
            settings.weatherDensity = 24;
        }
        if (["particles", "clouds", "parallax", "screenShake", "shadows"].includes(key)) {
            settings.preset = "custom";
        }
        saveSettings();
        return getSettings();
    }

    function getSettings() {
        return { ...settings };
    }

    return {
        presets,
        getSettings,
        applyPreset,
        updateSetting
    };
})();
