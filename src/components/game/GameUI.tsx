import React, { useState, useEffect } from 'react';
import { GameState } from '@/types/game';
import { Heart, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { audioManager } from '@/utils/audioManager';

interface GameUIProps {
  gameState: GameState;
  persistentCoins?: number;
  onTogglePause?: () => void;
  isPaused?: boolean;
  isPlaying?: boolean;
}

const GameUI: React.FC<GameUIProps> = ({ gameState, persistentCoins, onTogglePause, isPaused, isPlaying }) => {
  const [isMuted, setIsMuted] = useState(audioManager.isMuted);

  useEffect(() => {
    const initAudio = async () => {
      await audioManager.init();
      await audioManager.resume();
    };
    initAudio();
  }, []);

  const toggleMute = () => {
    audioManager.toggleMute();
    setIsMuted(audioManager.isMuted);
  };

  const boxStyle = {
    height: '38px',
    borderRadius: '12px',
    background: 'rgba(6, 18, 32, 0.72)',
    border: '1.5px solid rgba(0, 220, 255, 0.55)',
    boxShadow: '0 0 12px rgba(0, 200, 255, 0.35), inset 0 0 8px rgba(0, 200, 255, 0.15)',
  };

  return (
    <div className="relative flex flex-col w-full max-w-[480px] mx-auto px-2 gap-1" style={{ paddingTop: '2px' }}>
      {/* Banner ad space */}
      <div style={{ height: '50px', minHeight: '50px' }} id="banner-ad-space" />

      {/* HUD: 5 separate boxes in one row */}
      {isPlaying && (
        <div className="flex items-center gap-1.5">
          {/* Pause */}
          <button
            onClick={onTogglePause}
            className="flex items-center justify-center"
            style={{ ...boxStyle, width: '38px', minWidth: '38px' }}
          >
            {isPaused ? <Play className="w-5 h-5" style={{ color: '#00e5ff' }} /> : <Pause className="w-5 h-5" style={{ color: '#00e5ff' }} />}
          </button>

          {/* Sound */}
          <button
            onClick={toggleMute}
            className="flex items-center justify-center"
            style={{ ...boxStyle, width: '38px', minWidth: '38px' }}
          >
            {isMuted ? (
              <VolumeX className="w-5 h-5" style={{ color: '#ff4444' }} />
            ) : (
              <Volume2 className="w-5 h-5" style={{ color: '#00e5ff' }} />
            )}
          </button>

          {/* Level */}
          <div
            className="flex items-center justify-center gap-1 px-3 flex-1"
            style={boxStyle}
          >
            <span className="font-display text-xs font-bold" style={{ color: '#7fe9ff' }}>LV</span>
            <span className="font-display text-sm font-black" style={{ color: '#7fe9ff' }}>{gameState.level}</span>
          </div>

          {/* Coins */}
          <div
            className="flex items-center justify-center gap-1 px-3 flex-1"
            style={boxStyle}
          >
            <span className="text-sm">🪙</span>
            <span className="font-display text-sm font-black" style={{ color: '#ffd24a' }}>
              {(persistentCoins ?? 0) + gameState.coins}
            </span>
          </div>

          {/* Lives - 3 hearts */}
          <div
            className="flex items-center justify-center gap-0.5 px-2"
            style={boxStyle}
          >
            {[0, 1, 2].map(i => (
              <Heart
                key={i}
                className="w-4 h-4"
                style={{
                  color: i < gameState.lives ? '#ff3388' : 'rgba(255,255,255,0.15)',
                  fill: i < gameState.lives ? '#ff3388' : 'transparent',
                  filter: i < gameState.lives ? 'drop-shadow(0 0 3px rgba(255, 50, 130, 0.5))' : 'none',
                }}
              />
            ))}
          </div>
        </div>
      )}

    </div>
  );
};

export default GameUI;
