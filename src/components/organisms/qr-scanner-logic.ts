export type CameraFailure = {
  kind: 'insecure' | 'no-camera' | 'permission' | 'unknown'
  message: string
}

export type ScanGate = {
  lastCode: string | null
  resolving: boolean
}

/**
 * Maps browser/media errors to actionable Spanish camera guidance.
 *
 * @param error - Unknown failure from getUserMedia or qr-scanner.
 * @param secureContext - Whether browser camera APIs are allowed by context.
 */
export function mapCameraFailure(
  error: unknown,
  secureContext: boolean
): CameraFailure {
  if (!secureContext) {
    return {
      kind: 'insecure',
      message:
        'La cámara solo funciona con HTTPS o en localhost. Usa el código manual mientras tanto.',
    }
  }
  const name = error instanceof DOMException ? error.name : ''
  const message = error instanceof Error ? error.message : String(error)
  if (
    ['NotAllowedError', 'PermissionDeniedError'].includes(name) ||
    /permission|denied|not allowed/i.test(message)
  ) {
    return {
      kind: 'permission',
      message:
        'No hay permiso para usar la cámara. En iPhone ve a Ajustes, Apps, Safari, Cámara y permite el acceso.',
    }
  }
  if (
    ['NotFoundError', 'DevicesNotFoundError'].includes(name) ||
    /camera not found|no camera|no device/i.test(message)
  ) {
    return {
      kind: 'no-camera',
      message:
        'No encontramos una cámara disponible. Busca el código manualmente.',
    }
  }
  return {
    kind: 'unknown',
    message:
      'No pudimos iniciar la cámara. Revisa el permiso o usa el código manual.',
  }
}

/**
 * Allows one lookup while rejecting callbacks already resolving the same QR.
 *
 * @param gate - Current scanner resolution gate.
 * @param code - Canonical public code.
 */
export function shouldResolveScan(gate: ScanGate, code: string): boolean {
  return !gate.resolving && gate.lastCode !== code
}
