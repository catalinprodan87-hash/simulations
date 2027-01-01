/* A Romanian help line beside something it fits: who answers, the number to tap, and when. Quiet, and never instead of anything else. */
import { HELP } from '../../life/help';
import type { HelpId } from '../../life/moments';
import { Told } from './ReadAloud';
import './TurningPoint.css';

/** As read aloud says it, and as it stands below. */
export const helpLines = (id: HelpId | undefined): string[] => (id ? [HELP[id].what, `${HELP[id].name}: ${HELP[id].number}.`, `${HELP[id].hours}.`] : []);

export function HelpLine({ id, speaking }: { id: HelpId; speaking?: number }) {
  const { name, number } = HELP[id];
  const [what, , hours] = helpLines(id);
  const at = (i: number) => (speaking === undefined ? undefined : speaking - i);
  return (
    <div className="helpline">
      <p><Told text={what} speaking={at(0)} /></p>
      <a className="helpline__call" href={`tel:${number.replace(/ /g, '')}`}>
        <Told text={`${name}: ${number}.`} speaking={at(1)} />
      </a>
      <p><Told text={hours} speaking={at(2)} /></p>
    </div>
  );
}
