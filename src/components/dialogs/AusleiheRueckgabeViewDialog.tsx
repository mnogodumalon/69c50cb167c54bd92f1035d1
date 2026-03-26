import type { AusleiheRueckgabe, WerkzeugeGeraete, Mitarbeiter } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { IconPencil } from '@tabler/icons-react';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';

function formatDate(d?: string) {
  if (!d) return '—';
  try { return format(parseISO(d), 'dd.MM.yyyy', { locale: de }); } catch { return d; }
}

interface AusleiheRueckgabeViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: AusleiheRueckgabe | null;
  onEdit: (record: AusleiheRueckgabe) => void;
  werkzeugeGeraeteList: WerkzeugeGeraete[];
  mitarbeiterList: Mitarbeiter[];
}

export function AusleiheRueckgabeViewDialog({ open, onClose, record, onEdit, werkzeugeGeraeteList, mitarbeiterList }: AusleiheRueckgabeViewDialogProps) {
  function getWerkzeugeGeraeteDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return werkzeugeGeraeteList.find(r => r.record_id === id)?.fields.bezeichnung ?? '—';
  }

  function getMitarbeiterDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return mitarbeiterList.find(r => r.record_id === id)?.fields.vorname ?? '—';
  }

  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Ausleihe & Rückgabe anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Werkzeug</Label>
            <p className="text-sm">{getWerkzeugeGeraeteDisplayName(record.fields.werkzeug)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Mitarbeiter</Label>
            <p className="text-sm">{getMitarbeiterDisplayName(record.fields.mitarbeiter)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Ausleihdatum</Label>
            <p className="text-sm">{formatDate(record.fields.ausleihdatum)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Geplantes Rückgabedatum</Label>
            <p className="text-sm">{formatDate(record.fields.geplante_rueckgabe)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Tatsächliches Rückgabedatum</Label>
            <p className="text-sm">{formatDate(record.fields.tatsaechliche_rueckgabe)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Baustelle / Einsatzort</Label>
            <p className="text-sm">{record.fields.einsatzort ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Zustand bei Ausleihe</Label>
            <Badge variant="secondary">{record.fields.zustand_ausleihe?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Zustand bei Rückgabe</Label>
            <Badge variant="secondary">{record.fields.zustand_rueckgabe?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Bemerkungen</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.bemerkung_ausleihe ?? '—'}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}