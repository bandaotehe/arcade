import { useEffect, useRef } from 'react';
import type { ZjhGameState } from '../engine/zjh-types';
import { decideZjh } from '../engine/zjh-llm';
import { processZjhAction, tryAdvanceZjhPhase } from '../engine/zjh-game';
import { play } from '../audio/soundManager';

export function useZjhGameLoop(
  gameState: ZjhGameState,
  setGameState: (updater: (s: ZjhGameState) => ZjhGameState) => void,
  isProcessing: boolean,
  setIsProcessing: (v: boolean) => void,
) {
  const processingRef = useRef(false);
  const lastHandKey = useRef('');

  useEffect(() => {
    if (isProcessing || processingRef.current) return;
    if (gameState.phase !== 'betting') return;

    const currentPlayer = gameState.players[gameState.currentPlayerIndex];
    if (!currentPlayer) return;

    // Skip human player
    if (currentPlayer.id === 0) return;

    // Skip players who can't act
    if (currentPlayer.folded || currentPlayer.isEliminated) {
      setGameState(s => {
        const { state: newState } = tryAdvanceZjhPhase(s);
        return newState;
      });
      return;
    }

    const handKey = `${gameState.handNumber}`;
    const isNewHand = lastHandKey.current !== handKey;

    processingRef.current = true;
    setIsProcessing(true);

    const runAITurn = async () => {
      try {
        if (isNewHand) {
          await new Promise(r => setTimeout(r, 1000));
          play('deal');
          lastHandKey.current = handKey;
        } else {
          await new Promise(r => setTimeout(r, 400));
        }

        const action = await decideZjh(gameState, gameState.currentPlayerIndex);

        setGameState(s => {
          let state = processZjhAction(s, gameState.currentPlayerIndex, action);
          const { state: newState } = tryAdvanceZjhPhase(state);
          return newState;
        });
      } catch (err) {
        console.error('ZJH AI turn error:', err);
      } finally {
        processingRef.current = false;
        setIsProcessing(false);
      }
    };

    runAITurn();
  }, [gameState.currentPlayerIndex, gameState.phase, gameState.handNumber, gameState.turnVersion]);
}
