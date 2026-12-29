import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Scan, ScanQrCode } from 'lucide-react'
import { scannedCode, shopCode } from './shopCode'

async function decoder() {
  const { default: jsQR } = await import('jsqr')
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('No image reader')
  return (image: HTMLVideoElement | HTMLImageElement) => {
    const [width, height] = image instanceof HTMLVideoElement
      ? [image.videoWidth, image.videoHeight] : [image.naturalWidth, image.naturalHeight]
    if (!width || !height) return null
    const scale = Math.min(1, (image instanceof HTMLVideoElement ? 720 : 1800) / Math.max(width, height))
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const frame = context.getImageData(0, 0, canvas.width, canvas.height)
    return jsQR(frame.data, frame.width, frame.height, { inversionAttempts: 'dontInvert' })?.data
  }
}

const unreadable = 'Couldn’t read a GRIDGO sign. Try another photo or type the code.'
const cameraError = 'Camera unavailable. Choose a photo or type the code.'

export function Scanner({ unknown }: { unknown: boolean }) {
  const navigate = useNavigate()
  const video = useRef<HTMLVideoElement>(null)
  const photo = useRef<HTMLInputElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [source, setSource] = useState<'camera' | File | null>(null)
  const [invalidCode, setInvalidCode] = useState(false)
  const [message, setMessage] = useState(unknown ? 'Shop code not found. Scan again or type the code.' : '')

  useEffect(() => {
    if (!source) return
    let stopped = false
    let stream: MediaStream | undefined
    let timer: number | undefined
    const preview = video.current!
    function stop() {
      stopped = true
      window.clearTimeout(timer)
      stream?.getTracks().forEach(track => track.stop())
      if (stream && preview.srcObject === stream) preview.srcObject = null
    }
    function finish(data?: string | null) {
      if (stopped) return
      stop()
      setSource(null)
      const code = data && scannedCode(data)
      if (code) navigate('/s/' + code, { state: { scan: true } })
      else setMessage(unreadable)
    }
    function fail() {
      if (stopped) return
      stop()
      setSource(null)
      setMessage(source === 'camera' ? cameraError : unreadable)
    }
    async function read(file: File | 'camera') {
      if (file !== 'camera') {
        const image = new Image()
        image.src = URL.createObjectURL(file)
        try {
          const [decode] = await Promise.all([decoder(), image.decode()])
          if (!stopped) finish(decode(image))
        } finally {
          URL.revokeObjectURL(image.src)
        }
        return
      }
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      if (stopped) return stop()
      preview.srcObject = stream
      const [decode] = await Promise.all([decoder(), preview.play()])
      function readFrame() {
        if (stopped) return
        try {
          const data = decode(preview)
          if (data) finish(data)
          else timer = window.setTimeout(readFrame, 200)
        } catch { fail() }
      }
      readFrame()
    }
    void read(source).catch(fail)
    document.addEventListener('visibilitychange', stopWhenHidden)
    function stopWhenHidden() {
      if (document.hidden && source === 'camera') {
        stop()
        setSource(null)
      }
    }
    return () => {
      stop()
      document.removeEventListener('visibilitychange', stopWhenHidden)
    }
  }, [navigate, source])

  function submit(event: FormEvent) {
    event.preventDefault()
    const code = shopCode(input.current!.value)
    if (code) navigate('/s/' + code)
    else {
      setInvalidCode(true)
      input.current?.focus()
    }
  }

  return (
    <>
      <h1>Scan a shop’s QR</h1>
      <p role="status">{message || 'Point at the QR on the shop’s counter.'}</p>
      <div className="sign-camera">
        <video ref={video} playsInline muted aria-label="Camera preview" />
        {source === 'camera' ? <Scan size={160} strokeWidth={1} aria-hidden="true" />
          : <ScanQrCode size={96} aria-hidden="true" />}
        <button className="sign-action" onClick={() => {
          setMessage('')
          setSource(source === 'camera' ? null : 'camera')
        }}>{source === 'camera' ? 'Stop camera' : 'Open camera'}</button>
      </div>
      <div className="sign-options">
        <button type="button" onClick={() => { setSource(null); photo.current?.click() }}>
          {source instanceof File ? 'Reading photo…' : 'Choose a photo'}
        </button>
        <input hidden type="file" accept="image/*" ref={photo} onChange={event => {
          const file = event.target.files?.[0]
          if (file) { setMessage(''); setSource(file) }
          event.target.value = ''
        }} />
        <button onClick={() => { setSource(null); input.current?.focus() }}>Enter shop code</button>
      </div>
      <form onSubmit={submit}>
        <label htmlFor="shop-code">Shop code</label>
        <p id="code-hint" aria-live="polite">
          {invalidCode ? 'Enter two letters and four digits, like XX-0000.' : 'It’s under the QR on the counter sign.'}
        </p>
        <input id="shop-code" ref={input} placeholder="XX-0000" autoComplete="off" autoCapitalize="characters"
          aria-invalid={invalidCode} aria-describedby="code-hint" onChange={() => setInvalidCode(false)}
          spellCheck="false" onFocus={() => setSource(null)} />
        <button className="sign-action">Open the shop</button>
      </form>
      <Link className="sign-text" reloadDocument to="/">Home</Link>
    </>
  )
}
