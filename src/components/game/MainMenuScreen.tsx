import StarfieldBackground from './StarfieldBackground';
import FloatingBall from './FloatingBall';
import React, { useState } from 'react';
import { Play, Settings, Trophy, Grid3X3, Volume2, VolumeX, ChevronLeft, Star, Lock, ShoppingBag, Gift, Globe } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { getTotalLevels } from '@/utils/levels/index';
import { audioManager } from '@/utils/audioManager';
import { useI18n, LANGUAGE_NAMES, Language } from '@/utils/i18n';
import { getTotalStars } from '@/utils/starStorage';
import LevelSelectScreen from './LevelSelectScreen';
import spaceBackground from '@/assets/space-background.jpg';

interface MainMenuScreenProps {
  highScore: number;
  unlockedLevel: number;
  persistentCoins: number;
  onStartGame: (level: number) => void;
  onBack: () => void;
  onOpenShop: () => void;
  onOpenWheel: () => void;
}

type MenuView = 'main' | 'levels' | 'settings';

const MainMenuScreen: React.FC<MainMenuScreenProps> = ({ 
  highScore, 
  unlockedLevel,
  persistentCoins,
  onStartGame,
  onBack,
  onOpenShop,
  onOpenWheel,
}) => {
  const { t, lang, setLang } = useI18n();
  const [currentView, setCurrentView] = useState<MenuView>('main');
  const [sfxVolume, setSfxVolume] = useState(audioManager.sfxVolume * 100);
  const [musicVolume, setMusicVolume] = useState(audioManager.musicVolume * 100);
  const [isMuted, setIsMuted] = useState(audioManager.isMuted);

  const totalLevels = getTotalLevels();

  const handleSfxChange = (value: number[]) => {
    const vol = value[0];
    setSfxVolume(vol);
    audioManager.sfxVolume = vol / 100;
  };

  const handleMusicChange = (value: number[]) => {
    const vol = value[0];
    setMusicVolume(vol);
    audioManager.musicVolume = vol / 100;
  };

  const toggleMute = () => {
    audioManager.toggleMute();
    setIsMuted(audioManager.isMuted);
  };

  const languages: Language[] = ['en', 'pt', 'hi', 'es', 'ar', 'ru', 'fr', 'zh', 'de', 'ko'];

  // Sci-fi button component
  const SciFiMenuButton = ({ children, onClick, color = 'cyan', size = 'large' }: any) => {
    const colors: Record<string, any> = {
      cyan: { top: '#55f4ff', middle: '#078bbd', bottom: '#06456d', border: '#a3ffff', glow: 'rgba(0,220,255,0.35)' },
      green: { top: '#75ffb0', middle: '#079c62', bottom: '#064c39', border: '#9dffd0', glow: 'rgba(0,255,140,0.3)' },
      blue: { top: '#76baff', middle: '#2764bd', bottom: '#172d68', border: '#a4d5ff', glow: 'rgba(50,130,255,0.3)' },
      yellow: { top: '#fff0a0', middle: '#bb8500', bottom: '#674000', border: '#ffe28a', glow: 'rgba(255,190,0,0.3)' },
      pink: { top: '#ffb1e3', middle: '#bd378d', bottom: '#63204e', border: '#ffc2ec', glow: 'rgba(255,70,180,0.3)' },
      purple: { top: '#d5a5ff', middle: '#743bbd', bottom: '#381b70', border: '#e2c2ff', glow: 'rgba(170,90,255,0.3)' },
    };

    const c = colors[color] || colors.cyan;
    const py = size === 'large' ? 'py-4' : 'py-3';

    return (
      <button
        onClick={onClick}
        className={`group relative w-full flex items-center justify-center gap-3 px-6 ${py} overflow-hidden rounded-xl font-display text-sm font-black text-white tracking-wider transition-transform active:scale-95`}
        style={{
          background: `linear-gradient(180deg,${c.top} 0%,${c.middle} 42%,${c.bottom} 100%)`,
          border: `2px solid ${c.border}`,
          boxShadow: `0 4px 0 ${c.bottom}, 0 7px 18px ${c.glow}, inset 0 2px 5px rgba(255,255,255,0.45), inset 0 -5px 8px rgba(0,0,0,0.3)`,
          textShadow: '0 2px 4px rgba(0,0,0,0.65)',
        }}
      >
        <span
          className="pointer-events-none absolute inset-x-2 top-1 h-1/3 rounded-full"
          style={{ background: 'linear-gradient(180deg,rgba(255,255,255,0.35),transparent)' }}
        />
        <span className="relative z-10 flex items-center justify-center gap-3">{children}</span>
      </button>
    );
  };

  const renderMainMenu = () => (
    <div className="flex flex-col items-center gap-3 w-full max-w-xs">
      {/* Coins + High Score */}
      <div className="flex items-center gap-3 w-full justify-center mb-2">
        <div 
          className="flex items-center gap-2 px-4 py-2 rounded-xl"
          style={{
            background: 'linear-gradient(135deg, #1a2a44 0%, #0d1a33 100%)',
            border: '1.5px solid #ffcc00',
            boxShadow: '0 0 8px rgba(255, 200, 0, 0.2)',
          }}
        >
          <span className="text-base">🪙</span>
          <span className="font-display text-base font-bold" style={{ color: '#ffdd44' }}>{persistentCoins}</span>
        </div>
        {highScore > 0 && (
          <div 
            className="flex items-center gap-2 px-4 py-2 rounded-xl"
            style={{
              background: 'linear-gradient(135deg, #1a2a44 0%, #0d1a33 100%)',
              border: '1.5px solid #ffcc00',
              boxShadow: '0 0 8px rgba(255, 200, 0, 0.2)',
            }}
          >
            <Trophy className="w-4 h-4 text-yellow-400" />
            <span className="font-display text-sm font-bold" style={{ color: '#ffdd44' }}>{highScore.toLocaleString()}</span>
          </div>
        )}
      </div>

      {/* Continue / Play Button */}
      <SciFiMenuButton onClick={() => onStartGame(unlockedLevel)} color="green" size="large">
        <Play className="w-5 h-5 fill-current" />
        {unlockedLevel > 1 ? `${t('continue')} (${t('lvl')} ${unlockedLevel})` : t('newGame')}
      </SciFiMenuButton>

      {/* Level Select */}
      <SciFiMenuButton onClick={() => setCurrentView('levels')} color="blue" size="large">
        <Grid3X3 className="w-5 h-5" />
        {t('selectLevel')}
      </SciFiMenuButton>

      {/* Shop + Lucky Wheel row */}
      <div className="flex gap-3 w-full">
        <button
          onClick={onOpenShop}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-display text-xs font-bold text-white transition-all hover:scale-105 active:scale-95"
          style={{
            background: 'linear-gradient(180deg, #bb8800 0%, #886600 100%)',
            border: '1.5px solid #ffcc00',
            boxShadow: '0 3px 12px rgba(255, 200, 0, 0.3)',
          }}
        >
          <ShoppingBag className="w-4 h-4" />
          {t('shop')}
        </button>
        <button
          onClick={onOpenWheel}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-display text-xs font-bold text-white transition-all hover:scale-105 active:scale-95"
          style={{
            background: 'linear-gradient(180deg, #bb2288 0%, #882255 100%)',
            border: '1.5px solid #ff55aa',
            boxShadow: '0 3px 12px rgba(255, 80, 170, 0.3)',
          }}
        >
          <Gift className="w-4 h-4" />
          {t('wheel')}
        </button>
      </div>

      {/* Settings */}
      <SciFiMenuButton onClick={() => setCurrentView('settings')} color="purple" size="large">
        <Settings className="w-5 h-5" />
        {t('settings')}
      </SciFiMenuButton>

      {/* Back to Title */}
      <button
        onClick={onBack}
        className="mt-2 px-6 py-2 font-display text-xs transition-colors"
        style={{ color: '#5577aa' }}
      >
        {t('backToTitle')}
      </button>
    </div>
  );

  const renderLevelSelect = () => {
    return (
      <LevelSelectScreen
        unlockedLevel={unlockedLevel}
        onStartGame={onStartGame}
        onBack={() => setCurrentView('main')}
      />
    );
  };

  const renderSettings = () => (
    <div
      className="relative flex flex-col items-center w-full max-w-xs p-5 rounded-2xl overflow-hidden"
      style={{
        background: 'linear-gradient(145deg, rgba(30,55,78,0.98), rgba(7,17,32,0.99) 55%, rgba(3,9,20,0.99))',
        border: '1.5px solid rgba(110,225,255,0.72)',
        boxShadow: '0 18px 45px rgba(0,0,0,0.65), 0 0 25px rgba(0,190,255,0.16), inset 0 1px 0 rgba(255,255,255,0.17)',
      }}
    >
      <div
        className="pointer-events-none absolute inset-x-4 top-1 h-px"
        style={{ background: 'linear-gradient(90deg,transparent,#bafaff,transparent)' }}
      />
      <div className="flex items-center justify-between w-full mb-6">
        <button
          onClick={() => setCurrentView('main')}
          className="p-2 rounded-lg transition-colors"
          style={{ color: '#00ccff' }}
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h2 className="font-display text-xl font-bold text-white" style={{ textShadow: '0 0 10px rgba(0,200,255,0.4)' }}>
          {t('settings')}
        </h2>
        <div className="w-10" />
      </div>

      {/* Mute Toggle */}
      <button
        onClick={toggleMute}
        className="w-full flex items-center justify-between px-5 py-3.5 rounded-xl mb-5 transition-all"
        style={{
          background: isMuted 
            ? 'linear-gradient(135deg, rgba(200, 30, 30, 0.15) 0%, rgba(100, 10, 10, 0.1) 100%)'
            : 'linear-gradient(135deg, rgba(0, 200, 100, 0.15) 0%, rgba(0, 100, 50, 0.1) 100%)',
          border: `1.5px solid ${isMuted ? 'rgba(255, 50, 50, 0.5)' : 'rgba(0, 255, 100, 0.5)'}`,
        }}
      >
        <span className="font-display text-sm text-white">
          {isMuted ? t('soundOff') : t('soundOn')}
        </span>
        {isMuted ? (
          <VolumeX className="w-5 h-5 text-red-400" />
        ) : (
          <Volume2 className="w-5 h-5" style={{ color: '#00cc66' }} />
        )}
      </button>

      {/* SFX Volume */}
      <div className="w-full mb-5">
        <div className="flex justify-between mb-2">
          <span className="text-xs text-white font-display">{t('soundEffects')}</span>
          <span className="text-xs" style={{ color: '#5577aa' }}>{Math.round(sfxVolume)}%</span>
        </div>
        <Slider
          value={[sfxVolume]}
          onValueChange={handleSfxChange}
          max={100}
          step={1}
          className="w-full"
        />
      </div>

      {/* Music Volume */}
      <div className="w-full mb-5">
        <div className="flex justify-between mb-2">
          <span className="text-xs text-white font-display">{t('music')}</span>
          <span className="text-xs" style={{ color: '#5577aa' }}>{Math.round(musicVolume)}%</span>
        </div>
        <Slider
          value={[musicVolume]}
          onValueChange={handleMusicChange}
          max={100}
          step={1}
          className="w-full"
        />
      </div>

      {/* Language Selector */}
      <div className="w-full mb-5">
        <div className="flex items-center gap-2 mb-3">
          <Globe className="w-4 h-4" style={{ color: '#00ccff' }} />
          <span className="text-xs text-white font-display">{t('language')}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {languages.map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              className="px-3 py-2 rounded-lg text-xs transition-all"
              style={{
                background: lang === l
                  ? 'linear-gradient(145deg, rgba(0,180,220,0.30), rgba(0,70,110,0.35))'
                  : 'linear-gradient(145deg, rgba(25,42,60,0.75), rgba(7,15,27,0.9))',
                border: `1px solid ${lang === l ? '#5ceeff' : 'rgba(110,150,180,0.28)'}`,
                color: lang === l ? '#aafaff' : '#a0b5c8',
                boxShadow: lang === l ? '0 0 10px rgba(0,210,255,0.16)' : 'none',
              }}
            >
              {LANGUAGE_NAMES[l]}
            </button>
          ))}
        </div>
      </div>

      {/* Game Info */}
      <div className="mt-3 text-center">
        <p className="text-xs" style={{ color: '#5577aa' }}>
          {t('version')}
        </p>
        <p className="text-[10px] mt-1" style={{ color: '#334466' }}>
          {t('levelsInfo', { count: totalLevels })}
        </p>
      </div>
    </div>
  );

  // Level select is a full-screen overlay
  if (currentView === 'levels') {
    return renderLevelSelect();
  }

  return (
    <div 
      className="fixed inset-0 flex flex-col items-center justify-center p-6 overflow-hidden"
      style={{
        backgroundImage: `url(${spaceBackground})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="absolute inset-0" style={{ background: 'rgba(3, 5, 15, 0.7)' }} />
            <StarfieldBackground />
            <FloatingBall />
      <div className="relative z-10 mb-6">
        <h1 className="font-display text-3xl font-black text-white"
          style={{ textShadow: '0 0 20px rgba(0, 200, 255, 0.5)' }}
        >
          {t('neonBreaker')}
        </h1>
      </div>

      <div className="relative z-10 w-full flex justify-center">
        {currentView === 'main' && renderMainMenu()}
        {currentView === 'settings' && renderSettings()}
      </div>
    </div>
  );
};

export default MainMenuScreen;
