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
    <div className="my-2.5 overflow-hidden rounded-lg border border-border bg-muted/70">
      <div className="flex items-center justify-between border-b border-border bg-muted px-3 py-1.5 text-xs">
        <span className="font-mono font-medium uppercase text-muted-foreground">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-primary"/>
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5"/>
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-xs sm:text-sm font-mono leading-relaxed text-foreground">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function RichPostBody({ content }: { content: string }) {
  // Split content into plain text segments and ```lang ... ``` fenced blocks
  const parts = content.split(/(```[a-zA-Z0-9_+-]*\n[\s\S]*?```)/g);

  return (
    <div className="space-y-2 text-sm text-foreground/90 leading-relaxed">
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