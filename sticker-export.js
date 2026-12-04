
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
  audioFile = null,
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

  const dur = Number(duration);

  if (
    !Number.isFinite(dur) ||
    dur < MIN_SECONDS ||
    dur > maxAllowed
  ) {
    throw new Error('A duração deve estar entre 0,5 e 5 segundos.');
  }

  const ff = await getFFmpeg();

  const progressHandler = ({ progress }) => {
    onProgress?.(Math.min(1, Math.max(0, progress)));
  };

  ff.on('progress', progressHandler);

  const getExtension = (name, fallback) =>
    (name?.split('.').pop() || fallback)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');

  const videoInput = `video.${getExtension(file.name, 'mp4')}`;
  const audioInput = audioFile
    ? `audio.${getExtension(audioFile.name, 'mp3')}`
    : null;

  const output = 'sticker-output.mp4';

  try {
    await ff.writeFile(videoInput, await fetchFile(file));

    if (audioFile) {
      await ff.writeFile(audioInput, await fetchFile(audioFile));
    }

    const args = [
      '-ss', String(Math.max(0, Number(start) || 0)),
      '-i', videoInput
    ];

    if (audioFile) {
      args.push(
        '-ss', String(Math.max(0, Number(start) || 0)),
        '-i', audioInput
      );
    }

    args.push(
      '-t', String(dur),
      '-map', '0:v:0'
    );

    if (audioFile) {
      args.push('-map', '1:a:0');
    } else {
      args.push('-map', '0:a:0');
    }

    args.push(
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
    );

    const code = await ff.exec(args);

    if (code !== 0) {
      throw new Error(
        audioFile
          ? 'Não foi possível converter o vídeo e o áudio.'
          : 'Não foi possível converter. Confira se o vídeo possui áudio.'
      );
    }

    const data = await ff.readFile(output);

    const blob = new Blob([data], {
      type: 'video/mp4'
    });

    if (!blob.size) {
      throw new Error('O arquivo convertido ficou vazio.');
    }

    return {
      blob,
      duration: dur,
      sizeKB: Math.round(blob.size / 1024)
    };

  } finally {
    ff.off('progress', progressHandler);

    for (const name of [videoInput, audioInput, output]) {
      if (!name) continue;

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
