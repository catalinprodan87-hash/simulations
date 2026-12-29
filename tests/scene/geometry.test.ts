import { building, ground, laneMarks } from '../../src/scene/geometry';
import { layOut, readTown } from '../../src/scene/plan';
import { stopModel, makePaints } from '../../src/scene/objects';
import { PLACE_IDS } from '../../src/life/numbers';
import { thePlace } from './helpers';

describe('shapes of the town', () => {
  it.each(PLACE_IDS)('%s has ground, water, lanes and walls without a broken corner', (id) => {
    const place = thePlace(id);
    const whole = (g: ReturnType<typeof ground>) => [...g.getAttribute('position').array].every(Number.isFinite);
    expect(whole(ground(place.parks))).toBe(true);
    expect(whole(ground(place.water))).toBe(true);
    expect(whole(laneMarks(place.roads))).toBe(true);
    for (const h of Object.values(place.homes)) expect(whole(building(place.buildings[h].ring, place.buildings[h].height, 1).walls)).toBe(true);
    expect(layOut(readTown(place), 'start', []).things.size).toBe(0);
  });
  it('a place without water has an empty shape, not an error', () => {
    expect(ground([]).getAttribute('position').count).toBe(0);
  });
  it('a tram stop looks different from a metro station', () => {
    const [metro, tram] = (['metro', 'tram'] as const).map((k) => stopModel(k, makePaints()));
    expect(tram.children.length).toBeGreaterThan(8);
    expect(tram.children.length).not.toBe(metro.children.length);
  });
});
