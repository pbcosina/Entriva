import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff } from 'lucide-react';
import { createScanGate } from '../services/scanGate.js';
import { ErrorNotice } from './ui.jsx';

const cameraErrors = {
  NotAllowedError: 'Camera permission was denied. Allow camera access in your browser or enter the ticket code manually.',
  SecurityError: 'Camera access is blocked by this browser or site setting. You can enter a ticket code manually.',
  NotFoundError: 'No camera was found. Connect a camera or enter a ticket code manually.',
  NotReadableError: 'The camera is unavailable or in use. Close other apps using it and try again.',
  OverconstrainedError: 'This camera cannot use the requested settings. Enter a ticket code manually.',
  AbortError: 'The camera stopped before scanning could start. Try starting it again.',
};

const release = (stream) => stream?.getTracks().forEach((track) => track.stop());

export function CameraScanner({ onScan, disabled }) {
  const video = useRef(null);
  const active = useRef({ id: 0, stream: null, frame: 0 });
  const callback = useRef(onScan);
  const [phase, setPhase] = useState('idle');
  const [error, setError] = useState('');

  useEffect(() => { callback.current = onScan; }, [onScan]);
  useEffect(() => {
    const session = active.current;
    return () => {
      session.id += 1;
      cancelAnimationFrame(session.frame);
      release(session.stream);
    };
  }, []);

  function stop() {
    const session = active.current;
    session.id += 1;
    cancelAnimationFrame(session.frame);
    release(session.stream);
    session.stream = null;
    if (video.current) video.current.srcObject = null;
    setPhase('idle');
  }

  async function start() {
    if (!window.isSecureContext) {
      setError('Camera access requires HTTPS or localhost. Enter the ticket code manually here.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This browser does not support camera scanning. Enter the ticket code manually.');
      return;
    }

    const session = active.current;
    const id = ++session.id;
    setError('');
    setPhase('starting');
    try {
      const { default: decode } = await import('jsqr');
      if (session.id !== id) return;
      const camera = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 960 }, height: { ideal: 720 } },
      });
      if (session.id !== id) {
        release(camera);
        return;
      }
      session.stream = camera;
      const player = video.current;
      player.srcObject = camera;
      await player.play();
      if (session.id !== id) return;

      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Camera frame processing unavailable');
      const offer = createScanGate();
      let previousFrame = -Infinity;
      function scan(now) {
        if (session.id !== id) return;
        session.frame = requestAnimationFrame(scan);
        if (now - previousFrame < 120 || player.readyState < 2 || !player.videoWidth) return;
        previousFrame = now;
        const width = Math.min(player.videoWidth, 640);
        const height = Math.round(player.videoHeight * width / player.videoWidth);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        try {
          context.drawImage(player, 0, 0, width, height);
          const decoded = decode(context.getImageData(0, 0, width, height).data, width, height);
          void offer(decoded?.data || '', (code) => callback.current(code));
        } catch {
          stop();
          setError('The camera preview could not be read. Restart the scanner or use manual entry.');
        }
      }
      for (const track of camera.getVideoTracks()) {
        track.addEventListener('ended', () => {
          if (session.id !== id) return;
          stop();
          setError('The camera disconnected. Start it again or enter a ticket code manually.');
        }, { once: true });
      }
      session.frame = requestAnimationFrame(scan);
      setPhase('running');
    } catch (failure) {
      if (session.id !== id) return;
      stop();
      setError(cameraErrors[failure?.name] || 'The scanner could not start. Try again or enter the ticket code manually.');
    }
  }

  return (
    <div className="grid gap-2">
      {phase === 'idle' ? (
        <button type="button" className="button button-secondary justify-self-start" onClick={start} disabled={disabled}>
          <Camera size={18} aria-hidden="true" /> Start camera
        </button>
      ) : (
        <button type="button" className="button button-secondary justify-self-start" onClick={stop}>
          <CameraOff size={18} aria-hidden="true" /> Stop camera
        </button>
      )}
      <video ref={video} muted playsInline className={phase === 'idle' ? 'hidden' : 'camera-preview'} aria-label="QR scanner camera preview" />
      {phase !== 'idle' && <p className="field-hint" role="status">
        {phase === 'starting' ? 'Starting the camera…' : 'Hold the QR code in view, then remove it after scanning.'}
      </p>}
      {error && <ErrorNotice>{error}</ErrorNotice>}
    </div>
  );
}
