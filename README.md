<p align="center"><img src="brand/logo.png" width="120" alt="Farwel 415"></p>

<h1 align="center">Farwel 415</h1>

<p align="center">An open model sealed into a public ledger in 415 pieces, run on whole numbers in your browser, and replayable token by token.</p>

<p align="center"><a href="https://www.farwel415.sbs">Site</a> · <a href="https://www.farwel415.sbs/library">Library</a> · <a href="https://www.farwel415.sbs/proof">Replay a line</a> · <a href="https://x.com/Farwel415">X</a></p>

---

## What it does

An "open" model is usually a file on somebody's server. It can be withdrawn, swapped for another version, or relicensed, and a copy cannot be told from the original. Farwel 415 takes that server out of the picture.

1. **The weights live in the ledger.** The model file is cut into 415 pieces of 720 bytes. Each piece is written as one transaction. Nobody can edit or remove them, the authors included.
2. **Any copy can be checked.** One 32-byte fingerprint commits to the whole file, and a spine of 415 hashes commits to each piece. A piece that is not in the spine is refused.
3. **Every line can be replayed.** The engine uses whole numbers only, so the same file, prompt and seed give the same tokens on any device. A proof is a link: open it and your browser reruns the line and compares it token by token.

The model itself is small on purpose: 260 K weights (`stories260K`, MIT, by Andrej Karpathy), 291 KB once quantized. It writes short children's stories. It is here to show the method end to end; larger models follow the same path (see the roadmap).

## Facts

| | |
|---|---|
| Model file | `public/model/farwel-1.7.fwl`, 298,156 bytes |
| Pieces | 415 × 720 bytes |
| Records in the ledger | 435 (1 manifest, 19 spine chunks, 415 pieces) |
| Fingerprint (sha256 of the file) | `bcfc202ba205b108ea5c9479dfad1004053d1cba501f6a7f800d50a2343c7af0` |
| Spine hash | `41f73ce30fb593f50020ca9ff364bef6e6f85ff850d2102c2e46a085b0b5890c` |
| Library address | `7LV5Zi3LCGjmJsWPfUVaDYAEi5st5vVAhxbwXBRuD87S` |
| Contract | none: plain memo records, nothing to upgrade or pause |
| Token | `$FARWEL` `7gdhmRUeYad9pewzv22hjkfpDA7gWsRaoBCKEsPTXj7Z` |

The manifest sealed in the ledger carries the working name `Farwel 1.7`. It is part of the sealed record and is kept as is.

## Check it yourself

You need Node 22.6 or later. Nothing else: the reader has no dependency.

```sh
git clone https://github.com/farwel415/farwel-415
cd farwel-415
npm run read
```

`npm run read` asks a public node for every transaction of the library address, keeps only the records signed by that address, checks each piece against the spine, and writes `farwel-415.fwl` only if its fingerprint matches. Use `--rpc <url>` for your own node; a public node limits requests, so a full read takes a few minutes.

To run the whole test suite (format, refusal of a tampered piece, determinism):

```sh
npm install
npm test
```

## Layout

| Path | What is in it |
|---|---|
| `lib/format.ts` | The FWL1 record format: manifest, spine, pieces, proof links |
| `lib/engine.ts` | The whole-number inference engine |
| `lib/store.ts` | The browser reader: reads the pieces back, checks them, rebuilds the file |
| `lib/chain.ts` | Server-side JSON-RPC reader, no SDK |
| `scripts/quantize.mts` | Turns the float weights into the whole-number file |
| `scripts/seal.mts` | Writes a model file into the ledger, resumable |
| `scripts/read.mts` | Terminal reader |
| `scripts/test.mts` | Tests |
| `app/`, `components/` | The site (Next.js) |
| `docs/` | Format, engine, proofs, sealing |

## Run the site

```sh
npm install
npm run dev
```

Optional environment: `SOLANA_RPC` (a node of your own), `NEXT_PUBLIC_CA`, `NEXT_PUBLIC_X_URL`, `NEXT_PUBLIC_SITE_URL`.

## Documentation

- [The FWL1 format](docs/format.md)
- [The whole-number engine](docs/engine.md)
- [Proof links and replay](docs/proofs.md)
- [Sealing a model](docs/sealing.md)
- [Roadmap](docs/roadmap.md)

## Licence

MIT. Source weights: `stories260K` from [karpathy/tinyllamas](https://huggingface.co/karpathy/tinyllamas), MIT.
