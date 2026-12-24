import { useCallback, useEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react'
import {
  Aperture,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  CircleHelp,
  FolderPlus,
  ImagePlus,
  Images,
  Layers3,
  LayoutDashboard,
  Maximize,
  Monitor,
  MoveDiagonal,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X
} from 'lucide-react'
import CanvasStage from './components/CanvasStage'
import type { AppSettings, BackdropStyle, LibraryImage, MotionDirection } from '@shared/types'
import { DEFAULT_SETTINGS } from '@shared/types'

type View = 'studio' | 'library' | 'customize'

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function RangeControl({
  label,
  detail,
  value,
  minimum,
  maximum,
  suffix,
  onChange
}: {
  label: string
  detail: string
  value: number
  minimum: number
  maximum: number
  suffix?: string
  onChange: (value: number) => void
}) {
  return (
    <div className="range-control">
      <div className="range-heading">
        <div>
          <span className="range-label">{label}</span>
          <span className="range-detail">{detail}</span>
        </div>
        <span className="range-value">{value}{suffix ?? ''}</span>
      </div>
      <input
        className="range-input"
        style={{ '--range-progress': (((value - minimum) / (maximum - minimum)) * 100) + '%' } as CSSProperties & { '--range-progress': string }}
        type="range"
        min={minimum}
        max={maximum}
        value={value}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
      />
      <div className="range-ends">
        <span>{minimum}{suffix ?? ''}</span>
        <span>{maximum}{suffix ?? ''}</span>
      </div>
    </div>
  )
}

function DirectionPicker({
  value,
  onChange
}: {
  value: MotionDirection
  onChange: (value: MotionDirection) => void
}) {
  const directions: { value: MotionDirection; label: string; icon: typeof ArrowUp }[] = [
    { value: 'up', label: 'Up', icon: ArrowUp },
    { value: 'down', label: 'Down', icon: ArrowDown },
    { value: 'diagonal', label: 'Diagonal', icon: MoveDiagonal }
  ]

  return (
    <div className="direction-picker">
      {directions.map((direction) => {
        const Icon = direction.icon
        return (
          <button
            key={direction.value}
            className={'direction-option' + (value === direction.value ? ' selected' : '')}
            onClick={() => onChange(direction.value)}
          >
            <Icon size={16} strokeWidth={1.8} />
            <span>{direction.label}</span>
            {value === direction.value && <Check size={13} className="direction-check" />}
          </button>
        )
      })}
    </div>
  )
}

function BackdropPicker({
  value,
  onChange
}: {
  value: BackdropStyle
  onChange: (value: BackdropStyle) => void
}) {
  const choices: { value: BackdropStyle; label: string; color: string }[] = [
    { value: 'midnight', label: 'Midnight', color: '#151925' },
    { value: 'charcoal', label: 'Charcoal', color: '#28282b' },
    { value: 'warm', label: 'Warm', color: '#322b26' }
  ]

  return (
    <div className="backdrop-picker">
      {choices.map((choice) => (
        <button
          key={choice.value}
          className={'backdrop-option' + (value === choice.value ? ' selected' : '')}
          onClick={() => onChange(choice.value)}
        >
          <span className="backdrop-swatch" style={{ background: choice.color }} />
          <span>{choice.label}</span>
          {value === choice.value && <Check size={13} />}
        </button>
      ))}
    </div>
  )
}

function App() {
  const [activeView, setActiveView] = useState<View>('studio')
  const [images, setImages] = useState<LibraryImage[]>([])
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [playing, setPlaying] = useState(true)
  const [immersive, setImmersive] = useState(false)
  const [chromeVisible, setChromeVisible] = useState(true)
  const [dragging, setDragging] = useState(false)
  const [ready, setReady] = useState(false)
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const hideChromeTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    let cancelled = false

    Promise.all([window.pinscape.getLibrary(), window.pinscape.getSettings()])
      .then(([savedImages, savedSettings]) => {
        if (cancelled) return
        setImages(savedImages)
        setSettings(savedSettings)
        setReady(true)
      })
      .catch(() => {
        if (cancelled) return
        setError('PinScape could not load its local library. Restart the app and try again.')
        setReady(true)
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    const timer = window.setTimeout(() => {
      window.pinscape.saveSettings(settings).catch(() => {
        setError('Your latest settings could not be saved.')
      })
    }, 260)

    return () => window.clearTimeout(timer)
  }, [settings, ready])

  const updateSetting = useCallback(<K extends keyof AppSettings,>(key: K, value: AppSettings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }))
  }, [])

  const importImages = useCallback(async () => {
    setImporting(true)
    setError('')
    try {
      const nextImages = await window.pinscape.importImages()
      setImages(nextImages)
      if (nextImages.length > 0) setActiveView('studio')
    } catch {
      setError('We could not import those images. Please try again.')
    } finally {
      setImporting(false)
    }
  }, [])

  const importDroppedFiles = useCallback(async (files: File[]) => {
    const supported = files.filter((file) => file.type.startsWith('image/'))
    if (supported.length === 0) return

    setImporting(true)
    setError('')
    try {
      const nextImages = await window.pinscape.importDroppedFiles(supported)
      setImages(nextImages)
      if (nextImages.length > 0) setActiveView('studio')
    } catch {
      setError('We could not import the dropped files.')
    } finally {
      setImporting(false)
    }
  }, [])

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    void importDroppedFiles(Array.from(event.dataTransfer.files))
  }

  const removeImage = async (image: LibraryImage) => {
    const confirmed = window.confirm(
      'Remove ' + image.name + ' from your PinScape library? The original file will not be affected.'
    )
    if (!confirmed) return

    try {
      setImages(await window.pinscape.removeImage(image.id))
    } catch {
      setError('That image could not be removed.')
    }
  }

  const clearLibrary = async () => {
    const confirmed = window.confirm(
      'Remove all images from your PinScape library? Original files will not be affected.'
    )
    if (!confirmed) return

    try {
      setImages(await window.pinscape.clearLibrary())
    } catch {
      setError('The library could not be cleared.')
    }
  }

  const exitScreensaver = useCallback(() => {
    setImmersive(false)
    setChromeVisible(true)
    window.clearTimeout(hideChromeTimer.current)
    void window.pinscape.setFullscreen(false)
  }, [])

  const enterScreensaver = async () => {
    if (images.length === 0) {
      setActiveView('library')
      setError('Add a few images before launching your screensaver.')
      return
    }

    try {
      await window.pinscape.setFullscreen(true)
      setActiveView('studio')
      setChromeVisible(true)
      setImmersive(true)
    } catch {
      setError('Full-screen mode could not be started.')
    }
  }

  const revealImmersiveControls = () => {
    setChromeVisible(true)
    window.clearTimeout(hideChromeTimer.current)
    hideChromeTimer.current = window.setTimeout(() => setChromeVisible(false), 2600)
  }

  useEffect(() => {
    if (!immersive) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') exitScreensaver()
      if (event.code === 'Space') {
        event.preventDefault()
        setPlaying((current) => !current)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    revealImmersiveControls()
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [immersive, exitScreensaver])

  const filteredImages = images.filter((image) =>
    image.name.toLowerCase().includes(search.toLowerCase())
  )

  if (!ready) {
    return (
      <div className="loading-screen">
        <div className="brand-mark large"><Aperture size={23} /></div>
        <span>Opening your space…</span>
      </div>
    )
  }

  if (immersive) {
    return (
      <div className="immersive-view" onMouseMove={revealImmersiveControls}>
        <CanvasStage images={images} settings={settings} playing={playing} />
        <div className={'immersive-chrome' + (chromeVisible ? ' visible' : '')}>
          <div className="immersive-brand">
            <span className="mini-brand-mark"><Aperture size={14} /></span>
            <span>PinScape</span>
            <span className="immersive-separator" />
            <span className="immersive-caption">SCREENSAVER</span>
          </div>
          <div className="immersive-actions">
            <button className="immersive-button" onClick={() => setPlaying((current) => !current)}>
              {playing ? <Pause size={16} /> : <Play size={16} />}
              <span>{playing ? 'Pause' : 'Resume'}</span>
            </button>
            <button className="immersive-button exit-button" onClick={exitScreensaver}>
              <X size={16} />
              <span>Exit</span>
            </button>
          </div>
        </div>
        <div className="immersive-footer">
          <span>{images.length} images in rotation</span>
          <span>Press ESC to return</span>
        </div>
      </div>
    )
  }

  return (
    <div
      className={'app-shell' + (dragging ? ' is-dragging' : '')}
      onDragOver={(event) => {
        if (Array.from(event.dataTransfer.types).includes('Files')) {
          event.preventDefault()
          setDragging(true)
        }
      }}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setDragging(false)
      }}
      onDrop={handleDrop}
    >
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><Aperture size={19} strokeWidth={1.8} /></div>
          <div className="brand-copy">
            <span className="brand-name">PinScape</span>
            <span className="brand-caption">A living image space</span>
          </div>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="sidebar-nav">
          <button className={'nav-link' + (activeView === 'studio' ? ' active' : '')} onClick={() => setActiveView('studio')}>
            <LayoutDashboard size={17} strokeWidth={1.8} />
            <span>Studio</span>
            {activeView === 'studio' && <ChevronRight size={14} className="nav-indicator" />}
          </button>
          <button className={'nav-link' + (activeView === 'library' ? ' active' : '')} onClick={() => setActiveView('library')}>
            <Images size={17} strokeWidth={1.8} />
            <span>Image library</span>
            <span className="nav-count">{images.length}</span>
          </button>
          <button className={'nav-link' + (activeView === 'customize' ? ' active' : '')} onClick={() => setActiveView('customize')}>
            <SlidersHorizontal size={17} strokeWidth={1.8} />
            <span>Customize</span>
          </button>
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-library-card">
          <div className="library-card-icon"><Layers3 size={16} /></div>
          <div className="library-card-copy">
            <strong>{images.length} {images.length === 1 ? 'image' : 'images'}</strong>
            <span>Stored on this device</span>
          </div>
          <span className="local-dot" />
        </div>

        <div className="sidebar-bottom">
          <div className="local-status"><span className="status-dot" /> Local library connected</div>
          <div className="sidebar-version">EARLY ACCESS <span>·</span> 0.1.0</div>
        </div>
      </aside>

      <main className="main-panel">
        <header className="app-topbar">
          <div className="breadcrumb">
            <span>PinScape</span>
            <ChevronRight size={13} />
            <strong>{activeView === 'studio' ? 'Studio' : activeView === 'library' ? 'Image library' : 'Customize'}</strong>
          </div>
          <div className="topbar-actions">
            <div className="local-pill"><span /> Saved locally</div>
            <button className="topbar-icon-button" title="Help and information" onClick={() => setError('Your images stay on this device. Pinterest connection is planned for a future version.')}>
              <CircleHelp size={17} />
            </button>
            <div className="avatar">F</div>
          </div>
        </header>

        {error && (
          <div className="notice" role="status">
            <span>{error}</span>
            <button onClick={() => setError('')} aria-label="Dismiss notice"><X size={15} /></button>
          </div>
        )}

        {activeView === 'studio' && (
          <div className="page-content studio-page">
            <div className="page-heading">
              <div>
                <div className="eyebrow">YOUR PERSONAL CANVAS</div>
                <h1>A little space to drift.</h1>
                <p>Bring your favourite images together and let them find their own rhythm.</p>
              </div>
              <div className="heading-actions">
                <button className="button button-secondary" onClick={() => setActiveView('library')}>
                  <Images size={16} /> Manage library
                </button>
                <button className="button button-primary" onClick={enterScreensaver}>
                  <Maximize size={16} /> Launch screensaver
                </button>
              </div>
            </div>

            <div className="studio-layout">
              <section className="preview-section">
                <div className="preview-frame">
                  <CanvasStage images={images} settings={settings} playing={playing} />
                  <div className="preview-topline">
                    <div className="preview-live"><span className="live-dot" /> LIVE PREVIEW</div>
                    <div className="preview-image-count">{images.length} {images.length === 1 ? 'image' : 'images'} · {playing ? 'In motion' : 'Paused'}</div>
                  </div>
                  {images.length === 0 && (
                    <div className="preview-empty">
                      <div className="preview-empty-mark"><ImagePlus size={22} /></div>
                      <h2>Your canvas is waiting.</h2>
                      <p>Add a few images to see them move through your space.</p>
                      <button className="button button-primary" onClick={importImages}>
                        <Plus size={16} /> Add your first images
                      </button>
                    </div>
                  )}
                  <div className="preview-bottomline">
                    <div className="preview-mode"><Monitor size={14} /> AMBIENT DISPLAY</div>
                    <div className="preview-controls">
                      <button className="preview-control-button" onClick={() => setPlaying((current) => !current)} title={playing ? 'Pause preview' : 'Play preview'}>
                        {playing ? <Pause size={15} /> : <Play size={15} />}
                      </button>
                      <button className="preview-control-button" onClick={enterScreensaver} title="Launch full screen">
                        <Maximize size={15} />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="preview-footnote">
                  <span><span className="footnote-dot" /> {images.length > 0 ? 'Your collection is ready to play' : 'No images added yet'}</span>
                  <button className="subtle-link" onClick={() => setActiveView('customize')}>Fine-tune the movement <ChevronRight size={13} /></button>
                </div>
              </section>

              <aside className="quick-panel">
                <div className="panel-heading">
                  <div>
                    <span className="panel-kicker">MOVEMENT</span>
                    <h2>Make it yours</h2>
                  </div>
                  <button className="panel-icon-button" onClick={() => setSettings(DEFAULT_SETTINGS)} title="Reset settings"><RotateCcw size={15} /></button>
                </div>

                <div className="quick-control-block">
                  <span className="control-title">Direction</span>
                  <DirectionPicker value={settings.direction} onChange={(value) => updateSetting('direction', value)} />
                </div>
                <div className="quick-control-block">
                  <RangeControl label="Movement speed" detail="A slower drift feels more ambient" value={settings.speed} minimum={5} maximum={90} onChange={(value) => updateSetting('speed', value)} />
                </div>
                <div className="quick-control-block">
                  <RangeControl label="Depth" detail="Separate near and far layers" value={settings.depth} minimum={0} maximum={100} suffix="%" onChange={(value) => updateSetting('depth', value)} />
                </div>
                <button className="panel-footer-link" onClick={() => setActiveView('customize')}>
                  All display settings <ChevronRight size={15} />
                </button>
              </aside>
            </div>

            <div className="studio-bottom-row">
              <div className="bottom-note-icon"><Sparkles size={16} /></div>
              <div className="bottom-note-copy">
                <strong>A calmer kind of screensaver.</strong>
                <span>Every layer moves at its own pace, giving your images a little more room to breathe.</span>
              </div>
              <span className="bottom-note-meta">MADE FOR YOUR DESKTOP</span>
            </div>
          </div>
        )}

        {activeView === 'library' && (
          <div className="page-content library-page">
            <div className="page-heading library-heading">
              <div>
                <div className="eyebrow">YOUR LOCAL COLLECTION</div>
                <h1>Image library</h1>
                <p>Everything in your rotation, kept neatly on this device.</p>
              </div>
              <button className="button button-primary" onClick={importImages} disabled={importing}>
                <Plus size={16} /> {importing ? 'Importing…' : 'Import images'}
              </button>
            </div>

            <div className="library-toolbar">
              <div className="library-total"><strong>{images.length}</strong> {images.length === 1 ? 'image' : 'images'} in your collection</div>
              <div className="library-toolbar-actions">
                <label className="search-box">
                  <span className="search-symbol">⌕</span>
                  <input value={search} onChange={(event) => setSearch(event.currentTarget.value)} placeholder="Find an image…" />
                </label>
                {images.length > 0 && <button className="text-action danger-text" onClick={clearLibrary}><Trash2 size={14} /> Clear all</button>}
              </div>
            </div>

            {images.length === 0 ? (
              <div className="library-empty">
                <div className="library-empty-icon"><FolderPlus size={24} /></div>
                <h2>Start collecting your images.</h2>
                <p>Choose photographs, artwork, screenshots or inspiration from your computer. PinScape keeps a separate local copy so your original files stay untouched.</p>
                <button className="button button-primary" onClick={importImages}><Upload size={16} /> Choose images</button>
                <span className="drop-hint">You can also drag and drop files anywhere in this window.</span>
              </div>
            ) : filteredImages.length === 0 ? (
              <div className="no-results">No images match “{search}”.</div>
            ) : (
              <div className="library-grid">
                {filteredImages.map((image) => (
                  <article className="library-image-card" key={image.id}>
                    <div className="library-image-frame">
                      <img src={image.url} alt={image.name} loading="lazy" />
                      <button className="image-remove-button" onClick={() => void removeImage(image)} title="Remove image" aria-label={'Remove ' + image.name}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="library-image-meta">
                      <span className="library-image-name" title={image.name}>{image.name}</span>
                      <span className="library-image-size">{formatSize(image.size)}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="library-footnote"><Check size={14} /> Images are copied into PinScape's local library. Your original files are never modified.</div>
          </div>
        )}

        {activeView === 'customize' && (
          <div className="page-content customize-page">
            <div className="page-heading">
              <div>
                <div className="eyebrow">THE DETAILS</div>
                <h1>Set the atmosphere.</h1>
                <p>Shape the movement, scale and feel of your image space.</p>
              </div>
              <button className="button button-secondary" onClick={() => setSettings(DEFAULT_SETTINGS)}><RotateCcw size={15} /> Reset all</button>
            </div>

            <div className="customize-layout">
              <section className="settings-column">
                <div className="settings-card">
                  <div className="settings-card-heading">
                    <div className="settings-icon"><MoveDiagonal size={17} /></div>
                    <div><h2>Movement</h2><p>Choose how your collection travels.</p></div>
                  </div>
                  <div className="settings-content">
                    <div className="settings-field">
                      <span className="control-title">Direction</span>
                      <DirectionPicker value={settings.direction} onChange={(value) => updateSetting('direction', value)} />
                    </div>
                    <RangeControl label="Speed" detail="How quickly the images move across the canvas" value={settings.speed} minimum={5} maximum={90} onChange={(value) => updateSetting('speed', value)} />
                    <div className="settings-hint"><CircleHelp size={14} /> Lower speeds create a quieter, more relaxed atmosphere.</div>
                  </div>
                </div>

                <div className="settings-card">
                  <div className="settings-card-heading">
                    <div className="settings-icon"><Layers3 size={17} /></div>
                    <div><h2>Depth & scale</h2><p>Give the composition a sense of distance.</p></div>
                  </div>
                  <div className="settings-content settings-stack">
                    <RangeControl label="Depth" detail="Distance between the closest and farthest layers" value={settings.depth} minimum={0} maximum={100} suffix="%" onChange={(value) => updateSetting('depth', value)} />
                    <RangeControl label="Base image size" detail="Overall scale of the photographs" value={settings.imageSize} minimum={90} maximum={330} suffix=" px" onChange={(value) => updateSetting('imageSize', value)} />
                    <RangeControl label="Size variation" detail="How much individual images differ in size" value={settings.variation} minimum={0} maximum={100} suffix="%" onChange={(value) => updateSetting('variation', value)} />
                    <RangeControl label="Scene density" detail="How many images are visible at once" value={settings.density} minimum={6} maximum={32} onChange={(value) => updateSetting('density', value)} />
                  </div>
                </div>

                <div className="settings-card">
                  <div className="settings-card-heading">
                    <div className="settings-icon"><Aperture size={17} /></div>
                    <div><h2>Appearance</h2><p>Set the backdrop and image character.</p></div>
                  </div>
                  <div className="settings-content settings-stack">
                    <div className="settings-field">
                      <span className="control-title">Background tone</span>
                      <BackdropPicker value={settings.backdrop} onChange={(value) => updateSetting('backdrop', value)} />
                    </div>
                    <label className="toggle-row">
                      <span className="toggle-copy"><strong>Natural rotation</strong><small>Add a subtle, random angle to each image.</small></span>
                      <input type="checkbox" checked={settings.randomRotation} onChange={(event) => updateSetting('randomRotation', event.currentTarget.checked)} />
                      <span className="toggle-track" />
                    </label>
                  </div>
                </div>
              </section>

              <aside className="customize-preview-column">
                <div className="customize-preview-card">
                  <div className="customize-preview-head">
                    <div><span className="panel-kicker">LIVE PREVIEW</span><strong>Your current atmosphere</strong></div>
                    <span className="preview-status-dot" />
                  </div>
                  <div className="customize-preview-stage">
                    <CanvasStage images={images} settings={settings} playing={playing} />
                    {images.length === 0 && <div className="mini-preview-empty"><Images size={22} /><span>Add images to preview your settings.</span></div>}
                  </div>
                  <div className="customize-preview-footer">
                    <span>{settings.direction === 'up' ? 'Moving upward' : settings.direction === 'down' ? 'Moving downward' : 'Drifting diagonally'}</span>
                    <span>{settings.speed}% speed</span>
                  </div>
                </div>
                <div className="tip-card">
                  <div className="tip-icon"><Sparkles size={16} /></div>
                  <strong>A starting point</strong>
                  <p>Try diagonal movement, medium depth and a slower speed for a soft, layered feeling.</p>
                  <button onClick={() => setSettings({ ...DEFAULT_SETTINGS, speed: 24, depth: 78, variation: 56 })}>Try a softer preset <ChevronRight size={14} /></button>
                </div>
                <div className="privacy-note"><Check size={15} /><span>All preferences save automatically on this device.</span></div>
              </aside>
            </div>
          </div>
        )}
      </main>

      {dragging && (
        <div className="global-drop-overlay">
          <div className="global-drop-card">
            <div className="drop-icon"><Upload size={24} /></div>
            <h2>Drop them into PinScape.</h2>
            <p>Your images will be added to your local library.</p>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
