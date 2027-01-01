/* What a change costs in a few words, for a closed card. The full sentence, with its sources, is actionCosts. */
import { childBill, flatPrice, helpBill, moveNumbers, partnerWorks, usualRentNow } from './actions';
import { careHoursId } from './engine/money';
import { isMove, placeOf, type ActionId, type LifeNumberId } from './numbers';
import type { LifeContext, LifeView } from './types';
import { eur, percent, plain } from './words';

/** Reads on after "Costs:". Built from the numbers actionCosts uses. */
export function shortCosts(id: ActionId, view: LifeView, ctx: LifeContext): string {
  const n = (x: LifeNumberId) => ctx.numbers[x]?.mid ?? 0;
  const money = (x: LifeNumberId) => eur(n(x));
  const hours = (x: LifeNumberId, free = '') => `${plain(n(x))} ${free}${plain(n(x)) === '1' ? 'hour' : 'hours'} a week`;
  const job = view.work.status === 'working';
  const jobs = (where: 'here' | 'there') => (job ? `your job ${where}${partnerWorks(view) ? " and your partner's" : ''}` : partnerWorks(view) ? `your partner's job ${where}` : '');
  if (isMove(id)) {
    const m = moveNumbers(placeOf(id), view, ctx);
    return m.what === 'rent' ? `${eur(m.oneOff)}, then ${eur(m.there)} a month in rent` : `about ${eur(m.oneOff)} to sell and buy`;
  }
  switch (id) {
    case 'course': return `${money('act.course.cost')}, ${hours('act.course.hours')} for a year`;
    case 'switch': {
      const pay = n('act.switch.pay');
      return `${pay < 0 ? `${percent(pay)} less pay, ` : 'a new job, '}less secure the first year`;
    }
    case 'raise': return 'less secure at first';
    case 'fourday': return `about ${eur(view.work.pay / 5)} of pay a month`;
    case 'remote': return 'less contact with people at work';
    case 'buy': {
      const price = flatPrice(view, ctx);
      const fees = (price * n('home.buyFees')) / 100;
      return view.money.savings >= price + fees
        ? `about ${eur(price + fees)} of your savings`
        : `your savings, ${eur((price * n('loan.deposit')) / 100 + fees)} or more, and a loan`;
    }
    case 'sell': return `${percent(n('home.sellFees'))} of the price, then rent every month`;
    case 'smaller': return `${money('act.smaller.cost')} and less space`;
    case 'moveOut': return `${money('act.smaller.cost')}, then ${eur(usualRentNow(view, ctx))} a month plus basic costs`;
    case 'insulate': return `${money('act.insulate.cost')}, paid once`;
    case 'child': {
      const { small, same } = childBill(ctx);
      return `${small} a month${same ? '' : ' at first'}, and hours of care`;
    }
    case 'marry': if (view.wedding === 'townHall') return `${money('wedding.townHall')} for a small wedding at the town hall`;
      return n('wedding.cost') < 2.5 ? 'nothing in the middle, after what the guests give' : `${money('wedding.cost')}, paid once`;
    case 'separate': {
      const theirs = view.people.find((p) => p.role === 'partner')?.pay ?? 0;
      return `half of what you have together${theirs < 2.5 ? '' : `, and your partner's ${eur(theirs)} a month`}`;
    }
    case 'together': return hours('act.together.hours', 'free ');
    case 'club': return hours('act.club.hours', 'free ');
    case 'sport': return hours('act.sport.hours', 'free ');
    case 'check': return money('act.check.cost');
    case 'save': return `living on about ${percent(n('act.save.cut'))} less`;
    case 'side': return `${money('act.side.cost')} and ${hours('act.side.hours')}`;
    case 'abroad': return `${money('act.abroad.cost')}${jobs('here') && `, ${jobs('here')}`}, ${view.home.tenure === 'parents' ? 'rent to pay' : 'higher costs'} there`;
    case 'back': return `${money('act.back.cost')}${jobs('there') && `${partnerWorks(view) && job ? ',' : ' and'} ${jobs('there')}`}`;
    case 'hobby': return `${money('act.hobby.cost')} and ${hours('act.hobby.hours', 'free ')}`;
    case 'care': {
      if (view.people.some((p) => p.needsHelp === 'you')) return 'no more hours';
      const id = careHoursId(job);
      return view.free < n(id) ? `about ${hours(id)}, with ${plain(view.free)} free now` : `about ${hours(id, 'free ')}`;
    }
    case 'payCare': {
      const { own, mid, high } = helpBill(view, ctx);
      return own === undefined ? `${eur(mid)} a month; 1 in 10 pays ${eur(high)} or more` : `about ${eur(own)} a month`;
    }
  }
}
