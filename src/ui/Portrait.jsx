import { useEffect, useRef } from 'react'
import { drawSoldier } from '../game/characterArt.js'

// A soldier's head and shoulders in somebody's colour, by the game's own art.
export function Portrait({ color }) {
  const canvas = useRef(null)
  useEffect(() => {
    const ctx = canvas.current.getContext('2d')
    ctx.setTransform(4.6, 0, 0, 4.6, 56, 226)
    ctx.clearRect(-20, -60, 60, 80)
    drawSoldier(ctx, { color })
  }, [color])
  return <canvas className="portrait" ref={canvas} width={120} height={120} aria-hidden="true" />
}
