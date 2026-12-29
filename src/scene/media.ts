import { useMedia } from '../ui/media';

/** The reader's dark mode: the map then shows the town after dark. */
export const useDark = () => useMedia('(prefers-color-scheme: dark)');
/** The reader asked for less motion: nothing moves by itself and changes are instant. */
export const useStill = () => useMedia('(prefers-reduced-motion: reduce)');
