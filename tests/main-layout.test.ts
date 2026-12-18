import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import constants from '../src/common/constants';
import newRelicSnippetData from '../src/site/_data/newRelicSnippet.js';
import { render } from '../src/site/_includes/layouts/main.11ty';

const __dirname = dirname(fileURLToPath(import.meta.url));
const NEW_RELIC_SNIPPET_PATH = join(__dirname, '../src/site/_includes/scripts/newrelic.html');

const DUMMY_SNIPPET = '<script type="text/javascript">window.NREUM={dummy:"<&>"};</script>';

const renderLayout = (newRelicSnippet?: string): string =>
  render({
    content: '<p>content</p>',
    pageTitle: 'テストページ',
    page: { url: '/' },
    newRelicSnippet,
  });

const extractHead = (html: string): string => {
  const match = html.match(/<head>([\s\S]*?)<\/head>/);
  if (!match) {
    throw new Error('<head> が見つかりません');
  }
  return match[1];
};

describe('main レイアウトの NewRelic スニペット', () => {
  const originalEnableNewRelic = constants.enableNewRelic;

  afterEach(() => {
    constants.enableNewRelic = originalEnableNewRelic;
  });

  describe('enableNewRelic が true の場合', () => {
    beforeEach(() => {
      constants.enableNewRelic = true;
    });

    it('スニペットを <head> 内に埋め込む', () => {
      const head = extractHead(renderLayout(DUMMY_SNIPPET));
      expect(head).toContain(DUMMY_SNIPPET);
    });

    it('スニペットはエスケープせずそのまま埋め込む', () => {
      const html = renderLayout(DUMMY_SNIPPET);
      expect(html).toContain('window.NREUM={dummy:"<&>"};');
      expect(html).not.toContain('&lt;script');
    });

    it('bundle.css の後、Google Analytics の前に埋め込む', () => {
      const head = extractHead(renderLayout(DUMMY_SNIPPET));
      const cssIndex = head.indexOf('<link rel="stylesheet" type="text/css" href="./styles/bundle.css" />');
      const snippetIndex = head.indexOf(DUMMY_SNIPPET);
      const gtagIndex = head.indexOf('googletagmanager.com/gtag/js');

      expect(cssIndex).toBeGreaterThanOrEqual(0);
      expect(snippetIndex).toBeGreaterThan(cssIndex);
      if (constants.globalSiteTagKey) {
        expect(gtagIndex).toBeGreaterThan(snippetIndex);
      }
    });

    it('スニペットが未定義なら何も埋め込まない', () => {
      const html = renderLayout(undefined);
      expect(html).not.toContain('NREUM');
      expect(html).not.toContain('undefined');
    });

    it('スニペットが空文字なら何も埋め込まない', () => {
      expect(renderLayout('')).toEqual(renderLayout(undefined));
    });
  });

  describe('enableNewRelic が false の場合', () => {
    beforeEach(() => {
      constants.enableNewRelic = false;
    });

    it('スニペットを埋め込まない', () => {
      const html = renderLayout(DUMMY_SNIPPET);
      expect(html).not.toContain(DUMMY_SNIPPET);
      expect(html).not.toContain('NREUM');
    });
  });
});

describe('_data/newRelicSnippet.js', () => {
  it('scripts/newrelic.html の内容をそのまま返す', () => {
    expect(newRelicSnippetData).toEqual(readFileSync(NEW_RELIC_SNIPPET_PATH, 'utf8'));
  });

  it('NewRelic Browser Agent のスクリプトを含む', () => {
    expect(newRelicSnippetData).toContain('<script');
    expect(newRelicSnippetData).toContain('NREUM');
  });
});
