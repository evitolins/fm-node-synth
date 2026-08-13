import React, { useState, useCallback, useRef } from 'react'
import { useNodeGraph } from './hooks/useNodeGraph'
import { useAudioOut } from './hooks/useAudioOut'
import { useUrlSync } from './hooks/useUrlSync'
import NodeCard from './components/NodeCard'
import EdgeLayer from './components/EdgeLayer'
import Toolbar from './components/Toolbar'

const App: React.FC = () => {
  const {
    nodes,
    edges,
    addNode,
    updateNodePos,
    updateParam,
    deleteNode,
    addEdge,
    removeEdge,
  } = useNodeGraph()

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dragEdge, setDragEdge] = useState<{ from: string; toX: number; toY: number } | null>(null)
  const [playingAudioIds, setPlayingAudioIds] = useState<Set<string>>(new Set())
  const containerRef = useRef<HTMLDivElement>(null)

  useAudioOut(nodes, edges, playingAudioIds)
  useUrlSync(nodes, edges)

  const toggleAudioOut = useCallback((id: string) => {
    setPlayingAudioIds((prev) => {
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
    },
    [deleteNode]
  )

  const handlePortMouseDown = useCallback(
    (nodeId: string, _port: string, isInput: boolean, e: React.MouseEvent) => {
      if (isInput) return
      e.stopPropagation()
      const rect = containerRef.current!.getBoundingClientRect()
      setDragEdge({ from: nodeId, toX: e.clientX - rect.left, toY: e.clientY - rect.top })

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
      addEdge(dragEdge.from, nodeId, port)
      setDragEdge(null)
    },
    [dragEdge, addEdge, removeEdge]
  )

  return (
    <div
      ref={containerRef}
      style={{
        width: '100vw',
        height: '100vh',
        background: '#0b1121',
        position: 'relative',
        overflow: 'hidden',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <Toolbar onAddNode={addNode} />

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

      <EdgeLayer nodes={nodes} edges={edges} dragEdge={dragEdge} />

      {nodes.map((n) => (
        <NodeCard
          key={n.id}
          node={n}
          nodes={nodes}
          edges={edges}
          isSelected={selectedId === n.id}
          isPlaying={playingAudioIds.has(n.id)}
          onSelect={setSelectedId}
          onDrag={updateNodePos}
          onUpdateParam={updateParam}
          onPortMouseDown={handlePortMouseDown}
          onPortMouseUp={handlePortMouseUp}
          onDelete={handleDeleteNode}
          onToggleAudio={toggleAudioOut}
        />
      ))}
    </div>
  )
}

export default App
