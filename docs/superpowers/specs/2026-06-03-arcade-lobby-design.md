# Arcade Game Lobby — Design Spec

## Overview
Add a retro 90s arcade-style game lobby as the entry point, replacing the direct poker table. User navigates from lobby → poker game and back.

## Tech
- React + TypeScript (existing stack)
- Google Font: `Press Start 2P` (pixel font for titles)
- Pure CSS (arcade theme, no library)
- Page routing via React state (no router needed — just `page` state)

## Architecture

```
App.tsx
├── page === 'lobby' → <Lobby />
└── page === 'game'  → (existing poker table)

src/components/Lobby/
├── Lobby.tsx        # Main lobby layout
└── GameCard.tsx     # Individual game selection card
src/styles/
└── arcade-theme.css # Arcade visual styles
```

## Visual Design

### CRT Monitor Effect
- Dark background with subtle noise texture (CSS gradient noise)
- Scanlines via `repeating-linear-gradient` overlay
- Subtle vignette (radial-gradient at edges)
- Slight greenish-blue tint to simulate phosphor glow

### Neon Sign Typography
- Titles use `Press Start 2P` with layered text-shadow (pink/cyan neon)
- Game card titles in white/yellow neon
- "INSERT COIN" blinking text at bottom

### Arcade Cabinet Frame
- Dark metallic border around the "screen" area
- Corner rivets (CSS pseudo-elements or small divs)
- Screen has slight border-radius for CRT curvature

### Game Card
- Neon-bordered rectangle
- Game name + suit symbols (♦ ♥ TEXAS HOLD'EM ♠ ♣)
- "ENTER" button styled like arcade cabinet start button
- Locked "coming soon" cards for future games

### Color Palette
- Background: #0a0a0f (near black)
- Screen: #0d1117 with green-blue tint
- Neon Pink: #ff2d95
- Neon Cyan: #0ff0fc
- Neon Yellow: #ffd700
- Frame: #2a2a2a

## Out of Scope
- Multiple games (only Texas Hold'em placeholder)
- High score / leaderboard
- Sound effects
- Animated sprite characters
