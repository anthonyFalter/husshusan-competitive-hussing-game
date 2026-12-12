"use client";

export interface AudioAnalyzerOptions {
  noiseFloor?: number; // 0..1 threshold below which audio is ignored
  gain?: number; // sensitivity multiplier
}

/**
 * Web Audio API analyzer for measuring microphone loudness & hussing bursts.
 * All audio stays local in the browser; only numeric intensity is emitted.
 */
export class HussAudioAnalyzer {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private dataArray: Uint8Array<ArrayBuffer> | null = null;
  private noiseFloor: number;
  private gain: number;

  constructor(options: AudioAnalyzerOptions = {}) {
    this.noiseFloor = options.noiseFloor ?? 0.04;
    this.gain = options.gain ?? 2.2;
  }

  async attachStream(stream: MediaStream): Promise<void> {
    this.stop();
    this.audioContext = new AudioContext();
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.65;

    this.source = this.audioContext.createMediaStreamSource(stream);
    this.source.connect(this.analyser);
    this.dataArray = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
    if (this.audioContext.state === "suspended") {
      await this.audioContext.resume().catch(() => {});
    }
  }

  /**
   * Returns normalized 0..1 loudness intensity for the current frame.
   */
  sampleIntensity(): number {
    if (!this.analyser || !this.dataArray) return 0;
    if (this.audioContext?.state === "suspended") {
      void this.audioContext.resume().catch(() => {});
    }

    this.analyser.getByteTimeDomainData(this.dataArray);
    let sumSquares = 0;
    for (let i = 0; i < this.dataArray.length; i++) {
      const normalized = (this.dataArray[i] - 128) / 128;
      sumSquares += normalized * normalized;
    }

    const rms = Math.sqrt(sumSquares / this.dataArray.length);
    if (rms <= this.noiseFloor) return 0;

    return Math.min(1, (rms - this.noiseFloor) * this.gain);
  }

  stop(): void {
    this.source?.disconnect();
    this.analyser?.disconnect();
    void this.audioContext?.close();
    this.source = null;
    this.analyser = null;
    this.audioContext = null;
    this.dataArray = null;
  }
}
