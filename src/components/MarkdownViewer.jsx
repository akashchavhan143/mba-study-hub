import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

export default function MarkdownViewer({ content = '', className = '' }) {
  return (
    <div className={`markdown-viewer ${className}`.trim()}>
      {String(content).trim() ? (
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkMath]}
          rehypePlugins={[rehypeKatex]}
          components={{
            a: ({ node, ...props }) => <a {...props} target="_blank" rel="noreferrer" />,
          }}
        >
          {String(content)}
        </ReactMarkdown>
      ) : (
        <p className="markdown-empty">No short note added yet.</p>
      )}
    </div>
  );
}
