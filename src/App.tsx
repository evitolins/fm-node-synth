import React, { useState, useCallback, useEffect, useRef } from 'react'
import { useNodeGraph } from './hooks/useNodeGraph'
import { useAudioOut } from './hooks/useAudioOut'
import { useUrlSync } from './hooks/useUrlSync'
import { useMidiInput } from './hooks/useMidiInput'
import { useMidiSynth } from './hooks/useMidiSynth'
import { usePortPositions } from './hooks/usePortPositions'
import NodeCard from './components/NodeCard'
import EdgeLayer from './components/EdgeLayer'
import Sidebar from './components/Sidebar'
import MidiStatus from './components/MidiStatus'

const App: React.FC = () => {
  const {
    nodes,
    edges,
    addNode,
    updateNodePos,
    updateParam,
    deleteNode,
    duplicateNode,
    addEdge,
    removeEdge,
  } = useNodeGraph()

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [dragEdge, setDragEdge] = useState<{ from: string; fromOutput: string; toX: number; toY: number } | null>(null)
  const [playingAudioIds, setPlayingAudioIds] = useState<Set<string>>(new Set())
  const [playingSynthIds, setPlayingSynthIds] = useState<Set<string>>(new Set())
  const [canvasOffset, setCanvasOffset] = useState({ x: 0, y: 0 })
  const [isSpacePanning, setIsSpacePanning] = useState(false)
  const [isPanDragging, setIsPanDragging] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const panRef = useRef<{ startX: number; startY: number; startOffset: { x: number; y: number } } | null>(null)
  const { positions, registerPort } = usePortPositions(canvasRef, nodes, edges)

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
      // writing node.params on every one would re-render every NodeCard and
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

  const handlePanMove = useCallback((e: MouseEvent) => {
    const pan = panRef.current
    if (!pan) return
    setCanvasOffset({ x: pan.startOffset.x + (e.clientX - pan.startX), y: pan.startOffset.y + (e.clientY - pan.startY) })
  }, [])

  const handlePanUp = useCallback(() => {
    panRef.current = null
    setIsPanDragging(false)
    window.removeEventListener('mousemove', handlePanMove)
    window.removeEventListener('mouseup', handlePanUp)
  }, [handlePanMove])

  const handlePanDown = useCallback(
    (e: React.MouseEvent) => {
      panRef.current = { startX: e.clientX, startY: e.clientY, startOffset: canvasOffset }
      setIsPanDragging(true)
      window.addEventListener('mousemove', handlePanMove)
      window.addEventListener('mouseup', handlePanUp)
    },
    [canvasOffset, handlePanMove, handlePanUp]
  )

  // DCC-style hold-to-pan: spacebar toggles a distinct "panning mode" rather
  // than panning being inferred from click target, so it never conflicts
  // with dragging a node or a wire.
  useEffect(() => {
    const isFormField = (el: Element | null) => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || isFormField(document.activeElement)) return
      e.preventDefault()
      setIsSpacePanning(true)
    }
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return
      setIsSpacePanning(false)
      // Spacebar released mid-drag -- end the pan immediately rather than
      // leaving it active until the next mouseup, which may never come if
      // the cursor already left the window.
      panRef.current = null
      setIsPanDragging(false)
      window.removeEventListener('mousemove', handlePanMove)
      window.removeEventListener('mouseup', handlePanUp)
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [handlePanMove, handlePanUp])

  const handlePortMouseDown = useCallback(
    (nodeId: string, port: string, isInput: boolean, e: React.MouseEvent) => {
      if (isInput) return
      e.stopPropagation()
      const rect = canvasRef.current!.getBoundingClientRect()
      setDragEdge({ from: nodeId, fromOutput: port, toX: e.clientX - rect.left, toY: e.clientY - rect.top })

      const moveHandler = (ev: MouseEvent) => {
        setDragEdge((prev) =>
          prev ? { ...prev, toX: ev.clientX - rect.left, toY: ev.clientY - rect.top } : null
        )
      }
      const upHandler = () => {
        setDragEdge(null)
        window.removeEventListener('mousemove', moveHandler)
        window.removeEventListener('mouseup', upHandler)
      }
      window.addEventListener('mousemove', moveHandler)
      window.addEventListener('mouseup', upHandler)
    },
    []
  )

  const handlePortMouseUp = useCallback(
    (nodeId: string, port: string, isInput: boolean) => {
      if (!isInput) return
      if (!dragEdge) {
        // A plain click (no wire being dragged) on an already-connected
        // input disconnects it; harmless no-op if it isn't connected.
        removeEdge(nodeId, port)
        return
      }
      if (dragEdge.from === nodeId) {
        setDragEdge(null)
        return
      }
      addEdge(dragEdge.from, dragEdge.fromOutput, nodeId, port)
      setDragEdge(null)
    },
    [dragEdge, addEdge, removeEdge]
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
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((c) => !c)}
        onAddNode={addNode}
      />

      <div
        ref={containerRef}
        style={{
          position: 'relative',
          flex: 1,
          height: '100%',
          overflow: 'hidden',
        }}
      >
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
          Drag from pink output ports to blue input ports to connect nodes. Click a connected input port to disconnect it.
        </div>

        <div
          ref={canvasRef}
          style={{
            position: 'absolute',
            inset: 0,
            transform: `translate(${canvasOffset.x}px, ${canvasOffset.y}px)`,
          }}
        >
          <EdgeLayer edges={edges} positions={positions} dragEdge={dragEdge} />

          {nodes.map((n) => (
            <NodeCard
              key={n.id}
              node={n}
              nodes={nodes}
              edges={edges}
              isSelected={selectedId === n.id}
              isPlaying={playingAudioIds.has(n.id)}
              isSynthPlaying={playingSynthIds.has(n.id)}
              isLearning={midi.learningNodeId === n.id}
              ccValues={midi.ccValues}
              registerPort={registerPort}
              onSelect={setSelectedId}
              onDrag={updateNodePos}
              onUpdateParam={updateParam}
              onPortMouseDown={handlePortMouseDown}
              onPortMouseUp={handlePortMouseUp}
              onDelete={handleDeleteNode}
              onDuplicate={duplicateNode}
              onToggleAudio={toggleAudioOut}
              onToggleSynth={toggleSynthOut}
              onStartLearning={midi.startLearning}
            />
          ))}
        </div>

        {isSpacePanning && (
          <div
            onMouseDown={handlePanDown}
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 15,
              cursor: isPanDragging ? 'grabbing' : 'grab',
            }}
          />
        )}
      </div>
    </div>
  )
}

export default App
