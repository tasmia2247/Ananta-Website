'use client';
import dynamic from 'next/dynamic';

// three.js is only loaded in the browser, after the page itself has painted.
const Stage = dynamic(() => import('./Stage'), { ssr: false });
export default Stage;
