# Butterloop Send

**Send files and text between your phone and your computer, in the browser.** Scan a code, check that both screens show the same three words, and send. No account, no app, no compression.

### [▶ Open send.butterloop.com](https://send.butterloop.com)

[![Butterloop Send on a laptop and a phone](docs/hero.png)](https://send.butterloop.com)

## Why use it

- **Works between anything with a current browser.** iPhone, Android, Windows, Mac, Linux.
- **Your files stay as they are.** Photos and videos arrive byte for byte the same, checked with SHA-256.
- **Nothing is stored.** Files go from browser to browser over an encrypted connection. The server only introduces the two devices.
- **You can check who you are connected to.** Both screens show three words made from the connection's own keys. If they match, nobody is in between.
- **Text too.** Send a link, a code or a paragraph and copy it on the other side.

## How it works

1. Open [send.butterloop.com](https://send.butterloop.com) on both devices.
2. Scan the square with your phone, or type the six digits.
3. Check the three words, then send in either direction.

![Connecting, checking the words, sending and receiving on a phone](docs/phone.png)

| Receiving | Dark colours |
|---|---|
| ![Received files and text beside the send area](docs/inbox.png) | ![Two files ready to send, in dark colours](docs/dark.png) |

## Under the hood

| Part | What it does |
|---|---|
| React 19 and esbuild | The page: a single small bundle, no framework server |
| WebRTC data channel | Carries files and text, encrypted between the browsers |
| Cloudflare Worker and D1 | Holds a pairing code for five minutes at most, then deletes it |
| Cloudflare TURN (optional, off on the live site) | Passes the encrypted data along when a network blocks direct connections. It cannot read it |

Limits: 100 files at a time. A phone can hold 180 MB of received files and a computer 512 MB. Chrome and Edge on a computer can save a single larger file straight to disk. Both tabs have to stay open during a transfer. Some office, campus and mobile networks block direct connections; put both devices on the same Wi-Fi or a phone hotspot there.

## Development

Needs Node 22.20 or newer.

    npm install
    npm run build
    npm run dev        # http://127.0.0.1:4189
    npm test

The development server keeps pairing codes in memory. Rebuild after editing the source, then reload. Two windows on one computer can pair with each other; a second physical device needs an HTTPS address.

[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) covers the interface, how transfers behave and how to publish your own copy.

## Licence

[MIT](LICENSE). Third-party parts keep their own licences.

---

More from Butterloop: [Dragon Pass racing](https://github.com/viraj-rgb/butterloop-race) · [Party games](https://github.com/viraj-rgb/butterloop-play) · [Chess](https://github.com/viraj-rgb/butterloop-chess) · [butterloop.com](https://butterloop.com)
