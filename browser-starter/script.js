"use strict";

const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const overlay = document.querySelector("#game-overlay");
const overlayKicker = document.querySelector("#overlay-kicker");
const overlayTitle = document.querySelector("#overlay-title");
const overlayCopy = document.querySelector("#overlay-copy");
const overlayAction = document.querySelector("#overlay-action");
const newGameButton = document.querySelector("#new-game");
const pauseButton = document.querySelector("#pause-game");
const leftControl = document.querySelector("#move-left");
const rightControl = document.querySelector("#move-right");
const gameStatus = document.querySelector("#game-status");
const stageMessage = document.querySelector("#stage-message");
const scoreDisplay = document.querySelector("#score");
const livesDisplay = document.querySelector("#lives");
const levelDisplay = document.querySelector("#level");
const brickCountDisplay = document.querySelector("#brick-count");

const WORLD = { width: 960, height: 600 };
const BRICK_COLORS = ["#ff765e", "#f6bb56", "#73c9c0", "#a5cf65", "#b3a5e0"];
const keysDown = new Set();
const paddle = { x: WORLD.width / 2, y: WORLD.height - 52, width: 132, height: 15, speed: 610 };
const ball = { x: WORLD.width / 2, y: 524, radius: 9, vx: 130, vy: -360, speed: 383 };

let bricks = [];
let score = 0;
let lives = 3;
let level = 1;
let gameState = "ready";
let restartAfterLoss = false;
let lastFrameTime = 0;

function makeBricks() {
  const columns = 8;
  const rows = 5;
  const brickWidth = 94;
  const brickHeight = 24;
  const gap = 14;
  const startX = (WORLD.width - (columns * brickWidth + (columns - 1) * gap)) / 2;

  bricks = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      bricks.push({
        x: startX + column * (brickWidth + gap),
        y: 84 + row * (brickHeight + gap),
        width: brickWidth,
        height: brickHeight,
        color: BRICK_COLORS[(row + level - 1) % BRICK_COLORS.length],
        alive: true,
      });
    }
  }
  updateHud();
}

function updateHud() {
  scoreDisplay.textContent = String(score).padStart(4, "0");
  livesDisplay.textContent = String(lives);
  levelDisplay.textContent = String(level).padStart(2, "0");
  brickCountDisplay.textContent = String(bricks.filter((brick) => brick.alive).length);
}

function setState(nextState, message) {
  gameState = nextState;
  const isPlaying = nextState === "playing";
  const isPaused = nextState === "paused";
  overlay.hidden = isPlaying;
  pauseButton.disabled = !isPlaying && !isPaused;
  pauseButton.textContent = isPaused ? "▶" : "Ⅱ";
  pauseButton.setAttribute("aria-label", isPaused ? "Devam et" : "Duraklat");
  pauseButton.title = isPaused ? "Devam et" : "Duraklat";
  pauseButton.setAttribute("aria-label", isPaused ? "Devam et" : "Duraklat");
  pauseButton.title = isPaused ? "Devam et" : "Duraklat";
  gameStatus.textContent = {
    ready: "Hazır",
    playing: "Oyunda",
    paused: "Duraklatıldı",
    won: "Tamamlandı",
    lost: "Oyun bitti",
  }[nextState];
  stageMessage.textContent = message;

  if (nextState === "ready") {
    overlayKicker.textContent = restartAfterLoss ? "YENİ TUR" : "HAZIR MISIN?";
    overlayTitle.textContent = restartAfterLoss ? "Baştan başlayalım." : "İlk top sende.";
    overlayCopy.textContent = restartAfterLoss
      ? "Yeni oyun skorunu ve tuğlaları sıfırlar."
      : message;
    overlayAction.innerHTML = restartAfterLoss
      ? "Yeni oyuna başla <span aria-hidden=\"true\">→</span>"
      : "Oyuna başla <span aria-hidden=\"true\">→</span>";
  } else if (isPaused) {
    overlayKicker.textContent = "KISA BİR MOLA";
    overlayTitle.textContent = "Oyun durdu.";
    overlayCopy.textContent = "Hazır olduğunda kaldığın yerden devam et.";
    overlayAction.innerHTML = "Devam et <span aria-hidden=\"true\">→</span>";
  } else if (nextState === "won") {
    overlayKicker.textContent = "SEVİYE TAMAMLANDI";
    overlayTitle.textContent = "Harika vuruş.";
    overlayCopy.textContent = `Seviye ${level} temizlendi. Sıradaki düzen hazır.`;
    overlayAction.innerHTML = "Devam et <span aria-hidden=\"true\">→</span>";
  } else if (nextState === "lost") {
    overlayKicker.textContent = "OYUN BİTTİ";
    overlayTitle.textContent = "Bir tur daha?";
    overlayCopy.textContent = `Toplam skorun ${score}. Yeni oyunda yeniden dene.`;
    overlayAction.innerHTML = "Yeniden oyna <span aria-hidden=\"true\">→</span>";
  }
}

function resetBall() {
  paddle.x = WORLD.width / 2;
  ball.x = WORLD.width / 2;
  ball.y = paddle.y - ball.radius - 8;
  ball.speed = 383 + (level - 1) * 28;
  ball.vx = ball.speed * 0.34;
  ball.vy = -Math.sqrt(ball.speed * ball.speed - ball.vx * ball.vx);
}

function startLevel() {
  makeBricks();
  resetBall();
  setState("ready", "Topu fırlatmaya hazır");
}

function newGame() {
  score = 0;
  lives = 3;
  level = 1;
  restartAfterLoss = false;
  startLevel();
  canvas.focus({ preventScroll: true });
}

function launchBall() {
  if (gameState === "ready") {
    if (restartAfterLoss) newGame();
    setState("playing", "Raketini hareket ettir");
  } else if (gameState === "paused") {
    setState("playing", "Raketini hareket ettir");
  } else if (gameState === "won") {
    level += 1;
    startLevel();
    setState("playing", "Raketini hareket ettir");
  } else if (gameState === "lost") {
    newGame();
    setState("playing", "Raketini hareket ettir");
  }
  canvas.focus({ preventScroll: true });
}

function togglePause() {
  if (gameState === "playing") {
    setState("paused", "Oyun duraklatıldı");
  } else if (gameState === "paused") {
    setState("playing", "Raketini hareket ettir");
  }
}

function movePaddleTo(clientX) {
  const bounds = canvas.getBoundingClientRect();
  const worldX = ((clientX - bounds.left) / bounds.width) * WORLD.width;
  paddle.x = Math.max(paddle.width / 2, Math.min(WORLD.width - paddle.width / 2, worldX));
  if (gameState === "ready") ball.x = paddle.x;
}

function collideWithBrick(previousX, previousY) {
  for (const brick of bricks) {
    if (!brick.alive) continue;

    const nearestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.width));
    const nearestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.height));
    const deltaX = ball.x - nearestX;
    const deltaY = ball.y - nearestY;
    if (deltaX * deltaX + deltaY * deltaY > ball.radius * ball.radius) continue;

    brick.alive = false;
    score += 10 * level;
    updateHud();

    if (previousY + ball.radius <= brick.y || previousY - ball.radius >= brick.y + brick.height) {
      ball.vy *= -1;
    } else if (previousX + ball.radius <= brick.x || previousX - ball.radius >= brick.x + brick.width) {
      ball.vx *= -1;
    } else if (Math.abs(deltaX) > Math.abs(deltaY)) {
      ball.vx *= -1;
    } else {
      ball.vy *= -1;
    }

    if (bricks.every((item) => !item.alive)) setState("won", "Tüm tuğlalar kırıldı");
    return;
  }
}

function update(deltaTime) {
  if (gameState !== "playing") return;

  if (keysDown.has("ArrowLeft") || keysDown.has("a")) paddle.x -= paddle.speed * deltaTime;
  if (keysDown.has("ArrowRight") || keysDown.has("d")) paddle.x += paddle.speed * deltaTime;
  paddle.x = Math.max(paddle.width / 2, Math.min(WORLD.width - paddle.width / 2, paddle.x));

  const longestMove = Math.max(Math.abs(ball.vx * deltaTime), Math.abs(ball.vy * deltaTime));
  const substeps = Math.max(1, Math.ceil(longestMove / (ball.radius * 0.55)));
  const stepTime = deltaTime / substeps;

  for (let step = 0; step < substeps && gameState === "playing"; step += 1) {
    const previousX = ball.x;
    const previousY = ball.y;
    ball.x += ball.vx * stepTime;
    ball.y += ball.vy * stepTime;

    if (ball.x - ball.radius < 0) {
      ball.x = ball.radius;
      ball.vx = Math.abs(ball.vx);
    } else if (ball.x + ball.radius > WORLD.width) {
      ball.x = WORLD.width - ball.radius;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y - ball.radius < 0) {
      ball.y = ball.radius;
      ball.vy = Math.abs(ball.vy);
    }

    const hitsPaddle = ball.vy > 0
      && previousY + ball.radius <= paddle.y
      && ball.y + ball.radius >= paddle.y
      && ball.x + ball.radius >= paddle.x - paddle.width / 2
      && ball.x - ball.radius <= paddle.x + paddle.width / 2;

    if (hitsPaddle) {
      ball.y = paddle.y - ball.radius;
      const hitPosition = (ball.x - paddle.x) / (paddle.width / 2);
      const angle = Math.max(-1.05, Math.min(1.05, hitPosition * 1.05));
      ball.vx = ball.speed * Math.sin(angle);
      ball.vy = -Math.abs(ball.speed * Math.cos(angle));
    }

    collideWithBrick(previousX, previousY);
    if (ball.y - ball.radius > WORLD.height) {
      lives -= 1;
      updateHud();
      if (lives <= 0) {
        setState("lost", "Üç canını da kullandın");
      } else {
        restartAfterLoss = true;
        resetBall();
        setState("ready", `Top kaçtı. Kalan can: ${lives}`);
      }
    }
  }
}

function roundedRect(x, y, width, height, radius) {
  const safeRadius = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + safeRadius, y);
  context.arcTo(x + width, y, x + width, y + height, safeRadius);
  context.arcTo(x + width, y + height, x, y + height, safeRadius);
  context.arcTo(x, y + height, x, y, safeRadius);
  context.arcTo(x, y, x + width, y, safeRadius);
  context.closePath();
}

function draw() {
  context.clearRect(0, 0, WORLD.width, WORLD.height);
  context.fillStyle = "#112923";
  context.fillRect(0, 0, WORLD.width, WORLD.height);

  context.strokeStyle = "rgb(191 229 193 / 5%)";
  context.lineWidth = 1;
  for (let x = 40; x < WORLD.width; x += 40) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, WORLD.height);
    context.stroke();
  }

  for (const brick of bricks) {
    if (!brick.alive) continue;
    roundedRect(brick.x, brick.y, brick.width, brick.height, 5);
    context.fillStyle = brick.color;
    context.fill();
    context.fillStyle = "rgb(255 255 255 / 22%)";
    context.fillRect(brick.x + 7, brick.y + 4, brick.width - 14, 2);
  }

  context.fillStyle = "#d7ef68";
  roundedRect(paddle.x - paddle.width / 2, paddle.y, paddle.width, paddle.height, 7);
  context.fill();
  context.fillStyle = "rgb(255 255 255 / 55%)";
  roundedRect(paddle.x - 24, paddle.y + 3, 48, 3, 2);
  context.fill();

  context.beginPath();
  context.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
  context.fillStyle = "#f8f6df";
  context.shadowColor = "rgb(248 246 223 / 55%)";
  context.shadowBlur = 14;
  context.fill();
  context.shadowBlur = 0;

  context.strokeStyle = "rgb(226 242 219 / 27%)";
  context.lineWidth = 2;
  context.strokeRect(1, 1, WORLD.width - 2, WORLD.height - 2);
}

function frame(timestamp) {
  const deltaTime = lastFrameTime === 0 ? 0 : Math.min((timestamp - lastFrameTime) / 1000, 0.03);
  lastFrameTime = timestamp;
  update(deltaTime);
  draw();
  window.requestAnimationFrame(frame);
}

function resizeCanvas() {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const previousHeight = WORLD.height;
  WORLD.height = window.matchMedia("(max-width: 700px) and (orientation: portrait)").matches ? 1280 : 600;
  paddle.y = WORLD.height - 52;
  if (previousHeight !== WORLD.height && gameState === "ready") resetBall();
  canvas.width = Math.round(WORLD.width * pixelRatio);
  canvas.height = Math.round(WORLD.height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", " "].includes(event.key)) event.preventDefault();
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  keysDown.add(key === " " ? "Space" : key);
  if (key === " " || key === "Spacebar") launchBall();
  if (key === "p") togglePause();
  if (key === "r") newGame();
});

window.addEventListener("keyup", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  keysDown.delete(key === " " ? "Space" : key);
});

canvas.addEventListener("pointermove", (event) => movePaddleTo(event.clientX));
canvas.addEventListener("pointerdown", (event) => {
  canvas.focus({ preventScroll: true });
  movePaddleTo(event.clientX);
  if (gameState === "ready") launchBall();
});
overlayAction.addEventListener("click", launchBall);
newGameButton.addEventListener("click", newGame);
pauseButton.addEventListener("click", togglePause);
for (const [button, key] of [[leftControl, "ArrowLeft"], [rightControl, "ArrowRight"]]) {
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    keysDown.add(key);
  });
  for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
    button.addEventListener(eventName, () => keysDown.delete(key));
  }
}
window.addEventListener("resize", resizeCanvas);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && gameState === "playing") togglePause();
});

resizeCanvas();
makeBricks();
resetBall();
setState("ready", "Topu fırlatmaya hazır");
window.requestAnimationFrame(frame);