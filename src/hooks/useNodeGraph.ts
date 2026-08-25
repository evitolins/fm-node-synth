import { useState, useCallback } from 'react'
import type { NodeDef, EdgeDef, NodeType } from '../types'
import { decodeGraphFromUrl } from '../lib/urlState'
import { NODE_TEMPLATES } from '../lib/nodeTemplates'

const DEMO_NODES: NodeDef[] = [
  { id: 'n1', type: 'sine', x: 80, y: 120, params: { frequency: 1, amplitude: 1, phase: 0 } },
  { id: 'n2', type: 'sine', x: 80, y: 280, params: { frequency: 3, amplitude: 0.3, phase: 0 } },
  { id: 'n3', type: 'sum', x: 340, y: 180, params: {} },
  { id: 'n4', type: 'output', x: 560, y: 180, params: {} },
]
const DEMO_EDGES: EdgeDef[] = [
  { from: 'n1', to: 'n3', toInput: 'a' },
  { from: 'n2', to: 'n3', toInput: 'b' },
  { from: 'n3', to: 'n4', toInput: 'in0' },
]

export function useNodeGraph() {
  const [nodes, setNodes] = useState<NodeDef[]>(() => decodeGraphFromUrl()?.nodes ?? DEMO_NODES)
  const [edges, setEdges] = useState<EdgeDef[]>(() => decodeGraphFromUrl()?.edges ?? DEMO_EDGES)

  const addNode = useCallback((type: NodeType) => {
    const id = `n${Date.now()}`
    const defaults = NODE_TEMPLATES[type].paramDefaults
    setNodes((prev) => [
      ...prev,
      {
        id,
        type,
        x: 100 + Math.random() * 200,
        y: 100 + Math.random() * 200,
        params: { ...defaults },
      },
    ])
  }, [])

  const updateNodePos = useCallback((id: string, x: number, y: number) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, x, y } : n)))
  }, [])

  const updateParam = useCallback((id: string, key: string, val: number) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, params: { ...n.params, [key]: val } } : n))
    )
  }, [])

  const deleteNode = useCallback((id: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== id))
    setEdges((prev) => prev.filter((e) => e.from !== id && e.to !== id))
  }, [])

  const duplicateNode = useCallback((id: string) => {
    setNodes((prev) => {
      const source = prev.find((n) => n.id === id)
      if (!source) return prev
      return [...prev, { ...source, id: `n${Date.now()}`, x: source.x + 24, y: source.y + 24, params: { ...source.params } }]
    })
  }, [])

  const addEdge = useCallback((from: string, fromOutput: string, to: string, toInput: string) => {
    setEdges((prev) => {
      const existing = prev.find((e) => e.to === to && e.toInput === toInput)
      if (existing) {
        return prev.map((e) => (e.to === to && e.toInput === toInput ? { ...e, from, fromOutput } : e))
      }
      return [...prev, { from, fromOutput, to, toInput }]
    })
  }, [])

  const removeEdge = useCallback((to: string, toInput: string) => {
    setEdges((prev) => prev.filter((e) => !(e.to === to && e.toInput === toInput)))
  }, [])

  return {
    nodes,
    edges,
    addNode,
    updateNodePos,
    updateParam,
    deleteNode,
    duplicateNode,
    addEdge,
    removeEdge,
  }
}
