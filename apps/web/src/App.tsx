import { useEffect, useMemo, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import {
  CITY_BY_ID,
  applyAction,
  chooseBotAction,
  createInitialGame,
  getLegalActions,
  merchantSpaceKey,
  parseTileKey,
  sanitizeStateForPlayer,
  tileKey,
  type CityId,
  type GameAction,
  type GameState,
  type IndustryType,
  type PublicGameState,
  type SellTarget,
} from '@brass-clone/engine';
import { BoardMap, type ActionMode } from './components/BoardMap';
import { EraSummaryModal } from './components/EraSummaryModal';
import { FreeDevelopModal } from './components/FreeDevelopModal';
import { GameLog, type GameLogEntry } from './components/GameLog';
import { MarketAndEraBar, type GameMode } from './components/MarketAndEraBar';
import { MultiplayerLobby } from './components/MultiplayerLobby';
import {
  PlayerDashboard,
  type BuildChoicePrompt,
} from './components/PlayerDashboard';
import {
  previewActionResources,
  previewCardOpportunities,
  type ActionPreview,
} from './actionPreview';
import {
  clearSavedSession,
  createMultiplayerSocket,
  emitCreateRoom,
  emitJoinRoom,
  emitStartGame,
  emitSubmitAction,
  emitUndoTurn,
  loadSavedSession,
  publicStateToLegalActionState,
  saveSession,
  type MultiplayerSession,
  type PersonalizedRoomUpdate,
  type PublicRoomSummary,
} from './multiplayerClient';
import { formatActionSummary } from './uiUtils';

interface TurnSnapshot {
  state: GameState;
  logCount: number;
}

const HOTSEAT_NAMES = ['Player 1', 'Player 2', 'Player 3', 'Player 4'];
const SOLO_BOT_NAMES = ['You', 'FoundryBot', 'IronBot', 'CanalBot'];

function getLocalPlayerNames(
  mode: 'HOTSEAT' | 'SOLO_BOT',
  count: 2 | 3 | 4,
): string[] {
  return (mode === 'SOLO_BOT' ? SOLO_BOT_NAMES : HOTSEAT_NAMES).slice(0, count);
}

function createInitialLogs(
  mode: 'HOTSEAT' | 'SOLO_BOT',
  playerCount: 2 | 3 | 4,
): GameLogEntry[] {
  return [
    {
      id: 1,
      era: 'CANAL',
      round: 1,
      kind: 'system',
      message:
        mode === 'SOLO_BOT'
          ? `Started ${playerCount}-player Solo vs. ${playerCount - 1} AI Bot${playerCount - 1 > 1 ? 's' : ''} match. Canal Era Round 1: 1 action per player.`
          : `Started ${playerCount}-player local hotseat game. Canal Era Round 1: 1 action per player.`,
    },
  ];
}

export function App() {
  const [gameMode, setGameMode] = useState<GameMode>('HOTSEAT');
  const [localPlayerCount, setLocalPlayerCount] = useState<2 | 3 | 4>(2);
  const [gameSeed, setGameSeed] = useState(1);
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGame(getLocalPlayerNames('HOTSEAT', 2), 1),
  );
  const [viewingPlayerId, setViewingPlayerId] = useState<string>(
    () => gameState.turnOrder[0],
  );
  const [passAndPlay, setPassAndPlay] = useState<boolean>(true);

  const [turnSnapshot, setTurnSnapshot] = useState<TurnSnapshot | null>(null);
  const [prevTurnSnapshot, setPrevTurnSnapshot] = useState<TurnSnapshot | null>(
    null,
  );
  const [actionsTakenThisTurn, setActionsTakenThisTurn] = useState<number>(0);

  const [logs, setLogs] = useState<GameLogEntry[]>(() =>
    createInitialLogs('HOTSEAT', 2),
  );
  const [nextLogId, setNextLogId] = useState<number>(2);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Multiplayer Socket.IO state
  const socketRef = useRef<Socket | null>(null);
  const mpSessionRef = useRef<MultiplayerSession | null>(null);
  const [mpConnected, setMpConnected] = useState(false);
  const [mpBusy, setMpBusy] = useState(false);
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpRoom, setMpRoom] = useState<PublicRoomSummary | null>(null);
  const [mpPublicState, setMpPublicState] = useState<PublicGameState | null>(
    null,
  );
  const [mpSession, setMpSession] = useState<MultiplayerSession | null>(null);
  const [savedSession, setSavedSession] = useState<MultiplayerSession | null>(
    () => loadSavedSession(),
  );

  // Step-by-step action selection state
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<ActionMode>(null);
  const [pendingBuildChoice, setPendingBuildChoice] =
    useState<BuildChoicePrompt | null>(null);
  const [pendingNetworkEdgeIds, setPendingNetworkEdgeIds] = useState<string[]>(
    [],
  );
  const [pendingDevelopIndustries, setPendingDevelopIndustries] = useState<
    IndustryType[]
  >([]);
  const [pendingScoutDiscardIds, setPendingScoutDiscardIds] = useState<
    string[]
  >([]);
  const [pendingSales, setPendingSales] = useState<SellTarget[]>([]);
  const [selectedSellTileKey, setSelectedSellTileKey] = useState<string | null>(
    null,
  );

  // Hover preview targets & Era Summary modal state
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [hoveredActionMode, setHoveredActionMode] = useState<Exclude<
    ActionMode,
    null
  > | null>(null);
  const [hoveredSlot, setHoveredSlot] = useState<{
    cityId: CityId;
    slotIndex: number;
  } | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [hoveredMerchantSpace, setHoveredMerchantSpace] = useState<{
    merchantId: CityId;
    spaceIndex: number;
  } | null>(null);
  const [hoveredBuildChoice, setHoveredBuildChoice] =
    useState<IndustryType | null>(null);
  const [hoveredDevelopIndustry, setHoveredDevelopIndustry] =
    useState<IndustryType | null>(null);
  const [summaryModalMode, setSummaryModalMode] = useState<
    'CANAL_SUMMARY' | 'FINAL_SCOREBOARD' | null
  >(null);
  const seenSummaryCountRef = useRef<number>(0);

  useEffect(() => {
    mpSessionRef.current = mpSession;
  }, [mpSession]);

  const resetPendingInputs = () => {
    setSelectedCardId(null);
    setActionMode(null);
    setPendingBuildChoice(null);
    setPendingNetworkEdgeIds([]);
    setPendingDevelopIndustries([]);
    setPendingScoutDiscardIds([]);
    setPendingSales([]);
    setSelectedSellTileKey(null);
    setHoveredCardId(null);
    setHoveredActionMode(null);
    setHoveredSlot(null);
    setHoveredEdgeId(null);
    setHoveredMerchantSpace(null);
    setHoveredBuildChoice(null);
    setHoveredDevelopIndustry(null);
  };

  const clearSubSelections = () => {
    setPendingBuildChoice(null);
    setPendingNetworkEdgeIds([]);
    setPendingDevelopIndustries([]);
    setPendingScoutDiscardIds([]);
    setPendingSales([]);
    setSelectedSellTileKey(null);
    setHoveredSlot(null);
    setHoveredEdgeId(null);
    setHoveredMerchantSpace(null);
    setHoveredBuildChoice(null);
    setHoveredDevelopIndustry(null);
  };

  // Manage Socket.IO connection lifecycle while in MULTIPLAYER mode
  useEffect(() => {
    if (gameMode !== 'MULTIPLAYER') {
      return;
    }

    const socket = createMultiplayerSocket();
    socketRef.current = socket;

    const handleConnect = () => {
      setMpConnected(true);
      setMpError(null);
      const currentSession = mpSessionRef.current;
      if (currentSession) {
        void emitJoinRoom(socket, {
          roomCode: currentSession.roomCode,
          playerName: currentSession.playerName,
          reconnectToken: currentSession.reconnectToken,
        })
          .then((res) => {
            setMpRoom(res.update.room);
            setMpPublicState(res.update.publicState);
          })
          .catch((err: unknown) => {
            const msg =
              err instanceof Error ? err.message : 'Failed to rejoin room.';
            setMpError(msg);
          });
      }
    };

    const handleDisconnect = () => {
      setMpConnected(false);
    };

    const handleRoomState = (update: PersonalizedRoomUpdate) => {
      setMpRoom(update.room);
      setMpPublicState(update.publicState);
    };

    const handleActionError = (payload: { error?: string }) => {
      if (payload?.error) {
        setValidationError(payload.error);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('room_state', handleRoomState);
    socket.on('action_error', handleActionError);

    if (socket.connected) {
      handleConnect();
    }

    return () => {
      const currentSession = mpSessionRef.current;
      if (currentSession && socket.connected) {
        socket.emit('leave_room', { roomCode: currentSession.roomCode });
      }
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('room_state', handleRoomState);
      socket.off('action_error', handleActionError);
      socket.disconnect();
      socketRef.current = null;
      setMpConnected(false);
    };
  }, [gameMode]);

  const isMultiplayer = gameMode === 'MULTIPLAYER';

  const localPublicState = useMemo(
    () => sanitizeStateForPlayer(gameState, viewingPlayerId),
    [gameState, viewingPlayerId],
  );

  const activePublicState: PublicGameState | null = isMultiplayer
    ? mpPublicState
    : localPublicState;

  const activePlayerId = activePublicState
    ? activePublicState.turnOrder[activePublicState.currentTurnIndex]
    : '';

  const localActivePlayerId = gameState.turnOrder[gameState.currentTurnIndex];

  const isLocalBotTurn =
    gameMode === 'SOLO_BOT' &&
    gameState.phase === 'ACTIVE' &&
    localActivePlayerId !== 'player_1';

  const isMpBotTurn = Boolean(
    isMultiplayer &&
      mpPublicState &&
      mpPublicState.phase === 'ACTIVE' &&
      mpRoom?.seats.find((s) => s.playerId === activePlayerId)?.isBot,
  );

  const thinkingBotName = isLocalBotTurn
    ? (gameState.players.find((p) => p.id === localActivePlayerId)?.name ??
      localActivePlayerId)
    : isMpBotTurn
      ? (mpRoom?.seats.find((s) => s.playerId === activePlayerId)?.playerName ??
        activePlayerId)
      : null;

  const isViewingActivePlayer = isMultiplayer
    ? Boolean(
        mpPublicState &&
          mpSession &&
          mpPublicState.phase === 'ACTIVE' &&
          activePlayerId === mpSession.playerId,
      )
    : viewingPlayerId === activePlayerId && !isLocalBotTurn;

  const legalActions = useMemo(() => {
    if (!activePublicState || activePublicState.phase !== 'ACTIVE') return [];
    if (isMultiplayer) {
      if (
        !mpSession ||
        activePublicState.turnOrder[activePublicState.currentTurnIndex] !==
          mpSession.playerId
      ) {
        return [];
      }
      const reconstructed = publicStateToLegalActionState(activePublicState);
      return getLegalActions(reconstructed, mpSession.playerId);
    }
    return getLegalActions(gameState, activePlayerId);
  }, [
    activePublicState,
    isMultiplayer,
    mpSession,
    gameState,
    activePlayerId,
  ]);

  const activeLogs: GameLogEntry[] = isMultiplayer
    ? (mpRoom?.logs ?? [])
    : logs;

  // Automatically open Era Summary / Final Scoreboard modal when an era finishes
  const summaryCount = activePublicState?.eraSummaries.length ?? 0;
  const activePhase = activePublicState?.phase;
  useEffect(() => {
    if (!activePublicState || summaryCount === 0) {
      seenSummaryCountRef.current = 0;
      setSummaryModalMode(null);
      return;
    }
    if (summaryCount > seenSummaryCountRef.current) {
      seenSummaryCountRef.current = summaryCount;
      setSummaryModalMode(
        activePhase === 'GAME_OVER' ? 'FINAL_SCOREBOARD' : 'CANAL_SUMMARY',
      );
    }
  }, [activePublicState, summaryCount, activePhase]);

  const startFreshLocalGame = (
    mode: 'HOTSEAT' | 'SOLO_BOT',
    count: 2 | 3 | 4 = localPlayerCount,
  ) => {
    const nextSeed = gameSeed + 1;
    const names = getLocalPlayerNames(mode, count);
    const fresh = createInitialGame(names, nextSeed);
    setGameMode(mode);
    setLocalPlayerCount(count);
    setGameSeed(nextSeed);
    setGameState(fresh);
    setViewingPlayerId(mode === 'SOLO_BOT' ? 'player_1' : fresh.turnOrder[0]);
    setTurnSnapshot(null);
    setPrevTurnSnapshot(null);
    setActionsTakenThisTurn(0);
    setLogs(createInitialLogs(mode, count));
    setNextLogId(2);
    setValidationError(null);
    seenSummaryCountRef.current = 0;
    setSummaryModalMode(null);
    resetPendingInputs();
  };

  const handleNewGame = () => {
    if (gameMode === 'MULTIPLAYER') return;
    startFreshLocalGame(gameMode, localPlayerCount);
  };

  const handleChangePlayerCount = (count: 2 | 3 | 4) => {
    if (count === localPlayerCount || gameMode === 'MULTIPLAYER') return;
    startFreshLocalGame(gameMode, count);
  };

  const handleChangeGameMode = (mode: GameMode) => {
    if (mode === gameMode) return;
    setValidationError(null);
    setMpError(null);
    resetPendingInputs();

    if (mode === 'MULTIPLAYER') {
      setSavedSession(loadSavedSession());
      setGameMode('MULTIPLAYER');
      return;
    }

    setMpRoom(null);
    setMpPublicState(null);
    setMpSession(null);
    startFreshLocalGame(mode, localPlayerCount);
  };

  // Multiplayer Lobby handlers
  const handleCreateRoom = async (params: {
    playerName: string;
    maxPlayers: 2 | 3 | 4;
    botCount: number;
  }) => {
    const socket = socketRef.current;
    if (!socket || !mpConnected) {
      setMpError('Not connected to multiplayer server.');
      return;
    }
    setMpBusy(true);
    setMpError(null);
    try {
      const res = await emitCreateRoom(socket, {
        playerName: params.playerName,
        maxPlayers: params.maxPlayers,
        botCount: params.botCount,
        includeBot: params.botCount > 0,
      });
      const nextSession: MultiplayerSession = {
        roomCode: res.roomCode,
        playerId: res.playerId,
        seatIndex: res.seatIndex,
        playerName: params.playerName,
        reconnectToken: res.reconnectToken,
      };
      saveSession(nextSession);
      setSavedSession(nextSession);
      setMpSession(nextSession);
      setMpRoom(res.update.room);
      setMpPublicState(res.update.publicState);
      setValidationError(null);
      resetPendingInputs();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to create room.';
      setMpError(msg);
    } finally {
      setMpBusy(false);
    }
  };

  const handleJoinRoom = async (params: {
    roomCode: string;
    playerName: string;
    reconnectToken?: string;
  }) => {
    const socket = socketRef.current;
    if (!socket || !mpConnected) {
      setMpError('Not connected to multiplayer server.');
      return;
    }
    setMpBusy(true);
    setMpError(null);
    try {
      const res = await emitJoinRoom(socket, params);
      const seat = res.update.room.seats.find(
        (s) => s.playerId === res.playerId,
      );
      const nextSession: MultiplayerSession = {
        roomCode: res.roomCode,
        playerId: res.playerId,
        seatIndex: res.seatIndex,
        playerName: seat?.playerName ?? params.playerName,
        reconnectToken: res.reconnectToken,
      };
      saveSession(nextSession);
      setSavedSession(nextSession);
      setMpSession(nextSession);
      setMpRoom(res.update.room);
      setMpPublicState(res.update.publicState);
      setValidationError(null);
      resetPendingInputs();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to join room.';
      setMpError(msg);
      if (params.reconnectToken) {
        clearSavedSession();
        setSavedSession(null);
      }
    } finally {
      setMpBusy(false);
    }
  };

  const handleReconnectSaved = () => {
    if (!savedSession) return;
    void handleJoinRoom({
      roomCode: savedSession.roomCode,
      playerName: savedSession.playerName,
      reconnectToken: savedSession.reconnectToken,
    });
  };

  const handleDiscardSaved = () => {
    clearSavedSession();
    setSavedSession(null);
  };

  const handleStartMpGame = async (fillWithBots = false) => {
    const socket = socketRef.current;
    if (!socket || !mpSession) return;
    setMpBusy(true);
    setMpError(null);
    try {
      await emitStartGame(socket, {
        roomCode: mpSession.roomCode,
        playerId: mpSession.playerId,
        fillWithBots,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to start multiplayer game.';
      setMpError(msg);
    } finally {
      setMpBusy(false);
    }
  };

  const handleLeaveMpRoom = () => {
    const socket = socketRef.current;
    if (socket && mpSession) {
      socket.emit('leave_room', { roomCode: mpSession.roomCode });
    }
    clearSavedSession();
    setSavedSession(null);
    setMpSession(null);
    setMpRoom(null);
    setMpPublicState(null);
    setValidationError(null);
    setMpError(null);
    seenSummaryCountRef.current = 0;
    setSummaryModalMode(null);
    resetPendingInputs();
  };

  const executeAction = (action: GameAction) => {
    if (isMultiplayer) {
      const socket = socketRef.current;
      if (!socket || !mpSession || !mpConnected) {
        setValidationError('Disconnected from multiplayer server.');
        return;
      }
      setValidationError(null);
      void emitSubmitAction(socket, {
        roomCode: mpSession.roomCode,
        playerId: mpSession.playerId,
        action,
      })
        .then(() => {
          setValidationError(null);
          resetPendingInputs();
        })
        .catch((err: unknown) => {
          const msg =
            err instanceof Error ? err.message : 'Action rejected by server.';
          setValidationError(msg);
        });
      return;
    }

    try {
      const snapshotBefore: TurnSnapshot = {
        state: gameState,
        logCount: logs.length,
      };
      const nextState = applyAction(gameState, action);
      const actingPlayer = gameState.players.find(
        (p) => p.id === action.playerId,
      );
      const summary = formatActionSummary(
        action,
        actingPlayer?.name ?? action.playerId,
      );

      const addedEntries: GameLogEntry[] = [
        {
          id: nextLogId,
          era: gameState.era,
          round: gameState.round,
          playerId: action.playerId,
          kind: 'action',
          message: summary,
        },
      ];

      let idCounter = nextLogId + 1;
      if (nextState.era !== gameState.era) {
        addedEntries.push({
          id: idCounter++,
          era: nextState.era,
          round: nextState.round,
          kind: 'system',
          message:
            'Canal Era ended! Level 1 tiles & canals cleared, scores tallied, Rail Era begins.',
        });
      } else if (nextState.round !== gameState.round) {
        addedEntries.push({
          id: idCounter++,
          era: nextState.era,
          round: nextState.round,
          kind: 'system',
          message: `Round ${nextState.round} started. Turn order updated by lowest money spent.`,
        });
      }

      if (nextState.phase === 'GAME_OVER') {
        const winnerNames = nextState.winners
          .map(
            (id) =>
              nextState.players.find((p) => p.id === id)?.name ?? id,
          )
          .join(' & ');
        addedEntries.push({
          id: idCounter++,
          era: nextState.era,
          round: nextState.round,
          kind: 'system',
          message: `Game Over! Winner: ${winnerNames}.`,
        });
      }

      const turnChanged =
        nextState.currentTurnIndex !== gameState.currentTurnIndex ||
        nextState.round !== gameState.round ||
        nextState.era !== gameState.era ||
        nextState.phase !== gameState.phase;

      if (gameMode === 'HOTSEAT' || action.playerId === 'player_1') {
        if (actionsTakenThisTurn === 0) {
          if (turnChanged) {
            setPrevTurnSnapshot(snapshotBefore);
            setTurnSnapshot(null);
            setActionsTakenThisTurn(0);
          } else {
            setTurnSnapshot(snapshotBefore);
            setActionsTakenThisTurn(1);
          }
        } else if (turnChanged) {
          setPrevTurnSnapshot(turnSnapshot ?? snapshotBefore);
          setTurnSnapshot(null);
          setActionsTakenThisTurn(0);
        }
      } else if (turnChanged) {
        setTurnSnapshot(null);
        setActionsTakenThisTurn(0);
      }

      setGameState(nextState);
      setLogs((prev) => [...prev, ...addedEntries]);
      setNextLogId(idCounter);
      setValidationError(null);
      resetPendingInputs();

      if (gameMode === 'HOTSEAT' && passAndPlay && nextState.phase === 'ACTIVE') {
        setViewingPlayerId(nextState.turnOrder[nextState.currentTurnIndex]);
      } else if (gameMode === 'SOLO_BOT') {
        setViewingPlayerId('player_1');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Illegal action attempted.';
      setValidationError(msg);
    }
  };

  const executeActionRef = useRef(executeAction);
  executeActionRef.current = executeAction;

  useEffect(() => {
    if (!isLocalBotTurn) return;

    const timer = window.setTimeout(() => {
      const botId = gameState.turnOrder[gameState.currentTurnIndex];
      const botAction = chooseBotAction(gameState, botId);
      executeActionRef.current(botAction);
    }, 550);

    return () => window.clearTimeout(timer);
  }, [isLocalBotTurn, gameState]);

  const handleUndo = () => {
    if (isMultiplayer) {
      const socket = socketRef.current;
      if (!socket || !mpSession || !mpConnected) {
        setValidationError('Disconnected from multiplayer server.');
        return;
      }
      void emitUndoTurn(socket, {
        roomCode: mpSession.roomCode,
        playerId: mpSession.playerId,
      })
        .then(() => {
          setValidationError(null);
          resetPendingInputs();
        })
        .catch((err: unknown) => {
          const msg =
            err instanceof Error ? err.message : 'Undo rejected by server.';
          setValidationError(msg);
        });
      return;
    }

    const targetSnapshot =
      actionsTakenThisTurn > 0 && turnSnapshot
        ? turnSnapshot
        : prevTurnSnapshot;

    if (!targetSnapshot) return;

    setGameState(targetSnapshot.state);
    setLogs((prev) => prev.slice(0, targetSnapshot.logCount));
    setTurnSnapshot(null);
    if (actionsTakenThisTurn === 0) {
      setPrevTurnSnapshot(null);
    }
    setActionsTakenThisTurn(0);
    setValidationError(null);
    resetPendingInputs();

    if (passAndPlay) {
      setViewingPlayerId(
        targetSnapshot.state.turnOrder[targetSnapshot.state.currentTurnIndex],
      );
    }
  };

  const canUndo = isMultiplayer
    ? Boolean(mpConnected && isViewingActivePlayer && mpRoom?.canUndo)
    : (actionsTakenThisTurn > 0 && turnSnapshot !== null) ||
      prevTurnSnapshot !== null;

  const legalForSelectedCard = useMemo(() => {
    if (!selectedCardId) return [];
    return legalActions.filter(
      (a) => 'cardId' in a && a.cardId === selectedCardId,
    );
  }, [legalActions, selectedCardId]);

  const legalActionCountsByType = useMemo(() => {
    const counts: Record<Exclude<ActionMode, null>, number> = {
      BUILD: 0,
      NETWORK: 0,
      DEVELOP: 0,
      SELL: 0,
      LOAN: 0,
      SCOUT: 0,
      PASS: 0,
    };
    for (const act of legalForSelectedCard) {
      if (act.type === 'FREE_DEVELOP') continue;
      counts[act.type] += 1;
    }
    return counts;
  }, [legalForSelectedCard]);

  // Board Highlight Sets
  const validBuildSlotKeys = useMemo(() => {
    const keys = new Set<string>();
    if (actionMode !== 'BUILD' || !selectedCardId) return keys;
    for (const act of legalForSelectedCard) {
      if (act.type === 'BUILD') {
        keys.add(tileKey(act.cityId, act.slotIndex));
      }
    }
    return keys;
  }, [actionMode, selectedCardId, legalForSelectedCard]);

  const validNetworkEdgeIds = useMemo(() => {
    const ids = new Set<string>();
    if (actionMode !== 'NETWORK' || !selectedCardId) return ids;
    for (const act of legalForSelectedCard) {
      if (act.type !== 'NETWORK') continue;
      if (pendingNetworkEdgeIds.length === 0) {
        ids.add(act.edgeIds[0]);
      } else if (pendingNetworkEdgeIds.length === 1 && act.edgeIds.length === 2) {
        const first = pendingNetworkEdgeIds[0];
        if (act.edgeIds[0] === first) ids.add(act.edgeIds[1]);
        else if (act.edgeIds[1] === first) ids.add(act.edgeIds[0]);
      }
    }
    return ids;
  }, [actionMode, selectedCardId, legalForSelectedCard, pendingNetworkEdgeIds]);

  const canConfirmSingleRail = useMemo(() => {
    if (
      actionMode !== 'NETWORK' ||
      !selectedCardId ||
      pendingNetworkEdgeIds.length !== 1
    ) {
      return false;
    }
    return legalForSelectedCard.some(
      (act) =>
        act.type === 'NETWORK' &&
        act.edgeIds.length === 1 &&
        act.edgeIds[0] === pendingNetworkEdgeIds[0],
    );
  }, [actionMode, selectedCardId, pendingNetworkEdgeIds, legalForSelectedCard]);

  const validSellTileKeys = useMemo(() => {
    const keys = new Set<string>();
    if (actionMode !== 'SELL' || !selectedCardId) return keys;
    const queuedKeys = new Set(
      pendingSales.map((s) => tileKey(s.cityId, s.slotIndex)),
    );
    for (const act of legalForSelectedCard) {
      if (act.type !== 'SELL') continue;
      for (const s of act.sales) {
        const k = tileKey(s.cityId, s.slotIndex);
        if (!queuedKeys.has(k)) keys.add(k);
      }
    }
    return keys;
  }, [actionMode, selectedCardId, legalForSelectedCard, pendingSales]);

  const validMerchantSpaceKeys = useMemo(() => {
    const keys = new Set<string>();
    if (actionMode !== 'SELL' || !selectedCardId || !selectedSellTileKey) {
      return keys;
    }
    const { cityId, slotIndex } = parseTileKey(selectedSellTileKey);
    for (const act of legalForSelectedCard) {
      if (act.type !== 'SELL') continue;
      for (const s of act.sales) {
        if (s.cityId === cityId && s.slotIndex === slotIndex) {
          keys.add(merchantSpaceKey(s.merchantId, s.spaceIndex));
        }
      }
    }
    return keys;
  }, [actionMode, selectedCardId, selectedSellTileKey, legalForSelectedCard]);

  // Compute exact resource consumption preview for hovered or selected cards/targets
  const actionPreview: ActionPreview | null = useMemo(() => {
    if (
      !activePublicState ||
      activePublicState.phase !== 'ACTIVE' ||
      !isViewingActivePlayer
    ) {
      return null;
    }

    // 1. Hovering an industry option inside BuildChoicePrompt
    if (selectedCardId && pendingBuildChoice && hoveredBuildChoice) {
      return previewActionResources(activePublicState, {
        type: 'BUILD',
        playerId: activePlayerId,
        cardId: selectedCardId,
        cityId: pendingBuildChoice.cityId,
        slotIndex: pendingBuildChoice.slotIndex,
        industryType: hoveredBuildChoice,
      });
    }

    // 2. Hovering a valid board slot in BUILD or SELL mode
    if (selectedCardId && hoveredSlot) {
      if (actionMode === 'BUILD') {
        const matches = legalForSelectedCard.filter(
          (a): a is Extract<GameAction, { type: 'BUILD' }> =>
            a.type === 'BUILD' &&
            a.cityId === hoveredSlot.cityId &&
            a.slotIndex === hoveredSlot.slotIndex,
        );
        if (matches.length > 0) {
          const base = previewActionResources(activePublicState, matches[0]);
          if (base && matches.length > 1) {
            return {
              ...base,
              notes: [
                ...base.notes,
                `Multiple industries valid here (${matches.map((m) => m.industryType).join(', ')}) — click to pick.`,
              ],
            };
          }
          return base;
        }
      } else if (actionMode === 'SELL') {
        const match = legalForSelectedCard.find(
          (a): a is Extract<GameAction, { type: 'SELL' }> =>
            a.type === 'SELL' &&
            a.sales.some(
              (s) =>
                s.cityId === hoveredSlot.cityId &&
                s.slotIndex === hoveredSlot.slotIndex,
            ),
        );
        if (match) {
          const singleSale = match.sales.find(
            (s) =>
              s.cityId === hoveredSlot.cityId &&
              s.slotIndex === hoveredSlot.slotIndex,
          );
          if (singleSale) {
            return previewActionResources(activePublicState, {
              type: 'SELL',
              playerId: activePlayerId,
              cardId: selectedCardId,
              sales: [...pendingSales, singleSale],
            });
          }
        }
      }
    }

    // 3. Hovering a valid route edge in NETWORK mode
    if (selectedCardId && actionMode === 'NETWORK' && hoveredEdgeId) {
      if (
        activePublicState.era === 'RAIL' &&
        pendingNetworkEdgeIds.length === 1 &&
        pendingNetworkEdgeIds[0] !== hoveredEdgeId
      ) {
        return previewActionResources(activePublicState, {
          type: 'NETWORK',
          playerId: activePlayerId,
          cardId: selectedCardId,
          edgeIds: [pendingNetworkEdgeIds[0], hoveredEdgeId],
        });
      }
      return previewActionResources(activePublicState, {
        type: 'NETWORK',
        playerId: activePlayerId,
        cardId: selectedCardId,
        edgeIds: [hoveredEdgeId],
      });
    }

    // 4. Hovering a valid merchant space in SELL mode
    if (
      selectedCardId &&
      actionMode === 'SELL' &&
      selectedSellTileKey &&
      hoveredMerchantSpace
    ) {
      const { cityId, slotIndex } = parseTileKey(selectedSellTileKey);
      return previewActionResources(activePublicState, {
        type: 'SELL',
        playerId: activePlayerId,
        cardId: selectedCardId,
        sales: [
          ...pendingSales,
          {
            cityId,
            slotIndex,
            merchantId: hoveredMerchantSpace.merchantId,
            spaceIndex: hoveredMerchantSpace.spaceIndex,
          },
        ],
      });
    }

    // 5. Hovering an industry stack in DEVELOP mode
    if (selectedCardId && actionMode === 'DEVELOP' && hoveredDevelopIndustry) {
      const nextQueue =
        pendingDevelopIndustries.length >= 2
          ? [pendingDevelopIndustries[1], hoveredDevelopIndustry]
          : [...pendingDevelopIndustries, hoveredDevelopIndustry];
      const industries =
        nextQueue.length === 1
          ? ([nextQueue[0]] as [IndustryType])
          : ([nextQueue[0], nextQueue[1]] as [IndustryType, IndustryType]);
      return previewActionResources(activePublicState, {
        type: 'DEVELOP',
        playerId: activePlayerId,
        cardId: selectedCardId,
        industries,
      });
    }

    // 6. Hovering an action mode button (Loan, Pass, Scout, Network, Develop)
    if (selectedCardId && hoveredActionMode) {
      if (hoveredActionMode === 'LOAN') {
        return previewActionResources(activePublicState, {
          type: 'LOAN',
          playerId: activePlayerId,
          cardId: selectedCardId,
        });
      }
      if (hoveredActionMode === 'PASS') {
        return previewActionResources(activePublicState, {
          type: 'PASS',
          playerId: activePlayerId,
          cardId: selectedCardId,
        });
      }
      if (hoveredActionMode === 'SCOUT') {
        const sample = legalForSelectedCard.find((a) => a.type === 'SCOUT');
        if (sample) return previewActionResources(activePublicState, sample);
      }
      if (hoveredActionMode === 'NETWORK') {
        const sample = legalForSelectedCard.find((a) => a.type === 'NETWORK');
        if (sample) return previewActionResources(activePublicState, sample);
      }
      if (hoveredActionMode === 'DEVELOP') {
        const sample = legalForSelectedCard.find(
          (a) => a.type === 'DEVELOP' && a.industries.length === 1,
        );
        if (sample) return previewActionResources(activePublicState, sample);
      }
    }

    // 7. Pending confirmation preview (Develop queue, Sell queue, 1st Rail selected, Scout ready)
    if (
      selectedCardId &&
      actionMode === 'DEVELOP' &&
      pendingDevelopIndustries.length > 0
    ) {
      const industries =
        pendingDevelopIndustries.length === 1
          ? ([pendingDevelopIndustries[0]] as [IndustryType])
          : ([pendingDevelopIndustries[0], pendingDevelopIndustries[1]] as [
              IndustryType,
              IndustryType,
            ]);
      return previewActionResources(activePublicState, {
        type: 'DEVELOP',
        playerId: activePlayerId,
        cardId: selectedCardId,
        industries,
      });
    }

    if (selectedCardId && actionMode === 'SELL' && pendingSales.length > 0) {
      return previewActionResources(activePublicState, {
        type: 'SELL',
        playerId: activePlayerId,
        cardId: selectedCardId,
        sales: pendingSales,
      });
    }

    if (
      selectedCardId &&
      actionMode === 'NETWORK' &&
      pendingNetworkEdgeIds.length === 1
    ) {
      return previewActionResources(activePublicState, {
        type: 'NETWORK',
        playerId: activePlayerId,
        cardId: selectedCardId,
        edgeIds: [pendingNetworkEdgeIds[0]],
      });
    }

    if (
      selectedCardId &&
      actionMode === 'SCOUT' &&
      pendingScoutDiscardIds.length === 2
    ) {
      return previewActionResources(activePublicState, {
        type: 'SCOUT',
        playerId: activePlayerId,
        cardId: selectedCardId,
        discardCardIds: [pendingScoutDiscardIds[0], pendingScoutDiscardIds[1]],
      });
    }

    // 8. Card hover (or selected card before picking an action mode)
    const targetCardId = hoveredCardId ?? (!actionMode ? selectedCardId : null);
    if (targetCardId) {
      const card = activePublicState.viewer.hand.find(
        (c) => c.id === targetCardId,
      );
      if (card) {
        return previewCardOpportunities(activePublicState, card, legalActions);
      }
    }

    return null;
  }, [
    activePublicState,
    isViewingActivePlayer,
    activePlayerId,
    selectedCardId,
    actionMode,
    pendingBuildChoice,
    hoveredBuildChoice,
    hoveredSlot,
    hoveredEdgeId,
    hoveredMerchantSpace,
    hoveredDevelopIndustry,
    hoveredActionMode,
    hoveredCardId,
    legalForSelectedCard,
    legalActions,
    pendingNetworkEdgeIds,
    pendingDevelopIndustries,
    pendingSales,
    selectedSellTileKey,
    pendingScoutDiscardIds,
  ]);

  // Handlers
  const handleSelectCard = (cardId: string) => {
    if (!activePublicState) return;
    setValidationError(null);
    if (actionMode === 'SCOUT' && selectedCardId && selectedCardId !== cardId) {
      const card = activePublicState.viewer.hand.find((c) => c.id === cardId);
      if (
        card &&
        (card.kind === 'WILD_LOCATION' || card.kind === 'WILD_INDUSTRY')
      ) {
        setValidationError('Cannot discard wild cards during SCOUT.');
        return;
      }
      setPendingScoutDiscardIds((prev) => {
        if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
        if (prev.length >= 2) return [prev[1], cardId];
        return [...prev, cardId];
      });
      return;
    }

    if (selectedCardId === cardId) {
      resetPendingInputs();
    } else {
      setSelectedCardId(cardId);
      clearSubSelections();
    }
  };

  const handleSelectActionMode = (mode: Exclude<ActionMode, null>) => {
    if (!selectedCardId) {
      setValidationError('Select a card from your hand first (Step 1).');
      return;
    }
    setValidationError(null);
    clearSubSelections();

    if (mode === 'PASS') {
      executeAction({
        type: 'PASS',
        playerId: activePlayerId,
        cardId: selectedCardId,
      });
      return;
    }

    if (mode === 'LOAN') {
      executeAction({
        type: 'LOAN',
        playerId: activePlayerId,
        cardId: selectedCardId,
      });
      return;
    }

    setActionMode((prev) => (prev === mode ? null : mode));
  };

  const handleSlotClick = (cityId: CityId, slotIndex: number) => {
    if (!selectedCardId || !isViewingActivePlayer) return;

    if (actionMode === 'BUILD') {
      const matches = legalForSelectedCard.filter(
        (act): act is Extract<GameAction, { type: 'BUILD' }> =>
          act.type === 'BUILD' &&
          act.cityId === cityId &&
          act.slotIndex === slotIndex,
      );

      if (matches.length === 1) {
        executeAction(matches[0]);
      } else if (matches.length > 1) {
        setPendingBuildChoice({
          cityId,
          slotIndex,
          options: matches.map((m) => m.industryType),
        });
      } else {
        // Attempt build with first allowed industry on that slot to surface exact engine validation error
        const fallbackInd =
          CITY_BY_ID[cityId]?.slots[slotIndex]?.allowedIndustries[0] ??
          'COTTON_MILL';
        executeAction({
          type: 'BUILD',
          playerId: activePlayerId,
          cardId: selectedCardId,
          cityId,
          slotIndex,
          industryType: fallbackInd,
        });
      }
      return;
    }

    if (actionMode === 'SELL') {
      const sKey = tileKey(cityId, slotIndex);
      if (!validSellTileKeys.has(sKey)) {
        setValidationError(
          `Cannot sell tile at ${CITY_BY_ID[cityId]?.name ?? cityId}: ensure it is yours, unflipped, sellable, and connected to an accepting merchant with beer available.`,
        );
        return;
      }
      setValidationError(null);
      setSelectedSellTileKey((prev) => (prev === sKey ? null : sKey));
    }
  };

  const handleEdgeClick = (edgeId: string) => {
    if (
      !activePublicState ||
      !selectedCardId ||
      actionMode !== 'NETWORK' ||
      !isViewingActivePlayer
    ) {
      return;
    }

    if (activePublicState.era === 'CANAL') {
      executeAction({
        type: 'NETWORK',
        playerId: activePlayerId,
        cardId: selectedCardId,
        edgeIds: [edgeId],
      });
      return;
    }

    // RAIL era: 1st or 2nd link
    if (pendingNetworkEdgeIds.length === 0) {
      if (!validNetworkEdgeIds.has(edgeId)) {
        // Trigger exact engine validation error
        executeAction({
          type: 'NETWORK',
          playerId: activePlayerId,
          cardId: selectedCardId,
          edgeIds: [edgeId],
        });
        return;
      }
      setValidationError(null);
      setPendingNetworkEdgeIds([edgeId]);
      return;
    }

    if (pendingNetworkEdgeIds[0] === edgeId) {
      setPendingNetworkEdgeIds([]);
      return;
    }

    executeAction({
      type: 'NETWORK',
      playerId: activePlayerId,
      cardId: selectedCardId,
      edgeIds: [pendingNetworkEdgeIds[0], edgeId],
    });
  };

  const handleMerchantSpaceClick = (merchantId: CityId, spaceIndex: number) => {
    if (
      !selectedCardId ||
      actionMode !== 'SELL' ||
      !selectedSellTileKey ||
      !isViewingActivePlayer
    ) {
      return;
    }
    const { cityId, slotIndex } = parseTileKey(selectedSellTileKey);
    const candidateTarget: SellTarget = {
      cityId,
      slotIndex,
      merchantId,
      spaceIndex,
    };

    const nextSales = [...pendingSales, candidateTarget];
    const mKey = merchantSpaceKey(merchantId, spaceIndex);
    if (!validMerchantSpaceKeys.has(mKey)) {
      executeAction({
        type: 'SELL',
        playerId: activePlayerId,
        cardId: selectedCardId,
        sales: nextSales,
      });
      return;
    }

    setValidationError(null);
    setPendingSales(nextSales);
    setSelectedSellTileKey(null);
  };

  const handleToggleDevelopIndustry = (industryType: IndustryType) => {
    setValidationError(null);
    setPendingDevelopIndustries((prev) => {
      if (prev.length >= 2) {
        return [prev[1], industryType];
      }
      return [...prev, industryType];
    });
  };

  const handleConfirmDevelop = () => {
    if (!selectedCardId || pendingDevelopIndustries.length === 0) return;
    const industries =
      pendingDevelopIndustries.length === 1
        ? ([pendingDevelopIndustries[0]] as [IndustryType])
        : ([pendingDevelopIndustries[0], pendingDevelopIndustries[1]] as [
            IndustryType,
            IndustryType,
          ]);
    executeAction({
      type: 'DEVELOP',
      playerId: activePlayerId,
      cardId: selectedCardId,
      industries,
    });
  };

  const handleConfirmScout = () => {
    if (!selectedCardId || pendingScoutDiscardIds.length !== 2) return;
    executeAction({
      type: 'SCOUT',
      playerId: activePlayerId,
      cardId: selectedCardId,
      discardCardIds: [pendingScoutDiscardIds[0], pendingScoutDiscardIds[1]],
    });
  };

  const handleSwitchSeat = () => {
    if (isMultiplayer) return;
    const currentIdx = gameState.players.findIndex(
      (p) => p.id === viewingPlayerId,
    );
    const nextIdx = (currentIdx + 1) % gameState.players.length;
    setViewingPlayerId(gameState.players[nextIdx].id);
    resetPendingInputs();
    setValidationError(null);
  };

  const allActivePlayers = activePublicState
    ? [activePublicState.viewer, ...activePublicState.opponents]
    : [];

  return (
    <div className="flex min-h-screen flex-col bg-stone-950 text-stone-100">
      <MarketAndEraBar
        publicState={activePublicState}
        gameMode={gameMode}
        playerCount={localPlayerCount}
        isBotThinking={isLocalBotTurn || isMpBotTurn}
        thinkingBotName={thinkingBotName}
        mpRoom={mpRoom}
        mpConnected={mpConnected}
        onChangeGameMode={handleChangeGameMode}
        onChangePlayerCount={handleChangePlayerCount}
        onNewGame={handleNewGame}
        onLeaveRoom={handleLeaveMpRoom}
        onOpenScoreboard={() => {
          if (!activePublicState || activePublicState.eraSummaries.length === 0)
            return;
          setSummaryModalMode(
            activePublicState.phase === 'GAME_OVER'
              ? 'FINAL_SCOREBOARD'
              : 'CANAL_SUMMARY',
          );
        }}
      />

      {activePublicState && summaryModalMode && (
        <EraSummaryModal
          publicState={activePublicState}
          mode={summaryModalMode}
          isMultiplayer={isMultiplayer}
          onClose={() => setSummaryModalMode(null)}
          onNewGameOrLobby={() => {
            setSummaryModalMode(null);
            if (isMultiplayer) handleLeaveMpRoom();
            else handleNewGame();
          }}
        />
      )}

      {activePublicState &&
        activePublicState.pendingFreeDevelop &&
        isViewingActivePlayer &&
        activePublicState.pendingFreeDevelop.playerId ===
          activePublicState.viewer.id && (
          <FreeDevelopModal
            publicState={activePublicState}
            onChoose={(industryType) => {
              executeAction({
                type: 'FREE_DEVELOP',
                playerId: activePlayerId,
                industryType,
              });
            }}
          />
        )}

      {isMultiplayer && !activePublicState ? (
        <MultiplayerLobby
          connected={mpConnected}
          busy={mpBusy}
          error={mpError}
          room={mpRoom}
          session={mpSession}
          savedSession={savedSession}
          onDismissError={() => setMpError(null)}
          onCreateRoom={(params) => {
            void handleCreateRoom(params);
          }}
          onJoinRoom={(params) => {
            void handleJoinRoom(params);
          }}
          onReconnectSaved={handleReconnectSaved}
          onDiscardSaved={handleDiscardSaved}
          onStartGame={(fillWithBots) => {
            void handleStartMpGame(fillWithBots);
          }}
          onLeaveRoom={handleLeaveMpRoom}
          onBackToLocal={() => handleChangeGameMode('HOTSEAT')}
        />
      ) : activePublicState ? (
        <>
          {activePublicState.phase === 'GAME_OVER' && (
            <div className="mx-auto mt-3 w-full max-w-[1680px] px-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/60 bg-amber-950/50 px-5 py-3 shadow-lg">
                <div>
                  <h2 className="text-base font-bold text-amber-300">
                    Final Scoring Complete —{' '}
                    {activePublicState.winners
                      .map(
                        (id) =>
                          allActivePlayers.find((p) => p.id === id)?.name ?? id,
                      )
                      .join(' & ')}{' '}
                    Win{activePublicState.winners.length > 1 ? '' : 's'}!
                  </h2>
                  <p className="text-xs text-stone-300">
                    {allActivePlayers
                      .map((p) => `${p.name}: ${p.vp} VP (£${p.money})`)
                      .join(' • ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={isMultiplayer ? handleLeaveMpRoom : handleNewGame}
                  className="rounded-lg border border-amber-400 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/30"
                >
                  {isMultiplayer ? 'Return to Lobby' : 'Play Again'}
                </button>
              </div>
            </div>
          )}

          <main className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col gap-3 p-4">
            {/* Main Board + Side Log */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="lg:col-span-9">
                <BoardMap
                  publicState={activePublicState}
                  actionMode={actionMode}
                  validBuildSlotKeys={validBuildSlotKeys}
                  validNetworkEdgeIds={validNetworkEdgeIds}
                  pendingNetworkEdgeIds={pendingNetworkEdgeIds}
                  validSellTileKeys={validSellTileKeys}
                  selectedSellTileKey={selectedSellTileKey}
                  validMerchantSpaceKeys={validMerchantSpaceKeys}
                  actionPreview={actionPreview}
                  onSlotClick={handleSlotClick}
                  onEdgeClick={handleEdgeClick}
                  onMerchantSpaceClick={handleMerchantSpaceClick}
                  onHoverSlot={setHoveredSlot}
                  onHoverEdge={setHoveredEdgeId}
                  onHoverMerchantSpace={setHoveredMerchantSpace}
                />
              </div>
              <div className="lg:col-span-3">
                <GameLog
                  entries={activeLogs}
                  validationError={validationError}
                  onDismissError={() => setValidationError(null)}
                />
              </div>
            </div>

            {/* Bottom Player Dashboard */}
            <PlayerDashboard
              publicState={activePublicState}
              isSoloBot={gameMode === 'SOLO_BOT'}
              isMultiplayer={isMultiplayer}
              isViewingActivePlayer={isViewingActivePlayer}
              passAndPlay={passAndPlay}
              canUndo={canUndo}
              selectedCardId={selectedCardId}
              actionMode={actionMode}
              pendingBuildChoice={pendingBuildChoice}
              pendingNetworkEdgeIds={pendingNetworkEdgeIds}
              canConfirmSingleRail={canConfirmSingleRail}
              pendingDevelopIndustries={pendingDevelopIndustries}
              pendingScoutDiscardIds={pendingScoutDiscardIds}
              pendingSales={pendingSales}
              selectedSellTileKey={selectedSellTileKey}
              legalActionCountsByType={legalActionCountsByType}
              actionPreview={actionPreview}
              onSelectCard={handleSelectCard}
              onHoverCard={setHoveredCardId}
              onSelectActionMode={handleSelectActionMode}
              onHoverActionMode={setHoveredActionMode}
              onConfirmBuildChoice={(ind) => {
                if (!selectedCardId || !pendingBuildChoice) return;
                executeAction({
                  type: 'BUILD',
                  playerId: activePlayerId,
                  cardId: selectedCardId,
                  cityId: pendingBuildChoice.cityId,
                  slotIndex: pendingBuildChoice.slotIndex,
                  industryType: ind,
                });
              }}
              onHoverBuildChoice={setHoveredBuildChoice}
              onConfirmSingleRail={() => {
                if (!selectedCardId || pendingNetworkEdgeIds.length !== 1)
                  return;
                executeAction({
                  type: 'NETWORK',
                  playerId: activePlayerId,
                  cardId: selectedCardId,
                  edgeIds: [pendingNetworkEdgeIds[0]],
                });
              }}
              onCancelPendingNetwork={() => setPendingNetworkEdgeIds([])}
              onToggleDevelopIndustry={handleToggleDevelopIndustry}
              onHoverDevelopIndustry={setHoveredDevelopIndustry}
              onConfirmDevelop={handleConfirmDevelop}
              onConfirmScout={handleConfirmScout}
              onConfirmSell={() => {
                if (!selectedCardId || pendingSales.length === 0) return;
                executeAction({
                  type: 'SELL',
                  playerId: activePlayerId,
                  cardId: selectedCardId,
                  sales: pendingSales,
                });
              }}
              onClearPendingSell={() => {
                setPendingSales([]);
                setSelectedSellTileKey(null);
              }}
              onUndo={handleUndo}
              onSwitchSeat={handleSwitchSeat}
              onTogglePassAndPlay={() => setPassAndPlay((p) => !p)}
              onJumpToActivePlayer={() => {
                setViewingPlayerId(activePlayerId);
                resetPendingInputs();
              }}
            />
          </main>
        </>
      ) : null}
    </div>
  );
}

export default App;
