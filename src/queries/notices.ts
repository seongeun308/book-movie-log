import { useEffect, useState } from 'react';

import { isNoticeSeen, markNoticeSeen, type NoticeId } from '@/repositories/notices';

/** 첫 사용 안내 (§12 #11 내보내기 저작권 안내 등) — 아직 안 봤으면 visible. 읽는 동안은 숨김 */
export function useOnceNotice(id: NoticeId) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let alive = true;
    void isNoticeSeen(id).then((seen) => {
      if (alive) setVisible(!seen);
    });
    return () => {
      alive = false;
    };
  }, [id]);
  const dismiss = () => {
    setVisible(false);
    void markNoticeSeen(id);
  };
  return { visible, dismiss };
}
