"use client";

import type { AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";

const SAMPLE_RATE = 16_000;
const CHUNK_DURATION_MS = 100;
const SPEECH_ENERGY_THRESHOLD = 0.0025;

export interface HussLocalRecognizerOptions {
  onPhraseDetected: () => void;
  onTranscript?: (text: string) => void;
  onStatusChange?: (status: "loading" | "ready" | "error") => void;
  onError?: (message: string) => void;
}

export class HussLocalRecognizer {
  private recorder: MediaRecorder | null = null;
  private transcriberPromise: Promise<AutomaticSpeechRecognitionPipeline> | null = null;
  private active = false;
  private processing = false;

  constructor(
    private readonly stream: MediaStream,
    private readonly options: HussLocalRecognizerOptions
  ) {}

  async start(): Promise<void> {
    if (this.active) return;
    if (!("MediaRecorder" in window)) {
      this.options.onError?.("Local voice recognition is unavailable in this browser.");
      this.options.onStatusChange?.("error");
      return;
    }

    this.active = true;
    this.options.onStatusChange?.("loading");

    try {
      this.transcriberPromise = this.createTranscriber();
      await this.transcriberPromise;
      this.options.onStatusChange?.("ready");
      this.startRecorder();
    } catch {
      this.active = false;
      this.options.onStatusChange?.("error");
      this.options.onError?.(
        "The local voice model could not load. Check your connection and reload the room."
      );
    }
  }

  stop(): void {
    this.active = false;
    if (this.recorder?.state !== "inactive") {
      this.recorder?.stop();
    }
    this.recorder = null;
  }

  private async createTranscriber(): Promise<AutomaticSpeechRecognitionPipeline> {
    const { pipeline } = await import("@huggingface/transformers");
    return pipeline("automatic-speech-recognition", "Xenova/whisper-tiny.en", {
      dtype: "q8",
    });
  }

  private startRecorder(): void {
    if (!this.active) return;

    const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : "";
    this.recorder = new MediaRecorder(this.stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];

    this.recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
      if (this.recorder?.state === "recording") {
        this.recorder.stop();
      }
    };
    this.recorder.onstop = () => {
      if (!this.active) return;
      void this.processChunk(new Blob(chunks, { type: this.recorder?.mimeType }));
    };
    this.recorder.start(CHUNK_DURATION_MS);
  }

  private async processChunk(blob: Blob): Promise<void> {
    if (this.processing || !this.active) {
      this.startRecorder();
      return;
    }

    this.processing = true;
    try {
      const samples = await decodeToMonoSamples(blob);
      if (hasSpeechEnergy(samples)) {
        const transcriber = await this.transcriberPromise;
        if (!transcriber) return;
        const result = await transcriber(samples, {
          language: "english",
          task: "transcribe",
          temperature: 0,
          initial_prompt: "huss huss huss",
        });
        this.options.onTranscript?.(result.text);
        if (containsHussWord(result.text)) {
          this.options.onPhraseDetected();
        }
      }
    } catch {
      this.options.onError?.(
        "Local voice recognition stopped unexpectedly. Reload the room to retry."
      );
      this.active = false;
      this.options.onStatusChange?.("error");
      return;
    } finally {
      this.processing = false;
    }

    if (this.active) this.startRecorder();
  }
}

async function decodeToMonoSamples(blob: Blob): Promise<Float32Array> {
  const context = new AudioContext();
  try {
    const buffer = await context.decodeAudioData(await blob.arrayBuffer());
    const channelCount = buffer.numberOfChannels;
    const source = new Float32Array(buffer.length);
    for (let channel = 0; channel < channelCount; channel++) {
      const channelData = buffer.getChannelData(channel);
      for (let index = 0; index < channelData.length; index++) {
        source[index] += channelData[index] / channelCount;
      }
    }

    if (buffer.sampleRate === SAMPLE_RATE) return source;

    const outputLength = Math.round((source.length * SAMPLE_RATE) / buffer.sampleRate);
    const resampled = new Float32Array(outputLength);
    const ratio = source.length / outputLength;
    for (let index = 0; index < outputLength; index++) {
      const sourceIndex = index * ratio;
      const lower = Math.floor(sourceIndex);
      const upper = Math.min(source.length - 1, lower + 1);
      const fraction = sourceIndex - lower;
      resampled[index] =
        source[lower] * (1 - fraction) + source[upper] * fraction;
    }
    return resampled;
  } finally {
    await context.close();
  }
}

function hasSpeechEnergy(samples: Float32Array): boolean {
  if (samples.length === 0) return false;
  let sumSquares = 0;
  for (const sample of samples) sumSquares += sample * sample;
  return Math.sqrt(sumSquares / samples.length) > SPEECH_ENERGY_THRESHOLD;
}

function containsHussWord(text: string): boolean {
  const phrase = text
    .trim()
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .replace(/\s+/g, " ");
  return phrase.split(" ").some(isHussVariant);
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
