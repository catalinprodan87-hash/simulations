/* The colours of the model town. One family per future (by tone, as everywhere in the app; 0 is the grey of a drawn world) for day, and one for night:
   the app's dark mode shows the town after dark. Yellow is only ever "you". */
import type { LifeTone } from '../ui/tone';

export const YOU = '#ffb21a';
export const YOU_WALL = '#ffcf70';
export const INK = '#1a1844';

export type Look = {
  sky: string;
  ground: string;
  green: string;
  water: string;
  road: string;
  wall: string;
  roof: string;
  /** Windows without and with a light on. */
  pane: string;
  lamp: string;
  tree: string;
  /** Small things: figures, cars, posts. */
  figure: string;
  /** The strong colour of the future, for the city's objects, and its pale partner. */
  strong: string;
  pale: string;
  outline: string;
  sun: string;
  sunPower: number;
  shade: string;
  skyPower: number;
  /** How brightly lit windows shine. */
  glow: number;
};

type Pair = { day: Look; night: Look };
const day = { lamp: '#ffe3a3', outline: INK, sun: '#fff0db', sunPower: 2.3, skyPower: 1.75, glow: 0.3 };
const night = { lamp: '#ffd488', outline: '#ecebf7', sun: '#aab4ff', sunPower: 0.95, skyPower: 1.25, glow: 1.15 };

export const LOOKS: Record<LifeTone, Pair> = {
  0: {
    day: { ...day, sky: '#d9d8e2', ground: '#e9e8ec', green: '#cdd8cd', water: '#a6b4c6', road: '#ffffff', wall: '#f8f7f9', roof: '#cfccd8', pane: '#aeabbd', tree: '#869f8b', figure: '#757189', strong: '#5d5a6b', pale: '#b9b5c6', shade: '#c0becb' },
    night: { ...night, sky: '#1c1b2b', ground: '#302f41', green: '#33413d', water: '#263850', road: '#4c4a60', wall: '#64617c', roof: '#76728d', pane: '#413f56', tree: '#4a6757', figure: '#b0acc4', strong: '#918dac', pale: '#c0bcd4', shade: '#2c2a3d' },
  },
  1: {
    day: { ...day, sky: '#cfd3fb', ground: '#e4e4f7', green: '#c5d3dd', water: '#98a1ee', road: '#ffffff', wall: '#f5f5ff', roof: '#cbcdf0', pane: '#a9acd6', tree: '#7d9fa6', figure: '#6f72ad', strong: '#4246d8', pale: '#aeb1f3', shade: '#b9bbe6' },
    night: { ...night, sky: '#1b1a42', ground: '#2b2a5c', green: '#2a3a5e', water: '#1d2a72', road: '#45447f', wall: '#5a5a9a', roof: '#6a6ab0', pane: '#3a3970', tree: '#3f6272', figure: '#a3a6e0', strong: '#7276ff', pale: '#a9acff', shade: '#2a2960' },
  },
  2: {
    day: { ...day, sky: '#f5d3c5', ground: '#f3e1d9', green: '#dcd5b4', water: '#cfab9f', road: '#fffaf7', wall: '#fdf3ee', roof: '#e0b8a8', pane: '#c8a79d', tree: '#a5a069', figure: '#96665a', strong: '#c7401f', pale: '#eda68f', shade: '#dcb9ab' },
    night: { ...night, sky: '#2a1a33', ground: '#40293f', green: '#434034', water: '#38294f', road: '#66464f', wall: '#85606a', roof: '#9b6d6c', pane: '#533846', tree: '#6b6845', figure: '#d9a99b', strong: '#f0694a', pale: '#ffb09a', shade: '#3b2438' },
  },
  3: {
    day: { ...day, sky: '#c6ebe1', ground: '#ddefe8', green: '#b8dcc0', water: '#87cabb', road: '#ffffff', wall: '#f5fdfa', roof: '#aad4c8', pane: '#97bcb3', tree: '#57a077', figure: '#4c8577', strong: '#0d7f69', pale: '#85ccba', shade: '#a9d2c5' },
    night: { ...night, sky: '#12273a', ground: '#1f3f4c', green: '#1f4c48', water: '#17405c', road: '#386069', wall: '#4a7c80', roof: '#56928e', pane: '#2c5159', tree: '#2f7560', figure: '#8fd0c0', strong: '#17a88b', pale: '#7fdcc6', shade: '#1d3d4a' },
  },
};
