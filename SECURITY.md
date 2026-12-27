# Security

## Report a problem

Please report it privately: [open a security report](https://github.com/smakosh/roomkit/security/advisories/new). Do not open a public issue.

Say what is affected, how to reproduce it and what an attacker gains. You get an answer within a week.

Only the latest version on `main` is supported. That is also what runs at [roomkit-206.meetploy.app](https://roomkit-206.meetploy.app).

## How your LLM Gateway key is handled

Roomkit has no key of its own. Each person adds theirs after signing up.

- **On the way in**: the key goes to the server once, over HTTPS, and is checked with LLM Gateway before it is stored.
- **At rest**: it is encrypted with XChaCha20-Poly1305. The encryption key is made from `BETTER_AUTH_SECRET` and your user id, so a stolen database alone is useless, and a row copied to another user cannot be opened.
- **In use**: it is opened on the server for the one request that needs it, and sent only to LLM Gateway.
- **Never**: it is not sent back to a browser (the app shows its last four characters), not logged, and not part of shared homes.
- **Out**: remove it at `/key` and the row is deleted.

The code is short: [`lib/server/key.ts`](lib/server/key.ts), [`lib/server/ai-route.ts`](lib/server/ai-route.ts) and [`lib/server/gateway.ts`](lib/server/gateway.ts).

A spending limit on your key, set at LLM Gateway, is the best protection against surprises of any kind.

## Running your own copy

- Set your own `BETTER_AUTH_SECRET` (32 random characters or more). Changing it signs everyone out and makes stored keys unreadable, so people have to add theirs again.
- Turn on Cloudflare Turnstile for signups before you share the address. The README shows how.
- Signups and logins are limited per visitor address, read from `X-Real-IP`. Ploy sets that header itself. Anywhere else, make sure your proxy overwrites whatever the visitor sends.
- Keep `.dev.vars` and `.env*` out of git. They are ignored already.

## Ground rules for testing

Use your own account, key and homes. Do not read or change other people's data, and stop if you run into it. No load tests, spam or social engineering.
