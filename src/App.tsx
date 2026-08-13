import React, { useState, useCallback, useRef } from 'react'
import { useNodeGraph } from './hooks/useNodeGraph'
import NodeCard from './components/NodeCard'
import CurvePreview from './components/CurvePreview'
import EdgeLayer from './components/EdgeLayer'
import Toolbar from './components/Toolbar'

const App: React.FC = () => {
  const {
    nodes,
    edges,
    outputNode,
    addNode,
    updateNodePos,
    updateParam,
    deleteNode,
    addEdge,
  } = useNodeGraph()

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dragEdge, setDragEdge] = useState<{ from: string; toX: number; toY: number } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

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
      if (!isInput || !dragEdge) return
      if (dragEdge.from === nodeId) {
        setDragEdge(null)
        return
      }
      addEdge(dragEdge.from, nodeId, port)
      setDragEdge(null)
    },
    [dragEdge, addEdge]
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

      <CurvePreview
        nodes={nodes}
        edges={edges}
        outputId={outputNode?.id ?? null}
        width={320}
        height={160}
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
        Drag from pink output ports to blue input ports to connect nodes.
      </div>

      <EdgeLayer nodes={nodes} edges={edges} dragEdge={dragEdge} />

      {nodes.map((n) => (
        <NodeCard
          key={n.id}
          node={n}
          isSelected={selectedId === n.id}
          onSelect={setSelectedId}
          onDrag={updateNodePos}
          onUpdateParam={updateParam}
          onPortMouseDown={handlePortMouseDown}
          onPortMouseUp={handlePortMouseUp}
          onDelete={deleteNode}
        />
      ))}
    </div>
  )
}

export default App
