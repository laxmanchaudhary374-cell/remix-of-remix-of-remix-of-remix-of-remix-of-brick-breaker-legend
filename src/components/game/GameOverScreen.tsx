import React from 'react';
import { RotateCcw, Trophy, Skull, Home } from 'lucide-react';
import { GameState } from '@/types/game';

interface GameOverScreenProps {
  gameState: GameState;
  isNewHighScore: boolean;
  onRestart: () => void;
  onMainMenu: () => void;
  onSkipLevel?: () => void;
}

const GameOverScreen: React.FC<GameOverScreenProps> = ({
  gameState,
  isNewHighScore,
  onRestart,
  onMainMenu,
  onSkipLevel,
}) => {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-4"
      style={{ background: 'rgba(3, 8, 18, 0.88)' }}
    >
      <div className="flex w-full max-w-[380px] flex-col items-center rounded-2xl p-6"
        style={{ background: 'rgba(8, 20, 36, 0.94)', border: '1.5px solid rgba(0, 225, 255, 0.6)', boxShadow: '0 0 26px rgba(0, 200, 255, 0.35)' }}
      >
      {/* Skull icon */}
      <div 
        className="w-20 h-20 rounded-full flex items-center justify-center mb-4"
        style={{
          background: 'radial-gradient(circle, rgba(200, 30, 30, 0.3) 0%, rgba(100, 10, 10, 0.1) 100%)',
          border: '2px solid rgba(255, 50, 50, 0.5)',
          boxShadow: '0 0 30px rgba(255, 50, 50, 0.3)',
        }}
      >
        <Skull className="w-10 h-10 text-red-400" />
      </div>
      
      <h2 className="font-display text-4xl font-black mb-2"
        style={{ color: '#ff4444', textShadow: '0 0 20px rgba(255, 50, 50, 0.5)' }}
      >
        GAME OVER
      </h2>
      
      <p className="font-display text-lg mb-6" style={{ color: '#6688aa' }}>
        Level {gameState.level}
      </p>

      {/* Score card */}
      <div 
        className="px-8 py-4 rounded-xl mb-4 text-center"
        style={{
          background: 'rgba(5, 16, 30, 0.82)',
          border: '1.5px solid rgba(0, 225, 255, 0.4)',
          boxShadow: '0 0 14px rgba(0, 200, 255, 0.18)',
        }}
      >
        <span className="font-display text-3xl text-white font-black">
          {gameState.score.toLocaleString()}
        </span>
        <p className="text-xs mt-1" style={{ color: '#5577aa' }}>POINTS</p>
      </div>

      {isNewHighScore && (
        <div 
          className="flex items-center gap-2 mb-6 px-5 py-2.5 rounded-xl"
          style={{
            background: 'linear-gradient(135deg, rgba(255, 200, 0, 0.15) 0%, rgba(200, 150, 0, 0.05) 100%)',
            border: '1.5px solid rgba(255, 200, 0, 0.5)',
            boxShadow: '0 0 15px rgba(255, 200, 0, 0.2)',
          }}
        >
          <Trophy className="w-5 h-5 text-yellow-400" />
          <span className="font-display text-sm text-yellow-300 animate-pulse">
            NEW HIGH SCORE!
          </span>
        </div>
      )}

      <div className="flex gap-4 mt-2">
        <button
          onClick={onRestart}
          className="flex items-center gap-2 px-6 py-3.5 rounded-xl font-display text-sm font-bold text-white transition-all hover:scale-105 active:scale-95"
          style={{
            background: 'linear-gradient(180deg, #00bbcc 0%, #007788 100%)',
            border: '1.5px solid #00ddff',
            boxShadow: '0 4px 15px rgba(0, 200, 255, 0.3)',
          }}
        >
          <RotateCcw className="w-4 h-4" />
          TRY AGAIN
        </button>
        
        <button
          onClick={onMainMenu}
          className="flex items-center gap-2 px-6 py-3.5 rounded-xl font-display text-sm font-bold text-white transition-all hover:scale-105 active:scale-95"
          style={{
            background: 'linear-gradient(180deg, #2255bb 0%, #1a3388 100%)',
            border: '1.5px solid #4488dd',
            boxShadow: '0 4px 15px rgba(50, 100, 200, 0.3)',
          }}
        >
          <Home className="w-4 h-4" />
          MENU
        </button>
        {onSkipLevel && (
          <button
            onClick={onSkipLevel}
            className="flex items-center gap-2 px-5 py-3.5 rounded-xl font-display text-sm font-bold text-white transition-all hover:scale-105 active:scale-95"
            style={{
              background: 'linear-gradient(180deg, #00cc66 0%, #008844 100%)',
              border: '1.5px solid #33ff99',
              boxShadow: '0 4px 15px rgba(0, 255, 120, 0.3)',
            }}
          >
            ▶ SKIP LEVEL
          </button>
        )}
      </div>
      </div>
    </div>
  );
};

export default GameOverScreen;
