import { it } from 'node:test';
import assert from 'node:assert/strict';
import { convertSubtitle } from './subtitles.js';

it('turns WebVTT escapes into the characters they stand for', () => {
  const vtt =
    'WEBVTT\n\nheader\n00:00:01.000 --> 00:00:02.000\n&gt;&gt; Tom &amp; Jerry';
  assert.equal(
    convertSubtitle(vtt, 'srt', 'srt').body,
    '1\n00:00:01,000 --> 00:00:02,000\n>> Tom & Jerry\n'
  );
});
