import { Fragment } from 'react';

/** Puts every word in its own mask so GSAP can raise the words one at a time. "\n" breaks the line. */
export function Words({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, li) => (
        <Fragment key={li}>
          {li > 0 && <br />}
          {line.split(' ').map((word, wi) => (
            <Fragment key={wi}>
              {wi > 0 && ' '}
              <span className="fpt-w"><span className="fpt-wi">{word}</span></span>
            </Fragment>
          ))}
        </Fragment>
      ))}
    </>
  );
}
