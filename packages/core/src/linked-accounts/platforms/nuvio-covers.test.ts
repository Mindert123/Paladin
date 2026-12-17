import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
// First, as some files import each other.
import '../../index.js';
import { coversIn } from './nuvio.js';

describe('covers of nuvio.tv', () => {
  it('have a whole address, or are left out', () => {
    const items = [
      { id: 1, title: 'Wide', image_url: '/a.png', thumbnail_url: '' },
      {
        id: 2,
        image_url: 'https://cdn.example/b.gif',
        thumbnail_url: '/b.jpg',
      },
      { id: 3, title: 'Script', image_url: 'javascript:alert(1)' },
      { id: 4, title: 'None' },
    ];
    assert.deepEqual(coversIn({ items }, 'https://nuvio.tv'), {
      covers: [
        {
          ...{ id: '1', title: 'Wide' },
          image: 'https://nuvio.tv/a.png',
          thumbnail: 'https://nuvio.tv/a.png',
        },
        {
          ...{ id: '2', title: 'Cover' },
          image: 'https://cdn.example/b.gif',
          thumbnail: 'https://nuvio.tv/b.jpg',
        },
      ],
      more: false,
    });
    assert.throws(() => coversIn({ error: 'x' }, 'https://nuvio.tv'));
  });
});
