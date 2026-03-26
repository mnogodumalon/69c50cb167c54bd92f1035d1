import { useState, useEffect } from 'react';
import type { WerkzeugeGeraete, Mitarbeiter } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { WerkzeugeGeraeteDialog } from '@/components/dialogs/WerkzeugeGeraeteDialog';
import { MitarbeiterDialog } from '@/components/dialogs/MitarbeiterDialog';
import { useDashboardData } from '@/hooks/useDashboardData';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  IconCircleCheck,
  IconTool,
  IconUser,
  IconCalendar,
  IconMapPin,
  IconArrowLeft,
  IconRefresh,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Werkzeug' },
  { label: 'Mitarbeiter' },
  { label: 'Leihdetails' },
  { label: 'Bestätigung' },
];

const ZUSTAND_STATUS_MAP: Record<string, { key: string; label: string }> = {
  neuwertig: { key: 'neuwertig', label: 'Neuwertig' },
  gut: { key: 'gut', label: 'Gut' },
  gebrauchsspuren: { key: 'gebrauchsspuren', label: 'Gebrauchsspuren' },
  reparaturbeduertig: { key: 'reparaturbeduertig', label: 'Reparaturbedürftig' },
  ausser_betrieb: { key: 'ausser_betrieb', label: 'Außer Betrieb' },
};

function getToolStatusColor(zustandKey: string | undefined): string {
  switch (zustandKey) {
    case 'neuwertig':
    case 'gut':
      return 'bg-green-100 text-green-700';
    case 'gebrauchsspuren':
      return 'bg-amber-100 text-amber-700';
    case 'reparaturbeduertig':
    case 'ausser_betrieb':
      return 'bg-red-100 text-red-700';
    default:
      return 'bg-muted text-muted-foreground';
  }
}

function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-');
  return `${day}.${month}.${year}`;
}

export default function WerkzeugAusleiheWizardPage() {
  const { werkzeugeGeraete, mitarbeiter, loading, error, fetchAll } = useDashboardData();

  // Read URL params for deep-linking
  const getInitialStep = (): number => {
    const hash = window.location.hash;
    const queryStart = hash.indexOf('?');
    if (queryStart === -1) return 1;
    const params = new URLSearchParams(hash.slice(queryStart + 1));
    const step = parseInt(params.get('step') ?? '', 10);
    if (step >= 1 && step <= 4) return step;
    return 1;
  };

  const getPreselectedToolId = (): string | null => {
    const hash = window.location.hash;
    const queryStart = hash.indexOf('?');
    if (queryStart === -1) return null;
    const params = new URLSearchParams(hash.slice(queryStart + 1));
    return params.get('werkzeugId') ?? null;
  };

  const [currentStep, setCurrentStep] = useState<number>(getInitialStep);
  const [selectedTool, setSelectedTool] = useState<WerkzeugeGeraete | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<Mitarbeiter | null>(null);

  // Loan details form state
  const [ausleihdatum, setAusleihdatum] = useState<string>(new Date().toISOString().split('T')[0]);
  const [geplanteRueckgabe, setGeplanteRueckgabe] = useState<string>('');
  const [einsatzort, setEinsatzort] = useState<string>('');
  const [zustandAusleihe, setZustandAusleihe] = useState<string>('gut');
  const [bemerkungAusleihe, setBemerkungAusleihe] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Dialog open state
  const [werkzeugDialogOpen, setWerkzeugDialogOpen] = useState<boolean>(false);
  const [mitarbeiterDialogOpen, setMitarbeiterDialogOpen] = useState<boolean>(false);

  // Handle werkzeugId pre-selection from URL
  useEffect(() => {
    const preselectedId = getPreselectedToolId();
    if (preselectedId && werkzeugeGeraete.length > 0 && !selectedTool) {
      const tool = werkzeugeGeraete.find(w => w.record_id === preselectedId);
      if (tool) {
        setSelectedTool(tool);
        if (currentStep === 1) {
          setCurrentStep(2);
        }
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [werkzeugeGeraete]);

  // Filter out tools that are ausser_betrieb
  const availableTools = werkzeugeGeraete.filter(
    w => w.fields.zustand?.key !== 'ausser_betrieb'
  );

  function handleToolSelect(id: string) {
    const tool = werkzeugeGeraete.find(w => w.record_id === id);
    if (tool) {
      setSelectedTool(tool);
      setCurrentStep(2);
    }
  }

  function handleEmployeeSelect(id: string) {
    const employee = mitarbeiter.find(m => m.record_id === id);
    if (employee) {
      setSelectedEmployee(employee);
      setCurrentStep(3);
    }
  }

  async function handleSubmitLoan() {
    if (!selectedTool || !selectedEmployee) return;
    if (!geplanteRueckgabe) {
      setSubmitError('Bitte ein geplantes Rückgabedatum angeben.');
      return;
    }
    if (geplanteRueckgabe <= ausleihdatum) {
      setSubmitError('Das Rückgabedatum muss nach dem Ausleihdatum liegen.');
      return;
    }
    setSubmitError(null);
    setSubmitting(true);
    try {
      await LivingAppsService.createAusleiheRueckgabeEntry({
        werkzeug: createRecordUrl(APP_IDS.WERKZEUGE_GERAETE, selectedTool.record_id),
        mitarbeiter: createRecordUrl(APP_IDS.MITARBEITER, selectedEmployee.record_id),
        ausleihdatum,
        geplante_rueckgabe: geplanteRueckgabe,
        einsatzort: einsatzort || undefined,
        zustand_ausleihe: zustandAusleihe,
        bemerkung_ausleihe: bemerkungAusleihe || undefined,
      });
      await fetchAll();
      setCurrentStep(4);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Fehler beim Speichern der Ausleihe.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setSelectedTool(null);
    setSelectedEmployee(null);
    setAusleihdatum(new Date().toISOString().split('T')[0]);
    setGeplanteRueckgabe('');
    setEinsatzort('');
    setZustandAusleihe('gut');
    setBemerkungAusleihe('');
    setSubmitError(null);
    setCurrentStep(1);
  }

  return (
    <IntentWizardShell
      title="Werkzeug ausleihen"
      subtitle="Werkzeug einem Mitarbeiter für einen Einsatzort zuweisen"
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* Step 1: Select Tool */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Werkzeug auswählen</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Wähle das Werkzeug aus, das ausgeliehen werden soll.
            </p>
          </div>
          <EntitySelectStep
            items={availableTools.map(w => ({
              id: w.record_id,
              title: w.fields.bezeichnung ?? '(Kein Name)',
              subtitle: [
                w.fields.kategorie?.label,
                w.fields.standort,
              ]
                .filter(Boolean)
                .join(' · '),
              status: w.fields.zustand
                ? {
                    key: w.fields.zustand.key,
                    label: ZUSTAND_STATUS_MAP[w.fields.zustand.key]?.label ?? w.fields.zustand.label,
                  }
                : undefined,
              stats: [
                { label: 'Inventarnr.', value: w.fields.inventarnummer ?? '—' },
                { label: 'Standort', value: w.fields.standort ?? '—' },
              ],
              icon: <IconTool size={18} className="text-primary" />,
            }))}
            onSelect={handleToolSelect}
            searchPlaceholder="Werkzeug suchen..."
            emptyText="Keine verfügbaren Werkzeuge gefunden."
            emptyIcon={<IconTool size={32} />}
            createLabel="Neues Werkzeug anlegen"
            onCreateNew={() => setWerkzeugDialogOpen(true)}
            createDialog={
              <WerkzeugeGeraeteDialog
                open={werkzeugDialogOpen}
                onClose={() => setWerkzeugDialogOpen(false)}
                onSubmit={async (fields) => {
                  await LivingAppsService.createWerkzeugeGeraeteEntry(fields);
                  await fetchAll();
                }}
                enablePhotoScan={AI_PHOTO_SCAN['WerkzeugeGeraete']}
                enablePhotoLocation={AI_PHOTO_LOCATION['WerkzeugeGeraete']}
              />
            }
          />
        </div>
      )}

      {/* Step 2: Select Employee */}
      {currentStep === 2 && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCurrentStep(1)}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <IconArrowLeft size={14} />
              Zurück
            </button>
          </div>

          {selectedTool && (
            <div className="rounded-xl border bg-card p-4 flex items-center gap-3 overflow-hidden">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <IconTool size={18} className="text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{selectedTool.fields.bezeichnung ?? '—'}</p>
                <p className="text-xs text-muted-foreground truncate">
                  {[selectedTool.fields.kategorie?.label, selectedTool.fields.inventarnummer]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              {selectedTool.fields.zustand && (
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${getToolStatusColor(selectedTool.fields.zustand.key)}`}
                >
                  {selectedTool.fields.zustand.label}
                </span>
              )}
            </div>
          )}

          <div>
            <h2 className="text-lg font-semibold">Mitarbeiter auswählen</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Wähle den Mitarbeiter aus, der das Werkzeug ausleiht.
            </p>
          </div>
          <EntitySelectStep
            items={mitarbeiter.map(m => ({
              id: m.record_id,
              title: [m.fields.vorname, m.fields.nachname].filter(Boolean).join(' ') || '(Kein Name)',
              subtitle: m.fields.abteilung?.label,
              status: m.fields.abteilung
                ? { key: m.fields.abteilung.key, label: m.fields.abteilung.label }
                : undefined,
              stats: [
                { label: 'Tel.', value: m.fields.telefon ?? '—' },
                { label: 'Personal-Nr.', value: m.fields.personalnummer ?? '—' },
              ],
              icon: <IconUser size={18} className="text-primary" />,
            }))}
            onSelect={handleEmployeeSelect}
            searchPlaceholder="Mitarbeiter suchen..."
            emptyText="Keine Mitarbeiter gefunden."
            emptyIcon={<IconUser size={32} />}
            createLabel="Neuen Mitarbeiter anlegen"
            onCreateNew={() => setMitarbeiterDialogOpen(true)}
            createDialog={
              <MitarbeiterDialog
                open={mitarbeiterDialogOpen}
                onClose={() => setMitarbeiterDialogOpen(false)}
                onSubmit={async (fields) => {
                  await LivingAppsService.createMitarbeiterEntry(fields);
                  await fetchAll();
                }}
                enablePhotoScan={AI_PHOTO_SCAN['Mitarbeiter']}
                enablePhotoLocation={AI_PHOTO_LOCATION['Mitarbeiter']}
              />
            }
          />
        </div>
      )}

      {/* Step 3: Loan Details */}
      {currentStep === 3 && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCurrentStep(2)}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <IconArrowLeft size={14} />
              Zurück
            </button>
          </div>

          {/* Summary card */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {selectedTool && (
              <div className="rounded-xl border bg-card p-4 flex items-start gap-3 overflow-hidden">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <IconTool size={16} className="text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Werkzeug</p>
                  <p className="font-semibold text-sm truncate mt-0.5">{selectedTool.fields.bezeichnung ?? '—'}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {selectedTool.fields.kategorie?.label ?? '—'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Inv.: {selectedTool.fields.inventarnummer ?? '—'}
                  </p>
                </div>
              </div>
            )}
            {selectedEmployee && (
              <div className="rounded-xl border bg-card p-4 flex items-start gap-3 overflow-hidden">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <IconUser size={16} className="text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Mitarbeiter</p>
                  <p className="font-semibold text-sm truncate mt-0.5">
                    {[selectedEmployee.fields.vorname, selectedEmployee.fields.nachname].filter(Boolean).join(' ') || '—'}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {selectedEmployee.fields.abteilung?.label ?? '—'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Form */}
          <div className="rounded-xl border bg-card p-5 space-y-4">
            <h2 className="text-base font-semibold">Leihdetails erfassen</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="ausleihdatum">
                  Ausleihdatum <span className="text-muted-foreground font-normal">(Pflichtfeld)</span>
                </Label>
                <div className="relative">
                  <IconCalendar size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  <Input
                    id="ausleihdatum"
                    type="date"
                    value={ausleihdatum}
                    onChange={e => setAusleihdatum(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="geplante_rueckgabe">
                  Geplante Rückgabe <span className="text-muted-foreground font-normal">(Pflichtfeld)</span>
                </Label>
                <div className="relative">
                  <IconCalendar size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  <Input
                    id="geplante_rueckgabe"
                    type="date"
                    value={geplanteRueckgabe}
                    min={ausleihdatum}
                    onChange={e => setGeplanteRueckgabe(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="einsatzort">
                <span className="flex items-center gap-1.5">
                  <IconMapPin size={14} className="text-muted-foreground" />
                  Baustelle / Einsatzort
                </span>
              </Label>
              <Input
                id="einsatzort"
                placeholder="z.B. Baustelle Musterstraße 12, Berlin"
                value={einsatzort}
                onChange={e => setEinsatzort(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="zustand_ausleihe">Zustand bei Ausleihe</Label>
              <Select value={zustandAusleihe} onValueChange={setZustandAusleihe}>
                <SelectTrigger id="zustand_ausleihe">
                  <SelectValue placeholder="Zustand auswählen..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="neuwertig">Neuwertig</SelectItem>
                  <SelectItem value="gut">Gut</SelectItem>
                  <SelectItem value="gebrauchsspuren">Gebrauchsspuren</SelectItem>
                  <SelectItem value="reparaturbeduertig">Reparaturbedürftig</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="bemerkung_ausleihe">Bemerkung (optional)</Label>
              <Textarea
                id="bemerkung_ausleihe"
                placeholder="Hinweise zur Ausleihe..."
                value={bemerkungAusleihe}
                onChange={e => setBemerkungAusleihe(e.target.value)}
                rows={3}
              />
            </div>

            {submitError && (
              <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
                {submitError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <Button
                variant="outline"
                onClick={() => setCurrentStep(2)}
                className="w-full sm:w-auto"
              >
                <IconArrowLeft size={15} className="mr-1.5" />
                Zurück
              </Button>
              <Button
                onClick={handleSubmitLoan}
                disabled={submitting || !geplanteRueckgabe}
                className="w-full sm:flex-1"
              >
                {submitting ? 'Wird gebucht...' : 'Ausleihe buchen'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Confirmation */}
      {currentStep === 4 && (
        <div className="flex flex-col items-center py-8 space-y-6">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
            <IconCircleCheck size={36} className="text-green-600" stroke={1.5} />
          </div>

          <div className="text-center">
            <h2 className="text-xl font-bold">Ausleihe erfolgreich gebucht!</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Das Werkzeug wurde dem Mitarbeiter zugewiesen.
            </p>
          </div>

          <div className="w-full max-w-md rounded-xl border bg-card overflow-hidden">
            <div className="bg-muted/40 px-5 py-3 border-b">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Zusammenfassung</p>
            </div>
            <div className="divide-y">
              <div className="flex items-center gap-3 px-5 py-3">
                <IconTool size={16} className="text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground">Werkzeug</p>
                  <p className="text-sm font-medium truncate">{selectedTool?.fields.bezeichnung ?? '—'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 px-5 py-3">
                <IconUser size={16} className="text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground">Mitarbeiter</p>
                  <p className="text-sm font-medium truncate">
                    {[selectedEmployee?.fields.vorname, selectedEmployee?.fields.nachname]
                      .filter(Boolean)
                      .join(' ') || '—'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 px-5 py-3">
                <IconCalendar size={16} className="text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground">Ausleihdatum</p>
                  <p className="text-sm font-medium">{formatDate(ausleihdatum)}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 px-5 py-3">
                <IconCalendar size={16} className="text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground">Geplante Rückgabe</p>
                  <p className="text-sm font-medium">{formatDate(geplanteRueckgabe)}</p>
                </div>
              </div>
              {einsatzort && (
                <div className="flex items-center gap-3 px-5 py-3">
                  <IconMapPin size={16} className="text-muted-foreground shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-muted-foreground">Einsatzort</p>
                    <p className="text-sm font-medium truncate">{einsatzort}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md">
            <Button
              variant="outline"
              onClick={handleReset}
              className="w-full sm:flex-1"
            >
              <IconRefresh size={15} className="mr-1.5" />
              Neue Ausleihe
            </Button>
            <Button
              asChild
              className="w-full sm:flex-1"
            >
              <a href="#/">Zur Übersicht</a>
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
