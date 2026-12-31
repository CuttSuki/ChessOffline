# Tempo

Tempo is an offline chess app for playing against the computer, reviewing games and exploring openings in your browser. The engines and opening book are included. Only the optional Gemini coach needs internet access and an API key.

## Setup

On GitHub, choose **Code → Download ZIP** and extract the entire archive. Open the folder containing `index.html`. Keep the `engine` and `js` folders alongside it.

### Quick start without installing anything

Open `index.html` in a modern browser and select **New Game**. This uses the built-in JavaScript engine. For stronger play and analysis, run Stockfish locally using the steps below.

### Stockfish on Windows

1. Install [Python 3](https://www.python.org/downloads/) (3.7 or newer) and enable **Add Python to PATH** if prompted.
2. Double-click **Play-Chess.cmd**. Keep the console window open while you play.
3. If the browser doesn't open, visit [127.0.0.1:8765](http://127.0.0.1:8765/). Press **Ctrl+C** in the console to stop the server when done.

### Stockfish from a terminal

Open a terminal in the folder containing `index.html`. On macOS or Linux with Python 3 installed, run

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

On Windows, use `python` or `py -3` in place of `python3`. Open [127.0.0.1:8765](http://127.0.0.1:8765/) and look for **Stockfish (Local Worker)**. If the port is busy, change `8765` in both the command and the URL.

Your browser saves games and preferences separately for each address. Use the same browser, launch method, host and port to resume a game.

## Playing a game

- Use New Game to choose sides, modes and difficulty. Elo labels are approximate targets. The JS engine is weaker than Stockfish.
- Click or drag pieces. Click a move to revisit its position. Moving from an earlier position replaces the continuation.
- Press F to flip, Z to undo, H for a hint, and A for live analysis. Scores favor White when positive. Click a variation move to play through it. Playing several plies at once switches to Analysis Mode.
- Settings contains themes and FEN/PGN import and export. Imports open the position or main line in Analysis Mode. Variations and comments are not retained.
- Analysis is time-limited per position. Quality labels estimate loss against the best line at available search depth. Threefold repetition and the 50-move rule trigger automatic draws.

## Local components

Stockfish.js 19.0.2 (GPLv3, see engine/Copying.txt) comes from the stockfish@19.0.2 npm package. The matched stockfish-19-lite-single.js and stockfish-19-lite-single.wasm files live in engine/. Upstream source and build instructions are at https://github.com/nmrugg/stockfish.js and https://www.npmjs.com/package/stockfish/v/19.0.2.

The rules use chess.js 1.4.0 (BSD-2-Clause, see js/LICENSE), wrapped locally for classic scripts and inline workers. Neither component needs a network connection at runtime.

## Game Review and Analysis Board

Choose **Game Review** in the header to analyze your current game, including its redo history. Choose **Import** to paste another PGN or FEN. The review is temporary. **Back to Play** restores your saved game. Use the graph, move list, left/right keys, or playback controls to navigate. **Show Best Line** plays the engine continuation from before the selected move. **Retry Move** lets you try an alternative. **Return to game line** restores the main line.

Choose **Export** in Game Review to copy or download the full current line as annotated PGN or plain PGN. Annotated PGN includes available grades, opening names, White’s evaluations, best lines and local explanations. Wait for review to finish for all annotations. FEN saves only the selected position. Outside review, **Import / export FEN & PGN** exports moves through the current position.

The review pass uses three local engine lines per position with a depth limit of 10 and a 260 ms time limit. The interactive Lines tab can search deeper, so its evaluation may differ. Scores use White’s perspective. A positive value favors White. The chart compresses large advantages and plots forced mate at the edge.

- Book moves take priority and count as zero loss. For other moves the classifier scores from the mover’s perspective. Best loses up to 10 centipawns, Excellent up to 30, Good under 60, Inaccuracy under 120 and Mistake under 200. Larger losses normally count as Blunders.
- A Miss gives back at least 120 centipawns after an opponent’s Mistake or Blunder gained you at least 120, while leaving you within 40 centipawns of your earlier position or better. Losing a forced mate with at least a 150-centipawn advantage remaining also counts as a Miss. Allowing a new forced mate is a Blunder. Thresholds live in `js/analysis.js`.
- Great marks a top choice with a clear advantage and a sharp drop to the runner-up. Brilliant estimates a sound material offer to a cheaper attacker. These are heuristics.
- Estimated accuracy is 100 × exp(−5 × mean win probability loss) per side. Win probability is estimated from centipawns using a logistic curve. Matching the engine's choice counts as zero loss for ordinary centipawn scores. No score is shown for a side that has yet to move.

## Optional Gemini coach

Open the gear in Game Review or **Settings → AI Coach settings**. Enter your own key and enable Gemini only on a trusted personal device. The browser stores the key unencrypted in localStorage. To remove it, clear the field and save. Clear site data to remove all cached explanations and saved games.

Only **Explain Move** contacts Google, using the gemini-2.5-flash-lite endpoint. Each uncached request includes the previous and current FEN, move, classification, scores and suggested lines. The key is sent in a request header. No PGN headers or player names are sent. Changing moves cancels a pending request. Failed requests and timeouts leave the local explanation available. The coach status reflects settings, browser connectivity and recent failures, without making test requests. Generated advice may be inaccurate.
The coach uses legal board changes to explain development, defenses, attacks, captures and king safety. The numeric evaluation determines the badge separately. Short tactical lines are examples, and quiet positional moves may receive a simpler explanation.

## Opening detection

Expand the opening above the tabs in play or below the Game Review heading to see White and Black separately. The first missing move is shown in chess notation. A later known position returns the game to book through ply 36. A departure describes the coverage of the local database and says nothing about move quality.

The offline book uses 3,865 lines from [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0). The build script plays every line with the bundled chess.js. At startup, js/openings.js indexes the compiled prefixes by parent and coordinate move, and by normalized FEN. The first four FEN fields capture pieces, turn, castling and en passant, ignoring move counters. Exact named lines take priority. A transposition prefers a named entry and then the shortest route. Unnamed prefixes stay in book.

The shared label comes from ECO. Side labels are estimates because the source describes whole positions. Each side keeps its last distinct choice on the matched line. A new name normally belongs to the player introducing it. Defense families and accepted or declined gambits are credited to Black, with additional labels for open and closed games and the Open Sicilian. A transposition can revise both labels. An unknown choice stays null.

Read `window.tempoOpening` or listen on window for `tempo:opening` and read `event.detail`. Each immutable snapshot contains the following fields.

- `ply`, `status` (pending, in-book, out-of-book or custom), `inBook` and `match` (moves, position or null).
- `shared`, `w` and `b` each contain `code`, `family`, `variation` and `side` (both, w or b) when known.
- `departurePly` and `departure` (ply, side, san and lan) identify the first move of the current excursion from book. They are null in book and for unsupported games.

For engine use, call `new OpeningDetector(startFen, variant).at(log, ply)`, keeping one detector per game. Each move record needs lan, san, color and the post-move FEN in `after`. Use fresh records when replacing a continuation. Synchronous lookups run on the game thread independently of engine workers. An appended move or cached jump averages O(1). Visiting an uncached continuation costs O(number of new plies). Each visited ply uses one cached frame.

Run `node --test` from this folder. Rebuild the index with `node tools/build-openings.cjs` after updating the TSV files in tools/openings or changing the FEN normalization.
