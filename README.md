# Texas Hold'em Poker

A fully playable Texas Hold'em game built with vanilla JS + Vite.

## Project Structure

```
poker-game/
├── index.html           # Entry point / table markup
├── package.json
└── src/
    ├── main.js          # App controller — wires game + AI + renderer
    ├── game.js          # State machine: dealing, betting, phase transitions
    ├── evaluator.js     # Hand evaluator (best-of-7, all 21 combinations)
    ├── renderer.js      # All DOM updates — reads state, never mutates
    └── style.css        # Table, cards, seats, actions
```

## Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) v18 or later

### Run in VS Code

1. Open the `poker-game/` folder in VS Code
2. Open the integrated terminal (`Ctrl + `` ` ``)
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the dev server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:5173` in your browser

### Build for production
```bash
npm run build
# Output in dist/
```

## Gameplay

- **7 players** — you (bottom seat) + 6 AI opponents
- **Dealer button** rotates each hand; small/big blinds post automatically
- **Actions:** Fold · Check · Call · Raise (slider) · All In
- **Phases:** Pre-Flop → Flop → Turn → River → Showdown
- **Hand evaluation** finds the best 5 from 7 cards across all 21 combinations
- **Winner** is declared at showdown with hand name displayed; pot is awarded (split on tie)
- **AI** uses simple probabilistic logic (check/bet/call/fold)

## Hand Rankings (highest → lowest)

| Rank | Name |
|------|------|
| 9 | Royal Flush |
| 8 | Straight Flush |
| 7 | Four of a Kind |
| 6 | Full House |
| 5 | Flush |
| 4 | Straight |
| 3 | Three of a Kind |
| 2 | Two Pair |
| 1 | One Pair |
| 0 | High Card |

## What's Next (roadmap)

- [ ] Side pot calculation for all-in situations
- [ ] Card dealing animation
- [ ] Smarter AI (hand strength estimation)
- [ ] Multiplayer via WebSockets
- [ ] Sound effects
- [ ] Persistent chip counts (localStorage)
