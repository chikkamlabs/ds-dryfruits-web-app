'use client';

import { useEffect } from 'react';

export default function QZTrayLoader() {
  useEffect(() => {
    // QZ is already loaded
    if (window.qz) {
      return;
    }

    // Prevent loading the script twice
    const existingScript = document.querySelector(
      'script[data-qz-tray]'
    );

    if (existingScript) {
      return;
    }

    const script = document.createElement('script');

    script.src = '/qz/qz-tray.js';
    script.async = true;
    script.setAttribute('data-qz-tray', 'true');

    script.onload = () => {
      console.log('QZ Tray library loaded successfully.');
      console.log('QZ version:', window.qz?.version);
    };

    script.onerror = () => {
      console.error(
        'Failed to load QZ Tray library from /qz/qz-tray.js'
      );
    };

    document.body.appendChild(script);
  }, []);

  return null;
}