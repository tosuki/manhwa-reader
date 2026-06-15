import React, { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle, Calendar, User, Palette, Tag, Info, Star } from 'lucide-react';
import { useTaskPolling } from '../hooks/useTaskPolling';
import { useLocalStorage } from '../hooks/useLocalStorage';
import styles from './MangaDetails.module.css';

interface Chapter {
  name: string;
  url: string;
  date: string;
}

interface MangaDetailsData {
  name: string;
  description: string;
  image: string;
  status: string;
  type: string;
  author: string;
  artist: string;
  genres: string[];
  chapters: Chapter[];
}

interface FavoriteManga {
  name: string;
  slug: string;
  source: string;
  image: string;
}

const MangaDetails: React.FC = () => {
  const { source, slug } = useParams<{ source: string; slug: string }>();
  const initializedRef = useRef(false);
  const { data, status, error, startPolling, stopPolling } = useTaskPolling<MangaDetailsData>();
  const [favorites, setFavorites] = useLocalStorage<FavoriteManga[]>('asura_favorites', []);
  const navigate = useNavigate();

  useEffect(() => {
    if (source && slug && !initializedRef.current && status === 'IDLE') {
      initializedRef.current = true;
      startPolling(async () => {
        const res = await fetch('/api/details', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source, slug }),
        });
        return res.json();
      }, '/api/tasks');
    }
    return () => stopPolling();
  }, [source, slug, startPolling, stopPolling, status]);

  const isFavorite = favorites.some(f => f.slug === slug && f.source === source);

  const toggleFavorite = () => {
    if (!data || !source || !slug) return;
    
    if (isFavorite) {
      setFavorites(favorites.filter(f => !(f.slug === slug && f.source === source)));
    } else {
      setFavorites([...favorites, {
        name: data.name,
        slug,
        source,
        image: data.image
      }]);
    }
  };

  if (status === 'RUNNING' || status === 'IDLE') {
    return (
      <div className={styles.loading}>
        <Loader2 className={styles.spin} size={48} />
        <p>Loading manga details...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.error}>
        <AlertCircle size={48} />
        <h2>Failed to load details</h2>
        <p>{error}</p>
        <button onClick={() => navigate(-1)}>Go Back</button>
      </div>
    );
  }

  const manga = data;
  if (!manga) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.coverWrapper}>
          <img src={manga.image} alt={manga.name} />
          <button 
            className={`${styles.favoriteBtn} ${isFavorite ? styles.active : ''}`}
            onClick={toggleFavorite}
            title={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
          >
            <Star size={24} fill={isFavorite ? "var(--accent-color)" : "none"} />
          </button>
        </div>
        <div className={styles.mainInfo}>
          <div className={styles.badgeRow}>
            <span className={styles.badge}>{manga.type}</span>
            <span className={`${styles.badge} ${styles.statusBadge}`}>{manga.status}</span>
            <span className={styles.sourceBadge}>{source}</span>
          </div>
          <h1>{manga.name}</h1>
          
          <div className={styles.meta}>
            {manga.author && (
              <div className={styles.metaItem}>
                <User size={16} />
                <span>{manga.author}</span>
              </div>
            )}
            {manga.artist && (
              <div className={styles.metaItem}>
                <Palette size={16} />
                <span>{manga.artist}</span>
              </div>
            )}
          </div>

          <div className={styles.genres}>
            {manga.genres.map(genre => (
              <span key={genre} className={styles.genreTag}>
                <Tag size={12} />
                {genre}
              </span>
            ))}
          </div>

          <div className={styles.synopsis}>
            <div className={styles.synopsisTitle}>
              <div className={styles.synopsisIcon}><Info size={18} /></div>
              Synopsis
            </div>
            <p>{manga.description}</p>
          </div>
        </div>
      </div>

      <div className={styles.chaptersSection}>
        <div className={styles.chaptersHeader}>
          <h2>Chapters ({manga.chapters.length})</h2>
        </div>
        
        <div className={styles.chapterList}>
          {manga.chapters.map((chapter) => {
            const chapterNum = chapter.url.split('/').pop();
            return (
              <div 
                key={chapter.url} 
                className={styles.chapterItem}
                onClick={() => navigate(`/read/${source}/${slug}/${chapterNum}`)}
              >
                <div className={styles.chapterMain}>
                  <span className={styles.chapterName}>{chapter.name}</span>
                </div>
                <div className={styles.chapterDate}>
                  <Calendar size={14} />
                  <span>{chapter.date}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default MangaDetails;
