import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import {
  PLAYER_COLORS,
  applyAction,
  chooseBotAction,
  createInitialGame,
  sanitizeStateForPlayer,
  type Era,
  type GameAction,
  type GameState,
  type PublicGameState,
} from '@brass-clone/engine';

export interface RoomSeat {
  seatIndex: number;
  playerId: string;
  playerName: string;
  isBot: boolean;
  connected: boolean;
  socketId: string | null;
  reconnectToken: string;
}

export interface RoomLogEntry {
  id: number;
  era: Era;
  round: number;
  playerId?: string;
  kind: 'action' | 'system';
  message: string;
}

export interface TurnSnapshot {
  gameState: GameState;
  logsCount: number;
}

export interface RoomState {
  roomCode: string;
  maxPlayers: 2 | 3 | 4;
  includeBot: boolean;
  hostPlayerId: string;
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  seats: RoomSeat[];
  gameState: GameState | null;
  turnStartSnapshot: TurnSnapshot | null;
  actionsTakenThisTurn: number;
  logs: RoomLogEntry[];
  nextLogId: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicRoomSummary {
  roomCode: string;
  maxPlayers: 2 | 3 | 4;
  includeBot: boolean;
  hostPlayerId: string;
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  seats: {
    seatIndex: number;
    playerId: string;
    playerName: string;
    isBot: boolean;
    connected: boolean;
  }[];
  canUndo: boolean;
  logs: RoomLogEntry[];
}

export interface PersonalizedRoomUpdate {
  room: PublicRoomSummary;
  publicState: PublicGameState | null;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const BOT_NAMES = ['FoundryBot', 'IronBot', 'CanalBot'] as const;

function getNextBotName(existingSeats: RoomSeat[]): string {
  const used = new Set(existingSeats.map((s) => s.playerName));
  for (const name of BOT_NAMES) {
    if (!used.has(name)) return name;
  }
  return `AutoBot ${existingSeats.length + 1}`;
}

function generateRoomCode(existing: Set<string>): string {
  for (let attempt = 0; attempt < 200; attempt++) {
    const bytes = randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    if (!existing.has(code)) return code;
  }
  throw new Error('Failed to generate unique room code.');
}

function generateToken(): string {
  return randomBytes(16).toString('hex');
}

function formatActionSummary(action: GameAction, playerName: string): string {
  switch (action.type) {
    case 'BUILD':
      return `${playerName} built ${action.industryType} in ${action.cityId} (slot ${action.slotIndex + 1}).`;
    case 'NETWORK':
      return `${playerName} laid ${action.edgeIds.length} link(s): ${action.edgeIds.join(' & ')}.`;
    case 'DEVELOP':
      return `${playerName} developed ${action.industries.join(' & ')}.`;
    case 'SELL':
      return `${playerName} sold ${action.sales.length} tile(s) (${action.sales
        .map((s) => `${s.cityId} → ${s.merchantId}`)
        .join(', ')}).`;
    case 'LOAN':
      return `${playerName} took a £30 Loan (-3 income levels).`;
    case 'SCOUT':
      return `${playerName} scouted Wild Location & Wild Industry cards.`;
    case 'PASS':
      return `${playerName} passed.`;
    case 'FREE_DEVELOP':
      return action.industryType
        ? `${playerName} used Gloucester's Free Develop on ${action.industryType}.`
        : `${playerName} skipped Gloucester's Free Develop.`;
  }
}

export function getDefaultPersistencePath(): string {
  if (process.env.ROOMS_DATA_PATH && process.env.ROOMS_DATA_PATH.trim()) {
    return path.resolve(process.env.ROOMS_DATA_PATH.trim());
  }
  const thisDir = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(thisDir, '../data/rooms.json');
}

export class RoomManager {
  private rooms = new Map<string, RoomState>();
  private readonly persistencePath: string;

  constructor(persistencePath = getDefaultPersistencePath()) {
    this.persistencePath = persistencePath;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.persistencePath)) return;
      const raw = fs.readFileSync(this.persistencePath, 'utf8');
      if (!raw.trim()) return;
      const parsed = JSON.parse(raw) as Record<string, RoomState>;
      for (const [code, room] of Object.entries(parsed)) {
        // Reset live socket connections across server restarts
        room.seats = room.seats.map((seat) => ({
          ...seat,
          connected: seat.isBot,
          socketId: null,
        }));
        if (room.gameState) {
          if (!room.gameState.eraSummaries) {
            room.gameState.eraSummaries = [];
          }
          if (room.gameState.pendingFreeDevelop === undefined) {
            room.gameState.pendingFreeDevelop = null;
          }
          room.gameState.players = room.gameState.players.map((p, idx) => ({
            ...p,
            color: p.color ?? PLAYER_COLORS[idx % PLAYER_COLORS.length],
          }));
        }
        this.rooms.set(code, room);
      }
    } catch (err) {
      console.error('Failed to load rooms from disk:', err);
    }
  }

  private saveToDisk(): void {
    try {
      const dir = path.dirname(this.persistencePath);
      fs.mkdirSync(dir, { recursive: true });
      const data: Record<string, RoomState> = {};
      for (const [code, room] of this.rooms.entries()) {
        data[code] = room;
      }
      const tempPath = `${this.persistencePath}.tmp`;
      fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
      fs.renameSync(tempPath, this.persistencePath);
    } catch (err) {
      console.error('Failed to persist rooms to disk:', err);
    }
  }

  public getRoom(roomCode: string): RoomState | undefined {
    return this.rooms.get(roomCode.trim().toUpperCase());
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public toPublicRoomSummary(room: RoomState): PublicRoomSummary {
    const canUndo =
      room.status === 'PLAYING' &&
      room.gameState?.phase === 'ACTIVE' &&
      room.actionsTakenThisTurn === 1 &&
      room.turnStartSnapshot !== null;

    return {
      roomCode: room.roomCode,
      maxPlayers: room.maxPlayers,
      includeBot: room.includeBot,
      hostPlayerId: room.hostPlayerId,
      status: room.status,
      seats: room.seats.map((s) => ({
        seatIndex: s.seatIndex,
        playerId: s.playerId,
        playerName: s.playerName,
        isBot: s.isBot,
        connected: s.connected,
      })),
      canUndo,
      logs: room.logs,
    };
  }

  public buildPersonalizedUpdate(
    room: RoomState,
    playerId: string,
  ): PersonalizedRoomUpdate {
    return {
      room: this.toPublicRoomSummary(room),
      publicState: room.gameState
        ? sanitizeStateForPlayer(room.gameState, playerId)
        : null,
    };
  }

  public createRoom(params: {
    playerName: string;
    maxPlayers: number;
    includeBot?: boolean;
    botCount?: number;
    socketId: string;
  }): {
    room: RoomState;
    playerId: string;
    seatIndex: number;
    reconnectToken: string;
  } {
    const cleanName = params.playerName.trim();
    if (!cleanName) {
      throw new Error('Player name is required.');
    }
    if (
      params.maxPlayers !== 2 &&
      params.maxPlayers !== 3 &&
      params.maxPlayers !== 4
    ) {
      throw new Error('maxPlayers must be 2, 3, or 4.');
    }

    const roomCode = generateRoomCode(new Set(this.rooms.keys()));
    const now = new Date().toISOString();
    const reconnectToken = generateToken();
    const requestedBots =
      typeof params.botCount === 'number'
        ? Math.max(0, Math.min(params.maxPlayers - 1, Math.floor(params.botCount)))
        : params.includeBot
          ? 1
          : 0;
    const includeBot = requestedBots > 0;

    const seats: RoomSeat[] = [
      {
        seatIndex: 0,
        playerId: 'player_1',
        playerName: cleanName,
        isBot: false,
        connected: true,
        socketId: params.socketId,
        reconnectToken,
      },
    ];

    for (let b = 0; b < requestedBots; b++) {
      const seatIndex = seats.length;
      seats.push({
        seatIndex,
        playerId: `player_${seatIndex + 1}`,
        playerName: getNextBotName(seats),
        isBot: true,
        connected: true,
        socketId: null,
        reconnectToken: `bot_${seatIndex + 1}`,
      });
    }

    const botSummary =
      requestedBots > 0
        ? `, ${requestedBots} AI bot${requestedBots > 1 ? 's' : ''}`
        : '';

    const room: RoomState = {
      roomCode,
      maxPlayers: params.maxPlayers,
      includeBot,
      hostPlayerId: 'player_1',
      status: 'WAITING',
      seats,
      gameState: null,
      turnStartSnapshot: null,
      actionsTakenThisTurn: 0,
      logs: [
        {
          id: 1,
          era: 'CANAL',
          round: 1,
          kind: 'system',
          message: `Room ${roomCode} created by ${cleanName} (${params.maxPlayers} seats${botSummary}).`,
        },
      ],
      nextLogId: 2,
      createdAt: now,
      updatedAt: now,
    };

    this.rooms.set(roomCode, room);
    this.saveToDisk();

    return {
      room,
      playerId: 'player_1',
      seatIndex: 0,
      reconnectToken,
    };
  }

  public joinRoom(params: {
    roomCode: string;
    playerName: string;
    socketId: string;
    reconnectToken?: string;
  }): {
    room: RoomState;
    playerId: string;
    seatIndex: number;
    reconnectToken: string;
    autoStarted: boolean;
  } {
    const code = params.roomCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      throw new Error(`Room "${code}" not found.`);
    }

    const cleanName = params.playerName.trim();
    if (!cleanName && !params.reconnectToken) {
      throw new Error('Player name is required.');
    }

    // Check reconnect by token first, then by disconnected seat name
    const tokenSeat = params.reconnectToken
      ? room.seats.find(
          (s) => !s.isBot && s.reconnectToken === params.reconnectToken,
        )
      : undefined;

    if (tokenSeat) {
      tokenSeat.connected = true;
      tokenSeat.socketId = params.socketId;
      room.updatedAt = new Date().toISOString();
      this.saveToDisk();
      return {
        room,
        playerId: tokenSeat.playerId,
        seatIndex: tokenSeat.seatIndex,
        reconnectToken: tokenSeat.reconnectToken,
        autoStarted: false,
      };
    }

    const nameSeat =
      cleanName.length > 0
        ? room.seats.find(
            (s) =>
              !s.isBot &&
              s.playerName.toLowerCase() === cleanName.toLowerCase(),
          )
        : undefined;

    if (nameSeat) {
      if (
        nameSeat.connected &&
        nameSeat.socketId &&
        nameSeat.socketId !== params.socketId
      ) {
        throw new Error(
          `A player named "${nameSeat.playerName}" is already connected in this room.`,
        );
      }
      nameSeat.connected = true;
      nameSeat.socketId = params.socketId;
      room.updatedAt = new Date().toISOString();
      this.saveToDisk();
      return {
        room,
        playerId: nameSeat.playerId,
        seatIndex: nameSeat.seatIndex,
        reconnectToken: nameSeat.reconnectToken,
        autoStarted: false,
      };
    }

    if (room.status !== 'WAITING') {
      throw new Error('Game has already started in this room.');
    }
    if (room.seats.length >= room.maxPlayers) {
      throw new Error('Room is already full.');
    }

    const seatIndex = room.seats.length;
    const playerId = `player_${seatIndex + 1}`;
    const reconnectToken = generateToken();

    room.seats.push({
      seatIndex,
      playerId,
      playerName: cleanName,
      isBot: false,
      connected: true,
      socketId: params.socketId,
      reconnectToken,
    });

    room.logs.push({
      id: room.nextLogId++,
      era: 'CANAL',
      round: 1,
      kind: 'system',
      message: `${cleanName} joined Seat ${seatIndex + 1}.`,
    });

    let autoStarted = false;
    if (room.seats.length === room.maxPlayers) {
      this.startRoomGameInternal(room);
      autoStarted = true;
    }

    room.updatedAt = new Date().toISOString();
    this.saveToDisk();

    return {
      room,
      playerId,
      seatIndex,
      reconnectToken,
      autoStarted,
    };
  }

  public startGame(
    roomCode: string,
    playerId: string,
    socketId?: string,
    fillWithBots = false,
  ): RoomState {
    const room = this.getRoom(roomCode);
    if (!room) {
      throw new Error(`Room "${roomCode}" not found.`);
    }
    if (room.hostPlayerId !== playerId) {
      throw new Error('Only the room host can start the game.');
    }
    const hostSeat = room.seats.find((s) => s.playerId === playerId);
    if (socketId && hostSeat && hostSeat.socketId !== socketId) {
      throw new Error('Socket does not match room host.');
    }
    if (room.status !== 'WAITING') {
      throw new Error('Game has already started.');
    }

    if (fillWithBots && room.seats.length < room.maxPlayers) {
      let added = 0;
      while (room.seats.length < room.maxPlayers) {
        const seatIndex = room.seats.length;
        const botName = getNextBotName(room.seats);
        room.seats.push({
          seatIndex,
          playerId: `player_${seatIndex + 1}`,
          playerName: botName,
          isBot: true,
          connected: true,
          socketId: null,
          reconnectToken: `bot_${seatIndex + 1}`,
        });
        added += 1;
      }
      if (added > 0) {
        room.includeBot = true;
        room.logs.push({
          id: room.nextLogId++,
          era: 'CANAL',
          round: 1,
          kind: 'system',
          message: `Filled ${added} open seat${added > 1 ? 's' : ''} with AI Bot${added > 1 ? 's' : ''}.`,
        });
      }
    }

    if (room.seats.length < 2) {
      throw new Error('At least 2 players are required to start.');
    }

    this.startRoomGameInternal(room);
    room.updatedAt = new Date().toISOString();
    this.saveToDisk();
    return room;
  }

  private startRoomGameInternal(room: RoomState): void {
    const names = room.seats.map((s) => s.playerName);
    const seed =
      room.roomCode
        .split('')
        .reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7) >>> 0;
    const initialGame = createInitialGame(names, seed);

    room.gameState = initialGame;
    room.status = 'PLAYING';
    room.turnStartSnapshot = null;
    room.actionsTakenThisTurn = 0;
    room.logs.push({
      id: room.nextLogId++,
      era: initialGame.era,
      round: initialGame.round,
      kind: 'system',
      message: `Game started with ${names.length} players! Canal Era Round 1: 1 action per player.`,
    });
  }

  public submitAction(
    roomCode: string,
    playerId: string,
    action: GameAction,
    socketId?: string,
  ): RoomState {
    const room = this.getRoom(roomCode);
    if (!room) {
      throw new Error(`Room "${roomCode}" not found.`);
    }
    if (room.status !== 'PLAYING' || !room.gameState) {
      throw new Error('Game is not currently active.');
    }

    const seat = room.seats.find((s) => s.playerId === playerId);
    if (!seat) {
      throw new Error(`Unknown seat ${playerId} in room ${roomCode}.`);
    }
    if (!seat.isBot && socketId && seat.socketId !== socketId) {
      throw new Error('Socket does not match seat owner.');
    }

    const prevState = room.gameState;
    if (prevState.phase !== 'ACTIVE') {
      throw new Error('Game is already finished.');
    }

    const expectedPlayerId = prevState.turnOrder[prevState.currentTurnIndex];
    if (expectedPlayerId !== playerId || action.playerId !== playerId) {
      throw new Error(`Not ${seat.playerName}'s turn.`);
    }

    const snapshotBefore: TurnSnapshot = {
      gameState: prevState,
      logsCount: room.logs.length,
    };

    const nextState = applyAction(prevState, action);

    room.logs.push({
      id: room.nextLogId++,
      era: prevState.era,
      round: prevState.round,
      playerId,
      kind: 'action',
      message: formatActionSummary(action, seat.playerName),
    });

    if (nextState.era !== prevState.era) {
      room.logs.push({
        id: room.nextLogId++,
        era: nextState.era,
        round: nextState.round,
        kind: 'system',
        message:
          'Canal Era ended! Level 1 tiles & canals cleared, scores tallied, Rail Era begins.',
      });
    } else if (nextState.round !== prevState.round) {
      room.logs.push({
        id: room.nextLogId++,
        era: nextState.era,
        round: nextState.round,
        kind: 'system',
        message: `Round ${nextState.round} started. Turn order updated by lowest money spent.`,
      });
    }

    if (nextState.phase === 'GAME_OVER') {
      room.status = 'FINISHED';
      const winnerNames = nextState.winners
        .map(
          (id) =>
            room.seats.find((s) => s.playerId === id)?.playerName ?? id,
        )
        .join(' & ');
      room.logs.push({
        id: room.nextLogId++,
        era: nextState.era,
        round: nextState.round,
        kind: 'system',
        message: `Game Over! Winner: ${winnerNames}.`,
      });
    }

    const turnChanged =
      nextState.currentTurnIndex !== prevState.currentTurnIndex ||
      nextState.round !== prevState.round ||
      nextState.era !== prevState.era ||
      nextState.phase !== prevState.phase;

    if (room.actionsTakenThisTurn === 0) {
      if (turnChanged) {
        room.turnStartSnapshot = null;
        room.actionsTakenThisTurn = 0;
      } else {
        room.turnStartSnapshot = snapshotBefore;
        room.actionsTakenThisTurn = 1;
      }
    } else if (turnChanged) {
      room.turnStartSnapshot = null;
      room.actionsTakenThisTurn = 0;
    }

    room.gameState = nextState;
    room.updatedAt = new Date().toISOString();
    this.saveToDisk();

    return room;
  }

  public undoTurn(
    roomCode: string,
    playerId: string,
    socketId?: string,
  ): RoomState {
    const room = this.getRoom(roomCode);
    if (!room) {
      throw new Error(`Room "${roomCode}" not found.`);
    }
    if (room.status !== 'PLAYING' || !room.gameState) {
      throw new Error('Game is not active.');
    }

    const seat = room.seats.find((s) => s.playerId === playerId);
    if (!seat) {
      throw new Error(`Unknown seat ${playerId}.`);
    }
    if (socketId && seat.socketId !== socketId) {
      throw new Error('Socket does not match seat owner.');
    }

    const activePlayerId =
      room.gameState.turnOrder[room.gameState.currentTurnIndex];
    if (activePlayerId !== playerId) {
      throw new Error('You can only undo during your own active turn.');
    }
    if (room.actionsTakenThisTurn !== 1 || !room.turnStartSnapshot) {
      throw new Error(
        'Undo is only available after Action 1 and before Action 2 is submitted.',
      );
    }

    room.gameState = room.turnStartSnapshot.gameState;
    room.logs = room.logs.slice(0, room.turnStartSnapshot.logsCount);
    room.turnStartSnapshot = null;
    room.actionsTakenThisTurn = 0;
    room.updatedAt = new Date().toISOString();
    this.saveToDisk();

    return room;
  }

  public isActivePlayerBot(room: RoomState): string | null {
    if (room.status !== 'PLAYING' || !room.gameState) return null;
    if (room.gameState.phase !== 'ACTIVE') return null;
    const activeId =
      room.gameState.turnOrder[room.gameState.currentTurnIndex];
    const seat = room.seats.find((s) => s.playerId === activeId);
    return seat?.isBot ? activeId : null;
  }

  public runNextBotAction(roomCode: string): RoomState | null {
    const room = this.getRoom(roomCode);
    if (!room || !room.gameState) return null;
    const botId = this.isActivePlayerBot(room);
    if (!botId) return null;
    const action = chooseBotAction(room.gameState, botId);
    return this.submitAction(roomCode, botId, action);
  }

  public handleDisconnect(socketId: string): RoomState[] {
    const touched: RoomState[] = [];
    for (const room of this.rooms.values()) {
      let changed = false;
      for (const seat of room.seats) {
        if (!seat.isBot && seat.socketId === socketId) {
          seat.connected = false;
          seat.socketId = null;
          changed = true;
        }
      }
      if (changed) {
        room.updatedAt = new Date().toISOString();
        touched.push(room);
      }
    }
    if (touched.length > 0) {
      this.saveToDisk();
    }
    return touched;
  }
}
