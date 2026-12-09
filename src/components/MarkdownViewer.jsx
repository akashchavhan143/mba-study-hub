import React, { useEffect, useId, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkDirective from 'remark-directive';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

const calloutTypes = {
  note: { label: 'Note', className: 'note' },
  important: { label: 'Important', className: 'important' },
  exam: { label: 'Exam tip', className: 'exam' },
  'exam-tip': { label: 'Exam tip', className: 'exam' },
  example: { label: 'Example', className: 'example' },
  success: { label: 'Key point', className: 'success' },
  warning: { label: 'Caution', className: 'warning' },
  tip: { label: 'Study tip', className: 'tip' },
};

const safeStyleSelectors = {
  ':root': '',
  h1: 'h1', h2: 'h2', h3: 'h3', h4: 'h4',
  '.note': '.md-callout--note',
  '.exam': '.md-callout--exam',
  '.success': '.md-callout--success',
  '.warning': '.md-callout--warning',
  '.small': '.md-small',
  table: 'table', th: 'th', td: 'td',
};
const safeStyleProperties = new Set([
  'background', 'background-color', 'border', 'border-bottom', 'border-color',
  'border-collapse', 'border-left', 'border-radius', 'color', 'font-size',
  'font-weight', 'margin', 'padding', 'padding-bottom', 'text-align', 'width',
]);

function splitFrontmatter(source) {
  const match = source.match(/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!match) return { markdown: source, metadata: {} };
  const metadata = {};
  match[1].split(/\r?\n/).forEach((line) => {
    const field = line.match(/^([\w-]+):\s*(.*?)\s*$/);
    if (field) metadata[field[1]] = field[2].replace(/^['"]|['"]$/g, '');
  });
  return { markdown: source.slice(match[0].length), metadata };
}

function extractDocumentStyles(source) {
  const styles = [];
  let markdown = source.replace(/^```(?:\s*\{=html\}|\s*html)\s*\r?\n([\s\S]*?)\r?\n```[ \t]*$/gm, (_, html) => {
    for (const match of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) styles.push(match[1]);
    return '\n';
  });
  markdown = markdown.replace(/^```(?:\s*\{=css\}|\s*css)\s*\r?\n([\s\S]*?)\r?\n```[ \t]*$/gm, (_, css) => {
    styles.push(css);
    return '\n';
  });
  // Pandoc raw-HTML fences are intentionally omitted; raw HTML is never rendered.
  markdown = markdown.replace(/^```\s*\{=html\}\s*\r?\n[\s\S]*?\r?\n```[ \t]*$/gm, '\n');
  const codeBlocks = [];
  markdown = markdown.replace(/(^|\n)(```|~~~)[^\n]*\n[\s\S]*?\n\2[ \t]*(?=\n|$)/g, (block) => {
    const token = `\u0000MD_CODE_${codeBlocks.length}\u0000`;
    codeBlocks.push(block);
    return token;
  });
  markdown = markdown.replace(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi, (_, css) => {
    styles.push(css);
    return '\n';
  });
  markdown = markdown.replace(/\u0000MD_CODE_(\d+)\u0000/g, (_, index) => codeBlocks[Number(index)]);
  return { markdown, styles };
}

function normalizeDirectiveSpacing(source) {
  const codeBlocks = [];
  let markdown = source.replace(/(^|\n)(```|~~~)[^\n]*\n[\s\S]*?\n\2[ \t]*(?=\n|$)/g, (block) => {
    const token = `\u0000MD_DIRECTIVE_CODE_${codeBlocks.length}\u0000`;
    codeBlocks.push(block);
    return token;
  });
  markdown = markdown.replace(/^([ \t]*:{3,})[ \t]+([a-z][\w-]*)(?=[ \t{]|$)/gim, '$1$2');
  return markdown.replace(/\u0000MD_DIRECTIVE_CODE_(\d+)\u0000/g, (_, index) => codeBlocks[Number(index)]);
}

function scopeDocumentStyles(styleBlocks, scopeClass) {
  const rules = [];
  for (const css of styleBlocks) {
    for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selectors = match[1].split(',').map((selector) => selector.trim());
      const scopedSelectors = selectors.map((selector) => safeStyleSelectors[selector]).filter((selector) => selector !== undefined);
      if (scopedSelectors.length !== selectors.length) continue;

      const declarations = [];
      for (const declaration of match[2].split(';')) {
        const separator = declaration.indexOf(':');
        if (separator < 1) continue;
        const property = declaration.slice(0, separator).trim().toLowerCase();
        const value = declaration.slice(separator + 1).trim();
        const safeValue = /^[#(),.%\w\s/-]+$/.test(value) && !/(url|expression|javascript|@import)/i.test(value);
        const safeVariable = /^--(?:blue|teal|green|orange|red)$/.test(property)
          && /^(#[\da-f]{3,8}|[a-z]+|rgba?\([\d.,%\s]+\))$/i.test(value);
        if ((safeStyleProperties.has(property) || safeVariable) && safeValue) declarations.push(`${property}:${value}`);
      }
      if (!declarations.length) continue;
      const scoped = scopedSelectors.map((selector) => selector
        ? `.${scopeClass} ${selector}`
        : `.${scopeClass}`).join(',');
      rules.push(`${scoped}{${declarations.join(';')}}`);
    }
  }
  return rules.join('\n');
}

function normalizeMathSource(source) {
  let markdown = source.replace(/\r\n?/g, '\n');
  const fences = [];
  markdown = markdown.replace(/(^|\n)(```|~~~)[^\n]*\n[\s\S]*?\n\2[ \t]*(?=\n|$)/g, (block) => {
    const token = `\u0000MD_FENCE_${fences.length}\u0000`;
    fences.push(block);
    return token;
  });
  markdown = markdown
    .replace(/`([^`\n]+)`\s*\{=tex\}/g, '$1')
    .replace(/\{=tex\}/g, '');
  const inlineCode = [];
  markdown = markdown.replace(/(`+)([\s\S]*?)\1(?!`)/g, (code) => {
    const token = `\u0000MD_INLINE_CODE_${inlineCode.length}\u0000`;
    inlineCode.push(code);
    return token;
  });
  markdown = markdown
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, formula) => `\n$$\n${formula.replace(/`/g, '').trim()}\n$$\n`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, formula) => `$${formula.replace(/`/g, '').trim()}$`)
    .replace(/\$\$([\s\S]*?)\$\$/g, (_, formula) => `$$${formula.replace(/`/g, '')}$$`)
    .replace(/(^|[^\\$])\$([^\n$]+)\$(?!\$)/g, (_, prefix, formula) => `${prefix}$${formula.replace(/`/g, '')}$`);
  markdown = markdown.replace(/\u0000MD_INLINE_CODE_(\d+)\u0000/g, (_, index) => inlineCode[Number(index)]);
  return markdown.replace(/\u0000MD_FENCE_(\d+)\u0000/g, (_, index) => fences[Number(index)]);
}

function remarkCallouts() {
  return (tree) => {
    const convert = (node) => {
      if (node.type === 'containerDirective') {
        const key = String(node.name || 'note').toLowerCase();
        const type = calloutTypes[key] || { label: key.replace(/[-_]/g, ' '), className: 'note' };
        const title = node.attributes?.title || type.label;
        node.data ||= {};
        node.data.hName = 'aside';
        node.data.hProperties = {
          className: ['md-callout', `md-callout--${type.className}`],
          role: 'note',
        };
        node.children.unshift({
          type: 'paragraph',
          data: { hProperties: { className: ['md-callout__title'] } },
          children: [{ type: 'text', value: title }],
        });
      }
      node.children?.forEach(convert);
    };
    convert(tree);
  };
}

function MermaidDiagram({ source }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [svg, setSvg] = useState('');
  const [failed, setFailed] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const updateTheme = () => setDark(Boolean(document.querySelector('.theme-dark')));
    updateTheme();
    const observer = new MutationObserver(updateTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    if (document.body) observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    const appLayout = document.querySelector('.app-layout');
    if (appLayout) observer.observe(appLayout, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    setSvg('');
    setFailed(false);
    import('mermaid').then(({ default: mermaid }) => {
      if (!active) return null;
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        suppressErrorRendering: true,
        theme: dark ? 'dark' : 'default',
        themeVariables: {
          primaryColor: dark ? '#382431' : '#fff0f5',
          primaryTextColor: dark ? '#fff1f6' : '#321c2a',
          primaryBorderColor: '#e81760',
          lineColor: dark ? '#ff80aa' : '#a30c48',
          secondaryColor: dark ? '#24202b' : '#f4f0fa',
          tertiaryColor: dark ? '#29232b' : '#fff8fb',
          fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
        },
      });
      return mermaid.render(`mba-mermaid-${id}`, source);
    })
      .then((result) => { if (active && result) setSvg(result.svg); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [dark, id, source]);

  if (failed) {
    return <pre className="md-code-block md-mermaid-fallback"><code>{source}</code></pre>;
  }
  if (!svg) return <div className="md-mermaid-loading" role="status">Rendering diagram…</div>;

  // Only Mermaid-generated SVG is inserted here; authored raw HTML remains disabled.
  return <div className="md-mermaid-diagram" role="img" aria-label="Markdown diagram" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export default function MarkdownViewer({ content = '', className = '' }) {
  const scopeClass = `markdown-scope-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { markdown, metadata, scopedCss } = useMemo(() => {
    const { markdown: withoutFrontmatter, metadata: frontmatter } = splitFrontmatter(String(content).trim());
    const { markdown: withoutStyles, styles } = extractDocumentStyles(withoutFrontmatter);
    return {
      markdown: normalizeMathSource(normalizeDirectiveSpacing(withoutStyles)),
      metadata: frontmatter,
      scopedCss: scopeDocumentStyles(styles, scopeClass),
    };
  }, [content, scopeClass]);
  return (
    <article
      className={`markdown-viewer ${scopeClass} ${className}`.trim()}
      data-document-title={metadata.title || undefined}
      data-document-author={metadata.author || undefined}
    >
      {scopedCss && <style>{scopedCss}</style>}
      {markdown ? (
        <ReactMarkdown
          remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: true }], remarkDirective, remarkCallouts]}
          rehypePlugins={[rehypeKatex]}
          components={{
            a: ({ node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
            img: ({ node, ...props }) => <img {...props} loading="lazy" decoding="async" />,
            table: ({ node, children, ...props }) => (
              <div className="md-table-scroll">
                <table {...props}>{children}</table>
              </div>
            ),
            pre: ({ node, children, ...props }) => {
              const code = React.Children.only(children);
              if (code?.props?.className?.split(/\s+/).includes('language-mermaid')) {
                return <MermaidDiagram source={String(code.props.children).replace(/\n$/, '')} />;
              }
              return <pre {...props}>{children}</pre>;
            },
            code: ({ node, className: codeClassName, children, ...props }) => {
              return <code className={codeClassName} {...props}>{children}</code>;
            },
          }}
        >
          {markdown}
        </ReactMarkdown>
      ) : (
        <p className="markdown-empty">No short note added yet.</p>
      )}
    </article>
  );
}
