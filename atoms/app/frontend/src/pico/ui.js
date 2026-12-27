const paths = {
  up: 'M12 20V4m-7 7 7-7 7 7',
  right: 'M4 12h16m-7-7 7 7-7 7',
  arrow: 'M5 19 19 5M6 5h13v13',
  back: 'M15 18l-6-6 6-6',
  down: 'm6 9 6 6 6-6',
  plus: 'M12 4v16M4 12h16',
  close: 'm6 6 12 12M6 18 18 6',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
  book: 'M12 6Q6 3 2 5v15q4-2 10 1 6-3 10-1V5q-4-2-10 1v15',
  spark: 'm10 4 2.4 7.6L20 14l-7.6 2.4L10 23l-2.4-6.6L1 14l6.6-2.4L10 4ZM19 1v6m-3-3h6',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  folder: 'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z',
  refresh: 'M20 11a8 8 0 0 0-14-5L3 9m0-6v6h6M4 13a8 8 0 0 0 14 5l3-3m0 6v-6h-6',
  history: 'M3 12a9 9 0 1 0 3-7L3 8m0-5v5h5m4-1v6l3 2',
  clip: 'M21 11 11 21a6 6 0 0 1-8-8L14 2a4 4 0 0 1 6 6L9 19a2 2 0 0 1-3-3l10-10',
  code: 'm7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  desktop: 'M4 3h16q2 0 2 2v11H2V5q0-2 2-2ZM8 21h8m-4-5v5',
  phone: 'M7 2h10q1 0 1 1v18q0 1-1 1H7q-1 0-1-1V3q0-1 1-1Zm4 17h2',
  preview: 'M2 12Q12-4 22 12 12 28 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  download: 'M12 2v13m-5-5 5 5 5-5M3 15v5q0 1 1 1h16q1 0 1-1v-5',
  full: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  check: 'm4 12 5 5L20 6',
  trash: 'M3 6h18M9 3h6M5 6l1 15h12l1-15M10 10v7m4-7v7',
  stop: 'M5 5h14v14H5z',
  layers: 'm2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  chat: 'M3 4h18v13H9l-6 4Z',
  dice: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM8 8h.3M16 8h.3M8 16h.3M16 16h.3M12 12h.3',
};
export const icon = (key, size = 18) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
export const btn = (id, key, label, txt = '', cls = '') =>
  `<button type="button" id="${id}" class="button ${cls}" aria-label="${label}" title="${label}">${icon(key)}${txt ? '<span>' + txt + '</span>' : ''}</button>`;
export const esc = (v) =>
  String(v)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export const brand = '<img width="34" height="34" src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PGcgZmlsbD0iIzcyNTFmNSIgdHJhbnNmb3JtPSJyb3RhdGUoLTEyIDMyIDMyKSI+PHJlY3QgeD0iMjEiIHdpZHRoPSIyMiIgaGVpZ2h0PSI2NCIgcng9IjExIi8+PHJlY3QgeD0iMjEiIHdpZHRoPSIyMiIgaGVpZ2h0PSI2NCIgcng9IjExIiB0cmFuc2Zvcm09InJvdGF0ZSg0NSAzMiAzMikiLz48cmVjdCB4PSIyMSIgd2lkdGg9IjIyIiBoZWlnaHQ9IjY0IiByeD0iMTEiIHRyYW5zZm9ybT0icm90YXRlKDkwIDMyIDMyKSIvPjxyZWN0IHg9IjIxIiB3aWR0aD0iMjIiIGhlaWdodD0iNjQiIHJ4PSIxMSIgdHJhbnNmb3JtPSJyb3RhdGUoMTM1IDMyIDMyKSIvPjxnIGZpbGw9IndoaXRlIj48ZWxsaXBzZSBjeD0iMjUiIGN5PSIzMiIgcng9IjQiIHJ5PSI4Ii8+PGVsbGlwc2UgY3g9IjM5IiBjeT0iMzIiIHJ4PSI0IiByeT0iOCIvPjwvZz48L2c+PC9zdmc+DQo=" alt=""><b>Pico</b>';
export const hero = `<svg viewBox="0 0 206 110" class="heroArt" aria-hidden="true">
 <path d="M6 79C50 98 64 45 36 56S37 104 89 60" fill="none" stroke="#ac99fe" stroke-dasharray="4 5" stroke-linecap="round" stroke-width="2"/>
 <g transform="translate(56 13) rotate(13 50 50)">
 <defs><radialGradient id="fur" cx=".35" cy=".12" r=".9"><stop stop-color="#a883ff"/><stop offset="1" stop-color="#6840ed"/></radialGradient></defs>
 <path d="M34 22C23-7 61-9 62 20C78-6 107 17 82 35C116 29 115 66 84 61C111 80 80 104 65 78C72 111 32 110 38 79C19 107-9 77 19 62C-12 68-13 30 19 36C-6 16 22-5 34 22" fill="url(#fur)"/>
 <g fill="white"><ellipse cx="46" cy="46" rx="7" ry="13"/><ellipse cx="68" cy="46" rx="7" ry="13"/></g>
 <path d="M52 64q5 6 11-1" fill="none" stroke="white" stroke-width="3.4" stroke-linecap="round"/>
 </g>
 <g fill="#ffb937"><path d="M158 8q1 16 16 17-15 1-16 17-1-16-16-17 15-1 16-17"/><path d="M184 36q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11"/></g>
 <path d="m62 27-8-8m1 20-13-3" fill="none" stroke="#8560f7" stroke-width="4" stroke-linecap="round"/></svg>`;
