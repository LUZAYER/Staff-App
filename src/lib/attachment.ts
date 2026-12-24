export const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB raw PDF/doc cap

export interface PreparedAttachment {
  url: string;
  name: string;
}

/**
 * Compresses images client-side (max 1024px, JPEG 0.72) or reads PDF/docs as base64 data URL.
 */
export async function prepareAttachment(file: File): Promise<PreparedAttachment> {
  if (file.type.startsWith("image/")) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Could not read image file."));
      reader.readAsDataURL(file);
    });

    const compressed = await new Promise<string>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1024;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = () => reject(new Error("Invalid image file."));
      img.src = dataUrl;
    });

    return { url: compressed, name: file.name };
  }

  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new Error("Document must be 2 MB or smaller.");
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read document file."));
    reader.readAsDataURL(file);
  });

  return { url: dataUrl, name: file.name };
}
