const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RAW_FILE_SIZE = 5 * 1024 * 1024; // 5 MB raw upload before client resize
const TARGET_DIMENSION = 256;

export async function processAvatarFile(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Solo se permiten imágenes en formato JPG, PNG o WebP.');
  }

  if (file.size > MAX_RAW_FILE_SIZE) {
    throw new Error('La imagen supera el tamaño máximo de 5 MB.');
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('No pudimos leer la imagen seleccionada.'));
      element.src = imageUrl;
    });

    const canvas = document.createElement('canvas');
    const size = Math.min(img.width, img.height);
    const sx = (img.width - size) / 2;
    const sy = (img.height - size) / 2;

    canvas.width = TARGET_DIMENSION;
    canvas.height = TARGET_DIMENSION;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No fue posible procesar la imagen en el navegador.');
    }

    ctx.drawImage(img, sx, sy, size, size, 0, 0, TARGET_DIMENSION, TARGET_DIMENSION);

    // Preserve WebP or JPEG output (both verified by magic bytes in backend-api)
    const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const dataUrl = canvas.toDataURL(outputMime, 0.85);
    if (!dataUrl.startsWith('data:image/')) {
      throw new Error('Formato de imagen inválido.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
