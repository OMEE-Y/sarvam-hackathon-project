export async function postcard(text: string, to: string, colors: [string, string]) {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create canvas context.');

  const cleanText = text.trim() || ' ';
  const recipient = to.trim() || 'Family';

  await Promise.all([
    document.fonts?.load('72px "Rozha One"', 'चिट्ठी'),
    document.fonts?.load('48px Kalam', cleanText),
    document.fonts?.load('40px Mukta', `${recipient} ${cleanText}`),
  ]).catch(() => {});

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(1, colors[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#fbf4e4';
  ctx.fillRect(40, 40, width - 80, height - 80);

  ctx.fillStyle = colors[0];
  ctx.font = '72px "Rozha One", serif';
  ctx.fillText('चिट्ठी', 90, 160, 900);

  ctx.font = '40px Mukta, sans-serif';
  ctx.fillText(`To: ${recipient}`, 90, 230, 900);

  const startY = 320;
  const maxTextHeight = height - 40 - startY - 40; // keeps clear margin above bottom border
  const maxLineWidth = 890;
  const words = cleanText.split(/\s+/);

  let fontSize = 52;
  let lineHeight = fontSize * 1.55;
  let lines: string[] = [''];

  while (fontSize >= 18) {
    ctx.font = `${fontSize}px Kalam, Mukta, sans-serif`;
    lineHeight = fontSize * 1.55;
    lines = [''];

    for (const word of words) {
      const current = lines[lines.length - 1];
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxLineWidth && current) {
        lines.push(word);
      } else {
        lines[lines.length - 1] = candidate;
      }
    }

    if (lines.length * lineHeight <= maxTextHeight) {
      break;
    }

    if (fontSize === 18) break;
    fontSize = Math.max(18, fontSize - 3);
  }

  ctx.font = `${fontSize}px Kalam, Mukta, sans-serif`;
  lineHeight = fontSize * 1.55;
  const maxLines = Math.max(1, Math.floor(maxTextHeight / lineHeight));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    const lastIdx = lines.length - 1;
    lines[lastIdx] = `${lines[lastIdx].replace(/[.…\s]+$/, '')}…`;
  }

  ctx.fillStyle = '#2a2118';
  lines.forEach((line, idx) => {
    ctx.fillText(line, 90, startY + idx * lineHeight, 900);
  });

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob) {
        reject(new Error('Could not export postcard image.'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
}