import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import remarkLint from 'remark-lint';
import lint from '../_lint.js';
import headerImageRule from '../../rules/header-image.js';

describe('rules › header-image', () => {
	const config = {
		plugins: [
			remarkLint,
			headerImageRule,
		],
	};

	it('header-image - SVG header image', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/success0.md'});
		assert.deepEqual(messages, []);
	});

	it('header-image - high-DPI image after the heading', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/success1.md'});
		assert.deepEqual(messages, []);
	});

	it('header-image - @2x image in the heading', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/success2.md'});
		assert.deepEqual(messages, []);
	});

	it('header-image - no header image', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/success3.md'});
		assert.deepEqual(messages, []);
	});

	it('header-image - image in a later section is not a header image', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/success4.md'});
		assert.deepEqual(messages, []);
	});

	it('header-image - low-DPI HTML image', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/error0.md'});
		assert.deepEqual(messages, [
			{
				line: 1,
				ruleId: 'awesome-header-image',
				message: 'Header image must be SVG or high-DPI (at least 2× its displayed size)',
			},
		]);
	});

	it('header-image - low-DPI Markdown image after the heading', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/error1.md'});
		assert.deepEqual(messages, [
			{
				line: 3,
				ruleId: 'awesome-header-image',
				message: 'Header image must be SVG or high-DPI (at least 2× its displayed size)',
			},
		]);
	});

	it('header-image - low-DPI HTML image after the heading', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/error2.md'});
		assert.deepEqual(messages, [
			{
				line: 3,
				ruleId: 'awesome-header-image',
				message: 'Header image must be SVG or high-DPI (at least 2× its displayed size)',
			},
		]);
	});
});
