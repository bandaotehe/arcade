const SOUND_FILES: Record<string, string> = {
  deal: '/sounds/deal.mp3',
  chip: '/sounds/chip.mp3',
  fold: '/sounds/fold.mp3',
  check: '/sounds/check.mp3',
  win: '/sounds/win.mp3',
  flip: '/sounds/flip.mp3',
  look: '/sounds/look.mp3',
  compare: '/sounds/compare.mp3',
  allin: '/sounds/allin.mp3',
  click: '/sounds/click.mp3',
  bgm: '/sounds/bgm.mp3',
};

let ctx: AudioContext | null = null;
let sfxGain: GainNode | null = null;
let buffers: Map<string, AudioBuffer> = new Map();
let bgmAudio: HTMLAudioElement | null = null;
let _muted = localStorage.getItem('sound_muted') === '1';
let _bgmMuted = localStorage.getItem('bgm_muted') === '1';
let _sfxVolume = Number(localStorage.getItem('sfx_volume') ?? 0.7);
let _bgmVolume = Number(localStorage.getItem('bgm_volume') ?? 0.3);
let loaded = false;

function getCtx(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    sfxGain = ctx.createGain();
    sfxGain.gain.value = _muted ? 0 : _sfxVolume;
    sfxGain.connect(ctx.destination);
  }
  return ctx;
}

export async function loadSounds(): Promise<void> {
  if (loaded) return;
  const audioCtx = getCtx();
  const entries = Object.entries(SOUND_FILES).filter(([key]) => key !== 'bgm');

  await Promise.all(
    entries.map(async ([key, url]) => {
      try {
        const resp = await fetch(url);
        if (!resp.ok) return;
        const arrayBuf = await resp.arrayBuffer();
        const audioBuf = await audioCtx.decodeAudioData(arrayBuf);
        buffers.set(key, audioBuf);
      } catch {
        // sound file missing — skip silently
      }
    }),
  );
  loaded = true;
}

export function play(name: string): void {
  if (_muted) return;
  const buffer = buffers.get(name);
  if (!buffer) return;
  const audioCtx = getCtx();
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  src.connect(sfxGain!);
  src.start();
}

// --- SFX ---
export function isMuted(): boolean {
  return _muted;
}

export function setMuted(muted: boolean): void {
  _muted = muted;
  localStorage.setItem('sound_muted', muted ? '1' : '0');
  if (sfxGain) sfxGain.gain.value = muted ? 0 : _sfxVolume;
  if (bgmAudio) {
    if (muted) bgmAudio.pause();
    else bgmAudio.play().catch(() => {});
  }
}

export function getSFXVolume(): number {
  return _sfxVolume;
}

export function setSFXVolume(vol: number): void {
  _sfxVolume = Math.max(0, Math.min(1, vol));
  localStorage.setItem('sfx_volume', String(_sfxVolume));
  if (sfxGain && !_muted) sfxGain.gain.value = _sfxVolume;
}

// --- BGM ---
export function isBGMMuted(): boolean {
  return _bgmMuted;
}

export function setBGMMuted(muted: boolean): void {
  _bgmMuted = muted;
  localStorage.setItem('bgm_muted', muted ? '1' : '0');
  if (bgmAudio) {
    if (muted || _muted) bgmAudio.pause();
    else bgmAudio.play().catch(() => {});
  }
}

export function getBGMVolume(): number {
  return _bgmVolume;
}

export function setBGMVolume(vol: number): void {
  _bgmVolume = Math.max(0, Math.min(1, vol));
  localStorage.setItem('bgm_volume', String(_bgmVolume));
  if (bgmAudio) bgmAudio.volume = _bgmVolume;
}

export function startBGM(): void {
  if (bgmAudio) return;
  bgmAudio = new Audio(SOUND_FILES.bgm);
  bgmAudio.loop = true;
  bgmAudio.volume = _bgmVolume;
  if (!_muted && !_bgmMuted) bgmAudio.play().catch(() => {});
}

export function stopBGM(): void {
  if (bgmAudio) {
    bgmAudio.pause();
    bgmAudio.currentTime = 0;
    bgmAudio = null;
  }
}
