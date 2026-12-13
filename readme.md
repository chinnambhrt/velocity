# Velocity

An inbound ESMTP server written in Node.js. Velocity accepts mail for your domain over SMTP (RFC 5321), negotiates TLS with STARTTLS, checks the sender's SPF record on connect, and hands each accepted message to a pluggable email handler.

[![Tests](https://github.com/chinnambhrt/velocity/actions/workflows/test.yml/badge.svg)](https://github.com/chinnambhrt/velocity/actions/workflows/test.yml)
![Node.js](https://img.shields.io/badge/node-%3E%3D20-339933)
![License](https://img.shields.io/badge/license-ISC-blue)

## Features

| Extension / feature | Standard | Notes |
|---|---|---|
| ESMTP (`EHLO`, `MAIL`, `RCPT`, `DATA`, `RSET`, `NOOP`, `VRFY`, `QUIT`) | RFC 5321 | Command handlers live in `src/commands/` |
| `STARTTLS` | RFC 3207 | Advertised when enabled in config |
| `PIPELINING` | RFC 2920 | Configurable |
| `SIZE` | RFC 1870 | Limit set by `maxEmailSize` |
| `ENHANCEDSTATUSCODES` | RFC 2034 / RFC 3463 | |
| `8BITMIME` | RFC 6152 | |
| `SMTPUTF8` | RFC 6531 | Configurable |
| `DSN` | RFC 3461 | Advertised |
| SPF check on `EHLO` | RFC 7208 | Uses [spf-checker](https://github.com/chinnambhrt/spf-checker); clients that fail are disconnected |

**Out of scope:** Velocity is receive-only. It does not relay mail and does not deliver to external domains.

## Architecture

```text
TCP socket ─▶ server.js ─▶ client.js ─▶ parser.js ─▶ commands/*.js
                              │                         │
                           state.js                 responses.js
                              │
                              ▼
                   plugins/email-handler.js  (queue of accepted messages)
```

- `src/lib/server.js` accepts connections and creates one `client` per socket.
- `src/lib/client.js` owns the session: greeting, timeouts, TLS upgrade and command dispatch.
- `src/lib/state.js` tracks the SMTP transaction (greeting, sender, recipients, SPF result).
- `src/commands/` holds one module per SMTP verb, so new verbs are added without touching the session code.
- `src/plugins/email-handler.js` receives completed messages; replace it to store or forward mail.

## Getting started

Requirements: Node.js 20 or later.

```sh
git clone https://github.com/chinnambhrt/velocity.git
cd velocity
npm install
cp .env.example .env
npm start            # or: npm run dev  (auto-reload with nodemon)
```

Talk to it with any SMTP client, for example:

```sh
openssl s_client -starttls smtp -connect localhost:2525   # TLS
telnet localhost 2525                                     # plain
```

### TLS certificates

STARTTLS needs a key and certificate. For local testing, generate a self-signed pair:

```sh
mkdir -p certs
openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -keyout certs/server-key.pem -out certs/server-cert.pem -subj "/CN=localhost"
```

Do not commit real keys; `certs/` should stay out of version control.

## Configuration

All settings are in `src/config/config.js` and can be overridden with environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `V_HOST` | machine hostname | Name announced in the greeting |
| `V_DOMAIN` | `example.com` | Domain this server accepts mail for |
| `V_PORT` | `2525` | SMTP port |
| `V_HTTP_PORT` | `3000` | HTTP port |
| `V_TIMEOUT` | `120000` | Idle connection timeout (ms) |
| `V_LOG_LEVEL` | `info` | `debug`, `info`, `warn` or `error` |
| `SERVER_KEY` | `certs/server-key.pem` | TLS private key |
| `SERVER_CERT` | `certs/server-cert.pem` | TLS certificate |
| `SERVER_CA` | – | Optional CA bundle |
| `KEY_PASS` | `plain:test` | Passphrase for the private key |

## Testing

```sh
npm test
```

Tests use Mocha and Chai and run on every push through GitHub Actions.

## Roadmap

- `CHUNKING` / `BDAT` (RFC 3030)
- `AUTH` for authenticated submission
- DKIM and DMARC verification
- Persistent storage plugin for accepted mail

## Contributing

Issues and pull requests are welcome. Please run `npm test` before opening a PR.

## License

[ISC](LICENSE) © Bharath Chinnam
