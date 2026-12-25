# Proof links and replay

A line written by Farwel can be rerun by anyone and compared token by token.

## What a line is

| Field | Meaning |
|---|---|
| `q` | The prompt |
| `slot`, `bh` | A slot of the chain and its blockhash |
| `t` | Temperature |
| `p` | Top-p |
| `n` | Number of tokens |

## Seed

```
seed = sha256("fwl1:seed:" + fingerprint + ":" + slot + ":" + bh + ":" + t + ":" + p + ":" + n + ":" + q)
```

The blockhash did not exist before that slot, so the seed could not have been chosen in advance, and anyone can look it up afterwards.

## The link

A proof link carries the line and a short hash of the tokens it produced (`o`, the first 16 hex characters of the sha256 of the token ids). Opening it:

1. loads the model and checks its fingerprint,
2. recomputes the seed and reruns the line in the browser,
3. compares the result with `o` and shows each token,
4. asks the chain whether that slot really holds that blockhash.

A link that was edited by hand produces a different line and fails step 3.
