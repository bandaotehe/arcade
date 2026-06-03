# Texas Hold'em Poker — Design Spec

## Overview
Single-player Texas Hold'em poker game with 8 LLM-powered AI opponents. Built with React + TypeScript, game engine separated from UI.

## Tech Stack
- React 18 + TypeScript
- Vite (build tool)
- Pure CSS (casino theme, no UI library)
- OpenAI-compatible API for AI decisions

## Architecture: Engine/UI Separation

```
src/
├── engine/           # Pure TypeScript, zero UI dependency
│   ├── types.ts      # Card, Player, GameState, GameAction, etc.
│   ├── deck.ts       # 52-card deck, Fisher-Yates shuffle, deal
│   ├── evaluator.ts  # Best 5-of-7 hand evaluation + comparison
│   ├── game.ts       # Phase flow, betting rounds, side pots, showdown
│   ├── llm.ts        # Prompt builder, OpenAI API call, response parser
│   └── index.ts
├── components/       # React UI
│   ├── App.tsx
│   ├── Table/        # PokerTable, CommunityCards, PotDisplay
│   ├── Player/       # PlayerSeat, PlayerHand
│   ├── Controls/     # ActionPanel, RaiseSlider
│   ├── HUD/          # GameInfo, MessageLog
│   └── Settings/     # SettingsPanel (API config)
├── hooks/
│   ├── useGameEngine.ts  # Game state + dispatch
│   └── useGameLoop.ts    # Turn management, AI auto-play
├── styles/
│   └── casino-theme.css
└── main.tsx
```

## Game Rules
- 9-player table (1 human + 8 AI)
- Starting chips: 1500, SB: 10, BB: 20
- Full betting rounds: preflop, flop, turn, river
- Actions: fold, check, call, raise, all-in
- Side pots for all-in scenarios
- No limit betting

## AI (LLM) Design
- Pure LLM mode: every AI decision goes through the API
- OpenAI-compatible `/v1/chat/completions` endpoint
- Configurable: base URL, API key, model name, timeout
- Prompt: Chinese-language game state description, structured JSON output
- Output format: `{"action": "fold"|"call"|"raise"|"allin", "amount": number}`

## UI Layout
- Oval green felt table background
- Human player at bottom center
- 8 AI seats distributed around the oval (4 top, 2 left, 2 right)
- Community cards in table center
- Pot amount displayed near community cards
- Action panel below player area (contextual, shown only on player's turn)
- Chip stacks visible on each seat
- Message log in bottom-right corner

## Data Flow
```
User action → ActionPanel → dispatch(action) → game.process() → new GameState → re-render
AI turn → useGameLoop detects → llm.decide() → dispatch(action) → game.process() → new GameState → re-render
```

## Out of Scope
- Tournament mode (cash game only, single table)
- Multiplayer/networking
- Authentication/user accounts
- Sound effects (can add later)
