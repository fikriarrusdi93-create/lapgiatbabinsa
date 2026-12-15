export interface WatermarkMeta {
  koramil: string;
  namaLengkap: string;
  lokasi: string;
  tanggal: string;
  waktu: string;
  latitude: number | null;
  longitude: number | null;
}

/**
 * Mengompresi foto dari kamera/galeri dan menanamkan watermark GPS + Waktu
 * secara client-side sebelum disimpan ke Supabase Storage / LocalStorage.
 */
export async function processActivityPhoto(
  file: File,
  meta: WatermarkMeta,
  applyWatermark: boolean
): Promise<string> {
  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(imageUrl);
    const maxWidth = 960;
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.round(img.width * scale);
    const height = Math.round(img.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak didukung di browser ini.");

    ctx.drawImage(img, 0, 0, width, height);

    if (applyWatermark) {
      const barHeight = Math.max(76, Math.round(height * 0.17));
      const yStart = height - barHeight;

      ctx.fillStyle = "rgba(13, 29, 21, 0.76)";
      ctx.fillRect(0, yStart, width, barHeight);

      // Garis aksen emas militer di atas bar watermark
      ctx.fillStyle = "#c59b27";
      ctx.fillRect(0, yStart, width, 3);

      const padX = Math.max(14, Math.round(width * 0.025));
      const fontLg = Math.max(13, Math.round(barHeight * 0.21));
      const fontSm = Math.max(11, Math.round(barHeight * 0.17));

      ctx.textBaseline = "top";

      // Baris 1: Satuan & Stempel
      ctx.fillStyle = "#f2cf66";
      ctx.font = `bold ${fontLg}px Arial, sans-serif`;
      const headerText = `${meta.koramil.replace(/^KOMANDO RAYON MILITER\s*/i, "KORAMIL ")} • ABSEN GIAT BABINSA`;
      ctx.fillText(headerText, padX, yStart + Math.round(barHeight * 0.12));

      // Baris 2: Personel & Lokasi
      ctx.fillStyle = "#ffffff";
      ctx.font = `bold ${fontSm}px Arial, sans-serif`;
      ctx.fillText(
        `${meta.namaLengkap} | ${meta.lokasi}`,
        padX,
        yStart + Math.round(barHeight * 0.42)
      );

      // Baris 3: Tanggal, Jam, & Koordinat GPS
      ctx.fillStyle = "#d4e6db";
      ctx.font = `${fontSm}px Arial, sans-serif`;
      const gpsText =
        meta.latitude !== null && meta.longitude !== null
          ? `GPS: ${meta.latitude.toFixed(6)}, ${meta.longitude.toFixed(6)}`
          : "GPS: Lokasi wilayah binaan";
      ctx.fillText(
        `${meta.tanggal} ${meta.waktu} WIB  •  ${gpsText}`,
        padX,
        yStart + Math.round(barHeight * 0.69)
      );
    }

    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gagal memuat gambar."));
    img.src = src;
  });
}

/**
 * Mengonversi URL gambar (termasuk SVG data URL atau Supabase public URL)
 * menjadi JPEG Data URL agar kompatibel 100% dengan ExcelJS & jsPDF.
 */
export async function toJpegDataUrl(
  src: string,
  targetWidth = 480,
  targetHeight = 320
): Promise<string | null> {
  if (!src) return null;
  try {
    const img = await loadHtmlImage(src);
    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);

    // Cover-fit agar foto rapi di kotak dokumentasi
    const imgRatio = img.width / img.height;
    const boxRatio = targetWidth / targetHeight;
    let drawW = targetWidth;
    let drawH = targetHeight;
    let offsetX = 0;
    let offsetY = 0;

    if (imgRatio > boxRatio) {
      drawW = targetHeight * imgRatio;
      offsetX = -(drawW - targetWidth) / 2;
    } else {
      drawH = targetWidth / imgRatio;
      offsetY = -(drawH - targetHeight) / 2;
    }

    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    return canvas.toDataURL("image/jpeg", 0.85);
  } catch {
    return null;
  }
}
