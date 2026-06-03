import { useState, useCallback } from 'react';
import { useGameEngine } from '../hooks/useGameEngine';
import { useGameLoop } from '../hooks/useGameLoop';
import { isLLMConfigured } from '../engine/llm';
import type { GameAction } from '../engine/types';
import { startNewHand, activePlayers } from '../engine/game';
import { PokerTable } from './Table/PokerTable';
import { ActionPanel } from './Controls/ActionPanel';
import { GameInfo } from './HUD/GameInfo';
import { MessageLog } from './HUD/MessageLog';
import { SettingsPanel } from './Settings/SettingsPanel';

interface Props {
  gold: number;
  onGoldDelta: (delta: number) => void;
  onBackToLobby: () => void;
}

export function HoldemGame({ gold, onGoldDelta, onBackToLobby }: Props) {
  const {
    gameState,
    setGameState,
    isProcessing,
    setIsProcessing,
    startHand,
    performAction,
    resetGame,
  } = useGameEngine(gold, onGoldDelta);

  useGameLoop(gameState, setGameState, isProcessing, setIsProcessing);

  const [showSettings, setShowSettings] = useState(false);

  const handleAction = useCallback((action: GameAction) => {
    performAction(0, action);
  }, [performAction]);

  const isGameActive = gameState.phase !== 'idle' && gameState.phase !== 'showdown';
  const isShowdown = gameState.phase === 'showdown';
  const isHumanTurn = gameState.currentPlayerIndex === 0 && isGameActive;
  const activeCount = activePlayers(gameState.players).length;
  const canStart = gameState.phase === 'idle' || gameState.phase === 'showdown';

  const handleStartHand = () => {
    if (activeCount < 2) {
      alert('需要至少2名活跃玩家才能开始!');
      return;
    }
    if (!isLLMConfigured()) {
      setShowSettings(true);
      return;
    }
    setGameState(s => startNewHand(s));
  };

  return (
    <div className="app">
      {/* Header */}
      <div className="header">
        <h1>Texas Hold'em Poker</h1>
        <div className="header-controls">
          <button className="btn" onClick={onBackToLobby}>
            返回大厅
          </button>
          <GameInfo
            phase={gameState.phase}
            handNumber={gameState.handNumber}
            smallBlind={gameState.smallBlind}
            bigBlind={gameState.bigBlind}
          />
          <button className="btn" onClick={() => setShowSettings(true)}>
            API 设置
          </button>
          {canStart && (
            <button className="btn btn-primary" onClick={handleStartHand}>
              开始新手牌
            </button>
          )}
          {canStart && (
            <button className="btn" onClick={resetGame}>
              重置游戏
            </button>
          )}
        </div>
      </div>

      {/* Poker Table */}
      <PokerTable gameState={gameState} />

      {/* Controls */}
      <div className="controls-panel">
        {canStart && !isGameActive && !isShowdown && (
          <div className="waiting-indicator">
            点击"开始新手牌"开始游戏
          </div>
        )}
        {isShowdown && gameState.winners && (
          <div style={{ textAlign: 'center', color: '#ffd700', fontSize: 14 }}>
            {gameState.winners.map(w => {
              const player = gameState.players.find(p => p.id === w.playerId);
              return (
                <div key={w.playerId}>
                  {player?.name} — {w.handResult.description} — 赢得 {w.potAmount}
                </div>
              );
            })}
          </div>
        )}
        {isHumanTurn && (
          <ActionPanel
            gameState={gameState}
            onAction={handleAction}
            isProcessing={isProcessing}
          />
        )}
        {isProcessing && (
          <div className="waiting-indicator">
            AI思考中<span className="dots">...</span>
          </div>
        )}
        {isGameActive && !isHumanTurn && !isProcessing && (
          <div className="waiting-indicator">
            等待 {gameState.players[gameState.currentPlayerIndex]?.name} 行动...
          </div>
        )}
      </div>

      {/* Message Log */}
      <MessageLog messages={gameState.messages} />

      {/* Settings Modal */}
      {showSettings && (
        <SettingsPanel onClose={() => setShowSettings(false)} />
      )}
    </div>
  );
}
