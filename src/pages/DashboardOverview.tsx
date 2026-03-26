import { useState, useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichAusleiheRueckgabe, enrichWartungPruefung } from '@/lib/enrich';
import type { EnrichedAusleiheRueckgabe, EnrichedWartungPruefung } from '@/types/enriched';
import type { WerkzeugeGeraete } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { AusleiheRueckgabeDialog } from '@/components/dialogs/AusleiheRueckgabeDialog';
import { WartungPruefungDialog } from '@/components/dialogs/WartungPruefungDialog';
import { WerkzeugeGeraeteDialog } from '@/components/dialogs/WerkzeugeGeraeteDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import {
  IconAlertCircle,
  IconTools,
  IconUsers,
  IconPackage,
  IconAlertTriangle,
  IconPlus,
  IconPencil,
  IconTrash,
  IconCheck,
  IconClock,
  IconTool,
  IconArrowBack,
  IconCalendarStats,
  IconRocket,
  IconChevronRight,
  IconClipboardCheck,
} from '@tabler/icons-react';

export default function DashboardOverview() {
  const {
    mitarbeiter, werkzeugeGeraete, ausleiheRueckgabe, wartungPruefung,
    mitarbeiterMap, werkzeugeGeraeteMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedAusleiheRueckgabe = enrichAusleiheRueckgabe(ausleiheRueckgabe, { werkzeugeGeraeteMap, mitarbeiterMap });
  const enrichedWartungPruefung = enrichWartungPruefung(wartungPruefung, { werkzeugeGeraeteMap });

  // Ausleihe dialog state
  const [ausleiheDialogOpen, setAusleiheDialogOpen] = useState(false);
  const [editAusleihe, setEditAusleihe] = useState<EnrichedAusleiheRueckgabe | null>(null);
  const [deleteAusleihe, setDeleteAusleihe] = useState<EnrichedAusleiheRueckgabe | null>(null);

  // Wartung dialog state
  const [wartungDialogOpen, setWartungDialogOpen] = useState(false);
  const [editWartung, setEditWartung] = useState<EnrichedWartungPruefung | null>(null);
  const [deleteWartung, setDeleteWartung] = useState<EnrichedWartungPruefung | null>(null);

  // Werkzeug dialog state
  const [werkzeugDialogOpen, setWerkzeugDialogOpen] = useState(false);
  const [editWerkzeug, setEditWerkzeug] = useState<WerkzeugeGeraete | null>(null);

  // Pre-fill werkzeug for new Ausleihe
  const [preselectedWerkzeugId, setPreselectedWerkzeugId] = useState<string | null>(null);

  // Tab state for main panel
  const [activeTab, setActiveTab] = useState<'aktiv' | 'ueberfaellig' | 'wartung'>('aktiv');

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const activeLoans = useMemo(() =>
    enrichedAusleiheRueckgabe.filter(a => !a.fields.tatsaechliche_rueckgabe),
    [enrichedAusleiheRueckgabe]
  );

  const overdueLoans = useMemo(() =>
    activeLoans.filter(a => {
      if (!a.fields.geplante_rueckgabe) return false;
      const due = new Date(a.fields.geplante_rueckgabe);
      due.setHours(0, 0, 0, 0);
      return due < today;
    }),
    [activeLoans, today]
  );

  const overdueWartung = useMemo(() =>
    enrichedWartungPruefung.filter(w => {
      if (!w.fields.naechstes_pruefdatum) return false;
      const due = new Date(w.fields.naechstes_pruefdatum);
      due.setHours(0, 0, 0, 0);
      return due <= today;
    }),
    [enrichedWartungPruefung, today]
  );

  // Tools currently borrowed (not yet returned)
  const borrowedToolIds = useMemo(() => {
    const ids = new Set<string>();
    activeLoans.forEach(a => {
      const id = extractRecordId(a.fields.werkzeug);
      if (id) ids.add(id);
    });
    return ids;
  }, [activeLoans]);

  const availableTools = werkzeugeGeraete.filter(w => !borrowedToolIds.has(w.record_id));

  const tabItems: { key: 'aktiv' | 'ueberfaellig' | 'wartung'; label: string; count: number; alert?: boolean }[] = [
    { key: 'aktiv', label: 'Aktive Ausleihen', count: activeLoans.length },
    { key: 'ueberfaellig', label: 'Überfällig', count: overdueLoans.length, alert: overdueLoans.length > 0 },
    { key: 'wartung', label: 'Wartung fällig', count: overdueWartung.length, alert: overdueWartung.length > 0 },
  ];

  const handleReturnTool = async (loan: EnrichedAusleiheRueckgabe) => {
    const todayStr = today.toISOString().split('T')[0];
    await LivingAppsService.updateAusleiheRueckgabeEntry(loan.record_id, {
      ...loan.fields,
      tatsaechliche_rueckgabe: todayStr,
    });
    fetchAll();
  };

  const handleDeleteAusleihe = async () => {
    if (!deleteAusleihe) return;
    await LivingAppsService.deleteAusleiheRueckgabeEntry(deleteAusleihe.record_id);
    setDeleteAusleihe(null);
    fetchAll();
  };

  const handleDeleteWartung = async () => {
    if (!deleteWartung) return;
    await LivingAppsService.deleteWartungPruefungEntry(deleteWartung.record_id);
    setDeleteWartung(null);
    fetchAll();
  };

  const openNewAusleihe = (werkzeugId?: string) => {
    setPreselectedWerkzeugId(werkzeugId ?? null);
    setEditAusleihe(null);
    setAusleiheDialogOpen(true);
  };

  const openEditAusleihe = (loan: EnrichedAusleiheRueckgabe) => {
    setPreselectedWerkzeugId(null);
    setEditAusleihe(loan);
    setAusleiheDialogOpen(true);
  };

  const getZustandVariant = (key?: string): 'default' | 'secondary' | 'destructive' | 'outline' => {
    if (!key) return 'outline';
    if (key === 'neuwertig' || key === 'gut') return 'default';
    if (key === 'gebrauchsspuren') return 'secondary';
    return 'destructive';
  };

  const getDaysOverdue = (dateStr?: string): number => {
    if (!dateStr) return 0;
    const due = new Date(dateStr);
    due.setHours(0, 0, 0, 0);
    return Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* Workflow Navigation */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <IconRocket size={18} className="text-primary" />
          <h2 className="font-semibold text-foreground">Workflows</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href="#/intents/werkzeug-ausleihe"
            className="flex items-center gap-4 bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <IconArrowBack size={20} className="text-primary" style={{ transform: 'scaleX(-1)' }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-foreground text-sm">Werkzeug ausleihen</p>
              <p className="text-xs text-muted-foreground mt-0.5">Werkzeug & Mitarbeiter auswählen, Ausleihe buchen</p>
            </div>
            <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
          </a>
          <a
            href="#/intents/wartung-pruefung"
            className="flex items-center gap-4 bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <IconClipboardCheck size={20} className="text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-foreground text-sm">Wartung / Prüfung erfassen</p>
              <p className="text-xs text-muted-foreground mt-0.5">Werkzeuge auswählen & Prüfprotokolle erstellen</p>
            </div>
            <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
          </a>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Werkzeuge gesamt"
          value={String(werkzeugeGeraete.length)}
          description="im Inventar"
          icon={<IconTools size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Verfügbar"
          value={String(availableTools.length)}
          description="einsatzbereit"
          icon={<IconPackage size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Ausgeliehen"
          value={String(activeLoans.length)}
          description={overdueLoans.length > 0 ? `${overdueLoans.length} überfällig` : 'aktive Ausleihen'}
          icon={<IconUsers size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Wartung fällig"
          value={String(overdueWartung.length)}
          description="Prüfungen ausstehend"
          icon={<IconAlertTriangle size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Main Workspace */}
      <div className="rounded-2xl border bg-card overflow-hidden">
        {/* Tab Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-0 gap-2 flex-wrap">
          <div className="flex gap-1 flex-wrap">
            {tabItems.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === tab.key
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                {tab.label}
                <span className={`text-xs rounded-full px-1.5 py-0.5 font-semibold ${
                  activeTab === tab.key
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : tab.alert
                    ? 'bg-destructive/15 text-destructive'
                    : 'bg-muted text-muted-foreground'
                }`}>
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {activeTab === 'aktiv' || activeTab === 'ueberfaellig' ? (
              <Button size="sm" onClick={() => openNewAusleihe()}>
                <IconPlus size={16} className="shrink-0" />
                <span className="hidden sm:inline">Ausleihe erfassen</span>
                <span className="sm:hidden">Neu</span>
              </Button>
            ) : (
              <Button size="sm" onClick={() => { setEditWartung(null); setWartungDialogOpen(true); }}>
                <IconPlus size={16} className="shrink-0" />
                <span className="hidden sm:inline">Wartung erfassen</span>
                <span className="sm:hidden">Neu</span>
              </Button>
            )}
          </div>
        </div>

        {/* Tab Content */}
        <div className="p-4">
          {(activeTab === 'aktiv' || activeTab === 'ueberfaellig') && (
            <LoansList
              loans={activeTab === 'aktiv' ? activeLoans : overdueLoans}
              onEdit={openEditAusleihe}
              onDelete={setDeleteAusleihe}
              onReturn={handleReturnTool}
              getDaysOverdue={getDaysOverdue}
              getZustandVariant={getZustandVariant}
              emptyText={activeTab === 'aktiv' ? 'Keine aktiven Ausleihen' : 'Keine überfälligen Ausleihen'}
            />
          )}
          {activeTab === 'wartung' && (
            <WartungList
              items={overdueWartung}
              onEdit={(w) => { setEditWartung(w); setWartungDialogOpen(true); }}
              onDelete={setDeleteWartung}
              getDaysOverdue={getDaysOverdue}
            />
          )}
        </div>
      </div>

      {/* Available Tools Quick Panel */}
      <div className="rounded-2xl border bg-card overflow-hidden">
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <div>
            <h2 className="font-semibold text-foreground">Verfügbare Werkzeuge</h2>
            <p className="text-xs text-muted-foreground">{availableTools.length} von {werkzeugeGeraete.length} einsatzbereit</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => { setEditWerkzeug(null); setWerkzeugDialogOpen(true); }}>
            <IconPlus size={16} className="shrink-0" />
            <span className="hidden sm:inline">Werkzeug hinzufügen</span>
            <span className="sm:hidden">Neu</span>
          </Button>
        </div>
        <div className="px-4 pb-4">
          {availableTools.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2 text-muted-foreground">
              <IconTools size={36} stroke={1.5} />
              <p className="text-sm">Alle Werkzeuge sind aktuell ausgeliehen</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {availableTools.slice(0, 12).map(tool => (
                <ToolCard
                  key={tool.record_id}
                  tool={tool}
                  onLend={() => openNewAusleihe(tool.record_id)}
                  onEdit={() => { setEditWerkzeug(tool); setWerkzeugDialogOpen(true); }}
                />
              ))}
              {availableTools.length > 12 && (
                <div className="col-span-full text-center text-xs text-muted-foreground pt-1">
                  + {availableTools.length - 12} weitere – vollständige Liste unter „Werkzeuge & Geräte"
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Maintenance */}
      <UpcomingMaintenance wartungPruefung={enrichedWartungPruefung} today={today} />

      {/* Dialogs */}
      <AusleiheRueckgabeDialog
        open={ausleiheDialogOpen}
        onClose={() => { setAusleiheDialogOpen(false); setEditAusleihe(null); setPreselectedWerkzeugId(null); }}
        onSubmit={async (fields) => {
          if (editAusleihe) {
            await LivingAppsService.updateAusleiheRueckgabeEntry(editAusleihe.record_id, fields);
          } else {
            await LivingAppsService.createAusleiheRueckgabeEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={
          editAusleihe
            ? editAusleihe.fields
            : preselectedWerkzeugId
            ? { werkzeug: createRecordUrl(APP_IDS.WERKZEUGE_GERAETE, preselectedWerkzeugId) }
            : undefined
        }
        werkzeugeGeraeteList={werkzeugeGeraete}
        mitarbeiterList={mitarbeiter}
        enablePhotoScan={AI_PHOTO_SCAN['AusleiheRueckgabe']}
        enablePhotoLocation={AI_PHOTO_LOCATION['AusleiheRueckgabe']}
      />

      <WartungPruefungDialog
        open={wartungDialogOpen}
        onClose={() => { setWartungDialogOpen(false); setEditWartung(null); }}
        onSubmit={async (fields) => {
          if (editWartung) {
            await LivingAppsService.updateWartungPruefungEntry(editWartung.record_id, fields);
          } else {
            await LivingAppsService.createWartungPruefungEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editWartung?.fields}
        werkzeugeGeraeteList={werkzeugeGeraete}
        enablePhotoScan={AI_PHOTO_SCAN['WartungPruefung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['WartungPruefung']}
      />

      <WerkzeugeGeraeteDialog
        open={werkzeugDialogOpen}
        onClose={() => { setWerkzeugDialogOpen(false); setEditWerkzeug(null); }}
        onSubmit={async (fields) => {
          if (editWerkzeug) {
            await LivingAppsService.updateWerkzeugeGeraeteEntry(editWerkzeug.record_id, fields);
          } else {
            await LivingAppsService.createWerkzeugeGeraeteEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editWerkzeug?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['WerkzeugeGeraete']}
        enablePhotoLocation={AI_PHOTO_LOCATION['WerkzeugeGeraete']}
      />

      <ConfirmDialog
        open={!!deleteAusleihe}
        title="Ausleihe löschen"
        description={`Ausleihe von „${deleteAusleihe?.werkzeugName}" wirklich löschen?`}
        onConfirm={handleDeleteAusleihe}
        onClose={() => setDeleteAusleihe(null)}
      />

      <ConfirmDialog
        open={!!deleteWartung}
        title="Wartungseintrag löschen"
        description={`Wartungseintrag für „${deleteWartung?.werkzeug_wartungName}" wirklich löschen?`}
        onConfirm={handleDeleteWartung}
        onClose={() => setDeleteWartung(null)}
      />
    </div>
  );
}

// ─── Sub-components ─────────────────────────────────────────────────────────

function LoansList({
  loans,
  onEdit,
  onDelete,
  onReturn,
  getDaysOverdue,
  getZustandVariant,
  emptyText,
}: {
  loans: EnrichedAusleiheRueckgabe[];
  onEdit: (l: EnrichedAusleiheRueckgabe) => void;
  onDelete: (l: EnrichedAusleiheRueckgabe) => void;
  onReturn: (l: EnrichedAusleiheRueckgabe) => void;
  getDaysOverdue: (date?: string) => number;
  getZustandVariant: (key?: string) => 'default' | 'secondary' | 'destructive' | 'outline';
  emptyText: string;
}) {
  if (loans.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-2 text-muted-foreground">
        <IconCheck size={40} stroke={1.5} />
        <p className="text-sm">{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {loans.map(loan => {
        const daysOver = getDaysOverdue(loan.fields.geplante_rueckgabe);
        const isOverdue = daysOver > 0;
        return (
          <div
            key={loan.record_id}
            className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
              isOverdue ? 'border-destructive/40 bg-destructive/5' : 'border-border bg-background'
            }`}
          >
            <div className={`mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${
              isOverdue ? 'bg-destructive/15' : 'bg-primary/10'
            }`}>
              {isOverdue
                ? <IconAlertTriangle size={16} className="text-destructive" />
                : <IconArrowBack size={16} className="text-primary" />
              }
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="min-w-0">
                  <p className="font-medium text-sm text-foreground truncate">{loan.werkzeugName || '–'}</p>
                  <p className="text-xs text-muted-foreground truncate">{loan.mitarbeiterName || '–'}</p>
                </div>
                <div className="flex items-center gap-1 flex-wrap shrink-0">
                  {loan.fields.zustand_ausleihe && (
                    <Badge variant={getZustandVariant(loan.fields.zustand_ausleihe.key)} className="text-xs">
                      {loan.fields.zustand_ausleihe.label}
                    </Badge>
                  )}
                  {isOverdue && (
                    <Badge variant="destructive" className="text-xs">
                      {daysOver}T überfällig
                    </Badge>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <IconClock size={12} className="shrink-0" />
                  Seit {formatDate(loan.fields.ausleihdatum)}
                </span>
                {loan.fields.geplante_rueckgabe && (
                  <span className={`flex items-center gap-1 text-xs ${isOverdue ? 'text-destructive' : 'text-muted-foreground'}`}>
                    <IconCalendarStats size={12} className="shrink-0" />
                    Fällig {formatDate(loan.fields.geplante_rueckgabe)}
                  </span>
                )}
                {loan.fields.einsatzort && (
                  <span className="text-xs text-muted-foreground truncate max-w-[120px]">
                    {loan.fields.einsatzort}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => onReturn(loan)}
                title="Rückgabe buchen"
                className="p-1.5 rounded-lg hover:bg-green-100 hover:text-green-700 text-muted-foreground transition-colors"
              >
                <IconCheck size={15} />
              </button>
              <button
                onClick={() => onEdit(loan)}
                title="Bearbeiten"
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
              >
                <IconPencil size={15} />
              </button>
              <button
                onClick={() => onDelete(loan)}
                title="Löschen"
                className="p-1.5 rounded-lg hover:bg-destructive/10 hover:text-destructive text-muted-foreground transition-colors"
              >
                <IconTrash size={15} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function WartungList({
  items,
  onEdit,
  onDelete,
  getDaysOverdue,
}: {
  items: EnrichedWartungPruefung[];
  onEdit: (w: EnrichedWartungPruefung) => void;
  onDelete: (w: EnrichedWartungPruefung) => void;
  getDaysOverdue: (date?: string) => number;
}) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-2 text-muted-foreground">
        <IconCheck size={40} stroke={1.5} />
        <p className="text-sm">Keine fälligen Wartungen</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {items.map(w => {
        const daysOver = getDaysOverdue(w.fields.naechstes_pruefdatum);
        const isToday = daysOver === 0;
        return (
          <div
            key={w.record_id}
            className={`flex items-start gap-3 p-3 rounded-xl border ${
              daysOver > 0 ? 'border-destructive/40 bg-destructive/5' : 'border-amber-400/40 bg-amber-50/50'
            }`}
          >
            <div className={`mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${
              daysOver > 0 ? 'bg-destructive/15' : 'bg-amber-100'
            }`}>
              <IconTool size={16} className={daysOver > 0 ? 'text-destructive' : 'text-amber-600'} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm text-foreground truncate">{w.werkzeug_wartungName || '–'}</p>
              <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                {w.fields.pruefart && (
                  <span className="text-xs text-muted-foreground">{w.fields.pruefart.label}</span>
                )}
                <span className={`text-xs font-medium ${daysOver > 0 ? 'text-destructive' : 'text-amber-600'}`}>
                  {isToday ? 'Heute fällig' : `${daysOver}T überfällig`}
                </span>
                {w.fields.naechstes_pruefdatum && (
                  <span className="text-xs text-muted-foreground">
                    Fällig: {formatDate(w.fields.naechstes_pruefdatum)}
                  </span>
                )}
              </div>
              {w.fields.naechste_massnahme && (
                <p className="text-xs text-muted-foreground mt-0.5 truncate">{w.fields.naechste_massnahme}</p>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => onEdit(w)}
                title="Bearbeiten"
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
              >
                <IconPencil size={15} />
              </button>
              <button
                onClick={() => onDelete(w)}
                title="Löschen"
                className="p-1.5 rounded-lg hover:bg-destructive/10 hover:text-destructive text-muted-foreground transition-colors"
              >
                <IconTrash size={15} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ToolCard({
  tool,
  onLend,
  onEdit,
}: {
  tool: WerkzeugeGeraete;
  onLend: () => void;
  onEdit: () => void;
}) {
  const zustandColor: Record<string, string> = {
    neuwertig: 'text-green-600 bg-green-50',
    gut: 'text-green-700 bg-green-100',
    gebrauchsspuren: 'text-amber-600 bg-amber-50',
    reparaturbeduertig: 'text-red-600 bg-red-50',
    ausser_betrieb: 'text-red-700 bg-red-100',
  };
  const zustandKey = tool.fields.zustand?.key ?? '';
  const colorClass = zustandColor[zustandKey] ?? 'text-muted-foreground bg-muted';

  return (
    <div className="flex items-center gap-3 p-3 rounded-xl border bg-background hover:bg-muted/40 transition-colors">
      <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
        <IconTools size={15} className="text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{tool.fields.bezeichnung || '–'}</p>
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          {tool.fields.kategorie && (
            <span className="text-xs text-muted-foreground">{tool.fields.kategorie.label}</span>
          )}
          {tool.fields.zustand && (
            <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${colorClass}`}>
              {tool.fields.zustand.label}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button
          onClick={onLend}
          title="Ausleihen"
          className="p-1.5 rounded-lg hover:bg-primary/10 hover:text-primary text-muted-foreground transition-colors"
        >
          <IconArrowBack size={15} style={{ transform: 'scaleX(-1)' }} />
        </button>
        <button
          onClick={onEdit}
          title="Bearbeiten"
          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
        >
          <IconPencil size={15} />
        </button>
      </div>
    </div>
  );
}

function UpcomingMaintenance({
  wartungPruefung,
  today,
}: {
  wartungPruefung: EnrichedWartungPruefung[];
  today: Date;
}) {
  const upcoming = useMemo(() => {
    const in30 = new Date(today);
    in30.setDate(in30.getDate() + 30);
    return wartungPruefung
      .filter(w => {
        if (!w.fields.naechstes_pruefdatum) return false;
        const due = new Date(w.fields.naechstes_pruefdatum);
        due.setHours(0, 0, 0, 0);
        return due > today && due <= in30;
      })
      .sort((a, b) => {
        const da = new Date(a.fields.naechstes_pruefdatum!).getTime();
        const db = new Date(b.fields.naechstes_pruefdatum!).getTime();
        return da - db;
      });
  }, [wartungPruefung, today]);

  if (upcoming.length === 0) return null;

  return (
    <div className="rounded-2xl border bg-card overflow-hidden">
      <div className="px-4 pt-4 pb-2">
        <h2 className="font-semibold text-foreground">Anstehende Wartungen (30 Tage)</h2>
        <p className="text-xs text-muted-foreground">{upcoming.length} Prüfung{upcoming.length !== 1 ? 'en' : ''} in den nächsten 30 Tagen</p>
      </div>
      <div className="px-4 pb-4 space-y-2">
        {upcoming.map(w => {
          const due = new Date(w.fields.naechstes_pruefdatum!);
          const daysUntil = Math.floor((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          return (
            <div key={w.record_id} className="flex items-center gap-3 p-3 rounded-xl border bg-background">
              <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center">
                <IconCalendarStats size={15} className="text-amber-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{w.werkzeug_wartungName || '–'}</p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  {w.fields.pruefart && (
                    <span className="text-xs text-muted-foreground">{w.fields.pruefart.label}</span>
                  )}
                  <span className="text-xs text-muted-foreground">{formatDate(w.fields.naechstes_pruefdatum)}</span>
                </div>
              </div>
              <span className={`text-xs font-semibold shrink-0 px-2 py-1 rounded-full ${
                daysUntil <= 7 ? 'bg-amber-100 text-amber-700' : 'bg-muted text-muted-foreground'
              }`}>
                in {daysUntil}T
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Loading / Error ─────────────────────────────────────────────────────────

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
      <Skeleton className="h-48 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">{error.message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>Erneut versuchen</Button>
    </div>
  );
}
