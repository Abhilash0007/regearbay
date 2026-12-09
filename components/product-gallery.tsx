'use client'

import { useEffect, useState } from 'react'
import { useRef, type PointerEvent } from 'react'
import { Maximize2, X, ZoomIn, ZoomOut } from 'lucide-react'

type Point = { x: number; y: number }
type Gesture = {
  type: 'pan' | 'pinch' | 'swipe'
  startZoom: number
  startDistance: number
  startMidpoint: Point
  lastPoint: Point
  startPosition: Point
}

export function ProductGallery({ title, images }: { title: string; images: string[] }) {
  const [activeImage, setActiveImage] = useState(images[0] || '/camera-hero.png')
  const [zoom, setZoom] = useState(1)
  const [position, setPosition] = useState<Point>({ x: 0, y: 0 })
  const [isExpanded, setIsExpanded] = useState(false)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<Gesture | null>(null)
  const movedDuringGesture = useRef(false)
  const galleryImageRef = useRef<HTMLButtonElement>(null)
  const lightboxImageRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    if (!isExpanded) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsExpanded(false)
    }

    document.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [isExpanded])

  useEffect(() => {
    function handleWheel(event: globalThis.WheelEvent) {
      if (event.cancelable) event.preventDefault()
      setZoom((current) => {
        const next = Math.min(3, Math.max(1, current + (event.deltaY < 0 ? 0.25 : -0.25)))
        if (next === 1) setPosition({ x: 0, y: 0 })
        return next
      })
    }

    const targets: HTMLElement[] = []
    if (galleryImageRef.current) targets.push(galleryImageRef.current)
    if (lightboxImageRef.current) targets.push(lightboxImageRef.current)
    targets.forEach((target) => target.addEventListener('wheel', handleWheel, { passive: false }))
    return () => targets.forEach((target) => target.removeEventListener('wheel', handleWheel))
  }, [isExpanded])

  function selectImage(image: string) {
    setActiveImage(image)
    setZoom(1)
    setPosition({ x: 0, y: 0 })
  }

  function showAdjacentImage(direction: number) {
    if (images.length < 2) return
    const currentIndex = images.indexOf(activeImage)
    const nextIndex = (currentIndex + direction + images.length) % images.length
    selectImage(images[nextIndex])
  }

  function getPointerDistance() {
    const [first, second] = Array.from(pointers.current.values())
    return Math.hypot(second.x - first.x, second.y - first.y)
  }

  function getPointerMidpoint() {
    const [first, second] = Array.from(pointers.current.values())
    return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }
  }

  function handlePointerDown(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })

    if (pointers.current.size >= 2) {
      event.preventDefault()
      movedDuringGesture.current = true
      gesture.current = {
        type: 'pinch',
        startZoom: zoom,
        startDistance: Math.max(1, getPointerDistance()),
        startMidpoint: getPointerMidpoint(),
        lastPoint: { x: event.clientX, y: event.clientY },
        startPosition: position,
      }
      return
    }

    if (zoom > 1) {
      event.preventDefault()
      gesture.current = {
        type: 'pan',
        startZoom: zoom,
        startDistance: 1,
        startMidpoint: { x: event.clientX, y: event.clientY },
        lastPoint: { x: event.clientX, y: event.clientY },
        startPosition: position,
      }
    } else {
      gesture.current = event.pointerType === 'mouse' ? null : {
        type: 'swipe',
        startZoom: zoom,
        startDistance: 1,
        startMidpoint: { x: event.clientX, y: event.clientY },
        lastPoint: { x: event.clientX, y: event.clientY },
        startPosition: position,
      }
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    if (!pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const activeGesture = gesture.current
    if (!activeGesture) return

    if (pointers.current.size >= 2 && activeGesture.type === 'pinch') {
      const currentMidpoint = getPointerMidpoint()
      const nextZoom = Math.min(3, Math.max(1, activeGesture.startZoom * getPointerDistance() / activeGesture.startDistance))
      const midpointDelta = {
        x: currentMidpoint.x - activeGesture.startMidpoint.x,
        y: currentMidpoint.y - activeGesture.startMidpoint.y,
      }
      setZoom(nextZoom)
      setPosition({
        x: activeGesture.startPosition.x + midpointDelta.x,
        y: activeGesture.startPosition.y + midpointDelta.y,
      })
      if (Math.abs(nextZoom - activeGesture.startZoom) > 0.02 || Math.hypot(midpointDelta.x, midpointDelta.y) > 3) {
        movedDuringGesture.current = true
      }
      return
    }

    if (activeGesture.type === 'swipe') {
      if (Math.hypot(event.clientX - activeGesture.startMidpoint.x, event.clientY - activeGesture.startMidpoint.y) > 8) {
        movedDuringGesture.current = true
      }
      return
    }

    if (activeGesture.type === 'pan' && zoom > 1) {
      const deltaX = event.clientX - activeGesture.lastPoint.x
      const deltaY = event.clientY - activeGesture.lastPoint.y
      if (Math.hypot(deltaX, deltaY) > 0) movedDuringGesture.current = true
      setPosition((current) => ({ x: current.x + deltaX, y: current.y + deltaY }))
      activeGesture.lastPoint = { x: event.clientX, y: event.clientY }
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLElement>) {
    const activeGesture = gesture.current
    pointers.current.delete(event.pointerId)
    if (pointers.current.size === 1 && zoom > 1) {
      const [remaining] = Array.from(pointers.current.values())
      gesture.current = {
        type: 'pan',
        startZoom: zoom,
        startDistance: 1,
        startMidpoint: remaining,
        lastPoint: remaining,
        startPosition: position,
      }
    } else if (pointers.current.size === 0) {
      if (activeGesture?.type === 'swipe') {
        const deltaX = event.clientX - activeGesture.startMidpoint.x
        const deltaY = event.clientY - activeGesture.startMidpoint.y
        if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
          movedDuringGesture.current = true
          showAdjacentImage(deltaX < 0 ? 1 : -1)
        }
      }
      gesture.current = null
      if (movedDuringGesture.current) {
        window.setTimeout(() => { movedDuringGesture.current = false }, 0)
      }
    }
  }

  function getImageStyle() {
    return { transform: `translate3d(${position.x}px, ${position.y}px, 0) scale(${zoom})` }
  }

  function handleMainImageClick() {
    if (movedDuringGesture.current) {
      movedDuringGesture.current = false
      return
    }
    setIsExpanded(true)
  }

  function renderZoomControls() {
    return (
      <div className="gallery-zoom-controls" aria-label="Image zoom controls">
        <button type="button" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => { setZoom((current) => { const next = Math.max(1, current - 0.5); if (next === 1) setPosition({ x: 0, y: 0 }); return next }) }}>
          <ZoomOut aria-hidden="true" size={17} />
        </button>
        <span aria-live="polite">{Math.round(zoom * 100)}%</span>
        <button type="button" aria-label="Zoom in" disabled={zoom >= 3} onClick={() => setZoom((current) => Math.min(3, current + 0.5))}>
          <ZoomIn aria-hidden="true" size={17} />
        </button>
        {!isExpanded && (
          <button type="button" aria-label="View image fullscreen" onClick={() => setIsExpanded(true)}>
            <Maximize2 aria-hidden="true" size={16} />
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="product-gallery">
      <div className="gallery-main">
        <button ref={galleryImageRef} type="button" className="gallery-image-open" aria-label={`Open ${title} image fullscreen`} onClick={handleMainImageClick}
          onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerUp}>
          <img src={activeImage} alt={title} style={getImageStyle()} draggable={false} />
        </button>
        {renderZoomControls()}
      </div>
      {images.length > 1 && <div className="gallery-thumbs" aria-label="More product photos">{images.map((image, index) => <button type="button" key={image} className={`gallery-thumb${activeImage === image ? ' selected' : ''}`} aria-label={`Show photo ${index + 1} of ${title}`} aria-pressed={activeImage === image} onClick={() => selectImage(image)}><img src={image} alt="" /></button>)}</div>}

      {isExpanded && (
        <div className="gallery-lightbox" role="dialog" aria-modal="true" aria-label={`${title} image viewer`} onClick={() => setIsExpanded(false)}>
          <button type="button" className="gallery-lightbox-close" aria-label="Close image viewer" onClick={() => setIsExpanded(false)}><X aria-hidden="true" size={22} /></button>
          <img ref={lightboxImageRef} src={activeImage} alt={title} style={getImageStyle()} draggable={false} onClick={(event) => event.stopPropagation()}
            onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerUp} />
          <div onClick={(event) => event.stopPropagation()}>{renderZoomControls()}</div>
        </div>
      )}
    </div>
  )
}
