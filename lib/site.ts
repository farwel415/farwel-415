export const CA = process.env.NEXT_PUBLIC_CA ?? '7gdhmRUeYad9pewzv22hjkfpDA7gWsRaoBCKEsPTXj7Z';
export const X_URL = process.env.NEXT_PUBLIC_X_URL ?? 'https://x.com/Farwel415';
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.farwel415.sbs';
export const fmt = (n: number) => n.toLocaleString('en-US');
export const short = (s: string, a = 4, b = 4) => (s.length > a + b + 1 ? s.slice(0, a) + '…' + s.slice(-b) : s);
export const explorerTx = (sig: string, cluster: string) => `https://solscan.io/tx/${sig}${cluster === 'devnet' ? '?cluster=devnet' : ''}`;
export const explorerAddr = (a: string, cluster: string) => `https://solscan.io/account/${a}${cluster === 'devnet' ? '?cluster=devnet' : ''}`;

export const GITHUB_URL = process.env.NEXT_PUBLIC_GITHUB_URL ?? 'https://github.com/farwel415/farwel-415';
