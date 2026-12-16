# Nearword

**Live demo:** https://nearword-ijua.onrender.com. Hosted on Render's free tier, so the first request after a quiet spell can take up to a minute while the server wakes up.

**A real-time multiplayer word game where every guess is scored by meaning, not spelling.**

Players race to find a secret word. Each guess gets a temperature from 0 to 100 based on how close its *meaning* is to the secret, computed with a sentence-embedding model on the server. Everyone sees how hot everyone else is getting in real time, but never their words.

![Gameplay](docs/screenshots/03-playing.png)

## Features

- **Semantic scoring.** Guesses are embedded with `all-MiniLM-L6-v2` (384-d) and compared to the secret with cosine similarity. Each guess also gets a rank against a 1,100+ word vocabulary, so "#3" means only two words are closer.
- **Live multiplayer rooms.** 4-letter room codes, up to 8 players, host controls, 1 to 5 rounds. Socket.IO streams each player's best temperature as a "race track" without leaking their guesses.
- **Daily puzzle.** One deterministic secret per day for everyone, with a MongoDB-backed leaderboard. The server checks the winning word before accepting a result, so the board can't be faked from the browser.
- **Hints from the embedding space.** A hint is a real neighbour of the secret, picked halfway between your best rank and the answer.
- **Optional Claude round notes.** With `ANTHROPIC_API_KEY` set, Claude writes one line after each round explaining how the closest guesses connect to the answer. Without a key the game is fully playable.
- **Zero-setup local run.** No MongoDB installed? The server starts an in-memory MongoDB automatically.
- **Motion.** Spring-animated heat bars, a live thermometer, reordering guess lists, letter-by-letter reveal and confetti, all respecting `prefers-reduced-motion`.

## Screenshots

| Home | Lobby |
| --- | --- |
| ![Home](docs/screenshots/01-home.png) | ![Lobby](docs/screenshots/02-lobby.png) |
| **Someone found it** | **Round results** |
| ![Solved](docs/screenshots/04-someone-solved.png) | ![Results](docs/screenshots/05-round-end.png) |

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Motion (Framer Motion), React Router |
| Realtime | Socket.IO (rooms, acknowledgements, broadcast state) |
| Backend | Node.js, Express 5, Zod validation |
| Database | MongoDB with Mongoose (matches, daily results, aggregation for stats) |
| AI | Transformers.js running MiniLM sentence embeddings in Node; optional Claude API for round notes |
| Quality | Node test runner, GitHub Actions CI, Docker |

## How the scoring works

1. On startup the server embeds the whole vocabulary once and caches the matrix to disk (`.cache/vocab-*.bin`), so later starts take milliseconds.
2. When a round starts, the secret is compared with every vocabulary word and the list is sorted. That gives each word a rank and sets the temperature scale: the closest non-secret word maps to about 99 degrees and the 800th closest maps to 0.
3. A guess outside the vocabulary is embedded on the fly (and cached) so players can type anything.
4. Points reward efficiency and speed: `max(200, 1000 - 20 x (guesses - 1)) + up to 300 for speed`, plus 250 for solving first. Players who don't solve get `3 x best temperature`.

## Architecture

```
client (React + Socket.IO client)
   |  REST: /api/daily, /api/daily/guess, /api/daily/result, /api/stats
   |  WebSocket: room:create, room:join, game:start, guess, hint, room:state, round:end
server (Express + Socket.IO)
   |-- game/semantics.js   embeddings, ranking, temperature scale, hints
   |-- game/rooms.js       room lifecycle, timers, scoring, broadcasts
   |-- ai/embeddings.js    Transformers.js pipeline + on-disk vector cache
   |-- ai/claude.js        optional one-line round explanation
   `-- models/             Match, DailyResult (Mongoose)
MongoDB (Atlas, local, or in-memory for development)
```

## Claude with your own key

Anyone using the app can turn on the Claude features without a server key: open the **Claude** control in the header, paste an Anthropic API key, and the app checks it with a free API call before saving it. With a key, Claude will explain how the closest guesses connect to each secret word.

- The key is kept in the browser (localStorage) until you remove it.
- The browser sends it only to this app's own `/api` routes in an `x-anthropic-key` header (and with the room join message for the multiplayer game; the host's key is used first). The server uses it for that request only and never stores or logs it.
- Usage is billed to the key owner's Anthropic account. If `ANTHROPIC_API_KEY` is set on the server, Claude is on for everyone.

## Deploy

`render.yaml` describes one free Render web service that runs the API and serves the built React app. In Render choose **New > Blueprint**, pick this repository and paste a MongoDB Atlas connection string for `MONGODB_URI`. The app uses its own database (`nearword` by default, or `MONGODB_DB`), so several apps can share one cluster.
## Running locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173. The first start downloads the embedding model (about 25 MB) and embeds the vocabulary once.

Optional settings in `server/.env` (see `server/.env.example`):

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Your MongoDB connection string. Leave empty for the in-memory database. |
| `ANTHROPIC_API_KEY` | Enables the Claude round notes. |
| `ROUND_SECONDS` | Round length, default 180. |

### Production build

```bash
npm run build   # builds the React app into client/dist
npm start       # Express serves the API, sockets and the built app on port 4000
```

Or with Docker:

```bash
docker build -t nearword .
docker run -p 4000:4000 -e MONGODB_URI="your-uri" nearword
```

## Tests

```bash
npm test
```

Unit tests cover word normalisation, the temperature scale and the points formula. CI runs the tests and a production build on every push.

## Author

Built by **Muhammad Omer Mustafa**. [GitHub](https://github.com/m-umer-mustafa) · [Portfolio](https://portfolio-zeta-olive-be5w7e5bhg.vercel.app/)
