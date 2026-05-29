'use client'

import { useEffect, useRef, useCallback } from 'react'
import { io, Socket } from 'socket.io-client'
import type { WebSocketEvent } from '@/server/events/websocket'

type EventHandler = (event: WebSocketEvent) => void

export function useSocket(onEvent: EventHandler) {
  const socketRef = useRef<Socket | null>(null)
  const handlerRef = useRef(onEvent)
  handlerRef.current = onEvent

  useEffect(() => {
    const socket = io({ path: '/api/socket', transports: ['websocket', 'polling'] })
    socketRef.current = socket

    socket.on('mainique:event', (event: WebSocketEvent) => {
      handlerRef.current(event)
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [])

  const emit = useCallback((event: WebSocketEvent) => {
    socketRef.current?.emit('mainique:event', event)
  }, [])

  return { emit }
}
