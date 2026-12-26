import { t, label as localize, getLanguage, languageCodes, LANGUAGES, setLanguage } from './i18n';
import { GAME_UPDATE_EVENT, gameUpdateAvailable, openGameUpdate } from "./gameUpdate";
import { MENU_THEME_CSS } from './menuTheme';
import {updateMenuPngFocus} from './menuPngFocus';
// Game-owned menus and campaign screens. The live DOM remains the semantic
// input/accessibility owner; GameFlowSurface can mirror its known geometry into
// the pre-CRT render path without turning the menu into canvas hit regions.

import { menuHint, rewardSlot } from "./menuPresentation";
import { COLOURED_GEMS, type ColouredGemColour } from './colouredGems';
import menuLayoutStyle from "./game-menu-layout.css?inline";
import type * as THREE from "three";
import type { ResultsViewport } from "./resultsPresentation";
import { runLoadingTransition, type LoadingTransitionPhase } from "./presentationLoading";
import { rooReady } from "./roofont";
import { installRooMenuText, waitForRooMenuText } from './roo-type/menu';
import { presentationCssViewport } from './presentationCssViewport';
import { subscribeRooLight } from './roo-type/settings';
import { inputPrompts, CONTROLLER_FAMILIES, PROMPT_FAMILY_NAMES } from "./inputPrompts";
import { actionButtonDown, INPUT_BINDINGS } from "./inputBindings";
import { TrickGuidePagination } from './trickGuidePagination';
import {
  CAMPAIGN_ISLANDS,
  AUDIO_VOLUME_STEPS,
  CAMPAIGN_LEVELS,
  CAMPAIGN_START_LEVEL_KEY,
  CAMPAIGN_SAVE_SLOTS,
  CAMPAIGN_TIME_RELIC_TARGET_SECONDS,
  CampaignStore,
  TIME_MEDALS, defaultMedalTimes, medalForTime, earnedTimeMedal,
  type MedalTimes, type TimeMedal,
  campaignLevelByKey, campaignHasCourseRewards, campaignHasTimeTrial, levelAllowsCrystal,
  campaignSavePreviewLevel,
  type CampaignSaveV1,
  type GameAudioOptions,
  type GamePlayMode,
} from "./campaign";
import type { GameFlowVortexContext } from "./gameFlowVortexProfiles";
import {
  GameFlowSurface,
  snapshotGameFlowSurface,
  type GameFlowSurfaceDiagnostics,
  type GameFlowSurfaceSize,
} from "./gameFlowSurface";

type GameScreen =
  | "launch"
  | "new-slots"
  | "load-slots"
  | "confirm-new"
  | "save-load"
  | "confirm-save"
  | "confirm-load"
  | "confirm-quit-main"
  | "confirm-level-select"
  | "pause"
  | "level-select"
  | "progress"
  | "options"
  | "trick-guide"
  | "language"
  | "gameover"
  | "results";

export interface PauseScreenState {
  levelName: string;
  inWarpRoom: boolean;
  competition?: boolean;
}

export type ResultsScreenState =
  | {
      kind: "normal";
      levelName: string;
      boxes: number;
      totalBoxes: number;
      crystal: boolean;
      boxGem: boolean;
      comboGem: boolean;
      firstClear: boolean;
      /** A boss was beaten: the tally names the victory instead of counting boxes. */
      boss?: boolean;
      timeTrialUnlocked?: boolean;
      relicTarget?: number;
      medalTimes?: MedalTimes;
    }
  | {
      kind: "time-trial";
      levelName: string;
      actualTime: number;
      relicTarget: number;
      medalTimes?: MedalTimes;
      medal?: TimeMedal | null;
      boxes: number;
      totalBoxes: number;
      bestTimes: number[];
    };

export interface GameFlowUICallbacks {
  onDeveloperChromeChange?: (visible: boolean) => void;
  onNewGame: (slot: number) => void;
  onLoadGame: (slot: number) => void;
  /** Host banks the live inventory before asking CampaignStore to save. */
  onSaveGame: () => boolean;
  /** Returns whether both the preference and any enabling flush succeeded. */
  onAutosaveChange: (enabled: boolean) => boolean;
  /** `saveFirst` distinguishes Save & Quit from explicit discard. */
  onQuitToMain: (saveFirst: boolean) => boolean;
  onResume: () => void;
  onRestart: () => void;
  onQuitLevel: () => void;
  onLevelSelect?: (levelId: string) => void;
  getLevelSelectFocus?: () => string;
  onGameOverRetry: () => void;
  onGameOverQuit: () => void;
  onResultsRetry: () => void;
  onResultsContinue: () => void;
  onAudioOptions: (options: GameAudioOptions) => void;
  getCrtEnabled: () => boolean;
  onCrtEnabled: (enabled: boolean) => void;
  getRenderResolution: () => 480 | 720 | 1080 | "max" | "custom";
  onRenderResolution: (resolution: 480 | 720 | 1080 | "max") => void;
  getPlayMode: () => GamePlayMode;
  onPlayMode: (mode: GamePlayMode) => void;
  getRelicTarget?: (levelId: string) => number;
  getMedalTargets?: (levelId: string) => MedalTimes;
  prepareLoadingVortex?: () => Promise<void>;
  independentLoadingVortex?: () => boolean;
  revealLoadingVortex?: () => void;
  waitForDestinationAssets?: () => Promise<void>;
  warmDestinationFrame?: () => Promise<void>;
  captureLoadingFrame?: () => HTMLCanvasElement | null;
  prepareDestinationFrame?: () => Promise<void>;
  onTransitionComplete?: () => void;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function formatDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(getLanguage(), {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(timestamp));
  } catch {
    return t("saved");
  }
}

// Developer chrome deliberately sits outside the semantic GameFlow tree. When
// M exposes it, these are the only body surfaces exempted from modal inerting.
const DEBUG_CHROME_SELECTOR = [
  ".secondary-text-tuner",
  ".side-wrap",
  ".hud-build",
  ".hud-capbadge",
  "[data-crt-guest-panel-host]",
  "[data-render-quality-panel-host]",
  "[data-skateboard-panel-host]",
  "[data-spin-panel-host]",
  "visual-treatment-panel",
  ".ed-panel",
  ".ed-popwrap",
  ".ed-marquee",
  ".ast-root",
  ".clab",
  ".pst",
].join(",");

export class GameFlowUI {
  private root = element("div", "game-shell");
  private panel = element("section", "game-shell-panel");
  private transitionCurtain = element("div", "game-transition-curtain");
  private cursor = element("div", "game-cartoon-cursor");
  private screen: GameScreen | null = null;
  private titleArt = false;
  private titleOpacity = 1;
  private titleSkipRequested = false;
  private previousScreen: GameScreen | null = null;
  private trickGuidePage = 0;
  private trickGuide: TrickGuidePagination | null = null;
  private navButtons: (HTMLButtonElement | HTMLInputElement)[] = [];
  private selected = 0;
  private levelSelectKey = CAMPAIGN_START_LEVEL_KEY;
  private levelSelectIsland = 'island-1';
  private readonly levelSelectMemories = new Map<string, string>();
  private levelSelectDetail: HTMLElement | null = null;
  private levelSelectPreview: HTMLImageElement | null = null;
  private levelSelectPlay: HTMLButtonElement | null = null;
  private levelSelectSlide = 0;
  private levelSelectSlideUntil = 0;
  private transitionActive = false;
  private startupLoading = false;
  private loadingVortexActive = false;
  private destinationRevealing = false;
  private transitionPhase: LoadingTransitionPhase | null = null;
  private pauseState: PauseScreenState | null = null;
  private mapDirect = false;
  private pendingNewSlot = 1;
  private pendingLoadSlot = 1;
  private loadConfirmOrigin: 'load-slots' | 'save-load' = 'load-slots';
  private slotOrigin: "launch" | "warp" = "launch";
  private operationStatus = "";
  private operationStatusError = false;
  private options: GameAudioOptions;
  private previousPad = { up: false, down: false, left: false, right: false, accept: false, back: false };
  private thumbnail: HTMLCanvasElement | null = null;
  private thumbnailCaptured = false;
  private gameplayFrameRequested = true;
  private debugVisible = localStorage.getItem("solProtoDebugChrome") === "visible";
  private reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  private inertedElements: HTMLElement[] = [];
  private modalAriaHidden = new Map<HTMLElement, string | null>();
  private focusBeforeModal: HTMLElement | null = null;
  private readonly gameFlowSurface: GameFlowSurface;
  private preCrtComposited = false;
  private preCrtHandoffPending = false;
  private focusFrame: number | null = null;
  private layoutObserver: ResizeObserver | null = null;
  private pointerSelectionArmed = false;
  private pointerClientX: number | null = null;
  private pointerClientY: number | null = null;
  private cursorFadeUntil = 0;
  private maskReady = document.body.classList.contains("game-flow-mask-ready");

  constructor(
    private campaign: CampaignStore,
    private callbacks: GameFlowUICallbacks,
    initialOptions: GameAudioOptions,
  ) {
    this.options = { ...initialOptions };
    this.gameFlowSurface = new GameFlowSurface(
      () =>
        snapshotGameFlowSurface({
          root: this.root,
          panel: this.panel,
          buttons: [...this.panel.querySelectorAll<HTMLElement>(".game-menu-button")],
          screen: this.screen,
          transitionActive: this.panel.hasAttribute('data-roo-menu-pending') || this.startupLoading && !this.destinationRevealing || this.transitionActive && !this.destinationRevealing && this.transitionPhase !== "cover",
          thumbnail: this.thumbnail,
          thumbnailCaptured: this.thumbnailCaptured,
          maskReady: this.maskReady,
          titleArt: this.titleArt,
        }),
      () => {
        if (
          (this.preCrtComposited || this.preCrtHandoffPending) &&
          this.screen
        )
          this.requestGameplayFrame();
      },
    );
    this.injectStyle();
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-modal", "true");
    this.root.hidden = true;
    this.transitionCurtain.setAttribute("aria-hidden", "true");
    // A permanently transparent fixed layer is still eligible for compositor
    // promotion. Keep the curtain out of layout entirely between transitions;
    // transition() reveals it one settled opacity-0 frame before activation.
    this.transitionCurtain.hidden = true;
    this.cursor.innerHTML = `
      <svg viewBox="0 0 54 64" aria-hidden="true">
        <path d="M6 4 47 35 29 39 39 57 29 62 19 43 7 55Z"/>
        <path class="game-cursor-shine" d="M11 12 37 33 24 35 31 49 27 51 18 36 11 44Z"/>
      </svg>`;
    this.root.append(this.panel, this.cursor);
    document.body.append(this.root, this.transitionCurtain);
    installRooMenuText(this.panel,()=>this.invalidatePreCrt());
    subscribeRooLight(()=>{if(this.screen&&(this.preCrtComposited||this.preCrtHandoffPending))this.requestGameplayFrame();});
    document.body.classList.toggle("game-debug-hidden", !this.debugVisible);
    document.body.classList.toggle("game-debug-visible", this.debugVisible);
    this.callbacks.onDeveloperChromeChange?.(this.debugVisible);
    this.root.setAttribute("aria-modal", String(!this.debugVisible));
    window.addEventListener("pointermove", (event) => {
      const moved =
        event.clientX !== this.pointerClientX ||
        event.clientY !== this.pointerClientY;
      this.pointerClientX = event.clientX;
      this.pointerClientY = event.clientY;
      if (
        event.pointerType === "touch" ||
        !this.screen || (this.screen === 'launch' && this.titleOpacity < .25) ||
        this.transitionActive ||
        this.isDeveloperChromeTarget(event.target)
      ) {
        this.setCursorVisible(false);
        return;
      }
      this.cursor.style.transform = `translate3d(${event.clientX - 6}px, ${event.clientY - 4}px, 0)`;
      this.setCursorVisible(true);
      if (moved) {
        this.pointerSelectionArmed = true;
        const target = event.target instanceof Element
          ? event.target.closest<HTMLElement>(".game-menu-button")
          : null;
        if (target) this.selectPointerButton(target);
      }
    });
    window.addEventListener("pointerout", (event) => {
      if (!event.relatedTarget) {
        this.setCursorVisible(false);
      }
    });
    window.addEventListener("keydown", (event) => this.onKey(event));
    // A tap during the reveal should show the choices, even if it lands
    // directly over a still-invisible New Game or Continue button.
    window.addEventListener('click', event => {
      if (this.screen !== 'launch' || this.isLoading || this.isDeveloperChromeTarget(event.target)) return;
      if (!this.skipTitleIntro()) return;
      event.preventDefault();
      event.stopPropagation();
    }, true);
    window.addEventListener(GAME_UPDATE_EVENT, () => {
      if (this.screen === 'launch' && gameUpdateAvailable() && !this.panel.querySelector('[data-game-update-action]'))
        this.render();
      this.invalidatePreCrt();
    });
    window.addEventListener("input-prompts-changed", () => this.invalidatePreCrt());
    this.panel.addEventListener('load', event => {
      if (event.target instanceof HTMLImageElement && event.target.closest('.controller-diagram'))
        this.invalidatePreCrt();
    }, true);
    window.addEventListener("resize", () => this.invalidatePreCrt());
    window.visualViewport?.addEventListener("resize", () => this.invalidatePreCrt());
    window.visualViewport?.addEventListener("scroll", () => this.invalidatePreCrt());
    this.panel.addEventListener("scroll", () => this.invalidatePreCrt(), {
      passive: true, capture: true,
    });
    if (typeof ResizeObserver === "function") {
      this.layoutObserver = new ResizeObserver(() => this.invalidatePreCrt());
      this.observePreCrtLayout();
    }
    void rooReady.then(() => this.invalidatePreCrt());
  }

  get isLoading(): boolean {
    return this.startupLoading || this.transitionActive;
  }

  get blocksGameplay(): boolean {
    return this.isLoading || this.screen !== null;
  }

  setStartupLoading(active: boolean): void {
    this.startupLoading = active;
    if (!active && !this.transitionActive) this.destinationRevealing = false;
    this.root.inert = active;
    document.body.classList.toggle('game-startup-loading', active);
    if(!this.transitionActive)document.body.classList.toggle('game-shell-transitioning',active);
    this.syncVortexBodyClass();
    this.invalidatePreCrt();
    this.requestGameplayFrame();
  }

  /** Publish ready title ink beneath loading coverage while retaining the input lock. */
  prepareStartupReveal(): void {
    this.destinationRevealing = true;
    document.body.classList.remove('game-shell-transitioning');
    this.syncVortexBodyClass();
    this.invalidatePreCrt();
  }

  async prepareMenuPresentation(): Promise<void> {
    await waitForRooMenuText(this.panel);
    this.invalidatePreCrt();
  }

  get currentScreen(): GameScreen | null {
    return this.screen;
  }

  /** The real heading reserves the logo's space. Measure against the game
   * canvas, including on a home-screen phone wider than its CSS page. */
  titleLayout(hasArt: boolean, opacity: number) {
    this.titleOpacity = opacity;
    const heading = this.panel.querySelector('.game-logo');
    const actions = this.panel.querySelector('.game-launch-card > .game-menu-list');
    if (!heading || !actions) return null;
    if (hasArt !== this.titleArt) {
      this.titleArt = hasArt;
      this.invalidatePreCrt();
    }
    const display = presentationCssViewport();
    const measure = (node: Element) => {
      const box = node.getBoundingClientRect();
      return {
        x: (box.left - display.left + box.width / 2) / display.width,
        y: 1 - (box.top - display.top + box.height / 2) / display.height,
        width: box.width / display.width,
        height: box.height / display.height,
      };
    };
    return { logo: measure(heading), actions: measure(actions) };
  }

  private skipTitleIntro(): boolean {
    if (this.screen !== 'launch' || this.titleOpacity >= .25) return false;
    this.titleSkipRequested = true;
    return true;
  }

  consumeTitleSkip(): boolean {
    const skip = this.titleSkipRequested;
    this.titleSkipRequested = false;
    return skip;
  }

  /** Menu text and the separate prompt glyph pass share the same fade. */
  get menuOpacity() {
    return this.screen === 'launch' ? this.titleOpacity : 1;
  }

  refreshCampaignAvailability(): void {
    if (this.screen === "confirm-level-select" && !this.campaign.levelPlayable(this.levelSelectKey))
      this.screen = "level-select";
    if (this.screen === "level-select") this.render();
  }

  /** Developer changes and restored preferences must not leave a stale preset. */
  refreshRenderResolution(): void {
    const button = this.panel.querySelector<HTMLButtonElement>(".game-resolution");
    if (!button) return;
    this.syncRenderResolutionButton(button);
    this.invalidatePreCrt();
  }

  private syncRenderResolutionButton(button: HTMLButtonElement): void {
    const resolution = this.callbacks.getRenderResolution();
    button.querySelector("strong")!.textContent =
      resolution === "max" ? t("MAX") : resolution === "custom" ? t("CUSTOM") : `${resolution}P`;
    button.setAttribute("aria-label", `Render resolution: ${resolution === "max" ? "maximum native" : resolution === "custom" ? "custom" : `${resolution}p, ${resolution} physical pixels on the short edge`}. Activate to change.`);
  }

  /** Map utilities cover a live scenic background, not a paused gameplay run. */
  get liveMapBackground(): boolean {
    return this.mapDirect && this.screen !== null && !this.transitionActive;
  }

  get revealingDestination(): boolean { return this.destinationRevealing; }

  get loadingPhase(): LoadingTransitionPhase | null { return this.transitionPhase; }

  /** The label belongs only to covered loading, never to the destination menu. */
  get loadingArtworkVisible(): boolean {
    return this.loadingVortexActive || this.startupLoading && !this.destinationRevealing;
  }

  /** Leave the live character shot clear of the real responsive card bounds. */
  resultsSceneViewport(width: number, height: number): ResultsViewport {
    const card = this.panel.querySelector(".game-results-card")?.getBoundingClientRect();
    const beside = width > 760 && height > 560 || width / height > 1.3;
    if (beside) return { x: 18, y: 18, width: Math.max(80, (card?.left ?? width * 0.5) - 36), height: height - 36 };
    return { x: 18, y: 12, width: width - 36, height: Math.max(80, (card?.top ?? height * 0.5) - 24) };
  }

  get needsPauseThumbnail(): boolean {
    return this.screen === "pause" && !!this.thumbnail && !this.thumbnailCaptured;
  }

  get vortexContext(): GameFlowVortexContext | null {
    // Loading wins while leaving Game Over, so the bone-mask stage is released
    // before the warp field carries the transition back to gameplay.
    if (this.loadingVortexActive) return "warp";
    if (this.startupLoading && !this.destinationRevealing) return this.destinationVortexContext ?? "warp";
    return this.destinationVortexContext;
  }

  /** Destination warmup may inspect its path while the visible loader owns it. */
  get destinationVortexContext(): GameFlowVortexContext | null {
    if (this.screen === "gameover") return "gameover";
    if (
      this.screen === "launch" ||
      this.screen === "new-slots" ||
      (this.screen === "load-slots" && this.slotOrigin === "launch") ||
      this.screen === "confirm-new" ||
      (['options', 'trick-guide', 'language'].includes(this.screen ?? '') && this.previousScreen === 'launch')
    )
      return "menu";
    return null;
  }

  get vortexBackgroundActive(): boolean {
    return this.vortexContext !== null;
  }

  get vortexGameOverMaskActive(): boolean {
    return this.vortexContext === "gameover";
  }

  private setCursorVisible(visible: boolean): void {
    const changed = this.cursor.classList.contains("visible") !== visible;
    if (changed) this.cursorFadeUntil = performance.now() + 160;
    this.cursor.classList.toggle("visible", visible);
    if (this.preCrtComposited && (changed || visible)) this.requestGameplayFrame();
  }

  get developerChromeVisible(): boolean {
    return this.debugVisible;
  }

  get gameFlowSurfaceDiagnostics(): GameFlowSurfaceDiagnostics & {
    composited: boolean;
  } {
    return {
      ...this.gameFlowSurface.diagnostics,
      composited: this.preCrtComposited,
    };
  }

  /**
   * Request presentation ownership without hiding the semantic DOM yet. The
   * class flips only after drawPreCrt has painted successfully in this task, so
   * the browser's next composite contains exactly one menu image.
   */
  setPreCrtComposited(composited: boolean): void {
    if (composited) {
      if (this.preCrtComposited || this.preCrtHandoffPending) return;
      this.preCrtHandoffPending = true;
      this.root.toggleAttribute("data-precrt-handoff-pending", true);
      this.gameFlowSurface.invalidate();
      return;
    }

    const owned = this.preCrtComposited || this.preCrtHandoffPending;
    this.preCrtComposited = false;
    this.preCrtHandoffPending = false;
    this.root.classList.remove("precrt-composited");
    this.root.removeAttribute("data-precrt-composited");
    this.root.removeAttribute("data-precrt-handoff-pending");
    if (this.thumbnailCaptured)
      this.root.classList.remove("pause-thumbnail-pending");
    if (owned) this.gameFlowSurface.deactivate();
  }

  /** Paint the cached menu quad into the caller's completed pre-CRT target. */
  drawPreCrt(
    renderer: THREE.WebGLRenderer,
    inputSize: Readonly<GameFlowSurfaceSize>,
    target: THREE.WebGLRenderTarget | null = renderer.getRenderTarget(),
  ): boolean {
    if (!this.preCrtComposited && !this.preCrtHandoffPending) return false;
    const drawn = this.gameFlowSurface.drawPreCrt(renderer, inputSize, target, this.menuOpacity);
    if (drawn && this.preCrtHandoffPending) {
      this.preCrtHandoffPending = false;
      this.preCrtComposited = true;
      this.root.removeAttribute("data-precrt-handoff-pending");
      this.root.classList.remove("pause-thumbnail-pending");
      this.root.classList.add("precrt-composited");
      this.root.toggleAttribute("data-precrt-composited", true);
    }
    return drawn;
  }

  /** Modal screens hold a still gameplay frame until their world changes. */
  requestGameplayFrame(): void {
    this.gameplayFrameRequested = true;
  }

  consumeGameplayFrameRequest(): boolean {
    if (!this.gameplayFrameRequested) return false;
    this.gameplayFrameRequested = false;
    return true;
  }

  showLaunch(): void {
    this.titleArt = false;
    this.titleOpacity = 1;
    this.titleSkipRequested = false;
    this.mapDirect = false;
    this.previousScreen = null;
    this.slotOrigin = "launch";
    this.operationStatus = "";
    this.screen = "launch";
    this.render();
  }

  hide(): void {
    this.trickGuide?.destroy(); this.trickGuide = null;
    this.cancelScheduledFocus();
    this.setPreCrtComposited(false);
    this.gameFlowSurface.deactivate();
    this.cursor.classList.remove("visible");
    this.screen = null;
    this.previousScreen = null;
    this.mapDirect = false;
    this.slotOrigin = "launch";
    this.operationStatus = "";
    this.root.classList.remove("pause-thumbnail-pending");
    this.root.hidden = true;
    document.body.classList.remove("game-shell-modal", "game-shell-paused", "game-shell-results");
    this.syncVortexBodyClass();
    this.releaseModalFocus();
    this.layoutObserver?.disconnect();
  }

  showPause(state: PauseScreenState): void {
    this.pauseState = state;
    this.mapDirect = false;
    this.screen = "pause";
    this.render();
  }

  /** Open one map-owned utility directly, without a redundant pause submenu. */
  showMapSection(section: "level-select" | "progress" | "options" | "save-load" | "quit"): void {
    this.pauseState = { levelName: "THE ISLAND MAP", inWarpRoom: true };
    this.mapDirect = true;
    this.previousScreen = "pause";
    this.slotOrigin = "warp";
    this.operationStatus = "";
    this.operationStatusError = false;
    if (section === "level-select") { this.openLevelSelect(); return; }
    this.screen = section === "quit" ? "confirm-quit-main" : section === "progress" ? "options" : section;
    this.render();
  }

  /** Options/Escape/P routing is polled by the gameplay Input owner. */
  handlePauseToggle(): boolean {
    if (this.isLoading) return true;
    if (this.screen === 'trick-guide' || this.screen === 'language') { this.goBack(); return true; }
    if (this.screen === "confirm-level-select") {
      this.screen = "level-select";
      this.render();
      return true;
    }
    if (this.screen === "confirm-new") {
      this.returnToSaveGrid('new-slots', this.pendingNewSlot);
      return true;
    }
    if (this.screen === "new-slots") {
      this.screen = "launch";
      this.render();
      return true;
    }
    if (this.screen === "confirm-load") {
      this.returnToSaveGrid(this.loadConfirmOrigin, this.pendingLoadSlot);
      return true;
    }
    if (this.screen === "load-slots") {
      this.screen = this.slotOrigin === "warp" ? "save-load" : "launch";
      this.render();
      return true;
    }
    if (this.screen === "confirm-save") {
      this.screen = "save-load";
      this.render();
      return true;
    }
    if (this.screen === "confirm-quit-main") {
      this.backToMapOrPause();
      return true;
    }
    if (this.screen === "save-load") {
      this.backToMapOrPause();
      return true;
    }
    if (this.screen === "options") {
      this.goBack();
      return true;
    }
    if (this.screen === "progress" || this.screen === "level-select") {
      this.backToMapOrPause();
      return true;
    }
    if (this.screen === "pause") {
      this.callbacks.onResume();
      return true;
    }
    return this.screen !== null;
  }

  showGameOver(levelName: string): void {
    this.mapDirect = false;
    this.pauseState = { levelName, inWarpRoom: false };
    this.maskReady = document.body.classList.contains("game-flow-mask-ready");
    this.screen = "gameover";
    this.render();
  }

  showResults(state: ResultsScreenState): void {
    this.mapDirect = false;
    this.screen = "results";
    this.renderResults(state);
  }

  setWarpRoom(active: boolean): void {
    document.body.classList.toggle("game-warp-room", active);
    document.body.classList.toggle("game-world-map", active);
  }

  captureGameplay(source: HTMLCanvasElement): void {
    const target = this.thumbnail;
    if (!target || this.screen !== "pause" || this.thumbnailCaptured) return;
    const width = Math.max(1, source.width);
    const height = Math.max(1, source.height);
    const targetWidth = 640;
    const targetHeight = 360;
    if (target.width !== targetWidth || target.height !== targetHeight) {
      target.width = targetWidth;
      target.height = targetHeight;
    }
    const context = target.getContext("2d");
    try {
      if (!context) {
        this.root.classList.remove("pause-thumbnail-pending");
        return;
      }
      // The card is always 16:9. Crop the live viewport around its centre
      // instead of stretching portrait/ultrawide gameplay when Canvas intrinsic
      // dimensions settle on the first pause frame.
      const targetAspect = targetWidth / targetHeight;
      const sourceAspect = width / height;
      let sourceX = 0;
      let sourceY = 0;
      let sourceWidth = width;
      let sourceHeight = height;
      if (sourceAspect > targetAspect) {
        sourceWidth = height * targetAspect;
        sourceX = (width - sourceWidth) * 0.5;
      } else {
        sourceHeight = width / targetAspect;
        sourceY = (height - sourceHeight) * 0.5;
      }
      context.drawImage(
        source,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        0,
        targetWidth,
        targetHeight,
      );
      this.thumbnailCaptured = true;
      // The pause surface was drawn before this copy existed. Queue exactly one
      // new frozen frame so its cached thumbnail can join the pre-CRT card.
      this.invalidatePreCrt();
      this.requestGameplayFrame();
    } catch {
      // A lost WebGL frame should not make the pause menu unusable.
      this.root.classList.remove("pause-thumbnail-pending");
    }
  }

  update(now = performance.now()): void {
    if (this.screen && !this.reducedMotion && this.panel.querySelector('.game-reward-slot[data-earned="true"]')) this.requestGameplayFrame();
    if (this.screen === 'level-select' && now < this.levelSelectSlideUntil) this.invalidatePreCrt();
    if (this.preCrtComposited && now < this.cursorFadeUntil) this.requestGameplayFrame();
    void now;
    // Input already polls gamepads for gameplay. Do not repeat that scan and
    // allocate an Array/state object on every ordinary gameplay frame.
    if (!this.screen) return;
    if(updateMenuPngFocus(this.root,now))this.invalidatePreCrt();
    if (this.screen === "gameover") {
      const maskReady = document.body.classList.contains("game-flow-mask-ready");
      if (maskReady !== this.maskReady) {
        this.maskReady = maskReady;
        this.invalidatePreCrt();
      }
    }
    const { up, down, left, right, accept, back } = this.readGamepad();
    const edge = (accept && !this.previousPad.accept) || (back && !this.previousPad.back) ||
      (up && !this.previousPad.up) || (down && !this.previousPad.down) ||
      (left && !this.previousPad.left) || (right && !this.previousPad.right);
    if (this.transitionActive || this.startupLoading || (edge && this.skipTitleIntro())) {
      Object.assign(this.previousPad, { up, down, left, right, accept, back });
      return;
    }
    if (this.screen === 'level-select') {
      if (left && !this.previousPad.left) this.changeLevelSelectIsland(-1);
      else if (right && !this.previousPad.right) this.changeLevelSelectIsland(1);
      else if (up && !this.previousPad.up) this.moveLevelSelectRow(-1);
      else if (down && !this.previousPad.down) this.moveLevelSelectRow(1);

    } else if (this.isSaveGrid()) {
      if (left && !this.previousPad.left) this.moveSaveGrid(-1,0);
      else if (right && !this.previousPad.right) this.moveSaveGrid(1,0);
      else if (up && !this.previousPad.up) this.moveSaveGrid(0,-1);
      else if (down && !this.previousPad.down) this.moveSaveGrid(0,1);
    } else if (this.screen === 'trick-guide') {
      if (left && !this.previousPad.left) this.changeTrickGuidePage(-1);
      else if (right && !this.previousPad.right) this.changeTrickGuidePage(1);
      else if (up && !this.previousPad.up) this.moveSelection(-1);
      else if (down && !this.previousPad.down) this.moveSelection(1);
    } else if (this.selectedVolumeSlider()) {
      if (left && !this.previousPad.left) this.adjustVolume(-1);
      else if (right && !this.previousPad.right) this.adjustVolume(1);
      else if (up && !this.previousPad.up) this.moveSelection(-1);
      else if (down && !this.previousPad.down) this.moveSelection(1);
    } else {
      if ((up && !this.previousPad.up) || (left && !this.previousPad.left)) this.moveSelection(-1);
      if ((down && !this.previousPad.down) || (right && !this.previousPad.right)) this.moveSelection(1);
    }
    if (accept && !this.previousPad.accept) this.activateSelection();
    if (back && !this.previousPad.back) this.goBack();
    Object.assign(this.previousPad, { up, down, left, right, accept, back });
  }

  async transition(action: () => void | Promise<void>, options: { vortex?: boolean; beforeCover?: () => Promise<void> } = {}): Promise<void> {
    if (this.transitionActive) return;
    this.transitionActive = true;
    this.cursor.classList.remove("visible");
    this.invalidatePreCrt();
    this.transitionCurtain.hidden = false;
    // Flush the newly displayed opacity-0 state so adding .active below keeps
    // the fade-in transition instead of coalescing display + opacity in one
    // style update and appearing fully black on its first painted frame.
    void this.transitionCurtain.offsetWidth;
    try {
      // Own the input lock before a visible departure, then cover its last
      // frame. The same transition remains responsible for destination load.
      await options.beforeCover?.();
      await runLoadingTransition({
        phase: (phase) => {
          this.transitionPhase = phase;
          if (phase === "cover") this.transitionCurtain.classList.add("active");
          if (phase === "prepare-vortex") {
            this.loadingVortexActive = true;
            document.body.classList.add("game-shell-transitioning");
          }
          if (phase === "vortex") this.transitionCurtain.classList.add("vortex");
          if (phase === "cover-destination" && !this.callbacks.independentLoadingVortex?.()) {
            const frame = this.callbacks.captureLoadingFrame?.();
            if (frame) {
              frame.className = 'game-loading-held-frame';
              this.transitionCurtain.append(frame);
              this.transitionCurtain.classList.add('holding-loading-frame');
            }
            this.transitionCurtain.classList.remove("vortex");
          }
          if (phase === "prepare-destination") {
            this.loadingVortexActive = false;
            this.destinationRevealing = true;
            // Restore HUD/menu beneath the retained loading artwork.
            document.body.classList.remove("game-shell-transitioning");
          }
          if (phase === "reveal") {
            this.callbacks.revealLoadingVortex?.();
            this.transitionCurtain.classList.remove("vortex", "active");
          }
          this.syncVortexBodyClass();
          this.invalidatePreCrt();
          this.requestGameplayFrame();
        },
        prepareVortex: () => this.callbacks.prepareLoadingVortex?.() ?? Promise.resolve(),
        independentVortex: () => this.callbacks.independentLoadingVortex?.() ?? false,
        load: action,
        waitForAssets: () => this.callbacks.waitForDestinationAssets?.() ?? Promise.resolve(),
        warmDestination: () => this.callbacks.warmDestinationFrame?.() ?? Promise.resolve(),
        prepareDestination: () => this.callbacks.prepareDestinationFrame?.() ?? Promise.resolve(),
      }, this.reducedMotion, options.vortex !== false);
    } finally {
      this.loadingVortexActive = false;
      this.destinationRevealing = false;
      this.transitionPhase = null;
      this.syncVortexBodyClass();
      this.requestGameplayFrame();
      this.transitionCurtain.classList.remove("vortex", "active");
      this.transitionCurtain.classList.remove('holding-loading-frame');
      for (const frame of this.transitionCurtain.querySelectorAll('canvas')) frame.width = frame.height = 1;
      this.transitionCurtain.replaceChildren();
      // The opacity transition has now finished. Removing the curtain from
      // layout releases its full-viewport compositor surface during gameplay.
      this.transitionCurtain.hidden = true;
      this.transitionActive = false;
      document.body.classList.remove("game-shell-transitioning");
      this.syncVortexBodyClass();
      this.invalidatePreCrt();
      this.callbacks.onTransitionComplete?.();
    }
  }

  private render(): void {
    this.trickGuide?.destroy(); this.trickGuide = null;
    this.claimModalFocus();
    this.cancelScheduledFocus();
    this.root.hidden = false;
    document.body.classList.add("game-shell-modal");
    document.body.classList.toggle(
      "game-shell-paused",
        this.screen === "pause" ||
        this.screen === "progress" ||
        this.screen === "level-select" ||
        this.screen === "options" ||
        this.screen === "trick-guide" ||
        this.screen === "language" ||
        this.screen === "save-load" ||
        this.screen === "confirm-save" ||
        this.screen === "confirm-load" ||
        this.screen === "confirm-quit-main" ||
        this.screen === "confirm-level-select" ||
        (this.screen === "load-slots" && this.slotOrigin === "warp"),
    );
    document.body.classList.remove("game-shell-results");
    this.panel.className = `game-shell-panel game-screen-${this.screen ?? "none"}`;
    this.panel.classList.toggle("game-map-menu-panel", this.mapDirect);
    this.root.setAttribute("aria-label", this.screenLabel());
    this.panel.replaceChildren();
    this.pointerSelectionArmed = false;
    this.thumbnail = null;
    this.thumbnailCaptured = false;
    this.root.classList.toggle(
      "pause-thumbnail-pending",
      false,
    );
    this.requestGameplayFrame();
    this.navButtons = [];
    this.selected = 0;
    if (this.screen === "launch") this.renderLaunch();
    else if (this.screen === "new-slots") this.renderSlots(true);
    else if (this.screen === "load-slots") this.renderSlots(false);
    else if (this.screen === "confirm-new") this.renderConfirmNew();
    else if (this.screen === "save-load") this.renderSaveLoad();
    else if (this.screen === "confirm-save") this.renderConfirmSave();
    else if (this.screen === "confirm-load") this.renderConfirmLoad();
    else if (this.screen === "confirm-quit-main") this.renderConfirmQuitMain();
    else if (this.screen === "confirm-level-select") this.renderConfirmLevelSelect();
    else if (this.screen === "pause") this.renderPause();
    else if (this.screen === "progress") this.renderProgress();
    else if (this.screen === "level-select") this.renderLevelSelect();
    else if (this.screen === "options") this.renderOptions();
    else if (this.screen === "trick-guide") this.renderTrickGuide();
    else if (this.screen === "language") this.renderLanguages();
    else if (this.screen === "gameover") this.renderGameOver();
    if (this.screen !== 'level-select') {
      const hints = element('footer', 'game-menu-hints');
      if (this.screen === 'trick-guide') hints.append(menuHint('PAGE', ['left', 'right']));
      hints.append(menuHint('SELECT', ['confirm']));
      if (!['launch', 'gameover', 'results'].includes(this.screen ?? '')) hints.append(this.backHint());
      this.panel.append(hints);
    }
    if (!['launch', 'gameover', 'results'].includes(this.screen ?? '')) {
      const close = element('button', 'game-menu-button game-map-close');
      close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', t("BACK"));
      close.addEventListener('click', () => { if (!this.transitionActive) this.goBack(); });
      this.panel.append(close);
    }
    this.boundMenuSegments();
    this.observePreCrtLayout();
    this.syncVortexBodyClass();
    this.syncSelection();
    this.seedGamepad();
  }

  private renderLaunch(): void {
    const card = element("div", "game-launch-card");
    const title = element("h1", "game-logo");
    title.innerHTML = `<span>BONEMAN</span>`;
    const menu = element("div", "game-menu-list");
    const actions: HTMLButtonElement[] = [];
    const continueSlot = this.campaign.continueSlot();
    if (continueSlot !== null) {
      const continueButton = this.button(
        "CONTINUE",
        () => this.callbacks.onLoadGame(continueSlot),
      );
      continueButton.setAttribute(
        "aria-label",
        `Continue save slot ${continueSlot}`,
      );
      actions.push(continueButton);
    }
    actions.push(
      this.button("NEW GAME", () => {
        this.slotOrigin = "launch";
        this.previousScreen = "launch";
        this.screen = "new-slots";
        this.render();
      }),
      this.button("LOAD GAME", () => {
        this.slotOrigin = "launch";
        this.previousScreen = "launch";
        this.screen = "load-slots";
        this.render();
      }),
      this.button("OPTIONS", () => {
        this.previousScreen = "launch";
        this.screen = "options";
        this.render();
      }),
    );
    if (import.meta.env.PROD && gameUpdateAvailable()) {
      const update = this.englishButton("UPDATE GAME", () => { void openGameUpdate(); });
      update.dataset.gameUpdateAction = 'UPDATE GAME';
      actions.push(update);
    }
    menu.append(...actions);
    card.append(title, menu);
    this.panel.appendChild(card);
  }

  private renderSlots(newGame: boolean): void {
    const warpLoad = !newGame && this.slotOrigin === "warp";
    const card = element("div", "game-slot-card game-save-browser");
    const title = element("h2", "game-panel-title");
    title.textContent = newGame ? t("NEW GAME") : t("LOAD GAME");
    const subtitle = element("p", "game-panel-subtitle");
    subtitle.textContent = newGame
      ? t("Choose a slot. Existing progress in that slot will be replaced.")
      : warpLoad
        ? t("Choose a saved adventure to load on the Island Map.")
        : t("Choose a saved adventure.");
    card.append(title, subtitle, this.createSaveSlotGrid(newGame));
    this.panel.appendChild(card);
  }

  private createSaveSlotGrid(newGame: boolean): HTMLElement {
    const warpLoad = !newGame && this.slotOrigin === 'warp';
    const slots = element("div", "game-save-slots");
    const saves = this.campaign.listSlots();
    for (let slot = 1; slot <= CAMPAIGN_SAVE_SLOTS; slot++) {
      const save = saves[slot - 1];
      const button = this.button("", () => {
        if (newGame && save) {
          this.pendingNewSlot = slot;
          this.screen = "confirm-new";
          this.render();
        } else if (newGame) this.callbacks.onNewGame(slot);
        else if (warpLoad) {
          // Unlike title loading, this abandons an active working session. The
          // callback cannot run until the explicit confirmation screen agrees.
          this.pendingLoadSlot = slot;
          this.loadConfirmOrigin = this.screen === 'save-load' ? 'save-load' : 'load-slots';
          this.screen = "confirm-load";
          this.render();
        } else this.callbacks.onLoadGame(slot);
      });
      button.classList.add("game-save-slot");
      button.dataset.saveSlot = String(slot);
      button.setAttribute('aria-label', save
        ? `Slot ${slot}: ${campaignSavePreviewLevel(save).name}, ${this.campaign.totals(save).percent}% complete`
        : `Slot ${slot}: Empty`);
      button.disabled = !newGame && !save;
      button.appendChild(this.saveSlotContents(slot, save));
      slots.appendChild(button);
    }
    return slots;
  }

  private isSaveGrid(): boolean {
    return this.screen === 'new-slots' || this.screen === 'load-slots' || this.screen === 'save-load';
  }

  private returnToSaveGrid(screen: 'new-slots' | 'load-slots' | 'save-load', slot: number): void {
    this.screen = screen; this.render();
    const index = this.navButtons.findIndex(button => Number(button.dataset.saveSlot) === slot && !button.disabled);
    if (index >= 0) { this.selected = index; this.syncSelection(); }
  }

  private moveSaveGrid(dx: number, dy: number): void {
    const current = this.navButtons[this.selected];
    const slots = this.navButtons.filter(button => button.dataset.saveSlot);
    const actions = this.navButtons.filter(button => !button.dataset.saveSlot && !button.disabled);
    const select = (button: HTMLButtonElement | HTMLInputElement | undefined) => {
      if (!button || button.disabled) return;
      this.selected = this.navButtons.indexOf(button); this.syncSelection();
    };
    if (!current?.dataset.saveSlot) {
      if (dy) select((dy < 0 ? [...slots].reverse() : slots).find(button => !button.disabled));
      else if (actions.length) select(actions[(Math.max(0,actions.indexOf(current)) + dx + actions.length) % actions.length]);
      return;
    }
    const index = Number(current.dataset.saveSlot) - 1, row = Math.floor(index / 2), col = index % 2;
    if (dy && actions.length && ((row === 1 && dy > 0) || (row === 0 && dy < 0))) { select(actions[0]); return; }
    const nextRow = (row + dy + 2) % 2, nextCol = (col + dx + 2) % 2;
    const candidates = [nextRow * 2 + nextCol, dx ? (1-nextRow)*2+nextCol : nextRow*2+1-nextCol];
    select(candidates.map(i => slots[i]).find(button => button && !button.disabled));
  }

  private renderConfirmNew(): void {
    const card = element("div", "game-options-card timber-card");
    const title = element("h2", "game-panel-title");
    title.textContent = t('REPLACE SLOT {slot}?', { slot: this.pendingNewSlot });
    const warning = element("p", "game-panel-subtitle");
    warning.textContent = t("This starts a new adventure and replaces the saved progress in this slot.");
    const actions = element("div", "game-menu-list");
    actions.append(
      this.button("REPLACE", () => this.callbacks.onNewGame(this.pendingNewSlot), "danger"),
      this.button("CANCEL", () => {
        this.returnToSaveGrid('new-slots', this.pendingNewSlot);
      }),
    );
    card.append(title, warning, actions);
    this.panel.appendChild(card);
  }

  private renderSaveLoad(): void {
    const card = element("div", "game-slot-card game-save-browser game-save-load-card");
    const title = element("h2", "game-panel-title");
    title.textContent = t("SAVE / LOAD");
    const status = element("p", "game-save-status");
    const refreshStatus = (): void => {
      const slot = this.campaign.activeSlot;
      status.textContent = slot === null
        ? t("NO ACTIVE SAVE")
        : `${t("SLOT {slot}", { slot })}  ·  ${
            this.campaign.dirty ? t("UNSAVED CHANGES") : t("PROGRESS SAVED")
          }`;
    };
    refreshStatus();
    const message = this.operationStatusLine();
    const slots = this.createSaveSlotGrid(false);
    const list = element("div", "game-menu-list game-save-actions");
    const activeSlot = this.campaign.activeSlot;
    const save = this.button(activeSlot ? t('SAVE SLOT {slot}', { slot: activeSlot }) : t("SAVE GAME"), () => {
      this.operationStatus = "";
      this.operationStatusError = false;
      this.screen = "confirm-save";
      this.render();
    });
    save.disabled = this.campaign.activeSlot === null;
    list.append(
      save,
      this.toggleButton(
        t("AUTOSAVE"),
        this.campaign.autosaveEnabled,
        (enabled) => {
          const ok = this.callbacks.onAutosaveChange(enabled);
          const actual = this.campaign.autosaveEnabled;
          this.setOperationStatus(
            ok
              ? t('AUTOSAVE {state}', { state: actual ? t('ON') : t('OFF') })
              : t("AUTOSAVE COULD NOT BE FULLY SAVED"),
            !ok,
          );
          refreshStatus();
          return actual;
        },
      ),
    );
    card.append(title, status, message, slots, list);
    this.selected = this.navButtons.indexOf(save);
    this.panel.appendChild(card);
  }

  private renderConfirmSave(): void {
    const slot = this.campaign.activeSlot;
    const card = element("div", "game-options-card timber-card");
    const title = element("h2", "game-panel-title");
    title.textContent = slot === null ? t("SAVE GAME?") : t('SAVE SLOT {slot}?', { slot });
    const warning = element("p", "game-panel-subtitle");
    warning.textContent = this.campaign.dirty
      ? t("Write your current Island Map progress to this slot?")
      : t("Refresh this slot with your current progress?");
    const message = this.operationStatusLine();
    const actions = element("div", "game-menu-list");
    const cancel = this.button("CANCEL", () => {
      this.operationStatus = "";
      this.operationStatusError = false;
      this.screen = "save-load";
      this.render();
    });
    const save = this.button("SAVE GAME", () => {
      const ok = this.callbacks.onSaveGame();
      this.operationStatus = ok
        ? t('GAME SAVED TO SLOT {slot}', { slot: this.campaign.activeSlot ?? slot ?? '—' })
        : t("SAVE FAILED — PROGRESS IS STILL UNSAVED");
      this.operationStatusError = !ok;
      this.screen = ok ? "save-load" : "confirm-save";
      this.render();
    });
    save.disabled = slot === null;
    // Safe action first: keyboard/gamepad selection always starts on Cancel.
    actions.append(cancel, save);
    card.append(title, warning, message, actions);
    this.panel.appendChild(card);
  }

  private renderConfirmLoad(): void {
    const save = this.campaign.listSlots()[this.pendingLoadSlot - 1] ?? null;
    const card = element("div", "game-options-card timber-card");
    const title = element("h2", "game-panel-title");
    title.textContent = t('LOAD SLOT {slot}?', { slot: this.pendingLoadSlot });
    const warning = element("p", "game-panel-subtitle");
    warning.textContent = this.campaign.dirty
      ? t("Unsaved progress in the current game will be lost.")
      : t("Load this save and return to the Island Map?");
    const actions = element("div", "game-menu-list");
    const cancel = this.button("CANCEL", () => {
      this.returnToSaveGrid(this.loadConfirmOrigin, this.pendingLoadSlot);
    });
    const load = this.button(
      "LOAD GAME",
      () => this.callbacks.onLoadGame(this.pendingLoadSlot),
      this.campaign.dirty ? "danger" : "",
    );
    load.disabled = save === null;
    // Warp-origin loading is the destructive path; never focus it by default.
    actions.append(cancel, load);
    card.append(title, warning, actions);
    this.panel.appendChild(card);
  }

  private renderConfirmQuitMain(): void {
    const dirty = this.campaign.dirty;
    const card = element("div", "game-options-card timber-card");
    const title = element("h2", "game-panel-title");
    title.textContent = t("QUIT TO MAIN MENU?");
    const warning = element("p", "game-panel-subtitle");
    warning.textContent = dirty
      ? t("You have unsaved progress. Save it before leaving?")
      : t("Are you sure? Save your current progress before leaving?");
    const message = this.operationStatusLine();
    const actions = element("div", "game-menu-list");
    actions.append(
      this.button("CANCEL", () => {
        this.operationStatus = "";
        this.operationStatusError = false;
        this.backToMapOrPause();
      }),
    );
    const saveAndQuit = this.button(
      "SAVE & QUIT",
      () => this.attemptQuitToMain(true),
    );
    saveAndQuit.disabled = this.campaign.activeSlot === null;
    actions.append(
      saveAndQuit,
      this.button(
        "QUIT WITHOUT SAVING",
        () => this.attemptQuitToMain(false),
        "danger",
      ),
    );
    card.append(title, warning, message, actions);
    this.panel.appendChild(card);
  }

  private attemptQuitToMain(saveFirst: boolean): void {
    if (this.callbacks.onQuitToMain(saveFirst)) return;
    this.operationStatus = saveFirst
      ? t("SAVE FAILED — STILL ON THE ISLAND MAP")
      : t("COULD NOT RETURN TO THE MAIN MENU");
    this.operationStatusError = true;
    this.screen = "confirm-quit-main";
    this.render();
  }

  private operationStatusLine(): HTMLElement {
    const status = element(
      "p",
      `game-operation-status${this.operationStatusError ? " error" : ""}`,
    );
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.textContent = this.operationStatus;
    return status;
  }

  private setOperationStatus(message: string, error: boolean): void {
    this.operationStatus = message;
    this.operationStatusError = error;
    const status = this.panel.querySelector<HTMLElement>(".game-operation-status");
    if (status) {
      status.textContent = message;
      status.classList.toggle("error", error);
    }
    this.invalidatePreCrt();
  }

  private backToMapOrPause(): void {
    if (this.mapDirect) {
      this.callbacks.onResume();
      return;
    }
    this.screen = "pause";
    this.render();
  }

  private saveSlotContents(slot: number, save: CampaignSaveV1 | null): HTMLElement {
    const contents = element("span", "game-save-slot-inner");
    if (save) {
      const definition = campaignSavePreviewLevel(save);
      const preview = element('img', 'game-slot-preview');
      preview.src = `${import.meta.env.BASE_URL}level-previews/${definition.placeholder ? 'coming-soon.svg' : `${definition.previewKey ?? definition.progressKey}.jpg`}`;
      preview.alt = localize(definition.name);
      preview.addEventListener('load', () => this.invalidatePreCrt());
      const levelName = element('span', 'game-slot-level'); levelName.textContent = localize(definition.name);
      contents.append(preview, levelName);
    } else {
      const empty = element('span', 'game-slot-empty'); empty.textContent = t("EMPTY"); contents.append(empty);
    }
    const number = element("strong", "game-slot-number");
    number.textContent = t('SLOT {slot}', { slot });
    const detail = element("span", "game-slot-detail");
    if (!save) detail.textContent = t("START FRESH");
    else {
      const totals = this.campaign.totals(save);
      detail.textContent = `${totals.percent}%`;
    }
    const date = element("small", "game-slot-date");
    date.textContent = save ? formatDate(save.updatedAt).toUpperCase() : "";
    contents.append(number, detail, date);
    return contents;
  }

  private renderPause(): void {
    const state = this.pauseState ?? { levelName: "THE ISLAND MAP", inWarpRoom: false };
    const layout = element("div", "game-pause-layout");
    const actions = element("div", "game-pause-actions timber-card");
    const paused = element("div", "game-eyebrow");
    paused.textContent = state.inWarpRoom ? t("ISLAND MAP") : t("PAUSED");
    const list = element("div", "game-menu-list");
    list.append(this.button("RESUME", this.callbacks.onResume), this.button(state.inWarpRoom ? "LEVEL STATS" : "LEVEL SELECT", () => this.openLevelSelect()));
    const openOptions = (): void => {
      this.previousScreen = "pause";
      this.screen = "options";
      this.render();
    };
    if (state.inWarpRoom) {
      list.append(
        this.button("SAVE / LOAD", () => {
          this.operationStatus = "";
          this.operationStatusError = false;
          this.slotOrigin = "warp";
          this.screen = "save-load";
          this.render();
        }),
        this.button("OPTIONS", openOptions),
        this.button("MAIN MENU", () => {
          this.operationStatus = "";
          this.operationStatusError = false;
          this.screen = "confirm-quit-main";
          this.render();
        }, "danger"),
      );
    } else {
      list.append(
        this.button("OPTIONS", openOptions),
        this.button(state.competition ? "RESTART CUP" : "RESTART", this.callbacks.onRestart),
        this.button("QUIT LEVEL", this.callbacks.onQuitLevel, "danger"),
      );
    }
    const debug = this.englishButton(this.debugVisible ? "HIDE DEBUG MENUS" : "SHOW DEBUG MENUS", () => this.toggleDeveloperChrome());
    debug.classList.add("game-debug-toggle");
    debug.setAttribute("aria-pressed", String(this.debugVisible));
    list.append(debug);
    const name = element("p", "game-panel-subtitle"); name.textContent = localize(state.levelName);
    actions.append(paused, name, list);

    const progress = this.progressCard();
    layout.append(actions, progress);
    this.panel.appendChild(layout);
  }

  private levelSelectKeys(): Set<string> {
    // A retired row keeps its place once its island is discovered. It must
    // never reveal an island on its own, especially Secret Island.
    const revealed = CAMPAIGN_LEVELS.filter(level => this.campaign.levelRevealed(level.progressKey));
    const islands = new Set(revealed.map(level => level.islandId));
    const keys = new Set(revealed.map(level => level.progressKey));
    for (const level of CAMPAIGN_LEVELS)
      if (level.inactive && islands.has(level.islandId)) keys.add(level.progressKey);
    return keys;
  }

  private levelSelectIslands(visible = this.levelSelectKeys()) {
    return CAMPAIGN_ISLANDS.filter(island => island.levelKeys.some(key => visible.has(key)));
  }

  private openLevelSelect(): void {
    const focus = this.callbacks.getLevelSelectFocus?.() ?? this.campaign.recommendedMapLevelKey();
    const definition = campaignLevelByKey(focus);
    this.levelSelectKey = focus;
    this.levelSelectIsland = definition?.islandId ?? 'island-1';
    this.levelSelectSlide = 0;
    this.screen = 'level-select';
    this.render();
  }

  private changeLevelSelectIsland(direction: number): void {
    const islands = this.levelSelectIslands();
    if (islands.length < 2) return;
    const current = Math.max(0, islands.findIndex(island => island.id === this.levelSelectIsland));
    const next = islands[(current + direction + islands.length) % islands.length];
    this.levelSelectIsland = next.id;
    this.levelSelectKey = this.levelSelectMemories.get(next.id) ?? next.levelKeys[0];
    this.levelSelectSlide = this.reducedMotion ? 0 : direction;
    this.levelSelectSlideUntil = performance.now() + 220;
    this.render();
  }

  private renderLevelSelect(): void {
    const visible = this.levelSelectKeys();
    const islands = this.levelSelectIslands(visible);
    const island = islands.find(item => item.id === this.levelSelectIsland) ?? islands[0];
    const layout = element('div', 'game-level-select-layout');
    const header = element('header', 'game-level-header');
    const previous = this.button('◀', () => this.changeLevelSelectIsland(-1));
    const next = this.button('▶', () => this.changeLevelSelectIsland(1));
    previous.classList.add('game-island-arrow'); next.classList.add('game-island-arrow');
    previous.setAttribute('aria-label', "Previous island"); next.setAttribute('aria-label', "Next island");
    previous.disabled = next.disabled = islands.length < 2;
    const heading = element('div');
    const title = element('h1', 'game-panel-title'); title.textContent = localize(island?.name.toUpperCase() ?? 'NO UNLOCKED ISLANDS');
    const pages = element('div', 'game-level-text game-island-pages');
    pages.textContent = islands.map(item => item === island ? '●' : '○').join('  ');
    pages.setAttribute('aria-label', `${localize(island?.name ?? '')} · ${localize(island?.subtitle ?? '')}`);
    heading.append(title, pages); header.append(previous, heading, next);
    layout.append(header);
    if (!island) {
      this.levelSelectKey = '';
      this.levelSelectDetail = this.levelSelectPreview = this.levelSelectPlay = null;
      layout.append(this.backHint());
      this.panel.append(layout); return;
    }
    this.levelSelectIsland = island.id;
    const definitions = island.levelKeys
      .filter(key => visible.has(key))
      .map(key => campaignLevelByKey(key)!).filter(Boolean);
    if (!definitions.some(def => !def.inactive && def.progressKey === this.levelSelectKey))
      this.levelSelectKey = definitions.find(def => !def.inactive)!.progressKey;
    layout.dataset.island = island.id;
    const columns = element('div', 'game-level-columns');
    if (this.levelSelectSlide) columns.classList.add(this.levelSelectSlide > 0 ? 'island-from-right' : 'island-from-left');
    const previewFrame = element('div', 'game-level-preview-frame');
    this.levelSelectPreview = element('img', 'game-level-preview');
    this.levelSelectPreview.addEventListener('load', () => this.invalidatePreCrt());
    this.levelSelectPreview.addEventListener('error', () => {
      if (this.levelSelectPreview && !this.levelSelectPreview.src.endsWith('coming-soon.svg'))
        this.levelSelectPreview.src = `${import.meta.env.BASE_URL}level-previews/coming-soon.svg`;
    });
    const list = element('div', 'game-level-list game-scroll-segment');
    list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', `${island.name} levels`);
    for (const definition of definitions) {
      const number = island.levelKeys.indexOf(definition.progressKey) + 1;
      const progress = this.campaign.levelProgress(definition.levelId);
      let touchActivation = false;
      const row = this.button('', () => {
        this.selected = this.navButtons.indexOf(row); this.syncSelection(false);
        // A connected controller can own the prompts on a phone. Actual
        // touch taps still need to enter, because its footer is hidden.
        if (touchActivation || inputPrompts.family === 'touch') this.playSelectedLevel();
      });
      row.classList.add('game-level-row'); row.dataset.levelKey = definition.progressKey;
      row.setAttribute('role', 'option');
      row.setAttribute('aria-label', `${localize(definition.name)}, ${this.campaign.levelStatus(definition.progressKey)}`);
      row.disabled = !!definition.inactive;
      const playable = this.campaign.levelPlayable(definition.progressKey);
      row.dataset.availability = row.disabled ? 'inactive' : definition.placeholder ? 'planned' : playable ? 'ready' : 'locked';
      const label = element('span', 'game-level-label'); label.textContent = `${String(number).padStart(2, '0')}  ${localize(definition.name.toUpperCase())}`;
      const marker = element('span', 'game-level-mark');
      marker.textContent = row.disabled ? '—' : definition.placeholder ? '…' : progress?.cleared ? '✓' : playable ? '' : '·';
      row.append(label, marker);
      row.addEventListener('pointerdown', event => { touchActivation = event.pointerType === 'touch'; });
      row.addEventListener('pointercancel', () => { touchActivation = false; });
      row.addEventListener('dblclick', () => {
        if (!row.disabled && !touchActivation && inputPrompts.family !== 'touch' && row.isConnected && this.screen === 'level-select') this.playSelectedLevel();
      });
      list.append(row);
      if (definition.progressKey === this.levelSelectKey) this.selected = this.navButtons.indexOf(row);
    }
    this.levelSelectDetail = element('section', 'game-level-detail');
    this.levelSelectDetail.setAttribute('aria-label', "Selected level progress");
    this.levelSelectDetail.setAttribute('aria-live', 'polite');
    previewFrame.append(this.levelSelectPreview);
    columns.append(previewFrame, this.levelSelectDetail, list); layout.append(columns);
    const footer = element('footer', 'game-level-footer');
    this.levelSelectPlay = this.button('SELECT', () => this.playSelectedLevel());
    menuHint('SELECT', ['confirm'], this.levelSelectPlay);
    footer.append(this.levelSelectPlay, this.backHint()); layout.append(footer);
    this.panel.append(layout);
    this.updateLevelSelectChoice(this.levelSelectKey, true);
  }

  private updateLevelSelectChoice(key: string, force = false): void {
    if (!force && key === this.levelSelectKey) return;
    const definition = campaignLevelByKey(key);
    const detail = this.levelSelectDetail;
    if (!definition || definition.inactive || !detail || !this.levelSelectKeys().has(key)) return;
    this.levelSelectKey = key; this.levelSelectMemories.set(definition.islandId, key);
    for (const row of this.panel.querySelectorAll<HTMLButtonElement>('.game-level-row')) {
      const chosen = row.dataset.levelKey === key;
      row.classList.toggle('chosen', chosen); row.setAttribute('aria-selected', String(chosen));
    }
    const progress = this.campaign.levelProgress(definition.levelId);
    detail.replaceChildren();
    const text = (tag: 'h2'|'h3'|'p'|'span'|'strong', value: string, extra = '') => {
      const node = element(tag, `game-level-text ${extra}`); node.textContent = localize(value); return node;
    };
    if (this.levelSelectPreview) {
      this.levelSelectPreview.src = `${import.meta.env.BASE_URL}level-previews/${definition.placeholder ? 'coming-soon.svg' : `${definition.previewKey ?? definition.progressKey}.jpg`}`;
      this.levelSelectPreview.alt = localize(definition.name);
    }
    detail.append(text('h2', definition.name.toUpperCase(), 'game-level-name'));
    const status = this.campaign.levelStatus(key);
    detail.classList.toggle('has-level-status', !this.campaign.levelPlayable(key));
    detail.classList.toggle('is-level-placeholder', !!definition.placeholder);
    if (this.levelSelectPlay) this.levelSelectPlay.disabled = !this.campaign.levelPlayable(key);
    if (definition.placeholder) {
      detail.append(text('h3','COMING SOON','game-level-record-title'), text('p', status === localize('Coming soon') ? 'Level not built yet' : status, 'game-level-status'));
      this.invalidatePreCrt(); return;
    }
    if (!this.campaign.levelPlayable(key)) detail.append(text('p',status,'game-level-status'));
    if (!campaignHasCourseRewards(definition) && !definition.competition) {
      detail.append(text('p',progress?.cleared ? 'BOSS DEFEATED' : 'BOSS FIGHT','game-level-record-title'));
      this.invalidatePreCrt(); return;
    }
    const rewards = element('div', 'game-level-rewards');
    const medal = earnedTimeMedal(progress);
    if (definition.competition) rewards.append(rewardSlot('cup', !!progress?.cup));
    else {
      const entries = [['crystal', !!progress?.crystal, 'CRYSTAL'], ['gem', !!progress?.boxGem, 'ALL BOXES'], ['medal', !!medal, 'TIME TRIAL']] as const;
      for (const [kind, earned, label] of entries) {
        if (kind === 'crystal' && !levelAllowsCrystal(definition.levelId)) continue;
        if (kind === 'medal' && !campaignHasTimeTrial(definition)) continue;
        const item = element('div', 'game-level-prize');
        item.append(rewardSlot(kind, earned, medal), text('span', label, 'game-reward-caption')); rewards.append(item);
      }
      if (definition.colouredGem) {
        const colour = definition.colouredGem, item = element('div', 'game-level-prize');
        item.append(rewardSlot(colour, this.campaign.colouredGemEarned(definition.levelId)),
          text('span', `${COLOURED_GEMS[colour].label.toUpperCase()} GEM`, 'game-reward-caption'));
        rewards.append(item);
      }
    }
    detail.append(rewards);
    if (definition.competition) detail.append(text('p', '3 RUNS · 60 SECONDS', 'game-level-record-title'));
    else if (campaignHasTimeTrial(definition)) {
      const times = progress?.trialTimes ?? (progress?.bestTime !== undefined ? [progress.bestTime] : []);
      const records = element('div', 'game-level-records');
      records.append(text('h3', 'BEST TIMES', 'game-level-record-title'));
      for (let i = 0; i < 3; i++) {
        const row = element('div', 'game-level-record');
        row.append(text('span', `${i + 1}.`), text('strong', times[i] === undefined ? '—:—.—' : this.formatTime(times[i]))); records.append(row);
      }
      detail.append(records);
    }
    if (this.levelSelectPlay) this.levelSelectPlay.disabled = !this.campaign.levelPlayable(key);
    this.invalidatePreCrt();
  }

  private moveLevelSelectRow(direction: number): void {
    const rows = this.navButtons.filter(button => button.dataset.levelKey && !button.disabled);
    if (!rows.length) return;
    const current = rows.findIndex(button => button.dataset.levelKey === this.levelSelectKey);
    this.selected = this.navButtons.indexOf(rows[(Math.max(0, current) + direction + rows.length) % rows.length]);
    this.syncSelection();
  }

  private playSelectedLevel(): void {
    if (this.transitionActive) return;
    const definition = campaignLevelByKey(this.levelSelectKey);
    if (!definition || !this.campaign.levelPlayable(definition.progressKey)) return;
    if (!this.pauseState?.inWarpRoom) {
      this.screen = 'confirm-level-select'; this.render();
    } else this.callbacks.onLevelSelect?.(definition.levelId);
  }

  private renderConfirmLevelSelect(): void {
    const destination = campaignLevelByKey(this.levelSelectKey);
    const card = element('div', 'game-options-card timber-card');
    const title = element('h2', 'game-panel-title'); title.textContent = t("ARE YOU SURE?");
    const warning = element('p', 'game-panel-subtitle');
    warning.textContent = t('Switch to {level}? All progress from this unfinished run will be forfeited. Saved collectibles and completed levels are kept.', { level: localize(destination?.name ?? 'another level') });
    const actions = element('div', 'game-menu-list');
    actions.append(this.button("CANCEL", () => this.goBack()), this.button("SWITCH LEVEL", () => {
      if (destination && this.campaign.levelPlayable(destination.progressKey)) this.callbacks.onLevelSelect?.(destination.levelId);
    }, 'danger'));
    card.append(title, warning, actions); this.panel.append(card);
  }

  private backHint(): HTMLElement {
    const back = element('button', 'game-menu-button'); back.type = 'button';
    menuHint('BACK', ['back'], back);
    back.addEventListener('click', () => { if (!this.transitionActive) this.goBack(); });
    return back;
  }

  private renderProgress(): void {
    this.renderOptions();
  }

  /** Headers and actions are fixed; only explicitly bounded content can scroll. */
  private boundMenuSegments(): void {
    for (const list of this.panel.querySelectorAll<HTMLElement>('.game-launch-card > .game-menu-list, .game-pause-actions .game-menu-list'))
      list.classList.add('game-scroll-segment');
    for (const card of this.panel.querySelectorAll<HTMLElement>('.game-slot-card, .game-options-card, .game-results-card')) {
      const content = card.querySelector<HTMLElement>('.game-save-slots, .game-toggle-list, .game-results-tally');
      if (content) content.classList.add('game-scroll-segment');
    }
  }

  private renderOptions(): void {
    const card = element("div", "game-options-card timber-card");
    const title = element("h2", "game-panel-title");
    title.textContent = t("OPTIONS");
    const toggles = element("div", "game-menu-list game-toggle-list");
    const promptStyle = this.button("", () => {
      const index = inputPrompts.controllerOverride === null ? -1 : CONTROLLER_FAMILIES.indexOf(inputPrompts.controllerOverride);
      inputPrompts.setControllerOverride(CONTROLLER_FAMILIES[index + 1] ?? null);
      syncPromptStyle(); this.invalidatePreCrt();
    });
    promptStyle.classList.add("game-toggle", "game-prompt-style");
    promptStyle.innerHTML = `<span>${t('PROMPT STYLE')}</span><strong></strong>`;
    const syncPromptStyle = () => {
      const selected = inputPrompts.controllerOverride;
      promptStyle.querySelector("strong")!.textContent = selected ? ({ps4:'PS4',ps5:'PS5',xbox:'XBOX',steamdeck:'DECK',switch:'SWITCH'}[selected]) : t("AUTO");
      promptStyle.setAttribute("aria-label", `Controller prompts: ${selected ? PROMPT_FAMILY_NAMES[selected] : 'Automatic'}. Activate to change.`);
    };
    syncPromptStyle();
    const language = this.button('', () => {
      this.screen = 'language';
      this.render();
    });
    language.classList.add('game-toggle', 'game-language');
    language.dataset.submenu = 'language';
    const languageLabel = element('span');
    languageLabel.textContent = t('Language');
    const languageName = element('strong');
    languageName.lang = getLanguage();
    languageName.textContent = LANGUAGES[getLanguage()];
    language.append(languageLabel, languageName);
    toggles.append(language);
    if (this.previousScreen === 'launch' || this.pauseState?.inWarpRoom) {
      const description = element('p', 'game-panel-subtitle');
      const modeButton = this.button('', () => {
        const next = this.callbacks.getPlayMode() === 'modern' ? 'classic' : 'modern';
        this.callbacks.onPlayMode(next);
        syncMode();
        this.invalidatePreCrt();
      });
      modeButton.classList.add('game-toggle', 'game-play-mode');
      modeButton.innerHTML = `<span>${t('PLAY MODE')}</span><strong></strong>`;
      const syncMode = (): void => {
        const mode = this.callbacks.getPlayMode();
        modeButton.querySelector('strong')!.textContent = localize(mode.toUpperCase());
        modeButton.dataset.playMode = mode;
        modeButton.setAttribute('aria-label', `Play mode: ${mode}. Activate to switch.`);
        description.textContent = mode === 'modern'
          ? t("Endless lives. Deaths are counted. No Game Over.")
          : t("Limited lives. You get one last try at zero.");
      };
      syncMode();
      toggles.append(modeButton, description);
    }
    const guideButton = this.button('TRICK GUIDE', () => {
      this.trickGuidePage = 0;
      this.screen = 'trick-guide';
      this.render();
    });
    guideButton.dataset.submenu = 'trick-guide';
    toggles.append(
      this.volumeSlider(t("SFX"), "sfxVolume"),
      this.volumeSlider(t("MUSIC"), "musicVolume"),
      this.toggleButton(t("CRT"), this.callbacks.getCrtEnabled(), (enabled) => {
        this.callbacks.onCrtEnabled(enabled);
        return enabled;
      }),
      (() => {
        const modes = [480, 720, 1080, "max"] as const;
        const button = this.button("", () => {
          const current = this.callbacks.getRenderResolution();
          const next = current === "custom" ? modes[0]
            : modes[(modes.indexOf(current) + 1) % modes.length];
          this.callbacks.onRenderResolution(next);
          sync();
          this.invalidatePreCrt();
        });
        button.classList.add("game-toggle", "game-resolution");
        button.innerHTML = `<span>${t('RESOLUTION')}</span><strong></strong>`;
        const sync = () => this.syncRenderResolutionButton(button);
        sync();
        return button;
      })(),
      promptStyle,
      guideButton,
    );
    card.append(title, toggles);
    // Prompt style is constructed before its synchronizer; navigate in the
    // visible order rather than the order those controls were constructed.
    this.navButtons = [...toggles.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input[type="range"]')];
    const layout = element("div", "game-options-layout");
    layout.append(card, this.progressCard()); this.panel.append(layout);
  }

  private renderLanguages(): void {
    const card = element('section', 'game-options-card game-language-card timber-card');
    const title = element('h2', 'game-panel-title');
    title.textContent = t('Language');
    const list = element('div', 'game-menu-list game-toggle-list');
    for (const code of languageCodes) {
      const button = this.button(LANGUAGES[code], () => {
        setLanguage(code);
        this.goBack();
      });
      button.lang = code;
      button.dataset.language = code;
      button.setAttribute('aria-pressed', String(code === getLanguage()));
      list.append(button);
      if (code === getLanguage()) this.selected = this.navButtons.indexOf(button);
    }
    card.append(title, list);
    this.panel.append(card);
  }

  private changeTrickGuidePage(delta: number): void {
    this.trickGuide?.change(delta);
  }

  private renderTrickGuide(): void {
    const guide = element('section', 'game-trick-guide');
    const title = element('h2', 'game-panel-title'); title.textContent = t("TRICK GUIDE");
    const pager = element('div', 'game-trick-pager');
    const previous = this.button('◀', () => this.changeTrickGuidePage(-1));
    previous.setAttribute('aria-label', "Previous trick page");
    const next = this.button('▶', () => this.changeTrickGuidePage(1));
    next.setAttribute('aria-label', "Next trick page");
    const page = element('span');
    pager.append(previous, page, next);
    const content = element('div', 'game-trick-content');
    guide.append(title, pager, content); this.panel.append(guide);
    this.trickGuide = new TrickGuidePagination(content, page, index => {
      this.trickGuidePage = index;
      this.invalidatePreCrt();
    }, this.trickGuidePage);
  }

  private renderGameOver(): void {
    const wrap = element("div", "game-over-layout");
    const fallback = element("div", "game-over-mask-fallback");
    fallback.setAttribute("aria-hidden", "true");
    const content = element("div", "game-over-copy");
    const title = element("h2", "game-over-title");
    title.textContent = t("GAME OVER");
    const question = element("p", "game-over-question");
    question.textContent = t("RETRY LEVEL?");
    const list = element("div", "game-menu-list game-over-actions");
    list.append(
      this.button("YES", this.callbacks.onGameOverRetry),
      this.button("NO", this.callbacks.onGameOverQuit, "danger"),
    );
    content.append(title, question, list);
    wrap.append(fallback, content);
    this.panel.appendChild(wrap);
  }

  private renderResults(state: ResultsScreenState): void {
    this.claimModalFocus();
    this.cancelScheduledFocus();
    this.root.hidden = false;
    document.body.classList.add("game-shell-modal", "game-shell-results");
    document.body.classList.remove("game-shell-paused");
    this.screen = "results";
    this.panel.className = "game-shell-panel game-screen-results";
    this.root.setAttribute(
      "aria-label",
      state.kind === "time-trial" ? "Time trial results" : "Run results",
    );
    this.panel.replaceChildren();
    this.pointerSelectionArmed = false;
    this.thumbnail = null;
    this.thumbnailCaptured = false;
    this.root.classList.remove("pause-thumbnail-pending");
    this.requestGameplayFrame();
    this.navButtons = [];
    this.selected = 0;

    const card = element(
      "div",
      `game-results-card game-results-${state.kind} timber-card`,
    );
    const eyebrow = element("div", "game-eyebrow");
    eyebrow.textContent = state.kind === "time-trial"
      ? t("TIME TRIAL COMPLETE")
      : state.firstClear
        ? t("COURSE CLEAR")
        : t("RUN COMPLETE");
    const title = element("h2", "game-results-title");
    title.textContent = localize(state.levelName);
    const tally = element(
      "div",
      `game-results-tally game-results-tally-${state.kind}`,
    );
    if (state.kind === "time-trial") {
      const bestTimes = state.bestTimes.filter((time) => Number.isFinite(time) && time >= 0).sort((a, b) => a - b).slice(0, 3);
      const targets = state.medalTimes ?? defaultMedalTimes(state.relicTarget);
      const medal = medalForTime(state.actualTime, targets);
      tally.innerHTML = `
        <div class="game-results-run-time"><span>${t("YOUR TIME")}</span><strong>${this.formatTime(state.actualTime)}</strong></div>
        <div class="game-results-medal"><span>${t("MEDAL")}</span></div>
        ${TIME_MEDALS.map(tier => `<div><span>${localize(`${tier.toUpperCase()} TARGET`)}</span><strong>${this.formatTime(targets[tier])}</strong></div>`).join("")}
        <div><span>${t("BOXES")}</span><strong>${state.boxes} / ${state.totalBoxes}</strong></div>
        <div class="game-results-bests"><span>${t("YOUR BEST TIMES")}</span><strong>${bestTimes.map((time) => this.formatTime(time)).join(" · ") || "—"}</strong></div>`;
      tally.querySelector('.game-results-medal')?.append(rewardSlot('medal', !!medal, medal));
    } else {
      tally.innerHTML = state.boss
        ? `
        <div><strong>${t("BOSS DEFEATED")}</strong></div>`
        : `
        <div><span>${t("BOXES")}</span><strong>${state.boxes} / ${state.totalBoxes}</strong></div>`;
      if (state.timeTrialUnlocked) {
        const trial = element("div", "game-results-trial-unlocked");
        trial.innerHTML = `<span>${t("TIME TRIAL UNLOCKED")}</span><strong>${t("GOLD TARGET")} ${this.formatTime(state.medalTimes?.gold ?? state.relicTarget ?? CAMPAIGN_TIME_RELIC_TARGET_SECONDS)}</strong>`;
        tally.appendChild(trial);
      }
    }
    const rewardNames = state.kind === "time-trial"
      ? (() => { const medal = medalForTime(state.actualTime, state.medalTimes ?? defaultMedalTimes(state.relicTarget)); return medal ? [`${medal} medal`] : []; })()
      : [state.crystal && "Crystal", state.boxGem && "Box gem", state.comboGem && "Secret gem"].filter(Boolean);
    // A boss fight has nothing to collect: name the win rather than report missing rewards.
    card.setAttribute("aria-label", state.kind === "normal" && state.boss ? t("BOSS DEFEATED")
      : rewardNames.length ? `Rewards earned: ${rewardNames.join(", ")}` : "No new collectibles earned");
    const actions = element("div", "game-menu-list game-results-actions");
    actions.append(
      this.button("RETRY LEVEL", this.callbacks.onResultsRetry),
      this.button("CONTINUE", this.callbacks.onResultsContinue),
    );
    card.append(eyebrow, title, tally);
    card.append(actions);
    this.panel.appendChild(card);
    const hints = element('footer', 'game-menu-hints');hints.append(menuHint('SELECT',['confirm']));this.panel.append(hints);
    this.boundMenuSegments();
    this.observePreCrtLayout();
    this.syncVortexBodyClass();
    this.syncSelection();
    this.seedGamepad();
  }

  private progressCard(): HTMLElement {
    const totals = this.campaign.totals();
    const card = element("div", "game-progress-card timber-card");
    const head = element("div", "game-progress-head");
    const title = element("h2");
    title.textContent = t("COLLECTIBLES");
    const percent = element("strong");
    percent.textContent = `${totals.percent}%`;
    head.append(title, percent);
    const grid = element("div", "game-progress-grid");
    for (const [kind, count, max] of [['crystal', totals.crystals, totals.maxCrystals], ['gem', totals.gems, totals.maxGems], ['medal', totals.relics, totals.maxRelics], ['cup', totals.cups, totals.maxCups]] as const) {
      const cell = element('div'); const countNode = element('strong'); countNode.textContent = `${count}/${max}`;
      const caption = element('small'); caption.textContent = localize({crystal:'CRYSTALS',gem:'GEMS',medal:'MEDALS',cup:'CUPS'}[kind]);
      cell.append(rewardSlot(kind, count > 0), countNode, caption); grid.append(cell);
    }
    const cleared = element("p", "game-progress-cleared");
    cleared.textContent = t('{cleared} OF {total} LEVELS CLEARED', { cleared: totals.cleared, total: totals.maxLevels });
    const coloured = element('section', 'game-coloured-collection');
    coloured.setAttribute('aria-label', t("COLOURED GEMS"));
    const colouredTitle = element('h3', 'game-coloured-title'); colouredTitle.textContent = t("COLOURED GEMS");
    const sockets = element('div', 'game-coloured-sockets');
    for (const colour of Object.keys(COLOURED_GEMS) as ColouredGemColour[]) {
      const earned = CAMPAIGN_LEVELS.some(level => !level.placeholder && level.colouredGem === colour && this.campaign.colouredGemEarned(level.levelId));
      sockets.append(rewardSlot(colour, earned));
    }
    coloured.append(colouredTitle, sockets);
    card.append(head, grid, coloured, cleared);
    return card;
  }

  private volumeSlider(label: string, key: keyof GameAudioOptions): HTMLLabelElement {
    const row = element('label', 'game-menu-button game-toggle game-volume');
    const name = element('span'); name.textContent = label;
    const value = element('strong'); value.setAttribute('aria-hidden', 'true');
    const control = element('span', 'game-volume-control');
    const track = element('span', 'game-volume-track'); track.setAttribute('aria-hidden', 'true');
    for (let step = 0; step < AUDIO_VOLUME_STEPS; step++) track.append(element('i'));
    const thumb = element('span', 'game-volume-thumb'); track.append(thumb);
    const input = element('input', 'game-volume-input');
    input.type = 'range'; input.min = '0'; input.max = String(AUDIO_VOLUME_STEPS); input.step = '1';
    input.value = String(Math.round(this.options[key] * AUDIO_VOLUME_STEPS));
    input.setAttribute("aria-label", label);
    const sync = (): void => {
      const step = Number(input.value);
      value.textContent = String(step);
      input.setAttribute('aria-valuetext', step === 0 ? 'Muted' : `${step} of ${AUDIO_VOLUME_STEPS}`);
      track.style.setProperty('--volume-position', `${step / AUDIO_VOLUME_STEPS * 100}%`);
      [...track.querySelectorAll('i')].forEach((tick, index) => tick.classList.toggle('filled', index < step));
      this.invalidatePreCrt();
    };
    input.addEventListener('input', () => {
      if (this.transitionActive || this.startupLoading) return;
      this.options[key] = Number(input.value) / AUDIO_VOLUME_STEPS;
      sync();
      this.callbacks.onAudioOptions({ ...this.options });
    });
    row.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch' && this.pointerSelectionArmed) this.selectPointerButton(input);
    });
    input.addEventListener('pointerdown', () => this.selectPointerButton(input));
    input.addEventListener('focus', () => this.selectPointerButton(input));
    control.append(track, input); row.append(name, value, control);
    this.navButtons.push(input); sync();
    return row;
  }

  private selectedVolumeSlider(): HTMLInputElement | null {
    const selected = this.navButtons[this.selected];
    return selected instanceof HTMLInputElement && selected.type === 'range' ? selected : null;
  }

  private adjustVolume(delta: number): void {
    const input = this.selectedVolumeSlider();
    if (!input) return;
    input.value = String(Math.max(0, Math.min(AUDIO_VOLUME_STEPS, Number(input.value) + delta)));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  private toggleButton(
    label: string,
    on: boolean,
    mutate: (enabled: boolean) => boolean,
  ): HTMLButtonElement {
    let active = on;
    const button = this.button("", () => {
      active = mutate(!active);
      button.setAttribute("aria-pressed", String(active));
      button.querySelector("strong")!.textContent = active ? t("ON") : t("OFF");
      button.classList.toggle("toggle-off", !active);
      this.invalidatePreCrt();
    });
    button.classList.add("game-toggle");
    button.setAttribute("aria-pressed", String(on));
    button.innerHTML = `<span>${label}</span><strong>${on ? t("ON") : t("OFF")}</strong>`;
    button.classList.toggle("toggle-off", !on);
    return button;
  }

  private englishButton(text: string, action: () => void): HTMLButtonElement {
    const button = this.button('', action);
    button.lang = 'en';
    button.translate = false;
    button.textContent = text;
    return button;
  }

  private button(label: string, action: () => void, tone = ""): HTMLButtonElement {
    const button = element("button", `game-menu-button${tone ? ` ${tone}` : ""}`);
    button.type = "button";
    button.textContent = localize(label);
    button.addEventListener("click", () => {
      if (button.disabled || this.transitionActive || this.startupLoading) return;
      action();
    });
    button.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "touch" && this.pointerSelectionArmed) this.selectPointerButton(button);
    });
    button.addEventListener("pointerdown", () => this.cancelScheduledFocus());
    button.addEventListener("focus", () => {
      const index = this.navButtons.indexOf(button);
      if (index >= 0 && index !== this.selected) {
        this.selected = index;
        this.syncSelection(false);
      }
    });
    this.navButtons.push(button);
    return button;
  }

  private selectPointerButton(target: HTMLElement): void {
    this.cancelScheduledFocus();
    const button = target.querySelector<HTMLInputElement>('.game-volume-input') ?? target;
    const index = this.navButtons.findIndex(control => control === button);
    if (index < 0 || index === this.selected || this.navButtons[index].disabled) return;
    this.selected = index;
    this.syncSelection(false);
  }

  /** A tool bookmark exposes its controls without changing the saved debug preference. */
  showDeveloperTools(): void {
    if (!this.debugVisible) this.toggleDeveloperChrome(false);
  }

  /** Pause and M share one persisted switch, including debug focus ownership. */
  toggleDeveloperChrome(persist = true): void {
    const restoreMenuFocus = this.isDeveloperChromeTarget(document.activeElement);
    this.debugVisible = !this.debugVisible;
    this.callbacks.onDeveloperChromeChange?.(this.debugVisible);
    document.body.classList.toggle("game-debug-hidden", !this.debugVisible);
    document.body.classList.toggle("game-debug-visible", this.debugVisible);
    if (persist) localStorage.setItem("solProtoDebugChrome", this.debugVisible ? "visible" : "hidden");
    this.root.setAttribute("aria-modal", String(!this.debugVisible));
    const button = this.panel.querySelector<HTMLButtonElement>(".game-debug-toggle");
    if (button) {
      button.textContent = this.debugVisible ? "HIDE DEBUG MENUS" : "SHOW DEBUG MENUS";
      button.setAttribute("aria-pressed", String(this.debugVisible));
    }
    if (this.debugVisible) this.cancelScheduledFocus();
    if (this.screen) {
      this.claimModalFocus();
      if (!this.debugVisible && restoreMenuFocus) {
        // Hiding chrome can expose the stationary pointer over a menu row,
        // cancelling queued pointer/keyboard focus. Restore this focus now.
        this.syncSelection(false);
        this.navButtons[this.selected]?.focus({ preventScroll: true });
      }
    }
    this.invalidatePreCrt();
  }

  private onKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const editing = target && !target.matches('.game-volume-input') && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
    if (editing && !(event.code === "KeyM" && target instanceof HTMLInputElement && ["checkbox", "range", "button"].includes(target.type))) return;
    if (event.code === "KeyM" && !event.repeat) {
      this.toggleDeveloperChrome();
      return;
    }
    if (this.isDeveloperChromeTarget(target)) return;
    if (!this.screen || this.isLoading || event.repeat) return;
    // With developer chrome exposed, let native Tab leave the roving GameFlow
    // buttons and reach those real controls. Arrows/gamepad still own the menu.
    if (this.debugVisible && event.code === "Tab") return;
    if (['Enter','Space','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyA','KeyD','KeyW','KeyS','KeyQ']
      .includes(event.code) && this.skipTitleIntro()) {
      event.preventDefault();
      return;
    }
    // Gameplay Input deliberately ignores native form controls. Retain the
    // usual Back/pause shortcuts while one of our sliders owns DOM focus.
    if (target?.matches('.game-volume-input') && (event.code === INPUT_BINDINGS.back.key || event.code === INPUT_BINDINGS.pause.key)) {
      event.preventDefault(); this.handlePauseToggle(); return;
    }
    if (this.selectedVolumeSlider() && ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Home', 'End'].includes(event.code)) {
      event.preventDefault();
      this.adjustVolume(event.code === 'Home' ? -AUDIO_VOLUME_STEPS : event.code === 'End' ? AUDIO_VOLUME_STEPS : ['ArrowLeft', 'KeyA'].includes(event.code) ? -1 : 1);
      return;
    }
    if (event.code === "Tab") {
      event.preventDefault();
      this.moveSelection(event.shiftKey ? -1 : 1);
      return;
    }
    if (this.isSaveGrid() && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS'].includes(event.code)) {
      event.preventDefault();
      this.moveSaveGrid(['ArrowLeft','KeyA'].includes(event.code) ? -1 : ['ArrowRight','KeyD'].includes(event.code) ? 1 : 0,
        ['ArrowUp','KeyW'].includes(event.code) ? -1 : ['ArrowDown','KeyS'].includes(event.code) ? 1 : 0);
      return;
    }
    if (this.screen === 'trick-guide' && ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(event.code)) {
      event.preventDefault(); this.changeTrickGuidePage(['ArrowLeft', 'KeyA'].includes(event.code) ? -1 : 1); return;
    }
    if (this.screen === 'level-select' && ['ArrowLeft','ArrowRight','KeyA','KeyD','ArrowUp','ArrowDown','KeyW','KeyS'].includes(event.code)) {
      event.preventDefault();
      if (['ArrowLeft','KeyA'].includes(event.code)) this.changeLevelSelectIsland(-1);
      else if (['ArrowRight','KeyD'].includes(event.code)) this.changeLevelSelectIsland(1);
      else this.moveLevelSelectRow(['ArrowUp','KeyW'].includes(event.code) ? -1 : 1);
      return;
    }
    if (["ArrowUp", "ArrowLeft", "KeyW", "KeyA"].includes(event.code)) {
      event.preventDefault();
      this.moveSelection(-1);
    } else if (["ArrowDown", "ArrowRight", "KeyS", "KeyD"].includes(event.code)) {
      event.preventDefault();
      this.moveSelection(1);
    } else if (["Enter", "Space"].includes(event.code)) {
      event.preventDefault();
      this.activateSelection();
    } else if (event.code === "KeyQ") {
      event.preventDefault();
      this.goBack();
    }
  }

  private readGamepad(): typeof this.previousPad {
    let pad: Gamepad | null = inputPrompts.gamepad;
    if (!pad && navigator.getGamepads) {
      let pads: (Gamepad | null)[] = [];
      try { pads = navigator.getGamepads(); } catch { /* keyboard-only browser policy */ }
      for (let i = 0; i < pads.length; i++) {
        if (pads[i]?.connected) {
          pad = pads[i];
          break;
        }
      }
    }
    return {
      up: (pad?.axes[1] ?? 0) < -0.55 || pad?.buttons[12]?.pressed === true,
      down: (pad?.axes[1] ?? 0) > 0.55 || pad?.buttons[13]?.pressed === true,
      left: (pad?.axes[0] ?? 0) < -0.55 || pad?.buttons[14]?.pressed === true,
      right: (pad?.axes[0] ?? 0) > 0.55 || pad?.buttons[15]?.pressed === true,
      accept: actionButtonDown(pad, 'confirm'),
      back: actionButtonDown(pad, 'back') || (this.screen === 'level-select' && this.mapDirect && actionButtonDown(pad, 'mapLevelSelect')),
    };
  }

  private seedGamepad(): void {
    Object.assign(this.previousPad, this.readGamepad());
  }

  private syncVortexBodyClass(): void {
    document.body.classList.toggle(
      "game-flow-vortex",
      this.vortexBackgroundActive,
    );
  }

  private moveSelection(direction: number): void {
    const enabled = this.navButtons.filter((button) => !button.disabled);
    if (!enabled.length) return;
    const current = enabled.indexOf(this.navButtons[this.selected]);
    const next = current < 0
      ? direction < 0 ? enabled.length - 1 : 0
      : (current + direction + enabled.length) % enabled.length;
    this.selected = this.navButtons.indexOf(enabled[next]);
    this.syncSelection();
  }

  private activateSelection(): void {
    const button = this.navButtons[this.selected];
    if (button && !button.disabled) {
      if (this.screen === 'level-select' && button.dataset.levelKey) this.playSelectedLevel();
      else button.click();
    }
  }

  private goBack(): void {
    if (this.screen === 'trick-guide' || this.screen === 'language') {
      const origin = this.screen;
      this.screen = 'options'; this.render();
      this.selected = this.navButtons.findIndex(button => button.dataset.submenu === origin);
      this.syncSelection();
    } else if (this.screen === "confirm-level-select") {
      this.screen = "level-select"; this.render();
    } else if (this.screen === "confirm-new") {
      this.returnToSaveGrid('new-slots', this.pendingNewSlot);
    } else if (this.screen === "new-slots") {
      this.screen = "launch";
      this.render();
    } else if (this.screen === "confirm-load") {
      this.returnToSaveGrid(this.loadConfirmOrigin, this.pendingLoadSlot);
    } else if (this.screen === "load-slots") {
      this.screen = this.slotOrigin === "warp" ? "save-load" : "launch";
      this.render();
    } else if (this.screen === "confirm-save") {
      this.screen = "save-load";
      this.render();
    } else if (this.screen === "confirm-quit-main" || this.screen === "save-load") {
      this.backToMapOrPause();
    } else if (this.screen === "options") {
      this.callbacks.onAudioOptions({ ...this.options });
      if (this.mapDirect) this.callbacks.onResume();
      else {
        this.screen = this.previousScreen ?? "pause";
        this.render();
      }
    } else if (this.screen === "progress" || this.screen === "level-select") {
      this.backToMapOrPause();
    } else if (this.screen === "pause") this.callbacks.onResume();
  }

  private syncSelection(focusSelected = true): void {
    if (!this.navButtons[this.selected] || this.navButtons[this.selected].disabled)
      this.selected = this.navButtons.findIndex((button) => !button.disabled);
    this.navButtons.forEach((button, index) => {
      const active = index === this.selected && !button.disabled;
      button.classList.toggle("selected", active);
      button.closest('.game-volume')?.classList.toggle('selected', active);
      button.setAttribute("tabindex", active ? "0" : "-1");
    });
    const selected = this.navButtons[this.selected];
    if (this.screen === 'level-select' && selected?.dataset.levelKey) this.updateLevelSelectChoice(selected.dataset.levelKey);
    this.cancelScheduledFocus();
    if (focusSelected && selected && !selected.disabled) {
      const segment = selected.closest<HTMLElement>('.game-scroll-segment');
      if (segment && typeof segment.getBoundingClientRect === 'function' && typeof selected.getBoundingClientRect === 'function') {
        const bounds = segment.getBoundingClientRect(), target = (selected.closest<HTMLElement>('.game-volume') ?? selected).getBoundingClientRect();
        const top = bounds.top + segment.clientTop, bottom = top + segment.clientHeight;
        if (target.top < top) segment.scrollTop -= top - target.top;
        else if (target.bottom > bottom) segment.scrollTop += target.bottom - bottom;
      }
      this.focusFrame = requestAnimationFrame(() => {
        this.focusFrame = null;
        if (
          !(this.debugVisible && this.isDeveloperChromeTarget(document.activeElement)) &&
          selected.isConnected &&
          this.navButtons[this.selected] === selected &&
          !selected.disabled
        )
          selected.focus({ preventScroll: true });
      });
    }
    updateMenuPngFocus(this.root,performance.now(),true);
    this.invalidatePreCrt();
  }

  private cancelScheduledFocus(): void {
    if (this.focusFrame === null) return;
    cancelAnimationFrame(this.focusFrame);
    this.focusFrame = null;
  }

  private observePreCrtLayout(): void {
    const observer = this.layoutObserver;
    if (!observer) return;
    observer.disconnect();
    observer.observe(this.root);
    observer.observe(this.panel);
    for (const node of this.panel.querySelectorAll<HTMLElement>(
      ".timber-card, .game-over-layout, .game-over-copy, .game-menu-button",
    ))
      observer.observe(node);
  }

  private invalidatePreCrt(): void {
    this.gameFlowSurface.invalidate();
    if (
      (this.preCrtComposited || this.preCrtHandoffPending) &&
      this.screen
    )
      this.requestGameplayFrame();
  }

  private formatTime(time: number): string {
    const minutes = Math.floor(time / 60);
    const seconds = time - minutes * 60;
    return `${minutes}:${seconds.toFixed(2).padStart(5, "0")}`;
  }

  private screenLabel(): string {
    switch (this.screen) {
      case "launch": return "Main menu";
      case "new-slots": return "New game save slots";
      case "load-slots": return "Load game save slots";
      case "confirm-new": return `Replace save slot ${this.pendingNewSlot}`;
      case "save-load": return "Island Map save and load menu";
      case "confirm-save": return `Save game slot ${this.campaign.activeSlot ?? ""}`.trim();
      case "confirm-load": return `Load save slot ${this.pendingLoadSlot}`;
      case "confirm-quit-main": return "Quit to main menu confirmation";
      case "pause": return "Pause menu";
      case "progress": return "Campaign progress";
      case "level-select": return this.pauseState?.inWarpRoom ? "Level stats" : "Level select";
      case "confirm-level-select": return "Switch level confirmation";
      case "options": return "Game options";
      case "trick-guide": return "Trick guide";
      case "language": return LANGUAGES[getLanguage()];
      case "gameover": return "Game over";
      case "results": return "Run results";
      default: return "Game menu";
    }
  }

  private claimModalFocus(): void {
    if (!this.focusBeforeModal)
      this.focusBeforeModal = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    this.root.setAttribute("aria-modal", String(!this.debugVisible));
    for (const child of Array.from(document.body.children)) {
      if (
        !(child instanceof HTMLElement) ||
        child === this.root ||
        child === this.transitionCurtain ||
        child.id === "game-startup"
      )
        continue;
      if (this.debugVisible && this.isDeveloperChromeHost(child)) {
        this.restoreModalElement(child);
        continue;
      }
      if (this.modalAriaHidden.has(child)) continue;
      this.modalAriaHidden.set(child, child.getAttribute("aria-hidden"));
      child.setAttribute("aria-hidden", "true");
      if (!child.inert) {
        child.inert = true;
        this.inertedElements.push(child);
      }
    }
  }

  private restoreModalElement(element: HTMLElement): void {
    if (this.modalAriaHidden.has(element)) {
      const previous = this.modalAriaHidden.get(element) ?? null;
      if (previous === null) element.removeAttribute("aria-hidden");
      else element.setAttribute("aria-hidden", previous);
      this.modalAriaHidden.delete(element);
    }
    const inertIndex = this.inertedElements.indexOf(element);
    if (inertIndex >= 0) {
      element.inert = false;
      this.inertedElements.splice(inertIndex, 1);
    }
  }

  private isDeveloperChromeHost(element: HTMLElement): boolean {
    return (
      element.matches(DEBUG_CHROME_SELECTOR) ||
      element.querySelector(DEBUG_CHROME_SELECTOR) !== null
    );
  }

  private isDeveloperChromeTarget(target: EventTarget | null): boolean {
    return (
      target instanceof Element &&
      target.closest(DEBUG_CHROME_SELECTOR) !== null
    );
  }

  private releaseModalFocus(): void {
    for (const element of this.inertedElements) element.inert = false;
    this.inertedElements = [];
    for (const [element, previous] of this.modalAriaHidden) {
      if (previous === null) element.removeAttribute("aria-hidden");
      else element.setAttribute("aria-hidden", previous);
    }
    this.modalAriaHidden.clear();
    if (!this.isDeveloperChromeTarget(document.activeElement)) this.focusBeforeModal?.focus({ preventScroll: true });
    this.focusBeforeModal = null;
  }

  private injectStyle(): void {
    const style = document.createElement("style");
    style.textContent = `
      :root {
        --game-ink: #29150d;
        --game-paper: #e7ad55;
        --game-paper-light: #ffd37d;
        --game-paper-dark: #a75b27;
        --game-orange: #ff8b20;
        --game-yellow: #ffd531;
        --game-green: #79e444;
        --game-blue: #52c9f4;
      }
      .game-shell {
        position: fixed; z-index: 60; inset: 0; overflow: hidden;
        color: #fff7d6; cursor: none; pointer-events: none;
        font-family: Roo, Impact, 'Arial Black', sans-serif;
      }
      .game-shell, .game-shell * { box-sizing: border-box; }
      .game-shell[hidden] { display: none !important; }
      .game-shell::before {
        content: ''; position: absolute; inset: 0; z-index: -2;
        background: radial-gradient(circle at 50% 38%, rgba(31,58,100,.26), rgba(3,5,12,.86) 66%, #020308 100%);
      }
      /* The semantic DOM remains fully laid out and its buttons remain the real
         hit plane. The handoff class is added only after the cached surface has
         drawn in the same task, so there is never a two-image opacity crossfade. */
      .game-shell.precrt-composited::before { opacity: 0; }
      .game-shell.precrt-composited .game-shell-panel { opacity: 0; }
      .game-shell.precrt-composited .game-shell-panel,
      .game-shell.precrt-composited .game-over-mask-fallback { transition: none; }
      .game-shell.precrt-composited .game-menu-button:focus-visible { outline: none; }
      .game-shell.pause-thumbnail-pending .game-shell-panel { opacity: 0; transition: none; }
      body.game-flow-vortex .game-shell::before {
        background: radial-gradient(circle at 50% 43%, rgba(4,5,14,.08), rgba(3,5,12,.34) 62%, rgba(2,3,8,.72) 100%);
      }
      body.game-shell-results .game-shell::before { background: transparent; backdrop-filter: none; }
      .game-shell-panel { position: absolute; inset: 0; display: grid; place-items: center; overflow: hidden; padding: max(18px, env(safe-area-inset-top)) max(18px, env(safe-area-inset-right)) max(18px, env(safe-area-inset-bottom)) max(18px, env(safe-area-inset-left)); box-sizing: border-box; pointer-events: none; transition: none; }
      .timber-card {
        position: relative; border: 5px solid #5d2d17; border-radius: 15px 10px 17px 12px;
        background:
          linear-gradient(92deg, transparent 0 12%, rgba(92,42,15,.1) 12.4% 13%, transparent 13.3% 58%, rgba(92,42,15,.08) 58.5% 59%, transparent 59.4%),
          linear-gradient(180deg, var(--game-paper-light), var(--game-paper) 56%, var(--game-paper-dark));
        color: var(--game-ink); box-shadow: inset 0 3px 0 rgba(255,255,255,.35), inset 0 -8px 0 rgba(87,36,13,.16), 0 9px 0 #35190f, 0 18px 40px rgba(0,0,0,.62); pointer-events: auto; transform: none;
      }
      .timber-card::before, .timber-card::after { content: ''; position: absolute; pointer-events: none; background: #8a491f; border: 2px solid #4a230f; border-radius: 50%; width: 9px; height: 9px; box-shadow: inset 1px 1px 0 #d98a42; }
      .timber-card::before { top: 9px; left: 10px; }
      .timber-card::after { right: 10px; bottom: 9px; }
      .game-eyebrow { color: #703315; font: 400 clamp(14px, 1.6vw, 21px)/1 Roo, Impact, sans-serif; letter-spacing: .12em; text-align: center; }
      .game-launch-card { width: min(520px, 90vw); padding: clamp(24px, 5vh, 48px) clamp(25px, 6vw, 64px) 24px; }
      .game-logo { margin: 5px 0 24px; display: grid; text-align: center; line-height: .72; }
      .game-logo span { font-size: clamp(36px, 8vw, 72px); color: var(--game-yellow); }
      .game-logo strong { font-size: clamp(52px, 9vw, 90px); color: #ef4b2c; }
      .game-menu-list { display: flex; flex-direction: column; align-items: stretch; gap: 7px; }
      .game-menu-button { position: relative; min-height: 48px; border: 0; background: transparent; color: #63230e; font: 400 clamp(24px, 3.5vw, 38px)/1 Roo, Impact, sans-serif; letter-spacing: .035em; text-shadow: 0 2px 0 rgba(255,235,151,.6); cursor: none; pointer-events: auto; transition: none; transform: none; }
      .game-menu-button::before { content: ''; position: absolute; left: 2px; top: 50%; width: 0; height: 0; opacity: 0; border-top: 10px solid transparent; border-bottom: 10px solid transparent; border-left: 17px solid #218d3c; transform: translate(0, -50%); filter: drop-shadow(1px 1px 0 #103514); transition: none; }
      .game-menu-button.selected { color: #f05a20; transform: none; filter: drop-shadow(0 2px 0 #fff0a3); }
      .game-menu-button.selected:not(.game-save-slot) { background: rgba(255,244,183,.22); box-shadow: inset 0 0 0 2px rgba(240,90,32,.40); }
      .game-menu-button.selected::before { opacity: 1; }
      .game-menu-button:focus-visible { outline: none; }
      .game-menu-button.danger { color: #9a281b; }
      .game-menu-button:disabled { color: #462416; opacity: .34; filter: none; }
      .game-launch-card .game-menu-button { color: #fff4d6; text-shadow: none; }
      .game-launch-card .game-menu-button.selected { color: #ffe786; filter: none; background: transparent; box-shadow: none; }
      .game-input-hint { margin: 20px 0 0; text-align: center; color: #6e3a20; font: 700 12px/1.4 ui-monospace, Menlo, monospace; letter-spacing: .06em; }
      .game-slot-card { width: min(700px, 92vw); padding: 30px clamp(22px, 5vw, 54px); }
      .game-panel-title { margin: 0; text-align: center; color: #f05a20; font: 400 clamp(40px, 7vw, 70px)/1 Roo, Impact, sans-serif; -webkit-text-stroke: 2px #6c2512; paint-order: stroke fill; }
      .game-panel-subtitle { margin: 8px 0 22px; text-align: center; color: #68341c; font: 700 14px/1.4 ui-monospace, Menlo, monospace; }
      .game-save-slots { display: grid; gap: 10px; }
      .game-save-slot { min-height: 90px; padding: 13px 24px; border: 3px solid #7f3c1b; border-radius: 9px 13px 8px 12px; background: rgba(255,226,147,.28); text-align: left; }
      .game-save-slot::before { left: -25px; }
      .game-save-slot.selected { transform: none; background: rgba(255,244,183,.68); }
      .game-save-slot-inner { display: grid; grid-template-columns: 1fr auto; gap: 5px 18px; width: 100%; }
      .game-slot-number { font-size: clamp(24px, 4vw, 35px); }
      .game-slot-detail { align-self: end; text-align: right; font-size: clamp(16px, 2.6vw, 24px); color: #7a3218; }
      .game-slot-date { grid-column: 1 / -1; font: 700 11px/1.2 ui-monospace, Menlo, monospace; color: #754a2c; }
      .game-secondary-action { margin-top: 16px; }
      .game-pause-layout { width: min(1080px, 96vw); max-height: calc(100vh - 36px); display: grid; grid-template-columns: minmax(280px, 1.1fr) minmax(250px, .72fr); grid-template-rows: auto auto; gap: 20px; align-items: start; }
      .game-pause-preview { padding: 10px 10px 18px; }
      .game-pause-thumbnail { display: block; width: 100%; aspect-ratio: 16/9; object-fit: cover; background: #090b12; border: 4px solid #54280f; box-sizing: border-box; }
      .game-preview-name { margin: 12px 4px 0; text-align: center; color: #f06420; font-size: clamp(27px, 4vw, 46px); line-height: 1; }
      .game-pause-actions { padding: 24px 42px 28px; align-self: stretch; display: flex; flex-direction: column; justify-content: center; }
      .game-pause-actions .game-eyebrow { margin-bottom: 18px; }
      .game-progress-card { grid-column: 1 / -1; padding: 18px 28px 22px; }
      .game-progress-head { display: flex; justify-content: space-between; align-items: baseline; }
      .game-progress-head h2 { margin: 0; color: #693014; font-size: clamp(24px, 3vw, 37px); }
      .game-progress-head strong { color: #f06420; font-size: clamp(42px, 6vw, 68px); line-height: .8; -webkit-text-stroke: 1px #652211; paint-order: stroke fill; }
      .game-progress-bar { height: 14px; margin: 12px 0 15px; padding: 3px; background: #6f3218; border-radius: 10px; box-shadow: inset 0 2px 3px #351509; }
      .game-progress-bar span { display: block; height: 100%; min-width: 3px; border-radius: 7px; background: linear-gradient(90deg, #62cf37, #e8e82f); box-shadow: 0 0 8px rgba(137,237,64,.8); }
      .game-progress-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
      .game-progress-grid div { display: grid; grid-template-columns: auto 1fr; align-items: center; column-gap: 9px; }
      .game-progress-grid > div > span:not(.game-reward-slot) { grid-row: 1 / 3; font-size: 32px; color: #9a4ce6; }
      .game-progress-grid strong { font-size: 24px; color: #71321a; }
      .game-progress-grid small { font: 800 11px/1 ui-monospace, Menlo, monospace; color: #70492c; }
      .game-progress-cleared { margin: 12px 0 0; text-align: right; color: #754425; font: 800 11px/1 ui-monospace, Menlo, monospace; }
      .game-progress-layout { width: min(1050px, 94vw); display: grid; grid-template-columns: .72fr 1.28fr; gap: 18px; align-items: start; }
      .game-progress-layout > .game-progress-card { grid-column: 1; position: sticky; top: 0; }
      .game-progress-ledger { grid-column: 2; padding: 22px 30px 26px; }
      .game-progress-ledger .game-panel-title { font-size: clamp(34px, 5vw, 55px); }
      .game-progress-island { margin-top: 15px; }
      .game-progress-island-name { margin: 0 0 5px; color: #218d3c; font-size: 23px; letter-spacing: .04em; }
      .game-progress-level { display: grid; grid-template-columns: minmax(150px, 1fr) auto; gap: 2px 14px; align-items: center; padding: 7px 9px; border-top: 1px solid rgba(100,55,29,.22); }
      .game-progress-level-name { color: #71321a; font-size: 19px; }
      .game-progress-level-rewards { color: #8b3cd0; font: 900 17px/1 system-ui, sans-serif; letter-spacing: .16em; }
      .game-progress-level-time { grid-column: 1 / -1; color: #70492c; font: 800 9px/1.2 ui-monospace, Menlo, monospace; }
      .game-progress-level.locked { opacity: .42; }
      .game-progress-level.boss .game-progress-level-name { color: #c74a1e; }
      .game-progress-back { width: 100%; }
      .game-options-card { width: min(590px, 91vw); padding: 32px 48px 40px; }
      .game-save-load-card { width: min(620px, 92vw); }
      .game-save-status { margin: 10px 0 4px; text-align: center; color: #68341c; font: 800 14px/1.35 ui-monospace, Menlo, monospace; letter-spacing: .05em; }
      .game-operation-status { min-height: 18px; margin: 0 0 10px; text-align: center; color: #27712c; font: 800 12px/1.35 ui-monospace, Menlo, monospace; }
      .game-operation-status.error { color: #9a281b; }
      .game-toggle { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 0 24px; }
      .game-toggle strong { color: #218d3c; flex-shrink: 0; }
      .game-toggle.toggle-off strong { color: #a52f1c; }
      .game-play-mode strong { font-size: .8em; }
      .game-over-layout { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(0,0,0,.18); overflow: hidden; }
      .game-over-layout::before { content: ''; position: absolute; inset: 0; background: radial-gradient(circle at 50% 44%, rgba(176,55,13,.18), transparent 37%), radial-gradient(ellipse at 50% 100%, #220805, transparent 48%); }
      .game-over-mask-fallback { width: min(760px, 84vw, calc(72vh * 1.15)); aspect-ratio: 1.15 / 1; background: center / min(300px, 43vw) no-repeat url('${import.meta.env.BASE_URL}crossbones.png'); filter: drop-shadow(0 0 35px rgba(255,91,19,.34)); transition: none; }
      body.game-flow-mask-ready .game-over-mask-fallback { opacity: 0; }
      .game-over-copy { position: absolute; left: 50%; bottom: max(5vh, env(safe-area-inset-bottom)); transform: translateX(-50%); width: min(840px, 94vw); display: grid; grid-template-columns: 1fr auto; gap: 5px 35px; align-items: end; }
      .game-over-title { grid-column: 1 / -1; margin: 0; text-align: center; color: #ffb42f; font: 400 clamp(54px, 10vw, 112px)/.85 Roo, Impact, sans-serif; -webkit-text-stroke: 3px #5b160d; paint-order: stroke fill; filter: drop-shadow(0 6px 0 #250807); }
      .game-over-question { margin: 0; align-self: center; text-align: right; font-size: clamp(30px, 5vw, 58px); }
      .game-over-actions { min-width: 170px; }
      .game-over-actions .game-menu-button { color: #fff; text-shadow: 0 3px 0 #111; }
      .game-over-actions .game-menu-button.selected { color: #ff9b20; }
      .game-screen-results { place-items: center end; background: linear-gradient(90deg, transparent 0 38%, rgba(3,5,10,.24) 52%, rgba(3,5,10,.85) 100%); backdrop-filter: none; }
      body.game-shell-results .tc-zone, body.game-shell-results .tc-pause { display: none !important; }
      .game-results-card { width: min(540px, 46vw); min-width: 390px; padding: 26px 34px 30px; margin-right: 4vw; }
      .game-results-title { margin: 7px 0 17px; text-align: center; color: #f05a20; font-size: clamp(32px, 4vw, 52px); line-height: 1; }
      .game-results-tally { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 13px; }
      .game-results-tally-normal { grid-template-columns: 1fr; }
      .game-results-tally div { display: grid; padding: 10px 14px; background: rgba(92,43,18,.14); border: 2px solid rgba(91,41,17,.55); border-radius: 8px; }
      .game-results-tally span { color: #714326; font: 800 11px/1.2 ui-monospace, Menlo, monospace; }
      .game-results-tally strong { color: #713019; font-size: 29px; }
      .game-results-time-trial .game-results-tally { margin: 8px 0 15px; gap: clamp(8px, 2vw, 16px); }
      .game-results-time-trial .game-results-tally div { padding: 9px 7px; text-align: center; }
      .game-results-time-trial .game-results-tally strong { min-width: 0; font-size: clamp(22px, 3vw, 32px); white-space: nowrap; }
      .game-results-tally .game-results-run-time, .game-results-tally .game-results-bests { grid-column: 1 / -1; }
      .game-results-tally .game-results-trial-unlocked { margin-top: 2px; border-color: rgba(33,141,60,.58); background: rgba(75,177,83,.12); text-align: center; }
      .game-results-trial-unlocked span { color: #27712c; }
      .game-results-trial-unlocked strong { color: #218d3c; font-size: 23px; }
      .game-results-time-trial .game-results-run-time strong { color: #ee571d; font-size: clamp(45px, 6vw, 72px); line-height: 1.1; }
      .game-results-time-trial .game-results-bests strong { margin-top: 5px; font: 800 clamp(12px, 1.35vw, 17px)/1.3 ui-monospace, Menlo, monospace; }
      .game-results-time-trial .game-results-tally { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .game-results-time-trial .game-results-run-time, .game-results-time-trial .game-results-bests { grid-column: span 2; }
      .game-results-time-trial .game-results-tally strong { font-size: clamp(16px, 2.5vw, 26px); }
      .game-results-time-trial .game-results-medal strong { font-size: clamp(16px, 2.1vw, 28px); }
      .game-results-time-trial .game-results-run-time strong { font-size: clamp(34px, 4.5vw, 60px); }
      .game-results-time-trial .game-results-bests strong { font-size: clamp(12px, 1.35vw, 17px); white-space: normal; }
      .game-results-actions { margin-top: 6px; }
      .game-cartoon-cursor { position: fixed; z-index: 90; top: 0; left: 0; width: 42px; height: 50px; pointer-events: none; opacity: 0; transform: translate3d(-100px,-100px,0); transition: opacity .12s; filter: drop-shadow(4px 5px 0 rgba(31,10,5,.65)); }
      .game-cartoon-cursor.visible { opacity: 1; }
      .game-cartoon-cursor svg { width: 100%; height: 100%; overflow: visible; }
      .game-cartoon-cursor path:first-child { fill: #ff8c22; stroke: #47190c; stroke-width: 5; stroke-linejoin: round; }
      .game-cartoon-cursor .game-cursor-shine { fill: #ffd846; stroke: none; }
      .game-transition-curtain { position: fixed; z-index: 100; inset: 0; background-color: #000; opacity: 0; pointer-events: none; transition: opacity .36s ease, background-color .36s ease; }
      .game-transition-curtain[hidden] { display: none !important; }
      .game-transition-curtain.active { opacity: 1; pointer-events: auto; }
      .game-transition-curtain.active.vortex { background-color: rgba(0,0,0,.16); }
      .game-transition-curtain.holding-loading-frame { background-color: #171526; }
      .game-loading-held-frame { position:absolute; inset:0; width:100%; height:100%; object-fit:fill; }
      .game-loading-motion { position:fixed; z-index:99; inset:0; pointer-events:none; opacity:1; transition:opacity .52s ease; }
      html[data-home-screen] .game-logo { pointer-events:auto; touch-action:none; }
      .game-loading-motion[hidden] { display:none !important; }
      .game-loading-motion.revealing { opacity:0; }
      @media (prefers-reduced-motion: reduce) { .game-loading-motion { transition:none; } }
      body.game-shell-transitioning .game-shell-panel { opacity: 0; pointer-events: none; }
      body.game-shell-transitioning .game-hud-layer,
      body.game-shell-transitioning .tc-zone,
      body.game-shell-transitioning .tc-pause,
      body.game-shell-transitioning .hud-build { opacity: 0 !important; pointer-events: none !important; }
      body.game-shell-modal .game-hud-layer, body.game-warp-room .game-hud-layer { opacity: 0 !important; pointer-events: none !important; }
      /* Only the debug drawers and their tabs cross the loading input guard.
         A fatal startup error still owns the entire viewport. */
      body.game-debug-visible #game-startup:not([data-failed]) { z-index: 100; }
      body.game-debug-visible .side-wrap { z-index: 101 !important; }
      body.game-debug-visible .hud-build,
      body.game-debug-visible .hud-capbadge,
      body.game-debug-visible [data-crt-guest-panel-host],
      body.game-debug-visible [data-render-quality-panel-host],
      body.game-debug-visible [data-skateboard-panel-host],
      body.game-debug-visible [data-spin-panel-host],
      body.game-debug-visible visual-treatment-panel,
      body.game-debug-visible .ed-panel,
      body.game-debug-visible .ed-popwrap,
      body.game-debug-visible .ed-marquee,
      body.game-debug-visible .ast-root,
      body.game-debug-visible .clab,
      body.game-debug-visible .pst { z-index: 80 !important; }
      body.game-debug-hidden .side-wrap,
      body.game-debug-hidden .hud-build,
      body.game-debug-hidden .hud-capbadge,
      body.game-debug-hidden [data-crt-guest-panel-host],
      body.game-debug-hidden [data-render-quality-panel-host],
      body.game-debug-hidden [data-skateboard-panel-host],
      body.game-debug-hidden [data-spin-panel-host],
      body.game-debug-hidden visual-treatment-panel,
      body.game-debug-hidden:not(.ed-active) .ed-panel,
      body.game-debug-hidden:not(.ed-active) .ed-popwrap,
      body.game-debug-hidden:not(.ed-active) .ed-marquee,
      body.game-debug-hidden .ast-root,
      body.game-debug-hidden .clab,
      body.game-debug-hidden .pst { display: none !important; }
      body.game-debug-hidden.game-field-studio-open .pst { display: block !important; }
      @media (pointer: coarse) {
        .game-shell { cursor: auto; }
        .game-menu-button { cursor: pointer; min-height: 56px; }
        .game-cartoon-cursor { display: none; }
      }
      @media (max-width: 760px), (max-height: 560px) {
        .game-options-card { padding: 24px; }
        .game-shell-panel { overflow: hidden; place-items: center; }
        .game-launch-card { margin: auto; }
        .game-pause-layout { height: auto; grid-template-columns: 1fr; grid-template-rows: auto; gap: 14px; }
        .game-pause-preview { width: min(92vw, 520px); box-sizing: border-box; }
        .game-pause-actions { width: min(92vw, 520px); box-sizing: border-box; }
        .game-progress-card { grid-column: 1; width: min(92vw, 520px); box-sizing: border-box; }
        .game-progress-grid { grid-template-columns: 1fr 1fr; }
        .game-progress-layout { grid-template-columns: 1fr; width: min(94vw, 620px); margin: auto; padding-block: 10px; }
        .game-progress-layout > .game-progress-card, .game-progress-ledger { grid-column: 1; position: static; width: auto; }
        .game-progress-ledger { padding: 16px 20px 20px; }
        .game-progress-level { padding-block: 5px; }
        .game-over-copy { grid-template-columns: 1fr; place-items: center; bottom: 3vh; }
        .game-over-question { text-align: center; }
        .game-over-actions { flex-direction: row; min-width: min(330px, 80vw); }
        .game-over-actions .game-menu-button { flex: 1; }
        .game-screen-results { place-items: end center; padding-bottom: 3vh; background: linear-gradient(180deg, transparent 0 30%, rgba(3,5,10,.88) 100%); }
        .game-results-card { width: min(88vw, 540px); min-width: 0; margin: 0; padding: 19px 24px 22px; }
        .game-results-title { margin: 5px 0 10px; font-size: 30px; }
        .game-results-actions { flex-direction: row; gap: 8px; }
        .game-results-actions .game-menu-button { flex: 1; min-height: 42px; font-size: 22px; padding: 6px; }
      }
      @media (min-aspect-ratio: 13/10) and (max-height: 560px) {
        .game-screen-results { place-items: center end; padding: 12px; }
        .game-results-card { width: 46vw; padding: 12px 18px; }
        .game-results-title { font-size: 27px; }
        .game-results-time-trial .game-results-tally { margin: 5px 0; gap: 5px; }
        .game-results-time-trial .game-results-tally div { padding: 5px; }
        .game-results-time-trial .game-results-run-time strong { font-size: 42px; }
      }
      @media (pointer: coarse) and (orientation: landscape) and (max-height: 560px) {
        .game-shell-panel { padding: 8px max(10px, env(safe-area-inset-right)) 8px max(10px, env(safe-area-inset-left)); }
        .game-pause-layout {
          width: min(96vw, 920px); grid-template-columns: minmax(0, 1.35fr) minmax(190px, .65fr);
          grid-template-rows: auto auto; gap: 9px;
        }
        .game-pause-preview, .game-pause-actions { width: auto; min-width: 0; }
        .game-pause-actions { padding: 10px 14px 12px; }
        .game-pause-actions .game-menu-button { min-height: 44px; padding: 4px 13px; font-size: clamp(20px, 5.5vh, 29px); }
        .game-progress-card { grid-column: 1 / -1; width: auto; padding: 10px 16px 12px; }
      }
      @media (prefers-reduced-motion: reduce) {
        .game-transition-curtain { transition-duration: .01ms !important; }
      }
      .game-menu-button.game-map-close {
        position:fixed; z-index:5; right:max(16px, env(safe-area-inset-right)); top:max(12px, env(safe-area-inset-top));
        width:48px; height:48px; min-height:48px; margin:0; padding:0; border:2px solid #e5e0cd; border-radius:10px;
        background:#243138; color:#fff7da; font:700 30px/1 Arial, sans-serif; text-align:center;
        pointer-events:auto; touch-action:manipulation; filter:none; text-shadow:none;
      }
      .game-menu-button.game-map-close.selected { background:#36515d; box-shadow:none; color:#fff7da; filter:none; }
      .game-menu-button.game-map-close::before { display:none; }
    `;
    style.textContent += MENU_THEME_CSS + menuLayoutStyle;
    document.head.appendChild(style);
  }
}
