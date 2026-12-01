import type { APIRoute } from 'astro';
import { getProjects } from '@/lib/content';
import { CONTACT_EMAIL, GITHUB_URL, LINKEDIN_URL, NPM_URL } from '@/lib/profile';
import { cvAvailable } from '@/lib/site-data';

// https://llmstxt.org: a plain-text map of the site for language models and other agents.
// Built from the same content the pages use, so it stays in step with the projects.
export const GET: APIRoute = async ({ site }) => {
  const base = site!.href.replace(/\/$/, '');
  const url = (path: string) => new URL(path, base).href;

  const projects = (await getProjects()).map((p) => {
    // the first line of a project's body is its one-line summary
    const summary = ((p as { body?: string }).body ?? '').split('\n').find((line) => line.trim()) ?? '';
    return `- [${p.data.name}](${p.data.repo}): ${summary.trim()}`;
  });

  const lines = [
    '# Eguin Jonathan',
    '',
    '> Personal site of Eguin Jonathan, a backend and full-stack software engineer in Karawang, Indonesia. Eguin Jonathan builds device gateways, data pipelines, dashboards and AI integrations in Go, Python and TypeScript, and is open to remote roles.',
    '',
    'The site has two pages: a home page with experience, education, skills, projects and contact details, and a story page that walks through the path year by year, from informatics student to software engineer.',
    '',
    '## Pages',
    '',
    `- [Home](${url('/')}): experience, education, skills, projects and contact`,
    `- [Story](${url('/story/')}): how Eguin Jonathan got here, year by year`,
    ...(cvAvailable() ? [`- [Résumé (PDF)](${url('/cv.pdf')})`] : []),
    '',
    '## Projects',
    '',
    ...projects,
    '',
    '## Contact',
    '',
    `- Email: ${CONTACT_EMAIL}`,
    `- GitHub: ${GITHUB_URL}`,
    `- LinkedIn: ${LINKEDIN_URL}`,
    `- npm: ${NPM_URL}`,
    '',
    '## Optional',
    '',
    `- [Sitemap](${url('/sitemap-index.xml')}): every page on the site`,
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
