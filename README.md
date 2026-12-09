# HL/Terminal: real-time Hyperliquid trading terminal

A live crypto trading terminal for [Hyperliquid](https://hyperliquid.xyz): streaming candles, order book, trades, and server-side price alerts that reach your phone even when the browser is closed.

![HL/Terminal screenshot](docs/screenshot.png)

## Features

- **Live candlestick chart** (15m) with 24h history, updated tick by tick
- **Order book** with top 10 levels, depth bars, mid price and spread in bps
- **Recent trades** feed, colored by aggressor side
- **Coin switcher** (BTC / ETH / SOL) that resubscribes every panel instantly
- **Price alerts** stored in MySQL and checked 24/7 by a background worker, with Telegram notifications
- **Backend price stream** over Server-Sent Events, with up/down flashes
- **Connection status** indicator with automatic reconnect

## Architecture

```mermaid
flowchart LR
    HL[(Hyperliquid WebSocket)] -->|trades, l2Book, candles| FE[Next.js frontend]
    HL -->|trades| W[Symfony alert worker]
    W -->|SET + PUBLISH| R[(Redis)]
    W -->|check alerts| DB[(MySQL)]
    W -->|alert fired| TG[Telegram]
    R -->|pub/sub| API[Symfony API]
    API -->|SSE /api/stream| FE
    FE -->|REST /api/alerts| API
    API --> DB
```

- **Frontend** (this repo): Next.js + TypeScript. One shared WebSocket for all components.
- **Backend** ([trading-backend](https://github.com/datodolidze29/trading-backend)): Symfony, Doctrine, MySQL, Redis.

## Engineering highlights

- **Single shared WebSocket with pub/sub.** Components subscribe by key (`candle:BTC:15m`), and the socket sends a real subscribe only for the first listener and unsubscribes when the last one leaves.
- **Auto-reconnect with exponential backoff** (1s, doubling, capped at 30s), re-subscribing every active channel after a drop.
- **Type-safe generic `subscribe<T>()`.** Each component declares the shape of its messages, with no `any`.
- **Race-free coin switching.** `AbortController` cancels stale history fetches, and `key` props reset component state per coin.
- **Long-running PHP worker** that reconnects on any error, pings every 30s, and clears Doctrine's identity map to avoid memory leaks.
- **Redis pub/sub to SSE.** The worker publishes each price once, and every open browser tab receives it through a streamed HTTP response.
- **One source of truth for validation.** The same rules guard the CLI command and the REST API.

## Tech stack

Next.js · React · TypeScript · Tailwind CSS · Lightweight Charts · PHP 8 · Symfony · Doctrine · MySQL · Redis · Server-Sent Events · WebSocket

## Running locally

**Requirements:** Node 20+, PHP 8.2+, Composer, MySQL, Redis.

Frontend:

```bash
git clone https://github.com/datodolidze29/trading-terminal.git
cd trading-terminal
npm install
echo "NEXT_PUBLIC_API_URL=http://127.0.0.1:8000" > .env.local
npm run dev
```

Backend (see the [trading-backend](https://github.com/datodolidze29/trading-backend) repo for setup):

```bash
PHP_CLI_SERVER_WORKERS=4 php -S 127.0.0.1:8000 -t public   # API + SSE
php bin/console app:alert-worker                          # 24/7 alert checker
```

Open http://localhost:3000.

## Author

**David Dolidze**, full-stack developer · [GitHub](https://github.com/datodolidze29) · [LinkedIn](https://www.linkedin.com/in/david-dolidze-dev/) · [daviddolidze.com](https://daviddolidze.com)
