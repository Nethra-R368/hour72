// What is on screen lives in the address bar, so reload, back and a shared link all work: #/board/12?f=area:state
import type { Layout } from '../model/query.ts';

export interface Place { layout: Layout; filter: string; open: number | null }
const LAYOUTS: readonly Layout[] = ['list', 'board', 'hours'];

export function readPlace(hash: string): Place {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?');
  const [layout, num] = path.split('/');
  return {
    layout: LAYOUTS.includes(layout as Layout) ? (layout as Layout) : 'list',
    filter: (new URLSearchParams(query).get('f') ?? '').slice(0, 200),
    open: /^\d{1,6}$/.test(num ?? '') ? Number(num) : null,
  };
}
export function writePlace({ layout, filter, open }: Place): string {
  const words = filter.trim();
  return `#/${layout}${open === null ? '' : `/${open}`}${words ? `?f=${encodeURIComponent(words).replaceAll('%3A', ':').replaceAll('%20', '+')}` : ''}`;
}
