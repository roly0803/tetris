class TetrisAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    endFreq?: number,
    delaySec = 0,
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + durationSec + 0.01);
  }

  public playMove() {
    this.playTone(220, 0.035, 'triangle', 0.035, 190);
  }

  public playRotate() {
    this.playTone(360, 0.05, 'sine', 0.05, 480);
  }

  public playHold() {
    this.playTone(300, 0.06, 'triangle', 0.05, 420);
  }

  public playLock() {
    this.playTone(140, 0.055, 'triangle', 0.06, 95);
  }

  public playHardDrop() {
    this.playTone(170, 0.085, 'triangle', 0.1, 65);
  }

  public playLineClear(lines: number) {
    if (lines >= 4) {
      this.playTone(523.25, 0.12, 'triangle', 0.09, undefined, 0);
      this.playTone(659.25, 0.12, 'triangle', 0.09, undefined, 0.06);
      this.playTone(783.99, 0.14, 'triangle', 0.1, undefined, 0.12);
      this.playTone(1046.5, 0.22, 'sine', 0.11, undefined, 0.18);
      return;
    }

    const base = 420 + lines * 70;
    this.playTone(base, 0.11, 'sine', 0.08, base * 1.25);
    this.playTone(base * 1.25, 0.14, 'triangle', 0.07, undefined, 0.05);
  }

  public playLevelUp() {
    this.playTone(440, 0.09, 'sine', 0.07, undefined, 0);
    this.playTone(554.37, 0.09, 'sine', 0.07, undefined, 0.08);
    this.playTone(659.25, 0.15, 'sine', 0.08, undefined, 0.16);
  }

  public playGameOver() {
    this.playTone(330, 0.16, 'triangle', 0.08, 280, 0);
    this.playTone(261.63, 0.18, 'triangle', 0.08, 220, 0.15);
    this.playTone(196, 0.3, 'sine', 0.09, 130, 0.32);
  }
}

export const tetrisAudio = new TetrisAudio();
