//- vite.config.js
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { cp, mkdir, readdir, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig(({ command, mode, isPreview }) => {
  const env = loadEnv(mode, __dirname, '')
  const isDevServer = command === 'serve' && !isPreview
  const projectEnvPath = path.join(__dirname, '.env')
  if (isDevServer && !existsSync(projectEnvPath)) {
    throw new Error('缺少 platform/frontend/.env，請在該檔設定 VITE_PROJECT。')
  }
  // 本機開發只從前端 .env 選擇 Project，發布建置沿用 CI 指定目標。
  const projectSettings = isDevServer ? parseEnv(readFileSync(projectEnvPath, 'utf8')) : env
  const project = isDevServer
    ? projectSettings.VITE_PROJECT?.trim()
    : env.VITE_PROJECT || 'project-a'
  if (isDevServer && (!project || !/^[A-Za-z0-9_-]+$/.test(project) ||
    !existsSync(path.join(__dirname, 'projects', project, 'project.config.js')))) {
    throw new Error('請在 platform/frontend/.env 設定有效的 VITE_PROJECT。')
  }
  const isCloudflareBuild = env.MODUCORE_DEPLOY_TARGET === 'cloudflare'
  const isDevHttps = process.env.VITE_DEV_HTTPS === 'true'
  // eatGoMap 平常只需啟動前端；測試 Worker 變更時可明確切回本機 D1。
  const useStaging = project === 'eatGoMap' && env.VITE_EATGOMAP_LOCAL_WORKER !== 'true'
  const apiTarget = project === 'eatGoMap'
    ? (useStaging ? 'https://eatgomap-staging.takoson68.workers.dev' : 'http://127.0.0.1:8790')
    : project === 'yi-ly' ? 'http://127.0.0.1:8787' : 'http://moducore_platform.test'
  const apiProxy = {
    target: apiTarget,
    changeOrigin: true,
    // 驗證使用 Bearer，避免把 localhost 其他服務的 Cookie 傳到遠端。
    ...(useStaging ? { configure(proxy) {
      proxy.on('proxyReq', req => req.removeHeader('cookie'))
    } } : {})
  }
  const projectOutDir = isCloudflareBuild
    ? 'dist'
    : path.join('projects', project, 'dist')
  const projectDir = path.resolve(__dirname, 'projects', project)
  // game-demo 與 eatGoMap 使用 Project 專屬 public，避免其他 Project 的
  // 發布成品被帶入不相關的遊戲／品牌資產。
  const publicDir = ['game-demo', 'eatGoMap'].includes(project)
    ? path.join(projectDir, 'public')
    : path.resolve(__dirname, 'public')
  const localHttps = isDevHttps
    ? {
        key: readFileSync(path.join(__dirname, '.certs', 'eatgomap-key.pem')),
        cert: readFileSync(path.join(__dirname, '.certs', 'eatgomap-cert.pem')),
      }
    : undefined

  return {
    // Cloudflare 直接由 Worker Static Assets 讀取 dist；既有本機／PHP
    // build 仍保留複製到 backend/public 的流程。
    plugins: [
      vue(),
      projectHtmlMetadata(project),
      ...(isCloudflareBuild ? [] : [copyDistToBackend(project)])
    ],
    publicDir,
    ...(isDevServer ? { define: { 'import.meta.env.VITE_PROJECT': JSON.stringify(project) } } : {}),
    build: {
      outDir: projectOutDir,
      emptyOutDir: true,
      cssCodeSplit: false,
      chunkSizeWarningLimit: 500,
      rollupOptions: {
        output: {
          // game-demo 的 route 與 p5 都是動態匯入；不可再把它們壓回
          // 單一入口，否則平板首次載入仍需先下載完整遊戲引擎。
          inlineDynamicImports: project !== 'game-demo',
          manualChunks: project === 'game-demo'
            ? (id) => /\/node_modules\/(p5|zod)\//.test(id) ? 'p5-engine' : undefined
            : undefined,
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@app': path.resolve(__dirname, 'src/app'),
        '@project': path.resolve(__dirname, `projects/${project}`),
        'project-config-entry': path.resolve(projectDir, 'project.config.js'),
        'project-main-style-entry': path.resolve(projectDir, 'styles', 'sass', 'main.sass'),
        'project-layout-root-entry': path.resolve(projectDir, 'layout', 'LayoutRoot.vue'),
      },
    },
    server: {
      ...(isDevServer && projectSettings.VITE_DEV_HOST ? { host: projectSettings.VITE_DEV_HOST } : {}),
      ...(isDevHttps ? { host: '0.0.0.0', port: 5174, https: localHttps } : {}),
      // Google Maps JavaScript API 金鑰依網站來源授權；eatGoMap 固定 5180。
      ...(project === 'eatGoMap' && !isDevHttps
        ? { port: 5180, strictPort: true }
        : !isDevHttps ? { port: 5181 } : {}),
      proxy: {
        '/assets/QRC': { ...apiProxy },
        '/api': { ...apiProxy },
      },
    },
    preview: {
      proxy: {
        '/assets/QRC': { ...apiProxy },
        '/api': { ...apiProxy },
      },
    },
  }
})

function projectHtmlMetadata(project) {
  return {
    name: 'project-html-metadata',
    transformIndexHtml(html) {
      if (project !== 'eatGoMap') return html
      return html.replace(
        '<link rel="icon" type="image/svg+xml" href="/vite.svg" />',
        [
          '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />',
          '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />',
          '<link rel="manifest" href="/eatgomap.webmanifest" />',
          '<meta name="theme-color" content="#f4512a" />',
          '<meta name="apple-mobile-web-app-capable" content="yes" />',
          '<meta name="apple-mobile-web-app-status-bar-style" content="default" />',
          '<meta name="apple-mobile-web-app-title" content="EatGoMap" />'
        ].join('\n    ')
      ).replace(
        '<div id="app"></div>',
        // 啟動畫面放在 #app 之外，程式下載期間即可顯示；樣式內嵌以免等待 CSS bundle。
        // 由 eatGoMap Layout 掛載後依最少顯示時間淡出並移除。
        [
          '<div id="eatgomap-splash" aria-hidden="true" style="position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:#fff8ed;transition:opacity .32s ease">',
          '  <img src="/eatgomap-icon.svg" alt="" width="132" height="132" style="width:132px;height:132px;border-radius:30px;box-shadow:0 14px 34px rgba(13,63,58,.16)" />',
          '</div>',
          '<div id="app"></div>'
        ].join('\n    ')
      )
    }
  }
}

function copyDistToBackend(project) {
  let resolvedOutDir = path.resolve(__dirname, 'projects', project, 'dist')

  return {
    name: 'copy-dist-to-backend',
    apply: 'build',
    configResolved(config) {
      const outDir = config.build?.outDir || resolvedOutDir
      resolvedOutDir = path.isAbsolute(outDir)
        ? outDir
        : path.resolve(config.root || __dirname, outDir)
    },
    async closeBundle() {
      const sourceCandidates = [
        resolvedOutDir,
        path.resolve(__dirname, 'dist')
      ]
      const sourceDir = sourceCandidates.find(candidate => existsSync(candidate))
      const backendPublicDir = path.resolve(__dirname, '..', 'backend', 'public')
      const backendAssetsDir = path.join(backendPublicDir, 'assets')
      const preservedAssetDirNames = new Set(['QRC'])

      if (!sourceDir) {
        throw new Error(`[copy-dist-to-backend] build output not found: ${sourceCandidates.join(', ')}`)
      }

      await mkdir(backendPublicDir, { recursive: true })
      // 保留後端產生的 QRC 圖片，避免前端 build 時把桌號 QR 一起刪掉。
      if (existsSync(backendAssetsDir)) {
        const assetEntries = await readdir(backendAssetsDir, { withFileTypes: true })
        await Promise.all(
          assetEntries
            .filter(entry => !preservedAssetDirNames.has(entry.name))
            .map(entry =>
              rm(path.join(backendAssetsDir, entry.name), {
                recursive: true,
                force: true
              })
            )
        )
      }
      await cp(sourceDir, backendPublicDir, { force: true, recursive: true })
    },
  }
}
