/* Icons, logo and the dormitory illustration. Edit shapes here. */

const ICONS = {
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  building: 'M5 21V3h10v18M15 9h4v12M3 21h18M8 7h1M11 7h1M8 11h1M11 11h1M8 15h1M11 15h1',
  users: 'M15 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M21 20v-1a4 4 0 0 0-3-3.8M16 3.5a4 4 0 0 1 0 7.4',
  wallet: 'M4 5h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 9h16M20 12h-5v4h5',
  wrench: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z',
  bed: 'M3 20V9M21 20V9M3 11h18M3 16h18M6 11V7h5v4M13 11V7h5v4',
  heart: 'M12 20S3 14.500 3 8.500A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 9 2.500C21 14.500 12 20 12 20z',
  check: 'M5 13l4 4L19 7',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2',
  calendar: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
  receipt: 'M6 3h12v18l-2-1.500-2 1.500-2-1.500-2 1.500-2-1.500-2 1.500zM9 8h6M9 12h6',
  bolt: 'M13 3L5 14h6l-1 7 9-12h-6z',
  drop: 'M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z',
  wifi: 'M3 9a13 13 0 0 1 18 0M6 12.500a8.500 8.500 0 0 1 12 0M9 16a4 4 0 0 1 6 0M12 19h.01',
  shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-4-4',
  pin: 'M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5',
  edit: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M4 12h15M14 7l5 5-5 5',
  back: 'M20 12H5M10 7l-5 5 5 5',
  chevron: 'M9 6l6 6-6 6',
  upload: 'M12 15V4M8 8l4-4 4 4M5 15v5h14v-5',
  logout: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  spark: 'M11 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 3v4M17 5h4',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6L6 18',
};

const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;

const logo = (suffix = '<i>.</i>') =>
  `<a href="#/" class="logo"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3L3 13.500h3V28h20V13.500h3z" fill="#7553a8" stroke="#7553a8" stroke-width="2" stroke-linejoin="round"/><path d="M16 12l1.800 3.800 4.200.500-3.100 2.900.8 4.100L16 21.300l-3.700 2 .8-4.100-3.100-2.900 4.200-.5z" fill="#f2da83"/></svg>stardorm${suffix}</a>`;

function windowShape(x, y, slope, lit) {
  const pts = (dx, dy, w, h) =>
    `${x + dx},${y + dy} ${x + dx + w},${y + dy + w * slope} ${x + dx + w},${y + dy + w * slope + h} ${x + dx},${y + dy + h}`;
  return `<polygon points="${pts(0, 0, 41, 58)}" fill="${lit}"/><polygon points="${pts(0, 0, 33, 56)}" fill="${slope > 0 ? '#fcf6dd' : '#f6e8ae'}"/>`;
}

const tree = (x, y) =>
  `<rect x="${x - 4}" y="${y + 50}" width="8" height="75" fill="#8f9f78"/><ellipse cx="${x}" cy="${y}" rx="45" ry="69" fill="#b6c59b"/><ellipse cx="${x - 12}" cy="${y}" rx="27" ry="50" fill="#cad4b1"/><path d="M${x - 29} ${y + 112}h58l-8 33h-42z" fill="#e8d6bb"/>`;

const BUILDING = `<svg viewBox="955 160 725 560" role="img" aria-label="Illustration of a lavender dormitory with two trees">
<ellipse cx="1360" cy="650" rx="345" ry="32" fill="#e7def1"/>
${tree(1033, 500)}${tree(1616, 508)}
<polygon points="1083,362 1371,448 1371,694 1083,636" fill="#ccb5e3"/>
<polygon points="1371,448 1564,345 1564,636 1371,694" fill="#a68ac5"/>
<polygon points="1097,364 1129,373 1129,659 1097,649" fill="#d8c5ea"/>
<polygon points="1083,360 1110,340 1371,420 1535,322 1564,345 1371,450" fill="#f3ecfa"/>
<polygon points="1110,340 1138,312 1372,380 1500,308 1535,322 1535,350 1371,436 1110,362" fill="#e5d7f1"/>
<polygon points="1137,279 1372,326 1372,436 1137,366" fill="#f5eefb" opacity=".6"/>
<polygon points="1137,279 1372,326 1372,380 1137,312" fill="#e8dcf3"/>
<polygon points="1372,326 1500,260 1500,314 1372,380" fill="#c2a8da"/>
<polygon points="1137,279 1295,201 1500,260 1372,326" fill="#fdf9ff"/>
${[0, 97].map((dy) => windowShape(1186, 378 + dy, 0.29, '#9a7bb9') + windowShape(1265, 400 + dy, 0.29, '#9a7bb9')).join('')}
${windowShape(1186, 575, 0.29, '#fcf6dd')}
${[0, 94].map((dy) => windowShape(1412, 450 + dy, -0.52, dy ? '#f6e8ae' : '#79579c') + windowShape(1486, 411 + dy, -0.52, dy ? '#f6e8ae' : '#79579c')).join('')}
<polygon points="1267,592 1314,605 1314,678 1267,668" fill="#81619f"/>
<polygon points="1267,592 1281,582 1327,595 1314,605" fill="#faf2cf"/>
<polygon points="1283,692 1318,668 1343,676 1308,701" fill="#f7f1fc"/>
<path d="M1128 216l9 18 20 3-15 14 4 20-18-10-18 10 4-20-15-14 20-3z" fill="#f2d77f"/>
<path d="M1142 236q17-18 35 0q17-18 36 0" fill="none" stroke="#a991c6" stroke-width="4" stroke-linecap="round"/>
<path d="M1562 252c-26-17-20-33-7-30l7 6 7-6c13-3 19 13-7 30z" fill="#e6c86b"/>
<path d="M982 426c-26-17-20-33-7-30l7 6 7-6c13-3 19 13-7 30z" fill="#bfa0d8"/>
<path d="M1635 221v28M1621 235h28M1660 384v26M1647 397h26" stroke="#ab90c8" stroke-width="5" stroke-linecap="round"/>
<path d="M1600 650v36M1582 668h36" stroke="#f2d77f" stroke-width="5" stroke-linecap="round"/>
</svg>`;
