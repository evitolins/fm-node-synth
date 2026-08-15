import { useCallback, useEffect, useRef } from 'react'
import type { NodeDef, EdgeDef } from '../types'
import { createWorkletVoice, resolveStaticGain, type WorkletVoice } from '../lib/audioWorkletEngine'

// The 'synth-out' counterpart to useAudioOut: one AudioWorkletNode per
// playing synth-out node (same one-context-per-node pattern), but running
// SynthVoiceProcessor instead of SignalOutProcessor. MIDI events are
// broadcast to every currently-playing synth-out's port — each processor
// independently decides whether a given channel is relevant to it (see
// `matchesChannel` in the worklet), which is what makes multiple synth-out
// nodes tuned to different channels behave like separate instruments.
export function useMidiSynth(nodes: NodeDef[], edges: EdgeDef[], playingIds: Set<string>) {
  const voicesRef = useRef<Map<string, WorkletVoice>>(new Map())
  const playingIdsRef = useRef(playingIds)
  playingIdsRef.current = playingIds

  useEffect(() => {
    const voices = voicesRef.current
    for (const id of playingIds) {
      if (voices.has(id)) continue
      const node = nodes.find((n) => n.id === id)
      if (!node) continue
      createWorkletVoice('synth-voice-processor', { nodes, edges, sinkNodeId: id }).then((voice) => {
        if (!playingIdsRef.current.has(id)) {
          voice.stop()
          return
        }
        voice.gainNode.gain.value = resolveStaticGain(node, edges)
        voice.port.postMessage({ type: 'graph', nodes, edges, sinkNodeId: id })
        voices.set(id, voice)
      })
    }
    for (const [id, voice] of voices) {
      if (playingIds.has(id)) continue
      voice.stop()
      voices.delete(id)
    }
  }, [playingIds, nodes, edges])

  useEffect(() => {
    for (const [id, voice] of voicesRef.current) {
      voice.port.postMessage({ type: 'graph', nodes, edges, sinkNodeId: id })
    }
  }, [nodes, edges])

  useEffect(() => {
    for (const [id, voice] of voicesRef.current) {
      const node = nodes.find((n) => n.id === id)
      if (!node) continue
      voice.gainNode.gain.value = resolveStaticGain(node, edges)
    }
  }, [nodes, edges])

  useEffect(() => {
    return () => {
      for (const voice of voicesRef.current.values()) voice.stop()
      voicesRef.current.clear()
    }
  }, [])

  const noteOn = useCallback((channel: number, note: number, velocity: number) => {
    for (const voice of voicesRef.current.values()) {
      voice.port.postMessage({ type: 'note-on', channel, note, velocity })
    }
  }, [])

  const noteOff = useCallback((channel: number, note: number) => {
    for (const voice of voicesRef.current.values()) {
      voice.port.postMessage({ type: 'note-off', channel, note })
    }
  }, [])

  const cc = useCallback((channel: number, ccNum: number, value: number) => {
    for (const voice of voicesRef.current.values()) {
      voice.port.postMessage({ type: 'cc', channel, cc: ccNum, value })
    }
  }, [])

  return { noteOn, noteOff, cc }
}
