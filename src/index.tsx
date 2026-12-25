import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import Crash from './Crash';
import { moveFavorites, rememberDays, removeOldProgress } from './features/game/saved/progress';

removeOldProgress();
moveFavorites();
rememberDays();

const container = document.getElementById('root');
if (!container) throw new Error('Missing game root element');
const root = ReactDOM.createRoot(container);
root.render(
  <React.StrictMode>
    <Crash>
      <App />
    </Crash>
  </React.StrictMode>,
);
