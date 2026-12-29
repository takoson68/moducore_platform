// 產生推播金鑰，直接接到 wrangler secret bulk，不寫入檔案或顯示在畫面：
// node scripts/generate-eatgomap-vapid.mjs https://網站網址 | npx wrangler secret bulk --config wrangler.eatgomap-staging.json
// 重新產生後，所有裝置都須重新開啟推播。
const subject = process.argv[2]
if (!/^https:\/\/[^/]+$/.test(subject || '')) throw new Error('請提供網站的 https 網址，結尾不含斜線。')
if (process.stdout.isTTY) throw new Error('請以管線接到 wrangler secret bulk，避免金鑰顯示在畫面。')
const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
process.stdout.write(JSON.stringify({
  EATGOMAP_VAPID_PUBLIC_KEY: Buffer.from(await crypto.subtle.exportKey('raw', publicKey)).toString('base64url'),
  EATGOMAP_VAPID_PRIVATE_KEY: (await crypto.subtle.exportKey('jwk', privateKey)).d,
  EATGOMAP_VAPID_SUBJECT: subject
}))
