// Minimal AudioWorkletGlobalScope types — not present in lib.dom.d.ts, which
// only models the main-thread/window globals. Hand-written rather than
// pulling a community @types package for a handful of declarations.
declare class AudioWorkletProcessor {
  readonly port: MessagePort
  constructor(options?: AudioWorkletNodeOptions)
  process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>
  ): boolean
}

declare function registerProcessor(
  name: string,
  processorCtor: new (options?: AudioWorkletNodeOptions) => AudioWorkletProcessor
): void

declare const sampleRate: number
declare const currentFrame: number
declare const currentTime: number
