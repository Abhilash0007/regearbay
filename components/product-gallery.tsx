'use client'

import { useState } from 'react'

export function ProductGallery({ title, images }: { title: string; images: string[] }) {
  const [activeImage, setActiveImage] = useState(images[0] || '/camera-hero.png')

  return (
    <div className="product-gallery">
      <div className="gallery-main"><img src={activeImage} alt={title} /></div>
      {images.length > 1 && <div className="gallery-thumbs" aria-label="More product photos">{images.map((image, index) => <button type="button" key={image} className={`gallery-thumb${activeImage === image ? ' selected' : ''}`} aria-label={`Show photo ${index + 1} of ${title}`} aria-pressed={activeImage === image} onClick={() => setActiveImage(image)}><img src={image} alt="" /></button>)}</div>}
    </div>
  )
}
