import type { FarmProject } from '../db/types';
import { usePhotoUrl } from './Photos';
import { farmType } from '../lib/meta';
import { cx } from './ui';

export function ProjectCover({ project, className }: { project: FarmProject; className?: string }) {
  const url = usePhotoUrl(project.coverPhotoId);
  return (
    <div className={cx('relative overflow-hidden', className)} style={{ background: `linear-gradient(135deg, ${project.color}, color-mix(in srgb, ${project.color} 55%, #F8F7EF))` }}>
      {url ? (
        <img src={url} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <>
          <div className="absolute -top-6 -right-6 size-24 rounded-full bg-white/15" />
          <div className="absolute -bottom-8 left-6 size-20 rounded-full bg-white/10" />
          <span className="absolute right-4 bottom-2 text-5xl opacity-90" aria-hidden>
            {farmType(project.type).emoji}
          </span>
        </>
      )}
    </div>
  );
}
