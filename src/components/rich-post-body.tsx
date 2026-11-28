'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-[6px] border border-border bg-background">
      <div className="flex items-center justify-between border-b border-border bg-surface px-3 py-1.5 font-mono text-xs">
        <span className="uppercase text-muted-foreground">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.5} />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-xs sm:text-[13px] leading-relaxed text-foreground">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function RichPostBody({ content }: { content: string }) {
  const parts = content.split(/(```[a-zA-Z0-9_+-]*\n[\s\S]*?```)/g);

  return (
    <div className="max-w-[68ch] space-y-2.5 text-sm text-foreground leading-[1.6]">
      {parts.map((part, idx) => {
        if (!part) return null;
        const match = part.match(/^```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```$/);
        if (match) {
          const lang = match[1] || 'code';
          const code = match[2].replace(/\n$/, '');
          return <CodeBlock key={idx} language={lang} code={code} />;
        }
        return (
          <p key={idx} className="whitespace-pre-line">
            {part}
          </p>
        );
      })}
    </div>
  );
}