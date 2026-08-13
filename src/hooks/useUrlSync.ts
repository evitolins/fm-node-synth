import { useEffect } from 'react'
import type { NodeDef, EdgeDef } from '../types'
import { writeGraphToUrl } from '../lib/urlState'

const DEBOUNCE_MS = 500

// Keeps the URL hash in sync with the graph so the current URL can be
// shared/copied to reproduce it. Debounced and uses replaceState (not
// pushState) so neither typing a param nor dragging a node spams browser
// history with an entry per change.
export function useUrlSync(nodes: NodeDef[], edges: EdgeDef[]) {
  useEffect(() => {
    const timer = setTimeout(() => writeGraphToUrl(nodes, edges), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [nodes, edges])
}
