# Sealing a model

```sh
npm run seal -- --dry                      # writes lib/manifest.json, sends nothing
npm run seal -- --cluster devnet           # rehearsal
npm run seal -- --cluster mainnet-beta     # the real thing
```

- The script creates a library key in `keys/` on first use. That folder is ignored by git: never commit it. Fund the address it prints with enough for the fees.
- Sealing is resumable. What is already confirmed is recorded in `keys/sealed-<cluster>.json`, and a second run only sends what is missing.
- Order does not matter to a reader: records may land in any sequence.
- The script writes the address to `lib/library.json` and the manifest to `lib/manifest.json`. Commit both. From then on the fingerprint is the only thing a reader needs to trust.

The library key can add records but cannot change or remove one. Extra records at the address are harmless: a reader refuses any piece that is not in the spine.
