// Shrinks a picture to at most `size` pixels across as a JPEG data URL. The AI's pictures arrive at
// about half a megabyte; the shrunk copy (about a tenth of that) is the one the Worker keeps.
export function shrinkImage(src: string, size = 768, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("no canvas"));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("picture didn't load"));
    img.src = src;
  });
}
