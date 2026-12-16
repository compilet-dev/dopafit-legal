// Assembles src/index.html: section partials + metadata. Used by the build and by the dev server.
import {readFileSync} from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

export const root = path.resolve(import.meta.dirname, '..');
export const src = path.join(root, 'src');
const read = p => readFileSync(path.join(src, p), 'utf8');
const escape = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const siteConfig = () => JSON.parse(readFileSync(path.join(root, 'site.config.json'), 'utf8'));

// Question text from faq.html, answers from faq-answers.js: the same words the visitor reads.
export function faqEntries() {
  const html = read('sections/faq/faq.html');
  const sandbox = {window: {}};
  vm.runInNewContext(read('sections/faq/faq-answers.js'), sandbox, {timeout: 100});
  const answers = [...sandbox.window.DopafitFaqAnswers];
  const questions = html.split('data-name="Details"').slice(1).map(block => {
    const text = /<p[^>]*>([\s\S]*?)<\/p>/.exec(block)?.[1];
    if (!text) throw new Error('faq.html: a question has no text');
    return text.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
  });
  if (questions.length !== answers.length) throw new Error(`FAQ has ${questions.length} questions and ${answers.length} answers`);
  return questions.map((question, i) => ({question, answer: answers[i]}));
}

export function metadata(config = siteConfig()) {
  const absolute = p => new URL(p, config.url).href;
  const share = absolute('/shared/media/share.png');
  const meta = (name, content) => `<meta ${name.startsWith('og:') ? 'property' : 'name'}="${name}" content="${escape(content)}">`;
  const organization = {'@type': 'Organization', '@id': absolute('#organization'), name: 'Dopafit', email: config.supportEmail, url: config.url, logo: absolute('/sections/header/media/dopafit-wordmark.svg')};
  const app = {
    '@type': 'MobileApplication', '@id': absolute('#app'), name: 'Dopafit', description: config.description,
    applicationCategory: 'HealthApplication', operatingSystem: 'iOS', availableOnDevice: 'iPhone', inLanguage: 'en',
    publisher: {'@id': organization['@id']},
    featureList: ['Personalized workout plans for your goals, time and equipment', '500+ exercise videos', 'Log sets, reps and weights', 'Track progress and muscle recovery'],
    url: config.url, image: share,
  };
  const faq = {
    '@type': 'FAQPage', '@id': absolute('#faq'), inLanguage: 'en',
    mainEntity: faqEntries().map(({question, answer}) => ({'@type': 'Question', name: question, acceptedAnswer: {'@type': 'Answer', text: answer}})),
  };
  return [
    `<title>${escape(config.title)}</title>`,
    meta('description', config.description), meta('theme-color', '#000000'), meta('application-name', 'Dopafit'),
    meta('robots', 'index, follow, max-image-preview:large'),
    meta('og:type', 'website'), meta('og:locale', 'en_US'), meta('og:site_name', 'Dopafit'),
    meta('og:title', config.title), meta('og:description', config.description), meta('og:url', config.url),
    meta('og:image', share), meta('og:image:type', 'image/png'), meta('og:image:width', '1200'), meta('og:image:height', '630'), meta('og:image:alt', config.shareImageAlt),
    meta('twitter:card', 'summary_large_image'), meta('twitter:title', config.title), meta('twitter:description', config.description),
    meta('twitter:image', share), meta('twitter:image:alt', config.shareImageAlt),
    `<link rel="canonical" href="${escape(config.url)}">`,
    '<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">',
    '<link rel="icon" href="/shared/media/favicon.svg" type="image/svg+xml" sizes="any">',
    '<link rel="apple-touch-icon" href="/shared/media/apple-touch-icon.png" sizes="180x180">',
    `<script type="application/ld+json" id="dopafit-structured-data">${JSON.stringify({'@context': 'https://schema.org', '@graph': [organization, app, faq]}, null, 2).replace(/</g, '\\u003c')}</script>`,
  ].join('\n');
}

export function page() {
  const html = read('index.html')
    .replace(/<!-- include: (\/[\w./-]+) -->\n/g, (_, file) => read(file))
    .replace('<!-- seo -->', () => metadata());
  const left = /<!-- (?:include|seo).*?-->/.exec(html);
  if (left) throw new Error(`index.html: ${left[0]} was not filled in`);
  return html;
}
