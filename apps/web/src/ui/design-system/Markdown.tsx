/**
 * Responsibility: safe Markdown rendering for assistant text. The only module
 * that imports react-markdown, so the library can be swapped in one place.
 * Not responsible: message state.
 * Why: raw HTML is not enabled (react-markdown default), and links open in a new
 * tab with noopener, so model output cannot inject markup or hijack the page.
 */
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export function Markdown({ text }: { text: string }) {
  return (
    <div className="ds-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ node: _node, ...props }) => (
            <a {...props} target="_blank" rel="noopener noreferrer" />
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
