import { ageIn } from '../data/query';
import { YEARS } from '../data/schema';
import type { Character, Year } from '../data/schema';
import { LEVEL_NAMES } from './labels';

export function CharacterCard({ character, year }: { character: Character; year: Year }) {
  const { profile } = character;
  const age = ageIn(character, year);
  return (
    <div className="card">
      <p className="card__meta">
        Age {age} in {year} · {LEVEL_NAMES[character.level]}
      </p>
      <dl className="card__profile">
        <dt>Job</dt>
        <dd>{profile.job}</dd>
        <dt>Family</dt>
        <dd>{profile.family}</dd>
      </dl>
      <p>{profile.bio}</p>
      <h4 className="card__sub">Life, year by year</h4>
      <ol className="life">
        {YEARS.map((y) => (
          <li key={y} className={y === year ? 'life__item life__item--now' : 'life__item'} aria-current={y === year ? 'true' : undefined}>
            <span className="life__year">{y}</span>
            <span>{character.years[String(y)] ?? '—'}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
