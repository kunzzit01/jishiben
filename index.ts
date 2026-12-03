import { registerRootComponent } from 'expo';

import App from './App';

// Web：跨站请求不带 Referer。Google 头像（lh3.googleusercontent.com）收到 localhost 等来源的 Referer
// 会拒绝返回图片，导致 Google 登录后头像显示不出来；同站请求（/api）照常带 Referer。
// 原生端没有 document，这段不执行。
if (typeof document !== 'undefined' && !document.querySelector('meta[name="referrer"]')) {
  const meta = document.createElement('meta');
  meta.name = 'referrer';
  meta.content = 'same-origin';
  document.head.appendChild(meta);
}

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
