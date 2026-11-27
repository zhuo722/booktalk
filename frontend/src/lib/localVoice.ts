/**
 * The browser's own voice, for answers the server could not voice.
 *
 * The server streams PCM it synthesized; when its speech provider fails (out
 * of credit, down) it says so once per turn with an SSE `voice` event, and
 * the answer is read aloud here instead with `speechSynthesis`. Lower
 * fidelity, no streaming, but the product still talks.
 *
 * Utterances are queued one sentence at a time: Chrome silently stops a
 * single long utterance after roughly fifteen seconds.
 */

const CJK = /[㐀-鿿豈-﫿]/;

function synth(): SpeechSynthesis | null {
  return typeof window !== "undefined" && "speechSynthesis" in window
    ? window.speechSynthesis
    : null;
}

export function localVoiceSupported(): boolean {
  return synth() !== null;
}

/** Split for speaking: on sentence ends in either script, keeping the mark. */
export function speakableSentences(text: string): string[] {
  return (text.match(/[^。！？!?.;；\n]+[。！？!?.;；]*/g) ?? [])
    .map((s) => s.trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s));
}

export function languageOf(text: string): "zh-CN" | "en-US" {
  const letters = text.replace(/[\s\p{P}\p{N}]/gu, "");
  const cjk = [...letters].filter((c) => CJK.test(c)).length;
  return cjk > letters.length * 0.3 ? "zh-CN" : "en-US";
}

function voiceFor(lang: string): SpeechSynthesisVoice | null {
  const voices = synth()?.getVoices() ?? [];
  const base = lang.slice(0, 2);
  return (
    voices.find((v) => v.lang === lang && v.localService) ??
    voices.find((v) => v.lang === lang) ??
    voices.find((v) => v.lang.startsWith(base)) ??
    null
  );
}

/**
 * Unlock speech inside a user gesture. Safari refuses to speak later from a
 * stream callback unless something was spoken (even nothing) in the gesture.
 */
export function primeLocalVoice(): void {
  const s = synth();
  if (!s) return;
  try {
    const u = new SpeechSynthesisUtterance("");
    u.volume = 0;
    s.speak(u);
  } catch {
    /* priming is best effort */
  }
}

export function stopLocalVoice(): void {
  synth()?.cancel();
}

/** Read `text` aloud; `onEnd` fires once, when it finishes or is stopped. */
export function speakLocally(text: string, onEnd: () => void): void {
  const s = synth();
  const sentences = speakableSentences(text);
  if (!s || sentences.length === 0) {
    onEnd();
    return;
  }
  s.cancel();
  const lang = languageOf(text);
  const voice = voiceFor(lang);
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    onEnd();
  };
  sentences.forEach((sentence, i) => {
    const u = new SpeechSynthesisUtterance(sentence);
    u.lang = lang;
    if (voice) u.voice = voice;
    u.rate = lang === "zh-CN" ? 1.05 : 1.02;
    if (i === sentences.length - 1) u.onend = end;
    u.onerror = end;
    s.speak(u);
  });
}
