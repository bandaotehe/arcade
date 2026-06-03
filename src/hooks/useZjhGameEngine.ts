import { useState, useCallback, useRef, useEffect } from 'react';
import type { ZjhGameState, ZjhGameAction } from '../engine/zjh-types';
import {
  createZjhGame,
  startZjhHand,
  processZjhAction,
  tryAdvanceZjhPhase,
  replaceBankruptZjhAI,
} from '../engine/zjh-game';

export function useZjhGameEngine(
  initialGold: number,
  onGoldDelta: (delta: number) => void,
) {
  const [gameState, setGameState] = useState<ZjhGameState>(() => createZjhGame(initialGold));
  const [isProcessing, setIsProcessing] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const chipsBeforeRef = useRef(initialGold);

  const startHand = useCallback(() => {
    setGameState(s => {
      const player = s.players[0];
      chipsBeforeRef.current = player.chips;
      return startZjhHand(s);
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
    setGameState(s => replaceBankruptZjhAI(s));
  }, [gameState.winners]);

  const performAction = useCallback((playerIndex: number, action: ZjhGameAction) => {
    setGameState(s => {
      let state = processZjhAction(s, playerIndex, action);
      const { state: newState } = tryAdvanceZjhPhase(state);
      return newState;
    });
  }, []);

  const lookAtCards = useCallback(() => {
    setGameState(s => {
      const newPlayers = s.players.map(p => ({ ...p }));
      newPlayers[0] = { ...newPlayers[0], hasLooked: true, lastAction: '看牌' };
      const newMessages = [...s.messages, { text: '你查看了手牌', timestamp: Date.now() }];
      return { ...s, players: newPlayers, messages: newMessages, turnVersion: s.turnVersion + 1 };
    });
  }, []);

  const initiateCompare = useCallback((targetIndex: number) => {
    performAction(0, { type: 'compare', targetPlayerIndex: targetIndex });
    setCompareMode(false);
  }, [performAction]);

  const resetGame = useCallback(() => {
    setGameState(createZjhGame(initialGold));
    chipsBeforeRef.current = initialGold;
    setCompareMode(false);
  }, [initialGold]);

  return {
    gameState,
    setGameState,
    isProcessing,
    setIsProcessing,
    compareMode,
    setCompareMode,
    startHand,
    performAction,
    lookAtCards,
    initiateCompare,
    resetGame,
  };
}
