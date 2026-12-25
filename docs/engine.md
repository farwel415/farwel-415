# The whole-number engine

`lib/engine.ts` runs a small transformer (the llama2.c architecture: RMS norm, rotary positions, SwiGLU) using whole numbers only.

## Why

Floating-point results can differ by the last bit between processors, browsers and maths libraries. One differing bit can change which token is picked, and from there the whole line. A replay that must match token by token cannot rest on that.

## How

- Weights are stored as 8-bit integers with one 32-bit multiplier per matrix.
- Every intermediate value is an integer held in a float64 and kept far below 2^53, so each addition and multiplication is exact.
- There is no call to `Math.exp`, `Math.sin` or `Math.cos` at run time. The tables for exp, sigmoid and the position rotations are part of the model file itself, so they are sealed and fingerprinted with the weights.
- Sampling draws its randomness from a seed (see [proofs](proofs.md)) through sha256, not from `Math.random`.

Same file, same prompt, same seed: same tokens, on any device.

## Producing the file

`npm run quantize` reads the float weights in `model/src/` (not committed: fetch `stories260K.bin` and `tok512.bin` from karpathy/tinyllamas) and writes the whole-number file. The script prints how often the whole-number model picks the same top token as the float one.
