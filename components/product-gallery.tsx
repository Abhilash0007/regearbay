
'use client'

import { useEffect, useState } from 'react'
import { useRef, type PointerEvent } from 'react'
import { Maximize2, X, ZoomIn, ZoomOut, Rotate3D } from 'lucide-react'

type Point = { x: number; y: number }

type Gesture = {
  type: 'pan' | 'pinch' | 'swipe'
  startZoom: number
  startDistance: number
  startMidpoint: Point
  lastPoint: Point
  startPosition: Point
}

type RotationGesture = {
  pointerId: number
  lastX: number
  accumulated: number
}

export function ProductGallery({
  title,
  images,
  images360 = [],
}: {
  title: string
  images: string[]
  images360?: string[]
}) {
  const [activeImage, setActiveImage] = useState(images[0] || '/camera-hero.png')
  const [is360Mode, setIs360Mode] = useState(false)
  const [active360Frame, setActive360Frame] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [position, setPosition] = useState<Point>({ x: 0, y: 0 })
  const [isExpanded, setIsExpanded] = useState(false)

  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<Gesture | null>(null)
  const rotationGesture = useRef<RotationGesture | null>(null)
  const movedDuringGesture = useRef(false)
  const galleryImageRef = useRef<HTMLButtonElement>(null)
  const lightboxImageRef = useRef<HTMLImageElement>(null)

  const has360Images = images360.length > 0
  const displayedImage =
    is360Mode && has360Images
      ? images360[active360Frame] || images360[0]
      : activeImage

  // Preload the 360-degree frames for smoother rotation.
  useEffect(() => {
    images360.forEach((url) => {
      const frame = new window.Image()
      frame.src = url
    })
  }, [images360])

  useEffect(() => {
    if (!isExpanded) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsExpanded(false)
        return
      }

      if (is360Mode && images360.length > 1) {
        if (event.key === 'ArrowRight') {
          setActive360Frame((current) => (current + 1) % images360.length)
        }

        if (event.key === 'ArrowLeft') {
          setActive360Frame((current) =>
            (current - 1 + images360.length) % images360.length,
          )
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [isExpanded, is360Mode, images360])

  useEffect(() => {
    function handleWheel(event: globalThis.WheelEvent) {
      if (event.cancelable) event.preventDefault()

      setZoom((current) => {
        const next = Math.min(
          3,
          Math.max(1, current + (event.deltaY < 0 ? 0.25 : -0.25)),
        )

        if (next === 1) setPosition({ x: 0, y: 0 })
        return next
      })
    }

    const targets: HTMLElement[] = []

    if (galleryImageRef.current) targets.push(galleryImageRef.current)
    if (lightboxImageRef.current) targets.push(lightboxImageRef.current)

    targets.forEach((target) =>
      target.addEventListener('wheel', handleWheel, { passive: false }),
    )

    return () =>
      targets.forEach((target) =>
        target.removeEventListener('wheel', handleWheel),
      )
  }, [isExpanded])

  function resetZoom() {
    setZoom(1)
    setPosition({ x: 0, y: 0 })
  }

  function selectImage(image: string) {
    setIs360Mode(false)
    setActiveImage(image)
    resetZoom()
  }

  function select360Mode() {
    setIs360Mode(true)
    setActive360Frame(0)
    resetZoom()
  }

  function selectPhotoMode() {
    setIs360Mode(false)
    resetZoom()
  }

  function showAdjacentImage(direction: number) {
    if (images.length < 2) return

    const currentIndex = images.indexOf(activeImage)
    const nextIndex =
      (currentIndex + direction + images.length) % images.length

    selectImage(images[nextIndex])
  }

  function getPointerDistance() {
    const [first, second] = Array.from(pointers.current.values())
    return Math.hypot(second.x - first.x, second.y - first.y)
  }

  function getPointerMidpoint() {
    const [first, second] = Array.from(pointers.current.values())

    return {
      x: (first.x + second.x) / 2,
      y: (first.y + second.y) / 2,
    }
  }

  // Separate pointer handling for 360-degree rotation.
  // This prevents rotation gestures from interfering with photo zoom and pan.
  function handle360PointerDown(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return

    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)

    rotationGesture.current = {
      pointerId: event.pointerId,
      lastX: event.clientX,
      accumulated: 0,
    }
  }

  function handle360PointerMove(event: PointerEvent<HTMLElement>) {
    const activeGesture = rotationGesture.current

    if (!activeGesture || activeGesture.pointerId !== event.pointerId) return

    const deltaX = event.clientX - activeGesture.lastX
    activeGesture.lastX = event.clientX
    activeGesture.accumulated += deltaX

    const frameStep = 8
    const steps = Math.trunc(activeGesture.accumulated / frameStep)

    if (steps !== 0) {
      activeGesture.accumulated -= steps * frameStep

      setActive360Frame((current) => {
        const next = (current - steps) % images360.length
        return (next + images360.length) % images360.length
      })

      movedDuringGesture.current = true
    }
  }

  function handle360PointerUp(event: PointerEvent<HTMLElement>) {
    if (rotationGesture.current?.pointerId !== event.pointerId) return

    rotationGesture.current = null

    if (movedDuringGesture.current) {
      window.setTimeout(() => {
        movedDuringGesture.current = false
      }, 0)
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return

    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    })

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
      gesture.current =
        event.pointerType === 'mouse'
          ? null
          : {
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

    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    })

    const activeGesture = gesture.current
    if (!activeGesture) return

    if (pointers.current.size >= 2 && activeGesture.type === 'pinch') {
      const currentMidpoint = getPointerMidpoint()

      const nextZoom = Math.min(
        3,
        Math.max(
          1,
          activeGesture.startZoom *
            (getPointerDistance() / activeGesture.startDistance),
        ),
      )

      const midpointDelta = {
        x: currentMidpoint.x - activeGesture.startMidpoint.x,
        y: currentMidpoint.y - activeGesture.startMidpoint.y,
      }

      setZoom(nextZoom)

      setPosition({
        x: activeGesture.startPosition.x + midpointDelta.x,
        y: activeGesture.startPosition.y + midpointDelta.y,
      })

      if (
        Math.abs(nextZoom - activeGesture.startZoom) > 0.02 ||
        Math.hypot(midpointDelta.x, midpointDelta.y) > 3
      ) {
        movedDuringGesture.current = true
      }

      return
    }

    if (activeGesture.type === 'swipe') {
      if (
        Math.hypot(
          event.clientX - activeGesture.startMidpoint.x,
          event.clientY - activeGesture.startMidpoint.y,
        ) > 8
      ) {
        movedDuringGesture.current = true
      }

      return
    }

    if (activeGesture.type === 'pan' && zoom > 1) {
      const deltaX = event.clientX - activeGesture.lastPoint.x
      const deltaY = event.clientY - activeGesture.lastPoint.y

      if (Math.hypot(deltaX, deltaY) > 0) {
        movedDuringGesture.current = true
      }

      setPosition((current) => ({
        x: current.x + deltaX,
        y: current.y + deltaY,
      }))

      activeGesture.lastPoint = {
        x: event.clientX,
        y: event.clientY,
      }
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

        if (
          Math.abs(deltaX) > 45 &&
          Math.abs(deltaX) > Math.abs(deltaY)
        ) {
          movedDuringGesture.current = true
          showAdjacentImage(deltaX < 0 ? 1 : -1)
        }
      }

      gesture.current = null

      if (movedDuringGesture.current) {
        window.setTimeout(() => {
          movedDuringGesture.current = false
        }, 0)
      }
    }
  }

  function getImageStyle() {
    return {
      transform: `translate3d(${position.x}px, ${position.y}px, 0) scale(${zoom})`,
    }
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
        <button
          type="button"
          aria-label="Zoom out"
          disabled={zoom <= 1}
          onClick={() => {
            setZoom((current) => {
              const next = Math.max(1, current - 0.5)
              if (next === 1) setPosition({ x: 0, y: 0 })
              return next
            })
          }}
        >
          <ZoomOut aria-hidden="true" size={17} />
        </button>

        <span aria-live="polite">{Math.round(zoom * 100)}%</span>

        <button
          type="button"
          aria-label="Zoom in"
          disabled={zoom >= 3}
          onClick={() => setZoom((current) => Math.min(3, current + 0.5))}
        >
          <ZoomIn aria-hidden="true" size={17} />
        </button>

        {!isExpanded && (
          <button
            type="button"
            aria-label="View image fullscreen"
            onClick={() => setIsExpanded(true)}
          >
            <Maximize2 aria-hidden="true" size={16} />
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="product-gallery">
      {has360Images && (
        <div className="gallery-view-switch" role="group" aria-label="Product viewing mode">
          <button
            type="button"
            className={!is360Mode ? 'selected' : ''}
            aria-pressed={!is360Mode}
            onClick={selectPhotoMode}
          >
            Photos
          </button>

          <button
            type="button"
            className={is360Mode ? 'selected' : ''}
            aria-pressed={is360Mode}
            onClick={select360Mode}
          >
            <Rotate3D size={16} aria-hidden="true" />
            360° View
          </button>
        </div>
      )}

      <div className="gallery-main">
        <button
          ref={galleryImageRef}
          type="button"
          className={`gallery-image-open${is360Mode ? ' gallery-image-360' : ''}`}
          aria-label={
            is360Mode
              ? `Rotate ${title} 360-degree view by dragging`
              : `Open ${title} image fullscreen`
          }
          onClick={handleMainImageClick}
          onPointerDown={is360Mode ? handle360PointerDown : handlePointerDown}
          onPointerMove={is360Mode ? handle360PointerMove : handlePointerMove}
          onPointerUp={is360Mode ? handle360PointerUp : handlePointerUp}
          onPointerCancel={is360Mode ? handle360PointerUp : handlePointerUp}
          style={is360Mode ? { touchAction: 'pan-y' } : undefined}
        >
          <img
            src={displayedImage}
            alt={title}
            style={getImageStyle()}
            draggable={false}
          />
        </button>

        {renderZoomControls()}
      </div>

      {is360Mode && has360Images && (
        <div className="gallery-360-hint" aria-live="polite">
          <Rotate3D size={15} aria-hidden="true" />
          Drag left or right to rotate
          <span>
            {active360Frame + 1} / {images360.length}
          </span>
        </div>
      )}

      {!is360Mode && images.length > 1 && (
        <div className="gallery-thumbs" aria-label="More product photos">
          {images.map((image, index) => (
            <button
              type="button"
              key={image}
              className={`gallery-thumb${activeImage === image ? ' selected' : ''}`}
              aria-label={`Show photo ${index + 1} of ${title}`}
              aria-pressed={activeImage === image}
              onClick={() => selectImage(image)}
            >
              <img src={image} alt="" />
            </button>
          ))}
        </div>
      )}

      {isExpanded && (
        <div
          className="gallery-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${title} image viewer`}
          onClick={() => setIsExpanded(false)}
        >
          <button
            type="button"
            className="gallery-lightbox-close"
            aria-label="Close image viewer"
            onClick={() => setIsExpanded(false)}
          >
            <X aria-hidden="true" size={22} />
          </button>

          <img
            ref={lightboxImageRef}
            src={displayedImage}
            alt={title}
            style={{
              ...getImageStyle(),
              ...(is360Mode ? { touchAction: 'pan-y' } : {}),
            }}
            draggable={false}
            onClick={(event) => event.stopPropagation()}
            onPointerDown={
              is360Mode ? handle360PointerDown : handlePointerDown
            }
            onPointerMove={
              is360Mode ? handle360PointerMove : handlePointerMove
            }
            onPointerUp={is360Mode ? handle360PointerUp : handlePointerUp}
            onPointerCancel={
              is360Mode ? handle360PointerUp : handlePointerUp
            }
          />

          {is360Mode && (
            <div className="gallery-360-hint">
              <Rotate3D size={15} aria-hidden="true" />
              Drag to rotate
              <span>
                {active360Frame + 1} / {images360.length}
              </span>
            </div>
          )}

          <div onClick={(event) => event.stopPropagation()}>
            {renderZoomControls()}
          </div>
        </div>
      )}
    </div>
    
  )
}
