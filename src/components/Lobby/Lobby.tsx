import { useState, useEffect, useCallback } from 'react';
import { GameCard } from './GameCard';
import { getTodaySignIn } from '../../db/walletService';
import { play, isMuted, setMuted } from '../../audio/soundManager';

interface Props {
  username: string;
  gold: number;
  onEnterGame: (mode: 'holdem' | 'zhajinhua') => void;
  onSignIn: () => Promise<number>;
}

export function Lobby({ username, gold, onEnterGame, onSignIn }: Props) {
  const [glitchTrigger, setGlitchTrigger] = useState(false);
  const [signedInToday, setSignedInToday] = useState(false);
  const [signInAmount, setSignInAmount] = useState<number | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [muted, setMutedState] = useState(isMuted());

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setMutedState(next);
  };

  useEffect(() => {
    const interval = setInterval(() => {
      if (Math.random() < 0.15) {
        setGlitchTrigger(true);
        setTimeout(() => setGlitchTrigger(false), 200);
      }
    }, 8000);
    return () => clearInterval(interval);
  }, []);

  // Check if already signed in today
  useEffect(() => {
    getTodaySignIn().then(r => setSignedInToday(!!r));
  }, [gold]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      onEnterGame('holdem');
    }
  }, [onEnterGame]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const handleSignIn = async () => {
    if (signingIn || signedInToday) return;
    setSigningIn(true);
    try {
      const amount = await onSignIn();
      setSignInAmount(amount);
      setSignedInToday(true);
    } catch {
      setSignedInToday(true);
    } finally {
      setSigningIn(false);
    }
  };

  const screenCls = ['crt-screen', glitchTrigger ? 'glitch' : ''].filter(Boolean).join(' ');

  return (
    <div className="lobby">
      <div className="arcade-cabinet">
        <div className={screenCls}>
          <div className="screen-content">
            <div className="neon-title">GAME LOBBY</div>
            <div className="neon-line" />

            {/* Player info */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 30, marginTop: 8, color: '#aaa', fontSize: 12 }}>
              <span>玩家: {username}</span>
              <span style={{ color: '#ffd700' }}>金币: {gold}</span>
            </div>

            {/* Game Grid */}
            <div className="game-grid">
              <GameCard
                title="TEXAS HOLD'EM"
                suits={['♠', '♥', '♦', '♣']}
                onClick={() => { play('click'); onEnterGame('holdem'); }}
              />
              <GameCard
                title="炸金花"
                suits={['♠', '♥', '♣']}
                onClick={() => { play('click'); onEnterGame('zhajinhua'); }}
              />
              <GameCard
                title="COMING SOON"
                locked
              />
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="lobby-bottom">
          <span className="version-text">VER 1.0</span>
          <button
            className="btn"
            onClick={toggleMute}
            style={{ fontSize: 11, padding: '2px 8px', background: 'transparent', border: '1px solid #555', color: '#aaa' }}
          >
            {muted ? 'SOUND OFF' : 'SOUND ON'}
          </button>
          <span className="insert-coin" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            {!signedInToday ? (
              <button
                className="btn btn-primary"
                onClick={handleSignIn}
                disabled={signingIn}
                style={{ fontSize: 12, padding: '4px 16px' }}
              >
                {signingIn ? '签到中...' : '每日签到'}
              </button>
            ) : signInAmount ? (
              <span style={{ color: '#ffd700', fontSize: 12 }}>签到 +{signInAmount}</span>
            ) : (
              <span style={{ color: '#888', fontSize: 11 }}>已签到</span>
            )}
          </span>
          <span className="version-text">CREDITS {gold}</span>
        </div>
      </div>
    </div>
  );
}
