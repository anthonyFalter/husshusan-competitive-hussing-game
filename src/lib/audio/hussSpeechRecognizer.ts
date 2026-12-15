"use client";

interface BrowserSpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: {
    readonly transcript: string;
  };
}

interface BrowserSpeechRecognitionEvent {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  readonly error: string;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

export class HussSpeechRecognizer {
  private recognition: BrowserSpeechRecognition | null = null;
  private active = false;
  private hussValidUntilMs = 0;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly onError?: (message: string) => void,
    private readonly onNetworkError?: () => void,
    private readonly matchWindowMs = 2500
  ) {}

  static isSupported(): boolean {
    if (typeof window === "undefined") return false;
    const recognitionWindow = window as SpeechRecognitionWindow;
    return Boolean(
      recognitionWindow.SpeechRecognition || recognitionWindow.webkitSpeechRecognition
    );
  }

  start(): void {
    if (this.active || typeof window === "undefined") return;

    const recognitionWindow = window as SpeechRecognitionWindow;
    const Recognition =
      recognitionWindow.SpeechRecognition ?? recognitionWindow.webkitSpeechRecognition;
    if (!Recognition) {
      this.onError?.(
        "Speech recognition is unavailable in this browser. Use a browser that supports the Web Speech API."
      );
      return;
    }

    this.recognition = new Recognition();
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.lang = "en-US";
    this.recognition.maxAlternatives = 1;
    this.recognition.onresult = (event) => {
      for (let index = event.resultIndex; index < event.results.length; index++) {
        const result = event.results[index];
        if (result.length === 0) continue;

        const phrase = result[0].transcript
          .trim()
          .toLowerCase()
          .replace(/[^a-z\s]/g, "")
          .replace(/\s+/g, " ");

        if (phrase.split(" ").some(isHussVariant)) {
          this.hussValidUntilMs = performance.now() + this.matchWindowMs;
        }
      }

      function isHussVariant(word: string): boolean {
        const accepted = ["huss", "hass", "hush", "hus", "huhs", "huz", "hash"];
        return accepted.some((candidate) => editDistance(word, candidate) <= 1);
      }

      function editDistance(left: string, right: string): number {
        const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
        for (let leftIndex = 1; leftIndex <= left.length; leftIndex++) {
          const current = [leftIndex];
          for (let rightIndex = 1; rightIndex <= right.length; rightIndex++) {
            current[rightIndex] = Math.min(
              current[rightIndex - 1] + 1,
              previous[rightIndex] + 1,
              previous[rightIndex - 1] +
                (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1)
            );
          }
          previous.splice(0, previous.length, ...current);
        }
        return previous[right.length];
      }
    };
    this.recognition.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") return;

      if (event.error === "not-allowed" || event.error === "audio-capture") {
        this.active = false;
        this.onError?.(
          event.error === "not-allowed"
            ? "Microphone speech recognition permission was denied."
            : "No microphone was available for speech recognition."
        );
        return;
      }

      if (event.error === "network") {
        this.onNetworkError?.();
        this.onError?.(
          "Speech recognition is temporarily unavailable. The app will retry automatically."
        );
        return;
      }

      this.onError?.(
        `Speech recognition error (${event.error}). Say "huss huss" and the app will retry automatically.`
      );
    };
    this.recognition.onend = () => {
      if (!this.active) return;
      this.restartTimer = setTimeout(() => {
        if (!this.active) return;
        try {
          this.recognition?.start();
        } catch {
          this.active = false;
          this.onError?.("Speech recognition could not restart.");
        }
      }, 250);
    };

    this.active = true;
    try {
      this.recognition.start();
    } catch {
      this.active = false;
      this.onError?.("Speech recognition could not start.");
    }
  }

  consumeHussSignal(nowMs: number = performance.now()): number {
    if (nowMs > this.hussValidUntilMs) return 0;
    return 1;
  }

  markHussDetected(nowMs: number = performance.now()): void {
    this.hussValidUntilMs = nowMs + this.matchWindowMs;
  }

  stop(): void {
    this.active = false;
    this.hussValidUntilMs = 0;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    this.recognition?.stop();
    this.recognition = null;
  }
}
