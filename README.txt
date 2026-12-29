LarpMod: hosting it yourself
============================

Use Node.js 22 or newer with npm (https://nodejs.org).

1. Unzip the LarpMod files into a folder.
2. Open a terminal in that folder and run:

       npm ci
       npm start

   It prints an address, http://localhost:8080 by default.
   For another port:   PORT=3000 node server.js   (Windows PowerShell: $env:PORT=3000; node server.js)

3. Open that address in your browser. The home screen should say
   "Online / Share your room code with friends on this server."

Server physics
- All ten online modes use one server worker per running
  match. The creator manages the lobby and sends the same inputs as guests.
  The simulation runs at 60 steps per second and sends every step, about
  35 KB/s to each player in an eight-fighter Bomb Brawl match. PHYSICS_SEND_HZ
  (20 to 60) sends fewer updates to save bandwidth or CPU, at the cost of a
  little delay. A room stays on one server process for the duration of the match.
- MAX_PHYSICS_ROOMS sets the concurrent match limit (default 6). Size this
  for available CPU and RAM. Solo practice stays in the browser.
- Run node tests/physics-server.js to test all ten modes on loopback.

Playing with friends
- Same Wi-Fi: friends open http://YOUR-PC-IP:8080 (find your IP with ipconfig on Windows).
  Windows may ask to allow Node.js through the firewall; allow it on private networks.
- Over the internet: run server.js on a host that runs Node (a VPS, Render, Railway, Fly.io and similar),
  or forward port 8080 on your router. If the site uses https, the game connects with wss automatically.
- Behind nginx or another proxy, pass WebSocket upgrades for the /ws path.
- If the game page and the server live at different addresses, add ?server=wss://your-server-address
  to the game's link.

GitHub Pages and multiplayer
- Publish the repository root with index.html, src/ and audio/ together.
  In GitHub Settings > Pages, choose Deploy from a branch, select the
  branch containing the game and choose / (root).
- GitHub Pages serves the game files. To connect different devices, run
  node server.js on a separate host with HTTPS and WebSocket support.
  The server reads PORT from the environment and handles upgrades at /ws.
- Replace the example addresses below and share the full link with everyone.
  https://USERNAME.github.io/LarpMod/?server=wss://YOUR-SERVER.example
  Check for "Online / Share your room code with friends on this server."
  Then host a room and
  share its code. Without a reachable server, chat and multiplayer only
  connect tabs in the same browser on the same site.

Wobble Royale sandbox (for tuning the physics)
- With the server running, open http://localhost:8080/dev/brawl-tuner/ to try the physics brawler
  against three bots, with live tuning sliders. It needs internet the first time to load the
  physics engine from cdn.jsdelivr.net.
- Character models, hats, arena models and sounds dropped into assets/brawl/ and sfx/brawl/ appear
  without a restart. See HANDOFF.md.

Notes
- The 3D library loads from cdnjs.cloudflare.com, so players need internet access. Wobble Royale also
  loads its physics engine from cdn.jsdelivr.net.
- Opening index.html straight from the folder works for practice with bots, with sound.
  Use the server to play with friends.
- Up to 64 players can connect at once (MAX_PEERS=100 node server.js to change it).

Audio uses supplied arena, CTX, taunt and SoundBible clips. The browser must support Ogg Vorbis in Web Audio. See SOUND_CREDITS.md for credits and licenses.

Optional room moderation
------------------------

Set LM_VERIFY_CODES on the server to a comma-separated list of individual
random codes, each at least 16 characters long. Leave it unset to disable
votekicks. Use a private environment variable and HTTPS for public hosting.
Do not put codes in this folder or in chat. Give a separate code privately
to each player allowed to initiate votes.

In a multiplayer game, open the menu and choose Vote to remove a player.
Verification lasts for this connection. Other players may vote without a
code. A vote needs at least three browser sessions and a majority of the
eligible sessions other than the target. The vote lasts 30 seconds.
New arrivals get one minute of protection unless the host reports a kill.
Cooldowns are one minute per room and two minutes per initiator. Removal
lasts five minutes in that room. The server stores ballots in memory and
recognizes guests by a session cookie. Clearing cookies or using a different
browser can bypass a guest removal. These are private room controls, not
persistent account bans.
