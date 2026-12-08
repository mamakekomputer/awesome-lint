import fs from 'node:fs';
import path from 'node:path';
import {lintRule} from 'unified-lint-rule';
import {getImageSize} from '../lib/image-size.js';

const minimumRatio = 2;
const message = 'Header image must be SVG or high-DPI (at least 2× its displayed size)';

// The Awesome badge is part of the heading, not a header image.
const badgeLinkUrls = new Set([
	'https://awesome.re',
	'https://github.com/sindresorhus/awesome',
]);

const badgeImageUrls = new Set([
	'https://awesome.re/badge.svg',
	'https://awesome.re/badge-flat.svg',
	'https://awesome.re/badge-flat2.svg',
]);

const parseSizeAttribute = value => {
	const size = Number.parseInt(value, 10);
	return Number.isNaN(size) ? undefined : size;
};

function * imagesFromHtml(html) {
	for (const tagMatch of html.matchAll(/<img\b[^>]*>/gi)) {
		const attributes = {};

		for (const attributeMatch of tagMatch[0].matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
			attributes[attributeMatch[1].toLowerCase()] = attributeMatch[2] ?? attributeMatch[3];
		}

		if (attributes.src) {
			yield {
				url: attributes.src,
				displayWidth: attributes.width === undefined ? undefined : parseSizeAttribute(attributes.width),
				displayHeight: attributes.height === undefined ? undefined : parseSizeAttribute(attributes.height),
			};
		}
	}
}

// Yield every image in a node in document order, tracking whether the
// image is the Awesome badge (by source URL or by being wrapped in a
// link to the Awesome badge page).
function * extractImages(node, insideBadgeLink = false) {
	if (node.type === 'image') {
		yield {
			url: node.url,
			node,
			isBadge: insideBadgeLink || badgeImageUrls.has(node.url),
		};

		return;
	}

	if (node.type === 'html') {
		for (const image of imagesFromHtml(node.value)) {
			yield {
				...image,
				node,
				isBadge: insideBadgeLink || badgeImageUrls.has(image.url),
			};
		}

		return;
	}

	const isBadgeLink = insideBadgeLink || (node.type === 'link' && badgeLinkUrls.has(node.url));

	for (const child of node.children ?? []) {
		yield * extractImages(child, isBadgeLink);
	}
}

const isMainHeading = node =>
	(node.type === 'heading' && node.depth === 1)
	|| (node.type === 'html' && /<h1[\s>]/i.test(node.value));

const firstNonBadgeImage = node => {
	for (const image of extractImages(node)) {
		if (!image.isBadge) {
			return image;
		}
	}
};

// Find the first non-badge image in the header area: any block before the
// main heading, inside the main heading itself, or in the single block
// immediately after the main heading (the H1-then-image layout). Images
// in later sections are not header images.
const findHeaderImage = ast => {
	const children = ast.children ?? [];

	for (const [index, child] of children.entries()) {
		if (child.type === 'heading' && child.depth !== 1) {
			return;
		}

		if (child.type === 'blockquote') {
			return;
		}

		const image = firstNonBadgeImage(child);

		if (image) {
			return image;
		}

		if (isMainHeading(child)) {
			const sibling = children[index + 1];

			if (sibling && sibling.type !== 'heading' && sibling.type !== 'blockquote') {
				return firstNonBadgeImage(sibling);
			}

			return;
		}
	}
};

const checkHeaderImage = (image, file) => {
	const url = image.url.trim();
	const cleanUrl = url.split(/[?#]/)[0];

	// SVG images scale to any display size.
	if (cleanUrl.toLowerCase().endsWith('.svg') || url.startsWith('data:image/svg+xml')) {
		return;
	}

	// The `@2x`/`@3x` filename convention marks a high-DPI image.
	if (/@[23]x\.[^\s.]+$/i.test(cleanUrl)) {
		return;
	}

	// Remote and data-URI rasters cannot be measured without fetching
	// them, so only the conventions above apply to them.
	if (/^https?:\/\//i.test(url) || url.startsWith('//') || url.startsWith('data:')) {
		return;
	}

	if (!file.dirname) {
		return;
	}

	let size;

	try {
		size = getImageSize(fs.readFileSync(path.resolve(file.dirname, decodeURIComponent(cleanUrl))));
	} catch {
		// The image cannot be read locally, so it cannot be verified.
		return;
	}

	if (!size) {
		return;
	}

	const {displayWidth, displayHeight} = image;

	// Without a declared display size, the image is rendered at its
	// intrinsic size, which is a ratio of 1×.
	if (displayWidth === undefined && displayHeight === undefined) {
		file.message(message, image.node);
		return;
	}

	const isHighDpi = (displayWidth === undefined || size.width >= displayWidth * minimumRatio)
		&& (displayHeight === undefined || size.height >= displayHeight * minimumRatio);

	if (!isHighDpi) {
		file.message(message, image.node);
	}
};

const headerImageRule = lintRule('remark-lint:awesome-header-image', (ast, file) => {
	const headerImage = findHeaderImage(ast);

	if (headerImage) {
		checkHeaderImage(headerImage, file);
	}
});

export default headerImageRule;
