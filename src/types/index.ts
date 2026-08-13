export type NodeType = 'sine' | 'square' | 'ease-in-out' | 'sum' | 'multiply' | 'constant' | 'output' | 'audio-out'

export interface NodeDef {
  id: string
  type: NodeType
  x: number
  y: number
  params: Record<string, number>
}

export interface EdgeDef {
  from: string
  to: string
  toInput: string
}

export interface NodeTemplate {
  label: string
  inputs: string[]
  params: string[]
  color: string
}
