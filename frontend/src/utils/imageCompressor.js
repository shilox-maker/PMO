/**
 * Helper to compress and resize base64 images to prevent huge payload sizes
 */

export function compressBase64Image(dataUrl, maxWidth = 1600, maxHeight = 1600, quality = 0.82) {
  return new Promise((resolve) => {
    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      return resolve(dataUrl);
    }

    // If it's already a tiny image (< 100KB), keep as is
    if (dataUrl.length < 100 * 1024) {
      return resolve(dataUrl);
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width / height > maxWidth / maxHeight) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        
        // Draw white background in case of transparent png to avoid black background on jpeg
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Convert to optimized JPEG
        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedDataUrl.length < dataUrl.length ? compressedDataUrl : dataUrl);
      } catch (err) {
        console.warn('Could not compress image, using original:', err);
        resolve(dataUrl);
      }
    };

    img.onerror = () => {
      resolve(dataUrl);
    };

    img.src = dataUrl;
  });
}

/**
 * Parses an HTML string, finds all data:image base64 tags, compresses them and returns updated HTML
 */
export async function compressHtmlImages(htmlString) {
  if (!htmlString || !htmlString.includes('data:image/')) {
    return htmlString;
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlString, 'text/html');
  const images = Array.from(doc.querySelectorAll('img'));

  if (images.length === 0) return htmlString;

  await Promise.all(
    images.map(async (img) => {
      const src = img.getAttribute('src');
      if (src && src.startsWith('data:image/')) {
        const compressed = await compressBase64Image(src);
        img.setAttribute('src', compressed);
      }
    })
  );

  return doc.body.innerHTML;
}
