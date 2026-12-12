# HussHussan — Product Requirements Document (PRODUCT.md)

## 1. Product Vision
**HussHussan** is a fast-paced, zero-friction, browser-based competitive party game centered around **hussing**. Players face off in real-time matches where victory goes to whoever husses the **fastest, hardest, and loudest**—measured simultaneously through **microphone audio analysis** and **webcam computer vision** tracking traditional hussing arm movements.

Designed for instant fun with friends, HussHussan requires **no accounts, logins, or signups**. Players open the web app, create or join a room with a short Kahoot-style code, and start competing within seconds.

---

## 2. Target Audience & Core Principles
- **Audience:** Casual gamers, friend groups, streamers, and party-game enthusiasts looking for high-energy, hilarious head-to-head browser competition.
- **Zero Friction:** No authentication or onboarding walls. Enter a nickname (optional/auto-generated), grant mic + camera access, type a room code, and play.
- **Immediate Visual Feedback:** Every huss should feel electric—driven by an animated **Huss Meter** with escalating fire auras, live audio/motion feedback, and crisp competitive UI.
- **Fair & Responsive:** Lightweight client-side audio and pose processing with calibration so players on different setups compete on a level playing field.

---

## 3. Scope & Release Phases

### MVP (v1.0)
- Main Menu (`Play`, `Settings`, `Credits`).
- Mode selection with **1v1 (Duos)** playable and **2v2 (Groupies)** displayed as *Coming Soon* (disabled/locked).
- Kahoot-style room code generation and browser-based join flow.
- Real-time microphone loudness/cadence tracking + computer vision arm-movement tracking.
- Animated **Huss Meter** per player with progressive fire aura effects.
- **Win Streak Counter** displayed above players on consecutive wins.
- **Compact Leaderboard** (session/room and/or anonymous nickname rankings without login).

### Future Releases (v2.0+)
- **2v2 (Groupies)** team mode (combined team Huss Meters, synchronized huss bonuses, team streaks).
- Spectator mode & custom room rules (round duration, best-of-N).
- Cosmetic meter themes / unlockable visual effects (stored locally or per-session).

---

## 4. User Flows & Screens

### 4.1 Main Menu
Clean, high-energy landing screen with three primary buttons:
1. **Play** — Navigates to Mode Selection.
2. **Settings** — Opens audio, camera, sensitivity/calibration, and general preferences.
3. **Credits** — Displays creators, contributors, and open-source/library attributions.

### 4.2 Mode Selection
After clicking **Play**, the user chooses a game mode:
- **1v1 (Duos)** *(Active in v1.0)*: Head-to-head competitive match between two hussers.
- **2v2 (Groupies)** *(Future Release)*: Shown as a locked/teased card labeled **"Coming Soon"** — not playable in v1.0.

### 4.3 Multiplayer Lobby (Kahoot-Style Room Codes)
- **Host Flow:**
  - Clicks **Create Room** -> server generates a short, easy-to-type room code (e.g., 6 characters like `482910` or `HUSS42`).
  - Displays the room code prominently (with one-click copy).
  - Shows connected players, camera/mic readiness indicators, and a **Start Match** button once both players are ready.
- **Join Flow:**
  - Client clicks **Join Room**, enters the room code and a short display name (no signup required).
  - Browser prompts for Microphone and Camera permissions and runs a quick live preview check.
- **Matchmaking Simplicity:** Rooms are ephemeral and automatically cleaned up when empty.

### 4.4 Active Match HUD
- Split-screen or side-by-side player cards showing each husser's live webcam feed (or stylized silhouette/avatar overlay with pose skeleton feedback), nickname, and **Streak Counter** badge above their head/card if they have an active win streak.
- **Countdown** (`3 - 2 - 1 - HUSS!`) before scoring begins.
- **Round Timer** (e.g., 15–30 seconds per round) displayed prominently at top-center.
- **Huss Meters** for each player filling and pulsing dynamically in real time.
- **Live Feedback Indicators** for Audio Intensity (loudness) and Motion Intensity (arm speed/form).

### 4.5 Post-Match & Rematch Screen
- Declares the round/match winner with Peak Huss Score, Average Speed, Peak Loudness, and updated **Win Streak**.
- Displays the **Compact Leaderboard**.
- Quick actions: **Rematch** (keeps room & streaks alive), **Back to Lobby**, or **Main Menu**.

---

## 5. Core Gameplay Mechanics

### 5.1 Dual-Input Detection (Audio + Computer Vision)
To win, players must combine vocal loudness/speed with traditional hussing arm movements:

1. **Microphone Tracking (Loudness & Cadence):**
   - Uses Web Audio API (`AnalyserNode`) to measure real-time RMS volume / dB level and peak frequency/cadence of husses.
   - Detects rhythmic bursts rather than constant background noise (high-pass filtering + noise floor calibration in Settings).

2. **Computer Vision Tracking (Traditional Hussing Arm Movements):**
   - Uses browser-based pose/body tracking (e.g., MediaPipe Pose / TensorFlow.js MoveNet) to track shoulder, elbow, and wrist keypoints.
   - Measures:
     - **Arm Movement Speed (Velocity):** How fast the arms pump/swing in the hussing motion.
     - **Repetition Cadence:** Rhythmic alternation / pumping frequency.
     - **Motion Intensity / Range:** Amplitude of traditional hussing arm strokes.

3. **Combined Huss Score & Anti-Cheese Rules:**
   - Real-time **Huss Rate** is computed as a weighted combination of Audio Score + Arm Motion Score.
   - **Synergy Requirement:** Both inputs must be active to reach maximum output (e.g., yelling without moving arms or waving arms silently caps meter gain), encouraging authentic hussing.

### 5.2 Huss Meter & Fire Aura Progression
Each player has an individual **Huss Meter** that responds instantaneously to their hussing intensity and decays slightly if they slow down:

| Tier | Meter Range | Visual Treatment |
| :--- | :--- | :--- |
| **Tier 1 — Warmup** | 0% – 30% | Smooth animated bar fill with subtle glow. |
| **Tier 2 — Heating Up** | 31% – 60% | Faster bar pulse, warm amber/orange gradient, ember particles rising. |
| **Tier 3 — Blazing** | 61% – 85% | Animated **fire aura** begins enclosing the meter edges, intense flicker & heat shimmer. |
| **Tier 4 — MAX HUSS** | 86% – 100% | Full raging **fire aura** completely enveloping the bar, screen-edge glow, sparks, and peak audio/visual hype. |

### 5.3 Win Streak Mechanics
- Tracks consecutive 1v1 victories without a loss during a session (persisted locally via `localStorage` or session token—no login required).
- Whenever a player has a streak of **2 or more wins**, a **Streak Counter** (e.g., flame icon + `3🔥` / `5 STREAK`) is displayed prominently **above the player** in the lobby and during matches.
- Losing a match resets the player's current streak to `0` (while optionally preserving their best streak for the leaderboard).

### 5.4 Compact Leaderboard
- A sleek, space-efficient leaderboard accessible from the lobby and post-match screen (and optionally collapsible on the main menu).
- Displays top players by **Best Huss Score** and **Highest Win Streak** using their chosen display name.
- Kept compact (e.g., Top 5–10 rows) with minimal columns: **Rank**, **Player**, **Peak Huss**, and **Streak**.
- No account registration required; entries are tied to session/browser nicknames.

---

## 6. Settings & Credits

### 6.1 Settings
- **Microphone Input:** Device selector, live mic level bar, noise-gate / sensitivity slider.
- **Camera Input:** Device selector, live camera preview with optional pose-tracking overlay toggle.
- **Audio Controls:** Master volume, SFX volume, mute toggle.
- **Calibration:** Quick "Test Your Huss" calibration widget to verify mic + arm tracking before joining a match.

### 6.2 Credits
- Clean modal or screen listing project creators, contributors, and third-party libraries/assets used.

---

## 7. Non-Functional & Technical Considerations
- **Platform:** Modern desktop and mobile web browsers (Chrome, Edge, Safari, Firefox) supporting WebRTC/MediaDevices (`getUserMedia`), Web Audio API, and WebGL/WASM for client-side computer vision.
- **Privacy First:** All video and audio processing for scoring runs **locally on the client browser**. Only numeric scores, meter states, and match metadata are transmitted over WebSockets (optional peer-to-peer video feed can be toggled or kept local/lightweight).
- **Low Latency:** Real-time state sync via WebSockets (e.g., Socket.IO or native WebSockets) for room codes, countdown sync, live Huss Meter updates, and match results.
- **Performance:** Target 30+ FPS pose tracking and 60 FPS UI animations (Huss Meter & fire aura) without stuttering on standard laptops.
- **Graceful Permissions Handling:** Clear, friendly prompts if camera or microphone permissions are denied, with instructions to re-enable.

---

## 8. Success Criteria (v1.0)
- A player can launch the app, create a 1v1 room, share a code, and start a match with a friend in **under 30 seconds** with zero signup.
- Both microphone loudness/cadence and webcam arm-movement tracking reliably drive the Huss Meter in real time.
- The Huss Meter visibly escalates into an animated fire aura at high huss intensity.
- Consecutive wins accurately display and increment the **Streak Counter** above the winning player, and reset upon defeat.
- The **Compact Leaderboard** updates accurately after matches.
- **2v2 (Groupies)** is clearly visible in Mode Selection as a future release without blocking or cluttering the 1v1 experience.
