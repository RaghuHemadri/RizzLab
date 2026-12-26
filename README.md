# RizzLab

[Play RizzLab](https://raghuhemadri.github.io/RizzLab/) · [AI Coach and private invitations](https://rizzlab.leftbamboo35.chatgpt.site/#coach) · [Paper and model notes](docs/paper.html) · [Original post by @blackboardguy](https://vt.tiktok.com/ZSgCkGa64/)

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

Use Node.js 24 LTS, or 22.13+ with built-in SQLite. The prebuilt app, basic server and core tests run without any npm installation. Use npm ci for rebuilding and the optional SDK.

```sh
npm test
npm start
```

Open [127.0.0.1 on port 3000](http://127.0.0.1:3000/). Use a separate browser profile for the second player. The built-in SQLite module may print an experimental warning on some Node versions.

To edit and rebuild the client, use `npm ci`, then `npm run build` and `npm test`. Keep the source files in the repository root. Styles and artwork live directly in `docs/`. The build rewrites `docs/bundle.js` and `docs/sw.js`. Run it after any client or asset edits to refresh the offline cache. Commit both generated files. To publish a fork, set GitHub **Settings → Pages → Deploy from a branch → main → /docs → Save**. No external credentials or build workflow are required.

## On-device AI

The default AI Coach works without an account, model download or API key. A small neural network picks one of 21 written coaching guides. It uses 1,466 text features, 48 hidden units and 8-bit weights. Feedback comes from the selected guide. The general-purpose scoring rubric is separate and deterministic.

The training set is 335 original examples in [topics.mjs](topics.mjs). [train.py](train.py) reproduces the bundled model using Python, NumPy, scikit-learn 1.8 and Node. Retraining is optional. After retraining run the client build. [inference.mjs](inference.mjs) performs local inference. Clear boundary rules override the model, and low-confidence inputs prompt clarification. On supported desktops, open Coach or Simulator. Select **Set up browser AI** if a download is needed. **Generate replies on this device** enables local language generation in those modes. Setup can require several GB. Nothing is downloaded until you choose setup. Chrome uses [Gemini Nano](https://developer.chrome.com/docs/ai/prompt-api). If the browser has no compatible model, free play still works with the bundled classifier, written suggestions and scripted conversations.

## Optional multiplayer server

For a small group, put `npm start` behind an HTTPS reverse proxy on the same host. Pass the original Host header, serve at the origin root, and set `RIZZLAB_ORIGIN` to the exact external origin, for example `https://play.example.org`. Route both static files and `/api/` to this server. The process listens on loopback at `PORT` (default 3000). Set `RIZZLAB_DB` to a persistent writable SQLite path outside the web root. Keep one Node instance. Add your own access control, abuse limits and moderation before running an open public match service. Nicknames and cookie identities are intended for casual play. Clearing cookies loses access to that player identity.

## Inviting friends to use GitHub Copilot

The [hosted Coach](https://rizzlab.leftbamboo35.chatgpt.site/#coach) accepts private RizzLab passes. Its free mode is available to everyone. Public play never invokes your Copilot account. For sponsored coaching, a trusted computer runs the official [Copilot SDK](https://github.com/microsoft/copilot-sdk) v2 for Node. Keep this computer awake and connected while guests play. It makes outbound HTTPS requests only. No inbound port, public IP, hosting account or OpenAI API key is needed.

### For the host

1. Install Node.js 24 LTS. Open a terminal in the folder with `package.json`. Run `npm ci` once, then `npm run test:sdk`. This test uses the real SDK with a local simulated model. It uses no Copilot credits.
2. Check that your Copilot plan and any organization policy permit your intended use. Review your [GitHub billing and budgets](https://github.com/settings/billing). Use a spending limit that stops paid usage if you want to avoid overages. The app counts attempts. GitHub determines credit consumption and any charges.
3. Use a [fresh fine-grained token](https://github.com/settings/personal-access-tokens) with just the account-level **Copilot Requests** permission and a short expiration. No repository write permission is needed. [GitHub authentication reference](https://docs.github.com/en/copilot/how-tos/copilot-sdk/auth/authenticate). Revoke any token previously pasted into chat or code.
4. Run the following command for **two passes with five requests each**. Use one yourself and give one to a friend, or invite two friends.

```sh
npm run host -- 2 5
```

5. Enter the GitHub token only at the hidden local prompt. It stays with the SDK host and is used to authenticate to GitHub. A local secret manager can supply `COPILOT_GITHUB_TOKEN` instead. Never type the token into RizzLab, include it in a URL, pass it as a command-line argument, or paste it into a chat. No token goes into the public site.
6. After the SDK checks model access, the terminal shows the Coach link and separate codes beginning with `RL-`. Send each person just the link and **one** private pass. Keep the terminal open. Press **Ctrl+C** to invalidate every pass from this run. A request already underway may still be billed.

With no arguments, `npm run host` issues one pass for five attempts. The first argument allows 1–6 passes and the second 1–10 requests per pass. All expire one hour from issuance. Reloading the client or restarting a browser does not reset the quota. A stopped host never reissues old passes. One Coach question or one Simulator turn can use one attempt. A failed provider call can consume an attempt. Joining, topic buttons, scores, Battles and local safety guidance do not call Copilot.

### For the guest

Open the [hosted Coach](https://rizzlab.leftbamboo35.chatgpt.site/#coach) and choose **Have a Copilot invite?** Sign in with ChatGPT and enter the pass. The first signed-in account to claim a pass keeps it. Check the remaining request count before practicing. **Use GitHub Copilot** controls the Coach and Simulator together. Turn it off for local mode. **Forget pass** clears it from memory, as does refreshing the page. Re-enter it on the same account if needed. Only accept a pass from someone you trust.

### Where the messages go

The hosted app relays encrypted packets between the guest and the host computer. The invite supplies the material for a temporary Web Crypto AES-GCM key. A separate host-only credential controls which requests the host can collect. The relay uses a pseudonymous site account ID, an inbox identifier, timing data and encrypted packets. It clears a reply on pickup. Uncollected packets stop being retrievable after a minute. Expired inboxes are removed on subsequent queues. The guest's invitation stays out of URLs and browser storage. The host, GitHub and its model provider can process the text. Avoid names and identifying details. Use fictional examples.

The host assigns a fresh Copilot runtime and temporary folder to each request, disables automatic credential discovery and tools, denies permission requests, validates plain-text fields and removes the temporary folder on normal cleanup. GitHub login credentials never enter the model prompt. The guest cannot pick the model, change the system instructions or set their own score. This is a limited, opt-in group feature. For large deployments, consider [per-user GitHub authorization](https://docs.github.com/en/copilot/how-tos/copilot-sdk/setup/github-oauth).

### Private local coaching

For personal use without the relay, run `npm ci` and start the Node server with `RIZZLAB_COPILOT=1` and a secret manager providing `COPILOT_GITHUB_TOKEN`. Leave `RIZZLAB_ORIGIN` unset. Open [localhost](http://127.0.0.1:3000/) and opt in from Coach or Simulator. Never expose this local endpoint with port forwarding. A configured public Node origin disables this route. The guest quota applies only to invitation mode.

### Deployment notes

GitHub Pages hosts the free PWA. Its invitation link opens the hosted Coach. The separate signed-in relay runs on the hosted site. [relay.mjs](relay.mjs) and [relay.sql](relay.sql) contain the handler and schema. A standalone copy uses this same hosted relay. Independent deployments need a verified server-side guest identity, D1 and an updated site address in [AIControls.jsx](AIControls.jsx) and [host.mjs](host.mjs). Never accept guest identities from a client-controlled field.

## Privacy and limitations

Solo play stores up to 200 results, your chosen nickname and limited session metadata in browser storage. The app keeps no solo reply history after you leave the result. **Settings → Clear local data** removes local progress. Hosting services may log ordinary web requests. There is no analytics SDK.

Online rooms send three written replies to the server for scoring. SQLite stores room codes, nickname, player identifier, scores, ratings and completion status. It does not store replies. Expired rooms are purged when another room is created or matchmaking runs. The rating table persists separately. Anyone with the link to a friendly challenge can see the encoded score. Share only what you are comfortable sharing. Use fictional scenarios and avoid private information.

## Credits

React, React DOM, Scheduler and Lucide notices are in [THIRD-PARTY.txt](THIRD-PARTY.txt). The bundled DM Sans and Poppins fonts include their respective OFL notices. Artwork was created for this game.
