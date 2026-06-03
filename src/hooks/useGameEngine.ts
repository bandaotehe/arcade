import { useState, useCallback, useRef, useEffect } from 'react';
import type { GameState, GameAction } from '../engine/types';
import {
  createGame,
  startNewHand,
  processAction,
  advanceToNextPlayer,
  tryAdvancePhase,
  replaceBankruptAI,
  isHumanPlayer,
} from '../engine/game';

export function useGameEngine(
  initialGold: number,
  onGoldDelta: (delta: number) => void,
) {
  const [gameState, setGameState] = useState<GameState>(() => createGame(initialGold));
  const [isProcessing, setIsProcessing] = useState(false);
  const chipsBeforeRef = useRef(initialGold);

  const startHand = useCallback(() => {
    setGameState(s => {
      const player = s.players[0];
      chipsBeforeRef.current = player.chips;
      return startNewHand(s);
    });
  }, []);

  // Sync gold and replace AI after hand ends
  useEffect(() => {
    if (!gameState.winners) return;
    const player = gameState.players[0];
    const delta = player.chips - chipsBeforeRef.current;
    if (delta !== 0) {
      onGoldDelta(delta);
    }
    setGameState(s => replaceBankruptAI(s));
  }, [gameState.winners]);

  const performAction = useCallback((playerIndex: number, action: GameAction) => {
    setGameState(s => {
      let state = processAction(s, playerIndex, action);
      const { state: newState, phaseChanged } = tryAdvancePhase(state);
      if (!phaseChanged) {
        state = advanceToNextPlayer(state);
      } else {
        state = newState;
      }
      return state;
    });
  }, []);

  const resetGame = useCallback(() => {
    setGameState(createGame(initialGold));
    chipsBeforeRef.current = initialGold;
  }, [initialGold]);

  return {
    gameState,
    setGameState,
    isProcessing,
    setIsProcessing,
    startHand,
    performAction,
    resetGame,
  };
}
