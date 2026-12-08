# delete-account — 계정 삭제 · 로그인 연동 해지

앱 18 · 웹 W8 의 계정 삭제. 호출한 사용자 본인만 지움(요청 JWT 로 확인).

순서: **로그인 연동 해지** → Storage `covers/{user_id}/` 사진 삭제 → `auth.admin.deleteUser` (기록은 on delete cascade).

| 로그인 | 해지 방법                                                                                                                                                                                                                                                                                     | 필요한 값                                                                  |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Apple  | iOS 앱이 마지막 확인 뒤 Apple 재인증 → 받은 `authorizationCode`(5분 · 1회용)를 넘김 → 함수가 `https://appleid.apple.com/auth/token` 으로 교환해 refresh token 을 받고 `https://appleid.apple.com/auth/revoke` 로 해지. 재인증한 Apple ID 가 이 계정과 다르면 지우기 전에 400 `apple_mismatch` | `APPLE_TEAM_ID` · `APPLE_KEY_ID` · `APPLE_PRIVATE_KEY` · `APPLE_CLIENT_ID` |
| 카카오 | `POST https://kapi.kakao.com/v1/user/unlink` — `Authorization: KakaoAK {어드민 키}`, `target_id_type=user_id`, `target_id={회원번호}`(auth.identities 의 kakao id). `-101`(이미 끊김)은 성공                                                                                                  | `KAKAO_ADMIN_KEY`                                                          |
| Google | 하지 않음 — 해지 의무 없음, 서버가 Google 토큰을 보관하지 않음(앱이 ID 토큰으로 로그인)                                                                                                                                                                                                       | —                                                                          |

근거: App Store 심사 지침 5.1.1(v) · Apple "Offering account deletion in your app"(Sign in with Apple 앱은 REST API 로 토큰을 해지),
Apple 문서 "Generate and validate tokens" · "Revoke tokens" · "Creating a client secret",
카카오 로그인 문서 "회원 탈퇴"(탈퇴 과정에 연결 해제 요청을 반드시 포함) · REST API "연결 해제".

## 실패 정책

해지가 실패해도 **계정 · 데이터 삭제는 진행**한다. 사용자의 삭제 요청이 우선이고, 외부 서비스 장애 때문에
개인정보를 남겨 두는 쪽이 더 나쁘다. 결과는 함수 로그(`unlink apple: failed` 등 — 사용자 id · 토큰은 남기지 않음)와
응답 `unlink` 에 남는다. 사용자는 Apple ID 설정의 'Apple로 로그인' · 카카오 '연결된 서비스 관리'에서 직접 끊을 수 있다.

| 응답 `unlink.<provider>` | 뜻                                                                    |
| ------------------------ | --------------------------------------------------------------------- |
| `revoked`                | 해지함 (이미 끊긴 것 포함)                                            |
| `skipped_no_secret`      | 비밀값 미등록 (로컬 · 등록 전)                                        |
| `skipped_no_code`        | Apple 재인증 코드 없음 — 웹 · Android 에서 삭제했거나 재인증이 실패함 |
| `failed`                 | Apple · 카카오가 거절하거나 시간 초과                                 |

웹(W8)은 Apple 재인증을 하지 않는다: 웹 Apple 로그인은 Supabase OAuth 리다이렉트라 앱이 Apple 코드를 받지 못하고,
지금은 꺼져 있다(`authProviders.web.ts` `WEB_APPLE_ENABLED`). 켤 때 Sign in with Apple JS 로 재인증해 코드를 넘기려면
Services ID 를 `client_id` 로 쓰고 `redirect_uri` 도 보내야 하므로 이 함수에 웹용 client id 를 따로 받게 고칠 것.

## 원격에 켜기 (직접)

비밀값은 터미널에서만 다루고 대화창 · 저장소에 붙이지 않는다.

### Apple (Apple 로그인을 켤 때 — 유료 Apple Developer Program 필요)

1. developer.apple.com → Certificates, Identifiers & Profiles → **Keys** → `+`
2. 이름을 정하고 **Sign in with Apple** 을 체크 → Configure 에서 Primary App ID 로 `dev.bookmovielog.app` 선택 → Continue → Register
3. **Download** 로 `AuthKey_<KEY_ID>.p8` 를 받음 (한 번만 받을 수 있음 — 안전한 곳에 보관). 화면의 **Key ID**(10자)를 적어 둠
4. **Team ID**(10자): Membership details 또는 화면 오른쪽 위 팀 이름 아래
5. 등록

   ```bash
   npx supabase secrets set APPLE_TEAM_ID=<Team ID> APPLE_KEY_ID=<Key ID> APPLE_CLIENT_ID=dev.bookmovielog.app
   ```

   ```bash
   npx supabase secrets set APPLE_PRIVATE_KEY="$(cat AuthKey_<KEY_ID>.p8)"
   ```

   `APPLE_CLIENT_ID` 는 iOS 번들 ID — 네이티브 로그인의 `aud` 와 같아야 code 교환이 됨.
   같은 키를 Supabase Apple provider 의 Secret Key 생성에도 쓸 수 있음.

한국 소재 개발자는 새 Services ID 를 등록할 때 서버 간 알림(server-to-server notification) 엔드포인트를 넣어야 한다
(Apple "Offering account deletion" FAQ). 웹 Apple 로그인을 켤 때 함께 준비할 것 — 이 함수에는 없음.

### 카카오

1. developers.kakao.com → 내 애플리케이션 → 이 앱 → **앱 설정 › 앱 키**(또는 플랫폼 키)에서 **어드민 키** 확인
   (모든 권한을 가진 키 — 서버에만 둘 것)
2. 등록

   ```bash
   npx supabase secrets set KAKAO_ADMIN_KEY=<어드민 키>
   ```

### 배포

```bash
npx supabase functions deploy delete-account
```

## 로컬 확인

```bash
npx supabase functions serve delete-account
```

비밀값이 없으면 `unlink` 가 `skipped_no_secret` 이고 삭제는 진행된다. 해지 요청 모양 · 결과 처리 테스트는
`scripts/delete-account-unlink.test.mjs`(`npm test`).
