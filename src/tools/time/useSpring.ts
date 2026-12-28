import { useEffect, useRef, useState } from 'react'

export interface SpringOptions {
  /** Spring stiffness (higher = snappier). Default: 300 */
  stiffness?: number
  /** Viscous damping (lower = more bounce). Default: 26 */
  damping?: number
  /** Mass. Default: 1 */
  mass?: number
  /** Settle threshold for both value and velocity. Default: 0.002 */
  precision?: number
  /** Jump directly to target without animating (e.g. while pointer-dragging). */
  immediate?: boolean
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Zero-dependency interruptible spring hook driven by requestAnimationFrame.
 * Automatically stops its rAF loop once settled to avoid idle CPU usage,
 * and respects prefers-reduced-motion.
 */
export function useSpringNumber(
  target: number,
  options?: SpringOptions,
): number {
  const stiffness = options?.stiffness ?? 300
  const damping = options?.damping ?? 26
  const mass = Math.max(0.1, options?.mass ?? 1)
  const precision = options?.precision ?? 0.002
  const immediate = options?.immediate ?? false

  const safeTarget = Number.isFinite(target) ? target : 0
  const [value, setValue] = useState<number>(safeTarget)

  const stateRef = useRef({
    value: safeTarget,
    velocity: 0,
    target: safeTarget,
  })
  const paramsRef = useRef({ stiffness, damping, mass, precision })
  paramsRef.current = { stiffness, damping, mass, precision }

  const rafRef = useRef<number | null>(null)
  const lastTimeRef = useRef<number | null>(null)

  useEffect(() => {
    stateRef.current.target = safeTarget

    const cancelLoop = () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      lastTimeRef.current = null
    }

    if (immediate || prefersReducedMotion()) {
      cancelLoop()
      stateRef.current.value = safeTarget
      stateRef.current.velocity = 0
      setValue(safeTarget)
      return
    }

    const { precision: eps } = paramsRef.current
    if (
      Math.abs(stateRef.current.target - stateRef.current.value) <= eps &&
      Math.abs(stateRef.current.velocity) <= eps
    ) {
      cancelLoop()
      if (stateRef.current.value !== safeTarget) {
        stateRef.current.value = safeTarget
        stateRef.current.velocity = 0
        setValue(safeTarget)
      }
      return
    }

    if (rafRef.current !== null) {
      // Existing loop will seamlessly retarget using updated stateRef.current.target
      return
    }

    const step = (now: number) => {
      const prevTime = lastTimeRef.current ?? now
      lastTimeRef.current = now
      // Clamp frame delta to avoid physics blowup after tab backgrounding
      const frameDt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000))

      const {
        stiffness: k,
        damping: c,
        mass: m,
        precision: tol,
      } = paramsRef.current

      // Sub-step at <= 8ms for unconditional stability even with high stiffness
      const subSteps = Math.max(1, Math.ceil(frameDt / 0.008))
      const dt = frameDt / subSteps

      let x = stateRef.current.value
      let v = stateRef.current.velocity
      const targetVal = stateRef.current.target

      for (let i = 0; i < subSteps; i++) {
        const force = -k * (x - targetVal) - c * v
        const accel = force / m
        v += accel * dt
        x += v * dt
      }

      if (Math.abs(targetVal - x) <= tol && Math.abs(v) <= tol * 10) {
        stateRef.current.value = targetVal
        stateRef.current.velocity = 0
        rafRef.current = null
        lastTimeRef.current = null
        setValue(targetVal)
        return
      }

      stateRef.current.value = x
      stateRef.current.velocity = v
      setValue(x)
      rafRef.current = window.requestAnimationFrame(step)
    }

    rafRef.current = window.requestAnimationFrame(step)
  }, [safeTarget, immediate])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [])

  return immediate ? safeTarget : value
}
