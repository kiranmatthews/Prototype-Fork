import { bindLabel, label, t, onLanguageChange } from './i18n';
import { silverSecondaryLabel } from "./secondaryText";
import { createSecondaryTextPanel } from "./secondaryTextPanel";
import { createInputGlyph } from "./inputPromptUI";
import type { InputAction } from "./inputBindings";
import type * as THREE from "three";
import { MapLevelPresentation, mapTrialTime } from "./mapLevelPresentation";
import { COLOURED_GEMS } from './colouredGems';
import {
  CAMPAIGN_START_LEVEL_KEY, CAMPAIGN_ISLANDS,
  campaignLevelByKey, campaignHasCourseRewards, levelAllowsCrystal,
  defaultMedalTimes, earnedTimeMedal, TIME_MEDALS, type MedalTimes,
  type CampaignStore,
} from "./campaign";
import type {
  WorldMapDirections,
  WorldMapSection,
} from "./worldMapController";
import { greyboxLevelFor } from "./greyboxLevels";

export interface WorldMapUICallbacks {
  getRelicTarget?: (levelId: string) => number;
  getMedalTargets?: (levelId: string) => MedalTimes;
  onMapTap: (clientX: number, clientY: number) => void;
  onEnter: () => void;
  /** Open the selected course's greybox copy (shown only where the course has one). */
  onEnterGreybox: () => void;
  onOpenSection: (section: WorldMapSection) => void;
}

function node<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  return element;
}

export class WorldMapUI {
  private readonly root = node("section", "world-map-ui");
  private readonly islandName = node("h2", "world-map-island-name");
  private readonly levelCard = node("div", "world-map-level-card");
  private readonly levelName = node("h1", "world-map-level-name");
  private readonly trial = node("div", "world-map-trial");
  private readonly collectibleRow = node("div", "world-map-collectibles");
  private readonly enterButton = node("button", "world-map-action world-map-enter");
  private readonly greyboxButton = node("button", "world-map-action world-map-greybox");
  private selectedKey = CAMPAIGN_START_LEVEL_KEY;
  private moving = false;
  private presentation: MapLevelPresentation | null = null;

  constructor(
    private readonly campaign: CampaignStore,
    private readonly callbacks: WorldMapUICallbacks,
  ) {
    this.root.setAttribute("aria-label", "Island world map");
    this.root.hidden = true;

    const titleCopy = node("div", "world-map-semantic");
    titleCopy.append(this.levelName, this.collectibleRow);
    this.collectibleRow.setAttribute("aria-label", "Level collectibles");
    this.enterButton.type = "button";
    const touchLabel = node("span", "world-map-enter-touch");
    bindLabel(touchLabel, "Play");
    this.enterButton.append(createInputGlyph("mapEnter"), silverSecondaryLabel(() => label("PLAY")), touchLabel);
    this.enterButton.addEventListener("click", () => { if (!this.moving && !this.enterButton.disabled) this.callbacks.onEnter(); });
    // A development control, so its words stay English in every language. It sits beside PLAY
    // on a course that has a greybox copy and is absent everywhere else.
    this.greyboxButton.type = "button";
    this.greyboxButton.hidden = true;
    this.greyboxButton.setAttribute("aria-label", "Play the grey box copy");
    const greyboxTouchLabel = node("span", "world-map-enter-touch");
    greyboxTouchLabel.textContent = "Grey box";
    this.greyboxButton.append(createInputGlyph("mapGreybox"), silverSecondaryLabel("GREY BOX"), greyboxTouchLabel);
    this.greyboxButton.addEventListener("click", () => { if (!this.moving && !this.greyboxButton.disabled) this.callbacks.onEnterGreybox(); });
    // PLAY keeps its place; the second action hangs off its right-hand end.
    const cardActions = node("div", "world-map-card-actions");
    cardActions.append(this.enterButton, this.greyboxButton);
    this.levelCard.append(titleCopy, cardActions);
    this.trial.setAttribute("aria-label", "Time trial records");

    const actionBar = node("nav", "world-map-actions");
    actionBar.setAttribute("aria-label", "World map actions");
    actionBar.append(
      this.actionButton("mapLevelSelect", "LEVEL STATS", "level-select"),
      this.actionButton("mapOptions", "OPTIONS", "options"),
      this.actionButton("mapSaveLoad", "SAVE / LOAD", "save-load"),
      this.actionButton("mapQuit", "QUIT GAME", "quit"),
    );

    this.root.append(this.createTouchSurface(), this.islandName, this.levelCard, this.trial, actionBar);
    document.body.appendChild(this.root);
    this.injectStyle();
    onLanguageChange(() => {
      if (!this.root.hidden) this.render(true);
    });
    createSecondaryTextPanel();
    (window as unknown as Record<string, unknown>).__worldMapUI = this;
  }

  show(progressKey: string, moving = false): void {
    this.selectedKey = progressKey;
    this.moving = moving;
    this.root.hidden = false;
    document.body.classList.add("world-map-active");
    this.render(true);
  }

  hide(): void {
    this.root.hidden = true;
    document.body.classList.remove("world-map-active");
  }

  setSelection(
    progressKey: string,
    moving: boolean,
    _directions?: WorldMapDirections,
  ): void {
    this.selectedKey = progressKey;
    this.moving = moving;
    if (!this.root.hidden) this.render();
  }

  get presentationDiagnostics() { return this.presentation?.diagnostics ?? null; }

  draw(renderer: THREE.WebGLRenderer, dt: number, size?: { width: number; height: number }, target?: THREE.WebGLRenderTarget | null): void {
    if (this.root.hidden || document.body.classList.contains("ed-active") || document.body.classList.contains("game-shell-modal") || document.body.classList.contains("game-shell-transitioning")) return;
    this.presentation?.draw(renderer, dt, size, target);
  }

  private render(immediate = false): void {
    const definition = campaignLevelByKey(this.selectedKey) ?? campaignLevelByKey(CAMPAIGN_START_LEVEL_KEY)!;
    const progress = this.campaign.levelProgress(definition.levelId);
    const unlocked = this.campaign.levelUnlocked(definition.progressKey);
    this.enterButton.disabled = this.moving || !this.campaign.levelPlayable(definition.progressKey);
    this.enterButton.setAttribute("aria-label", `${t("Play")} ${label(definition.name)}`);
    this.greyboxButton.hidden = greyboxLevelFor(definition.progressKey) === null;
    this.greyboxButton.disabled = this.enterButton.disabled;
    this.root.dataset.selectedKey = definition.progressKey;
    this.root.classList.toggle("is-moving", this.moving);
    this.root.classList.toggle("is-locked", !unlocked);
    this.root.classList.toggle("is-boss", definition.boss === true);
    this.islandName.textContent = label(CAMPAIGN_ISLANDS.find(island => island.id === definition.islandId)!.name.toUpperCase());
    this.levelName.textContent = label(definition.name.toUpperCase());
    const medal = earnedTimeMedal(progress);
    const rewards: [string, boolean][] = [
      ["CRYSTAL", progress?.crystal === true],
      ["BOX GEM", progress?.boxGem === true],
      [medal ? `${medal.toUpperCase()} MEDAL` : "TIME MEDAL", medal !== null],
    ];
    if (definition.colouredGem) rewards.push([
      `${COLOURED_GEMS[definition.colouredGem].label.toUpperCase()} GEM`,
      this.campaign.colouredGemEarned(definition.levelId),
    ]);
    this.collectibleRow.replaceChildren();
    for (const [label, earned] of rewards) {
      if (label === 'CRYSTAL' && !levelAllowsCrystal(definition.levelId)) continue;
      const reward = node("span", `world-map-collectible${earned ? " earned" : ""}`);
      reward.setAttribute("aria-label", `${label}: ${earned ? "collected" : "missing"}`);
      reward.textContent = `${label}: ${earned ? "collected" : "missing"}`;
      this.collectibleRow.appendChild(reward);
    }

    if (definition.competition) {
      this.collectibleRow.replaceChildren();
      const cup = node("span", `world-map-collectible${progress?.cup ? " earned" : ""}`);
      cup.textContent = progress?.cup ? `🏆 ${definition.name.toUpperCase()} EARNED` : `WIN THE ${definition.name.toUpperCase()}`;
      this.collectibleRow.append(cup);
    }
    // A boss slot has nothing to collect, and nor has a planned slot (the unbuilt final boss among
    // them). As in Level Select, the card names the fight, or says COMING SOON, both on the deck and
    // in the row a screen reader reads, instead of listing sockets that could never be filled.
    const fight = !definition.placeholder && !definition.competition && !campaignHasCourseRewards(definition)
      ? t(progress?.cleared ? "BOSS DEFEATED" : "BOSS FIGHT") : undefined;
    const status = definition.placeholder ? t('COMING SOON') : fight;
    if (status) {
      this.collectibleRow.replaceChildren();
      const line = node("span", `world-map-collectible${fight && progress?.cleared ? " earned" : ""}`);
      line.textContent = status;
      this.collectibleRow.append(line);
    }
    const trialUnlocked = this.campaign.runModesUnlocked(definition.levelId);
    const relicTarget = this.callbacks.getRelicTarget?.(definition.levelId) ?? definition.relicTime;
    const targets = this.callbacks.getMedalTargets?.(definition.levelId) ?? defaultMedalTimes(relicTarget);
    const times = progress?.trialTimes ?? (progress?.bestTime ? [progress.bestTime] : []);
    this.trial.setAttribute("aria-hidden", String(!trialUnlocked));
    this.trial.replaceChildren();
    if (trialUnlocked) {
      const records = node("div", "world-map-semantic");
      records.textContent = `Time trial. Your best times: ${[0, 1, 2].map(i => `${i + 1}: ${mapTrialTime(times[i])}`).join(", ")}. Medals: ${TIME_MEDALS.map((tier, i) => `${tier}: ${medal && i >= TIME_MEDALS.indexOf(medal) ? 'earned' : mapTrialTime(targets[tier])}`).join(", ")}.`;
      this.trial.append(records);
    }
    this.presentation ??= new MapLevelPresentation(this.levelCard, this.trial);
    this.presentation.select({ key: definition.progressKey, name: label(definition.name),
      allowsCrystal: levelAllowsCrystal(definition.levelId),
      colouredGem: definition.colouredGem,
      earned: rewards.map(([, earned]) => earned), competition: definition.competition, cup: progress?.cup === true, status, trialUnlocked, times: [...times], target: targets.gold, targets, medal }, immediate);
  }

  private actionButton(
    action: InputAction,
    source: string,
    section: WorldMapSection,
  ): HTMLButtonElement {
    const button = node("button", "world-map-action");
    button.type = "button";
    button.append(createInputGlyph(action), silverSecondaryLabel(() => label(source)));
    button.addEventListener("click", () => this.callbacks.onOpenSection(section));
    return button;
  }

  private createTouchSurface(): HTMLElement {
    const surface = node("div", "world-map-touch-surface");
    surface.setAttribute("aria-hidden", "true");
    let pointer: { id: number; x: number; y: number; time: number; canceled: boolean } | null = null;
    surface.addEventListener("pointerdown", event => {
      if (pointer) { pointer.canceled = true; return; }
      if (!event.isPrimary || event.button !== 0 || this.moving) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now(), canceled: false };
      surface.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    surface.addEventListener("pointermove", event => {
      if (pointer?.id === event.pointerId && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 14) pointer.canceled = true;
    });
    surface.addEventListener("pointerup", event => {
      if (pointer?.id !== event.pointerId) return;
      const tap = pointer; pointer = null;
      if (!tap.canceled && !this.moving && !this.root.hidden && performance.now() - tap.time < 1000 && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 14)
        this.callbacks.onMapTap(event.clientX, event.clientY);
    });
    for (const type of ["pointercancel", "lostpointercapture"])
      surface.addEventListener(type, () => { pointer = null; });
    return surface;
  }

  private injectStyle(): void {
    const style = document.createElement("style");
    style.textContent = `
      .world-map-ui { position:fixed; inset:0; z-index:72; pointer-events:none; color:#fff8db; font-family:Roo, Impact, system-ui, sans-serif; }
      .world-map-ui[hidden], body.ed-active .world-map-ui, body.game-shell-modal .world-map-ui, body.game-shell-transitioning .world-map-ui { display:none !important; }
      .world-map-semantic { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
      .world-map-touch-surface { display:none; position:absolute; inset:0; touch-action:none; user-select:none; }
      .world-map-island-name { position:absolute; left:max(28px,env(safe-area-inset-left)); top:max(25px,env(safe-area-inset-top)); max-width:43vw; margin:0; color:#fff; font-family:"Staging Secondary",Impact,sans-serif; font-size:clamp(24px,2.5vw,36px); font-weight:700; line-height:1; white-space:nowrap; -webkit-text-stroke:1px #000; paint-order:stroke fill; text-shadow:.5px .5px 0 #000,1px 1px 0 #000,1.5px 1.5px 0 #000,2px 2px 0 #000,2.5px 2.5px 0 #000,3px 3px 0 #000,3.5px 3.5px 0 #000,4px 4px 0 #000; }
      .world-map-level-card { position:absolute; left:max(28px,env(safe-area-inset-left)); top:calc(max(25px,env(safe-area-inset-top)) + 40px); width:min(650px,43%); aspect-ratio:2.45; }
      .world-map-trial { position:absolute; right:max(30px,env(safe-area-inset-right)); top:max(30px,env(safe-area-inset-top)); width:min(350px,26%); aspect-ratio:.96; }
      .world-map-card-actions { display:contents; }
      .world-map-enter, .world-map-greybox { position:absolute; pointer-events:auto; }
      .world-map-greybox[hidden] { display:none !important; }
      .world-map-enter-touch, body:not(.tc-on) :is(.world-map-enter, .world-map-greybox):disabled { display:none; }
      body:not(.tc-on) .world-map-card-actions { display:block; position:absolute; left:50%; top:82%; transform:translateX(-50%); width:max-content; }
      body:not(.tc-on) .world-map-enter { position:static; }
      body:not(.tc-on) .world-map-greybox { left:calc(100% + clamp(8px, 1.5vw, 26px)); top:0; width:max-content; }
      .world-map-action { border:0; color:#fff8db; font-family:inherit; cursor:pointer; touch-action:manipulation; }
      .world-map-action:focus-visible { outline:2px solid #e8f0f4; outline-offset:4px; border-radius:3px; }
      .world-map-action:hover strong { filter:brightness(1.2); }
      .world-map-actions { position: absolute; left: 50%; bottom: max(28px, env(safe-area-inset-bottom)); transform: translateX(-50%); pointer-events: auto; display: flex; flex-wrap:wrap; justify-content:center; gap: clamp(6px, 1.5vw, 26px); padding: 0; background: none; border: 0; }
      .world-map-actions { width:max-content; max-width:calc(100% - 24px); }
      .world-map-action { display:flex; align-items:center; gap:9px; padding:4px 5px; min-height:44px; background:transparent; flex-shrink:0; }
      .world-map-action strong { font-size:calc(clamp(19px, 1.65vw, 32px) * 41 / 32); line-height:1.15; white-space:nowrap; }
      .world-map-action .input-glyph { --prompt-icon-size:clamp(34px,2.5vw,48px); }
      @media (max-width:980px) {
        .world-map-actions { gap:5px; }
        .world-map-island-name { left:max(14px,env(safe-area-inset-left)); top:max(10px,env(safe-area-inset-top)); max-width:46vw; }
        .world-map-level-card { left:max(14px,env(safe-area-inset-left)); top:calc(max(10px,env(safe-area-inset-top)) + 36px); width:46%; }
        .world-map-trial { right:max(14px,env(safe-area-inset-right)); top:max(10px,env(safe-area-inset-top)); width:min(240px,29%); }
      }
      @media (max-height:520px) {
        .world-map-actions { bottom:max(10px,env(safe-area-inset-bottom)); }
        .world-map-trial { width:min(230px,45vh); }
      }
      @media (orientation:portrait) {
        .world-map-island-name { top:max(24px,env(safe-area-inset-top)); left:5vw; max-width:90vw; }
        .world-map-level-card { top:calc(max(24px,env(safe-area-inset-top)) + 36px); left:5vw; width:90vw; }
        body:not(.tc-on) .world-map-ui:has(.world-map-trial[aria-hidden="false"]) .world-map-card-actions { left:24%; top:89%; }
        .world-map-trial { top:calc(max(24px,env(safe-area-inset-top)) + 36px + 38vw); right:5vw; width:min(230px,46vw); }
        .world-map-actions { display: grid; grid-template-columns: repeat(2, max-content); column-gap:16px; row-gap:4px; }
        .world-map-action { min-width:44px; }
        .world-map-action strong { font-size:calc(20px * 41 / 32); }
      }
      body.tc-on .world-map-touch-surface { display:block; pointer-events:auto; }
      body.tc-on .world-map-level-card { z-index:1; pointer-events:auto; }
      body.tc-on .world-map-trial[aria-hidden="false"] { pointer-events:auto; }
      body.tc-on .world-map-actions { z-index:1; bottom:max(16px, env(safe-area-inset-bottom)); }
      body.tc-on .world-map-action { min-height:48px; padding:6px 10px; touch-action:manipulation; }
      body.tc-on :is(.world-map-enter, .world-map-greybox) > :is(.input-glyph, strong) { display:none; }
      body.tc-on .world-map-enter-touch { display:block; }
      body.tc-on :is(.world-map-enter, .world-map-greybox) { top:76%; display:grid; place-items:center; height:48px; padding:7px 12px; border:2px solid #d3ccc0; border-radius:12px; background:#20272b; box-shadow:0 3px 0 #080c10; color:#fff3d2; font:26px/1 "Staging Secondary", Impact, sans-serif; text-align:center; cursor:pointer; touch-action:manipulation; }
      body.tc-on .world-map-enter { right:0; width:92px; }
      body.tc-on .world-map-greybox { right:104px; width:max-content; white-space:nowrap; }
      body.tc-on :is(.world-map-enter, .world-map-greybox):disabled { opacity:.35; cursor:default; }
      body.tc-on :is(.world-map-enter, .world-map-greybox):focus-visible { outline:3px solid white; outline-offset:3px; }
      @media (orientation:portrait) {
        body.tc-on .world-map-actions {
          left:max(12px,env(safe-area-inset-left)); right:max(12px,env(safe-area-inset-right));
          width:auto; max-width:none; transform:none;
          grid-template-columns:repeat(2,minmax(0,1fr)); column-gap:8px;
        }
        body.tc-on .world-map-action { min-width:0; padding-inline:2px; gap:4px; justify-content:center; }
        body.tc-on .world-map-action strong { font-size:clamp(14px,4vw,20px); }
        body.tc-on .world-map-action .input-glyph { --prompt-icon-size:clamp(22px,6vw,28px); }
      }
    `;
    document.head.appendChild(style);
  }
}
