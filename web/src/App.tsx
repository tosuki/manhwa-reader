import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { Search, BookOpen, Layout } from 'lucide-react';
import Home from './pages/Home';
import MangaDetails from './pages/MangaDetails';
import Reader from './pages/Reader';
import './styles/variables.css';
import styles from './App.module.css';

const App: React.FC = () => {
  return (
    <Router>
      <div className={styles.app}>
        <header className={styles.header}>
          <div className={styles.headerContent}>
            <Link to="/" className={styles.logo}>
              <Layout size={24} color="var(--primary-color)" />
              <span>Asura<span>Portal</span></span>
            </Link>
            <nav className={styles.nav}>
              <Link to="/" className={styles.navLink}>
                <Search size={20} />
                <span>Browse</span>
              </Link>
            </nav>
          </div>
        </header>

        <main className={styles.main}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/manga/:source/:slug" element={<MangaDetails />} />
            <Route path="/read/:source/:mangaSlug/:chapter" element={<Reader />} />
          </Routes>
        </main>

        <footer className={styles.footer}>
          <p>© 2026 Personal Manhwa Portal. Powered by Asura Crawler.</p>
        </footer>
      </div>
    </Router>
  );
};

export default App;
