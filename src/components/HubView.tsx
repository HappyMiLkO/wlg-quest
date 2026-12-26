import type { CSSProperties } from 'react';
import { HUB_EGGS, HUB_IMAGE, ZONES } from '../game/data';
import { completedZones, foundInZone, isZoneComplete, totalFound } from '../game/logic';
import type { Progress, ZoneId } from '../game/types';
import { useStageSize } from '../hooks/useStageSize';
import { ArtifactIcon } from './ArtifactIcon';
import { CheckIcon } from './Icons';
import { Scene, type Hotspot } from './Scene';

interface HubViewProps {
  progress: Progress;
  onEnterZone: (zoneId: ZoneId) => void;
  onOpenArtifact: (zoneId: ZoneId) => void;
  onEgg: (text: string) => void;
}

export function HubView({ progress, onEnterZone, onOpenArtifact, onEgg }: HubViewProps) {
  const { wrapRef, size } = useStageSize();
  const doneCount = completedZones(progress).length;
  const compact = size.w > 0 && size.w < 900;

  const eggs: Hotspot[] = HUB_EGGS.map((egg) => ({
    key: `egg-${egg.id}`,
    rect: egg.rect,
    label: 'Пасхалка',
    onSelect: () => onEgg(egg.text),
  }));

  return (
    <>
      <div className="stage-fit" ref={wrapRef}>
        <div
          className={`stage is-hub ${compact ? 'is-compact' : ''}`}
          style={
            {
              width: size.w || undefined,
              height: size.h || undefined,
              '--u': size.w / 100,
            } as CSSProperties
          }
        >
          <Scene
            image={HUB_IMAGE}
            alt="Рабочее место WLG Universe: три монитора с игрой, чатом и событиями, клавиатура, красная кружка с сердцем, геймпад, смартфон, блокнот и порталы в шесть воспоминаний"
            hotspots={eggs}
          />
          {ZONES.map((zone) => {
            const done = isZoneComplete(progress, zone.id);
            const found = foundInZone(progress, zone.id);
            return (
              <button
                key={zone.id}
                type="button"
                className={`portal ${done ? 'is-done' : ''}`}
                style={
                  {
                    left: `${zone.portal.x}%`,
                    top: `${zone.portal.y}%`,
                    width: `${zone.portal.w}%`,
                    height: `${zone.portal.h}%`,
                    '--accent': zone.accent,
                  } as CSSProperties
                }
                onClick={() => (done ? onOpenArtifact(zone.id) : onEnterZone(zone.id))}
                title={zone.memory}
                aria-label={
                  done
                    ? `${zone.title} — локация пройдена, открыть итоги`
                    : `${zone.title} — войти в локацию, найдено ${found} из ${zone.items.length}`
                }
              >
                <span className="portal-glow" aria-hidden="true" />
                {done && (
                  <span className="portal-check" aria-hidden="true">
                    <CheckIcon />
                  </span>
                )}
                <span className="portal-label">
                  <b>{zone.number}</b>
                  <span className="portal-title">{zone.shortTitle}</span>
                  <span className="portal-progress">
                    {done ? '✓' : `${found}/${zone.items.length}`}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="under-stage hub-museum" style={{ maxWidth: size.w || undefined }}>
        <div className="museum-head">
          <span className="museum-title">Музей WLG</span>
          <span className="museum-sub">
            {doneCount === 0
              ? 'Нажми на светящуюся реликвию на столе или выбери локацию ниже'
              : `Возвращено реликвий: ${doneCount} из ${ZONES.length} · всего найдено ${totalFound(progress)} предметов`}
          </span>
        </div>
        <div className="museum-row">
          {ZONES.map((zone) => {
            const done = isZoneComplete(progress, zone.id);
            return (
              <button
                key={zone.id}
                type="button"
                className={`museum-slot ${done ? 'is-open' : ''}`}
                style={{ '--accent': zone.accent } as CSSProperties}
                onClick={() => (done ? onOpenArtifact(zone.id) : onEnterZone(zone.id))}
                title={done ? 'Открыть итоги локации и архивные кадры' : `Войти в локацию «${zone.title}» · ${zone.date}`}
              >
                <span className="museum-icon">{done ? <ArtifactIcon zone={zone.id} /> : zone.number}</span>
                <span className="museum-text">
                  <b>{done ? zone.complete.reward : zone.title}</b>
                  <small>
                    {done
                      ? 'Пройдено · итоги и архив'
                      : `Войти · найдено ${foundInZone(progress, zone.id)}/${zone.items.length}`}
                  </small>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
