// Browser test for the `href` prop: linked columns are real <a href> elements, a click navigates instead of
// selecting, and columns without a URL stay plain selectable bars.
// Usage: node test/interact/href.mjs [baseUrl]  (dev server must be running)
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const base = process.argv[2] ?? 'http://localhost:5173';
const browser = await chromium.launch(
	process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] } : { channel: 'chrome' }
);
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
await page.goto(`${base}/gallery/interaction`, { waitUntil: 'networkidle' });
await page.waitForSelector('section svg');

let n = 0;
const ok = (name) => console.log(`ok ${++n} - ${name}`);
const sec = page.locator('section', { has: page.locator('h2', { hasText: 'Links (href)' }) });

try {
	const linked = sec.locator('a.upset-link [data-upset-bar]');
	const plain = sec.locator('[data-upset-bar]:not(a.upset-link [data-upset-bar])');
	assert.ok((await linked.count()) > 0, 'some bars are linked');
	assert.ok((await plain.count()) > 0, 'some bars are not');
	ok('linked_and_plain_bars_both_render');

	const id = await linked.first().getAttribute('data-id');
	const anchor = sec.locator('a.upset-link').first();
	assert.equal(await anchor.evaluate((el) => el.namespaceURI), 'http://www.w3.org/2000/svg', 'SVG anchor, not HTML');
	assert.equal(await anchor.getAttribute('href'), `#intersection/${encodeURIComponent(id)}`);
	assert.equal(await linked.first().getAttribute('role'), 'link');
	ok('bar_is_svg_anchor_with_href');

	// Click navigates (hash change) and does not select.
	await linked.first().click();
	assert.equal(new URL(page.url()).hash, `#intersection/${encodeURIComponent(id)}`);
	assert.equal(await sec.locator('[aria-pressed="true"]').count(), 0, 'link click did not select');
	ok('click_navigates_without_selecting');

	// Keyboard: Enter on a focused linked bar navigates too.
	await page.evaluate(() => (location.hash = ''));
	const second = linked.nth(1);
	const id2 = await second.getAttribute('data-id');
	await second.focus();
	await page.keyboard.press('Enter');
	assert.equal(new URL(page.url()).hash, `#intersection/${encodeURIComponent(id2)}`);
	ok('enter_navigates');

	// A bar without a URL still selects.
	await plain.first().click();
	assert.equal(await sec.locator('[aria-pressed="true"]').count(), 1);
	ok('unlinked_bar_still_selects');
} finally {
	await browser.close();
}
