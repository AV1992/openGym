// Saves a text file the way each platform can: the share sheet on the phones (a WKWebView cannot
// download a blob URL), a download on the web. The object URL is released a minute later, so a
// browser that starts the download a little late still reads the file.
import { MOBILE, shareExport } from './mobile.js'

export async function saveTextFile(text: string, name: string, type = 'text/plain;charset=utf-8'): Promise<void> {
  if (MOBILE) { await shareExport(text, name); return }
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
