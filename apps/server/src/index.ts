import { createServer } from 'node:http';
import express from 'express';
import { Server } from 'socket.io';
import { ENGINE_VERSION, type GameAction } from '@brass-clone/engine';
import {
  RoomManager,
  type PersonalizedRoomUpdate,
  type RoomState,
} from './roomManager.js';

export interface CreateRoomPayload {
  playerName: string;
  maxPlayers: 2 | 3 | 4;
  includeBot?: boolean;
  botCount?: number;
}

export interface JoinRoomPayload {
  roomCode: string;
  playerName: string;
  reconnectToken?: string;
}

export interface StartGamePayload {
  roomCode: string;
  playerId: string;
  fillWithBots?: boolean;
}

export interface SubmitActionPayload {
  roomCode: string;
  playerId: string;
  action: GameAction;
}

export interface UndoTurnPayload {
  roomCode: string;
  playerId: string;
}

export interface LeaveRoomPayload {
  roomCode: string;
}

export type AckResponse<T> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '0.0.0.0';
const DEFAULT_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
];
const configuredOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  : [];
const allowAllOrigins = configuredOrigins.includes('*');
const allowedOrigins = new Set([...DEFAULT_ORIGINS, ...configuredOrigins]);

function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  if (allowAllOrigins) return true;
  return allowedOrigins.has(origin.replace(/\/+$/, ''));
}

const app = express();
app.use(express.json());
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', allowAllOrigins ? '*' : origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

const roomManager = new RoomManager();

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    engineVersion: ENGINE_VERSION,
    rooms: roomManager.getRoomCount(),
  });
});

app.get('/api/rooms/:roomCode', (req, res) => {
  const room = roomManager.getRoom(req.params.roomCode);
  if (!room) {
    res.status(404).json({ error: 'Room not found' });
    return;
  }
  res.json(roomManager.toPublicRoomSummary(room));
});

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: allowAllOrigins ? '*' : Array.from(allowedOrigins),
    methods: ['GET', 'POST'],
  },
});

const botTimers = new Map<string, NodeJS.Timeout>();

function clearBotTimer(roomCode: string): void {
  const existing = botTimers.get(roomCode);
  if (existing) {
    clearTimeout(existing);
    botTimers.delete(roomCode);
  }
}

function broadcastRoomState(room: RoomState): void {
  for (const seat of room.seats) {
    if (seat.isBot || !seat.socketId) continue;
    const payload: PersonalizedRoomUpdate = roomManager.buildPersonalizedUpdate(
      room,
      seat.playerId,
    );
    io.to(seat.socketId).emit('room_state', payload);
  }
}

function scheduleBotIfNeeded(room: RoomState): void {
  const botId = roomManager.isActivePlayerBot(room);
  if (!botId) {
    clearBotTimer(room.roomCode);
    return;
  }

  if (botTimers.has(room.roomCode)) return;

  const timer = setTimeout(() => {
    botTimers.delete(room.roomCode);
    try {
      const updated = roomManager.runNextBotAction(room.roomCode);
      if (!updated) return;
      broadcastRoomState(updated);
      scheduleBotIfNeeded(updated);
    } catch (err) {
      console.error(`Bot error in room ${room.roomCode}:`, err);
    }
  }, 450);

  botTimers.set(room.roomCode, timer);
}

io.on('connection', (socket) => {
  socket.on(
    'create_room',
    (
      payload: CreateRoomPayload,
      ack?: (
        res: AckResponse<{
          roomCode: string;
          playerId: string;
          seatIndex: number;
          reconnectToken: string;
          update: PersonalizedRoomUpdate;
        }>,
      ) => void,
    ) => {
      try {
        const result = roomManager.createRoom({
          playerName: payload.playerName,
          maxPlayers: payload.maxPlayers,
          includeBot: payload.includeBot,
          botCount: payload.botCount,
          socketId: socket.id,
        });
        socket.join(result.room.roomCode);
        const update = roomManager.buildPersonalizedUpdate(
          result.room,
          result.playerId,
        );
        broadcastRoomState(result.room);
        ack?.({
          ok: true,
          roomCode: result.room.roomCode,
          playerId: result.playerId,
          seatIndex: result.seatIndex,
          reconnectToken: result.reconnectToken,
          update,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Create room failed';
        ack?.({ ok: false, error: message });
      }
    },
  );

  socket.on(
    'join_room',
    (
      payload: JoinRoomPayload,
      ack?: (
        res: AckResponse<{
          roomCode: string;
          playerId: string;
          seatIndex: number;
          reconnectToken: string;
          update: PersonalizedRoomUpdate;
        }>,
      ) => void,
    ) => {
      try {
        const result = roomManager.joinRoom({
          roomCode: payload.roomCode,
          playerName: payload.playerName,
          socketId: socket.id,
          reconnectToken: payload.reconnectToken,
        });
        socket.join(result.room.roomCode);
        const update = roomManager.buildPersonalizedUpdate(
          result.room,
          result.playerId,
        );
        broadcastRoomState(result.room);
        scheduleBotIfNeeded(result.room);
        ack?.({
          ok: true,
          roomCode: result.room.roomCode,
          playerId: result.playerId,
          seatIndex: result.seatIndex,
          reconnectToken: result.reconnectToken,
          update,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Join room failed';
        ack?.({ ok: false, error: message });
      }
    },
  );

  socket.on(
    'start_game',
    (
      payload: StartGamePayload,
      ack?: (res: AckResponse<{ roomCode: string }>) => void,
    ) => {
      try {
        const room = roomManager.startGame(
          payload.roomCode,
          payload.playerId,
          socket.id,
          Boolean(payload.fillWithBots),
        );
        broadcastRoomState(room);
        scheduleBotIfNeeded(room);
        ack?.({ ok: true, roomCode: room.roomCode });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Start game failed';
        ack?.({ ok: false, error: message });
      }
    },
  );

  socket.on(
    'submit_action',
    (
      payload: SubmitActionPayload,
      ack?: (res: AckResponse<{ roomCode: string }>) => void,
    ) => {
      try {
        const room = roomManager.submitAction(
          payload.roomCode,
          payload.playerId,
          payload.action,
          socket.id,
        );
        broadcastRoomState(room);
        scheduleBotIfNeeded(room);
        ack?.({ ok: true, roomCode: room.roomCode });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Action rejected';
        socket.emit('action_error', { error: message });
        ack?.({ ok: false, error: message });
      }
    },
  );

  socket.on(
    'undo_turn',
    (
      payload: UndoTurnPayload,
      ack?: (res: AckResponse<{ roomCode: string }>) => void,
    ) => {
      try {
        const room = roomManager.undoTurn(
          payload.roomCode,
          payload.playerId,
          socket.id,
        );
        clearBotTimer(room.roomCode);
        broadcastRoomState(room);
        ack?.({ ok: true, roomCode: room.roomCode });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Undo rejected';
        socket.emit('action_error', { error: message });
        ack?.({ ok: false, error: message });
      }
    },
  );

  socket.on('leave_room', (payload?: LeaveRoomPayload) => {
    if (payload?.roomCode) {
      socket.leave(payload.roomCode.trim().toUpperCase());
    }
    const affected = roomManager.handleDisconnect(socket.id);
    for (const room of affected) {
      broadcastRoomState(room);
    }
  });

  socket.on('disconnect', () => {
    const affected = roomManager.handleDisconnect(socket.id);
    for (const room of affected) {
      broadcastRoomState(room);
    }
  });
});

httpServer.listen(PORT, HOST, () => {
  console.log(
    `Iron & Canal server listening on http://${HOST}:${PORT} (engine v${ENGINE_VERSION})`,
  );
});
