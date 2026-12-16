import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { ENGINE_VERSION } from '@brass-clone/engine';

export interface ServerToClientEvents {
  pong: (timestamp: number) => void;
}

export interface ClientToServerEvents {
  ping: () => void;
}

const port = Number(process.env.PORT ?? 3001);
const clientOrigin = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';

const httpServer = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', engineVersion: ENGINE_VERSION }));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: clientOrigin,
    methods: ['GET', 'POST'],
  },
});

io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  socket.on('ping', () => {
    socket.emit('pong', Date.now());
  });

  socket.on('disconnect', (reason) => {
    console.log(`Client disconnected: ${socket.id} (${reason})`);
  });
});

httpServer.listen(port, () => {
  console.log(
    `Server listening on http://localhost:${port} (engine v${ENGINE_VERSION})`,
  );
});
