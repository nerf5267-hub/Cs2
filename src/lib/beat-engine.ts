export interface BeatTrack {
  id: string;
  title: string;
  bpm: number;
  notes: number[];
}

export const BUILTIN_BEATS: BeatTrack[] = [
  { id: 'none', title: 'Оригинальный звук видео', bpm: 120, notes: [] },
  { id: 'phonk', title: 'Night Phonk Drift (Offline)', bpm: 135, notes: [110, 110, 130.8, 146.8, 110, 164.8, 146.8, 130.8] },
  { id: 'synth', title: 'Retro Synthwave 2026', bpm: 118, notes: [220, 261.6, 329.6, 392, 329.6, 261.6, 196, 246.9] },
  { id: 'trap', title: 'Hard Bass Trap Beat', bpm: 145, notes: [82.4, 82.4, 98, 82.4, 110, 82.4, 73.4, 82.4] },
];

class BeatEngine {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private step = 0;
  private currentId = 'none';

  play(trackId: string, muted: boolean) {
    if (muted || trackId === 'none') {
      this.stop();
      return;
    }
    if (this.currentId === trackId && this.timer !== null) return;

    this.stop();
    const track = BUILTIN_BEATS.find((t) => t.id === trackId);
    if (!track || track.notes.length === 0) return;

    this.currentId = trackId;
    this.step = 0;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const intervalMs = Math.round((60 / track.bpm / 2) * 1000);

    const tick = () => {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const freq = track.notes[this.step % track.notes.length];

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = trackId === 'phonk' ? 'sawtooth' : trackId === 'trap' ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);

      if (this.step % 2 === 0) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(140, now);
        kick.frequency.exponentialRampToValueAtTime(38, now + 0.12);
        kGain.gain.setValueAtTime(0.22, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        kick.connect(kGain);
        kGain.connect(this.ctx.destination);
        kick.start(now);
        kick.stop(now + 0.14);
      }

      this.step++;
    };

    tick();
    this.timer = window.setInterval(tick, intervalMs);
  }

  stop() {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.currentId = 'none';
  }
}

export const beatEngine = new BeatEngine();
