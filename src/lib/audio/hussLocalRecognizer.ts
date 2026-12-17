"use client";

import type { AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";

const SAMPLE_RATE = 16_000;
const WINDOW_SECONDS = 2;
const MIN_WINDOW_SECONDS = 0.8;
const MIN_SPEECH_RMS = 0.003;
const NOISE_MULTIPLIER = 2.5;
const NOISE_FLOOR_ALPHA = 0.05;
const SPEECH_HANGOVER_MS = 700;
const INFERENCE_INTERVAL_MS = 650;
const DETECTION_DEBOUNCE_MS = 750;
const HUSS_SIGNAL_WINDOW_MS = 1_500;
const MODEL_ID = "onnx-community/whisper-base";
const HUSS_WORD_VARIANTS = new Set([
  "huss",
  "hass",
  "hush",
  "hus",
  "huhs",
  "huz",
  "ass",
  "us",
  "as",
]);
const REPEATED_HUSS_WORD_VARIANTS = new Set(["us", "uss"]);
const AUDIO_WORKLET_SOURCE = `
class HussPcmProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(4096);
    this.offset = 0;
  }

  process(inputs) {
    const channels = inputs[0];
    if (!channels || channels.length === 0) return true;

    const frameCount = channels[0].length;
    for (let i = 0; i < frameCount; i++) {
      let sample = 0;
      for (let channel = 0; channel < channels.length; channel++) {
        sample += channels[channel][i] / channels.length;
      }
      this.buffer[this.offset++] = sample;

      if (this.offset === this.buffer.length) {
        this.port.postMessage(this.buffer, [this.buffer.buffer]);
        this.buffer = new Float32Array(4096);
        this.offset = 0;
      }
    }

    return true;
  }
}

registerProcessor("huss-pcm-capture", HussPcmProcessor);
`;

type SpeechDevice = "webgpu" | "wasm";

interface LoadedTranscriber {
  pipeline: AutomaticSpeechRecognitionPipeline;
  device: SpeechDevice;
}

export interface HussLocalRecognizerOptions {
  onPhraseDetected: () => void;
  onStatusChange?: (status: "loading" | "ready" | "error") => void;
  onError?: (message: string) => void;
}

export class HussLocalRecognizer {
  private audioContext: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private worklet: AudioWorkletNode | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;
  private silentGain: GainNode | null = null;
  private transcriberPromise: Promise<LoadedTranscriber> | null = null;
  private active = false;
  private processing = false;
  private noiseFloor = 0.001;
  private lastSpeechAtMs = 0;
  private lastInferenceAtMs = 0;
  private lastDetectionAtMs = 0;
  private hussValidUntilMs = 0;
  private rollingSamples: Float32Array<ArrayBuffer> = new Float32Array(0);

  constructor(
    private readonly stream: MediaStream,
    private readonly options: HussLocalRecognizerOptions
  ) {}

  async start(): Promise<void> {
    if (this.active) return;
    if (!("AudioContext" in window)) {
      this.options.onError?.("Local voice recognition is unavailable in this browser.");
      this.options.onStatusChange?.("error");
      return;
    }

    this.active = true;
    this.noiseFloor = 0.001;
    this.lastSpeechAtMs = 0;
    this.lastInferenceAtMs = 0;
    this.lastDetectionAtMs = 0;
    this.processing = false;
    this.options.onStatusChange?.("loading");

    try {
      this.transcriberPromise = this.createTranscriber();
      await this.transcriberPromise;
      if (!this.active) return;

      await this.startAudioCapture();
      if (!this.active) return;
      this.options.onStatusChange?.("ready");
    } catch (error) {
      if (!this.active) return;
      this.active = false;
      this.stopAudioCapture();
      this.options.onStatusChange?.("error");
      this.options.onError?.(
        error instanceof Error
          ? `Local voice recognition could not start: ${error.message}`
          : "Local voice recognition could not start. Check your connection and reload the room."
      );
    }
  }

  stop(): void {
    this.active = false;
    this.hussValidUntilMs = 0;
    this.rollingSamples = new Float32Array(0);
    this.transcriberPromise = null;
    this.stopAudioCapture();
  }

  private async createTranscriber(): Promise<LoadedTranscriber> {
    const { env, pipeline } = await import("@huggingface/transformers");

    env.allowRemoteModels = true;
    env.useBrowserCache = true;
    env.useWasmCache = true;
    if (env.backends.onnx.wasm) {
      env.backends.onnx.wasm.numThreads = 1;
      env.backends.onnx.wasm.proxy = false;
    }

    const loadAndWarm = async (device: SpeechDevice): Promise<LoadedTranscriber> => {
      const startedAtMs = performance.now();
      const transcriber = await pipeline("automatic-speech-recognition", MODEL_ID, {
        dtype: "q8",
        device,
      });
      await transcriber(new Float32Array(SAMPLE_RATE), {
        temperature: 0,
        max_new_tokens: 1,
        num_beams: 1,
      });
      performance.measure("huss-asr-model-load-and-warmup", {
        start: startedAtMs,
        duration: performance.now() - startedAtMs,
        detail: { device },
      });
      return { pipeline: transcriber, device };
    };

    try {
      return await loadAndWarm("webgpu");
    } catch (webgpuError) {
      try {
        return await loadAndWarm("wasm");
      } catch (wasmError) {
        const webgpuMessage =
          webgpuError instanceof Error ? webgpuError.message : String(webgpuError);
        const wasmMessage = wasmError instanceof Error ? wasmError.message : String(wasmError);
        throw new Error(
          `WebGPU failed (${webgpuMessage}); WASM fallback failed (${wasmMessage}).`
        );
      }
    }
  }

  private async startAudioCapture(): Promise<void> {
    const audioTracks = this.stream.getAudioTracks();
    if (audioTracks.length === 0 || audioTracks.every((track) => track.readyState !== "live")) {
      throw new Error("The microphone track is unavailable.");
    }

    const context = new AudioContext();
    this.audioContext = context;
    this.source = context.createMediaStreamSource(new MediaStream(audioTracks));
    this.silentGain = context.createGain();
    this.silentGain.gain.value = 0;

    if (context.audioWorklet && "AudioWorkletNode" in window) {
      try {
        const moduleUrl = URL.createObjectURL(
          new Blob([AUDIO_WORKLET_SOURCE], { type: "text/javascript" })
        );
        try {
          await context.audioWorklet.addModule(moduleUrl);
        } finally {
          URL.revokeObjectURL(moduleUrl);
        }
        if (!this.active) return;

        this.worklet = new AudioWorkletNode(context, "huss-pcm-capture", {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [1],
        });
        this.worklet.port.onmessage = (event: MessageEvent<Float32Array>) => {
          this.handlePcmFrame(event.data, context.sampleRate);
        };
        this.source.connect(this.worklet);
        this.worklet.connect(this.silentGain);
      } catch {
        if (!this.active) return;
        if (this.worklet) {
          this.worklet.port.onmessage = null;
          this.worklet.port.close();
          this.worklet.disconnect();
          this.worklet = null;
          this.source?.disconnect();
        }
        this.startScriptProcessor(context);
      }
    } else {
      this.startScriptProcessor(context);
    }

    this.silentGain.connect(context.destination);
    if (context.state === "suspended") await context.resume();
  }

  private handlePcmFrame(frame: Float32Array, sourceSampleRate: number): void {
    if (!this.active || frame.length === 0) return;

    const samples = resampleTo16k(frame, sourceSampleRate);
    this.rollingSamples = appendSamples(
      this.rollingSamples,
      samples,
      SAMPLE_RATE * WINDOW_SECONDS
    );

    const nowMs = performance.now();
    const rms = calculateRms(samples);
    const speechThreshold = Math.max(MIN_SPEECH_RMS, this.noiseFloor * NOISE_MULTIPLIER);
    if (rms > speechThreshold) {
      this.lastSpeechAtMs = nowMs;
    } else {
      this.noiseFloor =
        this.noiseFloor * (1 - NOISE_FLOOR_ALPHA) + rms * NOISE_FLOOR_ALPHA;
    }

    if (
      this.processing ||
      nowMs - this.lastSpeechAtMs > SPEECH_HANGOVER_MS ||
      nowMs - this.lastInferenceAtMs < INFERENCE_INTERVAL_MS ||
      this.rollingSamples.length < SAMPLE_RATE * MIN_WINDOW_SECONDS
    ) {
      return;
    }

    void this.transcribeWindow(nowMs);
  }

  private async transcribeWindow(nowMs: number): Promise<void> {
    this.processing = true;
    this.lastInferenceAtMs = nowMs;

    try {
      const loaded = await this.transcriberPromise;
      if (!this.active || !loaded) return;

      const inferenceStartedAtMs = performance.now();
      const result = await loaded.pipeline(new Float32Array(this.rollingSamples), {
        temperature: 0,
        max_new_tokens: 8,
        num_beams: 1,
      });
      performance.measure("huss-asr-inference", {
        start: inferenceStartedAtMs,
        duration: performance.now() - inferenceStartedAtMs,
        detail: { device: loaded.device },
      });
      if (!this.active || !containsHussWord(result.text)) return;

      const detectedAtMs = performance.now();
      if (detectedAtMs - this.lastDetectionAtMs < DETECTION_DEBOUNCE_MS) return;
      this.lastDetectionAtMs = detectedAtMs;
      this.hussValidUntilMs = detectedAtMs + HUSS_SIGNAL_WINDOW_MS;
      this.options.onPhraseDetected();
    } catch (error) {
      this.active = false;
      this.stopAudioCapture();
      this.options.onError?.(
        error instanceof Error
          ? `Local voice recognition stopped: ${error.message}`
          : "Local voice recognition stopped unexpectedly. Reload the room to retry."
      );
      this.options.onStatusChange?.("error");
    } finally {
      this.processing = false;
    }
  }

  private startScriptProcessor(context: AudioContext): void {
    if (!this.source || !this.silentGain) {
      throw new Error("Audio capture could not be initialized.");
    }

    this.scriptProcessor = context.createScriptProcessor(4096, 1, 1);
    this.scriptProcessor.onaudioprocess = (event) => {
      this.handlePcmFrame(event.inputBuffer.getChannelData(0), context.sampleRate);
    };
    this.source.connect(this.scriptProcessor);
    this.scriptProcessor.connect(this.silentGain);
  }

  private stopAudioCapture(): void {
    if (this.worklet) {
      this.worklet.port.onmessage = null;
      this.worklet.port.close();
      this.worklet.disconnect();
    }
    if (this.scriptProcessor) {
      this.scriptProcessor.onaudioprocess = null;
      this.scriptProcessor.disconnect();
    }
    this.source?.disconnect();
    this.silentGain?.disconnect();
    if (this.audioContext && this.audioContext.state !== "closed") {
      void this.audioContext.close();
    }
    this.worklet = null;
    this.scriptProcessor = null;
    this.source = null;
    this.silentGain = null;
    this.audioContext = null;
  }

  consumeHussSignal(nowMs: number = performance.now()): number {
    return this.active && nowMs <= this.hussValidUntilMs ? 1 : 0;
  }
}

function resampleTo16k(samples: Float32Array, sourceSampleRate: number): Float32Array {
  if (sourceSampleRate === SAMPLE_RATE) return new Float32Array(samples);

  const outputLength = Math.round((samples.length * SAMPLE_RATE) / sourceSampleRate);
  const resampled = new Float32Array(outputLength);
  const ratio = sourceSampleRate / SAMPLE_RATE;
  for (let index = 0; index < outputLength; index++) {
    const sourceIndex = index * ratio;
    const lower = Math.floor(sourceIndex);
    const upper = Math.min(samples.length - 1, lower + 1);
    const fraction = sourceIndex - lower;
    resampled[index] = samples[lower] * (1 - fraction) + samples[upper] * fraction;
  }
  return resampled;
}

function calculateRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSquares = 0;
  for (const sample of samples) sumSquares += sample * sample;
  return Math.sqrt(sumSquares / samples.length);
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
    .normalize("NFKD")
    .replace(/ß/g, "ss")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\s]/gu, "")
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
