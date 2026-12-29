# Lognicheck server

The small server behind the Lognicheck watch app. It runs in your own Cloudflare account, so your entries stay with you. One person easily fits in Cloudflare's free plan.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/bart9k/garmin-lognicheck/tree/main/server)

## Set it up
You need a free [Cloudflare](https://dash.cloudflare.com/sign-up) account and a free [GitHub](https://github.com/signup) or GitLab account.

1. **Make up a key.** Use a password manager to create a random one, 32 letters and digits, and save it. Anyone who has the key can read and delete your entries.
2. **Press the button above.** Sign in, keep the suggested names and paste your key as `API_TOKEN`. Cloudflare copies this folder to your GitHub or GitLab, creates the database and starts the server.
3. **Open the address** Cloudflare shows at the end, something like `https://lognicheck.yourname.workers.dev`. Enter your key. You should see a short sample list, change it to your own.
4. **Set up the watch.** On your phone, open Connect IQ, choose Lognicheck, then Settings. Enter the same address and key.
5. **Open Lognicheck on the watch** with the phone nearby. Your list appears.

## If something is wrong
| The watch says | What to do |
|---|---|
| Set up server | The address or the key is empty in the app settings on your phone. |
| Wrong key | The key on the phone differs from `API_TOKEN` on the server. |
| Error 404 | The address is wrong. Open it in a browser, you should see the Lognicheck page. |
| Error 503 | The server's key is missing or shorter than 16 characters. |
| Error with a minus sign | The phone has no connection, or Garmin Connect isn't running. |

To change the key: Cloudflare dashboard, your Worker, Settings, Variables and Secrets, `API_TOKEN`. Then change it on the phone and on the web page too.

## Set it up with an AI assistant
Give this to an assistant that can run commands on your computer:

> Set up the Lognicheck server from https://github.com/bart9k/garmin-lognicheck, folder server, in my Cloudflare account. Read its README first. Run `npm install` and `npx wrangler login`, create a D1 database named lognicheck and put its ID into wrangler.toml. Run `npm run deploy`. Then let me type a key of my own into `npx wrangler secret put API_TOKEN`, don't ask me to paste it into this chat. At the end tell me the address of the server.

## Updates
Your copy doesn't update by itself. To get a new version, copy the new files over your repository, Cloudflare then deploys it. Your list and history stay.

## Getting entries elsewhere (optional)
`GET /pending` returns new entries as text, and `POST /ack` with the `cursor` from that answer marks them as picked up. Both need the header `Authorization: Bearer <key>`. An iPhone shortcut can use them to add entries to a file. Without it nothing is lost, everything is in History on the web page.
