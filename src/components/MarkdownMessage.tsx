import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';

interface MarkdownMessageProps {
  content: string;
}

function CodeBlock({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || '');
  const language = match ? match[1] : '';
  const codeText = String(children ?? '').replace(/\n$/, '');
  const isBlock = Boolean(match) || codeText.includes('\n');

  if (!isBlock) {
    return (
      <code
        dir="ltr"
        className="inline-block rounded-md bg-neutral-200/80 dark:bg-neutral-700/80 px-1.5 py-0.5 font-mono text-[0.85em] text-neutral-900 dark:text-neutral-100"
      >
        {children}
      </code>
    );
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  return (
    <div
      dir="ltr"
      className="my-3 overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-950 text-neutral-100"
    >
      <div className="flex items-center justify-between border-b border-neutral-800 bg-neutral-900 px-3.5 py-2 text-xs text-neutral-400">
        <span className="font-mono">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-neutral-300 hover:bg-neutral-800 hover:text-white transition-colors whitespace-nowrap"
          aria-label="نسخ الكود"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>تم النسخ</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>نسخ</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-[0.85rem] leading-relaxed font-mono">
        <code>{codeText}</code>
      </pre>
    </div>
  );
}

export default function MarkdownMessage({ content }: MarkdownMessageProps) {
  return (
    <div dir="auto" className="chat-prose break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ className, children }) {
            return <CodeBlock className={className}>{children}</CodeBlock>;
          },
          pre({ children }) {
            return <>{children}</>;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
