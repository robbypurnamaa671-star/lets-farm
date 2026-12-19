import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { db } from '../db/db';
import { savePhoto } from '../lib/photos';
import { toast } from '../lib/events';
import { Sheet } from './Sheet';
import { cx } from './ui';

export function usePhotoUrl(id: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    let created: string | null = null;
    setUrl(null);
    if (!id) return;
    db.photos.get(id).then((p) => {
      if (!alive || !p) return;
      created = URL.createObjectURL(p.blob);
      setUrl(created);
    });
    return () => {
      alive = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [id]);
  return url;
}

export function PhotoThumb({ id, className, onClick }: { id: string; className?: string; onClick?: () => void }) {
  const url = usePhotoUrl(id);
  const cls = cx('overflow-hidden bg-surface-3', className);
  const img = url ? <img src={url} alt="" className="size-full object-cover" loading="lazy" decoding="async" /> : null;
  if (onClick) {
    return (
      <button type="button" className={cx(cls, 'press')} onClick={onClick} aria-label="View photo">
        {img}
      </button>
    );
  }
  return <div className={cls}>{img}</div>;
}

export function PhotoViewer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const url = usePhotoUrl(id);
  return (
    <Sheet open={!!id} onClose={onClose} title="Photo">
      {url && <img src={url} alt="" className="w-full rounded-2xl" />}
    </Sheet>
  );
}

export function PhotoStrip({ ids }: { ids: string[] }) {
  const [view, setView] = useState<string | null>(null);
  if (!ids.length) return null;
  return (
    <>
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {ids.map((id) => (
          <PhotoThumb key={id} id={id} className="size-20 shrink-0 rounded-xl" onClick={() => setView(id)} />
        ))}
      </div>
      <PhotoViewer id={view} onClose={() => setView(null)} />
    </>
  );
}

/**
 * Lets users attach photos through the system picker. No camera or storage
 * permission is requested; Android shows its own photo picker.
 */
export function PhotoPicker({ value, onChange, max = 4, single }: { value: string[]; onChange: (ids: string[]) => void; max?: number; single?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const limit = single ? 1 : max;

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const added: string[] = [];
    try {
      for (const f of Array.from(files).slice(0, Math.max(0, limit - (single ? 0 : value.length)))) {
        added.push(await savePhoto(f));
      }
      onChange(single ? added.slice(0, 1) : [...value, ...added]);
    } catch (e) {
      toast('Could not add photo', (e as Error).message, 'error');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  async function remove(id: string) {
    onChange(value.filter((v) => v !== id));
  }

  return (
    <div className="flex flex-wrap gap-2">
      {value.map((id) => (
        <div key={id} className="relative">
          <PhotoThumb id={id} className="size-20 rounded-xl" />
          <button type="button" onClick={() => remove(id)} aria-label="Remove photo" className="absolute -top-1.5 -right-1.5 flex size-6 items-center justify-center rounded-full bg-ink text-bg shadow">
            <X className="size-3.5" />
          </button>
        </div>
      ))}
      {(single ? value.length === 0 : value.length < limit) && (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="press flex size-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line bg-surface text-xs font-medium text-ink-3"
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
          {busy ? 'Saving' : 'Add photo'}
        </button>
      )}
      <input ref={input} type="file" accept="image/*" multiple={!single} className="hidden" onChange={(e) => onFiles(e.target.files)} />
    </div>
  );
}
