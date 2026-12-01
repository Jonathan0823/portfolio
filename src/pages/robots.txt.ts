import type { APIRoute } from 'astro';

// search engines and AI answers may use the site; AI training crawlers may not (see contentsignals.org)
const RULES = [
  'User-agent: *',
  'Allow: /',
  'Content-Signal: search=yes, ai-input=yes, ai-train=no',
  '',
  'User-agent: GPTBot',
  'Disallow: /',
  '',
  'User-agent: ClaudeBot',
  'Disallow: /',
  '',
  'User-agent: Google-Extended',
  'Disallow: /',
];

export const GET: APIRoute = ({ site }) => {
  const sitemap = new URL('sitemap-index.xml', site);
  return new Response(`${RULES.join('\n')}\n\nSitemap: ${sitemap.href}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
