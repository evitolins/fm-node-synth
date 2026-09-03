import React, { createContext, useContext } from 'react'
import type { NodeDef, EdgeDef } from '../types'

export interface GraphContextValue {
  nodes: NodeDef[]
  edges: EdgeDef[]
  ccValues: ReadonlyMap<string, number>
  playingAudioIds: Set<string>
  playingSynthIds: Set<string>
  learningNodeId: string | null
  onUpdateParam: (id: string, key: string, val: number) => void
  onDelete: (id: string) => void
  onDuplicate: (id: string) => void
  onToggleAudio: (id: string) => void
  onToggleSynth: (id: string) => void
  onStartLearning: (id: string) => void
}

const GraphContext = createContext<GraphContextValue | null>(null)

export const GraphContextProvider: React.FC<{ value: GraphContextValue; children: React.ReactNode }> = ({
  value,
  children,
}) => <GraphContext.Provider value={value}>{children}</GraphContext.Provider>

export function useGraphContext(): GraphContextValue {
  const ctx = useContext(GraphContext)
  if (!ctx) throw new Error('useGraphContext must be used within a GraphContextProvider')
  return ctx
}
