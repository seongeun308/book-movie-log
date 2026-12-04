import { Redirect } from 'expo-router';

/**
 * 카카오 OAuth 리다이렉트(bookmovielog://auth/callback)가 라우터로 들어온 경우의 빈 화면.
 * iOS 는 인앱 브라우저가 주소를 가로채 여기까지 오지 않고, 세션 교환은 repositories/authProviders 에서 함.
 */
export default function AuthCallback() {
  return <Redirect href="/" />;
}
