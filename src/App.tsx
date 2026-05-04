import { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CupSoap as Bottle, Heart, Play, RotateCcw, Trophy } from 'lucide-react';

// --- Constants ---
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const PLAYER_WIDTH = 144;
const PLAYER_HEIGHT = 288;
const BOTTLE_SIZE_W = 32;
const BOTTLE_SIZE_H = 64;
const GRAVITY = 0.6;
const JUMP_FORCE = -14; // Slightly stronger jump for taller character
const MOVE_SPEED = 7;
const SPAWN_RATE = 1000; // ms
const INITIAL_LIVES = 3;

type GameState = 'START' | 'PLAYING' | 'GAMEOVER';

interface Player {
  x: number;
  y: number;
  vy: number;
  direction: 'left' | 'right';
  isJumping: boolean;
}

interface Item {
  id: number;
  x: number;
  y: number;
  vy: number;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>('START');
  const gameStateRef = useRef<GameState>(gameState);
  const [score, setScore] = useState(0);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);
  
  const [lives, setLives] = useState(INITIAL_LIVES);
  
  // Game Ref states (for the loop)
  const playerRef = useRef<Player>({
    x: CANVAS_WIDTH / 2 - PLAYER_WIDTH / 2,
    y: CANVAS_HEIGHT - PLAYER_HEIGHT - 20,
    vy: 0,
    direction: 'right',
    isJumping: false,
  });
  
  const itemsRef = useRef<Item[]>([]);
  const keysRef = useRef<Record<string, boolean>>({});
  const requestRef = useRef<number>(0);
  const lastSpawnRef = useRef<number>(0);
  const backgroundImageRef = useRef<HTMLImageElement | null>(null);
  const playerImageRef = useRef<HTMLImageElement | null>(null);
  const bottleImageRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    // Load images with better error handling
    const bg = new Image();
    bg.src = 'background.png';
    bg.onload = () => { console.log('BG loaded'); backgroundImageRef.current = bg; };
    bg.onerror = () => { console.error('BG load failed'); backgroundImageRef.current = null; };

    const char = new Image();
    char.src = 'character.png';
    char.onload = () => { console.log('Char loaded'); playerImageRef.current = char; };
    char.onerror = () => { console.error('Char load failed'); playerImageRef.current = null; };

    const btl = new Image();
    btl.src = 'bottle.png';
    btl.onload = () => { console.log('Bottle loaded'); bottleImageRef.current = btl; };
    btl.onerror = () => { console.error('Bottle load failed'); bottleImageRef.current = null; };
  }, []);

  const startGame = () => {
    setGameState('PLAYING');
    setScore(0);
    setLives(INITIAL_LIVES);
    itemsRef.current = [];
    playerRef.current = {
      x: CANVAS_WIDTH / 2 - PLAYER_WIDTH / 2,
      y: CANVAS_HEIGHT - PLAYER_HEIGHT - 20,
      vy: 0,
      direction: 'right',
      isJumping: false,
    };
    lastSpawnRef.current = performance.now();
  };

  const endGame = useCallback(() => {
    setGameState('GAMEOVER');
  }, []);

  const spawnItem = (time: number) => {
    // Use performance.now() as a fallback if time is not provided or inconsistent
    const currentTime = time || performance.now();
    if (currentTime - lastSpawnRef.current > SPAWN_RATE) {
      console.log('Spawning item at', currentTime);
      const newItem: Item = {
        id: Math.random(),
        x: Math.random() * (CANVAS_WIDTH - BOTTLE_SIZE_W),
        y: -BOTTLE_SIZE_H,
        vy: 2 + Math.random() * 3, // Random speed
      };
      itemsRef.current.push(newItem);
      lastSpawnRef.current = currentTime;
    }
  };

  const update = (time: number) => {
    if (gameStateRef.current !== 'PLAYING') return;

    const player = playerRef.current;
    
    // Player movement
    if (keysRef.current['ArrowLeft'] || keysRef.current['a']) {
      player.x -= MOVE_SPEED;
      player.direction = 'left';
    }
    if (keysRef.current['ArrowRight'] || keysRef.current['d']) {
      player.x += MOVE_SPEED;
      player.direction = 'right';
    }
    
    // Jump
    if ((keysRef.current['ArrowUp'] || keysRef.current['w'] || keysRef.current[' ']) && !player.isJumping) {
      player.vy = JUMP_FORCE;
      player.isJumping = true;
    }

    // Physics
    player.vy += GRAVITY;
    player.y += player.vy;

    // Boundary check
    if (player.x < 0) player.x = 0;
    if (player.x > CANVAS_WIDTH - PLAYER_WIDTH) player.x = CANVAS_WIDTH - PLAYER_WIDTH;
    
    if (player.y > CANVAS_HEIGHT - PLAYER_HEIGHT - 20) {
      player.y = CANVAS_HEIGHT - PLAYER_HEIGHT - 20;
      player.vy = 0;
      player.isJumping = false;
    }

    // Spawn items
    spawnItem(time);

    // Update items
    itemsRef.current = itemsRef.current.filter((item) => {
      item.y += item.vy;

      // Collision detection
      const collided = 
        item.x < player.x + PLAYER_WIDTH &&
        item.x + BOTTLE_SIZE_W > player.x &&
        item.y < player.y + PLAYER_HEIGHT &&
        item.y + BOTTLE_SIZE_H > player.y;

      if (collided) {
        setScore(s => s + 10);
        return false;
      }

      // Ground check
      if (item.y > CANVAS_HEIGHT) {
        setLives(l => {
          const next = l - 1;
          if (next <= 0) {
            endGame();
          }
          return next;
        });
        return false;
      }

      return true;
    });

    draw();
    requestRef.current = requestAnimationFrame(update);
  };

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw background
    if (backgroundImageRef.current) {
      ctx.drawImage(backgroundImageRef.current, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    } else {
      // Fallback background
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Grid lines for retro feel
      ctx.strokeStyle = '#27272a';
      ctx.lineWidth = 1;
      for (let x = 0; x < CANVAS_WIDTH; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_HEIGHT);
        ctx.stroke();
      }
      for (let y = 0; y < CANVAS_HEIGHT; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_WIDTH, y);
        ctx.stroke();
      }
    }

    // Draw floor
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(0, CANVAS_HEIGHT - 20, CANVAS_WIDTH, 20);

    // Draw items (bottles)
    itemsRef.current.forEach(item => {
      if (bottleImageRef.current && bottleImageRef.current.width > 0) {
        ctx.drawImage(bottleImageRef.current, item.x, item.y, BOTTLE_SIZE_W, BOTTLE_SIZE_H);
      } else {
        // Fallback bottle
        ctx.fillStyle = '#10b981';
        ctx.fillRect(item.x, item.y, BOTTLE_SIZE_W, BOTTLE_SIZE_H);
        ctx.strokeStyle = '#059669';
        ctx.lineWidth = 4;
        ctx.strokeRect(item.x + 2, item.y + 2, BOTTLE_SIZE_W - 4, BOTTLE_SIZE_H - 4);
        
        // Bottle cap highlight
        ctx.fillStyle = '#ecfdf5';
        ctx.fillRect(item.x + BOTTLE_SIZE_W/2 - 4, item.y + 4, 8, 4);
      }
    });

    // Draw Player
    const player = playerRef.current;
    if (playerImageRef.current && playerImageRef.current.width > 0) {
      ctx.save();
      // Flip character if moving left
      if (player.direction === 'left') {
        ctx.translate(player.x + PLAYER_WIDTH, player.y);
        ctx.scale(-1, 1);
        ctx.drawImage(playerImageRef.current, 0, 0, PLAYER_WIDTH, PLAYER_HEIGHT);
      } else {
        ctx.drawImage(playerImageRef.current, player.x, player.y, PLAYER_WIDTH, PLAYER_HEIGHT);
      }
      ctx.restore();
    } else {
      // Fallback player
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(player.x, player.y, PLAYER_WIDTH, PLAYER_HEIGHT);
      // Player outline
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 4;
      ctx.strokeRect(player.x + 2, player.y + 2, PLAYER_WIDTH - 4, PLAYER_HEIGHT - 4);
      
      // Player face / direction indicator
      ctx.fillStyle = '#fff';
      const eyeOffset = player.direction === 'right' ? 40 : 10;
      ctx.fillRect(player.x + eyeOffset, player.y + 15, 12, 12);
      ctx.fillRect(player.x + eyeOffset + 15, player.y + 15, 12, 12);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.key] = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  useEffect(() => {
    if (gameState === 'PLAYING') {
      requestRef.current = requestAnimationFrame(update);
    }
    return () => cancelAnimationFrame(requestRef.current);
  }, [gameState]);

  return (
    <div className="game-container">
      {/* UI Elements */}
      <div className="absolute top-8 left-8 z-10 flex gap-4 items-center">
        <div className="flex items-center gap-2 bg-black/50 p-3 rounded border-2 border-zinc-700">
          <Trophy className="text-yellow-400 w-5 h-5" />
          <span className="text-xl">{score.toString().padStart(6, '0')}</span>
        </div>
        <div className="flex items-center gap-1 bg-black/50 p-3 rounded border-2 border-zinc-700">
          {Array.from({ length: 3 }).map((_, i) => (
            <Heart 
              key={i} 
              className={`w-6 h-6 ${i < lives ? 'text-red-500 fill-red-500' : 'text-zinc-600'}`} 
            />
          ))}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="game-canvas"
      />

      {/* Screen Overlays */}
      <AnimatePresence>
        {gameState === 'START' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/80 text-center px-4"
          >
            <motion.h1 
              initial={{ y: -50 }}
              animate={{ y: 0 }}
              className="text-4xl md:text-6xl mb-8 text-blue-400 drop-shadow-[0_4px_0_rgba(29,78,216,1)] uppercase"
            >
              Ayuda a Guicho!
            </motion.h1>
            <p className="max-w-md text-sm mb-12 text-zinc-400 leading-relaxed uppercase">
              Catch the floating glass bottles! Use Arrow keys or WASD to move and jump. Don't let them hit the floor!
            </p>
            <button 
              id="start-btn"
              onClick={startGame}
              className="retro-btn flex items-center gap-2 group"
            >
              <Play className="w-4 h-4 group-hover:scale-125 transition-transform" />
              START MISSION
            </button>
          </motion.div>
        )}

        {gameState === 'GAMEOVER' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-red-950/90 text-center"
          >
            <motion.h2 
              initial={{ scale: 0.5 }}
              animate={{ scale: 1 }}
              className="text-5xl mb-4 text-red-500 uppercase"
            >
              Game Over
            </motion.h2>
            <div className="bg-black/40 p-6 rounded-lg border-2 border-red-900 mb-8">
              <p className="text-zinc-400 mb-2 uppercase text-xs">Final Score</p>
              <p className="text-4xl text-yellow-500">{score}</p>
            </div>
            <button 
              id="restart-btn"
              onClick={startGame}
              className="retro-btn bg-red-600 hover:bg-red-500 border-red-900 flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              RETRY
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Controls */}
      <div className="absolute bottom-12 left-0 right-0 z-20 flex justify-between px-8 md:hidden">
        <div className="flex gap-4">
          <button 
            id="left-btn"
            className="w-16 h-16 bg-zinc-800/80 rounded-full border-2 border-zinc-600 flex items-center justify-center active:bg-zinc-700"
            onPointerDown={() => keysRef.current['ArrowLeft'] = true}
            onPointerUp={() => keysRef.current['ArrowLeft'] = false}
            onPointerLeave={() => keysRef.current['ArrowLeft'] = false}
          >
            ←
          </button>
          <button 
            id="right-btn"
            className="w-16 h-16 bg-zinc-800/80 rounded-full border-2 border-zinc-600 flex items-center justify-center active:bg-zinc-700"
            onPointerDown={() => keysRef.current['ArrowRight'] = true}
            onPointerUp={() => keysRef.current['ArrowRight'] = false}
            onPointerLeave={() => keysRef.current['ArrowRight'] = false}
          >
            →
          </button>
        </div>
        <button 
          id="jump-btn"
          className="w-16 h-16 bg-zinc-800/80 rounded-full border-2 border-zinc-600 flex items-center justify-center active:bg-zinc-700"
          onPointerDown={() => keysRef.current['ArrowUp'] = true}
          onPointerUp={() => keysRef.current['ArrowUp'] = false}
          onPointerLeave={() => keysRef.current['ArrowUp'] = false}
        >
          JU
        </button>
      </div>

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[10px] text-zinc-600 uppercase tracking-widest opacity-50">
        Move: [ARROWS] or [WASD] • Jump: [SPACE] or [UP]
      </div>
    </div>
  );
}
