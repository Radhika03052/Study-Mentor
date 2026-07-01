/* ==================== WEB AUDIO SYNTHESIZER ==================== */
import State from './state.js';

class AudioSynthesizer {
  constructor() {
    this.ctx = null;
  }

  // Initialize audio context on first user interaction (browser policy)
  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  // Get current volume from State (0 to 1)
  getVolume() {
    const settings = State.getSettings();
    const vol = settings ? settings.alarmVolume : 50;
    return (vol / 100) * 0.5; // Scale down so it doesn't blast the user
  }

  // Play metronome ticking sound
  playTick() {
    try {
      this.init();
      const vol = this.getVolume();
      if (vol <= 0) return;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(800, this.ctx.currentTime); // High pitch tick
      
      gain.gain.setValueAtTime(vol * 0.1, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.04); // decay quickly
      
      osc.start();
      osc.stop(this.ctx.currentTime + 0.05);
    } catch (e) {
      console.warn("Failed to play audio tick:", e);
    }
  }

  // Play Pomodoro completed chime
  playChime() {
    try {
      this.init();
      const vol = this.getVolume();
      if (vol <= 0) return;

      // Note sequence C5 (523.25 Hz) then E5 (659.25 Hz) then G5 (783.99 Hz)
      const notes = [523.25, 659.25, 783.99];
      const now = this.ctx.currentTime;
      
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.15);
        
        const noteStart = now + idx * 0.15;
        gain.gain.setValueAtTime(0, now);
        gain.gain.setValueAtTime(vol * 0.6, noteStart);
        gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.4);
        
        osc.start(noteStart);
        osc.stop(noteStart + 0.45);
      });
    } catch (e) {
      console.warn("Failed to play chime:", e);
    }
  }

  // Play Quiz Alarm reminder
  playAlarm() {
    try {
      this.init();
      const vol = this.getVolume();
      if (vol <= 0) return;

      const now = this.ctx.currentTime;
      const pulseDuration = 0.15;
      const gap = 0.2;
      const pitches = [587.33, 440.00, 587.33, 440.00]; // D5, A4, D5, A4

      pitches.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + idx * gap);
        
        // simple lowpass filter to make sawtooth less harsh
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1200;
        
        osc.disconnect(gain);
        osc.connect(filter);
        filter.connect(gain);
        
        const noteStart = now + idx * gap;
        gain.gain.setValueAtTime(0, now);
        gain.gain.setValueAtTime(vol * 0.4, noteStart);
        gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + pulseDuration);
        
        osc.start(noteStart);
        osc.stop(noteStart + pulseDuration + 0.05);
      });
    } catch (e) {
      console.warn("Failed to play alarm sound:", e);
    }
  }

  // Play Correct answer ding
  playCorrect() {
    try {
      this.init();
      const vol = this.getVolume();
      if (vol <= 0) return;

      const now = this.ctx.currentTime;
      const notes = [523.25, 783.99]; // C5, G5
      
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.1);
        
        const noteStart = now + idx * 0.1;
        gain.gain.setValueAtTime(0, now);
        gain.gain.setValueAtTime(vol * 0.5, noteStart);
        gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.3);
        
        osc.start(noteStart);
        osc.stop(noteStart + 0.35);
      });
    } catch (e) {
      console.warn("Failed to play correct ding:", e);
    }
  }

  // Play Incorrect buzz
  playIncorrect() {
    try {
      this.init();
      const vol = this.getVolume();
      if (vol <= 0) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(120, now); // Low buzz
      osc.frequency.linearRampToValueAtTime(80, now + 0.25);
      
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 400;
      
      osc.disconnect(gain);
      osc.connect(filter);
      filter.connect(gain);
      
      gain.gain.setValueAtTime(vol * 0.6, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      
      osc.start();
      osc.stop(now + 0.3);
    } catch (e) {
      console.warn("Failed to play incorrect buzz:", e);
    }
  }
}

export const Audio = new AudioSynthesizer();
export default Audio;
