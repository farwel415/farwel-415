# Contributing

Issues and pull requests are welcome.

- Run `npm run typecheck` and `npm test` before opening a pull request.
- The record format and the engine are frozen for Farwel 415: a change to either would no longer read what is sealed. Propose such changes as a new format version.
- Keep the engine free of floating-point maths at run time.
- Never commit anything from `keys/`.
