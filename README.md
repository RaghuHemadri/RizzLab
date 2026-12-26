# RizzLab

[Play RizzLab](https://raghuhemadri.github.io/RizzLab/) · [Paper and model notes](docs/paper.html) · [Original post by @blackboardguy](https://vt.tiktok.com/ZSgCkGa64/)

Practice a conversation, try a different reply and see what changes. RizzLab is an English-language dating and relationship game for adults. All the people in the practice scenes are fictional.

## Install on your phone

Open the [published app](https://raghuhemadri.github.io/RizzLab/) while online. Give it a moment to save its files.

- **Android** — In Chrome, open the three-dot menu, choose **Add to Home screen** or **Install app**, and confirm.
- **iPhone** — In Safari, tap **Share** and **Add to Home Screen**. Turn on **Open as Web App** if offered, then tap **Add**.

This is an installable progressive web app (PWA). It needs HTTPS or localhost for installation and offline support. Opening `docs/index.html` directly is fine for a quick desktop preview. Use the hosted URL for sharing and saving cards.

## Play

A daily prompt rotates at midnight UTC. Rizz Test scores five written replies. Simulator gives up to three turns per scene, with scripted responses on device. AI Coach matches a question to an on-device guide or helps think through timing. Six Academy lessons have examples, real-world practice ideas and a matching scene.

In **Battle**, pass one phone between 2–6 friends or send someone a link. Both sides play the same three prompts. A link contains the prompt set and score, so friendly link challenges use the honor system. The recipient can share the result back. The sender does not get a notification. On a shared phone, only the first player's score is recorded.

**Private rooms and ranked play** are available when everyone opens the same Node server. Static GitHub Pages has no server database. Online rooms expire in 24 hours. The server calculates scores from submitted replies, hides results until everyone plays, and adjusts ratings once per ranked game. Players start at 1,000, matchmaking uses a 180-point window and Elo uses K = 32. It can take time to find another player on a small server.

## The paper and the score

Inspired by Ethan Bilderbeek, *On the Existence and Uniqueness of Romantic Equilibria: A Measure-Theoretic and Stochastic-Control Approach to Partner Acquisition*, dated October 22, 2026 in the [source post](https://vt.tiktok.com/ZSgCkGa64/). [Read the in-app explanation](https://raghuhemadri.github.io/RizzLab/paper.html). This independent game uses the paper’s playful ideas about attention, timing, effort and mutual choice. The author and university have no stated involvement in this app.

The app checks observable wording in a reply. Each of listening, warmth, clarity, curiosity and boundaries gets 0–4 points. The total times five gives the round score. Session scores are rounded averages. The rubric checks context, specificity, empathy, whether a question is welcome and other cues in [engine.mjs](engine.mjs). Insults, pressure after a refusal and empty evidence can earn zero. Keywords are imperfect and may miss nuance, sarcasm or dialect. A score describes performance in the game and has no scientific validation as a measure of desirability, consent or romantic success.

## Run and test

Use Node.js 24 LTS, or 22.13+ with built-in SQLite. The prebuilt app, server and test suite have no separate runtime installation step.

```sh
npm test
npm start
```

Open [127.0.0.1 on port 3000](http://127.0.0.1:3000/). Use a separate browser profile for the second player. The built-in SQLite module may print an experimental warning on some Node versions.

To edit and rebuild the client, use `npm ci`, then `npm run build` and `npm test`. Keep the source files in the repository root. Styles and artwork live directly in `docs/`. The build rewrites `docs/bundle.js` and `docs/sw.js`. Run it after any client or asset edits to refresh the offline cache. Commit both generated files. To publish a fork, set GitHub **Settings → Pages → Deploy from a branch → main → /docs → Save**. No external credentials or build workflow are required.

## On-device AI

The default AI Coach works without an account, model download or API key. A small neural network picks one of 21 written coaching guides. It uses 1,466 text features, 48 hidden units and 8-bit weights. Feedback comes from the selected guide. The general-purpose scoring rubric is separate and deterministic.

The training set is 335 original examples in [topics.mjs](topics.mjs). [train.py](train.py) reproduces the bundled model using Python, NumPy, scikit-learn 1.8 and Node. Retraining is optional. After retraining run the client build. [inference.mjs](inference.mjs) performs local inference. Clear boundary rules override the model, and low-confidence inputs prompt clarification. On compatible browsers with a local LanguageModel already installed, a separate opt-in can adapt the wording with the browser’s own generative model.

## Optional multiplayer server

For a small group, put `npm start` behind an HTTPS reverse proxy on the same host. Pass the original Host header, serve at the origin root, and set `RIZZLAB_ORIGIN` to the exact external origin, for example `https://play.example.org`. Route both static files and `/api/` to this server. The process listens on loopback at `PORT` (default 3000). Set `RIZZLAB_DB` to a persistent writable SQLite path outside the web root. Keep one Node instance. Add your own access control, abuse limits and moderation before running an open public match service. Nicknames and cookie identities are intended for casual play. Clearing cookies loses access to that player identity.

## Optional private GitHub Copilot coaching

The local guide always works without a token. Live coaching is opt-in for a private loopback server. A GitHub Pages deployment cannot run Copilot or hide a token. A configured public server disables the personal coach. Do not forward the private local endpoint to other people.

1. Install the official [GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/install-copilot-cli) on the server. Verify `copilot --version` succeeds. Use an account entitled to Copilot CLI. The CLI options were checked with 1.0.129.
2. Create a new user-owned **fine-grained** personal access token with **Copilot Requests** permission. Follow the [GitHub authentication guide](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference). Keep credentials out of chat, source files, browser settings and commits.
3. Use the host’s secret manager or an interactive shell to set `COPILOT_GITHUB_TOKEN`. Set `RIZZLAB_COPILOT=1`, leave `RIZZLAB_ORIGIN` unset and restart the server. For example, in Bash on a private machine with the CLI on PATH, run these commands separately.

```bash
read -rsp 'Fresh Copilot token ' COPILOT_GITHUB_TOKEN
export COPILOT_GITHUB_TOKEN
RIZZLAB_COPILOT=1 npm start
# After stopping the local server
unset COPILOT_GITHUB_TOKEN
```

4. Turn on **Use GitHub Copilot** in Coach or Simulator. Requests may use plan allowances or incur charges. The server passes message text and scenario context to GitHub. It disables tools, uses an isolated temporary folder and deletes that folder after each request. Invalid responses and timeouts fall back to on-device guidance. Scores always use the same local rules. The automated test uses a mock provider.

## Privacy and limitations

Solo play stores up to 200 results, your chosen nickname and limited session metadata in browser storage. The app keeps no solo reply history after you leave the result. **Settings → Clear local data** removes local progress. Hosting services may log ordinary web requests. There is no analytics SDK.

Online rooms send three written replies to the server for scoring. SQLite stores room codes, nickname, player identifier, scores, ratings and completion status. It does not store replies. Expired rooms are purged when another room is created or matchmaking runs. The rating table persists separately. Anyone with the link to a friendly challenge can see the encoded score. Share only what you are comfortable sharing. Use fictional scenarios and avoid private information.

## Credits

React, React DOM, Scheduler and Lucide notices are in [THIRD-PARTY.txt](THIRD-PARTY.txt). The bundled DM Sans and Poppins fonts include their respective OFL notices. Artwork was created for this game.
