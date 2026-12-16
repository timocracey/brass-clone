import { io, type Socket } from 'socket.io-client';
import type {
  Card,
  Era,
  GameAction,
  GameState,
  PlayerState,
  PublicGameState,
} from '@brass-clone/engine';

export interface PublicRoomSeat {
  seatIndex: number;
  playerId: string;
  playerName: string;
  isBot: boolean;
  connected: boolean;
}

export interface RoomLogEntry {
  id: number;
  era: Era;
  round: number;
  playerId?: string;
  kind: 'action' | 'system';
  message: string;
}

export interface PublicRoomSummary {
  roomCode: string;
  maxPlayers: 2 | 3 | 4;
  includeBot: boolean;
  hostPlayerId: string;
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  seats: PublicRoomSeat[];
  canUndo: boolean;
  logs: RoomLogEntry[];
}

export interface PersonalizedRoomUpdate {
  room: PublicRoomSummary;
  publicState: PublicGameState | null;
}

export interface MultiplayerSession {
  roomCode: string;
  playerId: string;
  seatIndex: number;
  playerName: string;
  reconnectToken: string;
}

export type AckResponse<T> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

export interface RoomJoinAckData {
  roomCode: string;
  playerId: string;
  seatIndex: number;
  reconnectToken: string;
  update: PersonalizedRoomUpdate;
}

const SESSION_STORAGE_KEY = 'iron_and_canal_mp_session_v1';

export function getServerUrl(): string {
  const configured = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';
  const trimmed = configured.trim().replace(/\/+$/, '');
  return trimmed.length > 0 ? trimmed : 'http://localhost:3001';
}

export function createMultiplayerSocket(url = getServerUrl()): Socket {
  return io(url, {
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 600,
    transports: ['websocket', 'polling'],
  });
}

export function loadSavedSession(): MultiplayerSession | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MultiplayerSession>;
    if (
      typeof parsed.roomCode === 'string' &&
      typeof parsed.playerId === 'string' &&
      typeof parsed.seatIndex === 'number' &&
      typeof parsed.playerName === 'string' &&
      typeof parsed.reconnectToken === 'string'
    ) {
      return parsed as MultiplayerSession;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSession(session: MultiplayerSession): void {
  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function clearSavedSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function emitWithAck<TPayload, TRes extends object>(
  socket: Socket,
  event: string,
  payload: TPayload,
  timeoutMs = 8000,
): Promise<TRes> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(
        new Error(
          `Request "${event}" timed out. Check that the multiplayer server is running at ${getServerUrl()}.`,
        ),
      );
    }, timeoutMs);

    socket.emit(event, payload, (response: AckResponse<TRes>) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (!response) {
        reject(new Error(`Empty server response for "${event}".`));
        return;
      }
      if (!response.ok) {
        reject(new Error(response.error || `Server rejected "${event}".`));
        return;
      }
      resolve(response);
    });
  });
}

export function emitCreateRoom(
  socket: Socket,
  payload: {
    playerName: string;
    maxPlayers: 2 | 3 | 4;
    includeBot?: boolean;
    botCount?: number;
  },
): Promise<RoomJoinAckData> {
  return emitWithAck<typeof payload, RoomJoinAckData>(
    socket,
    'create_room',
    payload,
  );
}

export function emitJoinRoom(
  socket: Socket,
  payload: {
    roomCode: string;
    playerName: string;
    reconnectToken?: string;
  },
): Promise<RoomJoinAckData> {
  return emitWithAck<typeof payload, RoomJoinAckData>(
    socket,
    'join_room',
    payload,
  );
}

export function emitStartGame(
  socket: Socket,
  payload: { roomCode: string; playerId: string; fillWithBots?: boolean },
): Promise<{ roomCode: string }> {
  return emitWithAck<typeof payload, { roomCode: string }>(
    socket,
    'start_game',
    payload,
  );
}

export function emitSubmitAction(
  socket: Socket,
  payload: { roomCode: string; playerId: string; action: GameAction },
): Promise<{ roomCode: string }> {
  return emitWithAck<typeof payload, { roomCode: string }>(
    socket,
    'submit_action',
    payload,
  );
}

export function emitUndoTurn(
  socket: Socket,
  payload: { roomCode: string; playerId: string },
): Promise<{ roomCode: string }> {
  return emitWithAck<typeof payload, { roomCode: string }>(
    socket,
    'undo_turn',
    payload,
  );
}

/**
 * Reconstructs a GameState view sufficient for running `getLegalActions` for
 * the local viewer using only their sanitized `PublicGameState`.
 * Opponent hands/discards and draw deck remain hidden (empty placeholders).
 */
export function publicStateToLegalActionState(
  publicState: PublicGameState,
): GameState {
  const players: PlayerState[] = [
    publicState.viewer,
    ...publicState.opponents.map((opp) => ({
      id: opp.id,
      name: opp.name,
      color: opp.color,
      money: opp.money,
      incomeSpaces: opp.incomeSpaces,
      vp: opp.vp,
      moneySpentThisRound: opp.moneySpentThisRound,
      hand: [] as Card[],
      discard: [] as Card[],
      mat: opp.mat,
    })),
  ];

  const wildLocationStack: Card[] = Array.from(
    { length: publicState.wildLocationCount },
    (_, i) => ({
      id: `public_wild_loc_${i}`,
      kind: 'WILD_LOCATION' as const,
    }),
  );

  const wildIndustryStack: Card[] = Array.from(
    { length: publicState.wildIndustryCount },
    (_, i) => ({
      id: `public_wild_ind_${i}`,
      kind: 'WILD_INDUSTRY' as const,
    }),
  );

  return {
    seed: 0,
    era: publicState.era,
    phase: publicState.phase,
    round: publicState.round,
    maxRounds: publicState.maxRounds,
    turnOrder: publicState.turnOrder,
    currentTurnIndex: publicState.currentTurnIndex,
    actionsRemainingThisTurn: publicState.actionsRemainingThisTurn,
    players,
    drawDeck: [],
    wildLocationStack,
    wildIndustryStack,
    boardTiles: publicState.boardTiles,
    merchantSpaces: publicState.merchantSpaces,
    builtLinks: publicState.builtLinks,
    coalMarket: publicState.coalMarket,
    ironMarket: publicState.ironMarket,
    eraSummaries: publicState.eraSummaries ?? [],
    pendingFreeDevelop: publicState.pendingFreeDevelop ?? null,
    winners: publicState.winners,
  };
}
