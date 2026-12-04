import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BiographyModal } from './components/BiographyModal';
import { MapOverlayHUD } from './components/MapOverlayHUD';
import { PoemModal } from './components/PoemModal';
import { PoetActionMenu } from './components/PoetActionMenu';
import {
  DEFAULT_DYNASTY_ID,
  DynastyId,
  OVERVIEW_PRIORITY_IDS,
  POETS,
  Poem,
  Poet,
  filterPoetsByDynasty,
  getDynastyCounts,
  getDynastyMeta,
} from './data/poetryData';
import { CartoonChinaScene, ProjectedLabel } from './three/CartoonChinaScene';
import { THEME } from './three/theme';
import {
  declutterOverviewLabels,
  resolveScreenLabelCollisions,
} from './utils/mapGeometry';

interface MenuAnchor {
  poet: Poet;
  x: number;
  y: number;
}

const POET_BY_ID = new Map(POETS.map((p) => [p.id, p]));

function getCardShortDynasty(poet: Poet): string {
  switch (poet.dynastyId) {
    case 'xianqin_han':
      return poet.dynasty.includes('汉') ? '汉' : '楚';
    case 'weijin':
      return '魏晋';
    case 'chutang_shengtang':
    case 'zhongwantang':
      return '唐';
    case 'wudai':
      return '五代';
    case 'beisong':
    case 'nansong':
      return '宋';
    case 'yuan':
      return '元';
    case 'mingqing':
      return poet.dynasty.includes('明') ? '明' : '清';
    default:
      return getDynastyMeta(poet.dynastyId).shortLabel;
  }
}

export default function App() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CartoonChinaScene | null>(null);

  const poetButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const poemButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const latestPoetScreenPos = useRef<Record<string, { x: number; y: number }>>({});

  const [activeDynasty, setActiveDynasty] = useState<DynastyId>(DEFAULT_DYNASTY_ID);
  const [menuAnchor, setMenuAnchor] = useState<MenuAnchor | null>(null);
  const [bioPoet, setBioPoet] = useState<Poet | null>(null);
  const [activeWorksPoet, setActiveWorksPoet] = useState<Poet | null>(null);
  const [selectedPoem, setSelectedPoem] = useState<{ poet: Poet; poem: Poem } | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [stageDims, setStageDims] = useState({ width: 420, height: 900 });

  const filteredPoets = useMemo(
    () => filterPoetsByDynasty(POETS, activeDynasty),
    [activeDynasty],
  );
  const dynastyCounts = useMemo(() => getDynastyCounts(POETS), []);

  const activeWorksPoetRef = useRef<Poet | null>(null);
  activeWorksPoetRef.current = activeWorksPoet;
  const selectedPoetIdRef = useRef<string | null>(null);
  selectedPoetIdRef.current = menuAnchor?.poet.id ?? bioPoet?.id ?? null;
  const filteredPoetsRef = useRef<Poet[]>(filteredPoets);
  filteredPoetsRef.current = filteredPoets;
  const activeDynastyRef = useRef<DynastyId>(activeDynasty);
  activeDynastyRef.current = activeDynasty;

  const openPoetMenu = useCallback((poet: Poet) => {
    setBioPoet(null);
    setSelectedPoem(null);
    setActiveWorksPoet(null);
    sceneRef.current?.clearRoutes(false);
    sceneRef.current?.setSelectedPoet(poet.id);
    const w = stageRef.current?.clientWidth ?? 420;
    const h = stageRef.current?.clientHeight ?? 900;
    setMenuAnchor({ poet, x: w / 2, y: h * 0.5 });
  }, []);

  const handleSelectDynasty = useCallback((dynastyId: DynastyId) => {
    setActiveDynasty(dynastyId);
    setMenuAnchor(null);
    setBioPoet(null);
    setSelectedPoem(null);
    setActiveWorksPoet(null);
    sceneRef.current?.setDynastyFilter(dynastyId);
  }, []);

  const handleSelectPoem = useCallback((poem: Poem) => {
    const owner =
      activeWorksPoetRef.current ??
      POETS.find((p) => p.poems.some((item) => item.id === poem.id)) ??
      POETS[0];
    setMenuAnchor(null);
    setBioPoet(null);
    sceneRef.current?.focusPoem(poem);
    setSelectedPoem({ poet: owner, poem });
  }, []);

  const handleShowWorks = useCallback((poet: Poet) => {
    setMenuAnchor(null);
    setBioPoet(null);
    setSelectedPoem(null);
    setActiveWorksPoet(poet);
    sceneRef.current?.showPoetWorks(poet);
  }, []);

  const handleClearWorks = useCallback(() => {
    setActiveWorksPoet(null);
    setSelectedPoem(null);
    setMenuAnchor(null);
    sceneRef.current?.clearRoutes(true);
    sceneRef.current?.setDynastyFilter(activeDynastyRef.current);
  }, []);

  const handleResetView = useCallback(() => {
    setMenuAnchor(null);
    if (!activeWorksPoetRef.current) {
      sceneRef.current?.setDynastyFilter(activeDynastyRef.current);
    } else {
      sceneRef.current?.resetCamera();
    }
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    const stage = stageRef.current;
    if (!mount || !stage) return;

    const updateDims = () => {
      if (stageRef.current) {
        setStageDims({
          width: stageRef.current.clientWidth,
          height: stageRef.current.clientHeight,
        });
      }
    };
    updateDims();

    let instance: CartoonChinaScene | null = null;
    try {
      instance = new CartoonChinaScene(
        mount,
        POETS,
        {
        onSelectPoet: (poet) => {
          openPoetMenu(poet);
        },
        onSelectPoem: (poem) => {
          handleSelectPoem(poem);
        },
        onBackgroundClick: () => {
          setMenuAnchor(null);
          setBioPoet(null);
          setSelectedPoem(null);
          setActiveWorksPoet(null);
          sceneRef.current?.clearRoutes(true);
          sceneRef.current?.handleBlankClickCamera();
        },
        onProjectUpdate: (poetProj, poemProj, cameraDistance) => {
          const worksOwner = activeWorksPoetRef.current;
          const activePoemIds = new Set(Object.keys(poemProj));
          const currentFiltered = filteredPoetsRef.current;
          const isOverviewDense =
            !worksOwner && currentFiltered.length > 18 && cameraDistance > 30;
          const compactCards = currentFiltered.length > 8;
          const cardW = compactCards ? 33 : 42;

          const stageW = stageRef.current?.clientWidth ?? 420;
          const stageH = stageRef.current?.clientHeight ?? 900;
          const bounds = {
            minX: 22,
            maxX: Math.max(stageW - 22, 60),
            minY: 86,
            maxY: Math.max(stageH - 150, 220),
          };

          const overviewModes = isOverviewDense
            ? declutterOverviewLabels(
                Object.values(poetProj).map((item) => {
                  const poet = POET_BY_ID.get(item.id);
                  const isPinned = selectedPoetIdRef.current === item.id;
                  const priority = isPinned
                    ? 100
                    : OVERVIEW_PRIORITY_IDS.has(item.id)
                      ? 20 + (poet?.poems.length ?? 0)
                      : poet?.poems.length ?? 1;
                  return {
                    id: item.id,
                    x: item.x,
                    y: item.y,
                    visible: item.visible,
                    priority,
                    pinned: isPinned,
                  };
                }),
                cardW,
                70,
              )
            : null;

          const poetSizeMap = new Map(
            POETS.map((p) => [
              p.id,
              {
                w: cardW,
                h: p.name.length >= 3 ? (compactCards ? 84 : 96) : compactCards ? 70 : 82,
              },
            ]),
          );
          const poemSizeMap = new Map(
            (worksOwner?.poems ?? []).map((p) => {
              const charLen = p.title.length + 2;
              return [
                p.id,
                {
                  w: 30,
                  h: charLen * 11.5 + 20,
                },
              ];
            }),
          );

          const toInput = (item: ProjectedLabel, isPoem: boolean) => {
            const pSize = poetSizeMap.get(item.id);
            const mSize = poemSizeMap.get(item.id);
            const isPinned =
              (!isPoem && selectedPoetIdRef.current === item.id) ||
              (!isPoem && worksOwner?.id === item.id);
            return {
              id: item.id,
              x: item.x,
              y: item.y,
              visible: item.visible,
              widthHint: isPoem ? mSize?.w ?? 36 : pSize?.w ?? cardW,
              heightHint: isPoem ? mSize?.h ?? 96 : pSize?.h ?? 80,
              pinned: isPinned,
            };
          };

          const priorityItems = worksOwner
            ? [
                ...(poetProj[worksOwner.id] ? [toInput(poetProj[worksOwner.id], false)] : []),
                ...Object.values(poemProj).map((i) => toInput(i, true)),
              ]
            : Object.values(poetProj)
                .filter((item) => !overviewModes || overviewModes.get(item.id) === 'card')
                .map((i) => toInput(i, false));

          const resolved = resolveScreenLabelCollisions(priorityItems, cardW, 80, bounds);

          Object.values(poetProj).forEach((item) => {
            const el = poetButtonRefs.current[item.id];
            if (!el) return;

            const hiddenByWorks = Boolean(
              worksOwner && worksOwner.id !== item.id && activePoemIds.size > 0,
            );
            if (!item.visible || hiddenByWorks) {
              el.style.opacity = '0';
              el.style.pointerEvents = 'none';
              return;
            }

            const mode = overviewModes ? overviewModes.get(item.id) ?? 'card' : 'card';
            if (mode === 'hidden') {
              el.style.opacity = '0';
              el.style.pointerEvents = 'none';
              return;
            }

            if (el.dataset.mode !== mode) {
              el.dataset.mode = mode;
            }

            if (mode === 'dot') {
              latestPoetScreenPos.current[item.id] = { x: item.x, y: item.y };
              el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
              el.style.opacity = '0.92';
              el.style.pointerEvents = 'auto';
              return;
            }

            const adj = resolved.get(item.id) ?? item;
            latestPoetScreenPos.current[item.id] = { x: adj.x, y: adj.y };
            const show = adj.visible;
            el.style.transform = `translate3d(${adj.x.toFixed(1)}px, ${adj.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
            el.style.opacity = show ? '1' : '0';
            el.style.pointerEvents = show ? 'auto' : 'none';
          });

          Object.values(poemProj).forEach((item) => {
            const adj = resolved.get(item.id) ?? item;
            const el = poemButtonRefs.current[item.id];
            if (el) {
              const t = item.progress;
              const popScale = !item.visible
                ? 0.5
                : t < 0.65
                  ? 0.62 + (t / 0.65) * 0.46
                  : 1.08 - ((t - 0.65) / 0.35) * 0.08;
              el.style.transform = `translate3d(${adj.x.toFixed(1)}px, ${adj.y.toFixed(1)}px, 0) translate(-50%, -100%) scale(${popScale.toFixed(3)})`;
              el.style.opacity = adj.visible ? '1' : '0';
              el.style.pointerEvents = adj.visible ? 'auto' : 'none';
            }
          });
        },
      }, 'high', activeDynastyRef.current);
      sceneRef.current = instance;
    } catch {
      setWebglError('当前浏览器环境暂不支持 3D WebGL 渲染，请刷新或启用硬件加速后重试。');
    }

    const canvas = mount.querySelector('canvas');
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D 地图渲染上下文已暂停，请刷新页面恢复。');
    };
    const onContextRestored = () => {
      setWebglError(null);
      instance?.resize();
    };
    canvas?.addEventListener('webglcontextlost', onContextLost);
    canvas?.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObs = new ResizeObserver(() => {
      updateDims();
      instance?.resize();
    });
    resizeObs.observe(stage);

    return () => {
      resizeObs.disconnect();
      canvas?.removeEventListener('webglcontextlost', onContextLost);
      canvas?.removeEventListener('webglcontextrestored', onContextRestored);
      instance?.dispose();
      sceneRef.current = null;
    };
  }, [handleSelectPoem, openPoetMenu]);

  const useCompactNameplate = filteredPoets.length > 8;

  return (
    <main className="w-full h-full bg-[#199ad6] flex items-center justify-center overflow-hidden">
      {/* 1080 * 2330 Portrait Stage */}
      <div
        ref={stageRef}
        data-testid="poetry-map-stage"
        data-resolution="1080x2330"
        data-dynasty={activeDynasty}
        className="relative h-full w-full max-w-[calc(100dvh*1080/2330)] aspect-[1080/2330] max-h-dvh bg-[#26a8e5] overflow-hidden shadow-[0_24px_75px_rgba(8,52,96,0.34)] md:border md:border-white/25"
      >
        {/* Isolated Three.js Canvas Mount */}
        <div
          ref={canvasMountRef}
          data-testid="three-canvas-mount"
          className="absolute inset-0 w-full h-full"
        />

        {webglError && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-6 bg-[#f6f0e1]">
            <div className="max-w-xs text-center space-y-2">
              <p className="font-poetry text-lg font-bold text-[#1d2a24]">
                51古诗词 · 诗词山河
              </p>
              <p className="text-xs text-[#54665d] leading-relaxed">{webglError}</p>
            </div>
          </div>
        )}

        {/* Semantic Floating Labels Layer */}
        <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
          {filteredPoets.map((poet) => {
            const isSelected =
              menuAnchor?.poet.id === poet.id ||
              activeWorksPoet?.id === poet.id ||
              bioPoet?.id === poet.id;
            const dynastyMeta = getDynastyMeta(poet.dynastyId);
            const borderHex = dynastyMeta.accentHex;
            const dynastyShort = getCardShortDynasty(poet);

            return (
              <button
                key={poet.id}
                ref={(el) => {
                  poetButtonRefs.current[poet.id] = el;
                }}
                type="button"
                data-mode="card"
                data-testid={`poet-label-${poet.id}`}
                title={`${poet.name}（${poet.dynasty} · ${poet.birthplaceName}）`}
                aria-label={`${poet.name}（${poet.dynasty} · 出生地：${poet.birthplaceName}）`}
                onClick={(e) => {
                  e.stopPropagation();
                  openPoetMenu(poet);
                }}
                style={{
                  opacity: 0,
                  borderColor: borderHex,
                  backgroundColor: isSelected ? borderHex : THEME.ui.paperBg,
                  color: isSelected ? '#FFFFFF' : '#242E2A',
                }}
                className={`group absolute top-0 left-0 data-[mode=dot]:w-3.5 data-[mode=dot]:h-3.5 data-[mode=dot]:p-0 data-[mode=dot]:rounded-full data-[mode=dot]:border-white data-[mode=dot]:shadow-[0_2px_6px_rgba(12,38,62,0.45)] ${
                  useCompactNameplate ? 'w-[31px] px-0.5 pt-1 pb-0.5 rounded-xl' : 'w-[38px] px-1 pt-1.5 pb-1 rounded-2xl'
                } border-2 shadow-[0_8px_18px_rgba(16,44,68,0.24)] transition-colors duration-150 cursor-pointer flex flex-col items-center justify-center select-none`}
              >
                {/* Compact Dot Inner Core when in overview LOD dot mode */}
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: borderHex }}
                  className="hidden group-data-[mode=dot]:block w-2 h-2 rounded-full"
                />

                {/* Top Dynasty Accent Bar */}
                <span
                  className="group-data-[mode=dot]:hidden w-3 h-1 rounded-full mb-0.5 shrink-0"
                  style={{ backgroundColor: isSelected ? '#FFFFFF' : borderHex }}
                  aria-hidden="true"
                />

                {/* Vertical Poet Name Characters */}
                <span
                  className={`group-data-[mode=dot]:hidden font-poetry flex flex-col items-center font-bold leading-[1.12] tracking-normal ${
                    useCompactNameplate ? 'text-[10.5px]' : 'text-[12px]'
                  }`}
                >
                  {poet.name.split('').map((ch, idx) => (
                    <span key={idx}>{ch}</span>
                  ))}
                </span>

                {/* Bottom Dynasty Character */}
                <span
                  className="group-data-[mode=dot]:hidden mt-0.5 text-[9px] font-semibold leading-none"
                  style={{ color: isSelected ? '#FFF6E6' : borderHex }}
                >
                  {dynastyShort}
                </span>

                {/* Downward Pointer Triangle */}
                <span
                  aria-hidden="true"
                  style={{
                    borderColor: borderHex,
                    backgroundColor: isSelected ? borderHex : THEME.ui.paperBg,
                  }}
                  className="group-data-[mode=dot]:hidden w-2 h-2 rotate-45 -mb-[5px] mt-0.5 border-r-2 border-b-2 shrink-0"
                />
              </button>
            );
          })}

          {activeWorksPoet?.poems.map((poem) => {
            const isPoemOpen = selectedPoem?.poem.id === poem.id;
            const borderColor = THEME.ui.workLineRed;
            return (
              <button
                key={poem.id}
                ref={(el) => {
                  poemButtonRefs.current[poem.id] = el;
                }}
                type="button"
                data-testid={`poem-label-${poem.id}`}
                aria-label={`《${poem.title}》（作于${poem.locationName}）`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectPoem(poem);
                }}
                style={{
                  opacity: 0,
                  borderColor,
                  backgroundColor: isPoemOpen ? borderColor : THEME.ui.paperBg,
                  color: isPoemOpen ? '#FFFFFF' : '#22302A',
                }}
                className="absolute top-0 left-0 px-1.5 pt-1.5 pb-1 rounded-2xl border-2 shadow-[0_8px_20px_rgba(12,38,62,0.28)] transition-colors duration-150 cursor-pointer flex flex-col items-center select-none"
              >
                {/* Top Bright-Red Seal Accent Bar */}
                <span
                  className="w-3 h-1 rounded-full mb-1 shrink-0"
                  style={{ backgroundColor: isPoemOpen ? '#FFFFFF' : borderColor }}
                  aria-hidden="true"
                />

                {/* Vertical Poem Title */}
                <span className="font-poetry [writing-mode:vertical-rl] whitespace-nowrap text-[11px] font-bold leading-[1.12] tracking-normal text-center">
                  《{poem.title}》
                </span>

                {/* Downward Pointer Triangle */}
                <span
                  aria-hidden="true"
                  style={{
                    borderColor,
                    backgroundColor: isPoemOpen ? borderColor : THEME.ui.paperBg,
                  }}
                  className="w-2.5 h-2.5 rotate-45 -mb-[7px] mt-0.5 border-r-2 border-b-2 shrink-0"
                />
              </button>
            );
          })}
        </div>

        {/* Floating Author Action Popover (简介 / 作品) */}
        {menuAnchor && (
          <PoetActionMenu
            poet={menuAnchor.poet}
            anchorX={menuAnchor.x}
            anchorY={menuAnchor.y}
            containerWidth={stageDims.width}
            containerHeight={stageDims.height}
            onOpenBio={() => {
              setBioPoet(menuAnchor.poet);
              setMenuAnchor(null);
            }}
            onShowWorks={() => handleShowWorks(menuAnchor.poet)}
            onClose={() => setMenuAnchor(null)}
          />
        )}

        {/* Top Header & Collapsible Chronological Dynasty Timeline Dock */}
        <MapOverlayHUD
          poets={filteredPoets}
          activeDynasty={activeDynasty}
          dynastyCounts={dynastyCounts}
          activeWorksPoet={activeWorksPoet}
          selectedPoet={menuAnchor?.poet ?? bioPoet}
          dockCollapsed={dockCollapsed}
          onSelectDynasty={handleSelectDynasty}
          onToggleDock={() => setDockCollapsed((v) => !v)}
          onResetView={handleResetView}
          onClearWorks={handleClearWorks}
          onSelectPoet={openPoetMenu}
        />

        {/* Poet Biography Modal */}
        {bioPoet && (
          <BiographyModal
            poet={bioPoet}
            onClose={() => setBioPoet(null)}
            onShowWorks={() => handleShowWorks(bioPoet)}
          />
        )}

        {/* Poem Verses Modal */}
        {selectedPoem && (
          <PoemModal
            poet={selectedPoem.poet}
            poem={selectedPoem.poem}
            onClose={() => {
              const owner = selectedPoem.poet;
              setSelectedPoem(null);
              sceneRef.current?.zoomOutToWorks(owner);
            }}
          />
        )}
      </div>
    </main>
  );
}
