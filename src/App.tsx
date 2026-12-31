import { useEffect, useRef, useState } from 'react'
import Scene from './Scene'
import type { InteriorFocus, SceneOptions, View } from './Scene'
import { defaultHeights, floorNames, formatMeasurement, kindNames, kindSystems, measurementDistance, newProject, normalizeRal, parseProject, ralToHex } from './model'
import type { Floor, InstallationPoint, MeasurementPoint, Point3, PointKind, Project, Route, System } from './model'
import './App.css'

const STORAGE_KEY = 'hausplan-projekt-v1'
type Tool = 'select' | 'measure' | PointKind | 'elektro-route' | 'lueftung-route'

function loadProject(): { project: Project; canSave: boolean; message: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { project: newProject(), canSave: true, message: 'Neues Projekt – lokal in diesem Browser.' }
    return { project: parseProject(raw), canSave: true, message: 'Lokales Projekt geladen.' }
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Unbekannter Fehler'
    return { project: newProject(), canSave: false, message: `Lokales Projekt konnte nicht geladen werden: ${detail} Automatisches Speichern ist pausiert, damit vorhandene Daten nicht überschrieben werden.` }
  }
}

function NumberField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  const [edit, setEdit] = useState<{ base: number; text: string } | null>(null)
  const text = edit?.base === value ? edit.text : String(value)
  const numeric = Number(text)
  const invalid = text.trim() === '' || !Number.isFinite(numeric) || numeric < min || numeric > max
  return <label className="number-field"><span>{label}</span>
    <input type="number" step="0.01" value={text} min={min} max={max} aria-invalid={invalid}
      onChange={(e) => {
        const next = e.target.value
        const number = Number(next)
        const valid = next.trim() !== '' && Number.isFinite(number) && number >= min && number <= max
        setEdit({ base: valid ? number : value, text: next })
        if (valid) onChange(number)
      }} />
    {invalid && <small className="error">Wert zwischen {min} und {max} eingeben. Der vorherige Wert bleibt gespeichert.</small>}
  </label>
}

function RalColorField({
  label,
  description,
  color,
  ral,
  onColorChange,
  onRalChange,
}: {
  label: string
  description: string
  color: string
  ral: string
  onColorChange: (color: string) => void
  onRalChange: (ral: string) => void
}) {
  const normalized = normalizeRal(ral)
  const invalid = ral.trim() !== '' && normalized === ''
  const known = normalized ? ralToHex(normalized) : null

  return <div className="color-row">
    <span><strong>{label}</strong><small>{description}</small></span>
    <div className="color-controls">
      <label className="ral-field">
        <span>RAL</span>
        <input
          aria-label={`${label} RAL-Farbe`}
          value={ral}
          placeholder="z. B. 9010"
          maxLength={8}
          aria-invalid={invalid}
          onChange={(e) => {
            const next = e.target.value
            const nextNormalized = normalizeRal(next)
            onRalChange(next)
            if (nextNormalized) {
              onRalChange(nextNormalized)
              const hex = ralToHex(nextNormalized)
              if (hex) onColorChange(hex)
            }
          }}
        />
      </label>
      <input
        className="color-picker"
        aria-label={`${label} als Hex-Farbe`}
        type="color"
        value={color}
        onChange={(e) => {
          onColorChange(e.target.value)
          onRalChange('')
        }}
      />
    </div>
    {invalid && <small className="error ral-error">RAL-Code mit vier Ziffern eingeben.</small>}
    {!invalid && normalized && !known && <small className="ral-error">RAL-Code übernommen; Vorschaufarbe nicht hinterlegt.</small>}
  </div>
}

function App() {
  const [loaded] = useState(loadProject)
  const [project, setProject] = useState(loaded.project)
  const [canSave, setCanSave] = useState(loaded.canSave)
  const [message, setMessage] = useState(loaded.message)
  const [view, setView] = useState<View>('plan')
  const [floor, setFloor] = useState<Floor>('eg')
  const [options, setOptions] = useState<SceneOptions>({ eg: true, og: true, roof: true, elektro: true, lueftung: true })
  const [interiorFocus, setInteriorFocus] = useState<InteriorFocus>({ room: 'kitchen', count: 0 })
  const [walkthrough, setWalkthrough] = useState(false)
  const [tool, setTool] = useState<Tool>('select')
  const [selected, setSelected] = useState<string | null>(null)
  const [draft, setDraft] = useState<Point3[]>([])
  const [measurement, setMeasurement] = useState<MeasurementPoint[]>([])
  const [routeHeight, setRouteHeight] = useState(0.3)
  const fileInput = useRef<HTMLInputElement>(null)
  const selectedPoint = project.points.find((point) => point.id === selected)
  const selectedRoute = project.routes.find((route) => route.id === selected)
  const routeSystem: System | null = tool === 'elektro-route' ? 'elektro' : tool === 'lueftung-route' ? 'lueftung' : null
  const measuring = tool === 'measure'
  const drawing = tool !== 'select' && !measuring
  const walking = walkthrough && view === '3d'
  const measuredDistance = measurement.length === 2 ? measurementDistance(measurement[0], measurement[1]) : null

  useEffect(() => {
    if (!canSave) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project))
    } catch (error) {
      // Storage is external; report failure and stop automatic retries.
      // oxlint-disable-next-line react/set-state-in-effect
      setCanSave(false)
      setMessage(`Automatisches Speichern fehlgeschlagen: ${error instanceof Error ? error.message : 'Unbekannter Fehler'}. Bitte das Projekt als Datei exportieren.`)
    }
  }, [project, canSave])

  function changeFloor(next: Floor) {
    if (next === floor) return
    if (draft.length && !window.confirm('Den angefangenen Leitungsverlauf verwerfen und das Geschoss wechseln?')) return
    setDraft([]); setMeasurement([]); setFloor(next); setSelected(null)
  }
  function changeView(next: View) {
    if (next === view) return
    setMeasurement([]); setView(next); setWalkthrough(false)
  }
  function showInterior(room: InteriorFocus['room']) {
    setMeasurement([])
    setWalkthrough(false)
    setOptions((current) => ({ ...current, eg: true, og: false, roof: false }))
    setView('3d')
    setInteriorFocus((current) => ({ room, count: current.count + 1 }))
  }
  function toggleWalkthrough() {
    if (walking) {
      setWalkthrough(false)
      return
    }
    setMeasurement([])
    setOptions((current) => ({ ...current, eg: true, og: true, roof: true }))
    setView('3d')
    setWalkthrough(true)
  }
  function changeTool(next: Tool) {
    if (next === tool) return
    if (draft.length && !window.confirm('Den angefangenen Leitungsverlauf verwerfen?')) return
    setDraft([]); setMeasurement([]); setTool(next); setSelected(null)
    if (next !== 'select' && next !== 'measure') {
      setView('plan')
      setWalkthrough(false)
      const system = next === 'elektro-route' ? 'elektro' : next === 'lueftung-route' ? 'lueftung' : kindSystems[next]
      setOptions((current) => ({ ...current, [system]: true }))
      if (next === 'elektro-route') setRouteHeight(0.3)
      if (next === 'lueftung-route') setRouteHeight(2.4)
    }
  }
  function measure(position: MeasurementPoint) {
    if (position.x < -100 || position.x > 100 || position.y < -100 || position.y > 100 || position.z < -100 || position.z > 100) {
      setMessage('Dieser Messpunkt liegt außerhalb des unterstützten Koordinatenbereichs.')
      return
    }
    setMeasurement((current) => current.length === 1 ? [...current, position] : [position])
  }
  function place(position: Point3) {
    if (position.x < -100 || position.x > 100 || position.z < -100 || position.z > 100) {
      setMessage('Dieser Punkt liegt außerhalb des unterstützten Koordinatenbereichs.')
      return
    }
    if (routeSystem) {
      setDraft((current) => [...current, { ...position, height: routeHeight }])
    } else if (tool !== 'select' && tool !== 'measure' && tool !== 'elektro-route' && tool !== 'lueftung-route') {
      const point: InstallationPoint = { ...position, id: crypto.randomUUID(), floor, kind: tool, label: kindNames[tool], height: defaultHeights[tool] }
      setProject((current) => ({ ...current, points: [...current.points, point] }))
      setSelected(point.id); setTool('select')
    }
  }
  function finishRoute() {
    if (!routeSystem || draft.length < 2) return
    const route: Route = { id: crypto.randomUUID(), floor, system: routeSystem, label: routeSystem === 'elektro' ? 'Elektroleitung' : 'Lüftungsleitung', points: draft }
    setProject((current) => ({ ...current, routes: [...current.routes, route] }))
    setDraft([]); setSelected(route.id); setTool('select')
  }
  function updatePoint(update: Partial<InstallationPoint>) {
    if (!selectedPoint) return
    setProject((current) => ({ ...current, points: current.points.map((point) => point.id === selectedPoint.id ? { ...point, ...update } : point) }))
  }
  function updateRoute(update: Partial<Route>) {
    if (!selectedRoute) return
    setProject((current) => ({ ...current, routes: current.routes.map((route) => route.id === selectedRoute.id ? { ...route, ...update } : route) }))
  }
  function removeSelected() {
    if (!selected || !window.confirm('Das ausgewählte Element wirklich löschen?')) return
    setProject((current) => ({ ...current, points: current.points.filter((point) => point.id !== selected), routes: current.routes.filter((route) => route.id !== selected) }))
    setSelected(null)
  }
  function exportFile() {
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url; link.download = 'hausplanung.json'; link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage('Projektdatei zum Download bereitgestellt.')
    } catch (error) {
      setMessage(`Export fehlgeschlagen: ${error instanceof Error ? error.message : 'Unbekannter Fehler'}`)
    }
  }
  async function importFile(file: File) {
    try {
      if (file.size > 5_000_000) throw new Error('Die Projektdatei ist größer als 5 MB.')
      const imported = parseProject(await file.text())
      if (!window.confirm('Das aktuelle Projekt durch die importierte Datei ersetzen? Ggf. vorher exportieren.')) return
      setProject(imported); setSelected(null); setDraft([]); setMeasurement([]); setTool('select')
      setMessage(canSave ? 'Projekt importiert und lokal gespeichert.' : 'Projekt importiert. Die automatische Speicherung ist weiterhin pausiert; bitte exportieren oder Speicherung aktivieren.')
    } catch (error) {
      setMessage(`Import fehlgeschlagen: ${error instanceof Error ? error.message : 'Unbekannter Fehler'}. Das aktuelle Projekt blieb unverändert.`)
    }
  }
  function enableSaving() {
    if (!window.confirm('Das aktuell angezeigte Projekt lokal speichern? Ein vorhandenes lokales Projekt wird dabei überschrieben.')) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project))
      setCanSave(true); setMessage('Automatisches lokales Speichern aktiviert.')
    } catch (error) {
      setMessage(`Speichern nicht möglich: ${error instanceof Error ? error.message : 'Unbekannter Fehler'}. Bitte als Datei exportieren.`)
    }
  }
  const option = (key: keyof SceneOptions, label: string) => <label className="check"><input type="checkbox" checked={options[key]} onChange={(e) => setOptions((current) => ({ ...current, [key]: e.target.checked }))} />{label}</label>

  return <div className="app">
    <header className="topbar">
      <div className="brand"><div className="brand-icon">⌂</div><div><strong>HAUSPLAN</strong><span>DEIN ZUHAUSE IN 3D</span></div></div>
      <div className="header-center"><strong>Unser Haus</strong><span>EG + OG · Entwurfsplanung</span></div>
      <div className="header-actions">
        <button className="button button--plain" onClick={() => fileInput.current?.click()}>Importieren</button>
        <input ref={fileInput} hidden type="file" accept=".json,application/json" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void importFile(file) }} />
        <button className="button button--dark" onClick={exportFile}>↓ &nbsp;Projekt exportieren</button>
      </div>
    </header>
    <div className="status" role="status"><span className={canSave ? 'status-dot' : 'status-dot status-dot--error'} />{message}{!canSave && <button className="link-button" onClick={enableSaving}>Speicherung aktivieren</button>}</div>
    <main className="workspace">
      <aside className="panel left-panel">
        <div className="panel-heading"><span>PROJEKT</span><strong>Ansicht &amp; Gebäude</strong></div>
        <section>
          <div className="section-title">GESCHOSS <span>01</span></div>
          <div className="segmented">
            <button className={floor === 'eg' ? 'active' : ''} onClick={() => changeFloor('eg')}>Erdgeschoss</button>
            <button className={floor === 'og' ? 'active' : ''} onClick={() => changeFloor('og')}>Obergeschoss</button>
          </div>
          <p className="muted">Ausgewähltes Geschoss für Grundriss und Planung.</p>
        </section>
        <section>
          <div className="section-title">EBENEN <span>02</span></div>
          {view === '3d' && <><div className="check-row">{option('eg', 'Erdgeschoss')}{option('og', 'Obergeschoss')}</div>{option('roof', 'Dächer anzeigen')}</>}
          {option('elektro', 'Elektro anzeigen')}
          {option('lueftung', 'Lüftung anzeigen')}
        </section>
        <section>
          <div className="section-title">MATERIALIEN <span>03</span></div>
          <RalColorField
            label="Fassade"
            description="Außenwände &amp; Giebel"
            color={project.colors.facade}
            ral={project.colors.facadeRal}
            onColorChange={(facade) => setProject((p) => ({ ...p, colors: { ...p.colors, facade } }))}
            onRalChange={(facadeRal) => setProject((p) => ({ ...p, colors: { ...p.colors, facadeRal } }))}
          />
          <RalColorField
            label="Fensterrahmen"
            description="Fenster &amp; Garagentor"
            color={project.colors.windows}
            ral={project.colors.windowsRal}
            onColorChange={(windows) => setProject((p) => ({ ...p, colors: { ...p.colors, windows } }))}
            onRalChange={(windowsRal) => setProject((p) => ({ ...p, colors: { ...p.colors, windowsRal } }))}
          />
        </section>
        <details>
          <summary>Gebäudehöhen nach Schnitt A–A</summary>
          <p className="muted">Übernommene Ausgangswerte in Metern: EG und OG jeweils 2,76 m von Oberkante Fertigfußboden zu Oberkante Fertigfußboden, Garage 2,50 m und Dachanstieg 2,49 m bei 25° Dachneigung. Die Werte bleiben anpassbar.</p>
          {([
            ['egHeight', 'EG-Höhe', 2.2, 5], ['ogHeight', 'OG-Höhe', 2.2, 5],
            ['garageHeight', 'Garagenhöhe', 2, 5], ['roofRise', 'Dachanstieg', 0.2, 5],
          ] as const).map(([key, label, min, max]) => <NumberField key={key} label={`${label} (m)`} value={project.dimensions[key]} min={min} max={max} onChange={(value) => setProject((p) => ({ ...p, dimensions: { ...p.dimensions, [key]: value } }))} />)}
          <label className="field-label">Firstverlauf<select value={project.dimensions.ridge} onChange={(e) => setProject((p) => ({ ...p, dimensions: { ...p.dimensions, ridge: e.target.value === 'crosswise' ? 'crosswise' : 'lengthwise' } }))}><option value="lengthwise">Längs zum Haus</option><option value="crosswise">Quer zum Haus</option></select></label>
        </details>
        <div className="notice"><strong>ⓘ &nbsp;Entwurfsstand</strong><p>Grundrisse und Schnitt A–A manuell übertragen. Raumaufteilung, nicht bemaßte Öffnungen und Details vor Ort bzw. mit den Fachplänen abgleichen.</p></div>
      </aside>

      <section className="canvas-panel">
        <div className="canvas-toolbar">
          <div><span className="eyebrow">HAUSMODELL</span><h1>{view === 'plan' ? floorNames[floor] : walking ? 'Rundgang' : 'Perspektive'}</h1></div>
          <div className="canvas-actions">
            <button className={`button ${walking ? 'button--dark' : 'button--plain'} walkthrough-button`} aria-pressed={walking} onClick={toggleWalkthrough}>{walking ? 'Rundgang beenden' : 'Rundgang starten'}</button>
            <button className="button button--plain interior-view-button" onClick={() => showInterior('kitchen')}>Küche ansehen</button>
            <button className="button button--plain interior-view-button" onClick={() => showInterior('living')}>Wohnzimmer ansehen</button>
            <div className="segmented view-switch"><button className={view === 'plan' ? 'active' : ''} onClick={() => changeView('plan')}>▦ &nbsp;2D-Grundriss</button><button className={view === '3d' ? 'active' : ''} onClick={() => changeView('3d')}>◇ &nbsp;3D-Ansicht</button></div>
          </div>
        </div>
        <div className="canvas-wrap">
          <Scene project={project} floor={floor} view={view} options={options} selected={selected} interiorFocus={interiorFocus} draft={draft} drawing={drawing} measuring={measuring} measurement={measurement} walkthrough={walking} onPlace={place} onMeasure={measure} onSelect={(id) => { if (!drawing && !measuring) setSelected(id) }} onWalkthroughEnd={() => setWalkthrough(false)} />
          <div className="canvas-badge"><span className="status-dot" />{view === 'plan' ? `GRUNDRISS · ${floor === 'eg' ? 'EG' : 'OG'}` : walking ? 'RUNDGANG · AUGENHÖHE 1,65 M' : '3D-ANSICHT'}</div>
          <div className="canvas-help">{view === 'plan' ? 'Ziehen zum Verschieben · Mausrad zum Zoomen' : walking ? 'W/S oder ↑/↓ gehen · A/D seitwärts · ←/→ drehen · Ziehen zum Umsehen · Mausrad für Schritte · Umschalt schneller · Esc beendet' : 'Ziehen zum Drehen · Rechts ziehen zum Verschieben · Mausrad zum Zoomen'}</div>
          {view === '3d' && drawing && <div className="canvas-instruction">Zum Platzieren zurück zur 2D-Ansicht wechseln.</div>}
          {view === 'plan' && drawing && <div className="canvas-instruction">{routeSystem ? `Leitungspunkte anklicken · ${draft.length} gesetzt` : `${kindNames[tool as PointKind]} im Grundriss platzieren`}</div>}
          {measuring && <div className="canvas-instruction">{measurement.length === 0 ? 'Ersten Messpunkt anklicken' : measurement.length === 1 ? 'Zweiten Messpunkt anklicken' : `${formatMeasurement(measuredDistance ?? 0)} · Klick startet neue Messung`}</div>}
        </div>
        <div className="canvas-footer"><span><i className="legend-dot electrical" /> Elektro</span><span><i className="legend-dot ventilation" /> Lüftung</span><span>Maße in Metern · Schema, keine Ausführungsplanung</span></div>
      </section>

      <aside className="panel right-panel">
        <div className="panel-heading"><span>PLANUNG</span><strong>Werkzeuge</strong></div>
        <section>
          <div className="section-title">WERKZEUG <span>01</span></div>
          <button className={`tool-select ${tool === 'select' ? 'chosen' : ''}`} onClick={() => changeTool('select')}>↖ <span>Auswählen &amp; bearbeiten</span></button>
          <div className="tool-label">MESSEN</div>
          <button className={`tool-select ${measuring ? 'chosen' : ''}`} aria-pressed={measuring} onClick={() => changeTool('measure')}>↔ <span>Länge messen</span></button>
          {measuring && <div className="measurement-box" aria-live="polite">
            {measuredDistance === null ? <p className="muted">{view === 'plan' ? 'Zwei Punkte im Grundriss anklicken.' : 'Zwei Punkte auf sichtbaren Bauteilen anklicken.'} Die Länge wird direkt an der Strecke angezeigt.</p> : <><span className="measurement-label">GEMESSENE LÄNGE</span><strong className="measurement-value">{formatMeasurement(measuredDistance)}</strong><p className="muted">Ein weiterer Klick beginnt eine neue Messung.</p></>}
            <button className="button button--plain" disabled={!measurement.length} onClick={() => setMeasurement([])}>Messung löschen</button>
          </div>}
          <div className="tool-label"><i className="legend-dot electrical" /> ELEKTRO</div>
          <div className="tool-grid">{(['steckdose', 'schalter', 'leuchte'] as const).map((kind) => <button key={kind} className={tool === kind ? 'chosen' : ''} onClick={() => changeTool(kind)}><span>{kind === 'steckdose' ? '◉' : kind === 'schalter' ? '▣' : '✳'}</span>{kindNames[kind]}</button>)}
            <button className={tool === 'elektro-route' ? 'chosen' : ''} onClick={() => changeTool('elektro-route')}><span>⌁</span>Leitung</button></div>
          <div className="tool-label"><i className="legend-dot ventilation" /> LÜFTUNG</div>
          <div className="tool-grid">{(['zuluft', 'abluft'] as const).map((kind) => <button key={kind} className={tool === kind ? 'chosen' : ''} onClick={() => changeTool(kind)}><span>{kind === 'zuluft' ? '◉' : '△'}</span>{kindNames[kind]}</button>)}
            <button className={tool === 'lueftung-route' ? 'chosen' : ''} onClick={() => changeTool('lueftung-route')}><span>⌁</span>Leitung</button></div>
          {routeSystem && <div className="draft-box"><NumberField label="Höhe für nächsten Punkt (m)" value={routeHeight} min={0} max={20} onChange={setRouteHeight} /><p className="muted">Punkte im Grundriss anklicken. Höhe gilt jeweils für den nächsten Punkt.</p><div className="row"><button className="button button--dark" disabled={draft.length < 2} onClick={finishRoute}>Fertigstellen</button><button className="button button--plain" onClick={() => setDraft((current) => current.slice(0, -1))} disabled={!draft.length}>Letzten entfernen</button></div></div>}
        </section>
        <section>
          <div className="section-title">ELEMENTE · {floor === 'eg' ? 'EG' : 'OG'} <span>02</span></div>
          <div className="element-list">
            {project.points.filter((p) => p.floor === floor).map((p) => <button key={p.id} className={selected === p.id ? 'selected' : ''} onClick={() => { setSelected(p.id); changeToolForSelection() }}><i className={`legend-dot ${kindSystems[p.kind] === 'elektro' ? 'electrical' : 'ventilation'}`} /><span>{p.label}</span><small>{kindNames[p.kind]}</small></button>)}
            {project.routes.filter((r) => r.floor === floor).map((r) => <button key={r.id} className={selected === r.id ? 'selected' : ''} onClick={() => { setSelected(r.id); changeToolForSelection() }}><i className={`legend-dot ${r.system === 'elektro' ? 'electrical' : 'ventilation'}`} /><span>{r.label}</span><small>Leitung</small></button>)}
            {!project.points.some((p) => p.floor === floor) && !project.routes.some((r) => r.floor === floor) && <p className="empty">Noch keine Elemente. Wähle ein Werkzeug und klicke in den Grundriss.</p>}
          </div>
        </section>
        {(selectedPoint || selectedRoute) && <section>
          <div className="section-title">EIGENSCHAFTEN <span>03</span></div>
          <label className="field-label">Bezeichnung<input value={(selectedPoint ?? selectedRoute)?.label ?? ''} maxLength={120} onChange={(e) => { if (e.target.value.trim()) { if (selectedPoint) updatePoint({ label: e.target.value }); else updateRoute({ label: e.target.value }) } }} /></label>
          {selectedPoint && <div className="coord-grid">{(['x', 'z', 'height'] as const).map((axis) => <NumberField key={`${selectedPoint.id}-${axis}`} label={axis === 'height' ? 'Höhe (m)' : `${axis.toUpperCase()} (m)`} value={selectedPoint[axis]} min={axis === 'height' ? 0 : -100} max={axis === 'height' ? 20 : 100} onChange={(value) => updatePoint({ [axis]: value })} />)}</div>}
          {selectedRoute && <div className="route-points"><p className="muted">Stützpunkte und Höhen bearbeiten:</p>{selectedRoute.points.map((point, index) => <div className="route-point" key={index}><strong>Punkt {index + 1}</strong><div className="coord-grid">{(['x', 'z', 'height'] as const).map((axis) => <NumberField key={`${selectedRoute.id}-${index}-${axis}`} label={axis === 'height' ? 'Höhe' : axis.toUpperCase()} value={point[axis]} min={axis === 'height' ? 0 : -100} max={axis === 'height' ? 20 : 100} onChange={(value) => updateRoute({ points: selectedRoute.points.map((p, i) => i === index ? { ...p, [axis]: value } : p) })} />)}</div></div>)}</div>}
          <button className="delete-button" onClick={removeSelected}>Element löschen</button>
        </section>}
      </aside>
    </main>
  </div>

  function changeToolForSelection() {
    if (draft.length) {
      setMessage('Angefangener Leitungsverlauf bleibt aktiv. Zum Auswählen zuerst fertigstellen oder abbrechen.')
      return
    }
    setMeasurement([]); setTool('select')
  }
}

export default App
