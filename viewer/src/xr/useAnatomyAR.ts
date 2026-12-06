import { useEffect, useRef, useState } from 'react';
import type { WebGLRenderer } from 'three';

export interface ARTracking {
  session: XRSession;
  hits: XRHitTestSource;
}

export function useAnatomyAR() {
  const overlay = useRef<HTMLDivElement>(null);
  const renderer = useRef<WebGLRenderer | null>(null);
  const sessionRef = useRef<XRSession | null>(null);
  const busy = useRef(false);
  const mounted = useRef(false);
  const [supported, setSupported] = useState(false);
  const [message, setMessage] = useState('Checking AR support…');
  const [starting, setStarting] = useState(false);
  const [tracking, setTracking] = useState<ARTracking | null>(null);
  const [placed, setPlaced] = useState(false);
  const [resetCount, setResetCount] = useState(0);
  const [scale, setScale] = useState(0.35);
  const [angle, setAngle] = useState(0);

  useEffect(() => {
    mounted.current = true;
    let current = true;
    const xr = navigator.xr;
    if (!window.isSecureContext || !xr) {
      setMessage('AR needs a supported device and a secure page. Explore in 3D below.');
    } else {
      xr.isSessionSupported('immersive-ar').then((available) => {
        if (!current) return;
        setSupported(available);
        setMessage(available ? '' : 'AR is unavailable on this device. Explore in 3D below.');
      }).catch(() => {
        if (current) setMessage('AR support could not be checked. Explore in 3D below.');
      });
    }
    return () => {
      mounted.current = false;
      current = false;
      void sessionRef.current?.end().catch(() => undefined);
    };
  }, []);

  async function enter() {
    const gl = renderer.current;
    const root = overlay.current;
    if (!navigator.xr || !gl || !root || busy.current || sessionRef.current) return;
    busy.current = true;
    setStarting(true);
    setMessage('');
    let session: XRSession | undefined;
    let hits: XRHitTestSource | undefined;
    let ended = false;
    const cancelHits = () => {
      try { hits?.cancel(); } catch { /* The runtime may already have ended the source. */ }
      hits = undefined;
    };
    const stopOverlaySelect = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('[data-xr-ui]')) {
        event.preventDefault();
      }
    };
    const onEnd = () => {
      ended = true;
      cancelHits();
      root.removeEventListener('beforexrselect', stopOverlaySelect);
      sessionRef.current = null;
      if (mounted.current) {
        setTracking(null);
        setPlaced(false);
      }
    };

    try {
      session = await navigator.xr.requestSession('immersive-ar', {
        requiredFeatures: ['local', 'hit-test', 'dom-overlay'],
        optionalFeatures: ['anchors'],
        domOverlay: { root },
      });
      sessionRef.current = session;
      session.addEventListener('end', onEnd, { once: true });
      if (!mounted.current) {
        await session.end();
        return;
      }
      root.addEventListener('beforexrselect', stopOverlaySelect);
      const viewer = await session.requestReferenceSpace('viewer');
      hits = await session.requestHitTestSource?.({ space: viewer, entityTypes: ['plane'] });
      if (!hits) throw new Error('Plane hit testing is unavailable.');
      if (ended) {
        cancelHits();
        return;
      }
      gl.xr.enabled = true;
      gl.xr.setReferenceSpaceType('local');
      gl.xr.setFramebufferScaleFactor(0.8);
      await gl.xr.setSession(session);
      if (!ended && mounted.current && hits) {
        setScale(0.35);
        setAngle(0);
        setPlaced(false);
        setTracking({ session, hits });
      }
    } catch (error) {
      if (session && !ended) await session.end().catch(onEnd);
      if (mounted.current) {
        setMessage(error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'AR permission was declined. You can retry or explore in 3D.'
          : 'AR could not start. This device needs plane tracking and an AR overlay. Explore in 3D below.');
      }
    } finally {
      busy.current = false;
      if (mounted.current) setStarting(false);
    }
  }

  async function exit() {
    try {
      await sessionRef.current?.end();
    } catch {
      setMessage('Use your device’s system control to close AR.');
    }
  }

  function resetAnchor() {
    setPlaced(false);
    setResetCount((value) => value + 1);
  }

  return {
    overlay, renderer, supported, message, starting, tracking, placed, setPlaced,
    resetCount, resetAnchor, scale, setScale, angle, setAngle, enter, exit,
  };
}

export type AnatomyAR = ReturnType<typeof useAnatomyAR>;
