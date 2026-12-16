# Fekete Lap

Party card game for your local network. One screen (the TV) shows the black card and the results; everyone plays on their phone. Everything runs on your laptop, with no cloud services.

## Running it

```
npm install
npm start
```

The server prints two addresses:

- **TV:** `http://<laptop-ip>:3000/tv`. Open this in the TV's browser.
- **Phones:** `http://<laptop-ip>:3000`, or scan the QR code on the TV.

The first time it starts, Windows Firewall asks about Node.js. Allow it on **private networks**, or the phones can't connect. Everyone has to be on the same WiFi.

## Rules

- Each player has 10 white cards and draws back up to 10 after every round.
- When everyone has submitted, the TV shows the answers anonymously and everyone votes on their phone. Nobody can vote for their own answer.
- The answer(s) with the most votes get 1 point each; tied answers all score. First to 7 points wins.
- Works from 2 players. With fewer than 3 answers in a round, a random card from the deck joins the vote anonymously; if it wins, no one scores for it.
- For pick-2 cards, the phone shows a warning and players choose 2 cards in the order they go into the sentence.
- If a phone locks or refreshes, the player rejoins automatically with the same hand.
- "Ne várjunk tovább" skips players who are stalling, once at least 2 answers are in.

## Cards

- `cards/pdf-black.json`, `cards/pdf-white.json`: extracted from the PDFs with `npm run cards`, which expects the PDFs one folder up.
- `cards/extra.json`: extra cards. Edit freely; restart the server to load changes.

## Development

`npm run dev:server` (port 3000) plus `npm run dev` (Vite, with the socket proxied to the server).
