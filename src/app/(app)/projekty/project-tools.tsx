'use client';

import Link from 'next/link';
import { useTransition } from 'react';

import { deleteProject } from './actions';

export function ProjectTools({ id, name }: { id: number; name: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="pj-tools">
      <Link href={`/projekty?id=${id}&edytuj`} className="btn btn-secondary btn-sm" scroll={false}>
        Edytuj projekt
      </Link>
      <button
        type="button"
        className="link-btn pj-delete"
        disabled={pending}
        onClick={() => {
          if (window.confirm(`Usunąć projekt „${name}" razem z zadaniami? Tego nie da się cofnąć.`)) {
            startTransition(() => deleteProject(id));
          }
        }}
      >
        Usuń projekt
      </button>
    </div>
  );
}
