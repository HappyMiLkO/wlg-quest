import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ArchiveModal } from './components/ArchiveModal';
import { FinaleView } from './components/FinaleView';
import { HelpModal } from './components/HelpModal';
import { HubView } from './components/HubView';
import { BackIcon, HeartIcon, HelpIcon, SoundOffIcon, SoundOnIcon } from './components/Icons';
import { IntroSlides } from './components/IntroSlides';
import { ItemCard } from './components/ItemCard';
import { TitleScreen } from './components/TitleScreen';
import { Toast, type ToastData } from './components/Toast';
import { ZoneCompleteModal } from './components/ZoneCompleteModal';
import { ZoneView } from './components/ZoneView';
import { HUB_IMAGE, HUB_MUSIC, MISS_LINES, TOTAL_ITEMS, ZONES } from './game/data';
import {
  ZONE_BY_ID,
  createProgress,
  ensureStarted,
  firstUnfinishedScreen,
  foundInZone,
  isGameComplete,
  isZoneComplete,
  totalFound,
} from './game/logic';
import { playMusic, setMusicMuted } from './game/music';
import { playSfx, setMuted } from './game/sfx';
import { clearProgress, loadProgress, saveProgress } from './game/storage';
import type { Progress, ZoneId } from './game/types';

type View = 'title' | 'intro' | 'hub' | 'zone' | 'finale';

interface ActiveItem {
  zoneId: ZoneId;
  itemId: string;
  mode: 'new' | 'read';
}

function readInitial(): { progress: Progress; hasSave: boolean } {
  const saved = loadProgress();
  if (saved) return { progress: saved, hasSave: totalFound(saved) > 0 };
  return { progress: createProgress(), hasSave: false };
}

export default function App() {
  const initial = useMemo(readInitial, []);
  const [progress, setProgress] = useState<Progress>(initial.progress);
  const [hasSave, setHasSave] = useState<boolean>(initial.hasSave);
  const [view, setView] = useState<View>('title');
  const [activeZone, setActiveZone] = useState<ZoneId | null>(null);
  const [zoneEntryScreen, setZoneEntryScreen] = useState<string>('');
  const [activeItem, setActiveItem] = useState<ActiveItem | null>(null);
  const [completeZone, setCompleteZone] = useState<ZoneId | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);

  const toastSeq = useRef(0);
  const missSeq = useRef(0);
  const preloadedRef = useRef(false);

  // Сохранение и звук
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    setMuted(progress.muted);
    setMusicMuted(progress.muted);
  }, [progress.muted]);

  // Фоновая музыка: у хаба, финала и каждой локации свой нейро-трек
  useEffect(() => {
    if (view === 'hub' || view === 'finale') {
      playMusic(HUB_MUSIC);
    } else if (view === 'zone' && activeZone) {
      playMusic(ZONE_BY_ID[activeZone].music);
    } else {
      playMusic(null);
    }
  }, [view, activeZone]);

  // Предзагрузка всех сцен, как только игрок добрался до квартиры
  useEffect(() => {
    if (preloadedRef.current) return;
    if (view !== 'hub' && view !== 'zone') return;
    preloadedRef.current = true;
    const srcs = [HUB_IMAGE, ...ZONES.flatMap((z) => z.screens.map((s) => s.image))];
    srcs.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, [view]);

  const showToast = useCallback((text: string) => {
    toastSeq.current += 1;
    setToast({ id: toastSeq.current, text });
  }, []);

  const handleToastDone = useCallback(() => setToast(null), []);

  // --- Сценарии ---

  const startNew = useCallback(() => {
    clearProgress();
    setProgress((prev) => createProgress(prev.muted));
    setHasSave(false);
    setActiveZone(null);
    setCompleteZone(null);
    setActiveItem(null);
    setView('intro');
    playSfx('click');
  }, []);

  const continueGame = useCallback(() => {
    setView('hub');
    playSfx('open');
  }, []);

  const finishIntro = useCallback(() => {
    setProgress((prev) => ({ ...ensureStarted(prev, Date.now()), introSeen: true }));
    setView('hub');
    playSfx('open');
    showToast('Нажми на одну из четырёх реликвий на столе — она откроет портал в воспоминание.');
  }, [showToast]);

  const enterZone = useCallback(
    (zoneId: ZoneId) => {
      setCompleteZone(null);
      setActiveZone(zoneId);
      setZoneEntryScreen(firstUnfinishedScreen(progress, zoneId));
      setView('zone');
      playSfx('open');
    },
    [progress],
  );

  const openArtifact = useCallback((zoneId: ZoneId) => {
    setCompleteZone(zoneId);
    playSfx('open');
  }, []);

  const backToHub = useCallback(() => {
    setView('hub');
    setActiveZone(null);
    playSfx('click');
  }, []);

  const handleFind = useCallback((zoneId: ZoneId, itemId: string) => {
    playSfx('found');
    setProgress((prev) => {
      if (prev.found[zoneId].includes(itemId)) return prev;
      const started = ensureStarted(prev, Date.now());
      return {
        ...started,
        found: { ...started.found, [zoneId]: [...started.found[zoneId], itemId] },
      };
    });
    setActiveItem({ zoneId, itemId, mode: 'new' });
  }, []);

  const handleItemClose = useCallback(() => {
    const cur = activeItem;
    setActiveItem(null);
    if (!cur || cur.mode !== 'new') return;
    if (isZoneComplete(progress, cur.zoneId)) {
      const gameDone = isGameComplete(progress);
      playSfx(gameDone ? 'finale' : 'complete');
      if (gameDone) {
        setProgress((prev) => (prev.finishedAt === null ? { ...prev, finishedAt: Date.now() } : prev));
      }
      setCompleteZone(cur.zoneId);
    }
  }, [activeItem, progress]);

  const handleExplore = useCallback(() => {
    const zid = completeZone;
    setCompleteZone(null);
    if (zid && view !== 'zone') {
      setActiveZone(zid);
      setZoneEntryScreen(ZONE_BY_ID[zid].screens[0].id);
      setView('zone');
      playSfx('open');
    }
  }, [completeZone, view]);

  const handleHome = useCallback(() => {
    setCompleteZone(null);
    setActiveZone(null);
    setView('hub');
    playSfx('click');
  }, []);

  const handleFinale = useCallback(() => {
    setCompleteZone(null);
    setActiveZone(null);
    setView('finale');
    playSfx('finale');
  }, []);

  const handleUseHint = useCallback(() => {
    playSfx('click');
    setProgress((prev) => ({ ...ensureStarted(prev, Date.now()), hints: prev.hints + 1 }));
  }, []);

  const handleOpenFound = useCallback(
    (itemId: string) => {
      if (!activeZone) return;
      playSfx('click');
      setActiveItem({ zoneId: activeZone, itemId, mode: 'read' });
    },
    [activeZone],
  );

  const handleMiss = useCallback(() => {
    const line = MISS_LINES[missSeq.current % MISS_LINES.length];
    missSeq.current += 1;
    playSfx('miss');
    setProgress((prev) => ({ ...prev, misses: prev.misses + 1 }));
    showToast(line);
  }, [showToast]);

  const handleEgg = useCallback(
    (text: string) => {
      playSfx('click');
      showToast(text);
    },
    [showToast],
  );

  const toggleMute = useCallback(() => {
    const next = !progress.muted;
    setMuted(next);
    setMusicMuted(next);
    setProgress((prev) => ({ ...prev, muted: next }));
    if (next) playSfx('click');
  }, [progress.muted]);

  const replay = useCallback(() => {
    clearProgress();
    setProgress((prev) => createProgress(prev.muted));
    setHasSave(false);
    setActiveZone(null);
    setActiveItem(null);
    setCompleteZone(null);
    setView('title');
    playSfx('click');
  }, []);

  // Esc закрывает верхний открытый слой
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (helpOpen) {
        setHelpOpen(false);
      } else if (archiveOpen) {
        setArchiveOpen(false);
      } else if (activeItem) {
        handleItemClose();
      } else if (completeZone) {
        handleExplore();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [helpOpen, archiveOpen, activeItem, completeZone, handleItemClose, handleExplore]);

  const zoneDef = activeZone ? ZONE_BY_ID[activeZone] : null;
  const itemDef = activeItem
    ? ZONE_BY_ID[activeItem.zoneId].items.find((i) => i.id === activeItem.itemId) ?? null
    : null;
  const completeZoneDef = completeZone ? ZONE_BY_ID[completeZone] : null;

  return (
    <div className="app" data-view={view}>
      {view === 'title' && (
        <TitleScreen
          hasSave={hasSave}
          foundTotal={totalFound(progress)}
          onStartNew={startNew}
          onContinue={continueGame}
          onHelp={() => setHelpOpen(true)}
          onArchive={() => setArchiveOpen(true)}
        />
      )}

      {view === 'intro' && <IntroSlides onDone={finishIntro} />}

      {(view === 'hub' || view === 'zone') && (
        <>
          <header className="topbar">
            <div className="topbar-left">
              {view === 'zone' ? (
                <button type="button" className="icon-btn" onClick={backToHub} aria-label="Вернуться в WLG Universe" title="Назад в квартиру">
                  <BackIcon />
                </button>
              ) : (
                <span className="brand-mark" aria-hidden="true">
                  <HeartIcon />
                </span>
              )}
              <div className="topbar-title">
                <span className="topbar-brand">WELOVEGAMES</span>
                <span className="topbar-sub">
                  {view === 'zone' && zoneDef ? zoneDef.title : 'Квартирный вопрос'}
                </span>
              </div>
            </div>
            <div className="topbar-right">
              {view === 'zone' && zoneDef && (
                <span
                  className="counter-pill counter-zone"
                  style={{ '--accent': zoneDef.accent } as CSSProperties}
                >
                  В локации: <b>{foundInZone(progress, activeZone as ZoneId)}</b>/{zoneDef.items.length}
                </span>
              )}
              <span className="counter-pill" title="Найдено предметов во всех локациях">
                <b>{totalFound(progress)}</b>/{TOTAL_ITEMS}
              </span>
              <button
                type="button"
                className="icon-btn"
                onClick={toggleMute}
                aria-label={progress.muted ? 'Включить звук' : 'Выключить звук'}
                title={progress.muted ? 'Включить звук' : 'Выключить звук'}
              >
                {progress.muted ? <SoundOffIcon /> : <SoundOnIcon />}
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setHelpOpen(true)}
                aria-label="Как играть"
                title="Как играть"
              >
                <HelpIcon />
              </button>
            </div>
          </header>

          <main className="stage-area">
            {view === 'hub' && (
              <HubView
                progress={progress}
                onEnterZone={enterZone}
                onOpenArtifact={openArtifact}
                onEgg={handleEgg}
              />
            )}
            {view === 'zone' && zoneDef && (
              <ZoneView
                key={zoneDef.id}
                zone={zoneDef}
                progress={progress}
                initialScreen={zoneEntryScreen || zoneDef.screens[0].id}
                onBack={backToHub}
                onFind={handleFind}
                onUseHint={handleUseHint}
                onOpenFound={handleOpenFound}
                onMiss={handleMiss}
                onToast={showToast}
              />
            )}
          </main>
        </>
      )}

      {view === 'finale' && (
        <FinaleView
          progress={progress}
          now={Date.now()}
          onReplay={replay}
          onOpenArchive={() => setArchiveOpen(true)}
          onToast={showToast}
        />
      )}

      {activeItem && itemDef && (
        <ItemCard zone={ZONE_BY_ID[activeItem.zoneId]} item={itemDef} mode={activeItem.mode} onClose={handleItemClose} />
      )}

      {completeZoneDef && (
        <ZoneCompleteModal
          zone={completeZoneDef}
          allDone={isGameComplete(progress)}
          onHome={handleHome}
          onExplore={handleExplore}
          onFinale={handleFinale}
        />
      )}

      {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
      {archiveOpen && <ArchiveModal onClose={() => setArchiveOpen(false)} />}

      <Toast toast={toast} onDone={handleToastDone} />
    </div>
  );
}
