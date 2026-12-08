import { useIsWideWeb } from '@/lib/responsive';

import { AuthorDetailWeb } from './AuthorDetailWeb';
import { AuthorApp, AuthorFrame } from './AuthorScreen';
import { useAuthorModel } from './useAuthorModel';

/** 웹 — 넓으면 W21, 좁으면 앱과 같은 28 배치 */
export function AuthorScreenWeb() {
  const model = useAuthorModel();
  const wide = useIsWideWeb();
  return (
    <AuthorFrame model={model}>
      {wide ? <AuthorDetailWeb model={model} /> : <AuthorApp model={model} />}
    </AuthorFrame>
  );
}
