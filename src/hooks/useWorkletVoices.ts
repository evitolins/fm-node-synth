import { useCallback, useEffect, useRef } from 'react'
import type { NodeDef, EdgeDef } from '../types'
import { createWorkletVoice, resolveStaticGain, type WorkletVoice } from '../lib/audioWorkletEngine'

// Shared by useAudioOut and useMidiSynth — both manage one AudioWorkletNode
// per playing node id (same one-context-per-node pattern), differing only in
// which processor they run and what shape their 'graph' message takes (the
// worklet side reads a fixed key name per processor: SignalOutProcessor
// reads `nodeId`, SynthVoiceProcessor reads `sinkNodeId`).
export function useWorkletVoices(
  processorName: string,
  buildGraphMessage: (nodes: NodeDef[], edges: EdgeDef[], id: string) => object,
  nodes: NodeDef[],
  edges: EdgeDef[],
  playingIds: Set<string>
) {
  const voicesRef = useRef<Map<string, WorkletVoice>>(new Map())
  // Mirrors `playingIds` synchronously (a ref, not state) so the async voice
  // creation below can check "is this id still wanted?" once it resolves,
  // instead of trusting a possibly-stale closure over `playingIds`.
  const playingIdsRef = useRef(playingIds)
  playingIdsRef.current = playingIds

  useEffect(() => {
    const voices = voicesRef.current
    for (const id of playingIds) {
      if (voices.has(id)) continue
      const node = nodes.find((n) => n.id === id)
      if (!node) continue
      createWorkletVoice(processorName, buildGraphMessage(nodes, edges, id)).then((voice) => {
        if (!playingIdsRef.current.has(id)) {
          voice.stop()
          return
        }
        voice.gainNode.gain.value = resolveStaticGain(node, edges)
        voice.port.postMessage(buildGraphMessage(nodes, edges, id))
        voices.set(id, voice)
      })
    }
    for (const [id, voice] of voices) {
      if (playingIds.has(id)) continue
      voice.stop()
      voices.delete(id)
    }
  }, [playingIds, nodes, edges, processorName, buildGraphMessage])

  // Pushes graph updates to already-playing voices — no debounce. The
  // worklet reads its own local copy of nodes/edges via the message port,
  // decoupled from React's render cadence, so there's no "wait for a quiet
  // period" seam like the old buffer-rebuild approach had.
  useEffect(() => {
    for (const [id, voice] of voicesRef.current) {
      voice.port.postMessage(buildGraphMessage(nodes, edges, id))
    }
  }, [nodes, edges, buildGraphMessage])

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

  const broadcast = useCallback((msg: object) => {
    for (const voice of voicesRef.current.values()) {
      voice.port.postMessage(msg)
    }
  }, [])

  return { broadcast }
}
