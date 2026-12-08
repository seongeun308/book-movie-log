import { TERMS_OF_SERVICE } from '@/features/legal/documents/terms';
import { LegalDocScreen } from '@/features/legal/LegalDocScreen';

/** 이용약관 — 로그인 없이 열리는 공개 라우트 (스토어 등록용 웹 URL /terms) */
export default function TermsRoute() {
  return <LegalDocScreen doc={TERMS_OF_SERVICE} kind="terms" />;
}
