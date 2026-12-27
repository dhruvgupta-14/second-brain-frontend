import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/Field';
import { Poster } from './Catalog';

async function jpeg(file) {
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024)
    throw new Error('Choose a JPEG, PNG or WebP up to 12 MB.');
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 342;
    canvas.height = 513;
    const scale = Math.max(canvas.width / image.width, canvas.height / image.height);
    const w = image.width * scale, h = image.height * scale;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    for (const quality of [0.84,0.68,0.48]) {
      const data = canvas.toDataURL('image/jpeg', quality).split(',')[1];
      if (data.length <= 160000) return data;
    }
    throw new Error('Please choose a smaller image.');
  } finally { image.close(); }
}

export function CustomCover({ item, cover, setCover, busy, setBusy }) {
  const input = useRef(null);
  const [error, setError] = useState('');
  const hasCover = cover === undefined ? item.hasCover : Boolean(cover);
  async function pick(e) {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    setBusy(true);
    setError('');
    try { setCover(await jpeg(file)); }
    catch (err) { setError(err instanceof DOMException ? 'Unable to read this picture. Try another.' : err.message); }
    finally { setBusy(false); }
  }
  return <div>
    <input type="file" hidden ref={input} accept="image/jpeg,image/png,image/webp" onChange={pick} />
    <div className="flex items-center gap-2">
      {hasCover && <Poster className="h-24 w-16" item={{ ...item, cover }} />}
      <div className="flex flex-wrap gap-1">
        <Button variant="secondary" loading={busy} onClick={() => input.current.click()}>
          {hasCover ? 'Replace poster' : 'Upload poster'}
        </Button>
        {hasCover && <Button variant="ghost" disabled={busy} onClick={() => setCover(null)}>Remove</Button>}
      </div>
    </div>
    <FormError>{error}</FormError>
  </div>;
}
