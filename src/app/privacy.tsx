import { PRIVACY_POLICY } from '@/features/legal/documents/privacy';
import { LegalDocScreen } from '@/features/legal/LegalDocScreen';

/** 개인정보 처리방침 — 로그인 없이 열리는 공개 라우트 (스토어 등록용 웹 URL /privacy) */
export default function PrivacyRoute() {
  return <LegalDocScreen doc={PRIVACY_POLICY} kind="privacy" />;
}
