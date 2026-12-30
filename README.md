# Lognicheck

A tiny daily checklist and diary for Garmin watches. Tick off habits, save a value on a scale or a note you prepared in advance, and look back at everything on a web page.

![Lognicheck on the watch](docs/hero.png)

Your entries go to a small server in your own Cloudflare account, not to the author. One person easily fits in Cloudflare's free plan.

## Get started
1. **Set up your server.** It takes a few minutes and no programming: follow the [server guide](server/README.md), or let an AI assistant do it with the prompt in the guide.
2. **Install Lognicheck** from the [Connect IQ Store](https://apps.garmin.com/en-US/apps/5f0ad811-b931-4b35-9df7-e93ef3ae7b8e).
3. **Enter the server address and your key** in the app settings on your phone: Connect IQ, Lognicheck, Settings.

## On the watch
- UP and DOWN or a swipe moves through the list, START or a tap picks an item.
- **Undo last** at the end of the list takes back today's latest entry.
- Without a phone nearby, entries wait on the watch and are sent later.
- Hold UP, or press and hold the screen, to see the app version.

The app and the web page speak English, Czech, German, French and Spanish.

## What is in here
- `server/`: the Cloudflare Worker with a D1 database and the web page
- `watch/`: the Connect IQ app in Monkey C, with simulator tools and tests

Comments in the code are in Czech.

## Development
Server tests need Node.js 22.13 or newer:

    cd server
    node --test

The watch app needs Java, the Connect IQ SDK with the devices from `watch/manifest.xml`, and your own [developer key](https://developer.garmin.com/connect-iq/connect-iq-basics/getting-started/). The script is written for macOS, elsewhere set `CIQ_SDK` to the SDK folder:

    cd watch
    GARMIN_KEY=~/developer_key.der ./build.sh

To try the app in the simulator, run `node tools/server.mjs` and build it with `./build.sh sim`. In the simulator settings, turn off the HTTPS requirement.

## Help
Questions and problems: open an issue here, or use the contact form on [bart9k.net](https://bart9k.net). Never post your key.

[Privacy policy](https://bart9k.net/lognicheck/privacy/) · [MIT licence](LICENSE)

Lognicheck is an independent project, not made or endorsed by Garmin or Cloudflare.
