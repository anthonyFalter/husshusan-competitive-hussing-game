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

  constructor(
    private readonly onError?: (message: string) => void,
    private readonly matchWindowMs = 1200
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
    this.recognition.interimResults = false;
    this.recognition.lang = "en-US";
    this.recognition.maxAlternatives = 1;
    this.recognition.onresult = (event) => {
      for (let index = event.resultIndex; index < event.results.length; index++) {
        const result = event.results[index];
        if (!result.isFinal || result.length === 0) continue;

        const phrase = result[0].transcript
          .trim()
          .toLowerCase()
          .replace(/[^a-z\s]/g, "")
          .replace(/\s+/g, " ");

        if (/^huss(?: huss)*$/.test(phrase)) {
          this.hussValidUntilMs = performance.now() + this.matchWindowMs;
        }
      }
    };
    this.recognition.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      this.onError?.(
        event.error === "not-allowed"
          ? "Microphone speech recognition permission was denied."
          : "Speech recognition stopped. Only the word \"huss\" can score."
      );
    };
    this.recognition.onend = () => {
      if (!this.active) return;
      try {
        this.recognition?.start();
      } catch {
        this.active = false;
        this.onError?.("Speech recognition could not restart.");
      }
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
    if (!this.active || nowMs > this.hussValidUntilMs) return 0;
    return 1;
  }

  stop(): void {
    this.active = false;
    this.hussValidUntilMs = 0;
    this.recognition?.stop();
    this.recognition = null;
  }
}
