export interface BuiltInTrack {
  id: string;
  name: string;
  bpm: number;
  notes: number[];
  wave: OscillatorType;
}

export const BUILTIN_TRACKS: BuiltInTrack[] = [
  {
    id: 'none',
    name: 'Оригинальный звук видео',
    bpm: 0,
    notes: [],
    wave: 'sine',
  },
  {
    id: 'phonk',
    name: 'Phonk Drift 2026 — Offline Beat',
    bpm: 135,
    notes: [110, 110, 130.81, 146.83, 110, 164.81, 146.83, 130.81],
    wave: 'sawtooth',
  },
  {
    id: 'synth',
    name: 'Night Cyber Synth — КС',
    bpm: 120,
    notes: [220, 261.63, 329.63, 392.0, 329.63, 261.63, 293.66, 349.23],
    wave: 'triangle',
  },
  {
    id: 'trap',
    name: 'CS2 Ace Trap — Bass Mix',
    bpm: 145,
    notes: [82.41, 82.41, 98.0, 82.41, 110.0, 98.0, 82.41, 73.42],
    wave: 'square',
  },
  {
    id: 'lofi',
    name: 'Late Night Lo-Fi Chill',
    bpm: 85,
    notes: [261.63, 329.63, 392.0, 493.88, 440.0, 349.23, 293.66, 392.0],
    wave: 'sine',
  },
];

class OfflineBeatPlayer {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private step = 0;
  private currentTrackId: string | null = null;

  start(trackId: string, muted: boolean) {
    if (muted || !trackId || trackId === 'none') {
      this.stop();
      return;
    }
    if (this.currentTrackId === trackId && this.timer !== null) {
      return;
    }
    this.stop();

    const track = BUILTIN_TRACKS.find((t) => t.id === trackId);
    if (!track || track.notes.length === 0) return;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    this.currentTrackId = trackId;
    this.step = 0;
    const stepMs = Math.round((60 / track.bpm / 2) * 1000);

    const playStep = () => {
      if (!this.ctx || this.currentTrackId !== trackId) return;
      const now = this.ctx.currentTime;
      const freq = track.notes[this.step % track.notes.length];

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = track.wave;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + stepMs / 1000);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + stepMs / 1000);

      // Лёгкий удар бочки на каждый 2-й шаг
      if (this.step % 2 === 0) {
        const kick = this.ctx.createOscillator();
        const kickGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(120, now);
        kick.frequency.exponentialRampToValueAtTime(38, now + 0.12);
        kickGain.gain.setValueAtTime(0.14, now);
        kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        kick.connect(kickGain);
        kickGain.connect(this.ctx.destination);
        kick.start(now);
        kick.stop(now + 0.13);
      }

      this.step++;
    };

    playStep();
    this.timer = window.setInterval(playStep, stepMs);
  }

  stop() {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.currentTrackId = null;
  }
}

export const beatPlayer = new OfflineBeatPlayer();
