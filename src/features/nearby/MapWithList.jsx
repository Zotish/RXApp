/* Nearby's map view: the map fills the screen and the hospital list lies in a panel over it.
   Pulling the panel up shows half of it, then all of it, then scrolls on through the list, as phone maps do.
   It is one ordinary scroller with three stops (.mapstage in veda.css), so the phone itself moves it smoothly.
   The map is inside the scroller but stays put, because iPhones cannot scroll a layer that lets touches through. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigationType } from 'react-router-dom';
import { useLang } from '../../i18n/LanguageContext';
import Icon from '../../ui/Icon';
import HospitalMap from './HospitalMap';
import { showArea, zoomBy } from './showArea.js';

let leftAt = 0; // where the panel was, for coming back from a hospital's page

/** `head` stays in sight at the top of the panel; `children` is the list under it. */
export default function MapWithList({ center, radiusKm, zoom, places, you, accuracy, onPick, onPickSeveral, head, children }) {
  const { t } = useLang();
  const [map, setMap] = useState(null);
  const [raised, setRaised] = useState(false);
  const [peek, setPeek] = useState(0); // how much of the panel shows at rest, once it is measured
  const comingBack = useNavigationType() === 'POP';
  const stage = useRef(null);
  const headRef = useRef(null);
  const listRef = useRef(null);
  const dragged = useRef(false);

  // --full: the space for the map. --peek: how much of the panel shows at rest, its head and the nearest hospital.
  useLayoutEffect(() => {
    const el = stage.current;
    const measure = () => {
      const first = listRef.current.querySelector('.listrow') || listRef.current.firstElementChild;
      const showing = Math.round(Math.min(headRef.current.offsetHeight + (first?.offsetHeight || 0) + 8, el.clientHeight / 2));
      el.style.setProperty('--full', `${el.clientHeight}px`);
      el.style.setProperty('--peek', `${showing}px`);
      setPeek(showing); // the map centres on what shows above the panel, so it is told when that changes
    };
    measure();
    const watcher = new ResizeObserver(measure);
    [stage, headRef, listRef].forEach((ref) => watcher.observe(ref.current));
    return () => watcher.disconnect();
  }, []);

  useLayoutEffect(() => { if (comingBack) stage.current.scrollTop = leftAt; }, [comingBack]);
  useEffect(() => {
    const el = stage.current;
    const onScroll = () => { leftAt = el.scrollTop; setRaised(el.scrollTop > 8); };
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  const stops = () => {
    const height = stage.current.clientHeight;
    const peek = parseFloat(stage.current.style.getPropertyValue('--peek'));
    return [0, height / 2 - peek, height - peek];
  };
  const moveTo = (top) => stage.current.scrollTo({
    top, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
  const lower = () => { if (stage.current.scrollTop > 0) moveTo(0); };
  // The buttons zoom around the middle of the map that shows above the panel, wherever the panel stands.
  const step = (steps) => zoomBy(map, steps, headRef.current.getBoundingClientRect().top - stage.current.getBoundingClientRect().top);
  const toggle = () => {
    if (dragged.current) { dragged.current = false; return; }
    const at = stage.current.scrollTop;
    moveTo(stops().find((stop) => stop > at + 8) ?? 0);
  };

  // Fingers and trackpads scroll the panel by themselves; a mouse drags it by its head.
  const onMouseDown = (e) => {
    if (e.button !== 0 || e.target.closest('.inline-link, .filter')) return;
    const el = stage.current;
    const [from, startY] = [el.scrollTop, e.clientY];
    dragged.current = false;
    const move = (m) => {
      if (Math.abs(m.clientY - startY) > 4) dragged.current = true;
      if (!dragged.current) return;
      el.style.scrollSnapType = 'none';
      el.scrollTop = from + startY - m.clientY;
    };
    const drop = () => {
      window.removeEventListener('mousemove', move);
      if (!dragged.current) return;
      const at = el.scrollTop;
      const [, , top] = stops();
      if (at < top) moveTo(stops().reduce((best, stop) => (Math.abs(stop - at) < Math.abs(best - at) ? stop : best)));
      setTimeout(() => { el.style.scrollSnapType = ''; }, 450); // after the smooth move, or the stop would jump
      setTimeout(() => { dragged.current = false; }); // a click follows this only when it ends on the handle
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', drop, { once: true });
  };

  return (
    <div className="mapstage" ref={stage}>
      <HospitalMap
        full center={center} radiusKm={radiusKm} zoom={zoom} places={places} you={you} accuracy={accuracy} covered={peek}
        onPick={onPick} onPickSeveral={onPickSeveral} onReady={setMap} onTouched={lower}
      />
      <div className="mapgap">
        <i className="maphalf" />
        {map && (
          <div className="mapbuttons">
            <div>
              <button type="button" aria-label={t('Zoom in')} onClick={() => step(1)}><Icon name="plus" size={20} /></button>
              <button type="button" aria-label={t('Zoom out')} onClick={() => step(-1)}><Icon name="minus" size={20} /></button>
            </div>
            <button type="button" aria-label={t('Centre the map')} title={t('Centre the map')} onClick={() => showArea(map, { center, radiusKm, zoom, animate: true })}>
              <Icon name="locate" size={21} />
            </button>
          </div>
        )}
      </div>
      <section className="mapsheet" aria-label={t('Hospital list')}>
        <div className="mapsheet-head" ref={headRef} onMouseDown={onMouseDown}>
          <button type="button" className="mapsheet-handle" aria-label={t('Hospital list')} aria-expanded={raised} onClick={toggle} />
          {head}
        </div>
        <div ref={listRef}>{children}</div>
      </section>
    </div>
  );
}
