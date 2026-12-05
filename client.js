window.__ModuleLoader__.load({
  id: 'dsh-layout-memory',
  factory() {
    const KEY = 'dsh.layout-memory.v1'
    const RIGHT_KEY_PREFIX = 'dsh.sidebar-right.v1.'
    const SETTINGS_KEY = 'dsh.layout-memory.settings-window.v1'
    const NAV_KEY = 'dsh.layout-memory.settings-nav.v1'
    const DEBUG = false
    const inject = ['slots', 'layout', 'sidebarRight']

    const readJson = (key, fallback) => {
      try {
        const raw = localStorage.getItem(key)
        if (raw === null) return fallback
        const parsed = JSON.parse(raw)
        return parsed === null || parsed === undefined ? fallback : parsed
      } catch (e) { return fallback }
    }
    const writeJson = (key, value) => {
      try { localStorage.setItem(key, JSON.stringify(value)) } catch (e) { /* ignore */ }
    }
    const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max))

    // ---------------------------------------------------------------- sidebar memory
    function applySidebarMemory(ctx) {
      try {
        const layout = ctx.layout
        if (!layout || !layout.panels) return

        const state = readJson(KEY, {})
        const savedRight = typeof state.right === 'number' && state.right >= 300 ? state.right : null
        const rightApi = ctx.sidebarRight

        try {
          ctx.slots.inject('shell.overlay', () => ctx.slots.register({
            name: 'shell.overlay', id: 'layout-memory', order: 1000,
          }, function Probe() { return null }))
        } catch (e) { /* optional */ }

        const save = () => writeJson(KEY, state)
        const frameEl = () => {
          const anchor = document.querySelector('[data-rightbar-col]') || document.querySelector('[data-shell-overlay]')
          return anchor ? anchor.parentElement : null
        }
        const columns = (frame) => {
          const raw = getComputedStyle(frame).gridTemplateColumns || ''
          return raw.split(/\s+/).map((part) => parseFloat(part)).filter((n) => Number.isFinite(n))
        }

        if (typeof state.left === 'number' && window.innerWidth >= 1024) {
          if (state.left === 0) {
            if (typeof layout.toggleSidebar === 'function') layout.toggleSidebar()
          } else if (state.left >= 264 && typeof layout.panels.setSidebar === 'function') {
            layout.panels.setSidebar(state.left)
          }
        }
        if (savedRight !== null && typeof layout.panels.setRightbar === 'function') {
          layout.panels.setRightbar(savedRight)
        }

        let rightRestoreDone = state.rightOpen !== true
        let rightRestoreStartedAt = 0
        const sessionUsedRightPanel = (sessionId) => {
          try { return localStorage.getItem(RIGHT_KEY_PREFIX + sessionId) !== null } catch (e) { return false }
        }
        const enforceRightOpen = () => {
          if (rightRestoreDone) return
          const activeView = document.querySelector('[data-sidebar-right-session]:not([hidden])')
          const sessionId = activeView ? activeView.getAttribute('data-sidebar-right-session') : null
          if (!sessionId) return
          if (!rightApi || typeof rightApi.isExpanded !== 'function' || typeof rightApi.toggleExpanded !== 'function') {
            rightRestoreDone = true
            return
          }
          let expanded
          try { expanded = rightApi.isExpanded() === true } catch (e) { return }
          if (!rightRestoreStartedAt) rightRestoreStartedAt = Date.now()
          if (expanded) { rightRestoreDone = true; return }
          if (!sessionUsedRightPanel(sessionId)) { rightRestoreDone = true; return }
          if (Date.now() - rightRestoreStartedAt < 2500) return
          try { rightApi.toggleExpanded() } catch (e) { return }
          rightRestoreDone = true
        }

        let userAdjustedRight = false
        ctx.effect(() => {
          const onPointerDown = (event) => {
            try {
              const target = event.target
              if (target && typeof target.closest === 'function' && target.closest('[data-side="rightbar"]')) {
                userAdjustedRight = true
              }
            } catch (e) { }
          }
          document.addEventListener('pointerdown', onPointerDown, true)
          return () => document.removeEventListener('pointerdown', onPointerDown, true)
        }, 'layout-memory: right drag tracking')

        const enforceRightWidth = (cols, open, available) => {
          if (userAdjustedRight || !open || savedRight === null) return
          if (cols.length < 3 || available < savedRight - 2) return
          const right = Math.round(cols[2])
          if (Math.abs(right - savedRight) <= 2) return
          if (typeof layout.panels.setRightbar === 'function') layout.panels.setRightbar(savedRight)
        }

        const tick = () => {
          if (document.hidden) return
          enforceRightOpen()
          const frame = frameEl()
          if (!frame) return
          const cols = columns(frame)
          if (cols.length < 2) return
          const drawer = frame.hasAttribute('data-sidebar-drawer')
          const rightCollapsed = frame.hasAttribute('data-rightbar-collapsed')
          const rightFullscreen = frame.hasAttribute('data-rightbar-fullscreen')
          const open = !rightCollapsed || rightFullscreen
          const frameWidth = Math.round(frame.getBoundingClientRect().width)
          const leftCol = cols[0] <= 1 ? 0 : Math.round(cols[0])
          const available = frameWidth - leftCol - 400
          let changed = false

          enforceRightWidth(cols, open && !rightFullscreen, available)

          if (!drawer && window.innerWidth >= 1024) {
            if (leftCol !== state.left) { state.left = leftCol; changed = true }
            if (rightRestoreDone && open !== state.rightOpen) { state.rightOpen = open; changed = true }
          }
          // Only a user-dragged, not space-squeezed right width becomes the preference.
          if (userAdjustedRight && !rightCollapsed && !rightFullscreen && cols.length > 2) {
            const right = Math.round(cols[2])
            const squeezed = right >= available - 2
            if (right > 0 && !squeezed && right !== state.right) { state.right = right; changed = true }
          }
          if (changed) save()
        }

        ctx.effect(() => {
          const timer = setInterval(tick, 1000)
          return () => clearInterval(timer)
        }, 'layout-memory: sidebar polling')
      } catch (e) {
        console.warn('[layout-memory] sidebar memory disabled:', e)
      }
    }

    // ---------------------------------------------------------------- settings panel
    const PANEL_SELECTOR = '[data-shortcut-modal="settings"]'
    const MIN_W = 560
    const MIN_H = 420
    const EDGE = 8
    const BASE_W = 800
    const BASE_H = 800
    const MAX_SCALE = 2

    function injectSettingsStyles() {
      if (document.querySelector('style[data-dsh-layout-memory="settings"]') !== null) return () => { }
      const style = document.createElement('style')
      style.dataset.dshLayoutMemory = 'settings'
      style.textContent = `
        .dsh-lm-resize { position: absolute; z-index: 30; touch-action: none; }
        .dsh-lm-resize:hover { background: color-mix(in srgb, var(--dsw-alias-brand-primary-new-colorprimary-new-color, #4f7cff) 22%, transparent); }
        .dsh-lm-resize-e { top: 0; right: 0; width: ${EDGE}px; height: 100%; cursor: ew-resize; border-radius: 0 var(--dsw-radius-panel) var(--dsw-radius-panel) 0; }
        .dsh-lm-resize-s { left: 0; bottom: 0; height: ${EDGE}px; width: 100%; cursor: ns-resize; border-radius: 0 0 var(--dsw-radius-panel) var(--dsw-radius-panel); }
        .dsh-lm-resize-se { right: 0; bottom: 0; width: 18px; height: 18px; cursor: nwse-resize; }
        .dsh-lm-resize-se::after { content: ""; position: absolute; right: 5px; bottom: 5px; width: 7px; height: 7px; border-right: 2px solid var(--dsw-alias-label-tertiary, #9aa3af); border-bottom: 2px solid var(--dsw-alias-label-tertiary, #9aa3af); border-bottom-right-radius: 2px; }
        .dsh-lm-nav-dragging { opacity: .45; }
        .dsh-lm-nav-list-dragging { user-select: none; cursor: grabbing; }
        html.dsh-lm-gesture, html.dsh-lm-gesture * { user-select: none !important; -webkit-user-select: none !important; }
        html.dsh-lm-moving, html.dsh-lm-moving * { cursor: grabbing !important; }
        [data-shortcut-modal="settings"] > div:nth-child(1),
        [data-shortcut-modal="settings"] > div:nth-child(3) { cursor: grab; }
        [data-shortcut-modal="settings"] > div:nth-child(1) button,
        [data-shortcut-modal="settings"] > div:nth-child(3) button,
        [data-shortcut-modal="settings"] > div:nth-child(1) a,
        [data-shortcut-modal="settings"] > div:nth-child(3) a { cursor: pointer; }
      `
      document.head.appendChild(style)
      return () => { style.remove() }
    }

    function setupSettingsPanel(ctx) {
      const styleDispose = injectSettingsStyles()
      let panel = null
      let navObserver = null
      let navList = null
      let dragging = false
      let pendingClickSuppress = false
      let handles = []
      let navApplyScheduled = false
      let resizeState = null
      let moveState = null
      let gestureCount = 0

      const narrow = () => window.innerWidth < 768

      const viewportLimits = () => {
        const vw = window.innerWidth
        const vh = window.innerHeight
        return {
          maxW: Math.max(MIN_W, vw - 2 * 16),
          maxH: Math.max(MIN_H, vh - 2 * 16),
          pad: 16,
        }
      }

      // Uniform content scale derived from the dialog's screen size: the content keeps
      // its 800x800 layout but is rendered larger or smaller, so a bigger dialog shows
      // bigger text and controls instead of more empty space.
      const scaleFor = (w, h) => clamp(Math.sqrt((w / BASE_W) * (h / BASE_H)), 1, MAX_SCALE)

      const defaultGeometry = () => {
        const vw = window.innerWidth
        const vh = window.innerHeight
        const limits = viewportLimits()
        const w = Math.min(Math.max(Math.round(vw * 0.5), BASE_W), 1600, limits.maxW)
        const h = Math.min(Math.max(Math.round(vh * 0.7), BASE_H), 1200, limits.maxH)
        return { w: Math.round(w), h: Math.round(h), left: Math.round((vw - w) / 2), top: Math.round((vh - h) / 2) }
      }

      const clampGeometry = (value) => {
        const limits = viewportLimits()
        const base = value && typeof value === 'object' ? value : defaultGeometry()
        const w = clamp(Number(base.w) || BASE_W, MIN_W, limits.maxW)
        const h = clamp(Number(base.h) || BASE_H, MIN_H, limits.maxH)
        let left = Number.isFinite(base.left) ? Number(base.left) : Math.round((window.innerWidth - w) / 2)
        let top = Number.isFinite(base.top) ? Number(base.top) : Math.round((window.innerHeight - h) / 2)
        left = clamp(left, limits.pad, Math.max(limits.pad, window.innerWidth - w - limits.pad))
        top = clamp(top, limits.pad, Math.max(limits.pad, window.innerHeight - h - limits.pad))
        return { w: Math.round(w), h: Math.round(h), left: Math.round(left), top: Math.round(top) }
      }

      const applyGeometry = () => {
        if (!panel) return
        if (narrow()) {
          for (const prop of ['position', 'left', 'top', 'width', 'height', 'max-width', 'max-height', 'transform', 'transform-origin']) {
            panel.style.removeProperty(prop)
          }
          for (const handle of handles) handle.style.display = 'none'
          return
        }
        for (const handle of handles) handle.style.display = ''
        const stored = readJson(SETTINGS_KEY, null)
        const geo = clampGeometry(stored)
        const scale = scaleFor(geo.w, geo.h)
        panel.style.setProperty('position', 'fixed', 'important')
        panel.style.setProperty('left', geo.left + 'px', 'important')
        panel.style.setProperty('top', geo.top + 'px', 'important')
        panel.style.setProperty('width', Math.max(1, Math.round(geo.w / scale)) + 'px', 'important')
        panel.style.setProperty('height', Math.max(1, Math.round(geo.h / scale)) + 'px', 'important')
        panel.style.setProperty('max-width', 'none', 'important')
        panel.style.setProperty('max-height', 'none', 'important')
        panel.style.setProperty('transform-origin', '0 0', 'important')
        panel.style.setProperty('transform', 'scale(' + scale + ')', 'important')
      }

      const gestureStart = (cursorClass) => {
        gestureCount += 1
        document.documentElement.classList.add('dsh-lm-gesture')
        if (cursorClass) document.documentElement.classList.add(cursorClass)
      }
      const gestureEnd = () => {
        gestureCount = Math.max(0, gestureCount - 1)
        if (gestureCount === 0) {
          document.documentElement.classList.remove('dsh-lm-gesture', 'dsh-lm-moving', 'dsh-lm-resizing')
        }
      }

      const persistGeometry = (left, top, w, h) => {
        const geo = clampGeometry({ w, h, left, top })
        writeJson(SETTINGS_KEY, geo)
        applyGeometry()
      }

      const attachResize = () => {
        const makeHandle = (kind, cursor) => {
          const handle = document.createElement('div')
          handle.className = 'dsh-lm-resize dsh-lm-resize-' + kind
          handle.setAttribute('aria-hidden', 'true')
          handle.style.cursor = cursor
          handle.addEventListener('pointerdown', (event) => startResize(event, kind))
          handle.addEventListener('dblclick', (event) => {
            event.preventDefault()
            event.stopPropagation()
            try { localStorage.removeItem(SETTINGS_KEY) } catch (e) { }
            applyGeometry()
          })
          panel.appendChild(handle)
          handles.push(handle)
        }
        makeHandle('e', 'ew-resize')
        makeHandle('s', 'ns-resize')
        makeHandle('se', 'nwse-resize')
      }

      const startResize = (event, kind) => {
        if (narrow() || !panel) return
        event.preventDefault()
        event.stopPropagation()
        const rect = panel.getBoundingClientRect()
        resizeState = {
          kind,
          startX: event.clientX,
          startY: event.clientY,
          left: rect.left,
          top: rect.top,
          w: rect.width,
          h: rect.height,
          pointerId: event.pointerId,
        }
        gestureStart('dsh-lm-resizing')
        try { event.currentTarget.setPointerCapture(event.pointerId) } catch (e) { }
        window.addEventListener('pointermove', onResizeMove, true)
        window.addEventListener('pointerup', onResizeEnd, true)
        window.addEventListener('pointercancel', onResizeEnd, true)
      }
      const onResizeMove = (event) => {
        if (!resizeState || event.pointerId !== resizeState.pointerId) return
        const state = resizeState
        const limits = viewportLimits()
        let w = state.w
        let h = state.h
        const dx = event.clientX - state.startX
        const dy = event.clientY - state.startY
        if (state.kind === 'e' || state.kind === 'se') w = state.w + dx
        if (state.kind === 's' || state.kind === 'se') h = state.h + dy
        w = clamp(w, MIN_W, Math.max(MIN_W, window.innerWidth - state.left - limits.pad))
        h = clamp(h, MIN_H, Math.max(MIN_H, window.innerHeight - state.top - limits.pad))
        const scale = scaleFor(w, h)
        panel.style.setProperty('width', Math.max(1, Math.round(w / scale)) + 'px', 'important')
        panel.style.setProperty('height', Math.max(1, Math.round(h / scale)) + 'px', 'important')
        panel.style.setProperty('transform', 'scale(' + scale + ')', 'important')
        event.preventDefault()
      }
      const onResizeEnd = (event) => {
        if (!resizeState || (event.pointerId !== resizeState.pointerId && event.type !== 'pointercancel')) return
        const state = resizeState
        resizeState = null
        window.removeEventListener('pointermove', onResizeMove, true)
        window.removeEventListener('pointerup', onResizeEnd, true)
        window.removeEventListener('pointercancel', onResizeEnd, true)
        gestureEnd()
        if (!panel) return
        const rect = panel.getBoundingClientRect()
        persistGeometry(state.left, state.top, rect.width, rect.height)
      }

      const startMove = (event) => {
        if (narrow() || !panel || moveState) return
        event.preventDefault()
        event.stopPropagation()
        const rect = panel.getBoundingClientRect()
        moveState = {
          startX: event.clientX,
          startY: event.clientY,
          left: rect.left,
          top: rect.top,
          w: rect.width,
          h: rect.height,
          pointerId: event.pointerId,
        }
        gestureStart('dsh-lm-moving')
        try { panel.setPointerCapture(event.pointerId) } catch (e) { }
        window.addEventListener('pointermove', onMoveMove, true)
        window.addEventListener('pointerup', onMoveEnd, true)
        window.addEventListener('pointercancel', onMoveEnd, true)
      }
      const onMoveMove = (event) => {
        if (!moveState || event.pointerId !== moveState.pointerId) return
        const state = moveState
        const pad = 8
        let left = state.left + (event.clientX - state.startX)
        let top = state.top + (event.clientY - state.startY)
        left = clamp(left, pad, Math.max(pad, window.innerWidth - state.w - pad))
        top = clamp(top, pad, Math.max(pad, window.innerHeight - state.h - pad))
        panel.style.setProperty('left', Math.round(left) + 'px', 'important')
        panel.style.setProperty('top', Math.round(top) + 'px', 'important')
        event.preventDefault()
      }
      const onMoveEnd = (event) => {
        if (!moveState || (event.pointerId !== moveState.pointerId && event.type !== 'pointercancel')) return
        const state = moveState
        moveState = null
        window.removeEventListener('pointermove', onMoveMove, true)
        window.removeEventListener('pointerup', onMoveEnd, true)
        window.removeEventListener('pointercancel', onMoveEnd, true)
        gestureEnd()
        if (!panel) return
        const rect = panel.getBoundingClientRect()
        persistGeometry(rect.left, rect.top, state.w, state.h)
      }

      // ---- nav: map DOM buttons to section ids and remember the order
      const navListEl = () => {
        const nav = panel ? panel.querySelector('nav') : null
        return nav ? nav.firstElementChild : null
      }
      const navButtons = () => {
        const list = navListEl()
        return list ? Array.from(list.querySelectorAll(':scope > button')) : []
      }
      const normalize = (text) => String(text || '').replace(/\s+/g, ' ').trim()
      const sectionLabel = (entry) => {
        try {
          const label = entry && entry.options ? entry.options.label : undefined
          return normalize(typeof label === 'function' ? label() : label)
        } catch (e) { return '' }
      }
      const ensureNavIds = () => {
        let entries = []
        try { entries = ctx.slots.entries('settings.section') } catch (e) { entries = [] }
        const byLabel = new Map()
        for (const entry of entries) {
          const id = entry && entry.options ? entry.options.id : undefined
          if (!id) continue
          const label = sectionLabel(entry)
          if (label) byLabel.set(label, id)
        }
        for (const button of navButtons()) {
          if (button.dataset.dshSettingsNav) continue
          const id = byLabel.get(normalize(button.textContent))
          if (id) button.dataset.dshSettingsNav = id
        }
      }
      const applyNavOrder = () => {
        if (!panel || !panel.isConnected) return
        if (dragging) return
        const list = navListEl()
        if (!list) return
        ensureNavIds()
        const buttons = navButtons()
        if (buttons.length < 2) return
        const saved = readJson(NAV_KEY, null)
        if (!Array.isArray(saved) || saved.length === 0) return
        const byId = new Map()
        for (const button of buttons) {
          const id = button.dataset.dshSettingsNav
          if (id) byId.set(id, button)
        }
        const ordered = []
        for (const id of saved) {
          const button = byId.get(id)
          if (button) { ordered.push(button); byId.delete(id) }
        }
        for (const button of buttons) {
          if (!ordered.includes(button)) ordered.push(button)
        }
        let changed = false
        for (let i = 0; i < ordered.length; i++) {
          if (list.children[i] !== ordered[i]) { changed = true; break }
        }
        if (!changed) return
        for (const button of ordered) list.appendChild(button)
      }
      const scheduleNavApply = () => {
        if (navApplyScheduled) return
        navApplyScheduled = true
        queueMicrotask(() => {
          navApplyScheduled = false
          startNavObservation()
          applyNavOrder()
        })
      }
      const persistNavOrder = () => {
        ensureNavIds()
        const ids = navButtons()
          .map((button) => button.dataset.dshSettingsNav)
          .filter((id, index, all) => Boolean(id) && all.indexOf(id) === index)
        if (ids.length > 1) writeJson(NAV_KEY, ids)
      }

      // ---- drag to reorder nav rows
      let navDrag = null
      const onNavPointerDown = (event) => {
        if (event.button !== 0 || narrow() || !panel || resizeState || moveState) return
        const target = event.target
        if (!target || typeof target.closest !== 'function') return
        const button = target.closest('nav button')
        const list = navListEl()
        if (!button || !list || !list.contains(button)) return
        navDrag = {
          button,
          list,
          startX: event.clientX,
          startY: event.clientY,
          pointerId: event.pointerId,
          moved: false,
          gestured: false,
        }
        try { button.setPointerCapture(event.pointerId) } catch (e) { }
        window.addEventListener('pointermove', onNavPointerMove, true)
        window.addEventListener('pointerup', onNavPointerUp, true)
        window.addEventListener('pointercancel', onNavPointerUp, true)
      }
      const onNavPointerMove = (event) => {
        if (!navDrag || event.pointerId !== navDrag.pointerId) return
        const drag = navDrag
        if (!drag.moved) {
          if (Math.abs(event.clientX - drag.startX) < 5 && Math.abs(event.clientY - drag.startY) < 5) return
          drag.moved = true
          drag.gestured = true
          gestureStart()
          dragging = true
          drag.button.classList.add('dsh-lm-nav-dragging')
          drag.list.classList.add('dsh-lm-nav-list-dragging')
        }
        event.preventDefault()
        const list = drag.list
        const siblings = Array.from(list.querySelectorAll(':scope > button')).filter((button) => button !== drag.button)
        let reference = null
        for (const sibling of siblings) {
          const rect = sibling.getBoundingClientRect()
          if (event.clientY < rect.top + rect.height / 2) { reference = sibling; break }
        }
        if (reference !== drag.button.nextSibling) {
          list.insertBefore(drag.button, reference)
        }
      }
      const onNavPointerUp = (event) => {
        if (!navDrag || event.pointerId !== navDrag.pointerId) return
        const drag = navDrag
        navDrag = null
        try { drag.button.releasePointerCapture(event.pointerId) } catch (e) { }
        window.removeEventListener('pointermove', onNavPointerMove, true)
        window.removeEventListener('pointerup', onNavPointerUp, true)
        window.removeEventListener('pointercancel', onNavPointerUp, true)
        if (drag.moved) {
          pendingClickSuppress = true
          setTimeout(() => { pendingClickSuppress = false }, 350)
          dragging = false
          drag.button.classList.remove('dsh-lm-nav-dragging')
          drag.list.classList.remove('dsh-lm-nav-list-dragging')
          persistNavOrder()
          scheduleNavApply()
        }
        if (drag.gestured) gestureEnd()
      }
      const onNavClickCapture = (event) => {
        if (!pendingClickSuppress) return
        pendingClickSuppress = false
        event.preventDefault()
        event.stopPropagation()
      }

      const startNavObservation = () => {
        const list = navListEl()
        if (!list) return
        if (navObserver && navList === list) return
        if (navObserver) navObserver.disconnect()
        navList = list
        navObserver = new MutationObserver(() => {
          if (dragging) return
          scheduleNavApply()
        })
        navObserver.observe(list, { childList: true })
      }

      const isInteractiveTarget = (target) => {
        try {
          return Boolean(target.closest('button, a, input, textarea, select, [role="button"], [role="tab"], [role="menuitem"], [contenteditable="true"]'))
        } catch (e) { return false }
      }

      const onPanelPointerDown = (event) => {
        if (event.button !== 0 || narrow() || !panel || resizeState || moveState) return
        const target = event.target
        if (!target || typeof target.closest !== 'function') return
        if (target.closest('nav')) { onNavPointerDown(event); return }
        if (isInteractiveTarget(target)) return
        // Drag the dialog from its title/header strip (the top row of the grid).
        const rect = panel.getBoundingClientRect()
        const title = panel.children[0]
        const header = panel.children[2]
        let zoneBottom = rect.top + 54 * scaleFor(rect.width, rect.height)
        try {
          if (title) zoneBottom = Math.max(zoneBottom, title.getBoundingClientRect().bottom)
          if (header) zoneBottom = Math.max(zoneBottom, header.getBoundingClientRect().bottom)
        } catch (e) { }
        if (event.clientY <= zoneBottom + 6) startMove(event)
      }
      const onPanelClickCapture = (event) => { onNavClickCapture(event) }

      const attach = (element) => {
        panel = element
        panel.addEventListener('pointerdown', onPanelPointerDown, true)
        panel.addEventListener('click', onPanelClickCapture, true)
        attachResize()
        applyGeometry()
        startNavObservation()
        applyNavOrder()
      }

      const detach = () => {
        if (!panel) return
        panel.removeEventListener('pointerdown', onPanelPointerDown, true)
        panel.removeEventListener('click', onPanelClickCapture, true)
        if (navObserver) { navObserver.disconnect(); navObserver = null }
        navList = null
        for (const handle of handles) handle.remove()
        handles = []
        resizeState = null
        moveState = null
        navDrag = null
        dragging = false
        gestureCount = 0
        document.documentElement.classList.remove('dsh-lm-gesture', 'dsh-lm-moving', 'dsh-lm-resizing')
        panel = null
        window.removeEventListener('pointermove', onResizeMove, true)
        window.removeEventListener('pointerup', onResizeEnd, true)
        window.removeEventListener('pointercancel', onResizeEnd, true)
        window.removeEventListener('pointermove', onMoveMove, true)
        window.removeEventListener('pointerup', onMoveEnd, true)
        window.removeEventListener('pointercancel', onMoveEnd, true)
        window.removeEventListener('pointermove', onNavPointerMove, true)
        window.removeEventListener('pointerup', onNavPointerUp, true)
        window.removeEventListener('pointercancel', onNavPointerUp, true)
      }

      const syncPanel = () => {
        const element = document.querySelector(PANEL_SELECTOR)
        if (element === panel) return
        if (panel) detach()
        if (element) attach(element)
      }

      const onWindowResize = () => {
        if (panel) applyGeometry()
      }

      syncPanel()
      const bodyObserver = new MutationObserver(syncPanel)
      bodyObserver.observe(document.body, { childList: true })
      window.addEventListener('resize', onWindowResize)

      return () => {
        bodyObserver.disconnect()
        window.removeEventListener('resize', onWindowResize)
        detach()
        styleDispose()
      }
    }
    function apply(ctx) {
      applySidebarMemory(ctx)
      ctx.effect(() => setupSettingsPanel(ctx), 'layout-memory: settings panel')
      if (DEBUG) {
        try {
          ctx.slots.inject('shell.overlay', () => ctx.slots.register({
            name: 'shell.overlay', id: 'dsh-layout-memory: probe', order: 1001,
          }, function Probe() { return null }))
        } catch (e) { }
      }
    }

    return { inject, apply }
  },
})
