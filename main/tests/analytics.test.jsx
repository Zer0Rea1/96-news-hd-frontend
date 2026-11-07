import './setup';
import { expect, test } from 'bun:test';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import { runInNewContext } from 'node:vm';
import GoogleAnalytics from '../src/components/GoogleAnalytics';

test('analytics is excluded from applicant, account and search routes and omits private URL data', async () => {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const render = async pathname => act(async () => root.render(<PathnameContext.Provider value={pathname}><GoogleAnalytics /></PathnameContext.Provider>));
  try {
    for (const pathname of ['/apply', '/apply/signup', '/signup', '/payment', '/account', '/auth/callback', '/search']) {
      await render(pathname);
      expect(document.querySelector('script[src*="googletagmanager.com"]')).toBeNull();
      expect(window['ga-disable-G-SNHV9NGGTB']).toBe(true);
    }
    await render('/');
    expect(window['ga-disable-G-SNHV9NGGTB']).toBe(false);
    expect(document.querySelector('script[src*="googletagmanager.com"]').src).toBe('https://www.googletagmanager.com/gtag/js?id=G-SNHV9NGGTB');
    const initialization = document.getElementById('google-analytics').textContent;
    for (const referrer of ['https://example.com/news?email=private#payment', '', 'invalid']) {
      const browser = { URL, location: new URL('https://www.96newshd.com/news/story?email=private#payment'), document: { referrer } };
      browser.window = browser;
      runInNewContext(initialization, browser);
      const config = browser.dataLayer.find(command => command[0] === 'config');
      expect(config[1]).toBe('G-SNHV9NGGTB');
      expect(config[2].page_location).toBe('https://www.96newshd.com/news/story');
      expect(config[2].page_referrer).toBe(referrer.startsWith('https://') ? 'https://example.com/news' : '');
      expect(JSON.stringify(browser.dataLayer)).not.toContain('private');
    }
    await render('/apply');
    expect(window['ga-disable-G-SNHV9NGGTB']).toBe(true);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    document.querySelectorAll('script[src*="googletagmanager.com"], #google-analytics').forEach(script => script.remove());
    delete window['ga-disable-G-SNHV9NGGTB'];
  }
});
