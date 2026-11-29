import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Ticket } from 'lucide-react';
import { HomePage } from './pages/HomePage.jsx';
import './styles.css';

function App() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="container-shell">
          <Link className="brand" to="/" aria-label="Entriva home">
            <span className="brand-mark"><Ticket size={20} aria-hidden="true" /></span>
            Entriva
          </Link>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="*" element={
            <section className="container-shell page-section">
              <h1>Page not found</h1>
              <p className="mt-3 text-muted">Check the address or return to the home page.</p>
              <Link className="button mt-6" to="/">Back to Entriva</Link>
            </section>
          } />
        </Routes>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>);
