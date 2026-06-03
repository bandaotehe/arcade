# Gold System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add persistent gold system with IndexedDB storage, daily sign-in, and AI auto-replacement to the offline poker app.

**Architecture:** Dexie.js wraps IndexedDB for local persistence. A `walletService` module provides gold CRUD. Game engines gain AI random-chip and auto-replace functions. Hooks sync player gold to DB after each hand. Lobby gains registration/login and sign-in UI.

**Tech Stack:** React 18, TypeScript, Dexie.js, Vite

---

### Task 1: Install Dexie and create database layer

**Files:**
- Create: `src/db/db.ts`
- Create: `src/db/walletService.ts`
- Modify: `package.json`

- [ ] **Step 1: Install dexie**

```bash
cd d:\project_code\1 && npm install dexie
```

- [ ] **Step 2: Create `src/db/db.ts`**

```typescript
import Dexie, { type Table } from 'dexie';

export interface UserRecord {
  id?: number;
  username: string;
  gold: number;
  createdAt: number;
}

export interface SignInRecord {
  id?: number;
  date: string;
  amount: number;
}

export class AppDB extends Dexie {
  users!: Table<UserRecord, number>;
  signins!: Table<SignInRecord, number>;

  constructor() {
    super('PokerAppDB');
    this.version(1).stores({
      users: '++id, username',
      signins: '++id, date',
    });
  }
}

export const db = new AppDB();
```

- [ ] **Step 3: Create `src/db/walletService.ts`**

```typescript
import { db, type UserRecord, type SignInRecord } from './db';

export async function registerUser(username: string): Promise<number> {
  const gold = 2000;
  return db.users.add({ username, gold, createdAt: Date.now() });
}

export async function getUser(): Promise<UserRecord | undefined> {
  return db.users.toCollection().first();
}

export async function getGold(): Promise<number> {
  const user = await getUser();
  return user?.gold ?? 0;
}

export async function updateGold(delta: number): Promise<void> {
  const user = await getUser();
  if (user && user.id) {
    await db.users.update(user.id, { gold: user.gold + delta });
  }
}

export async function getTodaySignIn(): Promise<SignInRecord | undefined> {
  const today = new Date().toISOString().slice(0, 10);
  return db.signins.where('date').equals(today).first();
}

export async function dailySignIn(): Promise<number> {
  const existing = await getTodaySignIn();
  if (existing) throw new Error('今天已签到');
  const amount = 200 + Math.floor(Math.random() * 301);
  await db.signins.add({ date: new Date().toISOString().slice(0, 10), amount });
  await updateGold(amount);
  return amount;
}

export function generateDailySignInAmount(): number {
  return 200 + Math.floor(Math.random() * 301);
}
```

---

### Task 2: Create UserGate component for registration/login

**Files:**
- Create: `src/components/Lobby/UserGate.tsx`

- [ ] **Step 1: Create `src/components/Lobby/UserGate.tsx`**

```typescript
import { useState } from 'react';

interface Props {
  onEnter: (username: string) => void;
}

export function UserGate({ onEnter }: Props) {
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = () => {
    const trimmed = username.trim();
    if (!trimmed) {
      setError('请输入用户名');
      return;
    }
    if (trimmed.length > 12) {
      setError('用户名最多12个字符');
      return;
    }
    onEnter(trimmed);
  };

  return (
    <div className="lobby">
      <div className="arcade-cabinet">
        <div className="crt-screen">
          <div className="screen-content" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
            <div className="neon-title" style={{ fontSize: 24 }}>WELCOME</div>
            <div className="neon-line" />
            <div style={{ color: '#fff', fontSize: 14, marginTop: 10 }}>输入用户名开始游戏</div>
            <input
              type="text"
              value={username}
              onChange={e => { setUsername(e.target.value); setError(''); }}
              onKeyDown={e => e.key === 'Enter' && handleSubmit()}
              placeholder="用户名"
              maxLength={12}
              autoFocus
              style={{
                background: '#111',
                border: '2px solid #0ff',
                color: '#0ff',
                padding: '10px 20px',
                fontSize: 18,
                textAlign: 'center',
                outline: 'none',
                fontFamily: 'inherit',
              }}
            />
            {error && <div style={{ color: '#f44', fontSize: 12 }}>{error}</div>}
            <button
              className="btn btn-primary"
              onClick={handleSubmit}
              style={{ fontSize: 16, padding: '10px 40px' }}
            >
              进入游戏
            </button>
            <div style={{ color: '#888', fontSize: 11, marginTop: 10 }}>
              首次进入赠送 2000 金币
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
```

---

### Task 3: Update Lobby with gold display and daily sign-in

**Files:**
- Modify: `src/components/Lobby/Lobby.tsx`

- [ ] **Step 1: Replace Lobby.tsx content**

```typescript
import { useState, useEffect, useCallback } from 'react';
import { GameCard } from './GameCard';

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
    import('../../db/walletService').then(({ getTodaySignIn }) => {
      getTodaySignIn().then(r => setSignedInToday(!!r));
    });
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
      // already signed in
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
                onClick={() => onEnterGame('holdem')}
              />
              <GameCard
                title="炸金花"
                suits={['♠', '♥', '♣']}
                onClick={() => onEnterGame('zhajinhua')}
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
```

---

### Task 4: Update App.tsx with wallet state flow

**Files:**
- Modify: `src/components/App.tsx`

- [ ] **Step 1: Replace App.tsx content**

```typescript
import { useState, useEffect, useCallback } from 'react';
import type { GameMode } from '../engine/types';
import { UserGate } from './Lobby/UserGate';
import { Lobby } from './Lobby/Lobby';
import { HoldemGame } from './HoldemGame';
import { ZhaJinHuaGame } from './Zjh/ZhaJinHuaGame';
import { getUser, registerUser, getGold, dailySignIn } from '../db/walletService';

export function App() {
  const [gameMode, setGameMode] = useState<GameMode>('lobby');
  const [username, setUsername] = useState<string | null>(null);
  const [gold, setGold] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Load user on mount
  useEffect(() => {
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
      const next = g + delta;
      // Async update IndexedDB
      import('../db/walletService').then(({ updateGold }) => updateGold(delta));
      return next;
    });
  }, []);

  const handleSignIn = useCallback(async (): Promise<number> => {
    const amount = await dailySignIn();
    setGold(g => g + amount);
    return amount;
  }, []);

  const handleBackToLobby = useCallback(async () => {
    // Refresh gold from DB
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
```

---

### Task 5: Update game.ts engine (AI random chips + replacement)

**Files:**
- Modify: `src/engine/game.ts`

- [ ] **Step 1: Add random AI chips and replacement logic at top of file (after imports, before STARTING_CHIPS)**

Replace the constants at line 9-16:

```
const STARTING_CHIPS = 1500;
```
→
```
const AI_CHIP_MIN = 1500;
const AI_CHIP_MAX = 3000;

function randomAIChips(): number {
  return AI_CHIP_MIN + Math.floor(Math.random() * (AI_CHIP_MAX - AI_CHIP_MIN + 1));
}
```

Replace `AI_NAMES`:
```
export const AI_NAMES = [
  'Lucky', 'Ace', 'BluffKing', 'RiverRat',
  'CardShark', 'ChipLeader', 'SlowRoll', 'PocketRocket',
];
```
→
```
const AI_NAME_POOL = [
  'Lucky', 'Ace', 'BluffKing', 'RiverRat',
  'CardShark', 'ChipLeader', 'SlowRoll', 'PocketRocket',
  'DiamondDog', 'SpadeAce', 'HeartQueen', 'ClubKing',
  'AllInAl', 'BettyBluff', 'CoolHand', 'Maverick',
];

let aiNameCounter = 0;

function pickAIName(used: string[]): string {
  const available = AI_NAME_POOL.filter(n => !used.includes(n));
  if (available.length > 0) return available[Math.floor(Math.random() * available.length)];
  return `Player_${++aiNameCounter}`;
}
```

- [ ] **Step 2: Update `createGame` to accept initial gold for human, random chips for AI**

Replace `createGame()` function:

```typescript
export function createGame(humanGold?: number): GameState {
  const hg = humanGold ?? 1500;
  const players: Player[] = [
    createPlayer(0, '你', 0, hg),
    ...AI_NAMES.map((name, i) => createPlayer(i + 1, name, i + 1)),
  ];
  // ...
```

Wait, but `AI_NAMES` was changed to `AI_NAME_POOL`. And AI players should get random chips. Let me provide the complete updated `createGame`:

```typescript
export function createGame(humanGold?: number): GameState {
  const hg = humanGold ?? 1500;
  const usedNames: string[] = ['你'];
  const aiPlayers: Player[] = [];
  for (let i = 0; i < 8; i++) {
    const name = pickAIName(usedNames);
    usedNames.push(name);
    aiPlayers.push(createPlayer(i + 1, name, i + 1));
  }

  return {
    phase: 'idle',
    players: [createPlayer(0, '你', 0, hg), ...aiPlayers],
    communityCards: [],
    deck: [],
    pots: [],
    dealerIndex: 8,
    currentPlayerIndex: -1,
    smallBlind: DEFAULT_SB,
    bigBlind: DEFAULT_BB,
    currentBet: 0,
    minRaise: DEFAULT_BB,
    handNumber: 0,
    messages: [],
    winners: null,
  };
}
```

And update `createPlayer` to accept chips override:

```typescript
function createPlayer(id: number, name: string, seatIndex: number, chipsOverride?: number): Player {
  const chips = id === 0 ? (chipsOverride ?? 1500) : randomAIChips();
  return {
    id,
    name,
    seatIndex,
    chips,
    holeCards: null,
    currentBet: 0,
    totalBet: 0,
    folded: false,
    allIn: false,
    isDealer: false,
    isEliminated: false,
    hasLooked: false,
    lastAction: null,
  };
}
```

- [ ] **Step 3: Add `replaceBankruptAI` function at end of file**

```typescript
export function replaceBankruptAI(state: GameState): GameState {
  const usedNames = state.players.map(p => p.name);
  let changed = false;
  const newMessages = [...state.messages];

  const newPlayers = state.players.map(p => {
    if (p.id !== 0 && p.chips === 0 && p.isEliminated) {
      changed = true;
      const oldName = p.name;
      const newName = pickAIName(usedNames.filter(n => n !== oldName));
      usedNames.push(newName);
      newMessages.push({ text: `${oldName} 已离开`, timestamp: Date.now() });
      newMessages.push({ text: `${newName} 加入了牌桌 (${randomAIChips()} 筹码)`, timestamp: Date.now() + 1 });
      return createPlayer(p.id, newName, p.seatIndex);
    }
    return p;
  });

  if (!changed) return state;
  return { ...state, players: newPlayers, messages: newMessages };
}
```

---

### Task 6: Update zjh-game.ts engine (same pattern)

**Files:**
- Modify: `src/engine/zjh-game.ts`

- [ ] **Step 1: Same changes as Task 5 — random chips + replacement**

Replace `STARTING_CHIPS` and `ZJH_AI_NAMES` at top (lines 7-13):

```
const STARTING_CHIPS = 1500;
```
→
```
const AI_CHIP_MIN = 1500;
const AI_CHIP_MAX = 3000;

function randomAIChips(): number {
  return AI_CHIP_MIN + Math.floor(Math.random() * (AI_CHIP_MAX - AI_CHIP_MIN + 1));
}
```

```
export const ZJH_AI_NAMES = [...]
```
→
```
const AI_NAME_POOL = [
  'Lucky', 'Ace', 'BluffKing', 'RiverRat',
  'CardShark', 'ChipLeader', 'SlowRoll', 'PocketRocket',
  'DiamondDog', 'SpadeAce', 'HeartQueen', 'ClubKing',
  'AllInAl', 'BettyBluff', 'CoolHand', 'Maverick',
];

let aiNameCounter = 0;

function pickAIName(used: string[]): string {
  const available = AI_NAME_POOL.filter(n => !used.includes(n));
  if (available.length > 0) return available[Math.floor(Math.random() * available.length)];
  return `Player_${++aiNameCounter}`;
}
```

- [ ] **Step 2: Update `createZjhGame` and `createZjhPlayer`**

```typescript
export function createZjhGame(humanGold?: number): ZjhGameState {
  const hg = humanGold ?? 1500;
  const usedNames: string[] = ['你'];
  const aiPlayers: Player[] = [];
  for (let i = 0; i < 8; i++) {
    const name = pickAIName(usedNames);
    usedNames.push(name);
    aiPlayers.push(createZjhPlayer(i + 1, name, i + 1));
  }

  return {
    phase: 'idle',
    players: [createZjhPlayer(0, '你', 0, hg), ...aiPlayers],
    deck: [],
    pot: 0,
    currentPlayerIndex: -1,
    currentBet: DEFAULT_BASE_BET,
    minRaise: DEFAULT_BASE_BET,
    baseBet: DEFAULT_BASE_BET,
    handNumber: 0,
    turnVersion: 0,
    messages: [],
    winners: null,
  };
}

function createZjhPlayer(id: number, name: string, seatIndex: number, chipsOverride?: number): Player {
  const chips = id === 0 ? (chipsOverride ?? 1500) : randomAIChips();
  return {
    id,
    name,
    seatIndex,
    chips,
    holeCards: null,
    currentBet: 0,
    totalBet: 0,
    folded: false,
    allIn: false,
    isDealer: false,
    isEliminated: false,
    hasLooked: false,
    lastAction: null,
  };
}
```

- [ ] **Step 3: Add `replaceBankruptZjhAI` at end of file**

```typescript
export function replaceBankruptZjhAI(state: ZjhGameState): ZjhGameState {
  const usedNames = state.players.map(p => p.name);
  let changed = false;
  const newMessages = [...state.messages];

  const newPlayers = state.players.map(p => {
    if (p.id !== 0 && p.chips === 0 && p.isEliminated) {
      changed = true;
      const oldName = p.name;
      const newName = pickAIName(usedNames.filter(n => n !== oldName));
      usedNames.push(newName);
      newMessages.push({ text: `${oldName} 已离开`, timestamp: Date.now() });
      newMessages.push({ text: `${newName} 加入了牌桌 (${randomAIChips()} 筹码)`, timestamp: Date.now() + 1 });
      return createZjhPlayer(p.id, newName, p.seatIndex);
    }
    return p;
  });

  if (!changed) return state;
  return { ...state, players: newPlayers, messages: newMessages };
}
```

---

### Task 7: Update useGameEngine.ts with gold sync and AI replacement

**Files:**
- Modify: `src/hooks/useGameEngine.ts`

- [ ] **Step 1: Replace useGameEngine.ts content**

```typescript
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
    // Replace bankrupt AI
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
```

---

### Task 8: Update useZjhGameEngine.ts with gold sync and AI replacement

**Files:**
- Modify: `src/hooks/useZjhGameEngine.ts`

- [ ] **Step 1: Replace useZjhGameEngine.ts content**

```typescript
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
```

---

### Task 9: Update HoldemGame.tsx and ZhaJinHuaGame.tsx props

**Files:**
- Modify: `src/components/HoldemGame.tsx`
- Modify: `src/components/Zjh/ZhaJinHuaGame.tsx`

- [ ] **Step 1: Update HoldemGame.tsx props and hook usage**

Change the Props interface and hook call (lines 13-15, 17-26):

```typescript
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
```

- [ ] **Step 2: Update ZhaJinHuaGame.tsx props and hook usage**

Change Props interface and hook call (lines 13-15, 17-30):

```typescript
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
```

---

### Task 10: Install deps, build, and verify

**Files:** none (verification only)

- [ ] **Step 1: Install dependencies**

```bash
cd d:\project_code\1 && npm install
```

- [ ] **Step 2: Run TypeScript check**

```bash
cd d:\project_code\1 && npx tsc --noEmit
```

Expected: No type errors.

- [ ] **Step 3: Run Vite build**

```bash
cd d:\project_code\1 && npx vite build
```

Expected: Build succeeds without errors.
