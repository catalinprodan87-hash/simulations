import { useState } from 'react';
import { loadLife } from '../data/load';
import type { LifeData, SimulationData } from '../data/schema';
import { CHANCES, FACTORS } from '../life/factors';
import { LifeNumberRow } from './LifeNumberRow';
import './LifeNumbers.css';

/** Readable headings for the first part of a number's id. */
const GROUPS: Record<string, string> = {
  pay: 'Pay',
  exposure: 'Work that AI and machines could take over',
  jobLoss: 'Losing a job',
  jobFind: 'Finding a job',
  student: 'Studying',
  retire: 'Retiring',
  cost: 'Living costs',
  bill: 'What living costs are spent on',
  plan: 'A plan for saving',
  savings: 'Savings',
  rent: 'Rent',
  price: 'Price of a flat',
  commute: 'Trip to work',
  home: 'Buying and selling a home',
  loan: 'Home loans',
  illness: 'Long-lasting illness',
  death: 'Deaths',
  parents: "Parents' ages",
  separation: 'Separation',
  conceive: 'Having a child',
  child: 'Time and pay with children',
  partner: "A partner's age",
  grown: 'Grown children',
  help: 'Parents who need daily help',
  time: 'Time in a week',
  family: 'Closeness to family',
  friends: 'Closeness to friends',
  learning: 'Learning',
  safety: 'Feeling safe',
  level: 'How closeness and learning fade',
  little: 'What counts as a change',
  ends: 'How fast things between people change',
  moment: 'How often things happen between people',
  answer: 'What your answers take',
  wedding: 'A wedding',
  spare: 'Money for more than the basics',
  ordinary: 'What people ordinarily do in a year',
  act: 'What your own choices cost and change',
  share: 'How many people are in each group',
  odds: 'How much likelier things are in each group',
  couple: 'How alike couples are',
  support: 'Help from family and friends',
  world: 'The world drawn for a life',
};

type Entry = LifeData['numbers'][number];

function grouped(numbers: Entry[]): [string, Entry[]][] {
  const groups = new Map<string, Entry[]>();
  for (const n of numbers) {
    const key = n.id.split('.')[0];
    groups.set(key, [...(groups.get(key) ?? []), n]);
  }
  // The order of the headings above, which is the order of the numbers' own list.
  const order = Object.keys(GROUPS);
  return [...groups].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
}

/** The long lists are split by the second part of the id: the factor of a share, the chance of an odds number. */
const PARTS: Record<string, (key: string) => string> = {
  share: (factor) => FACTORS[factor as keyof typeof FACTORS].what,
  odds: (chance) => {
    const { what } = CHANCES[chance as keyof typeof CHANCES];
    return what[0].toUpperCase() + what.slice(1);
  },
};

function Rows({ data, list }: { data: SimulationData; list: Entry[] }) {
  return (
    <ul className="lifenum__list" role="list">
      {list.map((n) => (
        <LifeNumberRow key={n.id} data={data} n={n} />
      ))}
    </ul>
  );
}

/** One group: a long one of shares or odds under headings of its own, in the order of the list. */
function Group({ data, name, list }: { data: SimulationData; name: string; list: Entry[] }) {
  const heading = PARTS[name];
  if (!heading) return <Rows data={data} list={list} />;
  const parts = new Map<string, Entry[]>();
  for (const n of list) {
    const part = n.id.split('.')[1];
    parts.set(part, [...(parts.get(part) ?? []), n]);
  }
  return (
    <>
      {[...parts].map(([part, of]) => (
        <div key={part}>
          <h4 className="lifenum__part">{heading(part)}</h4>
          <Rows data={data} list={of} />
        </div>
      ))}
    </>
  );
}

/** Every personal number behind a calculated life; the file is fetched only when the reader opens the list. */
export function LifeNumbers({ id, data }: { id: string; data: SimulationData }) {
  const [open, setOpen] = useState(false);
  const [life, setLife] = useState<LifeData>();
  const [failed, setFailed] = useState(false);

  const toggle = () => {
    setOpen(!open);
    if (open || life) return;
    setFailed(false);
    loadLife(id).then(
      (bundle) => setLife(bundle.life),
      () => setFailed(true),
    );
  };

  return (
    <>
      <button type="button" className="lifenum__btn" aria-expanded={open} aria-controls="life-numbers" onClick={toggle}>
        Show the numbers behind a life
      </button>
      <div id="life-numbers" hidden={!open}>
        {!life && !failed && <p className="explore__status">Loading the numbers…</p>}
        {failed && <p role="alert">The numbers are not available right now.</p>}
        {life &&
          grouped(life.numbers).map(([key, list]) => (
            <details key={key} className="lifenum__group">
              <summary>
                {GROUPS[key] ?? key} ({list.length})
              </summary>
              <Group data={data} name={key} list={list} />
            </details>
          ))}
      </div>
    </>
  );
}
