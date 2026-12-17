// Procedural music + SFX with WebAudio. No audio assets.
type Mood = "title" | "town" | "forest" | "shrine" | "battle" | "boss" | "victory" | "none";

const PROGRESSIONS: Record<string, { chords: number[][]; tempo: number; wave: OscillatorType; bass: boolean }> = {
  title: { chords: [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [164.8, 196, 246.9]], tempo: 520, wave: "triangle", bass: false },
  town: { chords: [[220, 261.6, 329.6], [174.6, 220, 349.2], [261.6, 329.6, 392], [196, 246.9, 392]], tempo: 430, wave: "triangle", bass: true },
  forest: { chords: [[196, 246.9, 293.7], [164.8, 196, 261.6], [220, 261.6, 329.6], [146.8, 220, 293.7]], tempo: 560, wave: "sine", bass: false },
  shrine: { chords: [[146.8, 174.6, 220], [138.6, 164.8, 207.7], [130.8, 164.8, 196], [123.5, 146.8, 185]], tempo: 680, wave: "sine", bass: true },
  battle: { chords: [[146.8, 220, 293.7], [146.8, 220, 349.2], [116.5, 174.6, 233.1], [130.8, 196, 261.6]], tempo: 240, wave: "sawtooth", bass: true },
  boss: { chords: [[110, 164.8, 220], [103.8, 155.6, 207.7], [98, 146.8, 196], [116.5, 174.6, 233.1]], tempo: 210, wave: "sawtooth", bass: true },
  victory: { chords: [[261.6, 329.6, 392], [329.6, 392, 523.3], [392, 493.9, 587.3], [523.3, 659.3, 784]], tempo: 300, wave: "triangle", bass: true },
};

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private timer: number | null = null;
  private step = 0;
  mood: Mood = "none";
  volume = 0.7;
  muted = false;

  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") void this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.34;
    this.musicGain.connect(this.master);
  }
  setVolume(v: number) {
    this.volume = v;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : v, this.ctx.currentTime, 0.05);
  }
  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.05);
  }
  setMood(mood: Mood) {
    if (mood === this.mood) return;
    this.mood = mood;
    this.step = 0;
    if (this.timer !== null) { window.clearInterval(this.timer); this.timer = null; }
    if (mood === "none" || !this.ctx) return;
    const prog = PROGRESSIONS[mood];
    if (!prog) return;
    const tick = () => this.playStep(prog);
    tick();
    this.timer = window.setInterval(tick, prog.tempo);
  }
  private tone(freq: number, dur: number, type: OscillatorType, gain: number, dest?: GainNode, slideTo?: number) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(dest ?? this.master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  private noise(dur: number, gain: number, freq: number) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t);
  }
  private playStep(prog: { chords: number[][]; tempo: number; wave: OscillatorType; bass: boolean }) {
    if (!this.ctx || !this.musicGain || this.muted) { this.step++; return; }
    const bar = Math.floor(this.step / 8) % prog.chords.length;
    const chord = prog.chords[bar]!;
    const pos = this.step % 8;
    const dur = prog.tempo / 1000;
    if (pos === 0) {
      for (const f of chord) this.tone(f, dur * 8, "sine", 0.05, this.musicGain);
      if (prog.bass) this.tone(chord[0]! / 2, dur * 4, "triangle", 0.16, this.musicGain);
    }
    if (pos === 4 && prog.bass) this.tone(chord[0]! / 2, dur * 3, "triangle", 0.12, this.musicGain);
    // arpeggio melody, pentatonic-ish over chord tones + octave
    const seq = [0, 1, 2, 1, 2, 1, 0, 2];
    const idx = seq[pos]!;
    const note = chord[idx]! * (pos >= 4 ? 2 : 1);
    const isBattle = this.mood === "battle" || this.mood === "boss";
    this.tone(note, dur * (isBattle ? 1.1 : 1.9), prog.wave, isBattle ? 0.045 : 0.075, this.musicGain);
    if (isBattle && pos % 2 === 0) this.noise(0.05, 0.05, 6000);
    this.step++;
  }
  sfx(name: string) {
    this.ensure();
    if (!this.ctx || this.muted) return;
    switch (name) {
      case "select": this.tone(660, 0.08, "triangle", 0.08); break;
      case "confirm": this.tone(523, 0.1, "triangle", 0.1); setTimeout(() => this.tone(784, 0.14, "triangle", 0.1), 60); break;
      case "cancel": this.tone(392, 0.12, "triangle", 0.08, undefined, 262); break;
      case "hit": this.noise(0.12, 0.22, 900); this.tone(160, 0.12, "square", 0.08, undefined, 70); break;
      case "crit": this.noise(0.2, 0.3, 1400); this.tone(880, 0.18, "square", 0.08, undefined, 220); break;
      case "break": this.tone(1175, 0.3, "triangle", 0.14, undefined, 587); this.noise(0.25, 0.2, 3000); break;
      case "heal": [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, "sine", 0.1), i * 80)); break;
      case "coin": this.tone(988, 0.08, "square", 0.06); setTimeout(() => this.tone(1319, 0.16, "square", 0.06), 70); break;
      case "levelup": [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, "triangle", 0.12), i * 110)); break;
      case "hurt": this.tone(220, 0.15, "sawtooth", 0.08, undefined, 110); break;
      case "magic": this.tone(440, 0.35, "sine", 0.1, undefined, 1320); break;
      case "door": this.tone(196, 0.2, "triangle", 0.1, undefined, 147); break;
      case "chest": [392, 523, 659].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, "triangle", 0.11), i * 90)); break;
      case "flee": this.noise(0.3, 0.14, 500); break;
      case "quest": [587, 880].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, "triangle", 0.12), i * 130)); break;
      case "talk": this.tone(740, 0.05, "sine", 0.04); break;
    }
  }
}

export const audio = new AudioEngine();
