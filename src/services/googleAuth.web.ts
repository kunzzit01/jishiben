// googleAuth.web.ts —— Web 端 Google 登录。
// Web 上 ID Token 只能由 Google 官方按钮（GIS）在点击后回调给出，见 components/GoogleWebButton.web.tsx；
// 拿到后经 AuthContext.signInWithGoogle(intent, idToken) 走同一个 /api/auth/google。
// 因此这里的 getGoogleIdToken 不会被 Web 登录页调用，只作兜底。
import { GOOGLE_WEB_BUTTON_SUPPORTED, disableGoogleWebAutoSelect } from '../components/GoogleWebButton';

export type GoogleIdTokenResult =
  | { kind: 'ok'; idToken: string }
  | { kind: 'cancelled' }
  | { kind: 'error'; reason: string };

export async function getGoogleIdToken(): Promise<GoogleIdTokenResult> {
  return { kind: 'error', reason: 'use-google-web-button' };
}

export const GOOGLE_SIGN_IN_SUPPORTED = GOOGLE_WEB_BUTTON_SUPPORTED;

/** 退出登录：关掉 GIS 自动选中，下次登录重新选账号 */
export async function signOutGoogle(): Promise<void> {
  disableGoogleWebAutoSelect();
}
