import React, { useState, useEffect, useRef, useCallback } from 'react';
import './styles/Game.css';

interface Vector {
  x: number;
  y: number;
}

interface PlayerState {
  pos: Vector;
  vel: Vector;
  health: number;
  isAttacking: boolean;
  isJumping: boolean;
  lastAttackTime: number;
  direction: number; // 1 for right, -1 for left
}

const GRAVITY = 0.5;
const JUMP_FORCE = -15;
const SPEED = 5;
const ATTACK_COOLDOWN = 500;
const ATTACK_DURATION = 150;
const GAME_WIDTH = 800;
const GAME_HEIGHT = 400;
const PLAYER_WIDTH = 50;
const PLAYER_HEIGHT = 80;

const App: React.FC = () => {
  const [p1, setP1] = useState<PlayerState>({
    pos: { x: 100, y: 0 },
    vel: { x: 0, y: 0 },
    health: 100,
    isAttacking: false,
    isJumping: false,
    lastAttackTime: 0,
    direction: 1,
  });

  const [p2, setP2] = useState<PlayerState>({
    pos: { x: 650, y: 0 },
    vel: { x: 0, y: 0 },
    health: 100,
    isAttacking: false,
    isJumping: false,
    lastAttackTime: 0,
    direction: -1,
  });

  const [timer, setTimer] = useState(60);
  const [gameOver, setGameOver] = useState<string | null>(null);
  
  const keys = useRef<Record<string, boolean>>({});
  const requestRef = useRef<number>();

  const handleKeyDown = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = true; };
  const handleKeyUp = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false; };

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    const interval = setInterval(() => {
      setTimer(t => (t > 0 && !gameOver ? t - 1 : t));
    }, 1000);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      clearInterval(interval);
    };
  }, [gameOver]);

  const updatePlayer = useCallback((p: PlayerState, setP: React.Dispatch<React.SetStateAction<PlayerState>>, controls: string[], isP1: boolean) => {
    if (gameOver) return;

    setP(prev => {
      const next = { ...prev };
      
      // Horizontal movement
      if (keys.current[controls[0]]) { next.vel.x = -SPEED; next.direction = -1; }
      else if (keys.current[controls[1]]) { next.vel.x = SPEED; next.direction = 1; }
      else { next.vel.x = 0; }

      // Jump
      if (keys.current[controls[2]] && !next.isJumping) {
        next.vel.y = JUMP_FORCE;
        next.isJumping = true;
      }

      // Attack
      const now = Date.now();
      if (keys.current[controls[3]] && now - next.lastAttackTime > ATTACK_COOLDOWN) {
        next.isAttacking = true;
        next.lastAttackTime = now;
        setTimeout(() => setP(curr => ({ ...curr, isAttacking: false })), ATTACK_DURATION);
      }

      // Gravity & Physics
      next.pos.x += next.vel.x;
      next.pos.y += next.vel.y;
      next.vel.y += GRAVITY;

      // Ground & Boundary collision
      if (next.pos.y + PLAYER_HEIGHT >= GAME_HEIGHT) {
        next.pos.y = GAME_HEIGHT - PLAYER_HEIGHT;
        next.vel.y = 0;
        next.isJumping = false;
      }
      if (next.pos.x < 0) next.pos.x = 0;
      if (next.pos.x + PLAYER_WIDTH > GAME_WIDTH) next.pos.x = GAME_WIDTH - PLAYER_WIDTH;

      return next;
    });
  }, [gameOver]);

  const checkCollisions = useCallback(() => {
    if (gameOver) return;

    // P1 attacking P2
    if (p1.isAttacking) {
      const p1AttackX = p1.direction === 1 ? p1.pos.x + PLAYER_WIDTH : p1.pos.x - 50;
      if (
        p1AttackX < p2.pos.x + PLAYER_WIDTH &&
        p1AttackX + 50 > p2.pos.x &&
        p1.pos.y < p2.pos.y + PLAYER_HEIGHT &&
        p1.pos.y + 50 > p2.pos.y
      ) {
        setP2(prev => ({ ...prev, health: Math.max(0, prev.health - 5) }));
      }
    }

    // P2 attacking P1
    if (p2.isAttacking) {
      const p2AttackX = p2.direction === 1 ? p2.pos.x + PLAYER_WIDTH : p2.pos.x - 50;
      if (
        p2AttackX < p1.pos.x + PLAYER_WIDTH &&
        p2AttackX + 50 > p1.pos.x &&
        p2.pos.y < p1.pos.y + PLAYER_HEIGHT &&
        p2.pos.y + 50 > p1.pos.y
      ) {
        setP1(prev => ({ ...prev, health: Math.max(0, prev.health - 5) }));
      }
    }
  }, [p1, p2, gameOver]);

  const gameLoop = useCallback(() => {
    updatePlayer(p1, setP1, ['a', 'd', 'w', 'j'], true);
    updatePlayer(p2, setP2, ['arrowleft', 'arrowright', 'arrowup', '1'], false);
    checkCollisions();

    if (p1.health <= 0) setGameOver('Player 2 Wins!');
    if (p2.health <= 0) setGameOver('Player 1 Wins!');
    if (timer <= 0) {
      if (p1.health > p2.health) setGameOver('Player 1 Wins!');
      else if (p2.health > p1.health) setGameOver('Player 2 Wins!');
      else setGameOver('Draw!');
    }

    requestRef.current = requestAnimationFrame(gameLoop);
  }, [p1, p2, timer, updatePlayer, checkCollisions]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(requestRef.current!);
  }, [gameLoop]);

  return (
    <div className="game-container">
      <div className="ui-container">
        <div className="health-bar-container">
          <div className="health-bar p1" style={{ width: `${p1.health}%` }}></div>
        </div>
        <div className="timer">{timer}</div>
        <div className="health-bar-container">
          <div className="health-bar p2" style={{ width: `${p2.health}%` }}></div>
        </div>
      </div>

      <div 
        className={`player player-1 ${p1.isAttacking ? 'attacking' : ''}`}
        style={{ transform: `translate(${p1.pos.x}px, ${p1.pos.y}px)` }}
      >
        <div className="attack-box" style={{ 
          width: '50px', height: '50px', 
          left: p1.direction === 1 ? '50px' : '-50px',
          top: '10px'
        }}></div>
      </div>

      <div 
        className={`player player-2 ${p2.isAttacking ? 'attacking' : ''}`}
        style={{ transform: `translate(${p2.pos.x}px, ${p2.pos.y}px)` }}
      >
        <div className="attack-box" style={{ 
          width: '50px', height: '50px', 
          left: p2.direction === 1 ? '50px' : '-50px',
          top: '10px'
        }}></div>
      </div>

      {gameOver && (
        <div className="game-over">
          <h1>Game Over</h1>
          <p>{gameOver}</p>
          <button onClick={() => window.location.reload()}>Restart</button>
        </div>
      )}
    </div>
  );
};

export default App;
