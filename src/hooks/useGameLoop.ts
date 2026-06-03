import { useEffect, useRef } from 'react';
import type { GameState } from '../engine/types';
import { decide } from '../engine/llm';
import { processAction, advanceToNextPlayer, tryAdvancePhase } from '../engine/game';
import { play } from '../audio/soundManager';

// Animation delays (ms) for phase transitions before first AI action
const PHASE_INTRO_DELAYS: Record<string, number> = {
  preflop: 1000,  // deal animation
  flop: 1300,     // 3-card flip reveal
  turn: 600,      // 1-card flip reveal
  river: 600,     // 1-card flip reveal
};

export function useGameLoop(
  gameState: GameState,
  setGameState: (updater: (s: GameState) => GameState) => void,
  isProcessing: boolean,
  setIsProcessing: (v: boolean) => void,
) {
  const processingRef = useRef(false);
  const lastPhaseKey = useRef('');

  useEffect(() => {
    if (isProcessing || processingRef.current) return;
    if (gameState.phase === 'idle' || gameState.phase === 'showdown') return;

    const currentPlayer = gameState.players[gameState.currentPlayerIndex];
    if (!currentPlayer) return;

    // Skip if it's not an AI turn
    if (currentPlayer.id === 0) return; // human player

    // Skip if player can't act
    if (currentPlayer.folded || currentPlayer.isEliminated || currentPlayer.allIn) {
      setGameState(s => {
        let state = advanceToNextPlayer(s);
        const { state: newState, phaseChanged } = tryAdvancePhase(state);
        return phaseChanged ? newState : state;
      });
      return;
    }

    // Determine if this is the first action in a new phase/hand
    const phaseKey = `${gameState.handNumber}-${gameState.phase}`;
    const isPhaseStart = lastPhaseKey.current !== phaseKey;

    // It's an AI turn — call LLM
    processingRef.current = true;
    setIsProcessing(true);

    const runAITurn = async () => {
      try {
        // If this is the first action in a new phase, wait for intro animation
        if (isPhaseStart) {
          const delay = PHASE_INTRO_DELAYS[gameState.phase] || 600;
          play('deal');
          await new Promise(r => setTimeout(r, delay));
          lastPhaseKey.current = phaseKey;
        } else {
          // Regular delay between actions for readability
          await new Promise(r => setTimeout(r, 400));
        }

        const action = await decide(gameState, gameState.currentPlayerIndex);

        setGameState(s => {
          let state = processAction(s, gameState.currentPlayerIndex, action);
          const { state: newState, phaseChanged } = tryAdvancePhase(state);

          if (phaseChanged) {
            state = newState;
          } else {
            state = advanceToNextPlayer(state);
            // Skip all-in/folded players
            for (let i = 0; i < 10; i++) {
              const np = state.players[state.currentPlayerIndex];
              if (!np || np.allIn || np.folded || np.isEliminated) {
                const { state: s2, phaseChanged: pc2 } = tryAdvancePhase(state);
                if (pc2) { state = s2; continue; }
                state = advanceToNextPlayer(state);
              } else {
                break;
              }
            }
          }

          return state;
        });
      } catch (err) {
        console.error('AI turn error:', err);
      } finally {
        processingRef.current = false;
        setIsProcessing(false);
      }
    };

    runAITurn();
  }, [gameState.currentPlayerIndex, gameState.phase, gameState.handNumber]);

  // Reset phase tracking when hand changes or phase goes idle
  useEffect(() => {
    if (gameState.phase === 'idle' || gameState.phase === 'showdown') {
      lastPhaseKey.current = '';
    }
  }, [gameState.handNumber, gameState.phase]);
}
