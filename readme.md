# Velocity

[![CI](https://github.com/chinnambhrt/velocity/actions/workflows/ci.yml/badge.svg)](https://github.com/chinnambhrt/velocity/actions/workflows/ci.yml)
[![License: ISC](https://img.shields.io/badge/license-ISC-blue.svg)](LICENSE)

Velocity is an inbound ESMTP server for Node.js, written against [RFC 5321](https://www.rfc-editor.org/rfc/rfc5321). It accepts mail for one configured domain, upgrades connections to TLS with STARTTLS, and checks each sender's SPF record with [spf-checker](https://github.com/chinnambhrt/spf-checker) before accepting mail.

It does not relay mail or send mail to external domains.

## How it works

```mermaid
flowchart LR
    C[SMTP client] -->|TCP 2525| S[VelocityServer]
    S --> CL[Client session<br/>state machine]
    CL --> P[Command parser<br/>line and DATA modes]
    P --> H[Command handlers<br/>EHLO MAIL RCPT DATA ...]
    H -->|on EHLO| SPF[spf-checker<br/>SPF lookup]
    H -->|on STARTTLS| TLS[TLS upgrade]
    H -->|end of DATA| Q[Email handler<br/>in-memory queue]
```

Each connection gets its own session state. The parser switches between command mode and DATA mode, and a safeguard disconnects clients that send HTTP requests, too many unknown commands, or loop through commands without greeting.

## Supported standards

| Feature | Standard | Status |
| --- | --- | --- |
| SMTP commands: EHLO/HELO, MAIL, RCPT, DATA, RSET, NOOP, QUIT, VRFY | RFC 5321 | Supported |
| STARTTLS | RFC 3207 | Supported |
| Message size limit (SIZE) | RFC 1870 | Supported |
| Internationalized domains (SMTPUTF8, IDN) | RFC 6531 | Supported |
| SPF sender check | RFC 7208 | Supported, through spf-checker |
| Enhanced status codes | RFC 3463 | Advertised |
| 8BITMIME | RFC 6152 | Advertised; BODY parameter not yet validated |
| Delivery status notifications (DSN) | RFC 3461 | Planned |
| CHUNKING / BDAT | RFC 3030 | Planned |
| PIPELINING | RFC 2920 | Planned |

## Quick start

Requires Node.js 18 or later.

```sh
git clone https://github.com/chinnambhrt/velocity.git
cd velocity
npm install

# Settings (the server will not start without a .env file)
printf "V_PORT=2525\nV_DOMAIN=example.com\nV_LOG_LEVEL=debug\n" > .env

# Self-signed certificate for STARTTLS (local testing only)
mkdir -p certs
openssl req -x509 -newkey rsa:2048 -days 365 -subj "/CN=localhost" \
  -keyout certs/server-key.pem -out certs/server-cert.pem -passout pass:test

npm start
```

Talk to it:

```sh
openssl s_client -starttls smtp -connect localhost:2525 -quiet
```

## Configuration

Settings come from environment variables, with defaults in [`src/config/config.js`](src/config/config.js).

| Variable | Default | Purpose |
| --- | --- | --- |
| `V_PORT` | `2525` | SMTP port |
| `V_HOST` | machine hostname | Name the server announces |
| `V_DOMAIN` | `example.com` | Domain the server accepts mail for |
| `V_TIMEOUT` | `120000` | Idle connection timeout, in ms |
| `V_LOG_LEVEL` | `info` | `debug`, `info`, `warn` or `error` |
| `SERVER_KEY` / `SERVER_CERT` / `SERVER_CA` | `certs/...` | TLS key, certificate and CA |
| `KEY_PASS` | `plain:test` | Key passphrase, as `plain:<text>` or base64 |

Limits such as maximum connections (100), message size (3 MB) and recipients per message (64) are set in `config.js`.

## Tests

```sh
npm test
```

The suite starts a real server and talks to it over TCP: greeting, EHLO capabilities, command ordering, unknown commands and QUIT. CI runs it on Node.js 18, 20 and 22.

## Project structure

```text
src/
  index.js              entry point
  config/config.js      settings and capability flags
  lib/server.js         TCP server and connection limits
  lib/client.js         per-connection session and safeguards
  lib/parser.js         command and DATA stream parsing
  lib/state.js          session state
  lib/responses.js      SMTP reply codes
  commands/             one handler per SMTP command
  plugins/email-handler.js  queue for accepted mail
  utils/spf-checker.js  SPF check through spf-checker
test/                   mocha tests
```

## Roadmap

- Delivery status notifications (RFC 3461)
- CHUNKING with BDAT (RFC 3030)
- Persistent queue in place of the in-memory one
- Docker image

## License

[ISC](LICENSE)
