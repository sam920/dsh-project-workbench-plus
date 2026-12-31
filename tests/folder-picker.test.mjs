import test from 'node:test'
import assert from 'node:assert/strict'
import {
  folderPickerInvocations,
  normalizePickedPath,
  pickFolder,
  runPickerInvocation,
  windowsPickerEncodedCommand,
} from '../lib/folder-picker.js'

test('folder picker builds platform-specific invocations and normalizes paths', () => {
  const win = folderPickerInvocations('win32', "选择'文件夹")
  assert.equal(win.length, 1)
  assert.equal(win[0].cmd, 'powershell.exe')
  assert.ok(win[0].args.includes('-STA'))
  assert.equal(win[0].args[win[0].args.indexOf('-EncodedCommand') + 1], windowsPickerEncodedCommand("选择'文件夹"))
  const decoded = Buffer.from(win[0].args[win[0].args.indexOf('-EncodedCommand') + 1], 'base64').toString('utf16le')
  assert.match(decoded, /System\.Windows\.Forms/)
  assert.match(decoded, /FolderBrowserDialog/)
  assert.ok(decoded.includes("选择''文件夹"))
  const mac = folderPickerInvocations('darwin', 'Choose folder')
  assert.equal(mac[0].cmd, 'osascript')
  assert.match(mac[0].args[1], /choose folder/)
  const linux = folderPickerInvocations('linux', 'Choose folder')
  assert.deepEqual(linux.map((item) => item.cmd), ['zenity', 'kdialog'])
  assert.deepEqual(folderPickerInvocations('unsupported'), [])

  assert.equal(normalizePickedPath('\uFEFF"C:\\Users\\me\\Docs\\"'), 'C:\\Users\\me\\Docs')
  assert.equal(normalizePickedPath("'/Users/me/My Folder/'"), '/Users/me/My Folder')
  assert.equal(normalizePickedPath('C:\\'), 'C:\\')
  assert.equal(normalizePickedPath('  '), '')
})

test('runPickerInvocation returns picked path, cancel empty string, and rejects errors', async () => {
  const picked = await runPickerInvocation({ cmd: 'x', args: [] }, (_cmd, _args, _opts, cb) => cb(null, '/tmp/picked/\n', ''))
  assert.equal(picked, '/tmp/picked')
  const cancelled = await runPickerInvocation({ cmd: 'x', args: [] }, (_cmd, _args, _opts, cb) => cb(null, '', ''))
  assert.equal(cancelled, '')
  await assert.rejects(
    () => runPickerInvocation({ cmd: 'x', args: [] }, (_cmd, _args, _opts, cb) => cb(Object.assign(new Error('missing'), { code: 'ENOENT' }), '', '')),
    /PICKER_UNAVAILABLE/,
  )
})

test('pickFolder supports cancel, Linux fallback and unavailable platforms', async () => {
  const calls = []
  const picked = await pickFolder({
    platform: 'linux',
    runner: (cmd, _args, _opts, cb) => {
      calls.push(cmd)
      if (cmd === 'zenity') cb(Object.assign(new Error('missing'), { code: 'ENOENT' }), '', '')
      else cb(null, '/home/me/project\n', '')
    },
  })
  assert.deepEqual(calls, ['zenity', 'kdialog'])
  assert.deepEqual(picked, { ok: true, path: '/home/me/project', cancelled: false })

  const cancelled = await pickFolder({
    platform: 'darwin',
    runner: (_cmd, _args, _opts, cb) => cb(null, '\n', ''),
  })
  assert.deepEqual(cancelled, { ok: true, path: '', cancelled: true })

  await assert.rejects(() => pickFolder({ platform: 'unsupported' }), /当前系统无法打开文件夹选择框/)
  await assert.rejects(
    () => pickFolder({ platform: 'linux', runner: (_cmd, _args, _opts, cb) => cb(Object.assign(new Error('missing'), { code: 'ENOENT' }), '', '') }),
    /当前系统无法打开文件夹选择框/,
  )
})
