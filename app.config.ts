import type { ConfigContext, ExpoConfig } from 'expo/config';
import { withEntitlementsPlist, type ConfigPlugin } from 'expo/config-plugins';

const withoutAppleSignIn: ConfigPlugin = (config) =>
  withEntitlementsPlist(config, (c) => {
    delete c.modResults['com.apple.developer.applesignin'];
    return c;
  });

/**
 * app.json 위에 환경변수로 정해지는 설정만 덧붙임.
 * Google 로그인 iOS URL scheme = iOS 클라이언트 ID 를 뒤집은 값
 *   1234-abc.apps.googleusercontent.com → com.googleusercontent.apps.1234-abc
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const plugins = [...(config.plugins ?? [])];

  if (iosClientId) {
    const iosUrlScheme = `com.googleusercontent.apps.${iosClientId.replace(/\.apps\.googleusercontent\.com$/, '')}`;
    plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme }]);
  } else {
    console.warn('EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID 가 없어 Google 로그인 iOS 설정을 건너뜁니다.');
  }

  // 무료 Apple 개발자 계정(개인 팀)은 Sign in with Apple 권한을 못 씀.
  // expo-apple-authentication 플러그인이 자동으로 넣는 권한을 빼고 내 iPhone 에 설치할 때:
  //   DISABLE_APPLE_SIGN_IN=1 npx expo prebuild -p ios --clean
  // (앱 안의 Apple 로그인 버튼은 authProviders.ts 의 APPLE_SIGN_IN_ENABLED=false 로 이미 숨겨져 있음)
  const result: ExpoConfig = {
    ...config,
    name: config.name ?? 'Book Movie Log',
    slug: config.slug ?? 'book-movie-log',
    plugins,
  };
  return process.env.DISABLE_APPLE_SIGN_IN === '1' ? withoutAppleSignIn(result) : result;
};
