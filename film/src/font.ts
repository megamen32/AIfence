import {useEffect, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';

/**
 * Inter Tight (variable 100-900) from public/fonts. Same family @remotion/google-fonts
 * serves, bundled locally so rendering works offline / behind TLS-intercepting proxies.
 */
let promise: Promise<void> | null = null;
export const fontReady = (): Promise<void> => {
  if (!promise) {
    const face = new FontFace('Inter Tight', `url(${staticFile('fonts/InterTight-var.woff2')}) format("woff2")`, {
      weight: '100 900',
      style: 'normal',
    });
    promise = face
      .load()
      .then(() => {
        (document.fonts as any).add(face);
      })
      .catch(() => undefined);
  }
  return promise;
};

export const loadInterTight = () => {
  const h = delayRender('font Inter Tight');
  fontReady().then(() => continueRender(h));
};

/** True once the font is available (use before baking canvas text). */
export const useFontReady = () => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const h = delayRender('font ready');
    fontReady().then(() => {
      setReady(true);
      continueRender(h);
    });
  }, []);
  return ready;
};
