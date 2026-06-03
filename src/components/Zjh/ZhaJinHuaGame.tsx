import { useState } from 'react';
import { useZjhGameEngine } from '../../hooks/useZjhGameEngine';
import { useZjhGameLoop } from '../../hooks/useZjhGameLoop';
import { isLLMConfigured } from '../../engine/llm';
import { activeZjhPlayers } from '../../engine/zjh-game';
import type { ZjhGameAction } from '../../engine/zjh-types';
import { ZjhTable } from './ZjhTable';
import { ZjhActionPanel } from './ZjhActionPanel';
import { ZjhGameInfo } from './ZjhGameInfo';
import { MessageLog } from '../HUD/MessageLog';
import { SettingsPanel } from '../Settings/SettingsPanel';

interface Props {
  gold: number;
  onGoldDelta: (delta: number) => void;
  onBackToLobby: () => void;
}

export function ZhaJinHuaGame({ gold, onGoldDelta, onBackToLobby }: Props) {
  const {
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
  } = useZjhGameEngine(gold, onGoldDelta);

  useZjhGameLoop(gameState, setGameState, isProcessing, setIsProcessing);

  const [showSettings, setShowSettings] = useState(false);

  const isGameActive = gameState.phase === 'betting';
  const isShowdown = gameState.phase === 'showdown';
  const isHumanTurn = gameState.currentPlayerIndex === 0 && isGameActive;
  const activeCount = activeZjhPlayers(gameState.players).length;
  const canStart = gameState.phase === 'idle' || gameState.phase === 'showdown';

  const humanPlayer = gameState.players[0];

  const handleStartHand = () => {
    if (activeCount < 2) {
      alert('需要至少2名活跃玩家才能开始!');
      return;
    }
    if (!isLLMConfigured()) {
      setShowSettings(true);
      return;
    }
    startHand();
  };

  const handleAction = (action: ZjhGameAction) => {
    if (action.type === 'compare') {
      setCompareMode(true);
    } else {
      performAction(0, action);
    }
  };

  return (
    <div className="app">
      <div className="header">
        <h1>炸金花 — Three Card Poker</h1>
        <div className="header-controls">
          <button className="btn" onClick={onBackToLobby}>
            返回大厅
          </button>
          <ZjhGameInfo
            phase={gameState.phase}
            handNumber={gameState.handNumber}
            pot={gameState.pot}
            currentBet={gameState.currentBet}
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

      <ZjhTable
        gameState={gameState}
        compareMode={compareMode}
        onCompareTarget={initiateCompare}
      />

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
        {isHumanTurn && !compareMode && (
          <ZjhActionPanel
            gameState={gameState}
            onAction={handleAction}
            onLook={lookAtCards}
            isProcessing={isProcessing}
          />
        )}
        {compareMode && (
          <div className="compare-instruction">点击要挑战的对手</div>
        )}
        {isProcessing && (
          <div className="waiting-indicator">
            AI思考中<span className="dots">...</span>
          </div>
        )}
        {isGameActive && !isHumanTurn && !isProcessing && !compareMode && (
          <div className="waiting-indicator">
            等待 {gameState.players[gameState.currentPlayerIndex]?.name} 行动...
          </div>
        )}
      </div>

      <MessageLog messages={gameState.messages} />

      {showSettings && (
        <SettingsPanel onClose={() => setShowSettings(false)} />
      )}
    </div>
  );
}
