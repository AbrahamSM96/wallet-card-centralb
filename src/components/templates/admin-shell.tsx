import { BrandMark } from '@/components/atoms/brand-mark'
import { Button } from '@/components/atoms/button'
import { NavLink } from '@/components/atoms/nav-link'
import type { ReactNode } from 'react'

type AdminShellProps = {
  children: ReactNode
  /** Inbox drafts waiting for review, shown as a count on the nav tab. */
  pendingDraftCount: number
}

/**
 * Provides the shared, protected admin panel frame.
 *
 * @param props - Template content.
 * @param props.children - Protected page body.
 * @param props.pendingDraftCount - Pending inbox drafts for the nav count.
 */
export function AdminShell({
  children,
  pendingDraftCount,
}: AdminShellProps): React.JSX.Element {
  return (
    <div className="min-h-screen bg-crema text-chocolate">
      <header className="border-b border-cacao/20 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <BrandMark />
          <form action="/api/auth/logout" method="post">
            <Button
              className="text-cacao hover:text-chocolate"
              type="submit"
              variant="ghost"
            >
              Cerrar sesión
            </Button>
          </form>
        </div>
        <nav
          aria-label="Secciones del panel"
          className="relative mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-3 sm:px-6"
        >
          <NavLink exact href="/admin">
            Inicio
          </NavLink>
          <NavLink href="/admin/escanear">Escanear</NavLink>
          <NavLink href="/admin/bandeja">
            Bandeja
            {pendingDraftCount > 0 ? (
              <span className="ml-1.5 inline-flex min-w-5 justify-center rounded-full bg-caramelo px-1.5 text-xs font-semibold text-chocolate tabular-nums">
                {pendingDraftCount}
                <span className="sr-only"> borradores pendientes</span>
              </span>
            ) : null}
          </NavLink>
          <NavLink href="/admin/pedidos">Pedidos</NavLink>
          <NavLink href="/admin/productos">Productos</NavLink>
          <NavLink href="/admin/insumos">Insumos</NavLink>
          <NavLink href="/admin/preparaciones">Preparaciones</NavLink>
          <NavLink href="/admin/clientes">Clientes</NavLink>
          <NavLink href="/admin/referidos">Referidos</NavLink>
          <NavLink href="/admin/tarjetas-flagged">Flagged</NavLink>
          <NavLink href="/admin/configuracion">Configuración</NavLink>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-10">
        {children}
      </main>
    </div>
  )
}
