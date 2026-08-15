import type { NodeDef, EdgeDef } from '../types'

// Shared by useAudioOut and useMidiSynth: unwired 'gain' is a static
// multiplier applied via the native GainNode below (cheap, zero-latency);
// wired 'gain' is left at 1 here and instead evaluated audio-rate inside the
// worklet itself, against the signal it's driving.
export function resolveStaticGain(node: NodeDef, edges: EdgeDef[]): number {
  const wired = edges.some((e) => e.to === node.id && e.toInput === 'gain')
  return wired ? 1 : node.params.gain ?? 0.3
}

export interface WorkletVoice {
  ctx: AudioContext
  node: AudioWorkletNode
  gainNode: GainNode
  port: MessagePort
  stop: () => void
}

// One AudioContext per voice (matches the app's existing one-context-per-
// playing-node pattern), so the worklet module is loaded fresh each time —
// Web Audio doesn't let a module registered on one AudioContext be reused by
// another.
//
// `initialGraph` is handed to the processor via `processorOptions`, which the
// worklet reads synchronously in its constructor — available before the
// first `process()` call. A same-shape 'graph' postMessage still works for
// later updates, but relying on postMessage for the *first* graph would race
// the audio thread: delivery across the worklet's message port isn't
// instant, so the first render quantum (or several) could evaluate with no
// node selected yet and render silence.
export async function createWorkletVoice(
  processorName: string,
  initialGraph?: unknown
): Promise<WorkletVoice> {
  const ctx = new AudioContext()
  const workletUrl = (await import('../worklet/curve-audio-worklet.ts?worker&url')).default
  await ctx.audioWorklet.addModule(workletUrl)

  const node = new AudioWorkletNode(ctx, processorName, { processorOptions: initialGraph })
  const gainNode = ctx.createGain()
  node.connect(gainNode)
  gainNode.connect(ctx.destination)

  return {
    ctx,
    node,
    gainNode,
    port: node.port,
    stop: () => {
      node.disconnect()
      gainNode.disconnect()
      ctx.close()
    },
  }
}
