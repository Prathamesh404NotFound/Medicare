import type { LanguageCode } from '../types';

export function playReminderTone(
  tone: 'gentle_chime' | 'soft_bell' | 'clinical_pulse' = 'gentle_chime',
): boolean {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const freqs =
      tone === 'soft_bell'
        ? [523.25, 659.25]
        : tone === 'clinical_pulse'
          ? [587.33, 587.33]
          : [440, 554.37, 659.25];

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = tone === 'clinical_pulse' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.38);
    });
    return true;
  } catch {
    return false;
  }
}

export function buildVoiceReminderText(
  medicineName: string,
  dosageSummary: string,
  language: LanguageCode,
): string {
  if (language === 'hi') {
    return `यह आपकी दवा ${medicineName}, ${dosageSummary} लेने का समय है।`;
  }
  if (language === 'mr') {
    return `तुमचे औषध ${medicineName}, ${dosageSummary} घेण्याची वेळ झाली आहे.`;
  }
  return `It's time to take your ${medicineName}, ${dosageSummary}.`;
}

export function speakReminderText(text: string, language: LanguageCode): boolean {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return false;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === 'hi' ? 'hi-IN' : language === 'mr' ? 'mr-IN' : 'en-US';
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
