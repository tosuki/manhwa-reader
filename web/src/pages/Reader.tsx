import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Loader2, ArrowLeft, ArrowRight, Settings, Maximize, Home } from 'lucide-react';
import { useTaskPolling } from '../hooks/useTaskPolling';
import styles from './Reader.module.css';

const Reader: React.FC = () => {
  const { source, mangaSlug, chapter } = useParams<{ source: string; mangaSlug: string; chapter: string }>();
  const { data: images, status, error, startPolling } = useTaskPolling<string[]>();
  const navigate = useNavigate();
  const [maxWidth, setMaxWidth] = useState<number>(900);

  useEffect(() => {
    if (source && mangaSlug && chapter) {
      startPolling(async () => {
        const res = await fetch('/api/chapters', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source, mangaSlug, chapter }),
        });
        return res.json();
      }, '/api/tasks');
    }
    // Scroll to top on chapter change
    window.scrollTo(0, 0);
  }, [source, mangaSlug, chapter, startPolling]);

  const handlePrev = () => {
    const prev = parseInt(chapter || '0') - 1;
    if (prev >= 0) navigate(`/read/${source}/${mangaSlug}/${prev}`);
  };

  const handleNext = () => {
    const next = parseInt(chapter || '0') + 1;
    navigate(`/read/${source}/${mangaSlug}/${next}`);
  };

  if (status === 'RUNNING' || status === 'IDLE') {
    return (
      <div className={styles.loading}>
        <Loader2 className={styles.spin} size={48} />
        <p>Fetching chapter images...</p>
      </div>
    );
  }

  return (
    <div className={styles.reader}>
      <div className={styles.controls}>
        <div className={styles.controlsContent}>
          <Link to={`/manga/${source}/${mangaSlug}`} className={styles.backBtn}>
            <ArrowLeft size={20} />
            <span>Details</span>
          </Link>

          <div className={styles.chapterNav}>
            <button onClick={handlePrev} disabled={parseInt(chapter || '0') <= 0}>
              <ArrowLeft size={18} />
            </button>
            <span className={styles.chapterTitle}>Chapter {chapter}</span>
            <button onClick={handleNext}>
              <ArrowRight size={18} />
            </button>
          </div>

          <div className={styles.actions}>
            <button onClick={() => setMaxWidth(prev => prev === 900 ? 1200 : 900)} title="Toggle Width">
              <Maximize size={20} />
            </button>
            <Link to="/" title="Home">
              <Home size={20} />
            </Link>
          </div>
        </div>
      </div>

      <div className={styles.imageContainer} style={{ maxWidth: `${maxWidth}px` }}>
        {images?.map((url, idx) => (
          <img 
            key={url + idx} 
            src={url} 
            alt={`Page ${idx + 1}`} 
            loading={idx < 3 ? "eager" : "lazy"} 
          />
        ))}
        
        {images && images.length === 0 && (
          <div className={styles.noImages}>
            <p>No images found for this chapter.</p>
          </div>
        )}
      </div>

      <div className={styles.bottomNav}>
        <button className={styles.navBtn} onClick={handlePrev} disabled={parseInt(chapter || '0') <= 0}>
          <ArrowLeft size={20} />
          Previous Chapter
        </button>
        <button className={styles.navBtn} onClick={handleNext}>
          Next Chapter
          <ArrowRight size={20} />
        </button>
      </div>
    </div>
  );
};

export default Reader;
