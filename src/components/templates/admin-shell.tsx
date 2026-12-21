import { BrandMark } from '@/components/atoms/brand-mark'
import { Button } from '@/components/atoms/button'
import { NavLink } from '@/components/atoms/nav-link'
import { NavGroup } from '@/components/molecules/nav-group'
import { LogOut, Settings } from 'lucide-react'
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
          <div className="flex items-center gap-1">
            <NavLink href="/admin/configuracion" label="Configuración">
              <Settings aria-hidden="true" className="size-5" />
            </NavLink>
            <form action="/api/auth/logout" method="post">
              <Button
                aria-label="Cerrar sesión"
                className="size-9 px-0 text-cacao hover:text-chocolate"
                title="Cerrar sesión"
                type="submit"
                variant="ghost"
              >
                <LogOut aria-hidden="true" className="size-5" />
              </Button>
            </form>
          </div>
        </div>
        <nav
          aria-label="Secciones del panel"
          className="mx-auto flex max-w-6xl flex-wrap gap-1 px-4 pb-3 sm:px-6"
        >
          <NavLink exact href="/admin">
            Inicio
          </NavLink>
          <NavGroup
            items={[
              {
                count: pendingDraftCount,
                countLabel: 'borradores pendientes',
                href: '/admin/bandeja',
                label: 'Bandeja',
              },
              { href: '/admin/pedidos', label: 'Pedidos' },
              { href: '/admin/calendario', label: 'Calendario' },
              { href: '/admin/clientes', label: 'Clientes' },
              { href: '/admin/reportes', label: 'Reportes' },
            ]}
            label="Ventas"
          />
          <NavGroup
            items={[
              { href: '/admin/productos', label: 'Productos' },
              { href: '/admin/preparaciones', label: 'Preparaciones' },
              { href: '/admin/insumos', label: 'Insumos' },
            ]}
            label="Catálogo"
          />
          <NavGroup
            items={[
              { href: '/admin/escanear', label: 'Escanear' },
              { href: '/admin/referidos', label: 'Referidos' },
              { href: '/admin/tarjetas-flagged', label: 'Flagged' },
            ]}
            label="Wallet"
          />
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-10">
        {children}
      </main>
    </div>
  )
}
