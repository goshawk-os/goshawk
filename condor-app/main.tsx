import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { CondorApp } from './App';

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <CondorApp />
    </React.StrictMode>
  );
}
