export type AiFlowState = 'done' | 'active' | 'todo' | 'error'

export interface AiFlowStep {
  id: string
  label: string
  state: AiFlowState
  hint?: string
}
