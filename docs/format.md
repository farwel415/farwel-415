# The FWL1 format

A model is one file. FWL1 describes how that file is written into a ledger as short text records, and how a reader gets it back without trusting anyone.

## Records

Every record is a memo that starts with `fwl1:`.

| Record | Content |
|---|---|
| `fwl1:M:{json}` | The manifest |
| `fwl1:S:<i>:<base64>` | Chunk `i` of the spine, 704 bytes (22 leaf hashes) |
| `fwl1:P:<i>:<base64>` | Piece `i` of the file, 720 bytes (the last one may be shorter) |

Manifest fields:

| Field | Meaning |
|---|---|
| `n` | Name given at sealing time |
| `b` | Length of the file in bytes |
| `p` | Number of pieces |
| `z` | Piece size in bytes |
| `h` | sha256 of the whole file: the fingerprint |
| `s` | sha256 of the spine |

## Spine

`leaf(i) = sha256(u32le(i) || piece i)`. The spine is the 32-byte leaves in order. Binding the index into the leaf means a valid piece cannot be replayed at another position.

## Reading rules

A reader holds one thing in advance: the fingerprint `h` and the spine hash `s`.

1. Records are collected from the library address. Who wrote a record does not need to be trusted: steps 2 to 4 refuse anything that was not committed to by the fingerprint.
2. The spine chunks are joined and hashed. If the result is not `s`, the read stops.
3. A piece is accepted only if its leaf equals the spine entry at its index. Otherwise it is refused and counted.
4. When every piece is in place, the file is hashed. It is used only if the result is `h`.

Records may arrive in any order and may be duplicated; the first valid piece for an index wins.

## Cost

One record is one transaction, and the fee does not depend on the content, so the cost of keeping a model is linear in its size: `pieces + ceil(pieces * 32 / 704) + 1` transactions.

## Kept lines

A line Farwel wrote can stay in the ledger. Any wallet signs one transaction with two instructions: a transfer of 0 lamports to the lines address, and a memo carrying the line.

```
fwl1:L:{"q":"<words given>","s":<slot>,"b":"<blockhash>","t":80,"p":90,"n":48,"o":"<receipt>"}
```

- Lines address: `DPYWBhGkTcYaxtKM7FRaHkuoJKtCHzMtxgVFGjUKeWnH`, the base58 of `sha256("farwel-415:lines")`. Nobody holds a key for it.
- `o` is the first 16 hex characters of the SHA-256 of the tokens written, two bytes each, little endian.
- Listing the lines address returns every kept line in one request. A reader writes each line again and shows only those whose tokens match `o`.
- A line seeded by a slot newer than the transaction that carries it is ignored.
- `scripts/line.mts` keeps the example lines the same way from a key file.

## Ballots

Wallets that hold the token choose the model sealed next. A ballot is one transaction with two instructions: a transfer of 0 lamports to the votes address, and a memo naming the choice, signed by the wallet that votes.

```
fwl1:V:15   fwl1:V:42   fwl1:V:110
```

- Votes address: `BdHeCfaVGipRuCby78aQ1rxHF1zXbmAzoy9tjQrDWboq`, the base58 of sha256("farwel-415:votes"). Nobody holds a key for it.
- The voter is the wallet that signed and paid for the transaction. Only its newest ballot counts.
- A ballot weighs what that wallet holds of the token when the count is read. Nothing is locked or spent.
- To check a count: `node --experimental-strip-types scripts/ballot.mts count`
