/**
 * Web Speech API 한국어(ko-KR) 음성 안내
 */

let voice: SpeechSynthesisVoice | null = null;

function pickVoice() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices();
  const ko = voices.filter((v) => v.lang?.toLowerCase().startsWith('ko'));
  // 자연스러운 음성 우선 (Google, Yuna, SunHi 등)
  voice =
    ko.find((v) => /google|yuna|sunhi|heami|natural|online/i.test(v.name)) ?? ko[0] ?? null;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  pickVoice();
  window.speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function speak(text: string, opts?: { rate?: number; onEnd?: () => void }) {
  if (!ttsSupported()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  // 이모지·기호는 읽지 않도록 제거
  const clean = text.replace(/[\p{Extended_Pictographic}☀-➿]/gu, '').replace(/[!]{2,}/g, '!');
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = 'ko-KR';
  if (!voice) pickVoice();
  if (voice) u.voice = voice;
  u.rate = opts?.rate ?? 0.95;
  u.pitch = 1.08;
  u.volume = 1;
  if (opts?.onEnd) u.onend = opts.onEnd;
  // 일부 브라우저(크롬)의 cancel 직후 speak 무시 버그 회피
  setTimeout(() => synth.speak(u), 40);
}

export function stopSpeaking() {
  if (ttsSupported()) window.speechSynthesis.cancel();
}
