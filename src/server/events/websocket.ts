// WebSocket events for real-time dashboard updates
// Only used for critical real-time events: new sales, credit payments, daily closures

export type WebSocketEvent =
  | { type: 'SALE_CREATED'; data: { saleId: string; total: number; paymentMethod: string; userId: string } }
  | { type: 'CREDIT_PAYMENT'; data: { creditId: string; clientName: string; amount: number } }
  | { type: 'DAILY_CLOSURE'; data: { date: string; totalSales: number } }
  | { type: 'CREDIT_OVERDUE'; data: { creditId: string; clientName: string; pendingAmount: number } }

// Server-side: emit events through socket.io
// These are called from services when important events occur

let ioInstance: unknown = null

export function setSocketIO(io: unknown): void {
  ioInstance = io
}

export function emitEvent(event: WebSocketEvent): void {
  if (!ioInstance) return
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (ioInstance as any).emit('mainique:event', event)
  } catch {
    // Non-fatal
  }
}
