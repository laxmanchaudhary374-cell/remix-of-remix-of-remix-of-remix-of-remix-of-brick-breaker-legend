import React from 'react';
import { Play } from 'lucide-react';
import spaceBackground from '@/assets/space-background.jpg';
import StarfieldBackground from './StarfieldBackground';

interface SplashScreenProps {
  onPlay: () => void;
}

const SplashScreen: React.FC<SplashScreenProps> = ({ onPlay }) => {
  return (
    <div
      className="fixed inset-0 flex flex-col items-center justify-between overflow-hidden px-5 py-10"
      style={{
        backgroundImage: `url(${spaceBackground})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundColor: '#030817',
      }}
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 35%, rgba(0,100,180,0.22), transparent 55%), linear-gradient(180deg, rgba(2,8,24,0.45), rgba(2,5,18,0.9))',
        }}
      />

      <StarfieldBackground />

      <div className="relative z-10 mt-5 flex flex-col items-center">
        <div
          className="mb-4 rounded-full px-5 py-2 text-xs font-bold tracking-[0.35em]"
          style={{
            color: '#8cf7ff',
            background: 'rgba(0,180,220,0.10)',
            border: '1px solid rgba(0,220,255,0.45)',
            boxShadow: '0 0 20px rgba(0,200,255,0.15)',
          }}
        >
          GALACTIC ARCADE
        </div>

        <h1
          className="text-center font-display text-4xl sm:text-6xl font-black tracking-wider"
          style={{
            background: 'linear-gradient(180deg,#ffffff 0%,#a9f7ff 28%,#21c9ff 62%,#1761c5 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: 'drop-shadow(0 3px 1px #07345e) drop-shadow(0 0 18px rgba(0,200,255,0.55))',
          }}
        >
          NEON BRICK
        </h1>

        <h2
          className="mt-1 text-center font-display text-3xl sm:text-5xl font-black tracking-widest"
          style={{
            background: 'linear-gradient(180deg,#fff0ff 0%,#e7a5ff 35%,#a64cff 75%,#6120a0 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: 'drop-shadow(0 3px 1px #351052) drop-shadow(0 0 16px rgba(180,80,255,0.45))',
          }}
        >
          BREAKER: BALL
        </h2>

        <p
          className="mt-3 text-xs sm:text-sm font-bold tracking-[0.45em]"
          style={{ color: '#9befff', textShadow: '0 0 12px rgba(0,220,255,0.7)' }}
        >
          SPACE EDITION
        </p>
      </div>

      <div className="relative z-10 flex flex-col items-center">
        <div
          className="relative flex items-center justify-center rounded-full"
          style={{
            width: 'min(42vw, 170px)',
            height: 'min(42vw, 170px)',
            background:
              'radial-gradient(circle at 35% 28%, #ffffff 0%, #b9faff 5%, #29cfff 20%, #07539b 48%, #07172f 72%, #020817 100%)',
            border: '3px solid rgba(130,240,255,0.85)',
            boxShadow:
              '0 0 25px rgba(0,210,255,0.55), 0 0 65px rgba(0,100,255,0.28), inset 0 -12px 25px rgba(0,0,0,0.65)',
          }}
        >
          <div
            className="absolute rounded-full"
            style={{
              width: '35%',
              height: '18%',
              top: '17%',
              left: '19%',
              background: 'rgba(255,255,255,0.8)',
              filter: 'blur(8px)',
            }}
          />
          <div
            className="absolute rounded-full"
            style={{ inset: '12%', border: '1px solid rgba(255,255,255,0.3)' }}
          />
        </div>

        <p className="mt-5 text-xs font-semibold tracking-[0.3em]" style={{ color: '#91b8d9' }}>
          BREAK THE LIMITS
        </p>
      </div>

      <div className="relative z-10 mb-5 w-full max-w-xs">
        <button
          onClick={onPlay}
          className="group relative flex w-full items-center justify-center gap-3 overflow-hidden rounded-2xl py-5 font-display text-xl font-black tracking-[0.25em] text-white transition-transform active:scale-95"
          style={{
            background: 'linear-gradient(180deg,#62faff 0%,#00b9df 35%,#0872b8 100%)',
            border: '2px solid #a6ffff',
            boxShadow:
              '0 5px 0 #06446e, 0 9px 24px rgba(0,200,255,0.35), inset 0 2px 5px rgba(255,255,255,0.65), inset 0 -5px 10px rgba(0,20,60,0.35)',
            textShadow: '0 2px 4px rgba(0,25,55,0.8)',
          }}
        >
          <span
            className="absolute inset-x-3 top-1 h-1/3 rounded-full"
            style={{ background: 'linear-gradient(180deg,rgba(255,255,255,0.4),transparent)' }}
          />
          <div
            className="pointer-events-none absolute inset-0 rounded-xl opacity-20"
            style={{
              backgroundImage: `repeating-linear-gradient(
                0deg,
                transparent,
                transparent 8px,
                rgba(255,255,255,0.1) 8px,
                rgba(255,255,255,0.1) 9px
              )`,
            }}
          />
          <Play className="relative z-10 h-6 w-6 fill-current" />
          <span className="relative z-10">PLAY</span>
          <div
            className="pointer-events-none absolute -inset-1 rounded-xl opacity-0 transition-opacity duration-300 group-hover:opacity-100 -z-10"
            style={{
              background: 'linear-gradient(180deg, hsl(180 100% 50%) 0%, hsl(190 100% 40%) 100%)',
              filter: 'blur(15px)',
            }}
          />
        </button>
      </div>

      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            className="absolute h-1 w-1 animate-pulse rounded-full bg-white"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              opacity: Math.random() * 0.5 + 0.2,
              animationDelay: `${Math.random() * 3}s`,
              animationDuration: `${2 + Math.random() * 3}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
};

export default SplashScreen;
