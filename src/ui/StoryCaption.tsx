import { Fragment } from 'react';
import { splitSentences } from './narration';

/**
 * A scene's caption, one element per sentence, so read aloud can light the one being spoken (`speaking`, its index).
 * The look is the only thing that changes: the text a screen reader gets is the same with and without it.
 */
export function StoryCaption({ text, speaking }: { text: string; speaking?: number }) {
  return splitSentences(text).map((sentence, i) => {
    const look = speaking === undefined || i > speaking ? '' : i === speaking ? ' sentence--lit' : ' sentence--past';
    return (
      // The text is in the key so a new scene gets new elements: the old scene's light must not fade out on its words.
      <Fragment key={`${i} ${sentence}`}>
        {i > 0 && ' '}
        <span className={`sentence${look}`}>{sentence}</span>
      </Fragment>
    );
  });
}
