import { useState, type FormEvent } from 'react';
import {
  getServerUrl,
  type MultiplayerSession,
  type PublicRoomSummary,
} from '../multiplayerClient';
import { getPlayerPalette } from '../uiUtils';

interface MultiplayerLobbyProps {
  connected: boolean;
  busy: boolean;
  error: string | null;
  room: PublicRoomSummary | null;
  session: MultiplayerSession | null;
  savedSession: MultiplayerSession | null;
  onDismissError: () => void;
  onCreateRoom: (params: {
    playerName: string;
    maxPlayers: 2 | 3 | 4;
    botCount: number;
  }) => void;
  onJoinRoom: (params: { roomCode: string; playerName: string }) => void;
  onReconnectSaved: () => void;
  onDiscardSaved: () => void;
  onStartGame: (fillWithBots?: boolean) => void;
  onLeaveRoom: () => void;
  onBackToLocal: () => void;
}

export function MultiplayerLobby({
  connected,
  busy,
  error,
  room,
  session,
  savedSession,
  onDismissError,
  onCreateRoom,
  onJoinRoom,
  onReconnectSaved,
  onDiscardSaved,
  onStartGame,
  onLeaveRoom,
  onBackToLocal,
}: MultiplayerLobbyProps) {
  const [createName, setCreateName] = useState(
    () => savedSession?.playerName ?? 'Industrialist',
  );
  const [maxPlayers, setMaxPlayers] = useState<2 | 3 | 4>(2);
  const [botCount, setBotCount] = useState<number>(0);

  const [joinName, setJoinName] = useState(
    () => savedSession?.playerName ?? 'Magnate',
  );
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const serverUrl = getServerUrl();

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!createName.trim() || busy || !connected) return;
    onCreateRoom({
      playerName: createName.trim(),
      maxPlayers,
      botCount: Math.min(botCount, maxPlayers - 1),
    });
  };

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim() || !joinName.trim() || busy || !connected) return;
    onJoinRoom({
      roomCode: joinCode.trim().toUpperCase(),
      playerName: joinName.trim(),
    });
  };

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in non-secure contexts
    }
  };

  const isHost = Boolean(
    room && session && room.hostPlayerId === session.playerId,
  );
  const canHostStart = Boolean(
    isHost && room && room.status === 'WAITING' && room.seats.length >= 2,
  );

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 px-4 py-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-800 bg-stone-900/90 px-5 py-4 shadow-xl">
        <div>
          <h1 className="text-lg font-bold tracking-wide text-amber-300">
            Online Multiplayer Lobby
          </h1>
          <p className="mt-0.5 text-xs text-stone-400">
            Authoritative Socket.IO rooms with per-player hidden hands, turn
            validation, and server-side undo.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              connected
                ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
                : 'border-rose-500/40 bg-rose-950/50 text-rose-200'
            }`}
            title={`Server: ${serverUrl}`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connected ? 'bg-emerald-400' : 'animate-pulse bg-rose-400'
              }`}
            />
            <span>{connected ? 'Server Connected' : 'Connecting…'}</span>
          </div>
          <button
            type="button"
            onClick={onBackToLocal}
            className="rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-200 transition hover:border-stone-500 hover:bg-stone-700"
          >
            Back to Local
          </button>
        </div>
      </div>

      {/* Offline Hint */}
      {!connected && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-200">
          Waiting for the multiplayer server at{' '}
          <code className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-amber-300">
            {serverUrl}
          </code>
          . Start it locally with{' '}
          <code className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-stone-200">
            npm run dev:server
          </code>
          .
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-rose-500/60 bg-rose-950/60 px-4 py-3 text-xs text-rose-100 shadow-lg"
        >
          <div>
            <span className="font-bold uppercase tracking-wider text-rose-300">
              Multiplayer Error
            </span>
            <p className="mt-0.5">{error}</p>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="rounded px-1.5 py-0.5 text-rose-300 hover:bg-rose-900/60 hover:text-white"
            aria-label="Dismiss error"
          >
            ✕
          </button>
        </div>
      )}

      {/* Room Waiting View */}
      {room && session ? (
        <div className="flex flex-col gap-4 rounded-xl border border-stone-800 bg-stone-900/90 p-5 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                  Room Code
                </span>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="rounded-lg border border-amber-500/50 bg-stone-950 px-3.5 py-1.5 font-mono text-xl font-bold tracking-[0.2em] text-amber-300">
                    {room.roomCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-xs font-semibold text-stone-200 transition hover:border-amber-500/50 hover:bg-stone-700"
                  >
                    {copied ? 'Copied!' : 'Copy Code'}
                  </button>
                </div>
              </div>
              <div className="rounded-lg border border-stone-800 bg-stone-950/80 px-3 py-2 text-xs text-stone-300">
                <div>
                  Seats:{' '}
                  <strong className="text-stone-100">
                    {room.seats.length}/{room.maxPlayers}
                  </strong>
                </div>
                <div className="text-[11px] text-stone-400">
                  Status: <span className="text-amber-300">{room.status}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-900/60"
            >
              Leave Room
            </button>
          </div>

          {/* Seat Roster */}
          <div>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-400">
              Table Seats
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {Array.from({ length: room.maxPlayers }).map((_, idx) => {
                const seat = room.seats.find((s) => s.seatIndex === idx);
                if (!seat) {
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-lg border border-dashed border-stone-700 bg-stone-950/50 px-3.5 py-3 text-xs text-stone-500"
                    >
                      <span>Seat {idx + 1} — Open</span>
                      <span className="text-[11px]">Waiting for player…</span>
                    </div>
                  );
                }

                const palette = getPlayerPalette(seat.playerId);
                const isSelf = seat.playerId === session.playerId;
                const isSeatHost = seat.playerId === room.hostPlayerId;

                return (
                  <div
                    key={seat.playerId}
                    className={`flex items-center justify-between rounded-lg border px-3.5 py-3 text-xs ${
                      isSelf
                        ? `${palette.border} bg-stone-950/90 ring-1 ring-stone-600/40`
                        : 'border-stone-800 bg-stone-950/70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: palette.stroke }}
                      />
                      <div className="flex flex-col">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`font-bold ${palette.badgeText}`}>
                            {seat.playerName}
                          </span>
                          {isSelf && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                              You
                            </span>
                          )}
                          {isSeatHost && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                              Host
                            </span>
                          )}
                          {seat.isBot && (
                            <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                              AI Bot
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-stone-500">
                          Seat {seat.seatIndex + 1}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`flex items-center gap-1.5 text-[11px] font-medium ${
                        seat.connected ? 'text-emerald-300' : 'text-stone-500'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          seat.connected ? 'bg-emerald-400' : 'bg-stone-600'
                        }`}
                      />
                      {seat.connected ? 'Online' : 'Offline'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Start Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-800 bg-stone-950/80 px-4 py-3">
            <p className="text-xs text-stone-300">
              {room.seats.length < 2
                ? 'Share the room code with friends. The game starts automatically once all seats fill, or the host can start once 2+ players join.'
                : isHost
                  ? 'Ready to launch! Start now with current seats or wait for more players.'
                  : 'Waiting for the room host to start the match (or for all seats to fill).'}
            </p>
            {isHost && (
              <div className="flex flex-wrap items-center gap-2">
                {room.seats.length < room.maxPlayers && (
                  <button
                    type="button"
                    disabled={busy || !connected}
                    onClick={() => onStartGame(true)}
                    className="rounded-lg border border-cyan-400/70 bg-cyan-600/25 px-4 py-2 text-xs font-bold text-cyan-100 transition hover:bg-cyan-600/45 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {busy
                      ? 'Starting…'
                      : `Fill ${room.maxPlayers - room.seats.length} Open Seat${room.maxPlayers - room.seats.length > 1 ? 's' : ''} with Bots & Start`}
                  </button>
                )}
                <button
                  type="button"
                  disabled={!canHostStart || busy || !connected}
                  onClick={() => onStartGame(false)}
                  className="rounded-lg border border-emerald-400/70 bg-emerald-600/30 px-4 py-2 text-xs font-bold text-emerald-100 transition hover:bg-emerald-600/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {busy ? 'Starting…' : `Start Game (${room.seats.length}P)`}
                </button>
              </div>
            )}
          </div>

          {/* Lobby Event Log */}
          {room.logs.length > 0 && (
            <div className="rounded-lg border border-stone-800 bg-stone-950/60 p-3">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Room Activity
              </div>
              <div className="max-h-32 space-y-1 overflow-y-auto text-xs text-stone-300">
                {room.logs.map((entry) => (
                  <div key={entry.id} className="leading-snug">
                    • {entry.message}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Resume Saved Session Banner */}
          {savedSession && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-500/50 bg-cyan-950/35 px-5 py-3.5 shadow-lg">
              <div className="text-xs">
                <div className="font-bold text-cyan-200">
                  Active Session Found — Room {savedSession.roomCode}
                </div>
                <p className="mt-0.5 text-stone-300">
                  Reconnect as <strong>{savedSession.playerName}</strong> (Seat{' '}
                  {savedSession.seatIndex + 1}).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!connected || busy}
                  onClick={onReconnectSaved}
                  className="rounded-lg border border-cyan-400/70 bg-cyan-500/25 px-3.5 py-1.5 text-xs font-bold text-cyan-100 transition hover:bg-cyan-500/40 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {busy ? 'Reconnecting…' : 'Reconnect'}
                </button>
                <button
                  type="button"
                  onClick={onDiscardSaved}
                  className="rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-medium text-stone-300 hover:bg-stone-700"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Create & Join Forms */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Create Room Card */}
            <form
              onSubmit={handleCreateSubmit}
              className="flex flex-col gap-4 rounded-xl border border-stone-800 bg-stone-900/90 p-5 shadow-xl"
            >
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-amber-300">
                  Create a New Room
                </h2>
                <p className="mt-0.5 text-xs text-stone-400">
                  Host a 2–4 player match and share the 6-character invite code.
                </p>
              </div>

              <label className="flex flex-col gap-1.5 text-xs">
                <span className="font-semibold text-stone-300">Your Name</span>
                <input
                  type="text"
                  maxLength={24}
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder="Enter your name"
                  className="rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 placeholder-stone-500 focus:border-amber-500 focus:outline-none"
                  required
                />
              </label>

              <div className="flex flex-col gap-1.5 text-xs">
                <span className="font-semibold text-stone-300">
                  Player Count
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {([2, 3, 4] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => {
                        setMaxPlayers(count);
                        setBotCount((prev) => Math.min(prev, count - 1));
                      }}
                      className={`rounded-lg border px-3 py-2 font-semibold transition ${
                        maxPlayers === count
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-stone-700 bg-stone-950 text-stone-400 hover:border-stone-500 hover:text-stone-200'
                      }`}
                    >
                      {count} Players
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5 text-xs">
                <span className="font-semibold text-stone-300">
                  Pre-Fill AI Bots (0–{maxPlayers - 1})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: maxPlayers }, (_, n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setBotCount(n)}
                      className={`rounded-lg border px-3 py-1.5 font-semibold transition ${
                        botCount === n
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                          : 'border-stone-700 bg-stone-950 text-stone-400 hover:border-stone-500 hover:text-stone-200'
                      }`}
                    >
                      {n === 0 ? 'No Bots' : `${n} Bot${n > 1 ? 's' : ''}`}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={!connected || busy || !createName.trim()}
                className="mt-auto rounded-lg border border-amber-400/70 bg-amber-500/25 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-amber-100 transition hover:bg-amber-500/40 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? 'Creating Room…' : 'Create Room'}
              </button>
            </form>

            {/* Join Room Card */}
            <form
              onSubmit={handleJoinSubmit}
              className="flex flex-col gap-4 rounded-xl border border-stone-800 bg-stone-900/90 p-5 shadow-xl"
            >
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-300">
                  Join Existing Room
                </h2>
                <p className="mt-0.5 text-xs text-stone-400">
                  Enter an invite code to claim a seat or rejoin an active
                  match.
                </p>
              </div>

              <label className="flex flex-col gap-1.5 text-xs">
                <span className="font-semibold text-stone-300">Your Name</span>
                <input
                  type="text"
                  maxLength={24}
                  value={joinName}
                  onChange={(e) => setJoinName(e.target.value)}
                  placeholder="Enter your name"
                  className="rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 placeholder-stone-500 focus:border-emerald-500 focus:outline-none"
                  required
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs">
                <span className="font-semibold text-stone-300">Room Code</span>
                <input
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="e.g. X7K9P2"
                  className="rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 font-mono text-base uppercase tracking-[0.2em] text-stone-100 placeholder-stone-600 focus:border-emerald-500 focus:outline-none"
                  required
                />
              </label>

              <p className="text-[11px] leading-relaxed text-stone-400">
                Tip: To test multiplayer on one computer, open a second browser
                tab at the same URL and join with the room code.
              </p>

              <button
                type="submit"
                disabled={
                  !connected || busy || !joinName.trim() || !joinCode.trim()
                }
                className="mt-auto rounded-lg border border-emerald-400/70 bg-emerald-500/25 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-emerald-100 transition hover:bg-emerald-500/40 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? 'Joining Room…' : 'Join Room'}
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
