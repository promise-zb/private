import type { Components } from 'react-markdown';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export function BlogMarkdown({
  markdown,
  resolveHref,
}: {
  markdown: string;
  resolveHref?: (href: string) => string | null;
}) {
  const navigate = useNavigate();
  const components: Components = {
    a: ({ href, children }) => {
      if (href?.startsWith('#')) return <a href={href}>{children}</a>;
      const to = href && resolveHref?.(href);
      if (to) {
        return (
          <a
            href={to}
            onClick={(event) => {
              event.preventDefault();
              navigate(to);
            }}
          >
            {children}
          </a>
        );
      }
      if (href && !/^(https?:|mailto:)/.test(href)) return <span>{children}</span>;
      return (
        <a href={href} target="_blank" rel="noreferrer noopener">
          {children}
        </a>
      );
    },
    img: ({ src, alt }) => <img src={src} alt={alt ?? ''} loading="lazy" decoding="async" />,
  };

  return (
    <div className="blog-md">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
