# Fekete Lap

Party card game. One screen (the TV) shows the black card and the results; everyone plays on their phone. Run it on your laptop over WiFi, or host it online so players can join from any network.

Each TV opens its own **room** with a 4-letter code, shown on the TV. Scanning the TV's QR code joins that room directly; otherwise players type the code on their phone. Several groups can play on the same server at once.

## Running it on your laptop

```
npm install
npm start
```

The server prints two addresses:

- **TV:** `http://<laptop-ip>:3000/tv`. Open this in the TV's browser.
- **Phones:** `http://<laptop-ip>:3000`, or scan the QR code on the TV.

The first time it starts, Windows Firewall asks about Node.js. Allow it on **private networks**, or the phones can't connect. Everyone has to be on the same WiFi. If the laptop's WiFi changes, restart the server so the QR code shows the new address.

## Hosting it online

With the server online, nobody needs to share a WiFi: the TV and phones just need internet.

1. Push this repo to GitHub.
2. On [render.com](https://render.com), choose **New → Blueprint** and pick the repo. `render.yaml` sets everything up on the free plan.
3. Open `https://<your-app>.onrender.com/tv` on the TV.

On the free plan the server sleeps after about 15 minutes with no visitors; the first page load then takes up to a minute. Sleeping, or a new deploy, also ends any games in progress: reload the TV for a new room code.

## Games

Pick one on the TV home screen. "← Főmenü" on the TV (press twice) goes back to it mid-game.

| Game | Cards | Look |
|---|---|---|
| Fekete Lap | Hungarian original (PDF + extras) | black & white |
| Pikáns | sexual cards only, 18+ | deep red |
| Black Card | English translation of the original (app text stays Hungarian) | navy |
| Ki a legvalószínűbb? | prompts about the group; the answers are the players' names | purple |

In "Ki a legvalószínűbb?" there are no hands: everyone votes for a player (themselves included), the TV reveals who voted for whom, and everyone who voted for the most-voted person scores 1 point.

## Rules (card games)

- Each player has 10 white cards and draws back up to 10 after every round.
- When everyone has submitted, the TV shows the answers anonymously and everyone votes on their phone. Nobody can vote for their own answer.
- The answer(s) with the most votes get 1 point each; tied answers all score. First to 7 points wins.
- Works from 2 players. With fewer than 3 answers in a round, a random card from the deck joins the vote anonymously; if it wins, no one scores for it.
- For pick-2 cards, the phone shows a warning and players choose 2 cards in the order they go into the sentence.
- If a phone locks or refreshes, the player rejoins automatically with the same hand.
- "Ne várjunk tovább" skips players who are stalling, once at least 2 answers are in.

## Cards

- `cards/pdf-black.json`, `cards/pdf-white.json`: extracted from the PDFs with `npm run cards`, which expects the PDFs one folder up.
- `cards/extra.json`: extra cards for the original.
- `cards/spicy.json`, `cards/en.json`, `cards/likely.json`: the other games' decks.

Edit any of them freely; restart the server (or redeploy) to load changes.

## Development

`npm run dev:server` (port 3000) plus `npm run dev` (Vite, with the socket proxied to the server).
