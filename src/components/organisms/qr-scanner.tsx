'use client'

import {
  type CardCodeLookupResult,
  findCardByPublicCodeAction,
} from '@/app/(admin)/admin/escanear/actions'
import { Alert } from '@/components/atoms/alert'
import { Button } from '@/components/atoms/button'
import { ManualCardCodeForm } from '@/components/molecules/manual-card-code-form'
import { normalizePublicCode } from '@/domain/loyalty/public-code'
import { Flashlight, RefreshCw } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type QrScannerLibrary from 'qr-scanner'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'

import {
  type CameraFailure,
  mapCameraFailure,
  type ScanGate,
  shouldResolveScan,
} from './qr-scanner-logic'

/** Scans wallet QR codes and resolves them to protected customer records. */
export function QrScanner(): React.JSX.Element {
  const router = useRouter()
  const videoRef = useRef<HTMLVideoElement>(null)
  const scannerRef = useRef<QrScannerLibrary | null>(null)
  const gateRef = useRef<ScanGate>({ lastCode: null, resolving: false })
  const [cameraFailure, setCameraFailure] = useState<CameraFailure | null>(null)
  const [cameraReady, setCameraReady] = useState(false)
  const [flashAvailable, setFlashAvailable] = useState(false)
  const [flashEnabled, setFlashEnabled] = useState(false)
  const [lookupResult, setLookupResult] = useState<CardCodeLookupResult | null>(
    null
  )
  const [isPending, startTransition] = useTransition()

  const resolveCode = useCallback(
    async (raw: string, fromCamera = false): Promise<void> => {
      const publicCode = normalizePublicCode(raw)
      if (!publicCode) {
        setLookupResult({
          message: 'Código no reconocido.',
          status: 'invalid',
        })
        return
      }
      if (!shouldResolveScan(gateRef.current, publicCode)) return

      gateRef.current = { lastCode: publicCode, resolving: true }
      setLookupResult(null)
      try {
        await scannerRef.current?.pause()
      } catch {
        // A manual lookup can arrive before the camera has fully started.
      }
      if (fromCamera) navigator.vibrate?.(80)

      startTransition(async () => {
        try {
          const result = await findCardByPublicCodeAction(publicCode)
          if (result.status === 'found') {
            router.push(`/admin/clientes/${result.customerId}?sellar=1`)
            return
          }
          setLookupResult(result)
        } catch {
          setLookupResult({
            message: 'No pudimos buscar la tarjeta. Intenta de nuevo.',
            status: 'not_found',
          })
        } finally {
          gateRef.current.resolving = false
        }
      })
    },
    [router]
  )

  useEffect((): (() => void) => {
    let disposed = false

    /**
     * Loads qr-scanner in the browser and starts the preferred rear camera.
     */
    async function startCamera(): Promise<void> {
      if (!window.isSecureContext) {
        setCameraFailure(mapCameraFailure(null, false))
        return
      }
      try {
        const { default: QrScannerConstructor } = await import('qr-scanner')
        if (!(await QrScannerConstructor.hasCamera())) {
          throw new DOMException('Camera not found', 'NotFoundError')
        }
        if (disposed || !videoRef.current) return
        const scanner = new QrScannerConstructor(
          videoRef.current,
          (result) => void resolveCode(result.data, true),
          {
            highlightCodeOutline: true,
            highlightScanRegion: true,
            /**
             * Ignores expected frame misses while the camera keeps scanning.
             */
            onDecodeError: (): void => {},
            preferredCamera: 'environment',
            returnDetailedScanResult: true,
          }
        )
        scannerRef.current = scanner
        await scanner.start()
        if (disposed) return
        setCameraReady(true)
        setCameraFailure(null)
        setFlashAvailable(await scanner.hasFlash())
      } catch (error) {
        if (!disposed) {
          setCameraFailure(mapCameraFailure(error, window.isSecureContext))
          setCameraReady(false)
        }
      }
    }

    void startCamera()
    return () => {
      disposed = true
      scannerRef.current?.stop()
      scannerRef.current?.destroy()
      scannerRef.current = null
    }
  }, [resolveCode])

  /**
   * Clears the resolution gate and resumes the existing camera stream.
   */
  async function resetScanner(): Promise<void> {
    gateRef.current = { lastCode: null, resolving: false }
    setLookupResult(null)
    if (!scannerRef.current) return
    try {
      await scannerRef.current.start()
      setCameraReady(true)
    } catch (error) {
      setCameraFailure(mapCameraFailure(error, window.isSecureContext))
      setCameraReady(false)
    }
  }

  /**
   * Toggles the device torch and mirrors its current state in the UI.
   */
  async function toggleFlash(): Promise<void> {
    if (!scannerRef.current) return
    await scannerRef.current.toggleFlash()
    setFlashEnabled(scannerRef.current.isFlashOn())
  }

  return (
    <section className="space-y-6 rounded-[24px] border border-cacao/20 bg-white p-5 sm:p-6">
      <div className="space-y-2">
        <h2 className="text-xl font-semibold">Escanea la tarjeta</h2>
        <p className="text-sm text-cacao">
          Coloca el código QR de Apple o Google Wallet dentro del marco.
        </p>
      </div>

      <div className="relative mx-auto aspect-square w-full max-w-md overflow-hidden rounded-[24px] bg-noche">
        <video
          className="size-full object-cover"
          muted
          playsInline
          ref={videoRef}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[15%] rounded-[20px] border-4 border-white/90 shadow-[0_0_0_999px_rgba(20,17,16,0.38)]"
        />
        {!cameraReady ? (
          <div className="absolute inset-0 flex items-center justify-center bg-noche/85 p-6 text-center text-sm text-white">
            {cameraFailure?.message ??
              'Solicitando permiso para usar la cámara…'}
          </div>
        ) : null}
      </div>

      {flashAvailable && cameraReady ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => void toggleFlash()}
        >
          <Flashlight aria-hidden="true" />
          {flashEnabled ? 'Apagar linterna' : 'Encender linterna'}
        </Button>
      ) : null}

      {cameraFailure ? (
        <Alert tone="error">{cameraFailure.message}</Alert>
      ) : null}
      {lookupResult && lookupResult.status !== 'found' ? (
        <div className="space-y-3">
          <Alert tone="error">
            {lookupResult.message}
            {lookupResult.status === 'voided' ? (
              <>
                {' '}
                <Link
                  className="ml-1 font-medium underline"
                  href={`/admin/clientes/${lookupResult.customerId}`}
                >
                  Ver cliente para reponerla
                </Link>
              </>
            ) : null}
          </Alert>
          <Button
            type="button"
            variant="outline"
            onClick={() => void resetScanner()}
          >
            <RefreshCw aria-hidden="true" />
            Escanear de nuevo
          </Button>
        </div>
      ) : null}

      <div className="border-t border-cacao/20 pt-5">
        <h3 className="mb-3 font-semibold">Entrada manual</h3>
        <ManualCardCodeForm onResolve={resolveCode} pending={isPending} />
      </div>
    </section>
  )
}
