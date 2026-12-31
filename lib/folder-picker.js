// Native folder chooser for the project workbench.
// The browser cannot expose an absolute directory path from an <input>, so the
// Host opens the OS folder dialog and returns the selected path. Cancel returns
// an empty path (still ok:true).
import { execFile } from 'node:child_process'

export const PICKER_TITLE = '选择项目搜索文件夹'
const PICKER_UNAVAILABLE = '当前系统无法打开文件夹选择框，请直接填写绝对路径'

export function windowsPickerEncodedCommand(title = PICKER_TITLE) {
  const safeTitle = String(title ?? '').replace(/'/g, "''")
  const script = [
    "$ErrorActionPreference = 'Stop'",
    'Add-Type -AssemblyName System.Windows.Forms',
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
    '$dialog = New-Object System.Windows.Forms.FolderBrowserDialog',
    `$dialog.Description = '${safeTitle}'`,
    '$dialog.ShowNewFolderButton = $true',
    '$result = $dialog.ShowDialog()',
    'if ($result -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write($dialog.SelectedPath) }',
  ].join('; ')
  return Buffer.from(script, 'utf16le').toString('base64')
}

export function folderPickerInvocations(platform = process.platform, title = PICKER_TITLE) {
  if (platform === 'win32') {
    return [{ cmd: 'powershell.exe', args: ['-NoProfile', '-STA', '-EncodedCommand', windowsPickerEncodedCommand(title)] }]
  }
  if (platform === 'darwin') {
    const prompt = String(title ?? '').replace(/"/g, '\\"')
    return [{ cmd: 'osascript', args: ['-e', `POSIX path of (choose folder with prompt "${prompt}")`] }]
  }
  if (platform === 'linux') {
    return [
      { cmd: 'zenity', args: ['--file-selection', '--directory', `--title=${title}`] },
      { cmd: 'kdialog', args: ['--getexistingdirectory', '.', '--title', title] },
    ]
  }
  return []
}

export function normalizePickedPath(raw) {
  let value = String(raw ?? '').replace(/^\uFEFF/, '').trim()
  if (!value) return ''
  value = value.replace(/^["']+|["']+$/g, '').trim()
  if (!value) return ''
  if (/^[A-Za-z]:[\\/]$/.test(value)) return value
  return value.length > 1 ? value.replace(/[\\/]+$/, '') : value
}

export function runPickerInvocation(invocation, runner = execFile) {
  return new Promise((resolve, reject) => {
    try {
      runner(invocation.cmd, invocation.args, {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 300000,
        maxBuffer: 1024 * 1024,
      }, (error, stdout, stderr) => {
        if (error) {
          const wrapped = new Error(error.code === 'ENOENT'
            ? 'PICKER_UNAVAILABLE'
            : String(stderr || error.message || 'PICKER_FAILED').trim())
          wrapped.code = error.code || 'PICKER_FAILED'
          reject(wrapped)
          return
        }
        resolve(normalizePickedPath(stdout))
      })
    } catch (error) { reject(error) }
  })
}

export async function pickFolder(options = {}) {
  const platform = options.platform || process.platform
  const invocations = folderPickerInvocations(platform, options.title || PICKER_TITLE)
  if (invocations.length === 0) throw new Error(PICKER_UNAVAILABLE)
  let lastError = null
  for (const invocation of invocations) {
    try {
      const picked = await runPickerInvocation(invocation, options.runner || execFile)
      return { ok: true, path: picked, cancelled: picked === '' }
    } catch (error) {
      lastError = error
      if (error?.code !== 'ENOENT') break
    }
  }
  if (lastError?.code === 'ENOENT' || lastError?.message === 'PICKER_UNAVAILABLE') throw new Error(PICKER_UNAVAILABLE)
  throw new Error('无法打开文件夹选择框：' + (lastError?.message || '未知错误'))
}
