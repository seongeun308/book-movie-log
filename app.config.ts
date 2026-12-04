import type { ConfigContext, ExpoConfig } from 'expo/config';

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

  return {
    ...config,
    name: config.name ?? 'Book Movie Log',
    slug: config.slug ?? 'book-movie-log',
    plugins,
  };
};
