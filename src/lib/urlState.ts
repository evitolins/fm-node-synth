import type { NodeDef, EdgeDef } from '../types'

interface SerializedGraph {
  v: 1
  nodes: NodeDef[]
  edges: EdgeDef[]
}

const HASH_KEY = 's'

function toBase64Url(json: string): string {
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(s: string): string {
  const base64 = s.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

function isValidNode(n: unknown): n is NodeDef {
  if (typeof n !== 'object' || n === null) return false
  const node = n as Record<string, unknown>
  return (
    typeof node.id === 'string' &&
    typeof node.type === 'string' &&
    typeof node.x === 'number' &&
    typeof node.y === 'number' &&
    typeof node.params === 'object' &&
    node.params !== null
  )
}

function isValidEdge(e: unknown): e is EdgeDef {
  if (typeof e !== 'object' || e === null) return false
  const edge = e as Record<string, unknown>
  return typeof edge.from === 'string' && typeof edge.to === 'string' && typeof edge.toInput === 'string'
}

export function encodeGraphHash(nodes: NodeDef[], edges: EdgeDef[]): string {
  const payload: SerializedGraph = { v: 1, nodes, edges }
  return `${HASH_KEY}=${toBase64Url(JSON.stringify(payload))}`
}

// Reads the graph encoded in the current URL hash, if any. Returns null on a
// missing, corrupt, or unrecognized hash (e.g. a hand-edited or truncated
// shared link) so callers can fall back to the default demo graph.
export function decodeGraphFromUrl(): { nodes: NodeDef[]; edges: EdgeDef[] } | null {
  const hash = window.location.hash.replace(/^#/, '')
  const encoded = new URLSearchParams(hash).get(HASH_KEY)
  if (!encoded) return null
  try {
    const parsed = JSON.parse(fromBase64Url(encoded)) as Partial<SerializedGraph>
    if (parsed.v !== 1 || !Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) return null
    if (!parsed.nodes.every(isValidNode) || !parsed.edges.every(isValidEdge)) return null
    return { nodes: parsed.nodes, edges: parsed.edges }
  } catch {
    return null
  }
}

export function writeGraphToUrl(nodes: NodeDef[], edges: EdgeDef[]): void {
  const url = `${window.location.pathname}${window.location.search}#${encodeGraphHash(nodes, edges)}`
  window.history.replaceState(null, '', url)
}
