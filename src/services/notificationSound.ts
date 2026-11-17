let audioContext: AudioContext | null = null;
let soundArmed = false;

function armSound() {
  if (soundArmed || typeof window === 'undefined' || !('AudioContext' in window)) return;
  soundArmed = true;
  window.removeEventListener('pointerdown', armSound);
  window.removeEventListener('keydown', armSound);
  try {
    audioContext = new window.AudioContext();
    void audioContext.resume().catch(() => undefined);
  } catch {
    audioContext = null;
  }
}

/** Unlock browser audio on the user's first interaction so future alerts can play. */
export function prepareNotificationSound() {
  if (typeof window === 'undefined' || soundArmed) return;
  window.addEventListener('pointerdown', armSound, { once: true });
  window.addEventListener('keydown', armSound, { once: true });
}

/** Play a short, quiet two-note chime for a newly received notification or alert. */
export function playNotificationSound() {
  if (!audioContext) return;
  if (audioContext.state !== 'running') {
    void audioContext.resume().then(() => {
      if (audioContext?.state === 'running') playNotificationSound();
    }).catch(() => undefined);
    return;
  }

  const start = audioContext.currentTime;
  [740, 988].forEach((frequency, index) => {
    const oscillator = audioContext!.createOscillator();
    const gain = audioContext!.createGain();
    const noteStart = start + index * 0.12;
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, noteStart);
    gain.gain.exponentialRampToValueAtTime(0.12, noteStart + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.22);
    oscillator.connect(gain);
    gain.connect(audioContext!.destination);
    oscillator.start(noteStart);
    oscillator.stop(noteStart + 0.23);
  });
}
