/* ==========================================================
   Loop Quest — sound engine (Tone.js, with safe fallbacks)
   Music is ON by default; browsers only allow it after the
   first tap, so we start on the Start button.
   ========================================================== */
(function () {
  'use strict';
  const PENTA = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6', 'A6'];
  const LOOP_SCALE = ['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6', 'A6', 'C7'];
  const S = { ready: false, musicOn: true, sfxOn: true, voiceOn: true, vol: 0.7 };
  let kalimba, marimba, rhodes, thud, kick, hat, pad, master, grooveLoop, chordLoop, reverb;

  try {
    const saved = JSON.parse(localStorage.getItem('loopquest-audio') || '{}');
    Object.assign(S, saved);
  } catch (e) { /* ignore */ }
  function save() { localStorage.setItem('loopquest-audio', JSON.stringify({ musicOn: S.musicOn, sfxOn: S.sfxOn, voiceOn: S.voiceOn, vol: S.vol })); }

  let initP = null;
  function init() { if (!initP) initP = doInit().finally(() => { if (!S.ready) initP = null; }); return initP; }
  async function doInit() {
    if (S.ready || !window.Tone) return;
    try {
      await Tone.start();
      master = new Tone.Volume(volToDb(S.vol)).toDestination();
      reverb = new Tone.Reverb({ decay: 3.5, wet: 0.3 }).connect(master);
      kalimba = new Tone.PolySynth(Tone.FMSynth, { harmonicity: 3.01, modulationIndex: 6, oscillator: { type: 'sine' }, envelope: { attack: 0.001, decay: 0.6, sustain: 0, release: 0.8 }, modulation: { type: 'square' }, modulationEnvelope: { attack: 0.002, decay: 0.15, sustain: 0, release: 0.1 }, volume: -14 }).connect(reverb);
      marimba = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 0.002, decay: 0.35, sustain: 0, release: 0.3 }, volume: -10 }).connect(reverb);
      rhodes = new Tone.PolySynth(Tone.FMSynth, { harmonicity: 2, modulationIndex: 1.5, envelope: { attack: 0.01, decay: 1.4, sustain: 0.25, release: 1.6 }, volume: -16 }).connect(reverb);
      thud = new Tone.MembraneSynth({ pitchDecay: 0.04, octaves: 2, envelope: { attack: 0.001, decay: 0.25, sustain: 0 }, volume: -14 }).connect(master);
      // groove (low and calm)
      kick = new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 4, envelope: { attack: 0.001, decay: 0.4, sustain: 0 }, volume: -24 }).connect(master);
      hat = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.001, decay: 0.05, sustain: 0 }, volume: -36 }).connect(master);
      pad = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'fatsawtooth', count: 3, spread: 30 }, envelope: { attack: 1.2, decay: 0.5, sustain: 0.6, release: 2.5 }, volume: -32 });
      const lp = new Tone.Filter(900, 'lowpass').connect(reverb); pad.connect(lp);
      Tone.Transport.bpm.value = 84;
      grooveLoop = new Tone.Loop((t) => {
        kick.triggerAttackRelease('C1', '8n', t);
        hat.triggerAttackRelease('16n', t + Tone.Time('8n').toSeconds());
      }, '2n');
      const chords = [['F3', 'A3', 'C4', 'E4'], ['A3', 'C4', 'E4', 'G4'], ['D3', 'F3', 'A3', 'C4', 'E4'], ['C3', 'E3', 'G3', 'B3', 'D4']];
      let ci = 0;
      chordLoop = new Tone.Loop((t) => { pad.triggerAttackRelease(chords[ci++ % chords.length], '1m', t); }, '1m');
      S.ready = true;
      if (S.musicOn) startMusic();
    } catch (e) { console.warn('Audio unavailable', e); }
  }
  function volToDb(v) { return v <= 0.01 ? -Infinity : 20 * Math.log10(v); }
  function startMusic() {
    if (!S.ready) return;
    grooveLoop.start(0); chordLoop.start(0);
    if (Tone.Transport.state !== 'started') Tone.Transport.start();
    document.body.classList.add('music-on');
  }
  function stopMusic() {
    if (!S.ready) return;
    grooveLoop.stop(); chordLoop.stop(); Tone.Transport.stop();
    document.body.classList.remove('music-on');
  }
  function ok() { return S.ready && S.sfxOn; }

  const A = {
    state: S, init,
    toggleMusic() { S.musicOn = !S.musicOn; S.musicOn ? startMusic() : stopMusic(); save(); return S.musicOn; },
    toggleSfx() { S.sfxOn = !S.sfxOn; save(); return S.sfxOn; },
    toggleVoice() { S.voiceOn = !S.voiceOn; if (!S.voiceOn && window.speechSynthesis) speechSynthesis.cancel(); save(); return S.voiceOn; },
    setVolume(v) { S.vol = v; if (master) master.volume.rampTo(volToDb(v), 0.1); save(); },
    tap(i = 0) { if (ok()) marimba.triggerAttackRelease(PENTA[i % 5], '16n'); },
    pluck(note) { if (ok()) kalimba.triggerAttackRelease(note || 'E5', '8n'); },
    loopNote(value) { // math sonification: bigger value = higher pitch
      if (!ok()) return;
      const idx = Math.max(0, Math.min(LOOP_SCALE.length - 1, Math.round(Math.abs(value)) % LOOP_SCALE.length));
      kalimba.triggerAttackRelease(LOOP_SCALE[idx], '8n');
    },
    check(pass) { if (ok()) marimba.triggerAttackRelease(pass ? 'G5' : 'C4', '32n'); },
    streak(n) { // ascending pentatonic melody for consecutive wins
      if (!ok()) return;
      const now = Tone.now(); const len = Math.min(n, 6);
      for (let k = 0; k < len; k++) kalimba.triggerAttackRelease(PENTA[(n - len + k) % PENTA.length], '16n', now + k * 0.07);
      rhodes.triggerAttackRelease(['F4', 'A4', 'C5', 'E5'], '2n', now + len * 0.07);
    },
    soft() { if (ok()) thud.triggerAttackRelease('A1', '8n'); },
    whoosh() { if (ok()) marimba.triggerAttackRelease(['C5', 'G5'], '32n'); },
    fanfare() {
      if (!ok()) return; const now = Tone.now();
      ['C5', 'E5', 'G5', 'C6', 'E6'].forEach((n, k) => kalimba.triggerAttackRelease(n, '8n', now + k * 0.09));
      rhodes.triggerAttackRelease(['C4', 'E4', 'G4', 'B4', 'D5'], '1n', now + 0.45);
    },
    alarm() { if (!ok()) return; const now = Tone.now(); [0, 0.15, 0.3].forEach((d) => marimba.triggerAttackRelease(['C4', 'F#4'], '16n', now + d)); },
    chord(notes) { if (S.ready) rhodes.triggerAttackRelease(notes, '2n'); },
    note(n) { if (S.ready) kalimba.triggerAttackRelease(n, '8n'); }
  };

  // ---------- Voice coach (Web Speech API) ----------
  let voice = null;
  function pickVoice() {
    if (!window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices();
    voice = vs.find(v => /en-(IN|GB|US)/i.test(v.lang) && /female|samantha|google|zira|heera/i.test(v.name)) || vs.find(v => /^en/i.test(v.lang)) || null;
  }
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  // Make code symbols speakable, word by word (keeps 1 spoken chunk per shown word)
  A.speakWord = function (w) {
    return w.replace(/[*_#`]/g, '').replace(/^!=$/, 'not equal to').replace(/^<=$/, 'less than or equal to').replace(/^>=$/, 'greater than or equal to').replace(/^<$/, 'less than').replace(/^>$/, 'greater than').replace(/^==$/, 'equals').replace(/\/\//g, ' floor divide ');
  };
  A.say = function (text, onWord) {
    if (!S.voiceOn || !window.speechSynthesis || !text) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.split(/\s+/).map(A.speakWord).join(' '));
    if (voice) u.voice = voice;
    u.rate = 0.92; u.pitch = 1.08;
    if (onWord) u.onboundary = (e) => { if (e.name === 'word' || e.name === undefined) onWord(e.charIndex); };
    u.onend = () => onWord && onWord(-1);
    speechSynthesis.speak(u);
  };
  window.LoopAudio = A;
})();
