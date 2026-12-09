import { splitCitations } from './citations';

describe('splitCitations', () => {
  it('splits text and [n] citations', () => {
    expect(splitCitations('Apply early [1] and practise [2].')).toEqual([
      { kind: 'text', text: 'Apply early ' },
      { kind: 'cite', index: 1 },
      { kind: 'text', text: ' and practise ' },
      { kind: 'cite', index: 2 },
      { kind: 'text', text: '.' },
    ]);
  });

  it('returns one text part when there are no citations', () => {
    expect(splitCitations('No sources found.')).toEqual([{ kind: 'text', text: 'No sources found.' }]);
  });
});
