import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '@/features/auth'
import { NotificationBell, PushBridge } from '@/features/notifications'
import { storage } from '@/shared/lib/storage'
import { isNavItemAllowed } from '@/shared/lib/navigation'
import { BrandLogo, Icon } from '@/shared/ui'
import { NAV_GROUP_ICONS, NAVIGATION } from '../navigation'
import type { NavItem } from '@/shared/types/navigation.types'
import { SETTINGS_PATHS, SETTINGS_ROUTE } from '../settings/SettingsPage'
import './main-layout.css'

const COLLAPSED_KEY = 'sr.sidebarCollapsed'
/** Secciones del menú que el usuario dejó abiertas. */
const OPEN_GROUPS_KEY = 'sr.navOpenGroups'

const matches = (pathname: string, path: string) =>
  path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`)

/**
 * El ítem del menú de la página actual: el de la ruta más específica. Así
 * Montas (`/reproduccion`) no queda marcado en Partos (`/reproduccion/partos`).
 */
function activeItemOf(items: NavItem[], pathname: string): NavItem | undefined {
  let best: { item: NavItem; length: number } | undefined
  for (const item of items) {
    for (const path of [item.to, ...(item.alsoActiveOn ?? [])]) {
      if (matches(pathname, path) && (!best || path.length > best.length)) best = { item, length: path.length }
    }
  }
  return best?.item
}

function useMediaQuery(query: string): boolean {
  const [matchesQuery, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = () => setMatches(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [query])
  return matchesQuery
}

function readOpenGroups(): string[] | null {
  try {
    const value: unknown = JSON.parse(storage.get(OPEN_GROUPS_KEY) ?? 'null')
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : null
  } catch {
    return null
  }
}

export function MainLayout() {
  const { user, can } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  // En escritorio el menú se puede contraer a solo íconos; se recuerda la preferencia.
  const [collapsed, setCollapsed] = useState(() => storage.get(COLLAPSED_KEY) === '1')
  // El menú contraído (solo íconos) existe solo en escritorio; en móvil siempre es completo.
  const desktop = useMediaQuery('(min-width: 901px)')
  const iconsOnly = collapsed && desktop
  // Los módulos de sistema (copias, auditoría) se abren desde Configuración.
  const items = NAVIGATION.filter((item) => item.placement !== 'settings' && isNavItemAllowed(item, can))
  const { pathname } = useLocation()
  const inSettings = SETTINGS_PATHS.some((to) => pathname === to || pathname.startsWith(`${to}/`))
  // Secciones del menú en el orden en que aparecen en NAVIGATION; se omiten las vacías.
  const groups = items.reduce<{ title?: string; items: typeof items }[]>((acc, item) => {
    const last = acc[acc.length - 1]
    if (last && last.title === item.group) last.items.push(item)
    else acc.push({ title: item.group, items: [item] })
    return acc
  }, [])
  // En móvil, el menú se cierra al elegir una opción.
  const closeMenu = () => setMenuOpen(false)

  // Árbol del menú: cada sección se despliega; la de la página actual se abre sola.
  const activeItem = activeItemOf(items, pathname)
  const activeGroup = activeItem?.group
  const withActive = (open: string[]) => (activeGroup && !open.includes(activeGroup) ? [...open, activeGroup] : open)
  const [openGroups, setOpenGroups] = useState<string[]>(() => withActive(readOpenGroups() ?? []))
  // Al navegar a otra sección, se abre (ajuste durante el render, sin efecto).
  const [seenGroup, setSeenGroup] = useState(activeGroup)
  if (seenGroup !== activeGroup) {
    setSeenGroup(activeGroup)
    setOpenGroups(withActive(openGroups))
  }
  useEffect(() => storage.set(OPEN_GROUPS_KEY, JSON.stringify(openGroups)), [openGroups])
  const toggleGroup = (title: string) =>
    setOpenGroups((open) => (open.includes(title) ? open.filter((t) => t !== title) : [...open, title]))

  const renderLink = (item: NavItem) => (
    <li key={item.to}>
      <NavLink
        to={item.to}
        end={item.to === '/'}
        className={() => (item === activeItem ? 'active' : undefined)}
        onClick={closeMenu}
        title={collapsed ? item.label : undefined}
      >
        <Icon name={item.icon} />
        <span className="layout__label">{item.label}</span>
      </NavLink>
    </li>
  )

  function toggleCollapsed() {
    setCollapsed((current) => {
      storage.set(COLLAPSED_KEY, current ? '0' : '1')
      return !current
    })
  }

  const className = [
    'layout',
    menuOpen && 'layout--menu-open',
    collapsed && 'layout--collapsed',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={className}>
      <header className="layout__topbar">
        <button
          type="button"
          className="layout__menu-btn"
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuOpen}
          aria-controls="main-sidebar"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Icon name={menuOpen ? 'close' : 'menu'} size={22} />
        </button>
        <BrandLogo variant="isotype" tone="white" className="layout__topbar-logo" />
        <span className="layout__topbar-title">Santa Rosa</span>
        <NotificationBell variant="topbar" />
      </header>
      <PushBridge />

      <aside id="main-sidebar" className="layout__sidebar">
        <div className="layout__brand">
          <BrandLogo tone="white" className="layout__brand-full" />
          <BrandLogo variant="isotype" tone="white" className="layout__brand-mark" />
        </div>

        <button
          type="button"
          className="layout__collapse-btn"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'}
          aria-expanded={!collapsed}
          aria-controls="main-sidebar"
          title={collapsed ? 'Expandir menú' : 'Contraer menú'}
        >
          <Icon name={collapsed ? 'chevronRight' : 'chevronLeft'} size={16} />
        </button>

        <nav aria-label="Principal" className="layout__nav">
          {groups.map((group) => {
            if (!group.title) {
              return (
                <ul key="main" className="layout__nav-root">
                  {group.items.map(renderLink)}
                </ul>
              )
            }
            const open = openGroups.includes(group.title)
            const id = `nav-group-${group.title.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}`
            return (
              <div
                key={group.title}
                className={['layout__nav-group', open && 'is-open', activeGroup === group.title && 'has-active']
                  .filter(Boolean)
                  .join(' ')}
              >
                <button
                  type="button"
                  className="layout__nav-toggle"
                  aria-expanded={open}
                  aria-controls={id}
                  onClick={() => toggleGroup(group.title!)}
                >
                  <Icon name={NAV_GROUP_ICONS[group.title] ?? 'layers'} />
                  <span className="layout__label">{group.title}</span>
                  <Icon name="chevronDown" size={16} className="layout__nav-chevron" />
                </button>
                {/* Contraído (solo íconos) se ven todos; desplegado, solo las secciones abiertas. */}
                <div className="layout__nav-collapse" id={id} inert={!open && !iconsOnly}>
                  <ul className="layout__nav-children">{group.items.map(renderLink)}</ul>
                </div>
              </div>
            )
          })}
        </nav>

        <div className="layout__user">
          <div className="layout__user-info" title={collapsed ? user?.fullName : undefined}>
            <span className="avatar">{user?.fullName.trim()[0]?.toUpperCase() ?? '?'}</span>
            <div className="layout__label">
              <strong>{user?.fullName}</strong>
              <span>@{user?.username}</span>
            </div>
          </div>
          <NotificationBell variant="sidebar" collapsed={collapsed} />
          <NavLink
            to={SETTINGS_ROUTE}
            className={() => ['layout__user-link', inSettings && 'active'].filter(Boolean).join(' ')}
            onClick={closeMenu}
            title={collapsed ? 'Configuración' : undefined}
          >
            <Icon name="settings" size={16} />
            <span className="layout__label">Configuración</span>
          </NavLink>
        </div>
      </aside>

      <div className="layout__scrim" aria-hidden="true" onClick={closeMenu} />

      <main className="layout__content">
        <Outlet />
      </main>
    </div>
  )
}

