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
    height: '42px',
    borderRadius: '14px',
    background: 'rgba(5, 16, 30, 0.78)',
    border: '1.5px solid rgba(0, 225, 255, 0.65)',
    boxShadow: '0 0 14px rgba(0, 200, 255, 0.45), inset 0 0 10px rgba(0, 200, 255, 0.18)',
  };

  return (
    <div className="relative flex flex-col w-full max-w-[480px] mx-auto px-2 gap-1" style={{ paddingTop: '2px' }}>
      {/* Banner ad space */}
      <div style={{ height: '50px', minHeight: '50px' }} id="banner-ad-space" />

      {/* HUD: 5 separate boxes in one row */}
      {isPlaying && (
        <div className="flex w-full items-center justify-center gap-1.5">
          {/* Pause */}
          <button
            onClick={onTogglePause}
            className="flex items-center justify-center"
            style={{ ...boxStyle, width: '42px', minWidth: '42px' }}
          >
            {isPaused ? <Play className="w-5 h-5" style={{ color: '#00e5ff' }} /> : <Pause className="w-5 h-5" style={{ color: '#00e5ff' }} />}
          </button>

          {/* Sound */}
          <button
            onClick={toggleMute}
            className="flex items-center justify-center"
            style={{ ...boxStyle, width: '42px', minWidth: '42px' }}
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
            <span className="font-display text-[11px] font-bold" style={{ color: '#00e5ff' }}>LV</span>
            <span className="font-display text-[15px] font-black" style={{ color: '#00e5ff' }}>{gameState.level}</span>
          </div>

          {/* Coins */}
          <div
            className="flex items-center justify-center gap-1 px-3 flex-1"
            style={boxStyle}
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full font-bold" style={{ background: '#ffcc33', color: '#493400', fontSize: '10px' }}>₹</span>
            <span className="font-display text-[15px] font-black" style={{ color: '#ffd24a' }}>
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
                  color: i < gameState.lives ? '#ff2d3a' : 'rgba(255,255,255,0.12)',
                  fill: i < gameState.lives ? '#ff2d3a' : 'transparent',
                  filter: i < gameState.lives ? 'drop-shadow(0 0 4px rgba(255, 40, 60, 0.7))' : 'none',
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
