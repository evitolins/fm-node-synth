export type NodeType =
  | 'sine'
  | 'square'
  | 'ease-in-out'
  | 'sum'
  | 'multiply'
  | 'constant'
  | 'output'
  | 'audio-out'
  | 'midi-note'
  | 'midi-cc'
  | 'envelope'
  | 'synth-out'
  | 'clamp'
  | 'remap'
  | 'round'
  | 'floor'
  | 'ceil'

export interface NodeDef {
  id: string
  type: NodeType
  x: number
  y: number
  params: Record<string, number>
}

export interface EdgeDef {
  from: string
  // Which of the source node's outputs this wire carries — optional and
  // defaults to 'out' wherever it's read, so edges from before multi-output
  // nodes existed (including ones already saved in shared URLs) keep working
  // unchanged with no migration.
  fromOutput?: string
  to: string
  toInput: string
}
