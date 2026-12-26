// Keeps an online game going when nobody is looking at it: others may depend on this computer.

// Browsers stop drawing a hidden page and slow its timers down, but not those of a worker.
// Calls onTick(ms since the last call) about 60 times a second while the page is hidden.
export function whileHidden(onTick) {
  const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 1000 / 60)'], { type: 'text/javascript' }))
  let worker = null
  const update = () => {
    if (document.hidden && !worker) {
      worker = new Worker(url)
      let last = performance.now()
      worker.onmessage = () => {
        const now = performance.now()
        onTick(now - last)
        last = now
      }
    } else if (!document.hidden) stop()
  }
  const stop = () => {
    worker?.terminate()
    worker = null
  }
  document.addEventListener('visibilitychange', update)
  update()
  return () => {
    stop()
    document.removeEventListener('visibilitychange', update)
    URL.revokeObjectURL(url)
  }
}

// Stops the screen from turning itself off, where the browser allows that.
export function keepScreenOn() {
  let lock = null
  let wanted = true
  const ask = async () => {
    if (!wanted || document.hidden) return
    try {
      lock = await navigator.wakeLock?.request('screen')
      if (!wanted) lock?.release()
    } catch {
      // Not allowed, for example with a low battery.
    }
  }
  document.addEventListener('visibilitychange', ask)
  ask()
  return () => {
    wanted = false
    document.removeEventListener('visibilitychange', ask)
    lock?.release().catch(() => {})
  }
}
