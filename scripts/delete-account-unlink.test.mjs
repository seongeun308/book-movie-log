// supabase/functions/delete-account/unlink.ts — Deno 없이 Node(WebCrypto · fetch 모의)로 확인.
// 실제 Apple · 카카오 호출은 비밀값이 있어야 해서 여기서는 요청 모양과 결과 처리만 봄.
import { describe, expect, it, vi } from 'vitest';

import {
  AppleMismatchError,
  appleClientSecret,
  appleConfig,
  providerUserId,
  revokeApple,
  safely,
  unlinkKakao,
} from '../supabase/functions/delete-account/unlink.ts';

async function testConfig() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ]);
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const b64 = Buffer.from(pkcs8).toString('base64');
  const privateKey = `-----BEGIN PRIVATE KEY-----\n${b64.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----`;
  return {
    config: { teamId: 'TEAM123456', keyId: 'KEY1234567', privateKey, clientId: 'app.example.ios' },
    publicKey: pair.publicKey,
  };
}

const b64urlDecode = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const fakeIdToken = (sub) => `x.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.y`;
const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('appleConfig', () => {
  it('넷 다 있어야 함 · 한 줄로 넣은 p8 의 \\n 을 줄바꿈으로', () => {
    const env = {
      APPLE_TEAM_ID: 't',
      APPLE_KEY_ID: 'k',
      APPLE_PRIVATE_KEY: 'a\\nb',
      APPLE_CLIENT_ID: 'c',
    };
    expect(appleConfig((n) => env[n])?.privateKey).toBe('a\nb');
    expect(appleConfig((n) => (n === 'APPLE_KEY_ID' ? undefined : env[n]))).toBeNull();
  });
});

describe('appleClientSecret', () => {
  it('ES256 JWT — Apple 문서의 header · claims, 서명 검증됨', async () => {
    const { config, publicKey } = await testConfig();
    const now = new Date('2026-12-09T00:00:00Z');
    const jwt = await appleClientSecret(config, now);
    const [h, p, sig] = jwt.split('.');
    expect(JSON.parse(b64urlDecode(h))).toEqual({ alg: 'ES256', kid: 'KEY1234567' });
    const iat = now.getTime() / 1000;
    expect(JSON.parse(b64urlDecode(p))).toEqual({
      iss: 'TEAM123456',
      iat,
      exp: iat + 300,
      aud: 'https://appleid.apple.com',
      sub: 'app.example.ios',
    });
    const ok = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      b64urlDecode(sig),
      new TextEncoder().encode(`${h}.${p}`),
    );
    expect(ok).toBe(true);
  });
});

describe('revokeApple', () => {
  it('code → refresh_token 교환 뒤 revoke', async () => {
    const { config } = await testConfig();
    const calls = [];
    const doFetch = vi.fn(async (url, init) => {
      calls.push({ url, body: new URLSearchParams(init.body.toString()) });
      if (url.endsWith('/auth/token')) {
        return jsonResponse({
          refresh_token: 'r-token',
          access_token: 'a',
          id_token: fakeIdToken('apple-sub'),
        });
      }
      return new Response(null, { status: 200 });
    });
    expect(await revokeApple('the-code', 'apple-sub', config, doFetch)).toBe('revoked');
    expect(calls.map((c) => c.url)).toEqual([
      'https://appleid.apple.com/auth/token',
      'https://appleid.apple.com/auth/revoke',
    ]);
    expect(Object.fromEntries(calls[0].body)).toMatchObject({
      client_id: 'app.example.ios',
      code: 'the-code',
      grant_type: 'authorization_code',
    });
    expect(calls[0].body.has('redirect_uri')).toBe(false);
    expect(Object.fromEntries(calls[1].body)).toMatchObject({
      client_id: 'app.example.ios',
      token: 'r-token',
      token_type_hint: 'refresh_token',
    });
    expect(calls[1].body.get('client_secret')?.split('.')).toHaveLength(3);
  });

  it('다른 Apple ID 로 재인증하면 revoke 하지 않고 AppleMismatchError', async () => {
    const { config } = await testConfig();
    const doFetch = vi.fn(async () =>
      jsonResponse({ refresh_token: 'r', id_token: fakeIdToken('someone-else') }),
    );
    await expect(revokeApple('c', 'apple-sub', config, doFetch)).rejects.toBeInstanceOf(
      AppleMismatchError,
    );
    expect(doFetch).toHaveBeenCalledTimes(1);
  });

  it('교환 실패(만료된 code 등)는 failed', async () => {
    const { config } = await testConfig();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const doFetch = vi.fn(async () => jsonResponse({ error: 'invalid_grant' }, 400));
    expect(await revokeApple('c', 'apple-sub', config, doFetch)).toBe('failed');
  });
});

describe('unlinkKakao', () => {
  it('어드민 키 · target_id_type=user_id · target_id', async () => {
    let seen;
    const doFetch = vi.fn(async (url, init) => {
      seen = {
        url,
        headers: init.headers,
        body: Object.fromEntries(new URLSearchParams(init.body.toString())),
      };
      return jsonResponse({ id: 123 });
    });
    expect(await unlinkKakao('123', 'admin-key', doFetch)).toBe('revoked');
    expect(seen.url).toBe('https://kapi.kakao.com/v1/user/unlink');
    expect(seen.headers.Authorization).toBe('KakaoAK admin-key');
    expect(seen.body).toEqual({ target_id_type: 'user_id', target_id: '123' });
  });

  it('-101(이미 끊김)은 성공 · 그 밖은 failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(
      await unlinkKakao('1', 'k', async () => jsonResponse({ code: -101, msg: 'x' }, 400)),
    ).toBe('revoked');
    expect(
      await unlinkKakao('1', 'k', async () => jsonResponse({ code: -401, msg: 'x' }, 401)),
    ).toBe('failed');
    expect(await unlinkKakao('not-number', 'k', vi.fn())).toBe('failed');
  });
});

describe('providerUserId · safely', () => {
  it('identity_data.provider_id → sub → id 순', () => {
    expect(
      providerUserId(
        [{ provider: 'kakao', id: 'x', identity_data: { provider_id: '42' } }],
        'kakao',
      ),
    ).toBe('42');
    expect(providerUserId([{ provider: 'apple', id: 'abc', identity_data: {} }], 'apple')).toBe(
      'abc',
    );
    expect(providerUserId([{ provider: 'google', id: 'g' }], 'apple')).toBeNull();
  });

  it('예외는 failed 로 삼키고(삭제 진행) AppleMismatchError 만 위로', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(
      await safely('kakao', async () => {
        throw new Error('timeout');
      }),
    ).toBe('failed');
    await expect(
      safely('apple', async () => {
        throw new AppleMismatchError();
      }),
    ).rejects.toBeInstanceOf(AppleMismatchError);
  });
});
