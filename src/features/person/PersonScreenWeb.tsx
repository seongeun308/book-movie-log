import { useIsWideWeb } from '@/lib/responsive';

import { PersonDetailWeb } from './PersonDetailWeb';
import { PersonApp, PersonFrame } from './PersonScreen';
import { usePersonModel } from './usePersonModel';

/** 웹 — 넓으면 W21, 좁으면 앱과 같은 28 배치 */
export function PersonScreenWeb() {
  const model = usePersonModel();
  const wide = useIsWideWeb();
  return (
    <PersonFrame model={model}>
      {wide ? <PersonDetailWeb model={model} /> : <PersonApp model={model} />}
    </PersonFrame>
  );
}
