let gravity = 0.7;
let gameActive = false;
let mode = 'PvP';
let difficulty = 'Normal';
let currentLevel = 0;
let timer = 60;
let timerId = null;

const levelConfigs = [
  { name: 'TRAINING', gravity: 0.5, bgClass: 'stage-1' },
  { name: 'NEON CITY', gravity: 0.7, bgClass: 'stage-2' },
  { name: 'THE VOID', gravity: 1.0, bgClass: 'stage-3' }
];

const difficultyMultipliers = {
  'Easy': { speed: 0.6, reaction: 0.015, damage: 0.5 },
  'Normal': { speed: 0.8, reaction: 0.035, damage: 1.0 },
  'Hard': { speed: 1.2, reaction: 0.09, damage: 1.6 }
};

class Projectile {
  constructor({ position, velocity, color, owner }) {
    this.position = { ...position };
    this.velocity = { ...velocity };
    this.radius = 10;
    this.color = color;
    this.owner = owner;
    this.active = true;
  }

  draw() {
    push();
    drawingContext.shadowBlur = 20;
    drawingContext.shadowColor = this.color;
    fill(this.color);
    noStroke();
    circle(this.position.x, this.position.y, this.radius * 2);
    // 拖尾效果
    fill(this.color + '55');
    circle(this.position.x - this.velocity.x * 2, this.position.y, this.radius * 1.5);
    pop();
  }

  update() {
    this.draw();
    this.position.x += this.velocity.x;
    if (this.position.x < 0 || this.position.x > width) this.active = false;
  }
}

class Sprite {
  constructor({ position, velocity, color, offset, isPlayerOne }) {
    this.initialPos = { ...position };
    this.position = { ...position };
    this.velocity = { ...velocity };
    this.width = 50;
    this.height = 150;
    this.color = color;
    this.isAttacking = false;
    this.health = 100;
    this.offset = offset;
    this.isPlayerOne = isPlayerOne;
    this.attackBox = { position: { x: this.position.x, y: this.position.y }, offset: offset, width: 100, height: 50 };
    this.animFrame = 0;
    
    // 技能屬性
    this.isDashing = false;
    this.dashCooldown = 0;
    this.shootCooldown = 0;
    this.ghosts = []; // 用於殘影
  }

  reset() {
    this.position = { ...this.initialPos };
    this.velocity = { x: 0, y: 0 };
    this.health = 100;
    this.isAttacking = false;
    this.isDashing = false;
    this.dashCooldown = 0;
    this.shootCooldown = 0;
    this.ghosts = [];
  }

  draw() {
    // 繪製殘影
    this.ghosts.forEach((g, i) => {
      push();
      translate(g.x + this.width / 2, g.y);
      stroke(this.color + '33'); // 半透明
      strokeWeight(4);
      noFill();
      line(0, 30, 0, 90);
      circle(0, 15, 20);
      pop();
    });

    push();
    translate(this.position.x + this.width / 2, this.position.y);
    
    if (this.velocity.x !== 0) this.animFrame += 0.2;
    else this.animFrame = lerp(this.animFrame, 0, 0.1);

    let legSwing = sin(this.animFrame) * 20;
    let armSwing = cos(this.animFrame) * 25;
    if (this.isAttacking) armSwing = this.isPlayerOne ? 90 : -90;

    drawingContext.shadowBlur = 15;
    drawingContext.shadowColor = this.color;
    stroke(this.color);
    strokeWeight(6);
    noFill();

    line(0, 30, 0, 90); // 軀幹
    circle(0, 15, 25); // 頭

    // 手臂
    for (let s of [-1, 1]) {
      push();
      translate(0, 40);
      rotate(radians(s * armSwing));
      line(0, 0, 0, 40);
      pop();
    }

    // 腿
    for (let s of [-1, 1]) {
      push();
      translate(0, 90);
      rotate(radians(s * legSwing));
      line(0, 0, 0, 60);
      pop();
    }
    
    // 攻擊特效
    if (this.isAttacking) {
      strokeWeight(4);
      stroke(255);
      line(0, 40, this.isPlayerOne ? 60 : -60, 40);
    }
    pop();
  }

  update() {
    // 處理殘影邏輯
    if (this.isDashing) {
      this.ghosts.push({ x: this.position.x, y: this.position.y });
      if (this.ghosts.length > 5) this.ghosts.shift();
    } else {
      if (this.ghosts.length > 0) this.ghosts.shift();
    }

    this.draw();
    this.attackBox.position.x = this.position.x + this.attackBox.offset.x;
    this.attackBox.position.y = this.position.y + 40;

    this.position.x += this.velocity.x;
    this.position.y += this.velocity.y;

    if (this.position.y + this.height + this.velocity.y >= height) {
      this.velocity.y = 0;
      this.position.y = height - this.height;
    } else {
      this.velocity.y += gravity;
    }

    if (this.position.x < 0) this.position.x = 0;
    if (this.position.x + this.width > width) this.position.x = width - this.width;

    // 冷卻遞減
    if (this.dashCooldown > 0) this.dashCooldown--;
    if (this.shootCooldown > 0) this.shootCooldown--;
  }

  attack() {
    if (this.isAttacking || this.isDashing) return;
    this.isAttacking = true;
    setTimeout(() => { this.isAttacking = false; }, 150);
  }

  dash() {
    if (this.dashCooldown > 0 || this.isDashing) return;
    this.isDashing = true;
    const dashDir = this.isPlayerOne ? (keys.a.pressed ? -1 : 1) : (keys.ArrowLeft.pressed ? -1 : 1);
    const speed = 25 * dashDir;
    
    let frames = 0;
    const dashInterval = setInterval(() => {
      this.position.x += speed;
      frames++;
      if (frames >= 10) {
        clearInterval(dashInterval);
        this.isDashing = false;
        this.dashCooldown = 60; // 1秒冷卻 (60fps)
      }
    }, 20);
  }

  shoot() {
    if (this.shootCooldown > 0) return;
    const dir = this.isPlayerOne ? 1 : -1;
    projectiles.push(new Projectile({
      position: { x: this.position.x + (dir === 1 ? 60 : -10), y: this.position.y + 60 },
      velocity: { x: dir * 12, y: 0 },
      color: this.color,
      owner: this
    }));
    this.shootCooldown = 90; // 1.5秒冷卻
  }
}

let p1, p2;
let projectiles = [];
const keys = { 
  a: { pressed: false }, d: { pressed: false }, 
  ArrowLeft: { pressed: false }, ArrowRight: { pressed: false } 
};

function setup() {
  const cnv = createCanvas(1024, 576);
  cnv.id('game-canvas');
  cnv.style('display', 'none');
  
  p1 = new Sprite({ position: { x: 100, y: 0 }, velocity: { x: 0, y: 0 }, color: '#ff0055', offset: { x: 0, y: 0 }, isPlayerOne: true });
  p2 = new Sprite({ position: { x: 800, y: 0 }, velocity: { x: 0, y: 0 }, color: '#00ccff', offset: { x: -50, y: 0 }, isPlayerOne: false });
}

function draw() {
  if (!gameActive) return;
  background(15);
  
  p1.velocity.x = 0;
  if (keys.a.pressed) p1.velocity.x = -5;
  else if (keys.d.pressed) p1.velocity.x = 5;

  if (mode === 'PvP') {
    p2.velocity.x = 0;
    if (keys.ArrowLeft.pressed) p2.velocity.x = -5;
    else if (keys.ArrowRight.pressed) p2.velocity.x = 5;
  } else {
    updateAI();
  }

  p1.update();
  p2.update();

  // 處理投射物
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const proj = projectiles[i];
    proj.update();
    
    // 碰撞偵測 (投射物 vs 角色)
    const target = proj.owner === p1 ? p2 : p1;
    if (dist(proj.position.x, proj.position.y, target.position.x + target.width/2, target.position.y + target.height/2) < 40) {
      target.health = Math.max(0, target.health - 8);
      document.querySelector(target === p1 ? '#p1-hp' : '#p2-hp').style.width = target.health + '%';
      proj.active = false;
    }
    
    if (!proj.active) projectiles.splice(i, 1);
  }

  // 近戰碰撞偵測
  if (rectangularCollision({ rect1: p1, rect2: p2 }) && p1.isAttacking) {
    p1.isAttacking = false;
    p2.health = Math.max(0, p2.health - 5);
    document.querySelector('#p2-hp').style.width = p2.health + '%';
  }
  if (rectangularCollision({ rect1: p2, rect2: p1 }) && p2.isAttacking) {
    p2.isAttacking = false;
    const damage = 5 * (mode === 'AI' ? difficultyMultipliers[difficulty].damage : 1);
    p1.health = Math.max(0, p1.health - damage);
    document.querySelector('#p1-hp').style.width = p1.health + '%';
  }

  if (p1.health <= 0 || p2.health <= 0) determineWinner();
}

window.addEventListener('keydown', (event) => {
  if (!gameActive) return;
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowleft', 'arrowright', 'w', 'a', 'd', ' ', 'shift'].includes(key)) event.preventDefault();

  switch (key) {
    // P1
    case 'd': keys.d.pressed = true; break;
    case 'a': keys.a.pressed = true; break;
    case 'w': if (p1.velocity.y === 0) p1.velocity.y = -20; break;
    case 'j': p1.attack(); break;
    case 'k': p1.shoot(); break;
    case 'shift': p1.dash(); break;
    
    // P2
    case 'arrowright': if (mode === 'PvP') keys.ArrowRight.pressed = true; break;
    case 'arrowleft': if (mode === 'PvP') keys.ArrowLeft.pressed = true; break;
    case 'arrowup': if (mode === 'PvP' && p2.velocity.y === 0) p2.velocity.y = -20; break;
    case '1': if (mode === 'PvP') p2.attack(); break;
    case '2': if (mode === 'PvP') p2.shoot(); break;
    case 'm': if (mode === 'PvP') p2.dash(); break;
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  switch (key) {
    case 'd': keys.d.pressed = false; break;
    case 'a': keys.a.pressed = false; break;
    case 'arrowright': keys.ArrowRight.pressed = false; break;
    case 'arrowleft': keys.ArrowLeft.pressed = false; break;
  }
});

function updateAI() {
  if (mode !== 'AI' || !gameActive) return;
  const diff = difficultyMultipliers[difficulty];
  const dist = p1.position.x - p2.position.x;
  
  // AI 基本移動
  if (Math.abs(dist) > 200) p2.velocity.x = (dist > 0 ? 5 : -5) * diff.speed;
  else if (Math.abs(dist) < 80) p2.velocity.x = (dist > 0 ? -3 : 3) * diff.speed;
  else p2.velocity.x = 0;

  // AI 攻擊與技能
  if (Math.abs(dist) < 110 && Math.random() < diff.reaction) p2.attack();
  if (Math.abs(dist) > 150 && Math.abs(dist) < 400 && Math.random() < diff.reaction * 0.5) p2.shoot();
  if (Math.abs(dist) > 300 && Math.random() < 0.01) p2.dash();
  
  if (p1.position.y < p2.position.y - 40 && p2.velocity.y === 0 && Math.random() < 0.04) p2.velocity.y = -18;
}

function rectangularCollision({ rect1, rect2 }) {
  return (
    rect1.attackBox.position.x + rect1.attackBox.width >= rect2.position.x &&
    rect1.attackBox.position.x <= rect2.position.x + rect2.width &&
    rect1.attackBox.position.y + rect1.attackBox.height >= rect2.position.y &&
    rect1.attackBox.position.y <= rect2.position.y + rect2.height
  );
}

function setMode(m) {
  mode = m;
  document.getElementById('difficulty-section').style.display = m === 'AI' ? 'block' : 'none';
  document.getElementById('level-section').style.display = 'block';
  document.activeElement.blur();
}

function setDifficulty(d) {
  difficulty = d;
  document.activeElement.blur();
}

function startGame(levelIdx) {
  if (document.activeElement) document.activeElement.blur();
  currentLevel = levelIdx;
  gravity = levelConfigs[levelIdx].gravity;
  timer = 60;
  p1.reset();
  p2.reset();
  projectiles = [];
  keys.a.pressed = keys.d.pressed = keys.ArrowLeft.pressed = keys.ArrowRight.pressed = false;
  
  document.getElementById('menu').style.display = 'none';
  document.getElementById('game-ui').style.display = 'flex';
  document.getElementById('game-over-screen').style.display = 'none';
  document.getElementById('timer').innerHTML = timer;
  document.querySelector('#p1-hp').style.width = '100%';
  document.querySelector('#p2-hp').style.width = '100%';
  
  const cnv = document.getElementById('game-canvas');
  if (cnv) {
    cnv.style.display = 'block';
    cnv.className = levelConfigs[levelIdx].bgClass;
  }
  
  gameActive = true;
  if (timerId) clearInterval(timerId);
  timerId = setInterval(decreaseTimer, 1000);
}

function decreaseTimer() {
  if (timer > 0 && gameActive) {
    timer--;
    document.querySelector('#timer').innerHTML = timer;
  } else if (timer === 0) {
    determineWinner();
  }
}

function determineWinner() {
  gameActive = false;
  if (timerId) clearInterval(timerId);
  const screen = document.querySelector('#game-over-screen');
  const text = document.querySelector('#winner-text');
  screen.style.display = 'block';
  if (p1.health === p2.health) text.innerHTML = 'DRAW';
  else if (p1.health > p2.health) text.innerHTML = 'PLAYER 1 WINS';
  else text.innerHTML = mode === 'AI' ? 'CPU WINS' : 'PLAYER 2 WINS';
}
