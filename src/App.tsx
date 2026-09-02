import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ReactFlow, type Connection, type Edge, type NodeTypes } from '@xyflow/react'
import { useNodeGraph } from './hooks/useNodeGraph'
import { useAudioOut } from './hooks/useAudioOut'
import { useUrlSync } from './hooks/useUrlSync'
import { useMidiInput } from './hooks/useMidiInput'
import { useMidiSynth } from './hooks/useMidiSynth'
import { GraphContextProvider } from './lib/graphContext'
import PatchNode from './components/PatchNode'
import Sidebar from './components/Sidebar'
import MidiStatus from './components/MidiStatus'

// Must be a stable module-level reference -- recreating this object on every
// render makes React Flow warn and remount every node.
const nodeTypes: NodeTypes = { patchNode: PatchNode }

const App: React.FC = () => {
  const {
    nodes,
    edges,
    flowNodes,
    flowEdges,
    addNode,
    updateParam,
    deleteNode,
    duplicateNode,
    removeEdgeById,
    onNodesChange,
    onEdgesChange,
    onConnect,
    isValidConnection,
  } = useNodeGraph()

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [playingAudioIds, setPlayingAudioIds] = useState<Set<string>>(new Set())
  const [playingSynthIds, setPlayingSynthIds] = useState<Set<string>>(new Set())

  const audioOut = useAudioOut(nodes, edges, playingAudioIds)
  useUrlSync(nodes, edges)
  const synth = useMidiSynth(nodes, edges, playingSynthIds)

  // Mirrors `nodes` synchronously so the debounced CC persistence below (and
  // the hardware-push effect further down) always act on the current graph,
  // not a stale closure from whenever the callback/effect was created.
  const nodesRef = useRef(nodes)
  nodesRef.current = nodes
  const lastValueTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  useEffect(() => {
    const timers = lastValueTimers.current
    return () => {
      for (const timer of timers.values()) clearTimeout(timer)
    }
  }, [])

  const handleCC = useCallback(
    (channel: number, ccNum: number, value: number) => {
      audioOut.cc(channel, ccNum, value)
      synth.cc(channel, ccNum, value)

      // Live playback stays instant/unthrottled above — this persists the
      // value into node.params.lastValue (so it survives reload/sharing)
      // but debounced, since a fast knob sweep is 50+ messages/sec and
      // writing node.params on every one would re-render every PatchNode and
      // re-push a full graph postMessage to every playing worklet.
      const key = `${channel}:${ccNum}`
      clearTimeout(lastValueTimers.current.get(key))
      lastValueTimers.current.set(
        key,
        setTimeout(() => {
          for (const node of nodesRef.current) {
            if (node.type === 'midi-cc' && (node.params.channel ?? 0) === channel && (node.params.cc ?? 1) === ccNum) {
              updateParam(node.id, 'lastValue', value)
            }
          }
        }, 300)
      )
    },
    [audioOut, synth, updateParam]
  )
  const midi = useMidiInput({
    onUpdateParam: updateParam,
    onNoteOn: synth.noteOn,
    onNoteOff: synth.noteOff,
    onCC: handleCC,
  })

  useEffect(() => {
    if (midi.status !== 'connected') return
    for (const node of nodesRef.current) {
      if (node.type === 'midi-cc') {
        midi.sendCC(node.params.channel ?? 0, node.params.cc ?? 1, node.params.lastValue ?? 0)
      }
    }
  }, [midi.status, midi.deviceNames, midi.sendCC])

  const toggleAudioOut = useCallback((id: string) => {
    setPlayingAudioIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const toggleSynthOut = useCallback((id: string) => {
    setPlayingSynthIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const handleDeleteNode = useCallback(
    (id: string) => {
      deleteNode(id)
      setPlayingAudioIds((prev) => {
        if (!prev.has(id)) return prev
        const next = new Set(prev)
        next.delete(id)
        return next
      })
      setPlayingSynthIds((prev) => {
        if (!prev.has(id)) return prev
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    },
    [deleteNode]
  )

  // React Flow's default edge-removal gesture: drag an existing edge's
  // endpoint off its handle and drop it either on a new handle (reconnect,
  // via onReconnect) or on empty canvas (delete, via onReconnectEnd) --
  // replacing the old app's one-click-on-a-wired-port disconnect. The ref
  // flag is React Flow's own documented pattern for telling these two
  // outcomes apart, since onReconnectEnd fires either way.
  const reconnectSucceeded = useRef(true)

  const handleReconnectStart = useCallback(() => {
    reconnectSucceeded.current = false
  }, [])

  const handleReconnect = useCallback(
    (oldEdge: Edge, newConnection: Connection) => {
      reconnectSucceeded.current = true
      removeEdgeById(oldEdge.id)
      onConnect(newConnection)
    },
    [removeEdgeById, onConnect]
  )

  const handleReconnectEnd = useCallback(
    (_event: unknown, edge: Edge) => {
      if (!reconnectSucceeded.current) removeEdgeById(edge.id)
      reconnectSucceeded.current = true
    },
    [removeEdgeById]
  )

  // Memoized so an unrelated App re-render (e.g. a MIDI status tick) doesn't
  // force every PatchNode to re-render via context -- though note this can't
  // help during an active drag, since `nodes` itself legitimately changes on
  // every drag frame (that's the position update) and is already a dependency.
  const graphContextValue = useMemo(
    () => ({
      nodes,
      edges,
      ccValues: midi.ccValues,
      playingAudioIds,
      playingSynthIds,
      learningNodeId: midi.learningNodeId,
      onUpdateParam: updateParam,
      onDelete: handleDeleteNode,
      onDuplicate: duplicateNode,
      onToggleAudio: toggleAudioOut,
      onToggleSynth: toggleSynthOut,
      onStartLearning: midi.startLearning,
    }),
    [
      nodes,
      edges,
      midi.ccValues,
      playingAudioIds,
      playingSynthIds,
      midi.learningNodeId,
      updateParam,
      handleDeleteNode,
      duplicateNode,
      toggleAudioOut,
      toggleSynthOut,
      midi.startLearning,
    ]
  )

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        background: '#0b1121',
        overflow: 'hidden',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((c) => !c)} onAddNode={addNode} />

      <div style={{ position: 'relative', flex: 1, height: '100%', overflow: 'hidden' }}>
        <MidiStatus
          status={midi.status}
          deviceNames={midi.deviceNames}
          lastActivity={midi.lastActivity}
          onConnect={midi.connect}
        />

        <div
          style={{
            position: 'absolute',
            bottom: 16,
            left: 16,
            color: '#475569',
            fontSize: 12,
            zIndex: 5,
          }}
        >
          Drag from pink output ports to blue input ports to connect nodes. Scroll to zoom, drag the canvas to pan.
          Select a wire and press Delete, or drag its end off a port, to disconnect it.
        </div>

        <GraphContextProvider value={graphContextValue}>
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            isValidConnection={isValidConnection}
            onReconnectStart={handleReconnectStart}
            onReconnect={handleReconnect}
            onReconnectEnd={handleReconnectEnd}
            // React Flow's default deleteKeyCode is 'Backspace' only; bind
            // both since our docs promise "Delete/Backspace" and Windows/
            // Linux users expect the dedicated Delete key to work too.
            deleteKeyCode={['Backspace', 'Delete']}
            minZoom={0.2}
            maxZoom={2}
          />
        </GraphContextProvider>
      </div>
    </div>
  )
}

export default App
