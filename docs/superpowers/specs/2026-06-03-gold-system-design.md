# Gold System Design

## Overview

Add persistent gold (金币) system to the offline single-player poker app. Gold is stored in IndexedDB via Dexie.js, shared across Texas Hold'em and ZhaJinHua mini-games. AI players use in-memory virtual balances and auto-replace when bankrupt.

## Architecture

```
React App (纯前端, 离线)
├── IndexedDB (Dexie.js)     ← 持久化：用户余额 + 签到记录
├── src/db/db.ts             ← Dexie 数据库定义
├── src/db/walletService.ts  ← 金币读写操作
├── Lobby                    ← 注册/登录 + 余额显示 + 签到
├── HoldemGame / ZhaJinHuaGame
│   └── 每局结束 → 同步金币到 IndexedDB
└── AI 管理                  ← AI虚拟余额 + 淘汰/替换
```

## Database Schema (Dexie/IndexedDB)

- `users`: id (auto), username, gold, createdAt
- `signins`: id (auto), date (YYYY-MM-DD string), amount

Single-user design — one account per device.

## Gold Flow

1. Register → +2000 gold → IndexedDB
2. Daily sign-in → +200~500 gold → IndexedDB (once per day)
3. Win vs AI → gold transferred from AI virtual balance to player DB
4. Lose vs AI → gold deducted from player DB
5. AI bankrupt → AI leaves, message shown, new AI joins after 2s with random 1500-3000 gold
6. Player bankrupt → cannot bet, wait for daily sign-in

## Key Changes

### New Files
- `src/db/db.ts` — Dexie instance + table definitions
- `src/db/walletService.ts` — gold CRUD operations
- `src/components/Lobby/UserGate.tsx` — registration/login screen

### Modified Files
- `package.json` — add `dexie` dependency
- `src/components/App.tsx` — wallet state, user auth flow
- `src/components/Lobby/Lobby.tsx` — balance display + sign-in button
- `src/engine/game.ts` — AI random chips 1500-3000, AI auto-replace
- `src/engine/zjh-game.ts` — same as above
- `src/hooks/useGameEngine.ts` — sync gold after each hand
- `src/hooks/useZjhGameEngine.ts` — same

### Table Buy-in

Player sits with entire wallet balance as chips. After each hand, chip delta is written back to IndexedDB.
