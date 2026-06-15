import React, { useState } from 'react';
import { Search, Loader2, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTaskPolling } from '../hooks/useTaskPolling';
import styles from './Home.module.css';

interface MangaResult {
  name: string;
  slug: string;
  image: string;
  url: string;
  source: string;
}

interface SearchResponse {
  results: Record<string, {
    state: string;
    data: MangaResult[];
    error: string | null;
  }>;
}

const Home: React.FC = () => {
  const [query, setQuery] = useState('');
  const { data, status, error, progress, startPolling } = useTaskPolling<SearchResponse>();
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    startPolling(async () => {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      return res.json();
    }, '/api/search', true);
  };

  const allResults = data ? Object.entries(data.results).flatMap(([source, res]) => 
    (res.data || []).map(m => ({ ...m, source }))
  ) : [];

  return (
    <div className={styles.home}>
      <section className={styles.hero}>
        <h1>Find your next <span>Adventure</span></h1>
        <p>Global search across all your favorite manhwa sources.</p>
        
        <form className={styles.searchBar} onSubmit={handleSearch}>
          <Search className={styles.searchIcon} size={20} />
          <input 
            type="text" 
            placeholder="Search for manga, manhwa..." 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" disabled={status === 'PROCESSING' || status === 'RUNNING'}>
            {status === 'PROCESSING' ? <Loader2 className={styles.spin} size={20} /> : 'Search'}
          </button>
        </form>
      </section>

      {status === 'PROCESSING' && (
        <div className={styles.status}>
          <Loader2 className={styles.spin} size={24} />
          <span>Searching sources... {progress}</span>
        </div>
      )}

      {error && (
        <div className={styles.error}>
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      )}

      <div className={styles.grid}>
        {allResults.map((manga, idx) => (
          <div 
            key={`${manga.source}-${manga.slug}-${idx}`} 
            className={styles.card}
            onClick={() => navigate(`/manga/${manga.source}/${manga.slug}`)}
          >
            <div className={styles.imageWrapper}>
              <img src={manga.image} alt={manga.name} loading="lazy" />
              <div className={styles.sourceBadge}>{manga.source}</div>
            </div>
            <div className={styles.cardInfo}>
              <h3>{manga.name}</h3>
            </div>
          </div>
        ))}
      </div>

      {status === 'COMPLETED' && allResults.length === 0 && (
        <p className={styles.noResults}>No results found for "{query}"</p>
      )}
    </div>
  );
};

export default Home;
