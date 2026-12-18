import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { cn } from 'cn'
import { RESIZE_STEP_PX, widestPx } from '@/lib/panelSize'

function widest(handle: HTMLElement, fallback: number): number {
  const panel = handle.parentElement
  const centre = document.querySelector('[data-centre]')
  if (panel === null || centre === null) return fallback
  return Math.max(
    fallback,
    widestPx(
      panel.getBoundingClientRect().width,
      centre.getBoundingClientRect().width,
    ),
  )
}

export function ResizeHandle({
  label,
  edge,
  value,
  min,
  onResize,
}: {
  label: string
  edge: 'left' | 'right'
  value: number
  min: number
  onResize: (px: number, byKey: boolean) => void
}) {
  const dragging = useRef(false)
  const element = useRef<HTMLDivElement>(null)
  const [max, setMax] = useState(value)

  useLayoutEffect(() => {
    function measure() {
      if (element.current !== null) setMax(widest(element.current, min))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [value, min])

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragging.current = true
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!dragging.current) return
    const panel = e.currentTarget.parentElement
    if (panel === null) return
    const rect = panel.getBoundingClientRect()
    const px = edge === 'right' ? e.clientX - rect.left : rect.right - e.clientX
    onResize(Math.min(px, widest(e.currentTarget, min)), false)
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    dragging.current = false
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const grow = edge === 'right' ? 'ArrowRight' : 'ArrowLeft'
    const shrink = edge === 'right' ? 'ArrowLeft' : 'ArrowRight'
    const limit = widest(e.currentTarget, min)
    if (e.key === grow) onResize(Math.min(value + RESIZE_STEP_PX, limit), true)
    else if (e.key === shrink) onResize(value - RESIZE_STEP_PX, true)
    else if (e.key === 'Home') onResize(min, true)
    else if (e.key === 'End') onResize(limit, true)
    else return
    e.preventDefault()
  }

  return (
    <div
      ref={element}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={min}
      aria-valuemax={Math.max(max, Math.round(value))}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      className={cn(
        'group/resize absolute inset-y-0 z-20 w-2 cursor-col-resize touch-none outline-none',
        edge === 'right' ? '-right-1' : '-left-1',
      )}
    >
      <div className="mx-auto h-full w-0.5 bg-primary opacity-0 transition-opacity duration-120 group-hover/resize:opacity-100 group-focus-visible/resize:opacity-100 group-active/resize:opacity-100" />
    </div>
  )
}
