import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CodeBlockProps {
  filename: string;
  language: string;
  code: string;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({ filename, language, code }) => {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const scheduleReset = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setCopied(true);
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 1800);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      scheduleReset();
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      scheduleReset();
    }
  };

  return (
    <div className="border border-[#242b30] rounded bg-[#0c0f11] overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#242b30] bg-[#121619]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono-tech text-[12px] text-[#e6ecef] truncate">{filename}</span>
          <span className="text-[#56636c] text-[11px]">·</span>
          <span className="font-mono-tech text-[11px] text-[#8e9ba4] uppercase">{language}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#2a3339] bg-[#181e22] hover:bg-[#20272d] text-[12px] text-[#e6ecef] transition-colors shrink-0"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#4f8a5b]" />
              <span>Copiado</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-[#8e9ba4]" />
              <span>Copiar</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto max-h-[340px] ue-scroll font-mono-tech text-[12px] leading-[1.6] text-[#cbd5dc]">
        <code>{code}</code>
      </pre>
    </div>
  );
};
