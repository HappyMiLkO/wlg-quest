import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ArchiveModal } from './components/ArchiveModal';
import { FinaleView, type SubmitState } from './components/FinaleView';
import { HelpModal } from './components/HelpModal';
import { HubView } from './components/HubView';
import { BackIcon, HeartIcon, HelpIcon, SoundOffIcon, SoundOnIcon, TrophyIcon } from './components/Icons';
import { IntroSlides } from './components/IntroSlides';
import { ItemCard } from './components/ItemCard';
import { LeaderboardModal } from './components/LeaderboardModal';
import { NicknameModal } from './components/NicknameModal';
import { TitleScreen } from './components/TitleScreen';
import { Toast, type ToastData } from './components/Toast';
import { ZoneCompleteModal } from './components/ZoneCompleteModal';
import { ZoneView } from './components/ZoneView';
import { HUB_IMAGE, HUB_MUSIC, MISS_LINES, TITLE_MUSIC, TOTAL_ITEMS, ZONES } from './game/data';
import { submitScore } from './game/leaderboard';
import {
  ZONE_BY_ID,
  buildLeaderboardEntry,
  createProgress,
  ensureStarted,
  firstUnfinishedScreen,
  foundInZone,
  isGameComplete,
  isValidNickname,
  isZoneComplete,
  totalFound,
} from './game/logic';
import { playMusic, setMusicMuted } from './game/music';
import { playSfx, setAmbience, setMuted } from './game/sfx';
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
  return { progress: createProgress(false, ''), hasSave: false };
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
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [nickEditOpen, setNickEditOpen] = useState(false);
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const [ownEntryId, setOwnEntryId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);

  const toastSeq = useRef(0);
  const missSeq = useRef(0);
  const preloadedRef = useRef(false);
  const submitGuard = useRef(false);

  const needNick = !isValidNickname(progress.nickname);

  // Сохранение и звук
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    setMuted(progress.muted);
    setMusicMuted(progress.muted);
  }, [progress.muted]);

  // Фоновая музыка: у титула своя оригинальная тема, у хаба и каждой локации — своя
  useEffect(() => {
    if (view === 'title' || view === 'intro') {
      playMusic(TITLE_MUSIC);
    } else if (view === 'hub' || view === 'finale') {
      playMusic(HUB_MUSIC);
    } else if (view === 'zone' && activeZone) {
      playMusic(ZONE_BY_ID[activeZone].music);
    } else {
      playMusic(null);
    }
  }, [view, activeZone]);

  // Эмбиент хаба (в локации подложку комнаты включает ZoneView)
  useEffect(() => {
    if (view === 'zone') return;
    setAmbience(view === 'hub' ? 'hum' : null);
  }, [view]);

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
    submitGuard.current = false;
    setSubmitState('idle');
    setOwnEntryId(null);
    setLeaderboardOpen(false);
    setNickEditOpen(false);
    setProgress((prev) => createProgress(prev.muted, prev.nickname));
    setHasSave(false);
    setActiveZone(null);
    setCompleteZone(null);
    setActiveItem(null);
    setView('intro');
    playSfx('open');
  }, []);

  const continueGame = useCallback(() => {
    setView('hub');
    playSfx('click');
  }, []);

  const finishIntro = useCallback(() => {
    setProgress((prev) => ({ ...ensureStarted(prev, Date.now()), introSeen: true }));
    setView('hub');
    playSfx('open');
    showToast('Нажми на светящуюся реликвию на столе или выбери локацию ниже — она откроет портал в воспоминание.');
  }, [showToast]);

  const enterZone = useCallback(
    (zoneId: ZoneId) => {
      setCompleteZone(null);
      setActiveZone(zoneId);
      setZoneEntryScreen(firstUnfinishedScreen(progress, zoneId));
      setView('zone');
      playSfx('zone');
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
    playSfx('hint');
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
      playSfx('egg');
      showToast(text);
    },
    [showToast],
  );

  const toggleMute = useCallback(() => {
    const next = !progress.muted;
    if (next) playSfx('click');
    setMuted(next);
    setMusicMuted(next);
    setProgress((prev) => ({ ...prev, muted: next }));
  }, [progress.muted]);

  const replay = useCallback(() => {
    clearProgress();
    submitGuard.current = false;
    setSubmitState('idle');
    setOwnEntryId(null);
    setLeaderboardOpen(false);
    setNickEditOpen(false);
    setProgress((prev) => createProgress(prev.muted, prev.nickname));
    setHasSave(false);
    setActiveZone(null);
    setActiveItem(null);
    setCompleteZone(null);
    setView('title');
    playSfx('click');
  }, []);

  const saveNickname = useCallback(
    (nickname: string) => {
      setProgress((prev) => ({ ...prev, nickname }));
      setNickEditOpen(false);
      playSfx('nickname');
      showToast(needNick ? `Добро пожаловать в WLG Universe, ${nickname}!` : `Ник изменён: ${nickname}`);
    },
    [needNick, showToast],
  );

  const openLeaderboard = useCallback(() => {
    setLeaderboardOpen(true);
    playSfx('open');
  }, []);

  const openHelp = useCallback(() => {
    setHelpOpen(true);
    playSfx('click');
  }, []);

  const openArchive = useCallback(() => {
    setArchiveOpen(true);
    playSfx('open');
  }, []);

  // После финала один раз отправляем результат в таблицу лидеров
  useEffect(() => {
    if (view !== 'finale') return;
    if (!isGameComplete(progress) || progress.finishedAt === null) return;
    if (progress.submittedAt !== null || !isValidNickname(progress.nickname)) return;
    if (submitGuard.current) return;
    const entry = buildLeaderboardEntry(progress, Date.now());
    if (!entry) return;
    submitGuard.current = true;
    setSubmitState('sending');
    submitScore(entry)
      .then((res) => {
        setSubmitState(res.source === 'server' ? (res.keptBetter ? 'kept' : 'server') : 'local');
        setOwnEntryId(res.entry.id);
        setProgress((prev) => (prev.submittedAt === null ? { ...prev, submittedAt: Date.now() } : prev));
        playSfx('submit');
        showToast(
          res.source === 'server'
            ? res.keptBetter
              ? 'В общей таблице уже был твой результат получше — он и остался.'
              : 'Результат ушёл в общую таблицу лидеров!'
            : 'Сервер недоступен — результат сохранён в локальной таблице этого браузера.',
        );
      })
      .catch(() => {
        submitGuard.current = false;
        setSubmitState('idle');
      });
  }, [view, progress, showToast]);

  // Esc закрывает верхний открытый слой
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (needNick) return;
      if (leaderboardOpen) {
        setLeaderboardOpen(false);
      } else if (nickEditOpen) {
        setNickEditOpen(false);
      } else if (helpOpen) {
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
  }, [needNick, leaderboardOpen, nickEditOpen, helpOpen, archiveOpen, activeItem, completeZone, handleItemClose, handleExplore]);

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
          nickname={isValidNickname(progress.nickname) ? progress.nickname : ''}
          onStartNew={startNew}
          onContinue={continueGame}
          onHelp={openHelp}
          onArchive={openArchive}
          onLeaderboard={openLeaderboard}
          onChangeNick={() => {
            setNickEditOpen(true);
            playSfx('click');
          }}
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
                onClick={openLeaderboard}
                aria-label="Таблица лидеров"
                title="Таблица лидеров"
              >
                <TrophyIcon />
              </button>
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
                onClick={openHelp}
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
          submitState={submitState}
          onReplay={replay}
          onOpenArchive={openArchive}
          onOpenLeaderboard={openLeaderboard}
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
      {leaderboardOpen && !needNick && (
        <LeaderboardModal
          onClose={() => setLeaderboardOpen(false)}
          nickname={progress.nickname}
          ownId={ownEntryId}
        />
      )}
      {!needNick && nickEditOpen && (
        <NicknameModal
          initial={progress.nickname}
          required={false}
          onSave={saveNickname}
          onClose={() => setNickEditOpen(false)}
        />
      )}
      {needNick && <NicknameModal initial={progress.nickname} required onSave={saveNickname} />}

      <Toast toast={toast} onDone={handleToastDone} />
    </div>
  );
}
