// Audio Manager for game sound effects and music
// Uses Web Audio API for crisp, low-latency game sounds

class AudioManager {
  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private backgroundMusic: AudioBufferSourceNode | null = null;
  private musicBuffer: AudioBuffer | null = null;
  private isInitialized = false;
  private isMusicPlaying = false;
  private lastBrickHitTime = 0;
  private lastWallBounceTime = 0;
  private lastBrickDestroyTime = 0;
  private readonly SOUND_THROTTLE = 50;

    private _sfxVolume = 0.65;
  private _musicVolume = 0.35;
  private _masterVolume = 0.7;
  private _savedVolume: number = 1;

  private bossMode = false;
  private bossLevel = 10;
  private bossPulse: number | null = null;

  async init(): Promise<void> {
    if (this.isInitialized) return;

    try {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      this.masterGain = this.audioContext.createGain();
      this.sfxGain = this.audioContext.createGain();
      this.musicGain = this.audioContext.createGain();

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.audioContext.destination);

      this.masterGain.gain.value = this._masterVolume;
      this.sfxGain.gain.value = this._sfxVolume;
      this.musicGain.gain.value = this._musicVolume;

      try {
        if (localStorage.getItem('neon_breaker_muted') === 'true') {
          this._masterVolume = 0;
          if (this.masterGain) this.masterGain.gain.value = 0;
        }
      } catch (e) {}

      this.isInitialized = true;
      
      document.addEventListener('visibilitychange', this.handleVisibilityChange.bind(this));
    } catch (e) {
      console.warn('Web Audio API not supported:', e);
    }
  }
  
  private handleVisibilityChange(): void {
    if (document.hidden) {
      if (this.backgroundMusic && this.isMusicPlaying) {
        try { this.backgroundMusic.stop(); } catch {}
        this.backgroundMusic = null;
      }
      if (this.bossPulse !== null) {
        clearInterval(this.bossPulse);
        this.bossPulse = null;
      }
      if (this.audioContext && this.audioContext.state === 'running') {
        this.audioContext.suspend().catch(() => {});
      }
    } else {
      if (this.audioContext && this.audioContext.state === 'suspended') {
        this.audioContext.resume().catch(() => {});
      }
      if (this.bossMode) {
        this.setBossMode(true);
      } else if (this.isMusicPlaying && this._musicVolume > 0 && this._masterVolume > 0) {
        this.playMusicFromBuffer();
      }
    }
  }

  async resume(): Promise<void> {
    if (this.audioContext?.state === 'suspended') {
      await this.audioContext.resume();
    }
  }

  private playSynth(
    frequency: number,
    duration: number,
    type: OscillatorType = 'sine',
    fadeOut: boolean = true,
    detune: number = 0
  ): void {
        if (!this.audioContext || !this.sfxGain) return;
    if (this._masterVolume === 0) return;

    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.value = frequency;
    oscillator.detune.value = detune;

    oscillator.connect(gainNode);
    gainNode.connect(this.sfxGain);

    const now = this.audioContext.currentTime;
    gainNode.gain.setValueAtTime(0.3, now);
    
    if (fadeOut) {
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + duration);
    }

    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  playPaddleHit(): void {
    if (!this.audioContext) return;
    this.playSynth(400, 0.08, 'square', true);
    this.playSynth(600, 0.06, 'sine', true, 10);
  }

  playPaddleExpand(): void {
    if (!this.audioContext || this._masterVolume === 0) return;

    this.playSynth(180, 0.12, 'sawtooth', true);
    setTimeout(() => this.playSynth(420, 0.12, 'triangle', true), 70);
    setTimeout(() => this.playSynth(850, 0.16, 'sine', true), 140);
  }

  playBrickHit(): void {
    if (!this.audioContext) return;
    const now = performance.now();
    if (now - this.lastBrickHitTime < this.SOUND_THROTTLE) return;
    this.lastBrickHitTime = now;
    const pitch = 300 + Math.random() * 200;
    this.playSynth(pitch, 0.1, 'square', true);
  }

  playBrickDestroy(
    material: 'ice' | 'wood' | 'metal' | 'copper' | 'glass' | 'diamond' = 'metal'
  ): void {
    if (!this.audioContext || this._masterVolume === 0) return;

    const now = performance.now();
    if (now - this.lastBrickDestroyTime < this.SOUND_THROTTLE) return;
    this.lastBrickDestroyTime = now;

    switch (material) {
      case 'ice':
        this.playSynth(1500, 0.06, 'triangle', true);
        this.playSynth(2200, 0.08, 'sine', true, 25);
        this.playSynth(950, 0.1, 'triangle', true, -15);
        break;

      case 'wood':
        this.playSynth(150, 0.12, 'triangle', true);
        this.playSynth(260, 0.09, 'square', true);
        this.playSynth(95, 0.14, 'sine', true);
        break;

      case 'metal':
        this.playSynth(420, 0.07, 'square', true);
        this.playSynth(650, 0.08, 'triangle', true);
        this.playSynth(190, 0.13, 'sine', true);
        break;

      case 'copper':
        this.playSynth(280, 0.09, 'triangle', true);
        this.playSynth(520, 0.07, 'sawtooth', true);
        break;

      case 'glass':
        this.playSynth(1100, 0.07, 'sine', true);
        this.playSynth(1600, 0.09, 'triangle', true);
        break;

      case 'diamond':
        this.playSynth(1800, 0.06, 'sine', true);
        this.playSynth(2400, 0.08, 'triangle', true);
        this.playSynth(1200, 0.1, 'sine', true);
        break;
    }
  }

  playPowerUp(): void {
    if (!this.audioContext) return;
    this.playSynth(500, 0.1, 'sine', true);
    setTimeout(() => this.playSynth(700, 0.1, 'sine', true), 50);
    setTimeout(() => this.playSynth(900, 0.15, 'sine', true), 100);
  }

  playPowerDown(): void {
    if (!this.audioContext) return;
    this.playSynth(400, 0.1, 'square', true);
    setTimeout(() => this.playSynth(300, 0.1, 'square', true), 50);
    setTimeout(() => this.playSynth(200, 0.15, 'square', true), 100);
  }

  playExtraLife(): void {
    if (!this.audioContext) return;
    const melody = [523, 659, 784, 1047];
    melody.forEach((freq, i) => {
      setTimeout(() => this.playSynth(freq, 0.15, 'sine', true), i * 80);
    });
  }

  playBallLost(): void {
    if (!this.audioContext) return;
    this.playSynth(300, 0.2, 'sawtooth', true);
    setTimeout(() => this.playSynth(200, 0.3, 'sawtooth', true), 100);
    setTimeout(() => this.playSynth(100, 0.4, 'sawtooth', true), 200);
  }

  playWallBounce(): void {
    if (!this.audioContext) return;
    const now = performance.now();
    if (now - this.lastWallBounceTime < this.SOUND_THROTTLE) return;
    this.lastWallBounceTime = now;
    this.playSynth(250, 0.05, 'triangle', true);
  }

  playExplosion(): void {
    if (!this.audioContext || !this.sfxGain) return;
    
    const bufferSize = this.audioContext.sampleRate * 0.3;
    const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
    const data = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2);
    }
    
    const noise = this.audioContext.createBufferSource();
    noise.buffer = buffer;
    
    const filter = this.audioContext.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1000;
    
    const gainNode = this.audioContext.createGain();
    gainNode.gain.value = 0.4;
    
    noise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.sfxGain);
    
    noise.start();
    
    this.playSynth(60, 0.3, 'sine', true);
    this.playSynth(100, 0.2, 'triangle', true);
  }
playElectricZap(): void {
  if (!this.audioContext || this._masterVolume === 0) return;

  // Strong realistic electric shock sound
  this.playSynth(1300, 0.06, 'sawtooth', true);
  this.playSynth(1900, 0.05, 'square', true, 40);
  this.playSynth(800, 0.08, 'sawtooth', true, -30);

  setTimeout(() => {
    this.playSynth(1100, 0.05, 'sawtooth', true);
    this.playSynth(1600, 0.04, 'square', true);
  }, 35);

  setTimeout(() => {
    this.playSynth(650, 0.09, 'triangle', true);
  }, 70);
}

startMonsterMusic(): void {
  this.setBossMode(true);
}
  playLaser(): void {
    if (!this.audioContext) return;
    this.playSynth(1000, 0.08, 'sawtooth', true);
    this.playSynth(800, 0.06, 'square', true, 50);
  }

  playLevelComplete(): void {
    if (!this.audioContext) return;
    const melody = [523, 659, 784, 880, 1047, 1319];
    melody.forEach((freq, i) => {
      setTimeout(() => this.playSynth(freq, 0.2, 'sine', true), i * 100);
    });
  }

  playGameOver(): void {
    if (!this.audioContext) return;
    const melody = [440, 392, 349, 330, 294, 262];
    melody.forEach((freq, i) => {
      setTimeout(() => this.playSynth(freq, 0.3, 'sawtooth', true), i * 150);
    });
  }

  playCombo(comboLevel: number): void {
    if (!this.audioContext) return;
    const baseFreq = 400 + comboLevel * 50;
    this.playSynth(baseFreq, 0.1, 'sine', true);
    this.playSynth(baseFreq * 1.5, 0.08, 'triangle', true);
  }

  playCoinCollect(): void {
    if (!this.audioContext) return;
    this.playSynth(1200, 0.05, 'sine', true);
    setTimeout(() => this.playSynth(1500, 0.08, 'sine', true), 30);
  }

  playMagnetCatch(): void {
    if (!this.audioContext) return;
    this.playSynth(600, 0.1, 'sine', true);
    this.playSynth(500, 0.15, 'sine', true);
  }

  playMagnetRelease(): void {
    if (!this.audioContext) return;
    this.playSynth(400, 0.08, 'triangle', true);
    this.playSynth(600, 0.1, 'sine', true);
  }

    playMonsterRoar(): void {
    if (!this.audioContext) return;
    // Deep impact roar — louder and longer
    this.playSynth(55, 0.5, 'sawtooth', true);
    this.playSynth(82, 0.45, 'square', true);
    setTimeout(() => this.playSynth(41, 0.6, 'sine', true), 100);
    setTimeout(() => this.playSynth(110, 0.3, 'sawtooth', true), 200);
    setTimeout(() => this.playSynth(165, 0.25, 'square', true, -20), 350);
    }

  async startBackgroundMusic(): Promise<void> {
    if (!this.audioContext || !this.musicGain) return;
    if (this.bossMode) return;
    if (this.isMusicPlaying && this.backgroundMusic) return;

    this.isMusicPlaying = true;

    if (this._masterVolume === 0) return;

    try {
      if (!this.musicBuffer) {
        const response = await fetch('/audio/background-music.mp3');
        const arrayBuffer = await response.arrayBuffer();
        this.musicBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
      }

      this.playMusicFromBuffer();
    } catch (e) {
      console.warn('Failed to load background music:', e);
    }
  }

  private playMusicFromBuffer(): void {
    if (!this.audioContext || !this.musicGain || !this.musicBuffer || !this.isMusicPlaying) return;
    if (this._masterVolume === 0) return;
    if (this.bossMode) return;

    if (this.backgroundMusic) {
      try { this.backgroundMusic.stop(); } catch {}
      this.backgroundMusic = null;
    }

    this.backgroundMusic = this.audioContext.createBufferSource();
    this.backgroundMusic.buffer = this.musicBuffer;
    this.backgroundMusic.loop = true;
    this.backgroundMusic.connect(this.musicGain);
    this.backgroundMusic.start();
  }

  private applyMusicGain(): void {
    if (!this.musicGain) return;
    this.musicGain.gain.value = this.bossMode ? 0 : this._musicVolume;
  }

  setBossMode(on: boolean, level: number = 10): void {
    this.bossLevel = level;
    if (this.bossMode === on) return;
    this.bossMode = on;

    if (this.bossPulse !== null) {
      clearInterval(this.bossPulse);
      this.bossPulse = null;
    }

    if (on) {
      this.applyMusicGain();
      if (this.backgroundMusic) {
        try { this.backgroundMusic.stop(); } catch {}
        this.backgroundMusic = null;
      }
      // Dramatic entrance roar when boss mode starts
      this.playMonsterRoar();

      const bossThemes = [
        [110, 103.8, 98, 87.3, 82.4, 87.3, 98, 103.8],
        [87.3, 98, 110, 116.5, 130.8, 116.5, 110, 98],
        [73.4, 82.4, 92.5, 103.8, 116.5, 103.8, 92.5, 82.4],
        [130.8, 123.5, 110, 103.8, 92.5, 103.8, 110, 123.5],
        [65.4, 73.4, 87.3, 98, 110, 98, 87.3, 73.4],
      ];

      const themeIndex = Math.floor((this.bossLevel / 10 - 1)) % bossThemes.length;
      const motif = bossThemes[Math.abs(themeIndex)];
      let step = 0;
      this.bossPulse = window.setInterval(() => {
        if (!this.audioContext || this._masterVolume === 0 || document.hidden) return;
        if (!this.bossMode) return;

        // Deep bass pulse — louder and deeper
        this.playSynth(41, 0.3, 'sine', true);
        setTimeout(() => this.playSynth(31, 0.35, 'sine', true), 100);

        // Dramatic melody — sawtooth for aggression
        const n = motif[step % motif.length];
        this.playSynth(n, 0.38, 'sawtooth', true);
        setTimeout(() => this.playSynth(n * 1.5, 0.22, 'triangle', true), 160);

        // Drum-like hit every 2nd beat (noise burst simulation)
        if (step % 2 === 0) {
          this.playSynth(60, 0.08, 'square', true);
        }

        // High accent every 4th beat for tension
        if (step % 4 === 0) {
          setTimeout(() => this.playSynth(n * 2, 0.25, 'square', true), 220);
          setTimeout(() => this.playSynth(n * 3, 0.15, 'triangle', true), 280);
        }
        step++;
      }, 500);
    } else {
      this.applyMusicGain();
      if (this.isMusicPlaying && this._masterVolume > 0 && !document.hidden) {
        this.playMusicFromBuffer();
      }
    }
  }

  stopBackgroundMusic(): void {
    this.isMusicPlaying = false;
    if (this.backgroundMusic) {
      try { this.backgroundMusic.stop(); } catch {}
      this.backgroundMusic = null;
    }
    if (this.bossPulse !== null) {
      clearInterval(this.bossPulse);
      this.bossPulse = null;
    }
    this.bossMode = false;
  }

  muteForAd(): void {
    if (this._masterVolume > 0) {
      this._savedVolume = this._masterVolume;
    }
    this._masterVolume = 0;
    if (this.masterGain) this.masterGain.gain.value = 0;
    if (this.backgroundMusic) {
      try { this.backgroundMusic.stop(); } catch {}
      this.backgroundMusic = null;
    }
    if (this.bossPulse !== null) {
      clearInterval(this.bossPulse);
      this.bossPulse = null;
    }
  }

  unmuteAfterAd(): void {
    try {
      if (localStorage.getItem('neon_breaker_muted') === 'true') return;
    } catch {}
    this._masterVolume = this._savedVolume > 0 ? this._savedVolume : 0.7;
    if (this.masterGain) this.masterGain.gain.value = this._masterVolume;
  }

  get sfxVolume(): number {
    return this._sfxVolume;
  }

  set sfxVolume(value: number) {
    this._sfxVolume = Math.max(0, Math.min(1, value));
    if (this.sfxGain) {
      this.sfxGain.gain.value = this._sfxVolume;
    }
  }

  get musicVolume(): number {
    return this._musicVolume;
  }

  set musicVolume(value: number) {
    this._musicVolume = Math.max(0, Math.min(1, value));
    this.applyMusicGain();
    if (this._musicVolume <= 0.01) {
      if (this.backgroundMusic) {
        try { this.backgroundMusic.stop(); } catch (e) {}
        this.backgroundMusic = null;
      }
    } else if (this._musicVolume > 0.01 && this.isMusicPlaying && !this.backgroundMusic && !document.hidden && !this.bossMode) {
      this.playMusicFromBuffer();
    }
  }

  get masterVolume(): number {
    return this._masterVolume;
  }

  set masterVolume(value: number) {
    this._masterVolume = Math.max(0, Math.min(1, value));
    if (this.masterGain) {
      this.masterGain.gain.value = this._masterVolume;
    }
  }

  get isMuted(): boolean {
    return this._masterVolume === 0;
  }

  toggleMute(): void {
    if (this._masterVolume > 0) {
      this.mute();
    } else {
      this.unmute();
    }
  }

  mute(): void {
    if (this._masterVolume > 0) {
      this._savedVolume = this._masterVolume;
    }
    this._masterVolume = 0;
    if (this.masterGain) {
      this.masterGain.gain.value = 0;
    }
    localStorage.setItem('neon_breaker_muted', 'true');
    if (this.backgroundMusic) {
      try { this.backgroundMusic.stop(); } catch {}
      this.backgroundMusic = null;
    }
  }

  unmute(): void {
    this._masterVolume = this._savedVolume || 1;
    if (this.masterGain) {
      this.masterGain.gain.value = this._masterVolume;
    }
    localStorage.setItem('neon_breaker_muted', 'false');
    if (this.bossMode) {
      this.setBossMode(true);
    } else if (this.isMusicPlaying && !document.hidden) {
      this.startBackgroundMusic();
    }
  }
  
      playButtonClick(): void {
    if (!this.audioContext || this._masterVolume === 0) return;
    this.playSynth(880, 0.06, 'sine', true);
    this.playSynth(1320, 0.05, 'triangle', true, 12);
    setTimeout(() => this.playSynth(660, 0.05, 'sine', true), 30);
  }

  playCageHit(): void {
    if (!this.audioContext || this._masterVolume === 0) return;
    // metallic clank
    this.playSynth(2400, 0.05, 'square', true);
    this.playSynth(1600, 0.08, 'triangle', true, -30);
    setTimeout(() => this.playSynth(900, 0.1, 'sawtooth', true), 20);
  }

  playMonkeyHappy(): void {
    if (!this.audioContext || this._masterVolume === 0) return;
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => setTimeout(() => this.playSynth(f, 0.14, 'sine', true), i * 90));
    setTimeout(() => this.playSynth(1318, 0.25, 'triangle', true), 380);
  }
  
    playShipArrive(): void {
    if (!this.audioContext || !this.sfxGain || this._masterVolume === 0) return;
    const ctx = this.audioContext;
    const now = ctx.currentTime;
    const dur = 2.0;

    // 1. engine roar — descending saw sweep
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(950, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain); gain.connect(this.sfxGain);
    osc.start(now); osc.stop(now + dur);

    // 2. low rumble
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(75, now);
    osc2.frequency.exponentialRampToValueAtTime(42, now + dur);
    gain2.gain.setValueAtTime(0.0001, now);
    gain2.gain.exponentialRampToValueAtTime(0.16, now + 0.2);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc2.connect(gain2); gain2.connect(this.sfxGain);
    osc2.start(now); osc2.stop(now + dur);

    // 3. jet pass — filtered noise whoosh
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2000, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + dur);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.exponentialRampToValueAtTime(0.2, now + 0.1);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    noise.connect(filter); filter.connect(nGain); nGain.connect(this.sfxGain);
    noise.start(now); noise.stop(now + dur);
    }
  
  playShipDestroy(): void {
    if (!this.audioContext || this._masterVolume === 0) return;
    // explosion: low boom + noise burst + falling whistle
    this.playSynth(80, 0.45, 'sawtooth', true);
    this.playSynth(140, 0.35, 'square', true);
    setTimeout(() => this.playSynth(60, 0.5, 'sine', true), 90);
    setTimeout(() => this.playSynth(900, 0.3, 'triangle', true), 150);
    setTimeout(() => this.playSynth(400, 0.35, 'sawtooth', true), 230);
  }
}

export const audioManager = new AudioManager();
