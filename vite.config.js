import { defineConfig } from 'vite';

function portalSdkPlugin(mode) {
  const tagsByMode = {
    crazygames: [
      {
        tag: 'script',
        attrs: { src: 'https://sdk.crazygames.com/crazygames-sdk-v3.js' },
        injectTo: 'head',
      },
    ],
    poki: [
      {
        tag: 'script',
        attrs: { src: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js' },
        injectTo: 'head',
      },
    ],
    gd: [
      {
        tag: 'script',
        children:
          'window.GD_OPTIONS={gameId:"REPLACE_WITH_GD_GAME_ID",onEvent:function(e){window.__GD_EVENT_HOOK__&&window.__GD_EVENT_HOOK__(e&&e.name);}};',
        injectTo: 'head',
      },
      {
        tag: 'script',
        attrs: { src: 'https://html5.api.gamedistribution.com/main.min.js' },
        injectTo: 'head',
      },
    ],
    gamepix: [
      {
        tag: 'script',
        attrs: { src: 'https://integration.gamepix.com/sdk/v3/gamepix.sdk.js' },
        injectTo: 'head',
      },
    ],
    gamemonetize: [
      {
        tag: 'script',
        children:
          'window.SDK_OPTIONS={gameId:"REPLACE_WITH_GM_GAME_ID",onEvent:function(a){window.__GM_EVENT_HOOK__&&window.__GM_EVENT_HOOK__(a&&a.name);}};',
        injectTo: 'head',
      },
      {
        tag: 'script',
        attrs: { src: 'https://api.gamemonetize.com/sdk.js' },
        injectTo: 'head',
      },
    ],
  };

  const tags = tagsByMode[mode] || [];
  return {
    name: 'portal-sdk-injector',
    transformIndexHtml(html) {
      if (tags.length === 0) return html;
      return { html, tags };
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [portalSdkPlugin(mode)],
  build: {
    outDir: mode && mode !== 'production' && mode !== 'development' ? `dist-${mode}` : 'dist',
    assetsInlineLimit: 4096,
    target: 'es2020',
    minify: 'esbuild',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 8000,
    strictPort: false,
  },
}));
