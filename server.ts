import { createServer } from 'http'
import { parse } from 'url'
import next from 'next'
import { Server as SocketIO } from 'socket.io'
import { setSocketIO } from './src/server/events/websocket'

const dev = process.env.NODE_ENV !== 'production'
const hostname = process.env.HOST ?? 'localhost'
const port = parseInt(process.env.PORT ?? '3000', 10)

const app = next({ dev, hostname, port })
const handle = app.getRequestHandler()

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url ?? '/', true)
    handle(req, res, parsedUrl)
  })

  const io = new SocketIO(httpServer, {
    cors: { origin: process.env.NEXTAUTH_URL ?? 'http://localhost:3000', methods: ['GET', 'POST'] },
    path: '/api/socket',
  })

  setSocketIO(io)

  io.on('connection', (socket) => {
    console.log(`[WS] Client connected: ${socket.id}`)
    socket.on('disconnect', () => {
      console.log(`[WS] Client disconnected: ${socket.id}`)
    })
  })

  httpServer.listen(port, () => {
    console.log(`> Ready on http://${hostname}:${port}`)
  })
})
