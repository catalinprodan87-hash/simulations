import { tapped } from '../../src/scene/tap';

const anchors = new Map([['home', { x: 100, y: 20 }], ['thing-a', { x: 300, y: 100 }], ['person-child1', { x: 110, y: 150 }], ['you', { x: 90, y: 130 }]]);
/** You at the back, a child in front of you and to the right: on the picture their bodies touch. */
const figures = [
  { id: 'you', foot: { x: 90, y: 180 }, head: { x: 90, y: 130 } },
  { id: 'person-child1', foot: { x: 102, y: 190 }, head: { x: 102, y: 160 } },
];
const at = (x: number, y: number) => tapped({ x, y }, { anchors, figures });

describe('a tap on the picture', () => {
  it('finds what stands nearest, and nothing where there is nothing', () => {
    expect(at(305, 110)).toBe('thing-a');
    expect(at(100, 40)).toBe('home');
    expect(at(220, 60)).toBeNull();
  });
  it('on a body finds that person, not the one whose head is nearer', () => {
    expect(at(88, 172)).toBe('you');
    expect(at(104, 188)).toBe('person-child1');
  });
  it('where two overlap finds the one in front', () => {
    expect(at(98, 178)).toBe('person-child1');
  });
  it('a finger beside someone small still finds them', () => {
    expect(at(124, 195)).toBe('person-child1');
  });
  it('anywhere on the home is the home, unless it is right on something else', () => {
    const home = (x: number, y: number) => tapped({ x, y }, { anchors, figures, onHome: true })!;
    expect(at(220, 60)).toBeNull();
    expect(home(220, 60)).toBe('home');
    expect(at(70, 160)).toBe('you');
    expect(home(70, 160)).toBe('home');
    expect(home(88, 172)).toBe('you');
    expect(home(302, 104)).toBe('thing-a');
  });
  it('does not find what lies behind the viewer', () => {
    expect(tapped({ x: 10, y: 10 }, { anchors: new Map([['home', { x: 10, y: 10, ahead: false }]]), figures: [] })).toBeNull();
  });
});
