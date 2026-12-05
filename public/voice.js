export function stopReading() {
  globalThis.speechSynthesis?.cancel();
}

export function readAloud(text, status) {
  const engine = globalThis.speechSynthesis;
  const voice = engine?.getVoices().find((item) => item.localService && /^en\b/i.test(item.lang));
  if (!voice) {
    status.textContent = 'An English device voice is unavailable. The explanation is shown above.';
    return;
  }
  stopReading();
  const speech = new SpeechSynthesisUtterance(text);
  speech.voice = voice;
  speech.rate = 0.92;
  speech.onstart = () => { status.textContent = 'Reading aloud…'; };
  speech.onend = () => { status.textContent = ''; };
  speech.onerror = (event) => {
    status.textContent = ['canceled', 'interrupted'].includes(event.error) ? '' : 'Playback is unavailable. Read the explanation above.';
  };
  engine.speak(speech);
}

export function setupRecording({ mic, transcribe, discard, input, status }) {
  const formats = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];
  let recording;
  let clip;
  let upload;
  let timer;
  let generation = 0;
  let starting = false;

  function announce(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function controls() {
    mic.textContent = recording ? '■ Stop recording' : starting ? 'Opening mic…' : '🎙 Record';
    mic.setAttribute('aria-pressed', String(Boolean(recording)));
    transcribe.hidden = discard.hidden = !clip;
    transcribe.disabled = Boolean(upload);
    transcribe.textContent = upload ? 'Transcribing…' : 'Transcribe clip';
  }

  function stopTracks(stream) {
    for (const track of stream.getTracks()) track.stop();
  }

  function cancel() {
    generation++;
    clearTimeout(timer);
    starting = false;
    if (recording) {
      const current = recording;
      recording = undefined;
      if (current.state !== 'inactive') current.stop();
      stopTracks(current.stream);
    }
    upload?.abort();
    upload = undefined;
    clip = undefined;
    controls();
    announce('');
  }

  mic.addEventListener('click', async () => {
    if (recording) {
      recording.stop();
      return;
    }
    if (starting || upload || clip) return;
    if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder) {
      announce('Recording is unavailable in this browser. Open the preview in Chrome or type your response.');
      return;
    }
    const current = ++generation;
    starting = true;
    controls();
    announce('Allow microphone access to record your practice response.');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      if (generation !== current) {
        stopTracks(stream);
        return;
      }
      const mimeType = formats.find((format) => MediaRecorder.isTypeSupported(format));
      if (!mimeType) throw new Error('This browser cannot record a supported audio format.');
      const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 });
      const chunks = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        stopTracks(stream);
        if (generation !== current) return;
        clearTimeout(timer);
        recording = undefined;
        const result = new Blob(chunks, { type: recorder.mimeType || mimeType });
        if (result.size > 0 && result.size <= 1000000) clip = result;
        announce(clip ? 'Clip ready. Transcribe sends this recording to Gemini. Include only your practice answer, without personal details.' : 'No usable audio was captured. Try recording again.');
        controls();
      };
      recorder.onerror = () => {
        if (generation !== current) return;
        cancel();
        announce('Recording failed. Check your microphone and try again.');
      };
      recorder.start();
      recording = recorder;
      timer = setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); }, 20_000);
      announce('Recording up to 20 seconds. Press Stop recording when finished.');
    } catch (error) {
      if (stream) stopTracks(stream);
      if (generation === current) announce(error.name === 'NotAllowedError'
        ? 'Microphone access was blocked. Allow it in this browser and select Record again.'
        : 'Could not record audio. Check your microphone or type your response.');
    } finally {
      if (generation === current) {
        starting = false;
        controls();
      }
    }
  });

  transcribe.addEventListener('click', async () => {
    if (!clip || upload) return;
    const current = generation;
    const controller = new AbortController();
    upload = controller;
    controls();
    announce('Sending the clip for transcription…');
    try {
      const res = await fetch('/api/transcribe', {
        method: 'POST', signal: controller.signal, body: clip,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Transcription failed.');
      if (current !== generation) return;
      if (!data.transcript) {
        announce('No speech was recognized. Discard the clip and try again.');
        return;
      }
      const start = input.selectionStart;
      const end = input.selectionEnd;
      const prefix = start > 0 && !/\s/.test(input.value[start - 1]) ? ' ' : '';
      const remaining = input.maxLength - (input.value.length - (end - start));
      input.setRangeText((prefix + data.transcript).slice(0, Math.max(0, remaining)), start, end, 'end');
      clip = undefined;
      announce('Transcript added. Edit it before sending to the tutor.');
      input.focus();
    } catch (error) {
      if (current === generation) announce(error.message + ' The clip is still available to retry.');
    } finally {
      if (current === generation) {
        upload = undefined;
        controls();
      }
    }
  });

  discard.addEventListener('click', cancel);
  controls();
  return { cancel };
}
