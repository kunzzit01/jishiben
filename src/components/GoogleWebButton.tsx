// GoogleWebButton.tsx —— 非 Web 平台的占位：原生端用 AuthScreen 里自绘的 Google 按钮 + 原生 SDK。
// Web 实现见 GoogleWebButton.web.tsx（Metro 在 web 上优先解析 .web.tsx）。

export const GOOGLE_WEB_CLIENT_ID = '';
export const GOOGLE_WEB_BUTTON_SUPPORTED = false;

export function disableGoogleWebAutoSelect(): void {
  /* no-op */
}

type Props = {
  onCredential: (idToken: string) => void;
  intent: 'login' | 'signup';
  disabled?: boolean;
  onLoadError?: (reason: string) => void;
};

export default function GoogleWebButton(_props: Props) {
  return null;
}
