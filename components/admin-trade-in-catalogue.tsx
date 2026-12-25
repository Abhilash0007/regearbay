'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Download,
  ImagePlus,
  LoaderCircle,
  Pencil,
  RefreshCw,
  Search,
  UploadCloud,
  X,
} from 'lucide-react'
import {
  bulkUpdateTradeInCatalogue,
  getAdminTradeInCatalogue,
  updateTradeInCatalogueDevice,
} from '@/app/actions/trade-in-catalogue'
import { uploadListingImages } from '@/lib/upload-listing-images'

type Device = {
  id: string
  category: string
  brand: string
  model: string
  variant: string
  basePrice: number | null
  imageUrl: string | null
  isActive: boolean
}

type CsvRow = {
  id: string
  category: string
  brand: string
  model: string
  variant: string
  basePrice: number | null
  imageUrl: string
}

function parseCsv(source: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let i = 0; i < source.length; i++) {
    const char = source[i]

    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"'
        i++
      } else if (char === '"') {
        quoted = false
      } else {
        cell += char
      }
    } else if (char === '"' && cell.length === 0) {
      quoted = true
    } else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n') {
      row.push(cell.replace(/\r$/, ''))
      if (row.some((value) => value.trim() !== '')) rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }

  if (quoted) throw new Error('The CSV contains an unclosed quotation mark.')

  row.push(cell.replace(/\r$/, ''))
  if (row.some((value) => value.trim() !== '')) rows.push(row)

  return rows
}

function csvCell(value: string | number | null): string {
  const text = value === null ? '' : String(value)
  return `"${text.replace(/"/g, '""')}"`
}

function downloadCsv(devices: Device[]) {
  const header = [
    'id',
    'category',
    'brand',
    'model',
    'variant',
    'base_price',
    'image_url',
  ]

  const lines = [
    header.map(csvCell).join(','),
    ...devices.map((device) =>
      [
        device.id,
        device.category,
        device.brand,
        device.model,
        device.variant,
        device.basePrice,
        device.imageUrl ?? '',
      ].map(csvCell).join(','),
    ),
  ]

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'regearbay-trade-in-catalogue.csv'
  anchor.click()
  URL.revokeObjectURL(url)
}

export function AdminTradeInCatalogue() {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const imageRef = useRef<HTMLInputElement>(null)

  const [devices, setDevices] = useState<Device[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [editing, setEditing] = useState<Device | null>(null)
  const [price, setPrice] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [csvRows, setCsvRows] = useState<CsvRow[] | null>(null)
  const [csvError, setCsvError] = useState('')
  const [importing, setImporting] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)

  async function loadCatalogue() {
    setLoading(true)
    setError('')
    const result = await getAdminTradeInCatalogue()
    if (result.ok) {
      setDevices(result.devices)
    } else {
      setError(result.message)
    }
    setLoading(false)
  }

  useEffect(() => {
    void loadCatalogue()
  }, [])

  const categories = useMemo(
    () => [...new Set(devices.map((device) => device.category))].sort(),
    [devices],
  )

  const filteredDevices = useMemo(() => {
    const query = search.trim().toLowerCase()

    return devices.filter((device) => {
      const matchesCategory =
        category === 'all' || device.category === category
      const matchesSearch =
        !query ||
        [
          device.category,
          device.brand,
          device.model,
          device.variant,
          device.id,
        ].some((value) => value.toLowerCase().includes(query))

      return matchesCategory && matchesSearch
    })
  }, [devices, search, category])

  function openEditor(device: Device) {
    setEditing(device)
    setPrice(device.basePrice === null ? '' : String(device.basePrice))
    setImageUrl(device.imageUrl ?? '')
    setNotice('')
    setError('')
  }

  async function saveDevice() {
    if (!editing) return

    const trimmedPrice = price.trim()
    const parsedPrice = trimmedPrice === '' ? null : Number(trimmedPrice)

    if (
      parsedPrice !== null &&
      (!Number.isSafeInteger(parsedPrice) || parsedPrice <= 0 || parsedPrice > 10000000)
    ) {
      setError('Enter a valid positive whole-number price, or leave it blank.')
      return
    }

    if (imageUrl.trim() && !/^https:\/\/\S+$/i.test(imageUrl.trim())) {
      setError('The image URL must begin with https://.')
      return
    }

    setSaving(true)
    setError('')

    const result = await updateTradeInCatalogueDevice({
      id: editing.id,
      basePrice: parsedPrice,
      imageUrl: imageUrl.trim(),
    })

    setSaving(false)

    if (!result.ok) {
      setError(result.message)
      return
    }

    setDevices((current) =>
      current.map((device) =>
        device.id === editing.id
          ? {
              ...device,
              basePrice: parsedPrice,
              imageUrl: imageUrl.trim() || null,
            }
          : device,
      ),
    )
    setEditing(null)
    setNotice('Catalogue device updated.')
    router.refresh()
  }

  async function handleImageUpload(file?: File) {
    if (!file || !editing) return

    setUploadingImage(true)
    setError('')

    try {
      const [url] = await uploadListingImages([file], 'trade-in-catalogue')
      if (!url) throw new Error('The image upload did not return a URL.')
      setImageUrl(url)
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : 'Image upload failed. Please try again.',
      )
    } finally {
      setUploadingImage(false)
      if (imageRef.current) imageRef.current.value = ''
    }
  }

  async function handleCsvFile(file?: File) {
    setCsvRows(null)
    setCsvError('')

    if (!file) return
    if (file.size > 1024 * 1024) {
      setCsvError('CSV must be smaller than 1 MB.')
      return
    }

    try {
      const parsed = parseCsv(await file.text())
      if (parsed.length < 2) throw new Error('The CSV has no device rows.')
      if (parsed.length > 1501) {
        throw new Error('The CSV exceeds the 1,500-row limit.')
      }

      const headers = parsed[0].map((value) => value.trim().toLowerCase())
      const expected = [
        'id',
        'category',
        'brand',
        'model',
        'variant',
        'base_price',
        'image_url',
      ]

      if (
        headers.length !== expected.length ||
        expected.some((header, index) => headers[index] !== header)
      ) {
        throw new Error(
          'CSV headers must be exactly: id, category, brand, model, variant, base_price, image_url.',
        )
      }

      const rows: CsvRow[] = parsed.slice(1).map((cells, index) => {
        if (cells.length !== expected.length) {
          throw new Error(`CSV row ${index + 2} has an incorrect number of columns.`)
        }

        const [id, rowCategory, brand, model, variant, rawPrice, rawImage] =
          cells.map((value) => value.trim())

        let basePrice: number | null = null

        if (rawPrice !== '') {
          basePrice = Number(rawPrice)
          if (
            !Number.isSafeInteger(basePrice) ||
            basePrice <= 0 ||
            basePrice > 10000000
          ) {
            throw new Error(`CSV row ${index + 2} has an invalid base_price.`)
          }
        }

        if (rawImage && !/^https:\/\/\S+$/i.test(rawImage)) {
          throw new Error(`CSV row ${index + 2} has an image URL that is not HTTPS.`)
        }

        if (!id || !rowCategory || !brand || !model || !variant) {
          throw new Error(`CSV row ${index + 2} is missing a required identity field.`)
        }

        return {
          id,
          category: rowCategory,
          brand,
          model,
          variant,
          basePrice,
          imageUrl: rawImage,
        }
      })

      const ids = rows.map((row) => row.id)
      if (new Set(ids).size !== ids.length) {
        throw new Error('The CSV contains duplicate device IDs.')
      }

      setCsvRows(rows)
    } catch (parseError) {
      setCsvError(
        parseError instanceof Error ? parseError.message : 'Could not read this CSV.',
      )
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function applyCsv() {
    if (!csvRows) return

    setImporting(true)
    setCsvError('')

    const result = await bulkUpdateTradeInCatalogue(csvRows)

    setImporting(false)

    if (!result.ok) {
      setCsvError(result.message)
      return
    }

    setCsvRows(null)
    setNotice(`${result.updated} catalogue devices updated successfully.`)
    await loadCatalogue()
    router.refresh()
  }

  return (
    <section className="trade-in-catalogue-admin">
      <div className="trade-in-catalogue-toolbar">
        <div>
          <h2>Device catalogue</h2>
          <p>
            Configure indicative values and product photos. Base price means
            the estimate for a device in Good condition.
          </p>
        </div>

        <div className="trade-in-catalogue-tools">
          <button
            type="button"
            className="button button-light"
            onClick={() => downloadCsv(devices)}
            disabled={!devices.length || loading}
          >
            <Download size={16} /> Export CSV
          </button>
          <button
            type="button"
            className="button button-light"
            onClick={() => fileRef.current?.click()}
            disabled={loading}
          >
            <UploadCloud size={16} /> Import CSV
          </button>
          <button
            type="button"
            className="button button-light"
            onClick={() => void loadCatalogue()}
            disabled={loading}
            aria-label="Refresh catalogue"
          >
            <RefreshCw size={16} />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(event) => void handleCsvFile(event.target.files?.[0])}
          />
        </div>
      </div>

      <div className="trade-in-catalogue-summary">
        <span><strong>{devices.length.toLocaleString('en-IN')}</strong> devices</span>
        <span>
          <strong>{devices.filter((device) => device.basePrice !== null).length.toLocaleString('en-IN')}</strong>
          {' '}with prices
        </span>
        <span>
          <strong>{devices.filter((device) => device.imageUrl).length.toLocaleString('en-IN')}</strong>
          {' '}with photos
        </span>
      </div>

      {notice && <p className="form-success" role="status">{notice}</p>}
      {error && !editing && <p className="form-error" role="alert">{error}</p>}
      {csvError && <p className="form-error" role="alert">{csvError}</p>}

      {csvRows && (
        <div className="trade-in-csv-preview">
          <div>
            <h3>Review CSV import</h3>
            <p>
              {csvRows.length.toLocaleString('en-IN')} rows are ready.
              Existing catalogue prices and photos will be replaced by the
              values in this file. Blank values will clear them.
            </p>
            <p>
              This import changes prices and photos only. Device identities
              cannot be changed.
            </p>
          </div>
          <div className="trade-in-catalogue-tools">
            <button
              type="button"
              className="button button-light"
              onClick={() => setCsvRows(null)}
              disabled={importing}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button button-dark"
              onClick={() => void applyCsv()}
              disabled={importing}
            >
              {importing ? <LoaderCircle className="spinner" size={16} /> : <UploadCloud size={16} />}
              Apply {csvRows.length.toLocaleString('en-IN')} rows
            </button>
          </div>
        </div>
      )}

      <div className="trade-in-catalogue-filters">
        <label className="trade-in-catalogue-search">
          <Search size={17} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search brand, model, variant or ID"
          />
        </label>

        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          aria-label="Filter by category"
        >
          <option value="all">All categories</option>
          {categories.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="trade-in-catalogue-loading">
          <LoaderCircle className="spinner" size={20} /> Loading device catalogue…
        </p>
      ) : filteredDevices.length === 0 ? (
        <p className="review-empty">No catalogue devices match this search.</p>
      ) : (
        <div className="trade-in-catalogue-list">
          {filteredDevices.map((device) => (
            <article className="trade-in-catalogue-row" key={device.id}>
              <div className="trade-in-catalogue-thumb">
                {device.imageUrl ? (
                  <img src={device.imageUrl} alt="" />
                ) : (
                  <ImagePlus size={23} />
                )}
              </div>

              <div className="trade-in-catalogue-device">
                <strong>{device.brand} {device.model}</strong>
                <span>{device.variant}</span>
                <small>{device.category} · ID: {device.id}</small>
              </div>

              <div className="trade-in-catalogue-price">
                {device.basePrice === null
                  ? <span className="catalogue-unpriced">Price not set</span>
                  : <strong>{new Intl.NumberFormat('en-IN', {
                      style: 'currency',
                      currency: 'INR',
                      maximumFractionDigits: 0,
                    }).format(device.basePrice)}</strong>}
                <small>{device.imageUrl ? 'Photo added' : 'No photo'}</small>
              </div>

              <button
                type="button"
                className="button button-light"
                onClick={() => openEditor(device)}
              >
                <Pencil size={15} /> Edit
              </button>
            </article>
          ))}
        </div>
      )}

      <p className="trade-in-catalogue-count">
        Showing {filteredDevices.length.toLocaleString('en-IN')} of {devices.length.toLocaleString('en-IN')} devices
      </p>

      {editing && (
        <div className="trade-in-catalogue-modal" role="presentation">
          <section
            className="trade-in-catalogue-editor"
            role="dialog"
            aria-modal="true"
            aria-labelledby="catalogue-editor-title"
          >
            <div className="trade-in-catalogue-editor-heading">
              <div>
                <p className="section-kicker">CATALOGUE EDITOR</p>
                <h3 id="catalogue-editor-title">Edit device</h3>
                <p>{editing.brand} {editing.model} · {editing.variant}</p>
              </div>
              <button
                type="button"
                className="button button-light"
                onClick={() => setEditing(null)}
                disabled={saving || uploadingImage}
                aria-label="Close editor"
              >
                <X size={18} />
              </button>
            </div>

            {imageUrl && (
              <div className="trade-in-catalogue-image-preview">
                <img src={imageUrl} alt={`${editing.brand} ${editing.model}`} />
              </div>
            )}

            <label>
              Good-condition base price (₹)
              <input
                type="number"
                min="1"
                max="10000000"
                step="1"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                placeholder="Leave blank until verified"
              />
            </label>

            <p className="trade-in-catalogue-help">
              This is the reference price for Good condition. The customer
              estimate is adjusted according to the selected condition.
            </p>

            <label>
              Product image URL
              <input
                type="url"
                value={imageUrl}
                onChange={(event) => setImageUrl(event.target.value)}
                placeholder="https://..."
              />
            </label>

            <input
              ref={imageRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              hidden
              onChange={(event) => void handleImageUpload(event.target.files?.[0])}
            />

            <button
              type="button"
              className="button button-light"
              onClick={() => imageRef.current?.click()}
              disabled={uploadingImage || saving}
            >
              {uploadingImage
                ? <LoaderCircle className="spinner" size={16} />
                : <ImagePlus size={16} />}
              Upload product photo
            </button>

            {error && <p className="form-error" role="alert">{error}</p>}

            <div className="trade-in-catalogue-editor-actions">
              <button
                type="button"
                className="button button-light"
                onClick={() => setEditing(null)}
                disabled={saving || uploadingImage}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button-dark"
                onClick={() => void saveDevice()}
                disabled={saving || uploadingImage}
              >
                {saving ? <LoaderCircle className="spinner" size={16} /> : null}
                Save device
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}
