// iPhone 與 iPad 的網頁無法直接把單場檔案交給行事曆，改用訂閱。iPad 會自稱 Mac，以觸控辨別。
export function isAppleMobile({ userAgent = '', platform = '', maxTouchPoints = 0 } = window.navigator) {
  return /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1)
}
export const webcalLink = url => url.replace(/^https?:/, 'webcal:')
