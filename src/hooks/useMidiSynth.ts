import { useCallback } from 'react'
import type { NodeDef, EdgeDef } from '../types'
import { useWorkletVoices } from './useWorkletVoices'

const buildGraphMessage = (nodes: NodeDef[], edges: EdgeDef[], id: string) => ({
  type: 'graph',
  nodes,
  edges,
  sinkNodeId: id,
})

// The 'synth-out' counterpart to useAudioOut: one AudioWorkletNode per
// playing synth-out node, running SynthVoiceProcessor instead of
// SignalOutProcessor. MIDI events are broadcast to every currently-playing
// synth-out's port — each processor independently decides whether a given
// channel is relevant to it (see `matchesChannel` in the worklet), which is
// what makes multiple synth-out nodes tuned to different channels behave
// like separate instruments.
export function useMidiSynth(nodes: NodeDef[], edges: EdgeDef[], playingIds: Set<string>) {
  const { broadcast } = useWorkletVoices('synth-voice-processor', buildGraphMessage, nodes, edges, playingIds)

  const noteOn = useCallback(
    (channel: number, note: number, velocity: number) => broadcast({ type: 'note-on', channel, note, velocity }),
    [broadcast]
  )

  const noteOff = useCallback(
    (channel: number, note: number) => broadcast({ type: 'note-off', channel, note }),
    [broadcast]
  )

  const cc = useCallback(
    (channel: number, ccNum: number, value: number) => broadcast({ type: 'cc', channel, cc: ccNum, value }),
    [broadcast]
  )

  return { noteOn, noteOff, cc }
}
