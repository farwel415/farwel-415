'use client';

import { useState } from 'react';
import { CA } from '@/lib/site';

// The token address under the hero text: one quiet pill, click to copy.
export default function Ca() {
  const [copied, setCopied] = useState(false);
  if (!CA) return null;
  const copy = () => navigator.clipboard.writeText(CA).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); });
  return (
    <button className="ca" onClick={copy} title="Copy the token address" aria-label="Copy the token address">
      <span>{CA}</span>
      <em>{copied ? 'Copied' : 'Copy'}</em>
    </button>
  );
}
