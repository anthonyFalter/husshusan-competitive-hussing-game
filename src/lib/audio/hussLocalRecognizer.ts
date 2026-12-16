"use client";

import type { AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";

const SAMPLE_RATE = 16_000;
const CHUNK_DURATION_MS = 1_000;
const WINDOW_SECONDS = 2;
const SPEECH_ENERGY_THRESHOLD = 0.0025;
const HUSS_SIGNAL_WINDOW_MS = 1_500;
const MODEL_ID = "onnx-community/whisper-tiny.en";
const HUSS_WORD_VARIANTS = new Set([
  "huss",
  "hass",
  "hush",
  "hus",
  "huhs",
  "huz",
]);
const REPEATED_HUSS_WORD_VARIANTS = new Set(["us", "uss"]);

export interface HussLocalRecognizerOptions {
  onPhraseDetected: () => void;
  onStatusChange?: (status: "loading" | "ready" | "error") => void;
  onError?: (message: string) => void;
}

export class HussLocalRecognizer {
  private recorder: MediaRecorder | null = null;
  private audioStream: MediaStream | null = null;
  private transcriberPromise: Promise<AutomaticSpeechRecognitionPipeline> | null = null;
  private active = false;
  private processing = false;
  private hussValidUntilMs = 0;
  private rollingSamples: Float32Array<ArrayBuffer> = new Float32Array(0);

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
    } catch (error) {
      this.active = false;
      this.transcriberPromise = null;
      this.options.onStatusChange?.("error");
      this.options.onError?.(
        error instanceof Error
          ? `The local voice model could not load: ${error.message}`
          : "The local voice model could not load. Check your connection and reload the room."
      );
      return;
    }

    if (!this.active) return;
    this.options.onStatusChange?.("ready");
    try {
      this.startRecorder();
    } catch (error) {
      this.active = false;
      this.options.onStatusChange?.("error");
      this.options.onError?.(
        error instanceof Error
          ? `Audio recording could not start: ${error.message}`
          : "Audio recording could not start."
      );
    }
  }

  stop(): void {
    this.active = false;
    this.hussValidUntilMs = 0;
    this.rollingSamples = new Float32Array(0);
    if (this.recorder?.state !== "inactive") {
      this.recorder?.stop();
    }
    this.recorder = null;
    this.audioStream = null;
  }

  private async createTranscriber(): Promise<AutomaticSpeechRecognitionPipeline> {
    const { env, pipeline } = await import("@huggingface/transformers");

    env.allowRemoteModels = true;
    env.useBrowserCache = true;
    env.useWasmCache = true;
    if (env.backends.onnx.wasm) {
      env.backends.onnx.wasm.numThreads = 1;
      env.backends.onnx.wasm.proxy = false;
    }

    return pipeline("automatic-speech-recognition", MODEL_ID, {
      dtype: "q8",
      device: "wasm",
    });
  }

  private startRecorder(): void {
    if (!this.active) return;

    const audioTracks = this.stream.getAudioTracks();
    if (audioTracks.length === 0 || audioTracks.every((track) => track.readyState !== "live")) {
      throw new Error("The microphone track is unavailable.");
    }

    this.audioStream = new MediaStream(audioTracks);
    const mimeType = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
      "audio/ogg;codecs=opus",
    ].find((candidate) => MediaRecorder.isTypeSupported(candidate));

    this.recorder = new MediaRecorder(
      this.audioStream,
      mimeType ? { mimeType, audioBitsPerSecond: 128_000 } : undefined
    );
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
    try {
      this.recorder.start(CHUNK_DURATION_MS);
    } catch (error) {
      this.recorder = null;
      this.audioStream = null;
      throw error;
    }
  }

  private async processChunk(blob: Blob): Promise<void> {
    if (this.processing || !this.active) {
      this.startRecorder();
      return;
    }

    this.processing = true;
    try {
      const samples = await decodeToMonoSamples(blob);
      this.rollingSamples = appendSamples(this.rollingSamples, samples, SAMPLE_RATE * WINDOW_SECONDS);
      if (hasSpeechEnergy(this.rollingSamples)) {
        const transcriber = await this.transcriberPromise;
        if (!transcriber) return;
        const result = await transcriber(this.rollingSamples, {
          temperature: 0,
          initial_prompt: "huss",
          max_new_tokens: 32,
          num_beams: 1,
        });
        if (!this.active) return;
        if (containsHussWord(result.text)) {
          this.hussValidUntilMs = performance.now() + HUSS_SIGNAL_WINDOW_MS;
          this.options.onPhraseDetected();
        }
      }
    } catch (error) {
      this.options.onError?.(
        error instanceof Error
          ? `Local voice recognition stopped: ${error.message}`
          : "Local voice recognition stopped unexpectedly. Reload the room to retry."
      );
      this.active = false;
      this.options.onStatusChange?.("error");
      return;
    } finally {
      this.processing = false;
    }

    if (this.active) this.startRecorder();
  }

  consumeHussSignal(nowMs: number = performance.now()): number {
    return this.active && nowMs <= this.hussValidUntilMs ? 1 : 0;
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

function appendSamples(
  previous: Float32Array<ArrayBuffer>,
  next: Float32Array,
  maximumLength: number
): Float32Array<ArrayBuffer> {
  const nextStart = Math.max(0, next.length - maximumLength);
  const nextLength = next.length - nextStart;
  const previousLength = Math.min(previous.length, maximumLength - nextLength);
  const previousStart = previous.length - previousLength;
  const result = new Float32Array(previousLength + nextLength);
  result.set(previous.subarray(previousStart), 0);
  result.set(next.subarray(nextStart), previousLength);
  return result;
}

export function containsHussWord(text: string): boolean {
  const phrase = text
    .trim()
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .replace(/\s+/g, " ");
  const words = phrase.split(" ").filter(Boolean);
  if (words.some((word) => HUSS_WORD_VARIANTS.has(word))) return true;

  return words.some(
    (word, index) =>
      index > 0 &&
      word === words[index - 1] &&
      REPEATED_HUSS_WORD_VARIANTS.has(word)
  );
}
