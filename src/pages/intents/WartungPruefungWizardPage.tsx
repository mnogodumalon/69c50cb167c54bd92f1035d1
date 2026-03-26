import { useState, useEffect, useCallback } from 'react';
import type { WerkzeugeGeraete } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { WerkzeugeGeraeteDialog } from '@/components/dialogs/WerkzeugeGeraeteDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  IconPlus,
  IconCircleCheck,
  IconAlertTriangle,
  IconTool,
  IconLoader2,
  IconArrowLeft,
  IconArrowRight,
  IconSearch,
} from '@tabler/icons-react';

// ---- Types ----

interface InspectionForm {
  pruefart: string;
  pruefdatum: string;
  naechstes_pruefdatum: string;
  pruefer_vorname: string;
  pruefer_nachname: string;
  ergebnis: string;
  naechste_massnahme: string;
  bemerkung_wartung: string;
}

interface SavedResult {
  toolId: string;
  toolName: string;
  ergebnis: string;
  success: boolean;
}

// ---- Helpers ----

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getZustandColor(key: string | undefined): string {
  switch (key) {
    case 'neuwertig': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
    case 'gut': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
    case 'gebrauchsspuren': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300';
    case 'reparaturbeduertig': return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300';
    case 'ausser_betrieb': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
    default: return 'bg-muted text-muted-foreground';
  }
}

function getZustandLabel(key: string | undefined): string {
  switch (key) {
    case 'neuwertig': return 'Neuwertig';
    case 'gut': return 'Gut';
    case 'gebrauchsspuren': return 'Gebrauchsspuren';
    case 'reparaturbeduertig': return 'Reparaturbedürftig';
    case 'ausser_betrieb': return 'Außer Betrieb';
    default: return key ?? '—';
  }
}

function getErgebnisColor(key: string): string {
  switch (key) {
    case 'bestanden': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
    case 'bestanden_maengel': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300';
    case 'nicht_bestanden': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
    case 'ausser_betrieb': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
    default: return 'bg-muted text-muted-foreground';
  }
}

function getErgebnisLabel(key: string): string {
  switch (key) {
    case 'bestanden': return 'Bestanden – keine Mängel';
    case 'bestanden_maengel': return 'Bestanden – mit Mängeln';
    case 'nicht_bestanden': return 'Nicht bestanden';
    case 'ausser_betrieb': return 'Außer Betrieb gesetzt';
    default: return key;
  }
}

// ---- Wizard Steps Config ----

const WIZARD_STEPS = [
  { label: 'Werkzeuge auswählen' },
  { label: 'Prüfdetails erfassen' },
  { label: 'Ergebnis & Abschluss' },
];

// ---- Main Component ----

export default function WartungPruefungWizardPage() {
  // --- Data State ---
  const [werkzeuge, setWerkzeuge] = useState<WerkzeugeGeraete[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // --- Wizard Step (1-based) ---
  const [currentStep, setCurrentStep] = useState(1);

  // --- Step 1: Tool Selection ---
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [newToolDialogOpen, setNewToolDialogOpen] = useState(false);

  // --- Step 2: Inspection Form ---
  const [form, setForm] = useState<InspectionForm>({
    pruefart: '',
    pruefdatum: todayIso(),
    naechstes_pruefdatum: '',
    pruefer_vorname: '',
    pruefer_nachname: '',
    ergebnis: '',
    naechste_massnahme: '',
    bemerkung_wartung: '',
  });
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState(0);

  // --- Step 3: Results ---
  const [savedResults, setSavedResults] = useState<SavedResult[]>([]);

  // --- Data Fetching ---
  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const data = await LivingAppsService.getWerkzeugeGeraete();
      setWerkzeuge(data);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Werkzeuge'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  // --- Deep-Link: read ?step= and ?werkzeugId= from URL (hash-based) ---
  useEffect(() => {
    const hash = window.location.hash;
    const queryStart = hash.indexOf('?');
    if (queryStart === -1) return;
    const params = new URLSearchParams(hash.slice(queryStart + 1));
    const stepParam = parseInt(params.get('step') ?? '', 10);
    if (stepParam >= 1 && stepParam <= WIZARD_STEPS.length) {
      setCurrentStep(stepParam);
    }
    const werkzeugId = params.get('werkzeugId');
    if (werkzeugId) {
      setSelectedIds(new Set([werkzeugId]));
    }
  }, []);

  // --- Sync step to URL ---
  useEffect(() => {
    const hash = window.location.hash;
    const pathEnd = hash.indexOf('?');
    const basePath = pathEnd === -1 ? hash : hash.slice(0, pathEnd);
    const queryStart = pathEnd === -1 ? -1 : pathEnd;
    const existingParams = queryStart !== -1
      ? new URLSearchParams(hash.slice(queryStart + 1))
      : new URLSearchParams();
    if (currentStep > 1) {
      existingParams.set('step', String(currentStep));
    } else {
      existingParams.delete('step');
    }
    const newQuery = existingParams.toString();
    const newHash = newQuery ? `${basePath}?${newQuery}` : basePath;
    if (window.location.hash !== newHash) {
      window.history.replaceState(null, '', newHash);
    }
  }, [currentStep]);

  // --- Computed ---
  const filteredWerkzeuge = werkzeuge.filter(w => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const name = (w.fields.bezeichnung ?? '').toLowerCase();
    const kat = (w.fields.kategorie?.label ?? '').toLowerCase();
    return name.includes(q) || kat.includes(q);
  });

  const selectedTools = werkzeuge.filter(w => selectedIds.has(w.record_id));

  // --- Handlers ---

  function toggleTool(id: string) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handleSelectAll() {
    if (filteredWerkzeuge.every(w => selectedIds.has(w.record_id))) {
      setSelectedIds(prev => {
        const next = new Set(prev);
        filteredWerkzeuge.forEach(w => next.delete(w.record_id));
        return next;
      });
    } else {
      setSelectedIds(prev => {
        const next = new Set(prev);
        filteredWerkzeuge.forEach(w => next.add(w.record_id));
        return next;
      });
    }
  }

  async function handleSaveInspections() {
    if (!form.pruefart || !form.pruefdatum || !form.ergebnis) return;
    setSaving(true);
    setSaveProgress(0);
    const results: SavedResult[] = [];
    for (let i = 0; i < selectedTools.length; i++) {
      const tool = selectedTools[i];
      try {
        await LivingAppsService.createWartungPruefungEntry({
          werkzeug_wartung: createRecordUrl(APP_IDS.WERKZEUGE_GERAETE, tool.record_id),
          pruefart: form.pruefart,
          pruefdatum: form.pruefdatum,
          naechstes_pruefdatum: form.naechstes_pruefdatum || undefined,
          pruefer_vorname: form.pruefer_vorname || undefined,
          pruefer_nachname: form.pruefer_nachname || undefined,
          ergebnis: form.ergebnis,
          naechste_massnahme: form.naechste_massnahme || undefined,
          bemerkung_wartung: form.bemerkung_wartung || undefined,
        });
        results.push({
          toolId: tool.record_id,
          toolName: tool.fields.bezeichnung ?? 'Unbekannt',
          ergebnis: form.ergebnis,
          success: true,
        });
      } catch {
        results.push({
          toolId: tool.record_id,
          toolName: tool.fields.bezeichnung ?? 'Unbekannt',
          ergebnis: form.ergebnis,
          success: false,
        });
      }
      setSaveProgress(i + 1);
    }
    setSaving(false);
    setSavedResults(results);
    setCurrentStep(3);
  }

  function handleReset() {
    setSelectedIds(new Set());
    setSearchQuery('');
    setForm({
      pruefart: '',
      pruefdatum: todayIso(),
      naechstes_pruefdatum: '',
      pruefer_vorname: '',
      pruefer_nachname: '',
      ergebnis: '',
      naechste_massnahme: '',
      bemerkung_wartung: '',
    });
    setSavedResults([]);
    setSaveProgress(0);
    setCurrentStep(1);
  }

  // --- Derived flags for step 3 ---
  const allSucceeded = savedResults.every(r => r.success);
  const allPassed = savedResults.every(r => r.ergebnis === 'bestanden');
  const hasCritical = savedResults.some(
    r => r.ergebnis === 'nicht_bestanden' || r.ergebnis === 'ausser_betrieb'
  );

  // ---- Render ----

  return (
    <IntentWizardShell
      title="Wartung & Prüfung"
      subtitle="Prüfprotokolle für Werkzeuge und Geräte erfassen"
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* ===== STEP 1: Tool Selection ===== */}
      {currentStep === 1 && (
        <div className="space-y-4">
          {/* Header + Search */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <p className="text-sm text-muted-foreground">
                Wähle die Werkzeuge aus, die geprüft oder gewartet werden sollen.
              </p>
              <span className="text-sm font-semibold text-primary shrink-0">
                {selectedIds.size} {selectedIds.size === 1 ? 'Werkzeug' : 'Werkzeuge'} ausgewählt
              </span>
            </div>
            <div className="relative">
              <IconSearch
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
              />
              <Input
                placeholder="Werkzeug suchen..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          {/* Select All Toggle */}
          {filteredWerkzeuge.length > 0 && (
            <div className="flex items-center gap-2 px-1">
              <Checkbox
                id="select-all"
                checked={
                  filteredWerkzeuge.length > 0 &&
                  filteredWerkzeuge.every(w => selectedIds.has(w.record_id))
                }
                onCheckedChange={handleSelectAll}
              />
              <label
                htmlFor="select-all"
                className="text-sm text-muted-foreground cursor-pointer select-none"
              >
                Alle {filteredWerkzeuge.length > 0 ? `(${filteredWerkzeuge.length})` : ''} auswählen
              </label>
            </div>
          )}

          {/* Tool List */}
          {filteredWerkzeuge.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3 rounded-2xl border border-dashed">
              <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center">
                <IconTool size={18} className="text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground text-center">
                {searchQuery ? 'Keine Werkzeuge gefunden.' : 'Noch keine Werkzeuge vorhanden.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredWerkzeuge.map(tool => {
                const isSelected = selectedIds.has(tool.record_id);
                const zustandKey = tool.fields.zustand?.key;
                return (
                  <div
                    key={tool.record_id}
                    onClick={() => toggleTool(tool.record_id)}
                    className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors select-none ${
                      isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-card hover:bg-muted/50'
                    }`}
                  >
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleTool(tool.record_id)}
                      onClick={e => e.stopPropagation()}
                      className="shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm truncate">
                          {tool.fields.bezeichnung ?? '—'}
                        </span>
                        {tool.fields.kategorie?.label && (
                          <span className="text-xs text-muted-foreground truncate">
                            {tool.fields.kategorie.label}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        {zustandKey && (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getZustandColor(zustandKey)}`}
                          >
                            {getZustandLabel(zustandKey)}
                          </span>
                        )}
                        {tool.fields.pruefintervall_monate != null && (
                          <span className="text-xs text-muted-foreground">
                            Prüfintervall: {tool.fields.pruefintervall_monate} Mo.
                          </span>
                        )}
                        {tool.fields.inventarnummer && (
                          <span className="text-xs text-muted-foreground truncate">
                            Nr. {tool.fields.inventarnummer}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* New Tool Button */}
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setNewToolDialogOpen(true)}
          >
            <IconPlus size={16} className="mr-2" />
            Neues Werkzeug anlegen
          </Button>

          {/* Next Button */}
          <div className="flex justify-end pt-2">
            <Button
              disabled={selectedIds.size === 0}
              onClick={() => setCurrentStep(2)}
            >
              Weiter
              <IconArrowRight size={16} className="ml-2" />
            </Button>
          </div>
        </div>
      )}

      {/* ===== STEP 2: Inspection Details ===== */}
      {currentStep === 2 && (
        <div className="space-y-6">
          {/* Summary */}
          <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
            <p className="text-sm font-semibold">
              {selectedTools.length} {selectedTools.length === 1 ? 'Werkzeug wird' : 'Werkzeuge werden'} geprüft
            </p>
            <div className="flex flex-wrap gap-2">
              {selectedTools.map(tool => (
                <Badge key={tool.record_id} variant="secondary" className="text-xs">
                  {tool.fields.bezeichnung ?? '—'}
                </Badge>
              ))}
            </div>
          </div>

          {/* Form */}
          <div className="space-y-4">
            {/* pruefart */}
            <div className="space-y-2">
              <Label htmlFor="pruefart">
                Prüfart <span className="text-destructive">*</span>
              </Label>
              <Select
                value={form.pruefart || 'none'}
                onValueChange={v => setForm(f => ({ ...f, pruefart: v === 'none' ? '' : v }))}
              >
                <SelectTrigger id="pruefart">
                  <SelectValue placeholder="Prüfart wählen..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Bitte wählen —</SelectItem>
                  <SelectItem value="dguv_v3">Regelmäßige Prüfung (DGUV V3)</SelectItem>
                  <SelectItem value="sichtpruefung">Sichtprüfung</SelectItem>
                  <SelectItem value="wartung">Wartung / Service</SelectItem>
                  <SelectItem value="reparatur">Reparatur</SelectItem>
                  <SelectItem value="kalibrierung">Kalibrierung</SelectItem>
                  <SelectItem value="sonstige">Sonstige Prüfung</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="pruefdatum">
                  Prüfdatum <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="pruefdatum"
                  type="date"
                  value={form.pruefdatum}
                  onChange={e => setForm(f => ({ ...f, pruefdatum: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="naechstes_pruefdatum">Nächstes Prüfdatum</Label>
                <Input
                  id="naechstes_pruefdatum"
                  type="date"
                  min={form.pruefdatum || undefined}
                  value={form.naechstes_pruefdatum}
                  onChange={e => setForm(f => ({ ...f, naechstes_pruefdatum: e.target.value }))}
                />
              </div>
            </div>

            {/* Inspector name */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="pruefer_vorname">Prüfer Vorname</Label>
                <Input
                  id="pruefer_vorname"
                  value={form.pruefer_vorname}
                  placeholder="Vorname"
                  onChange={e => setForm(f => ({ ...f, pruefer_vorname: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pruefer_nachname">Prüfer Nachname</Label>
                <Input
                  id="pruefer_nachname"
                  value={form.pruefer_nachname}
                  placeholder="Nachname"
                  onChange={e => setForm(f => ({ ...f, pruefer_nachname: e.target.value }))}
                />
              </div>
            </div>

            {/* ergebnis */}
            <div className="space-y-2">
              <Label>
                Prüfergebnis <span className="text-destructive">*</span>
              </Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { key: 'bestanden', label: 'Bestanden – keine Mängel', color: 'border-green-300 bg-green-50 dark:bg-green-950/20' },
                  { key: 'bestanden_maengel', label: 'Bestanden – mit Mängeln', color: 'border-yellow-300 bg-yellow-50 dark:bg-yellow-950/20' },
                  { key: 'nicht_bestanden', label: 'Nicht bestanden', color: 'border-red-300 bg-red-50 dark:bg-red-950/20' },
                  { key: 'ausser_betrieb', label: 'Außer Betrieb gesetzt', color: 'border-red-400 bg-red-100 dark:bg-red-950/30' },
                ].map(opt => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setForm(f => ({ ...f, ergebnis: opt.key }))}
                    className={`flex items-center gap-2 p-3 rounded-xl border-2 text-sm text-left transition-colors w-full ${
                      form.ergebnis === opt.key
                        ? `${opt.color} font-semibold`
                        : 'border-border bg-card hover:bg-muted/50'
                    }`}
                  >
                    <span
                      className={`w-3 h-3 rounded-full shrink-0 ${
                        form.ergebnis === opt.key ? 'bg-current' : 'border-2 border-muted-foreground/40'
                      }`}
                    />
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* naechste_massnahme */}
            <div className="space-y-2">
              <Label htmlFor="naechste_massnahme">Nächste Maßnahme / Hinweise</Label>
              <Textarea
                id="naechste_massnahme"
                value={form.naechste_massnahme}
                placeholder="Nächste Schritte, Maßnahmen oder Hinweise..."
                rows={3}
                onChange={e => setForm(f => ({ ...f, naechste_massnahme: e.target.value }))}
              />
            </div>

            {/* bemerkung_wartung */}
            <div className="space-y-2">
              <Label htmlFor="bemerkung_wartung">Bemerkungen zur Wartung</Label>
              <Textarea
                id="bemerkung_wartung"
                value={form.bemerkung_wartung}
                placeholder="Weitere Bemerkungen..."
                rows={3}
                onChange={e => setForm(f => ({ ...f, bemerkung_wartung: e.target.value }))}
              />
            </div>
          </div>

          {/* Saving progress indicator */}
          {saving && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-primary/5 border border-primary/20">
              <IconLoader2 size={18} className="text-primary animate-spin shrink-0" />
              <span className="text-sm font-medium text-primary">
                Speichere {saveProgress} von {selectedTools.length}...
              </span>
            </div>
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between pt-2 gap-3">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(1)}
              disabled={saving}
            >
              <IconArrowLeft size={16} className="mr-2" />
              Zurück
            </Button>
            <Button
              onClick={handleSaveInspections}
              disabled={saving || !form.pruefart || !form.pruefdatum || !form.ergebnis}
            >
              {saving ? (
                <>
                  <IconLoader2 size={16} className="mr-2 animate-spin" />
                  Speichere...
                </>
              ) : (
                <>
                  Prüfungen speichern
                  <IconArrowRight size={16} className="ml-2" />
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* ===== STEP 3: Results Summary ===== */}
      {currentStep === 3 && (
        <div className="space-y-6">
          {/* Hero summary */}
          <div className="flex flex-col items-center py-8 gap-4">
            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center ${
                allSucceeded && allPassed
                  ? 'bg-green-100 dark:bg-green-900/30'
                  : 'bg-amber-100 dark:bg-amber-900/30'
              }`}
            >
              {allSucceeded && allPassed ? (
                <IconCircleCheck size={32} className="text-green-600 dark:text-green-400" />
              ) : (
                <IconAlertTriangle size={32} className="text-amber-600 dark:text-amber-400" />
              )}
            </div>
            <div className="text-center space-y-1">
              <h2 className="text-xl font-bold">
                {savedResults.filter(r => r.success).length} Prüfprotokoll
                {savedResults.filter(r => r.success).length !== 1 ? 'e' : ''} erstellt
              </h2>
              {!allSucceeded && (
                <p className="text-sm text-destructive">
                  {savedResults.filter(r => !r.success).length} Protokoll
                  {savedResults.filter(r => !r.success).length !== 1 ? 'e konnten' : ' konnte'} nicht gespeichert werden.
                </p>
              )}
            </div>
          </div>

          {/* Results list */}
          <div className="space-y-2">
            {savedResults.map(result => (
              <div
                key={result.toolId}
                className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${
                  result.success ? 'bg-card' : 'bg-destructive/5 border-destructive/20'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {result.success ? (
                    <IconCircleCheck size={18} className="text-green-500 shrink-0" />
                  ) : (
                    <IconAlertTriangle size={18} className="text-destructive shrink-0" />
                  )}
                  <span className="text-sm font-medium truncate">{result.toolName}</span>
                </div>
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium shrink-0 ${getErgebnisColor(result.ergebnis)}`}
                >
                  {getErgebnisLabel(result.ergebnis)}
                </span>
              </div>
            ))}
          </div>

          {/* Critical warning */}
          {hasCritical && (
            <div className="flex items-start gap-3 p-4 rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/40">
              <IconAlertTriangle
                size={18}
                className="text-red-600 dark:text-red-400 shrink-0 mt-0.5"
              />
              <p className="text-sm text-red-800 dark:text-red-300 font-medium">
                Bitte beachten: Diese Werkzeuge dürfen nicht mehr eingesetzt werden.
              </p>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={handleReset}>
              <IconTool size={16} className="mr-2" />
              Weitere Prüfung
            </Button>
            <Button className="flex-1" asChild>
              <a href="#/">
                <IconCircleCheck size={16} className="mr-2" />
                Zur Übersicht
              </a>
            </Button>
          </div>
        </div>
      )}

      {/* ===== DIALOG: New Tool ===== */}
      <WerkzeugeGeraeteDialog
        open={newToolDialogOpen}
        onClose={() => setNewToolDialogOpen(false)}
        onSubmit={async fields => {
          const result = await LivingAppsService.createWerkzeugeGeraeteEntry(fields);
          await fetchAll();
          // Auto-select the newly created tool
          if (result && typeof result === 'object') {
            const entries = Object.entries(result as Record<string, unknown>);
            const newId = entries[0]?.[0];
            if (newId) {
              setSelectedIds(prev => new Set([...prev, newId]));
            }
          }
        }}
        enablePhotoScan={AI_PHOTO_SCAN['WerkzeugeGeraete']}
        enablePhotoLocation={AI_PHOTO_LOCATION['WerkzeugeGeraete']}
      />
    </IntentWizardShell>
  );
}
