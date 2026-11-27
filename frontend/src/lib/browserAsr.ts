/**
 * The browser's own speech recognition, for when the server's transcription
 * is unavailable (provider out of credit, down). Push-to-talk shape: start on
 * the first press, `stop()` on the second resolves with what was heard.
 *
 * Chrome and Edge send the audio to their vendor's service; Safari runs it on
 * device. Firefox has none, and `browserAsrSupported()` says so.
 */

interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionCtor = new () => Recognition;

function ctor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function browserAsrSupported(): boolean {
  return ctor() !== null;
}

export interface BrowserTake {
  /** Stop listening; resolves with the transcript (possibly empty). */
  stop(): Promise<string>;
  cancel(): void;
}

export function startBrowserAsr(lang: string): BrowserTake {
  const Ctor = ctor();
  if (!Ctor) throw new Error("Speech recognition is not available in this browser.");
  const rec = new Ctor();
  rec.lang = lang;
  rec.continuous = true;
  rec.interimResults = true;

  const finals: string[] = [];
  let interim = "";
  let failure: string | null = null;
  let ended = false;
  const waiters: (() => void)[] = [];

  rec.onresult = (e) => {
    interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finals.push(r[0].transcript);
      else interim += r[0].transcript;
    }
  };
  rec.onerror = (e) => {
    if (e.error !== "no-speech" && e.error !== "aborted") failure = e.error;
  };
  rec.onend = () => {
    ended = true;
    waiters.splice(0).forEach((w) => w());
  };
  rec.start();

  return {
    stop() {
      return new Promise((resolve, reject) => {
        const settle = () => {
          if (failure === "not-allowed" || failure === "service-not-allowed") {
            reject(new Error("The browser blocked speech recognition for this site."));
            return;
          }
          if (failure === "network") {
            reject(new Error("The browser's speech service couldn't be reached."));
            return;
          }
          resolve((finals.join("") + interim).trim());
        };
        if (ended) return settle();
        waiters.push(settle);
        // Some engines never fire `end` after a stop with no speech.
        window.setTimeout(() => {
          if (!ended) {
            ended = true;
            waiters.splice(0).forEach((w) => w());
          }
        }, 2500);
        rec.stop();
      });
    },
    cancel() {
      ended = true;
      rec.onresult = rec.onerror = rec.onend = null;
      rec.abort();
    },
  };
}
