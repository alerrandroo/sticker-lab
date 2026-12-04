
import { FFmpeg } from '/vendor/ffmpeg/ffmpeg/index.js';
import { fetchFile, toBlobURL } from '/vendor/ffmpeg/util/index.js';

export const WHATSAPP_MAX_SECONDS = 5;
export const MIN_SECONDS = 0.5;

let ffmpeg = null;
let loadingPromise = null;

async function getFFmpeg() {
  if (ffmpeg) return ffmpeg;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const ff = new FFmpeg();

    await ff.load({
      coreURL: await toBlobURL(
        '/vendor/ffmpeg/core/ffmpeg-core.js',
        'text/javascript'
      ),
      wasmURL: await toBlobURL(
        '/vendor/ffmpeg/core/ffmpeg-core.wasm',
        'application/wasm'
      )
    });

    ffmpeg = ff;
    return ff;
  })();

  try {
    return await loadingPromise;
  } catch (error) {
    loadingPromise = null;
    throw error;
  }
}

export async function createSticker({
  file,
  start = 0,
  duration,
  planMax = WHATSAPP_MAX_SECONDS,
  onProgress
}) {
  if (!file) {
    throw new Error('Escolha um vídeo primeiro.');
  }

  const maxAllowed = Math.min(
    Number(planMax),
    WHATSAPP_MAX_SECONDS
  );

  const dur = Math.min(
    Math.max(Number(duration), MIN_SECONDS),
    maxAllowed
  );

  if (!Number.isFinite(dur) || dur <= 0) {
    throw new Error('Duração inválida.');
  }

  const ff = await getFFmpeg();

  const progressHandler = ({ progress }) => {
    onProgress?.(Math.min(1, Math.max(0, progress)));
  };

  ff.on('progress', progressHandler);

  const ext = (file.name.split('.').pop() || 'mp4')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  const input = `input.${ext}`;
  const output = 'sticker.mp4';

  try {
    await ff.writeFile(input, await fetchFile(file));

    const args = [
      '-ss', String(start),
      '-i', input,
      '-t', String(dur),
      '-map', '0:v:0',
      '-map', '0:a:0?',
      '-vf',
      'scale=512:512:force_original_aspect_ratio=increase,crop=512:512,fps=15,format=yuv420p',
      '-c:v', 'libx264',
      '-profile:v', 'baseline',
      '-level', '3.0',
      '-preset', 'ultrafast',
      '-crf', '30',
      '-c:a', 'aac',
      '-b:a', '64k',
      '-ar', '44100',
      '-ac', '1',
      '-movflags', '+faststart',
      output
    ];

    const code = await ff.exec(args);

    if (code !== 0) {
      throw new Error('Não foi possível converter o vídeo.');
    }

    const data = await ff.readFile(output);
    const blob = new Blob([data], {
      type: 'video/mp4'
    });

    return {
      blob,
      duration: dur,
      sizeKB: Math.round(blob.size / 1024)
    };

  } finally {
    ff.off('progress', progressHandler);

    for (const name of [input, output]) {
      try {
        await ff.deleteFile(name);
      } catch (_) {}
    }
  }
}

export function downloadSticker(blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = 'sticker-lab.mp4';

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

    throw error;
  }
}

export async function createSticker({
  file,
  start = 0,
  duration,
  planMax = WHATSAPP_MAX_SECONDS,
  onProgress
}) {
  if (!file) throw new Error('Escolha um arquivo primeiro.');

  const maxAllowed = Math.min(planMax, WHATSAPP_MAX_SECONDS);
  const dur = Math.min(
    Math.max(Number(duration), MIN_SECONDS),
    maxAllowed
  );

  const ff = await getFFmpeg();
  const progressHandler = ({ progress }) => {
    onProgress?.(Math.min(1, Math.max(0, progress)));
  };

  ff.on('progress', progressHandler);

  const ext = (file.name.split('.').pop() || 'mp4')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  const input = `input.${ext}`;
  const output = 'sticker.mp4';

  try {
    await ff.writeFile(input, await fetchFile(file));

    const args = [
      '-ss', String(start),
      '-i', input,
      '-t', String(dur),
      '-map', '0:v:0',
      '-map', '0:a:0?',
      '-vf',
      'scale=512:512:force_original_aspect_ratio=increase,crop=512:512,fps=15,format=yuv420p',
      '-c:v', 'libx264',
      '-profile:v', 'baseline',
      '-level', '3.0',
      '-preset', 'ultrafast',
      '-crf', '30',
      '-c:a', 'aac',
      '-b:a', '64k',
      '-ar', '44100',
      '-ac', '1',
      '-movflags', '+faststart',
      output
    ];

    const code = await ff.exec(args);

    if (code !== 0) {
      throw new Error('Não foi possível converter o vídeo.');
    }

    const data = await ff.readFile(output);
    const blob = new Blob([data], { type: 'video/mp4' });

    return {
      blob,
      duration: dur,
      sizeKB: Math.round(blob.size / 1024)
    };
  } finally {
    ff.off('progress', progressHandler);

    for (const name of [input, output]) {
      try {
        await ff.deleteFile(name);
      } catch (_) {}
    }
  }
}

export function downloadSticker(blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = 'sticker-lab.mp4';
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
