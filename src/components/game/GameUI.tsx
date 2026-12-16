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

const GameUI: React.FC<GameUIProps> = ({
  gameState,
  persistentCoins,
  onTogglePause,
  isPaused,
  isPlaying,
}) => {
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

  const panelStyle: React.CSSProperties = {
    height: '46px',
    minWidth: 0,
    borderRadius: '10px',
    background: 'linear-gradient(180deg, #203d59 0%, #0b192b 48%, #050c18 100%)',
    border: '1px solid rgba(112,220,255,0.65)',
    boxShadow: 'inset 0 2px 3px rgba(255,255,255,0.2), 0 3px 8px rgba(0,0,0,0.45)',
  };

  const valueStyle: React.CSSProperties = {
    fontFamily: 'Orbitron, sans-serif',
    fontSize: '14px',
    fontWeight: 900,
    color: '#ffffff',
    lineHeight: 1,
    whiteSpace: 'nowrap',
    textShadow: '0 0 8px rgba(0,230,255,0.45)',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: '9px',
    fontWeight: 900,
    letterSpacing: '1px',
    color: '#8edcf3',
    lineHeight: 1,
  };

  return (
    <div className="relative flex flex-col w-full max-w-[480px] mx-auto px-2 gap-1" style={{ paddingTop: '2px' }}>
      <div style={{ height: '50px', minHeight: '50px' }} id="banner-ad-space" />

      {isPlaying && (
        <div className="grid grid-cols-6 gap-1">
          <button onClick={onTogglePause} aria-label={isPaused ? 'Resume game' : 'Pause game'} className="flex items-center justify-center" style={panelStyle}>
            {isPaused ? <Play className="w-4 h-4" style={{ color: '#70f5ff' }} /> : <Pause className="w-4 h-4" style={{ color: '#70f5ff' }} />}
          </button>

          <button onClick={toggleMute} aria-label={isMuted ? 'Unmute sound' : 'Mute sound'} className="flex items-center justify-center" style={panelStyle}>
            {isMuted ? <VolumeX className="w-4 h-4" style={{ color: '#ff6474' }} /> : <Volume2 className="w-4 h-4" style={{ color: '#70f5ff' }} />}
          </button>

          <div className="flex flex-col items-center justify-center gap-1" style={panelStyle}>
            <span style={labelStyle}>LEVEL</span>
            <span style={valueStyle}>{gameState.level}</span>
          </div>

          <div className="flex flex-col items-center justify-center gap-1" style={panelStyle}>
            <span style={labelStyle}>SCORE</span>
            <span style={{ ...valueStyle, color: '#ffffff' }}>{gameState.score.toLocaleString()}</span>
          </div>

          <div className="flex flex-col items-center justify-center gap-1" style={panelStyle}>
            <span style={labelStyle}>COINS</span>
            <span style={{ ...valueStyle, color: '#ffd65a' }}>{((persistentCoins ?? 0) + gameState.coins).toLocaleString()}</span>
          </div>

          <div className="flex items-center justify-center gap-0.5 px-1" style={panelStyle}>
            {[0, 1, 2].map(i => (
              <Heart
                key={i}
                className="w-3.5 h-3.5"
                style={{
                  color: i < gameState.lives ? '#ff4c83' : 'rgba(255,255,255,0.18)',
                  fill: i < gameState.lives ? '#ff4c83' : 'transparent',
                  filter: i < gameState.lives ? 'drop-shadow(0 0 3px rgba(255,50,130,0.55))' : 'none',
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(GameUI);
