
// ==========================================
// FLAPPY BIRD DELUXE - STAGE 2
// Complete game with in-game restart
// ==========================================

// CANVAS SETUP
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;

const GROUND_HEIGHT = 45;

// HTML ELEMENTS
const scoreText = document.getElementById("score");
const bestText = document.getElementById("best");
const message = document.getElementById("message");

const restartButton = document.getElementById("restart");
const gameOverPanel = document.getElementById("gameOverPanel");

const finalScore = document.getElementById("finalScore");
const finalBest = document.getElementById("finalBest");

// GAME VARIABLES
let bird;
let pipes = [];

let score = 0;
let best = Number(localStorage.getItem("flappyBest")) || 0;

let gameOver = false;
let started = false;

let frame = 0;
let groundOffset = 0;

bestText.textContent = best;

// CLOUDS
const clouds = [
    { x: 40, y: 100, speed: 0.3 },
    { x: 210, y: 175, speed: 0.2 },
    { x: 340, y: 75, speed: 0.4 }
];

// ==========================================
// RESET GAME
// ==========================================

function resetGame() {

    bird = {
        x: 80,
        y: 250,
        velocity: 0,
        gravity: 0.4,
        jump: -7,
        radius: 10,
        rotation: 0
    };

    pipes = [];

    score = 0;

    frame = 0;
    groundOffset = 0;

    gameOver = false;
    started = false;

    scoreText.textContent = score;

    message.textContent = "Press SPACE or CLICK to fly!";

    gameOverPanel.classList.remove("show");

    finalScore.textContent = "0";
    finalBest.textContent = best;
}

// ==========================================
// BIRD MOVEMENT
// ==========================================

function flap() {

    if (gameOver) return;

    started = true;

    bird.velocity = bird.jump;

    message.textContent = "Keep flying!";
}

// ==========================================
// CREATE PIPES
// ==========================================

function createPipe() {

    const gap = 155;

    const topHeight = Math.random() * 180 + 80;

    pipes.push({
        x: W + 10,
        top: topHeight,
        bottom: topHeight + gap,
        width: 55,
        passed: false
    });
}

// ==========================================
// BACKGROUND
// ==========================================

function drawBackground() {

    const gradient = ctx.createLinearGradient(
        0, 0, 0, H
    );

    gradient.addColorStop(0, "#65c9ef");
    gradient.addColorStop(1, "#d3f4ff");

    ctx.fillStyle = gradient;

    ctx.fillRect(0, 0, W, H);

    // SUN
    ctx.fillStyle = "#ffe66d";

    ctx.beginPath();

    ctx.arc(290, 90, 35, 0, Math.PI * 2);

    ctx.fill();

    // CLOUDS
    clouds.forEach(cloud => {

        if (started && !gameOver) {

            cloud.x -= cloud.speed;

            if (cloud.x < -70) {
                cloud.x = W + 50;
            }
        }

        drawCloud(cloud.x, cloud.y);
    });
}

// ==========================================
// DRAW CLOUDS
// ==========================================

function drawCloud(x, y) {

    ctx.fillStyle = "rgba(255,255,255,0.9)";

    ctx.beginPath();

    ctx.arc(x, y, 19, 0, Math.PI * 2);
    ctx.arc(x + 22, y - 10, 25, 0, Math.PI * 2);
    ctx.arc(x + 47, y, 19, 0, Math.PI * 2);

    ctx.fill();
}

// ==========================================
// DRAW BIRD
// ==========================================

function drawBird() {

    const wing = Math.sin(frame * 0.3) * 5;

    ctx.save();

    ctx.translate(bird.x, bird.y);

    // ROTATION
    if (started) {

        bird.rotation = Math.min(
            0.8,
            Math.max(-0.5, bird.velocity * 0.08)
        );

    } else {

        bird.rotation = Math.sin(frame * 0.08) * 0.05;
    }

    ctx.rotate(bird.rotation);

    // TAIL
    ctx.fillStyle = "#e99a18";

    ctx.beginPath();

    ctx.moveTo(-12, 2);
    ctx.lineTo(-27, -5);
    ctx.lineTo(-25, 8);

    ctx.closePath();
    ctx.fill();

    // BODY
    ctx.fillStyle = "#ffcf32";

    ctx.beginPath();

    ctx.ellipse(0, 0, 18, 14, 0, 0, Math.PI * 2);

    ctx.fill();

    // WING
    ctx.fillStyle = "#f3a51d";

    ctx.beginPath();

    ctx.ellipse(
        -5,
        wing,
        10,
        7,
        -0.2,
        0,
        Math.PI * 2
    );

    ctx.fill();

    // EYE
    ctx.fillStyle = "white";

    ctx.beginPath();

    ctx.arc(8, -7, 6, 0, Math.PI * 2);

    ctx.fill();

    // PUPIL
    ctx.fillStyle = "#222";

    ctx.beginPath();

    ctx.arc(10, -7, 2.5, 0, Math.PI * 2);

    ctx.fill();

    // BEAK
    ctx.fillStyle = "#ff7b24";

    ctx.beginPath();

    ctx.moveTo(14, 0);
    ctx.lineTo(27, 5);
    ctx.lineTo(14, 9);

    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

// ==========================================
// DRAW PIPE
// ==========================================

function drawPipe(x, y, width, height, upsideDown = false) {

    const capHeight = 18;

    // PIPE BODY
    ctx.fillStyle = "#168b42";

    ctx.fillRect(x, y, width, height);

    // HIGHLIGHT
    ctx.fillStyle = "#35c759";

    ctx.fillRect(x + 7, y, 9, height);

    // DARK EDGE
    ctx.fillStyle = "#087331";

    ctx.fillRect(x + width - 7, y, 7, height);

    // CORRECT CAP POSITION
    const capY = upsideDown
        ? y + height - capHeight
        : y;

    // PIPE CAP
    ctx.fillStyle = "#159c46";

    ctx.fillRect(
        x - 6,
        capY,
        width + 12,
        capHeight
    );

    // BORDER
    ctx.strokeStyle = "#075e2b";
    ctx.lineWidth = 2;

    ctx.strokeRect(
        x - 6,
        capY,
        width + 12,
        capHeight
    );
}

// ==========================================
// DRAW ALL PIPES
// ==========================================

function drawPipes() {

    pipes.forEach(pipe => {

        // UPPER PIPE
        drawPipe(
            pipe.x,
            0,
            pipe.width,
            pipe.top,
            true
        );

        // LOWER PIPE
        drawPipe(
            pipe.x,
            pipe.bottom,
            pipe.width,
            H - GROUND_HEIGHT - pipe.bottom,
            false
        );

    });
}

// ==========================================
// DRAW GROUND
// ==========================================

function drawGround() {

    // GRASS
    ctx.fillStyle = "#83d44b";

    ctx.fillRect(
        0,
        H - GROUND_HEIGHT,
        W,
        12
    );

    // SOIL
    ctx.fillStyle = "#d6a44b";

    ctx.fillRect(
        0,
        H - GROUND_HEIGHT + 12,
        W,
        GROUND_HEIGHT - 12
    );

    // MOVING PATTERN
    ctx.fillStyle = "#9a6a32";

    for (let x = -30; x < W + 30; x += 30) {

        ctx.fillRect(
            x - groundOffset,
            H - 17,
            14,
            5
        );
    }

    // GRASS DETAILS
    ctx.fillStyle = "#4ba832";

    for (let x = 0; x < W; x += 18) {

        ctx.fillRect(
            x,
            H - GROUND_HEIGHT,
            9,
            5
        );
    }
}

// ==========================================
// UPDATE GAME
// ==========================================

function update() {

    if (!started || gameOver) return;

    // GRAVITY
    bird.velocity += bird.gravity;

    // BIRD MOVEMENT
    bird.y += bird.velocity;

    // PIPE MOVEMENT
    pipes.forEach(pipe => {

        pipe.x -= 2.5;

        // SCORING
        if (
            !pipe.passed &&
            pipe.x + pipe.width < bird.x
        ) {

            pipe.passed = true;

            score++;

            scoreText.textContent = score;
        }

        // COLLISION
        const hitPipe =
            bird.x + bird.radius > pipe.x - 6 &&
            bird.x - bird.radius < pipe.x + pipe.width + 6 &&
            (
                bird.y - bird.radius < pipe.top + 18 ||
                bird.y + bird.radius > pipe.bottom - 18
            );

        if (hitPipe) {
            endGame();
        }

    });

    // REMOVE OLD PIPES
    pipes = pipes.filter(
        pipe => pipe.x + pipe.width + 10 > 0
    );

    // GROUND MOVEMENT
    groundOffset = (groundOffset + 2.5) % 30;

    // GROUND AND CEILING COLLISION
    if (
        bird.y + bird.radius > H - GROUND_HEIGHT ||
        bird.y - bird.radius < 0
    ) {

        endGame();
    }
}

// ==========================================
// GAME OVER
// ==========================================

function endGame() {

    if (gameOver) return;

    gameOver = true;

    message.textContent = "Game Over!";

    // UPDATE BEST SCORE
    if (score > best) {

        best = score;

        localStorage.setItem(
            "flappyBest",
            best
        );

        bestText.textContent = best;
    }

    // UPDATE GAME OVER PANEL
    finalScore.textContent = score;
    finalBest.textContent = best;

    // SHOW IN-GAME RESTART PANEL
    gameOverPanel.classList.add("show");
}

// ==========================================
// MAIN GAME LOOP
// ==========================================

function draw() {

    frame++;

    // BACKGROUND
    drawBackground();

    // GAME PHYSICS
    update();

    // DRAW OBJECTS
    drawPipes();
    drawGround();
    drawBird();

    // GENERATE PIPES
    if (started && !gameOver) {

        if (frame % 100 === 0) {
            createPipe();
        }
    }

    // CONTINUE ANIMATION
    requestAnimationFrame(draw);
}

// ==========================================
// CONTROLS
// ==========================================

// KEYBOARD
document.addEventListener("keydown", event => {

    if (event.code === "Space") {

        event.preventDefault();

        if (gameOver) return;

        flap();
    }

});

// MOUSE
canvas.addEventListener("click", flap);

// RESTART BUTTON
restartButton.addEventListener("click", () => {

    resetGame();

});

// ==========================================
// INITIALIZE
// ==========================================

resetGame();

draw();

// ==========================================
// END OF STAGE 2
// ==========================================
