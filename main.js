const { app, BrowserWindow, ipcMain, session } = require('electron/main')
const path = require('node:path')
const fs = require('node:fs')
const crypto = require('node:crypto')

// Let keyboard sound effects play without waiting for a click
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

// Ad and tracker sites the Ad Blocker mod stops from loading
const AD_DOMAINS = [
  'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'adservice.google.com',
  'google-analytics.com', 'amazon-adsystem.com', 'adnxs.com', 'taboola.com', 'outbrain.com',
  'criteo.com', 'criteo.net', 'scorecardresearch.com', 'moatads.com', 'pubmatic.com',
  'rubiconproject.com', 'openx.net', 'adsrvr.org', 'quantserve.com', 'zedo.com', 'media.net'
]

let adBlockOn = true
let blockedCount = 0
let mainWin

function isAd(url) {
  try {
    const host = new URL(url).hostname
    return AD_DOMAINS.some(d => host === d || host.endsWith('.' + d))
  } catch { return false }
}

const createWindow = () => {
  mainWin = new BrowserWindow({
    width: 1280,
    height: 820,
    title: 'Vortex',
    backgroundColor: '#121212',
    webPreferences: { webviewTag: true, preload: path.join(__dirname, 'preload.js') }
  })
  mainWin.loadFile('index.html')
}

// ---------- Local accounts (stored under userData, passwords hashed) ----------
function usersPath() {
  return path.join(app.getPath('userData'), 'vortex-users.json')
}

function loadUsers() {
  try {
    const data = JSON.parse(fs.readFileSync(usersPath(), 'utf8'))
    if (data && Array.isArray(data.users)) return data
  } catch {}
  return { users: [], currentEmail: null }
}

function saveUsers(data) {
  fs.writeFileSync(usersPath(), JSON.stringify(data, null, 2), { mode: 0o600 })
}

function validateSignup(email, password, confirm) {
  email = String(email || '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Enter a valid email address.' }
  if (typeof password !== 'string' || password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { ok: false, error: 'Password must be at least 8 characters and include a letter and a number.' }
  }
  if (confirm !== undefined && password !== confirm) return { ok: false, error: 'Passwords do not match.' }
  return { ok: true, email }
}

function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return { salt, hash }
}

function verifyPassword(password, salt, hash) {
  try {
    const check = crypto.scryptSync(password, salt, 64)
    const stored = Buffer.from(hash, 'hex')
    if (stored.length !== check.length) return false
    return crypto.timingSafeEqual(stored, check)
  } catch {
    return false
  }
}

// Keyboard sounds: tell the toolbar page about every key typed anywhere in Vortex
app.on('web-contents-created', (_e, contents) => {
  contents.on('before-input-event', (_ev, input) => {
    if (input.type === 'keyDown' && mainWin && !mainWin.isDestroyed()) {
      mainWin.webContents.send('key-press', input.key)
    }
  })
})

app.whenReady().then(() => {
  // Ad Blocker mod: cancel requests to ad sites
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    if (adBlockOn && isAd(details.url)) {
      blockedCount++
      if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('ads-blocked', blockedCount)
      return callback({ cancel: true })
    }
    callback({})
  })

  ipcMain.handle('set-adblock', (_e, on) => { adBlockOn = !!on; return adBlockOn })
  ipcMain.handle('get-memory', () => {
    const kb = app.getAppMetrics().reduce((sum, p) => sum + p.memory.workingSetSize, 0)
    return Math.round(kb / 1024) // megabytes
  })
  ipcMain.handle('free-memory', async () => { await session.defaultSession.clearCache(); return true })

  // Vortex AI: free AI service with no key, or your own OpenAI-compatible key
  ipcMain.handle('ai-chat', async (_e, { messages, apiKey, apiUrl, model }) => {
    try {
      const url = apiKey ? (apiUrl || 'https://api.openai.com/v1/chat/completions') : 'https://text.pollinations.ai/openai'
      const headers = { 'Content-Type': 'application/json' }
      if (apiKey) headers.Authorization = 'Bearer ' + apiKey
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ model: apiKey ? (model || 'gpt-4o-mini') : 'openai', messages }),
        signal: AbortSignal.timeout(45000)
      })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const data = await res.json()
      const text = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content
      if (!text) throw new Error('empty reply')
      return { ok: true, text }
    } catch (err) {
      return { ok: false, error: String(err.message || err) }
    }
  })

  ipcMain.handle('auth-signup', (_e, { email, password, confirm } = {}) => {
    const v = validateSignup(email, password, confirm)
    if (!v.ok) return v
    const data = loadUsers()
    if (data.users.some(u => u.email === v.email)) return { ok: false, error: 'An account with that email already exists.' }
    const { salt, hash } = hashPassword(password)
    data.users.push({ email: v.email, salt, hash, createdAt: Date.now() })
    data.currentEmail = v.email
    saveUsers(data)
    return { ok: true, user: { email: v.email } }
  })
  ipcMain.handle('auth-login', (_e, { email, password } = {}) => {
    const em = String(email || '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em) || typeof password !== 'string' || !password) {
      return { ok: false, error: 'Enter a valid email and password.' }
    }
    const data = loadUsers()
    const user = data.users.find(u => u.email === em)
    if (!user) return { ok: false, error: 'No account found with that email.' }
    if (!verifyPassword(password, user.salt, user.hash)) return { ok: false, error: 'Incorrect password.' }
    data.currentEmail = user.email
    saveUsers(data)
    return { ok: true, user: { email: user.email } }
  })
  ipcMain.handle('auth-logout', () => {
    const data = loadUsers()
    data.currentEmail = null
    saveUsers(data)
    return { ok: true }
  })
  ipcMain.handle('auth-current', () => {
    const email = loadUsers().currentEmail
    return { user: email ? { email } : null }
  })

  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
