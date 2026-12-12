import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';

const root = document.getElementById('root')!;
const tree = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);
// Public pages are prerendered (scripts/prerender.mjs) for SEO and fast first paint. The live app then renders
// over that HTML in the visitor's language (no hydration, so a Hindi visitor never sees mismatched English).
createRoot(root).render(tree);
