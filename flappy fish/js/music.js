// ==========================================
// MODULE: MUSIC & SFX (js/music.js)
// Web Audio API synthesizer (no external files)
// ==========================================

window.MusicModule = (() => {
    const STORAGE_KEY = "flappy_audio";

    let settings = loadSettings();
    let audioCtx = null;
    let masterGain = null;
    let musicGain = null;
    let sfxGain = null;
    let loopTimer = null;
    let stepIndex = 0;
    let isPlaying = false;

    const tracks = {
        bright: {
            name: "Sunny Chiptune",
            tempo: 170,
            wave: "triangle",
            melody: [523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 698.46, 659.25, 587.33, 0],
            bass: [130.81, 0, 196, 0, 146.83, 0, 196, 0, 164.81, 0, 196, 0, 174.61, 0, 196, 0]
        },
        chill: {
            name: "Sunset Breeze",
            tempo: 250,
            wave: "sine",
            melody: [392, 493.88, 587.33, 493.88, 440, 523.25, 659.25, 0, 392, 440, 493.88, 587.33, 523.25, 440, 392, 0],
            bass: [196, 0, 0, 196, 220, 0, 0, 220, 164.81, 0, 0, 164.81, 146.83, 0, 0, 0]
        },
        arcade: {
            name: "Cyber Pulse",
            tempo: 145,
            wave: "square",
            melody: [329.63, 392, 493.88, 659.25, 587.33, 493.88, 392, 329.63, 293.66, 392, 493.88, 587.33, 493.88, 440, 392, 0],
            bass: [82.41, 82.41, 164.81, 82.41, 98, 98, 196, 98, 73.42, 73.42, 146.83, 73.42, 110, 0, 98, 0]
        },
        lofi: {
            name: "Cloud Lo-Fi",
            tempo: 290,
            wave: "triangle",
            melody: [349.23, 440, 523.25, 0, 392, 493.88, 587.33, 0, 329.63, 392, 493.88, 440, 293.66, 349.23, 440, 0],
            bass: [174.61, 0, 130.81, 0, 196, 0, 146.83, 0, 164.81, 0, 123.47, 0, 146.83, 0, 110, 0]
        }
    };

    function loadSettings() {
        const defaults = {
            musicOn: true,
            sfxOn: true,
            volume: 0.45,
            trackMode: "auto" // auto | bright | chill | arcade | lofi
        };
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
        } catch {
            return defaults;
        }
    }

    function saveSettings() {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch {}
    }

    function ensureContext() {
        if (!audioCtx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            audioCtx = new AudioCtx();
            masterGain = audioCtx.createGain();
            musicGain = audioCtx.createGain();
            sfxGain = audioCtx.createGain();

            musicGain.connect(masterGain);
            sfxGain.connect(masterGain);
            masterGain.connect(audioCtx.destination);
            applyGains();
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    }

    function applyGains() {
        if (!masterGain) return;
        masterGain.gain.value = settings.volume;
        musicGain.gain.value = settings.musicOn ? 0.18 : 0;
        sfxGain.gain.value = settings.sfxOn ? 0.32 : 0;
    }

    function getActiveTrack() {
        if (settings.trackMode !== "auto" && tracks[settings.trackMode]) {
            return tracks[settings.trackMode];
        }
        const mood = window.ThemeModule ? window.ThemeModule.getCurrent().musicMood : "bright";
        return tracks[mood] || tracks.bright;
    }

    function playTone(freq, duration, wave, targetGain, startOffset = 0, endFreq = null, gainPeak = 0.5) {
        if (!freq || !audioCtx) return;
        const now = audioCtx.currentTime + startOffset;
        const osc = audioCtx.createOscillator();
        const env = audioCtx.createGain();

        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq) {
            osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
        }

        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
        env.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.connect(env);
        env.connect(targetGain);

        osc.start(now);
        osc.stop(now + duration + 0.02);
    }

    function tickMusic() {
        if (!isPlaying || !settings.musicOn || !audioCtx || audioCtx.state !== "running") return;
        const track = getActiveTrack();
        const note = track.melody[stepIndex % track.melody.length];
        const bass = track.bass[stepIndex % track.bass.length];

        if (note) {
            playTone(note, (track.tempo / 1000) * 0.85, track.wave, musicGain, 0, null, track.wave === "square" ? 0.22 : 0.45);
        }
        if (bass) {
            playTone(bass, (track.tempo / 1000) * 1.15, "triangle", musicGain, 0, null, 0.38);
        }

        stepIndex = (stepIndex + 1) % track.melody.length;
    }

    function restartLoop() {
        if (loopTimer) {
            clearInterval(loopTimer);
            loopTimer = null;
        }
        if (isPlaying && settings.musicOn) {
            const track = getActiveTrack();
            loopTimer = setInterval(tickMusic, track.tempo);
        }
    }

    function startMusic() {
        ensureContext();
        isPlaying = true;
        applyGains();
        restartLoop();
    }

    function stopMusic() {
        isPlaying = false;
        if (loopTimer) {
            clearInterval(loopTimer);
            loopTimer = null;
        }
    }

    function onThemeChanged() {
        if (isPlaying && settings.trackMode === "auto") {
            restartLoop();
        }
    }

    function setMusicOn(val) {
        settings.musicOn = Boolean(val);
        saveSettings();
        applyGains();
        if (settings.musicOn) {
            startMusic();
        } else if (loopTimer) {
            clearInterval(loopTimer);
            loopTimer = null;
        }
    }

    function setSfxOn(val) {
        settings.sfxOn = Boolean(val);
        saveSettings();
        applyGains();
    }

    function setVolume(val) {
        settings.volume = Math.max(0, Math.min(1, Number(val)));
        saveSettings();
        applyGains();
    }

    function setTrackMode(mode) {
        settings.trackMode = mode;
        saveSettings();
        if (isPlaying) restartLoop();
    }

    function getSettings() {
        return { ...settings };
    }

    // ---- Sound Effects ----
    function playFlap() {
        if (!settings.sfxOn) return;
        ensureContext();
        playTone(300, 0.11, "sine", sfxGain, 0, 560, 0.55);
    }

    function playScore() {
        if (!settings.sfxOn) return;
        ensureContext();
        playTone(660, 0.09, "triangle", sfxGain, 0, null, 0.45);
        playTone(990, 0.14, "triangle", sfxGain, 0.07, null, 0.45);
    }

    function playLevelUp() {
        if (!settings.sfxOn) return;
        ensureContext();
        playTone(523.25, 0.1, "triangle", sfxGain, 0, null, 0.5);
        playTone(659.25, 0.1, "triangle", sfxGain, 0.09, null, 0.5);
        playTone(783.99, 0.1, "triangle", sfxGain, 0.18, null, 0.5);
        playTone(1046.5, 0.28, "triangle", sfxGain, 0.27, null, 0.55);
    }

    function playCrash() {
        if (!settings.sfxOn) return;
        ensureContext();
        playTone(210, 0.22, "sawtooth", sfxGain, 0, 55, 0.6);
        playTone(120, 0.25, "square", sfxGain, 0.04, 38, 0.35);
    }

    function playClick() {
        if (!settings.sfxOn) return;
        ensureContext();
        playTone(520, 0.05, "sine", sfxGain, 0, 680, 0.25);
    }

    return {
        tracks,
        getSettings,
        getActiveTrack,
        setMusicOn,
        setSfxOn,
        setVolume,
        setTrackMode,
        startMusic,
        stopMusic,
        onThemeChanged,
        unlock: ensureContext,
        playFlap,
        playScore,
        playLevelUp,
        playCrash,
        playClick
    };
})();
