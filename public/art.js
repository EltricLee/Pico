// Seeded layers keep the landscape identical in the gallery and exported file.
export function landscape() {
  let seed = 39;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let scene =
    '<svg aria-hidden="true" viewBox="0 0 1000 650" preserveAspectRatio="xMidYMid slice" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#182655"/><stop offset=".44" stop-color="#756cba"/><stop offset=".67" stop-color="#f9a593"/><stop offset="1" stop-color="#ffc088"/></linearGradient><radialGradient id="sun"><stop stop-color="#ffe9bc"/><stop offset="1" stop-color="#ffd2ac" stop-opacity="0"/></radialGradient></defs><path fill="url(#sky)" d="M0 0h1000v650H0z"/><circle cx="665" cy="440" r="220" fill="url(#sun)"/><circle cx="665" cy="440" r="46" fill="#fff3d3"/>';
  for (let i = 0; i < 170; i++)
    scene +=
      '<circle cx="' +
      Math.floor(rand() * 1000) +
      '" cy="' +
      Math.floor(rand() * 320) +
      '" r="' +
      (rand() * 1.65).toFixed(1) +
      '" opacity="' +
      rand().toFixed(2) +
      '" fill="white"/>';
  const ranges = [
    [360, 380, 340, 410, 420, 400, 462, 435, 402, 345, 380],
    [390, 440, 388, 430, 458, 460, 472, 450, 445, 405, 414],
    [378, 418, 448, 480, 455, 489, 510, 476, 460, 455, 392],
    [485, 502, 486, 508, 540, 550, 540, 530, 510, 480, 453],
    [472, 514, 553, 567, 583, 605, 580, 560, 526, 510, 488],
  ];
  ranges.forEach((heights, k) => {
    let d = 'M0 660';
    let trees = '';
    for (let x = 0; x < 1000; x += 5) {
      const i = Math.floor(x / 100);
      const y = Math.round(
        heights[i] +
          ((heights[i + 1] - heights[i]) * (x % 100)) / 100 +
          Math.sin(x / 17 + k) * 5 +
          rand() * 9,
      );
      d += 'L' + x + ' ' + y;
      const h = Math.floor(
        (Math.abs(x - 530) / 500) ** 3 * rand() * (k === 4 ? 166 : 56) + rand() * 27,
      );
      if (k >= 3) trees += 'M' + x + ' ' + (y + 8) + 'l6 -' + h + ' 6 ' + h + 'z';
    }
    scene +=
      '<path d="' +
      d +
      'L1005 660Z' +
      trees +
      '" fill="' +
      ['#9b7199', '#715c91', '#494879', '#252c55', '#111935'][k] +
      '"/>';
  });
  return scene + '</svg>';
}
export function flower() {
  return (
    '<svg viewBox="0 0 360 400" width="100%"><path d="M175 370Q120 245 234 150M165 350Q198 235 318 265Q277 360 165 350M160 318Q40 338 26 207Q147 211 160 318" fill="#2f603e" stroke="#2f603e" stroke-width="8"/><g transform="translate(204 148) rotate(15)">' +
    Array.from(
      { length: 12 },
      (_, i) => '<ellipse rx="31" ry="75" cy="-69" fill="#ff6027" transform="rotate(' + i * 30 + ')"/>',
    ).join('') +
    '<circle r="57" fill="#251e19"/><g fill="#fff8e1"><ellipse cx="-15" cy="-10" rx="6" ry="13"/><ellipse cx="15" cy="-10" rx="6" ry="13"/></g><path d="M-25 11Q0 45 25 11" stroke="#fff8e1" fill="none" stroke-width="5" stroke-linecap="round"/></g></svg>'
  );
}
