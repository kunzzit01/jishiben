// GoogleWebButton.web.tsx —— Web 端 Google 登录按钮（Google Identity Services）。
// Web 上拿 ID Token 的可靠方式只有 GIS 官方按钮：点击由 Google 的 iframe 接管，
// 成功后回调里给出 credential（即 ID Token），再交给自家 /api/auth/google，与原生端同一后端接口。
// 前提：Google Cloud Console 里该 Web Client ID 的「已获授权的 JavaScript 来源」包含当前站点。
import React, { useEffect, useRef, useState } from 'react';
import { i18n } from '../i18n';

const GIS_SRC = 'https://accounts.google.com/gsi/client';

type GisCredentialResponse = { credential?: string };
type GisButtonOptions = {
  type?: 'standard' | 'icon';
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  shape?: 'rectangular' | 'pill' | 'circle' | 'square';
  logo_alignment?: 'left' | 'center';
  width?: number;
  locale?: string;
};
type GisId = {
  initialize: (cfg: {
    client_id: string;
    callback: (r: GisCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_button?: boolean;
  }) => void;
  renderButton: (el: HTMLElement, opts: GisButtonOptions) => void;
  disableAutoSelect: () => void;
};
type GoogleGlobal = { accounts: { id: GisId } };

function gis(): GisId | null {
  const g = (window as unknown as { google?: GoogleGlobal }).google;
  return g?.accounts?.id ?? null;
}

let loadPromise: Promise<GisId> | null = null;

/** 只加载一次 GIS 脚本；失败后允许下次重试 */
function loadGis(): Promise<GisId> {
  const ready = gis();
  if (ready) return Promise.resolve(ready);
  if (loadPromise) return loadPromise;
  loadPromise = new Promise<GisId>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      const id = gis();
      if (id) resolve(id);
      else reject(new Error('gis-missing'));
    };
    script.onerror = () => reject(new Error('gis-load-failed'));
    document.head.appendChild(script);
  }).catch((e) => {
    loadPromise = null;
    throw e;
  });
  return loadPromise;
}

/** 当前回调：initialize 全局只调一次，组件重挂载时只替换这里的回调 */
let currentOnCredential: ((idToken: string) => void) | null = null;
let initializedFor: string | null = null;

export const GOOGLE_WEB_CLIENT_ID = (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '').trim();
export const GOOGLE_WEB_BUTTON_SUPPORTED = GOOGLE_WEB_CLIENT_ID.length > 0;

/** 退出登录时调用：避免下次自动选中上一个 Google 账号 */
export function disableGoogleWebAutoSelect(): void {
  gis()?.disableAutoSelect();
}

type Props = {
  onCredential: (idToken: string) => void;
  /** 注册页显示「使用 Google 注册」，登录页显示「使用 Google 继续」 */
  intent: 'login' | 'signup';
  disabled?: boolean;
  /** 加载失败时回调（例如网络拦截了 accounts.google.com） */
  onLoadError?: (reason: string) => void;
};

export default function GoogleWebButton({ onCredential, intent, disabled, onLoadError }: Props) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  const [failed, setFailed] = useState(false);

  currentOnCredential = onCredential;

  // 按容器宽度渲染（GIS 按钮宽度上限 400px）
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setWidth(Math.round(el.getBoundingClientRect().width));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!GOOGLE_WEB_BUTTON_SUPPORTED || width <= 0) return;
    let cancelled = false;
    loadGis()
      .then((id) => {
        if (cancelled || !hostRef.current) return;
        if (initializedFor !== GOOGLE_WEB_CLIENT_ID) {
          id.initialize({
            client_id: GOOGLE_WEB_CLIENT_ID,
            callback: (r) => {
              if (r.credential) currentOnCredential?.(r.credential);
            },
            auto_select: false,
            cancel_on_tap_outside: true,
            // 不用 FedCM：部分浏览器/内嵌 WebView 下 FedCM 会静默失败（NetworkError），点了没反应；
            // 传统弹窗模式兼容面更广，出错时也会在弹窗里直接显示原因（如 origin_mismatch）。
            use_fedcm_for_button: false,
          });
          initializedFor = GOOGLE_WEB_CLIENT_ID;
        }
        hostRef.current.innerHTML = '';
        id.renderButton(hostRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: intent === 'signup' ? 'signup_with' : 'continue_with',
          logo_alignment: 'center',
          width: Math.max(200, Math.min(400, width)),
          locale: i18n.locale === 'zh' ? 'zh_CN' : 'en',
        });
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setFailed(true);
        onLoadError?.(e.message);
      });
    return () => {
      cancelled = true;
    };
    // i18n.locale 变化时随 intent/width 之外的重渲染一起生效
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, intent, i18n.locale]);

  if (!GOOGLE_WEB_BUTTON_SUPPORTED || failed) return null;

  return (
    <div
      ref={wrapRef}
      style={{
        width: '100%',
        minHeight: 44,
        display: 'flex',
        justifyContent: 'center',
        // 登录请求进行中：挡住重复点击
        pointerEvents: disabled ? 'none' : 'auto',
        opacity: disabled ? 0.6 : 1,
      }}
      data-testid="auth-google-web"
    >
      <div ref={hostRef} />
    </div>
  );
}
