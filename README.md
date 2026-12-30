# 👑 NANA MANIA — 3D Retro Vegas Casino (Android 12+ Offline APK)

**Nana Mania** is a **100% offline**, fully playable 1980s/1990s Vegas-style **3D walkable casino game** built for **Android 12+ (API 31–35)** and desktop web. Zero internet required, zero external network assets, **strictly zero sports betting** — pure classic neon Vegas casino thrills!

---

## ✨ Highlights & Features

### 🕺 Walkable 3D 1980s/1990s Casino Floor + Custom 3D Avatar
- **Walk & Sit Anywhere**: Walk around the neon-lit 3D casino carpet using the on-screen **Android Virtual Thumbstick**, **tap-to-walk**, or **WASD/Arrow keys**, and tap any 3D slot cabinet or classic table to walk right over and **sit down on the stool/chair**.
- **Living Spinning Casino Floor**: Features a gently rotating central motorized slot carousel, overhead spinning **"★ NANA MANIA ★"** neon crown chandelier, neon palm trees, VIP High-Limit Velvet Lounge, spinning 3D Roulette & Big Six Money Wheel, and an optional **Spinning Floor Camera**.
- **3D Character Builder & Modeler**: Customize your character's name (called over the PA in the 3:00 AM Drawings!), build, skin tone, 6 classic 80s/90s hairstyles, 5 retro outfits + colors, hats (Fedora, Dealer Visor, Stetson, Vegas Crown), eyewear, gold chain, and glowing VIP Floor Auras — with a live rotating 3D studio preview.

### 🎰 8 Multi-Line Slot Machines (1 Line → 100 Lines!) + Big Bonus Boards
Every single slot machine has distinct volatility/yield profiles, full variable bet & active-line controls (`+` / `−`, `LOW BET`, `MAX BET`, `TURBO`, `AUTO 25`), glowing SVG paylines, **6 live Progressive & Mystery Jackpots** (`MINI`, `MINOR`, `MAJOR`, `MEGA`, `GRAND`, `SUPER NANA`), and its own **Interactive Big Bonus Board**:
1. **Nana's Triple 7s** (*1982 Classic*) — **1 Line** (3×3), Extreme Volatility / High Yield • *Vault Pick Board*
2. **Neon Fruit Arcade 9** (*1986 Arcade*) — **9 Lines** (5×3), Low Volatility / Steady Wins • *Mega Multiplier Wheel*
3. **Miami Synth Gold 20** (*1988 Miami*) — **20 Lines** (5×3), Balanced Yield • *Briefcase Vault Pick Board*
4. **Pharaoh's VHS Tomb 25** (*1991 Vegas*) — **25 Lines** (5×3), High Yield • *16-Space Pyramid Trail Board*
5. **Midnight Disco 40** (*1984 Funk*) — **40 Lines** (5×4), Medium-High Yield • *Hold & Spin Lightning Lock*
6. **Dragon Dynasty 50** (*1993 Neon*) — **50 Lines** (5×4), High Yield • *Imperial Dragon Jackpot Wheel*
7. **Stardust High-Roller 75** (*1989 VIP*) — **75 Lines** (5×4), Ultra High Yield / VIP Challenge • *Penthouse Dice Trail*
8. **NANA MANIA SUPER 100** (*Signature Flagship*) — **100 Lines** (5×4), All 6 Jackpots • *100-Line Lightning Hold & Spin*

### 🃏 6 Classic 1980s/1990s Table Games (Strictly No Sports Betting)
- **Vegas 21 Blackjack** — 6-deck shoe, 3:2 Blackjack, Hit, Stand, Double Down, Split, and Lucky 7s Mini Jackpot side bet.
- **Neon Sands Roulette** — Animated spinning wheel, straight-up 0–36 (35:1) & outside bets, chip rack, Rebet, and ball history.
- **Bar-Top Video Poker** — Switchable *Jacks or Better (9/6)* & *Deuces Wild*, tap-to-Hold, Royal Flush Jackpot, and Double-or-Nothing gamble.
- **High-Rollers Craps** — Pass Line, Don't Pass, Field, Any 7, Hard Eight, live ON/OFF point puck & dual dice roll.
- **Velvet Baccarat Salon** — Authentic Punto Banco third-card rules, Player/Banker/Tie (8:1), and Bead Road scoreboard.
- **Nana's Big Six Money Wheel** — Iconic 1980s giant spinning prize wheel up to 50:1 + Mini Jackpot!

### 🔔 Random 3:00 AM Casino Drawings, Virtual Nana Card & Unlock Boards
- **3:00 AM Grand Casino Drawings & Hot-Seat Bells**: Live 24-hour Vegas clock rings the casino PA bell at **3:00 AM** (plus surprise Hot-Seat bells!) and spins a live raffle drum with Vegas guests and **your character's name**!
- **Nana Mania Virtual Casino Card**: Climb 6 metallic tiers (`Bronze Club` → `Silver Star` → `Gold Palms` → `Platinum Neon` → `Diamond Mirage` → `NANA ROYALE`) for XP/Comp multipliers, loss cashback rebates, daily bankroll reloads, higher max bets, and permanent Comp Points Perks.
- **4 Progression Unlock & Stamp Boards**: *Casino Floor Board*, *Jackpot Hunter Board*, *80s VIP & Card Board*, and *Nana's Master Stamps*.
- **100% Offline Audio & Persistent Save**: Full procedural Web Audio API retro 80s soundscape (bells, sirens, mechanical reels, coin showers, card deals, dice rolls) + automatic local device saving + JSON save export/import.

---

## 📱 Android 12+ APK Setup & Build

- **Target Platforms**: Android 12, 13, 14, 15, 16+ (`minSdkVersion = 31`, `compileSdkVersion = 35`, `targetSdkVersion = 35`)
- **Offline Permission Guarantee**: Zero `INTERNET` permission in `AndroidManifest.xml` — works 100% offline in airplane mode.

```bash
# Install dependencies
npm install

# Run local web dev server
npm run dev

# Build web bundle & sync into Capacitor Android project
npm run android:sync

# Compile Android 12+ APK
npm run android:apk
# Output APK: android/app/build/outputs/apk/debug/app-debug.apk
```
