const getPngSize = buffer => {
	if (buffer.length < 24 || buffer[0] !== 0x89 || buffer.toString('ascii', 1, 4) !== 'PNG' || buffer.toString('ascii', 12, 16) !== 'IHDR') {
		return;
	}

	return {
		width: buffer.readUInt32BE(16),
		height: buffer.readUInt32BE(20),
	};
};

const getGifSize = buffer => {
	if (buffer.length < 10 || buffer.toString('ascii', 0, 3) !== 'GIF') {
		return;
	}

	return {
		width: buffer.readUInt16LE(6),
		height: buffer.readUInt16LE(8),
	};
};

const getJpegSize = buffer => {
	if (buffer.length < 2 || buffer[0] !== 0xFF || buffer[1] !== 0xD8) {
		return;
	}

	let offset = 2;

	while (offset + 9 <= buffer.length) {
		if (buffer[offset] !== 0xFF) {
			return;
		}

		const marker = buffer[offset + 1];

		// Standalone markers have no length field.
		if (marker === 0xD8 || marker === 0xD9 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) {
			offset += 2;
			continue;
		}

		const segmentLength = buffer.readUInt16BE(offset + 2);

		// Start of frame markers carry the image dimensions.
		if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
			return {
				height: buffer.readUInt16BE(offset + 5),
				width: buffer.readUInt16BE(offset + 7),
			};
		}

		offset += 2 + segmentLength;
	}
};

const getWebPSize = buffer => {
	if (buffer.length < 30 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') {
		return;
	}

	const chunk = buffer.toString('ascii', 12, 16);

	if (chunk === 'VP8X') {
		return {
			width: buffer.readUIntLE(24, 3) + 1,
			height: buffer.readUIntLE(27, 3) + 1,
		};
	}

	if (chunk === 'VP8L') {
		const bits = buffer.readUInt32LE(21);
		return {
			width: (bits % 16_384) + 1,
			height: (Math.floor(bits / 16_384) % 16_384) + 1,
		};
	}

	if (chunk === 'VP8 ') {
		return {
			width: buffer.readUInt16LE(26) % 16_384,
			height: buffer.readUInt16LE(28) % 16_384,
		};
	}
};

// Read the intrinsic pixel dimensions of a PNG, GIF, JPEG, or WebP image
// from its raw bytes. Returns undefined when the format is not recognized
// or the data is truncated.
const getImageSize = buffer => getPngSize(buffer) ?? getGifSize(buffer) ?? getJpegSize(buffer) ?? getWebPSize(buffer);

export {getImageSize};
