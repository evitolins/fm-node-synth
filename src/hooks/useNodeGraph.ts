import { useState, useCallback, useMemo, useRef } from 'react'
import type { NodeChange, EdgeChange, Connection, Edge } from '@xyflow/react'
import type { NodeDef, EdgeDef, NodeType } from '../types'
import { decodeGraphFromUrl } from '../lib/urlState'
import { NODE_TEMPLATES } from '../lib/nodeTemplates'
import { toFlowNode, toFlowEdge, connectionToEdgeDef, edgeId, type PatchFlowNode } from '../lib/reactFlowAdapter'

const DEMO_NODES: NodeDef[] = [
  { id: 'n1', type: 'sine', x: 267, y: 111, params: { frequency: 100, amplitude: 1, phase: 0 } },
  { id: 'n2', type: 'sine', x: 274, y: 447, params: { frequency: 300, amplitude: 0.3, phase: 0 } },
  { id: 'n3', type: 'sum', x: 493, y: 336, params: {} },
  { id: 'n4', type: 'output', x: 1003, y: 168, params: {} },
  { id: 'n1787692984308', type: 'audio-out', x: 718.0547045108003, y: 473.89257647585146, params: { gain: 0.3 } },
  { id: 'n1787693014753', type: 'sine', x: 39.69639844855118, y: 280.94571257417374, params: { frequency: 1, amplitude: 1, phase: 0 } },
]
const DEMO_EDGES: EdgeDef[] = [
  { from: 'n3', to: 'n4', toInput: 'in0' },
  { from: 'n1', fromOutput: 'out', to: 'n3', toInput: 'in0' },
  { from: 'n2', fromOutput: 'out', to: 'n3', toInput: 'in1' },
  { from: 'n3', fromOutput: 'out', to: 'n1787692984308', toInput: 'in' },
  { from: 'n1787693014753', fromOutput: 'out', to: 'n2', toInput: 'amplitude' },
]

export function useNodeGraph() {
  const [nodes, setNodes] = useState<NodeDef[]>(() => decodeGraphFromUrl()?.nodes ?? DEMO_NODES)
  const [edges, setEdges] = useState<EdgeDef[]>(() => decodeGraphFromUrl()?.edges ?? DEMO_EDGES)

  // Selection is ephemeral UI state, not part of the persisted graph — React
  // Flow only ever reports it via 'select' NodeChange/EdgeChange events (it
  // never mutates the DOM/its internal store directly in controlled mode),
  // so without tracking and feeding it back through here, a click would
  // never visibly select anything and Delete would have nothing to act on.
  const [selectedNodeIds, setSelectedNodeIds] = useState<Set<string>>(new Set())
  const [selectedEdgeIds, setSelectedEdgeIds] = useState<Set<string>>(new Set())

  // React Flow reports each node's real measured size back to us via a
  // 'dimensions' NodeChange once its ResizeObserver fires (handled in
  // onNodesChange below). We keep our own copy in a ref -- not React state,
  // since it changes on layout/mount timing that shouldn't itself trigger a
  // re-render -- as the single source of truth for "the last size React Flow
  // actually measured for this node", independent of our own render cycle.
  const measuredSizes = useRef(new Map<string, PatchFlowNode['measured']>())

  // `nodes.map`/`edges.map` always allocate a fresh object per element, even
  // for entries whose underlying NodeDef/EdgeDef reference didn't change
  // (e.g. every OTHER node while one is being dragged, since updateNodePos's
  // own .map() only replaces the dragged node's reference). This matters for
  // two independent reasons: (1) handing React Flow N new node objects on
  // every drag frame instead of 1 forces it to fully reprocess every node's
  // internal bookkeeping each frame, not just the one moving; (2) React
  // Flow's controlled-mode diffing (adoptUserNodes) only preserves a node's
  // internal `measured` size when the incoming object is the *exact same
  // reference* as last render -- otherwise it rebuilds from scratch and
  // reads `measured` straight off the object we hand it. Since the actively
  // dragged node's reference legitimately changes every frame, we must
  // stamp its last-known measured size (from measuredSizes above) onto the
  // fresh object ourselves, or it resets to undefined on every frame of
  // every drag, which is exactly React Flow error #015 ("trying to drag a
  // node that is not initialized").
  const nodeFlowCache = useRef(new Map<string, { node: NodeDef; selected: boolean; flow: PatchFlowNode }>())
  const flowNodes = useMemo(() => {
    const cache = nodeFlowCache.current
    const next = new Map<string, { node: NodeDef; selected: boolean; flow: PatchFlowNode }>()
    const result = nodes.map((n) => {
      const selected = selectedNodeIds.has(n.id)
      const cached = cache.get(n.id)
      const flow =
        cached && cached.node === n && cached.selected === selected
          ? cached.flow
          : toFlowNode(n, selected, measuredSizes.current.get(n.id))
      next.set(n.id, { node: n, selected, flow })
      return flow
    })
    nodeFlowCache.current = next
    return result
  }, [nodes, selectedNodeIds])

  const edgeFlowCache = useRef(new Map<string, { edge: EdgeDef; selected: boolean; flow: Edge }>())
  const flowEdges = useMemo(() => {
    const cache = edgeFlowCache.current
    const next = new Map<string, { edge: EdgeDef; selected: boolean; flow: Edge }>()
    const result = edges.map((e) => {
      const id = edgeId(e.from, e.fromOutput ?? 'out', e.to, e.toInput)
      const selected = selectedEdgeIds.has(id)
      const cached = cache.get(id)
      const flow = cached && cached.edge === e && cached.selected === selected ? cached.flow : toFlowEdge(e, selected)
      next.set(id, { edge: e, selected, flow })
      return flow
    })
    edgeFlowCache.current = next
    return result
  }, [edges, selectedEdgeIds])

  const addNode = useCallback((type: NodeType, position?: { x: number; y: number }) => {
    const id = `n${Date.now()}`
    const defaults = NODE_TEMPLATES[type].paramDefaults
    setNodes((prev) => [
      ...prev,
      {
        id,
        type,
        x: position?.x ?? 100 + Math.random() * 200,
        y: position?.y ?? 100 + Math.random() * 200,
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

  const removeEdgeById = useCallback((id: string) => {
    setEdges((prev) => prev.filter((e) => edgeId(e.from, e.fromOutput ?? 'out', e.to, e.toInput) !== id))
  }, [])

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      for (const change of changes) {
        if (change.type === 'position' && change.position) {
          updateNodePos(change.id, change.position.x, change.position.y)
        } else if (change.type === 'dimensions' && change.dimensions) {
          // Just a cache write to measuredSizes (read back in flowNodes above)
          // -- no React state involved, so this alone never triggers a
          // re-render on its own; it only matters the next time flowNodes
          // recomputes for another reason (e.g. the node moving).
          measuredSizes.current.set(change.id, change.dimensions)
        } else if (change.type === 'remove') {
          deleteNode(change.id)
        } else if (change.type === 'select') {
          setSelectedNodeIds((prev) => {
            if (change.selected === prev.has(change.id)) return prev
            const next = new Set(prev)
            if (change.selected) next.add(change.id)
            else next.delete(change.id)
            return next
          })
        }
      }
    },
    [updateNodePos, deleteNode]
  )

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      for (const change of changes) {
        if (change.type === 'remove') {
          removeEdgeById(change.id)
        } else if (change.type === 'select') {
          setSelectedEdgeIds((prev) => {
            if (change.selected === prev.has(change.id)) return prev
            const next = new Set(prev)
            if (change.selected) next.add(change.id)
            else next.delete(change.id)
            return next
          })
        }
      }
    },
    [removeEdgeById]
  )

  const onConnect = useCallback(
    (connection: Connection) => {
      const e = connectionToEdgeDef(connection)
      addEdge(e.from, e.fromOutput ?? 'out', e.to, e.toInput)
    },
    [addEdge]
  )

  // The one guard the old drag-to-connect flow had (App.tsx's handlePortMouseUp
  // ignored a drag back onto its own source node) — reject self-loops.
  const isValidConnection = useCallback((connection: Connection | Edge) => {
    return connection.source !== connection.target
  }, [])

  return {
    nodes,
    edges,
    flowNodes,
    flowEdges,
    addNode,
    updateParam,
    deleteNode,
    duplicateNode,
    addEdge,
    removeEdgeById,
    onNodesChange,
    onEdgesChange,
    onConnect,
    isValidConnection,
  }
}
