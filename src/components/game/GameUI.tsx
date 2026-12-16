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
    height: '40px',
    minWidth: 0,
    borderRadius: '8px',
    background: 'linear-gradient(180deg, rgba(20,38,58,0.96), rgba(5,13,27,0.98))',
    border: '1px solid rgba(105,190,220,0.38)',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12), 0 2px 5px rgba(0,0,0,0.28)',
  };

  const valueStyle: React.CSSProperties = {
    fontFamily: 'inherit',
    fontSize: '12px',
    fontWeight: 900,
    color: '#f4fbff',
    lineHeight: 1,
    whiteSpace: 'nowrap',
    textShadow: '0 0 5px rgba(70,220,255,0.22)',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: '8px',
    fontWeight: 800,
    letterSpacing: '0.7px',
    color: '#8caec2',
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
