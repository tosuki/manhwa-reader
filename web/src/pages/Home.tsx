import React, { useState, useEffect } from 'react';
import { Search, Loader2, AlertCircle, Clock, Star, Zap, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTaskPolling } from '../hooks/useTaskPolling';
import { useLocalStorage } from '../hooks/useLocalStorage';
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

interface ContinueReading {
  mangaName: string;
  chapterNum: string;
  source: string;
  slug: string;
  image: string;
}

interface FavoriteManga {
  name: string;
  slug: string;
  source: string;
  image: string;
}

const Home: React.FC = () => {
  const [query, setQuery] = useState('');
  const initializedRef = useRef(false);
  const { data: searchData, status: searchStatus, error: searchError, progress, startPolling: startSearchPolling } = useTaskPolling<SearchResponse>();
  const { data: latestData, status: latestStatus, startPolling: startLatestPolling, stopPolling: stopLatestPolling } = useTaskPolling<SearchResponse>();
  
  const [continueReading] = useLocalStorage<ContinueReading | null>('asura_continue_reading', null);
  const [favorites] = useLocalStorage<FavoriteManga[]>('asura_favorites', []);
  
  const navigate = useNavigate();

  // Load latest updates on mount
  useEffect(() => {
    if (!initializedRef.current && latestStatus === 'IDLE') {
        initializedRef.current = true;
        startLatestPolling(async () => {
            const res = await fetch('/api/latest', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({}),
            });
            return res.json();
        }, '/api/latest', true);
    }
    return () => stopLatestPolling();
  }, [startLatestPolling, stopLatestPolling, latestStatus]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    startSearchPolling(async () => {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      return res.json();
    }, '/api/search', true);
  };

  const searchResults = searchData ? Object.entries(searchData.results).flatMap(([source, res]) => 
    (res.data || []).map(m => ({ ...m, source }))
  ) : [];

  const latestResults = latestData ? Object.entries(latestData.results).flatMap(([source, res]) => 
    (res.data || []).slice(0, 10).map(m => ({ ...m, source }))
  ) : [];

  return (
    <div className={styles.home}>
      {/* Hero Search Section */}
      <section className={styles.hero}>
        <h1>Your Personal <span>Manhwa</span> Portal</h1>
        <form className={styles.searchBar} onSubmit={handleSearch}>
          <Search className={styles.searchIcon} size={20} />
          <input 
            type="text" 
            placeholder="Global search across all sources..." 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" disabled={searchStatus === 'PROCESSING' || searchStatus === 'RUNNING'}>
            {searchStatus === 'PROCESSING' ? <Loader2 className={styles.spin} size={20} /> : 'Search'}
          </button>
        </form>
      </section>

      {/* Search Results (Conditional) */}
      {searchStatus !== 'IDLE' && (
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitle}>
              <Search size={20} className={styles.iconSearch} />
              <h2>Search Results {progress && <span className={styles.progressBadge}>{progress}</span>}</h2>
            </div>
          </div>
          {searchStatus === 'PROCESSING' && searchResults.length === 0 && (
            <div className={styles.loadingPlaceholder}>
              <Loader2 className={styles.spin} size={32} />
              <p>Searching all sources... this might take a moment.</p>
            </div>
          )}
          {searchError && <div className={styles.error}><AlertCircle size={20} /> {searchError}</div>}
          <div className={styles.grid}>
            {searchResults.map((manga, idx) => (
              <MangaCard key={`search-${manga.source}-${manga.slug}-${idx}`} manga={manga} onClick={() => navigate(`/manga/${manga.source}/${manga.slug}`)} />
            ))}
          </div>
        </section>
      )}

      {/* Continue Reading Section */}
      {continueReading && (
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitle}>
              <Clock size={20} className={styles.iconClock} />
              <h2>Continue Reading</h2>
            </div>
          </div>
          <div className={styles.continueCard} onClick={() => navigate(`/read/${continueReading.source}/${continueReading.slug}/${continueReading.chapterNum}`)}>
            <div className={styles.continueImage}>
              <img src={continueReading.image} alt={continueReading.mangaName} />
            </div>
            <div className={styles.continueInfo}>
              <h3>{continueReading.mangaName}</h3>
              <p>Chapter {continueReading.chapterNum} • {continueReading.source}</p>
              <div className={styles.resumeBtn}>
                Resume <ArrowRight size={16} />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Favorites Section */}
      {favorites.length > 0 && (
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitle}>
              <Star size={20} className={styles.iconStar} />
              <h2>My Favorites</h2>
            </div>
          </div>
          <div className={styles.grid}>
            {favorites.map((manga) => (
              <MangaCard key={`fav-${manga.source}-${manga.slug}`} manga={manga} onClick={() => navigate(`/manga/${manga.source}/${manga.slug}`)} />
            ))}
          </div>
        </section>
      )}

      {/* Latest Updates Section */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <div className={styles.sectionTitle}>
            <Zap size={20} className={styles.iconZap} />
            <h2>Latest Updates</h2>
          </div>
        </div>
        {latestStatus === 'PROCESSING' && latestResults.length === 0 && (
           <div className={styles.grid}>
             {[...Array(6)].map((_, i) => <div key={i} className={`${styles.card} skeleton`} style={{ height: '280px' }}></div>)}
           </div>
        )}
        <div className={styles.grid}>
          {latestResults.map((manga, idx) => (
            <MangaCard key={`latest-${manga.source}-${manga.slug}-${idx}`} manga={manga} onClick={() => navigate(`/manga/${manga.source}/${manga.slug}`)} />
          ))}
        </div>
      </section>
    </div>
  );
};

const MangaCard = ({ manga, onClick }: { manga: any, onClick: () => void }) => (
  <div className={styles.card} onClick={onClick}>
    <div className={styles.imageWrapper}>
      <img src={manga.image} alt={manga.name} loading="lazy" />
      <div className={styles.sourceBadge}>{manga.source}</div>
    </div>
    <div className={styles.cardInfo}>
      <h3>{manga.name}</h3>
    </div>
  </div>
);

export default Home;
