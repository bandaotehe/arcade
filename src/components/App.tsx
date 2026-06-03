import { useState, useEffect, useCallback } from 'react';
import type { GameMode } from '../engine/types';
import { UserGate } from './Lobby/UserGate';
import { Lobby } from './Lobby/Lobby';
import { HoldemGame } from './HoldemGame';
import { ZhaJinHuaGame } from './Zjh/ZhaJinHuaGame';
import { getUser, registerUser, getGold, dailySignIn, updateGold } from '../db/walletService';
import { loadSounds } from '../audio/soundManager';

export function App() {
  const [gameMode, setGameMode] = useState<GameMode>('lobby');
  const [username, setUsername] = useState<string | null>(null);
  const [gold, setGold] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Load user and sounds on mount
  useEffect(() => {
    loadSounds();
    getUser().then(user => {
      if (user) {
        setUsername(user.username);
        setGold(user.gold);
      }
      setLoading(false);
    });
  }, []);

  const handleRegister = useCallback(async (name: string) => {
    await registerUser(name);
    const user = await getUser();
    if (user) {
      setUsername(user.username);
      setGold(user.gold);
    }
  }, []);

  const handleGoldDelta = useCallback((delta: number) => {
    setGold(g => {
      const next = Math.max(0, g + delta);
      updateGold(delta);
      return next;
    });
  }, []);

  const handleSignIn = useCallback(async (): Promise<number> => {
    const amount = await dailySignIn();
    setGold(g => g + amount);
    return amount;
  }, []);

  const handleBackToLobby = useCallback(async () => {
    const currentGold = await getGold();
    setGold(currentGold);
    setGameMode('lobby');
  }, []);

  if (loading) {
    return (
      <div className="lobby" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0ff' }}>
        加载中...
      </div>
    );
  }

  if (!username) {
    return <UserGate onEnter={handleRegister} />;
  }

  if (gameMode === 'lobby') {
    return (
      <Lobby
        username={username}
        gold={gold}
        onEnterGame={(mode) => setGameMode(mode)}
        onSignIn={handleSignIn}
      />
    );
  }
  if (gameMode === 'holdem') {
    return (
      <HoldemGame
        gold={gold}
        onGoldDelta={handleGoldDelta}
        onBackToLobby={handleBackToLobby}
      />
    );
  }
  if (gameMode === 'zhajinhua') {
    return (
      <ZhaJinHuaGame
        gold={gold}
        onGoldDelta={handleGoldDelta}
        onBackToLobby={handleBackToLobby}
      />
    );
  }
  return null;
}
