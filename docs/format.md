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
