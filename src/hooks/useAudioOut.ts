import { useCallback } from 'react'
import type { NodeDef, EdgeDef } from '../types'
import { useWorkletVoices } from './useWorkletVoices'

const buildGraphMessage = (nodes: NodeDef[], edges: EdgeDef[], id: string) => ({
  type: 'graph',
  nodes,
  edges,
  nodeId: id,
})

export function useAudioOut(nodes: NodeDef[], edges: EdgeDef[], playingIds: Set<string>) {
  const { broadcast } = useWorkletVoices('signal-out-processor', buildGraphMessage, nodes, edges, playingIds)

  // Broadcasts a live MIDI CC value to every currently-playing Audio Out
  // voice, so a 'midi-cc' node wired into a param (e.g. a Sine's frequency)
  // actually modulates sound, not just the chart preview / live readout.
  const cc = useCallback(
    (channel: number, ccNum: number, value: number) => broadcast({ type: 'cc', channel, cc: ccNum, value }),
    [broadcast]
  )

  return { cc }
}
