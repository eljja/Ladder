import { AvatarManager } from '../core/AvatarManager';
import { bgmManager } from '../core/BgmManager';
import type { CylinderLadder } from '../core/CylinderLadder';
import { LadderSerializer } from '../core/LadderSerializer';
import { LadderSolver } from '../core/LadderSolver';
import type { MarbleRunner } from '../core/MarbleRunner';
import { soundManager } from '../core/SoundManager';
import { ConfettiManager } from '../render/Confetti';
import type { CylinderScene, LadderTheme } from '../render/CylinderScene';
import { VideoRecorder } from '../utils/VideoRecorder';

export const BUILTIN_PRESETS: Record<string, { names: string; goals: string }> = {
  '점심 메뉴': {
    names: '철수, 영희, 민수, 지우, 수빈, 동현',
    goals: '짜장면, 김치찌개, 돈까스, 햄버거, 쌀국수, 초밥',
  },
  '커피 내기': {
    names: '팀장, 수석, 책임, 선임, 주임, 인턴',
    goals: '☕ 커피 당첨!, 통과, 통과, 통과, 통과, 통과',
  },
  '벌칙 정하기': {
    names: '참가자1, 참가자2, 참가자3, 참가자4, 참가자5',
    goals: '노래 부르기, 물 한잔 원샷, 손목 맞기, 다음 판 간식 쏘기, 애교 부리기',
  },
  '숫자 1~6': {
    names: 'A, B, C, D, E, F',
    goals: '1등, 2등, 3등, 4등, 5등, 6등',
  },
  '숫자 1~8': {
    names: 'A, B, C, D, E, F, G, H',
    goals: '1등, 2등, 3등, 4등, 5등, 6등, 7등, 8등',
  },
};

export const BUILTIN_PRESETS_EN: Record<string, { names: string; goals: string }> = {
  'Lunch Menu': {
    names: 'Alice, Bob, Charlie, Dave, Eve, Frank',
    goals: 'Pizza, Burger, Sushi, Ramen, Tacos, Pasta',
  },
  'Coffee Bet': {
    names: 'Lead, Senior, Dev, Designer, PM, Intern',
    goals: '☕ Buys Coffee!, Safe, Safe, Safe, Safe, Safe',
  },
  'Party Dares': {
    names: 'Player1, Player2, Player3, Player4, Player5',
    goals: 'Sing a song, Dance, Tell a joke, Buy snacks, Truth or Dare',
  },
  'Ranks 1-6': {
    names: 'A, B, C, D, E, F',
    goals: '1st, 2nd, 3rd, 4th, 5th, 6th',
  },
  'Ranks 1-8': {
    names: 'A, B, C, D, E, F, G, H',
    goals: '1st, 2nd, 3rd, 4th, 5th, 6th, 7th, 8th',
  },
};

function isEnglishPage(): boolean {
  if (typeof document === 'undefined') return false;
  return (
    document.documentElement?.dataset?.forceLocale === 'en' ||
    (document.documentElement?.lang || '').toLowerCase().startsWith('en')
  );
}

function t(ko: string, en: string): string {
  return isEnglishPage() ? en : ko;
}

export class LadderUI {
  private ladder: CylinderLadder;
  private runner: MarbleRunner;
  private scene: CylinderScene;

  // DOM Elements
  private inNames!: HTMLTextAreaElement;
  private inGoals!: HTMLTextAreaElement;
  private sltPreset!: HTMLSelectElement;
  private btnSavePreset!: HTMLButtonElement;
  private btnDeletePreset!: HTMLButtonElement;
  private btnClearAllAvatars!: HTMLButtonElement;

  private sltTheme!: HTMLSelectElement;
  private btnToggleTrail!: HTMLButtonElement;
  private btnToggleRecord!: HTMLButtonElement;
  private btnShareUrl!: HTMLButtonElement;

  private btnStartSimul!: HTMLButtonElement;
  private btnModeToggle!: HTMLButtonElement;
  private btnReset!: HTMLButtonElement;
  private btnRandomize!: HTMLButtonElement;
  private btnClearBridges!: HTMLButtonElement;
  private btnToggleEdit!: HTMLButtonElement;
  private btnSound!: HTMLButtonElement;
  private btnBgm!: HTMLButtonElement;
  private btnToggleView!: HTMLButtonElement;
  private btnQuickTopView!: HTMLButtonElement;
  private btnToggleCamLock!: HTMLButtonElement;
  private btnToggleCamLockSidebar!: HTMLButtonElement;
  private sliderDensity!: HTMLInputElement;
  private sliderTaper!: HTMLInputElement;
  private valTaper!: HTMLElement;
  private btnResetTaper!: HTMLButtonElement;

  private resultModal!: HTMLElement;
  private resultList!: HTMLElement;
  private btnCopyResult!: HTMLButtonElement;
  private btnNextRoundExclude!: HTMLButtonElement;
  private btnRestartSame!: HTMLButtonElement;
  private btnCloseModal!: HTMLButtonElement;

  private videoRecorder!: VideoRecorder;
  private isAutoRecordEnabled: boolean = false;

  private activeResults: { name: string; goal: string; startCol: number }[] = [];

  constructor(ladder: CylinderLadder, runner: MarbleRunner, scene: CylinderScene) {
    this.ladder = ladder;
    this.runner = runner;
    this.scene = scene;
    this.scene.onToast = (msg: string) => this.showToast(msg);
    this.scene.onMarbleSelect = (state) => {
      if (state) {
        const hasAvatar = !!AvatarManager.getAvatar(state.name);
        this.showToast(
          hasAvatar
            ? t(
                `👤 [${state.name}] 선택됨! (Ctrl+V로 사진 변경 / Del로 삭제)`,
                `👤 [${state.name}] selected! (Ctrl+V to replace / Del to remove)`
              )
            : t(
                `👤 [${state.name}] 선택됨! 사진 복사 후 Ctrl+V로 붙여넣으세요.`,
                `👤 [${state.name}] selected! Copy a photo & press Ctrl+V.`
              )
        );
      }
    };

    this.initElements();
    this.initPresets();
    this.bindEvents();

    const loadedFromUrl = this.loadFromUrlHashIfExists();
    if (!loadedFromUrl) {
      this.applyCurrentNamesAndGoals();
    }
  }

  private initElements() {
    this.inNames = document.querySelector('#in_names')!;
    this.inGoals = document.querySelector('#in_goals')!;
    this.sltPreset = document.querySelector('#sltPreset')!;
    this.btnSavePreset = document.querySelector('#btnSavePreset')!;
    this.btnDeletePreset = document.querySelector('#btnDeletePreset')!;
    this.btnClearAllAvatars = document.querySelector('#btnClearAllAvatars')!;

    this.sltTheme = document.querySelector('#sltTheme')!;
    this.btnToggleTrail = document.querySelector('#btnToggleTrail')!;
    this.btnToggleRecord = document.querySelector('#btnToggleRecord')!;
    this.btnShareUrl = document.querySelector('#btnShareUrl')!;

    this.btnStartSimul = document.querySelector('#btnStartSimul')!;
    this.btnModeToggle = document.querySelector('#btnModeToggle')!;
    this.btnQuickTopView = document.querySelector('#btnQuickTopView')!;
    this.btnToggleCamLock = document.querySelector('#btnToggleCamLock')!;
    this.btnReset = document.querySelector('#btnReset')!;
    this.btnRandomize = document.querySelector('#btnRandomize')!;
    this.btnClearBridges = document.querySelector('#btnClearBridges')!;
    this.btnToggleEdit = document.querySelector('#btnToggleEdit')!;
    this.btnSound = document.querySelector('#btnSound')!;
    this.btnBgm = document.querySelector('#btnBgm')!;
    this.btnToggleView = document.querySelector('#btnToggleView')!;
    this.btnToggleCamLockSidebar = document.querySelector('#btnToggleCamLockSidebar')!;
    this.sliderDensity = document.querySelector('#sliderDensity')!;
    this.sliderTaper = document.querySelector('#sliderTaper')!;
    this.valTaper = document.querySelector('#valTaper')!;
    this.btnResetTaper = document.querySelector('#btnResetTaper')!;

    this.resultModal = document.querySelector('#resultModal')!;
    this.resultList = document.querySelector('#resultList')!;
    this.btnCopyResult = document.querySelector('#btnCopyResult')!;
    this.btnNextRoundExclude = document.querySelector('#btnNextRoundExclude')!;
    this.btnRestartSame = document.querySelector('#btnRestartSame')!;
    this.btnCloseModal = document.querySelector('#btnCloseModal')!;

    this.videoRecorder = new VideoRecorder(this.scene.canvas);
  }

  private initPresets() {
    this.refreshPresetDropdown();
  }

  private getCustomPresets(): Record<string, { names: string; goals: string }> {
    try {
      const data = localStorage.getItem('cylinder_ladder_custom_presets');
      return data ? JSON.parse(data) : {};
    } catch {
      return {};
    }
  }

  private saveCustomPresets(presets: Record<string, { names: string; goals: string }>) {
    localStorage.setItem('cylinder_ladder_custom_presets', JSON.stringify(presets));
  }

  private refreshPresetDropdown(selectedKey?: string) {
    const activePresets = isEnglishPage() ? BUILTIN_PRESETS_EN : BUILTIN_PRESETS;
    this.sltPreset.innerHTML = `<option value="">${t('-- 프리셋 선택 --', '-- Select Preset --')}</option>`;

    const builtinGroup = document.createElement('optgroup');
    builtinGroup.label = t('기본 프리셋', 'Built-in Presets');
    Object.keys(activePresets).forEach((key) => {
      const opt = document.createElement('option');
      opt.value = `builtin:${key}`;
      opt.textContent = key;
      if (selectedKey === `builtin:${key}`) opt.selected = true;
      builtinGroup.appendChild(opt);
    });
    this.sltPreset.appendChild(builtinGroup);

    const customPresets = this.getCustomPresets();
    const customKeys = Object.keys(customPresets);
    if (customKeys.length > 0) {
      const customGroup = document.createElement('optgroup');
      customGroup.label = t('내 프리셋', 'My Presets');
      customKeys.forEach((key) => {
        const opt = document.createElement('option');
        opt.value = `custom:${key}`;
        opt.textContent = key;
        if (selectedKey === `custom:${key}`) opt.selected = true;
        customGroup.appendChild(opt);
      });
      this.sltPreset.appendChild(customGroup);
    }
  }

  private bindEvents() {
    // 1. 프리셋 선택
    this.sltPreset.addEventListener('change', () => {
      if (this.runner.isRunning) {
        this.showToast(
          t(
            '⚠️ 경기가 진행 중일 때는 프리셋을 변경할 수 없습니다.',
            '⚠️ Cannot change presets while the race is running.'
          )
        );
        return;
      }
      const val = this.sltPreset.value;
      if (!val) return;
      const activePresets = isEnglishPage() ? BUILTIN_PRESETS_EN : BUILTIN_PRESETS;
      let preset: { names: string; goals: string } | null = null;
      if (val.startsWith('builtin:')) {
        preset = activePresets[val.replace('builtin:', '')];
      } else if (val.startsWith('custom:')) {
        preset = this.getCustomPresets()[val.replace('custom:', '')];
      }
      if (preset) {
        this.inNames.value = preset.names;
        this.inGoals.value = preset.goals;
        this.applyCurrentNamesAndGoals();
        this.showToast(t(`📋 '${val.split(':')[1]}' 프리셋 적용!`, `📋 Applied preset '${val.split(':')[1]}'!`));
      }
    });

    // 2. 프리셋 저장
    this.btnSavePreset.addEventListener('click', () => {
      const names = this.inNames.value.trim();
      const goals = this.inGoals.value.trim();
      if (!names) {
        this.showToast(t('참가자 명단을 먼저 입력하세요.', 'Please enter participant names first.'));
        return;
      }
      const title = prompt(t('저장할 프리셋 이름을 입력하세요:', 'Enter a name for this preset:'));
      if (!title?.trim()) return;
      const key = title.trim();
      const custom = this.getCustomPresets();
      custom[key] = { names, goals };
      this.saveCustomPresets(custom);
      this.refreshPresetDropdown(`custom:${key}`);
      this.showToast(t(`💾 '${key}' 프리셋이 저장되었습니다.`, `💾 Saved preset '${key}'.`));
    });

    // 3. 프리셋 삭제
    this.btnDeletePreset.addEventListener('click', () => {
      const val = this.sltPreset.value;
      if (!val) {
        this.showToast(t('삭제할 프리셋을 선택하세요.', 'Select a preset to delete.'));
        return;
      }
      if (val.startsWith('builtin:')) {
        this.showToast(t('기본 프리셋은 삭제할 수 없습니다.', 'Built-in presets cannot be deleted.'));
        return;
      }
      const key = val.replace('custom:', '');
      if (confirm(t(`'${key}' 프리셋을 삭제하시겠습니까?`, `Delete preset '${key}'?`))) {
        const custom = this.getCustomPresets();
        delete custom[key];
        this.saveCustomPresets(custom);
        this.refreshPresetDropdown();
        this.showToast(t(`🗑️ '${key}' 프리셋이 삭제되었습니다.`, `🗑️ Deleted preset '${key}'.`));
      }
    });

    // 4. 이름/결과 입력 변경 감지 (실시간 동기화 + 포커스 아웃 보장)
    let inputDebounceTimer: any = null;
    const handleInputChange = () => {
      if (this.runner.isRunning) return;
      clearTimeout(inputDebounceTimer);
      inputDebounceTimer = setTimeout(() => {
        this.applyCurrentNamesAndGoals();
      }, 250);
    };

    this.inNames.addEventListener('input', handleInputChange);
    this.inGoals.addEventListener('input', handleInputChange);
    this.inNames.addEventListener('change', () => this.applyCurrentNamesAndGoals());
    this.inGoals.addEventListener('change', () => this.applyCurrentNamesAndGoals());

    // 5. 전체 동시 출발 (출발 전 입력값 최종 동기화 보장)
    this.btnStartSimul.addEventListener('click', () => {
      if (this.runner.isRunning) return;
      this.applyCurrentNamesAndGoals();
      this.btnModeToggle.textContent = t('🎯 개별 터치 모드', '🎯 Touch Mode');
      this.btnModeToggle.classList.remove('active');
      this.runner.startSimultaneous();
      this.showToast(t('🚀 모든 마블 동시 출발!', '🚀 All marbles launched!'));
    });

    // 6. 개별 터치 모드 안내
    this.btnModeToggle.addEventListener('click', () => {
      if (this.runner.mode === 'simultaneous') {
        this.runner.mode = 'individual';
        this.btnModeToggle.textContent = t('🎯 개별 터치 모드 (활성)', '🎯 Touch Mode (ON)');
        this.btnModeToggle.classList.add('active');
        this.showToast(
          t(
            '💡 원하는 구슬을 직접 클릭/터치하면 해당 구슬만 출발합니다!',
            '💡 Click or tap any marble to launch it individually!'
          )
        );
      } else {
        this.runner.mode = 'simultaneous';
        this.btnModeToggle.textContent = t('🎯 개별 터치 모드로 전환', '🎯 Touch Mode');
        this.btnModeToggle.classList.remove('active');
        this.showToast(t('🚀 동시 출발 모드로 전환되었습니다.', '🚀 Switched to Simultaneous Mode.'));
      }
    });

    // 7. 다시하기 (리셋)
    this.btnReset.addEventListener('click', () => {
      this.runner.reset();
      this.scene.resetView();
      this.showToast(t('🔄 사다리가 리셋되었습니다.', '🔄 Ladder reset.'));
    });

    // 8. 다리 랜덤 재생성 (경기 진행 중 차단)
    this.btnRandomize.addEventListener('click', () => {
      if (this.runner.isRunning) {
        this.showToast(
          t(
            '⚠️ 경기가 진행 중일 때는 사다리를 변경할 수 없습니다.',
            '⚠️ Cannot modify bridges while the race is running.'
          )
        );
        return;
      }
      const density = parseFloat(this.sliderDensity.value);
      this.ladder.generateRandomBridges(density);
      this.scene.rebuildBridges();
      soundManager.playBridgeAdd();
      this.showToast(t('🎲 새로운 랜덤 사다리가 생성되었습니다!', '🎲 Generated new random bridges!'));
    });

    // 8-1. 원근 / 하단 크기 조절 슬라이더 (0.2x ~ 1.8x)
    this.sliderTaper?.addEventListener('input', () => {
      const val = parseFloat(this.sliderTaper.value);
      this.ladder.setTaperRatio(val);
      this.scene.buildCylinderStructure(false);

      let desc = '';
      if (Math.abs(val - 1.0) < 0.02) {
        desc = t('1.00x (기본 원통형)', '1.00x (Cylinder)');
      } else if (val < 0.98) {
        desc = t(`${val.toFixed(2)}x (원뿔형: 아래 좁아짐)`, `${val.toFixed(2)}x (Cone: Narrow Bottom)`);
      } else {
        desc = t(`${val.toFixed(2)}x (역원뿔형: 아래 넓어짐)`, `${val.toFixed(2)}x (Flared: Wide Bottom)`);
      }
      if (this.valTaper) {
        this.valTaper.textContent = desc;
      }
    });

    this.btnResetTaper?.addEventListener('click', () => {
      this.sliderTaper.value = '1.0';
      this.ladder.setTaperRatio(1.0);
      this.scene.buildCylinderStructure(false);
      if (this.valTaper) {
        this.valTaper.textContent = t('1.00x (기본 원통형)', '1.00x (Cylinder)');
      }
      this.showToast(
        t('📐 원근 비율이 기본(1.0x 원통형)으로 초기화되었습니다.', '📐 Reset perspective to default 1.0x cylinder.')
      );
    });

    // 9. 다리 모두 지우기
    this.btnClearBridges.addEventListener('click', () => {
      if (confirm(t('사다리의 모든 가로선을 지우시겠습니까?', 'Clear all bridges from the ladder?'))) {
        this.ladder.clearBridges();
        this.scene.rebuildBridges();
        soundManager.playBridgeRemove();
        this.showToast(t('🧹 모든 가로선이 제거되었습니다.', '🧹 All bridges cleared.'));
      }
    });

    // 10. 그리기 모드 토글
    this.btnToggleEdit.addEventListener('click', () => {
      this.scene.isEditMode = !this.scene.isEditMode;
      this.btnToggleEdit.classList.toggle('active', this.scene.isEditMode);
      this.btnToggleEdit.textContent = this.scene.isEditMode
        ? t('✏️ 그리기: ON', '✏️ Draw: ON')
        : t('✏️ 그리기: OFF', '✏️ Draw: OFF');
      this.showToast(
        this.scene.isEditMode
          ? t('✏️ 기둥 사이를 드래그하여 가로/대각선 다리를 그려보세요!', '✏️ Drag between pillars to draw bridges!')
          : t(
              '👀 뷰 모드: 마우스 드래그로 실린더를 360도 회전할 수 있습니다.',
              '👀 View Mode: Drag to rotate the 3D cylinder.'
            )
      );
    });

    // 11. 사운드(SFX) 음소거 토글
    this.btnSound.addEventListener('click', () => {
      soundManager.isMuted = !soundManager.isMuted;
      this.btnSound.textContent = soundManager.isMuted
        ? t('🔇 효과음 OFF', '🔇 SFX OFF')
        : t('🔊 효과음 ON', '🔊 SFX ON');
      this.showToast(soundManager.isMuted ? t('🔇 효과음 음소거', '🔇 SFX muted') : t('🔊 효과음 켜짐', '🔊 SFX on'));
    });

    // 11-1. 유튜브 배경음악(BGM) 재생/음소거 토글
    this.btnBgm?.addEventListener('click', () => {
      const isPlaying = bgmManager.toggleMute();
      this.btnBgm.classList.toggle('active', isPlaying);
      this.btnBgm.textContent = isPlaying ? '🎵 BGM ON' : '🔇 BGM OFF';
      this.showToast(
        isPlaying ? t('🎵 사다리타기 BGM 재생 중', '🎵 BGM playing') : t('🔇 배경음악 음소거', '🔇 BGM muted')
      );
    });

    // 11-2. 시점 모드 (정면 뷰 <-> 완전 탑뷰) 토글
    const handleViewToggle = () => {
      const isTop = this.scene.toggleTopView();
      if (this.btnToggleView) {
        this.btnToggleView.textContent = isTop ? t('📐 뷰: 탑뷰', '📐 View: Top') : t('📐 뷰: 정면', '📐 View: Front');
        this.btnToggleView.classList.toggle('active', isTop);
      }
      if (this.btnQuickTopView) {
        this.btnQuickTopView.textContent = isTop
          ? t('📐 정면뷰 전환', '📐 Front View')
          : t('📐 탑뷰 전환', '📐 Top View');
        this.btnQuickTopView.classList.toggle('active', isTop);
      }
      this.showToast(
        isTop
          ? t('📐 시점: 완전 탑뷰 (위에서 내려다보기)', '📐 View: Top-down')
          : t('📐 시점: 정면 뷰', '📐 View: Front')
      );
    };

    this.btnToggleView?.addEventListener('click', handleViewToggle);
    this.btnQuickTopView?.addEventListener('click', handleViewToggle);

    // 11-3. 카메라 자동 회전/추적 고정 토글
    const handleCamLockToggle = () => {
      const isLocked = this.scene.toggleCameraLock();
      if (this.btnToggleCamLock) {
        this.btnToggleCamLock.textContent = isLocked
          ? t('🔒 카메라 고정됨', '🔒 Camera Locked')
          : t('🔒 카메라 고정', '🔒 Lock Camera');
        this.btnToggleCamLock.classList.toggle('active', isLocked);
      }
      if (this.btnToggleCamLockSidebar) {
        this.btnToggleCamLockSidebar.textContent = isLocked
          ? t('🔒 카메라 고정: ON', '🔒 Camera Lock: ON')
          : t('🔒 카메라 고정: OFF (추적 중)', '🔒 Camera Lock: OFF (Tracking)');
        this.btnToggleCamLockSidebar.classList.toggle('active', isLocked);
      }
      this.showToast(
        isLocked
          ? t('🔒 카메라 고정: 경기 진행 중 화면이 자동으로 회전하지 않습니다.', '🔒 Camera locked during race.')
          : t('🎥 카메라 추적: 경기 진행 중 1등 마블을 따라 자동 회전합니다.', '🎥 Camera tracking leader marble.')
      );
    };

    this.btnToggleCamLock?.addEventListener('click', handleCamLockToggle);
    this.btnToggleCamLockSidebar?.addEventListener('click', handleCamLockToggle);

    // 11-4. 3D 테마 스킨 전환
    this.sltTheme?.addEventListener('change', () => {
      const theme = this.sltTheme.value as LadderTheme;
      this.scene.setTheme(theme);
      const themeName =
        theme === 'wooden'
          ? t('클래식 우든 타워', 'Classic Wooden Tower')
          : theme === 'space'
            ? t('스페이스 코스믹', 'Space Cosmic')
            : t('사이버펑크 네온', 'Cyberpunk Neon');
      this.showToast(t(`🎨 3D 테마: [${themeName}] 적용!`, `🎨 Theme: [${themeName}] applied!`));
    });

    // 11-5. 네온 궤적 트레일 토글
    this.btnToggleTrail?.addEventListener('click', () => {
      const enabled = this.scene.toggleNeonTrail();
      this.btnToggleTrail.classList.toggle('active', enabled);
      this.btnToggleTrail.textContent = enabled
        ? t('✨ 네온 트레일: ON', '✨ Neon Trail: ON')
        : t('✨ 네온 트레일: OFF', '✨ Neon Trail: OFF');
      this.showToast(
        enabled
          ? t('✨ 네온 궤적 라이트 트레일 활성화', '✨ Neon trail enabled')
          : t('✨ 네온 궤적 트레일 비활성화', '✨ Neon trail disabled')
      );
    });

    // 11-6. 자동 영상 녹화 토글
    this.btnToggleRecord?.addEventListener('click', () => {
      if (!VideoRecorder.isSupported()) {
        this.showToast(
          t(
            '⚠️ 현재 브라우저에서는 Canvas 녹화 API를 지원하지 않습니다.',
            '⚠️ Your browser does not support canvas video recording.'
          )
        );
        return;
      }
      this.isAutoRecordEnabled = !this.isAutoRecordEnabled;
      this.btnToggleRecord.classList.toggle('active', this.isAutoRecordEnabled);
      this.btnToggleRecord.textContent = this.isAutoRecordEnabled
        ? t('📹 자동 녹화: ON', '📹 Auto Record: ON')
        : t('📹 자동 녹화: OFF', '📹 Auto Record: OFF');
      this.showToast(
        this.isAutoRecordEnabled
          ? t(
              '📹 자동 녹화 활성: 경기 시작 시 자동 녹화되며 완료 시 파일로 다운로드됩니다.',
              '📹 Auto Record enabled: video downloads when the race finishes.'
            )
          : t('📹 자동 녹화 꺼짐', '📹 Auto Record off')
      );
    });

    // 11-7. 사다리 URL 링크 복사 및 공유
    this.btnShareUrl?.addEventListener('click', () => {
      const names = this.inNames.value
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const goals = this.inGoals.value
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const shareUrl = LadderSerializer.getShareUrl({
        names,
        goals,
        bridges: this.ladder.bridges,
        taperRatio: this.ladder.taperRatio,
      });

      this.copyToClipboard(
        shareUrl,
        t('🔗 사다리 링크가 복사되었습니다! 친구에게 공유해보세요.', '🔗 Share link copied to clipboard!'),
        t('아래 사다리 링크를 복사하세요:', 'Copy the share link below:')
      );
    });

    // 11-8. 경기 시작 시 자동 영상 녹화 시작
    this.runner.addEventListener('start', () => {
      if (this.isAutoRecordEnabled) {
        this.videoRecorder.start();
      }
    });

    // 12. 골인 이벤트 리스너 (동시 출발 모드 시 골인 알림)
    this.runner.addEventListener('marbleGoal', (e: any) => {
      if (this.runner.mode === 'individual') return; // 개별 모드는 singleFinish에서 처리
      const m = e.detail.marble;
      ConfettiManager.shoot();
      const goalText = this.getGoalName(m.finalCol);
      this.showToast(t(`🏁 ${m.name} ➔ [${goalText}] 도착!`, `🏁 ${m.name} ➔ [${goalText}]!`));
    });

    // 13. 개별 마블 완료 이벤트 (개별 모드에서는 결과를 바로 띄우지 않고 토스트 및 폭죽만)
    this.runner.addEventListener('singleFinish', (e: any) => {
      const m = e.detail?.marble;
      const finishedCount = this.runner.marbles.filter((mb) => mb.isFinished).length;
      const totalCount = this.runner.marbles.length;
      const remaining = totalCount - finishedCount;
      const goalText = this.getGoalName(m?.finalCol);
      ConfettiManager.shoot();
      if (remaining > 0) {
        this.showToast(
          t(
            `🏁 [${m?.name || '마블'}] ➔ [${goalText}] 도착! (남은 구슬: ${remaining}개 - 다음 구슬을 터치하세요)`,
            `🏁 [${m?.name || 'Marble'}] ➔ [${goalText}]! (${remaining} left - tap the next marble)`
          )
        );
      }
    });

    // 14. 모든 마블 완료 이벤트 리스너 -> 모든 마블이 끝난 후에만 최종 결과 창 표시
    this.runner.addEventListener('allFinish', () => {
      if (this.isAutoRecordEnabled && this.videoRecorder.isRecording) {
        this.videoRecorder.stop();
        this.showToast(
          t('🎬 경기 녹화 완료! 영상 파일이 곧 다운로드됩니다.', '🎬 Recording finished! Downloading video...')
        );
      }
      ConfettiManager.grandFinale();
      setTimeout(() => {
        this.showResultModal();
      }, 1000);
    });

    // 15. 결과 모달 복사 버튼
    this.btnCopyResult.addEventListener('click', () => {
      if (this.activeResults.length === 0) return;
      const lines = [t('[원통형 3D 사다리 게임 추첨 결과]', '[Cylinder Ladder 3D Results]')];
      this.activeResults.forEach((r) => {
        lines.push(`${r.name} ➔ ${r.goal}`);
      });
      const text = lines.join('\n');
      this.copyToClipboard(
        text,
        t('📋 결과가 클립보드에 복사되었습니다!', '📋 Results copied to clipboard!'),
        t('아래 결과를 복사하세요:', 'Copy the results below:')
      );
    });

    // 16. 당첨자 제외하고 다음 판 (서바이벌 모드)
    this.btnNextRoundExclude.addEventListener('click', () => {
      if (this.activeResults.length <= 2) {
        this.showToast(
          t('남은 참가자가 2명 이하입니다. 더 이상 제외할 수 없습니다.', 'At least 2 participants are required.')
        );
        return;
      }
      // 당첨자 항목 우선 식별 (당첨, 1등, 1위, 승리, 합격, 커피, 선물, 통과 등)
      const winner =
        this.activeResults.find(
          (r) =>
            r.goal.includes('당첨') ||
            r.goal.includes('1등') ||
            r.goal.includes('1위') ||
            r.goal.includes('승리') ||
            r.goal.includes('합격') ||
            r.goal.includes('커피') ||
            r.goal.includes('선물') ||
            r.goal.includes('통과')
        ) || this.activeResults[0];

      this.excludeParticipant(winner.name, winner.startCol, winner.goal);
    });

    // 17. 같은 명단으로 다시하기
    this.btnRestartSame.addEventListener('click', () => {
      this.closeResultModal();
      this.runner.reset();
      this.scene.resetView();
      this.showToast(t('🔄 같은 명단으로 다시 시작합니다.', '🔄 Restarted with the same list.'));
    });

    // 18. 결과 모달 닫기
    this.btnCloseModal.addEventListener('click', () => {
      this.closeResultModal();
    });

    // 19. 사이드바 접기/열기 버튼 (데스크톱 및 모바일 반응형 + 3D 중심축 재정렬)
    const btnToggleSidebar = document.querySelector('#btnToggleSidebar');
    const btnCollapseSidebar = document.querySelector('#btnCollapseSidebar');
    const sidebar = document.querySelector('#sidebar');
    const app = document.querySelector('#app');

    const toggleSidebar = () => {
      if (window.innerWidth <= 768) {
        sidebar?.classList.toggle('open');
      } else {
        sidebar?.classList.toggle('collapsed');
        app?.classList.toggle('sidebar-collapsed');
        this.scene.updateWorkspaceOffset();
      }
    };

    btnToggleSidebar?.addEventListener('click', toggleSidebar);
    btnCollapseSidebar?.addEventListener('click', toggleSidebar);

    window.addEventListener('resize', () => {
      this.scene.updateWorkspaceOffset();
    });

    // 20. 전체 마블 사진 초기화
    this.btnClearAllAvatars?.addEventListener('click', () => {
      if (confirm(t('등록된 모든 마블 얼굴 사진을 초기화하시겠습니까?', 'Remove all saved marble avatars?'))) {
        AvatarManager.clearAll();
        this.scene.refreshAllAvatars();
        this.showToast(t('🗑️ 모든 마블 얼굴 사진이 초기화되었습니다.', '🗑️ All avatars cleared.'));
      }
    });
  }

  public applyCurrentNamesAndGoals(preserveBridges: boolean = false) {
    const rawNames = this.inNames.value
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const names =
      rawNames.length >= 2
        ? rawNames
        : rawNames.length === 1
          ? [rawNames[0], t('빈 기둥', 'Empty')]
          : isEnglishPage()
            ? ['Player1', 'Player2', 'Player3', 'Player4']
            : ['참가자1', '참가자2', '참가자3', '참가자4'];

    const rawGoals = this.inGoals.value
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const goals: string[] = [];
    for (let i = 0; i < names.length; i++) {
      goals.push(rawGoals[i] || `골 #${i + 1}`);
    }

    // 1. 사다리 기둥 수 동기화
    this.ladder.setColCount(names.length);

    // 2. 다리가 전혀 없으면 기본 랜덤 다리 생성 (preserveBridges가 아닐 때)
    if (!preserveBridges && this.ladder.bridges.length === 0) {
      const density = parseFloat(this.sliderDensity.value);
      this.ladder.generateRandomBridges(density);
    }

    // 3. 3D 씬 재구축
    this.scene.setGoalNames(goals);
    this.scene.buildCylinderStructure();

    // 4. 러너 참가자 동기화
    this.runner.setParticipants(names);
    this.runner.reset();
    this.scene.refreshAllAvatars();
  }

  /**
   * URL 해시(#ladder=...)에 저장된 사다리 구성이 있으면 자동 로드
   */
  private loadFromUrlHashIfExists(): boolean {
    const shared = LadderSerializer.readFromUrlHash();
    if (!shared?.names || shared.names.length === 0) return false;

    this.inNames.value = shared.names.join(', ');
    this.inGoals.value = shared.goals.join(', ');
    if (shared.taperRatio !== undefined) {
      this.ladder.setTaperRatio(shared.taperRatio);
      if (this.sliderTaper) this.sliderTaper.value = shared.taperRatio.toString();
      if (this.valTaper) {
        const val = shared.taperRatio;
        let desc = '';
        if (Math.abs(val - 1.0) < 0.02) desc = '1.00x (기본 원통형)';
        else if (val < 0.98) desc = `${val.toFixed(2)}x (원뿔형: 아래 좁아짐)`;
        else desc = `${val.toFixed(2)}x (역원뿔형: 아래 넓어짐)`;
        this.valTaper.textContent = desc;
      }
    }
    this.ladder.bridges = shared.bridges;
    this.applyCurrentNamesAndGoals(true);
    this.scene.rebuildBridges();
    this.showToast('🔗 공유받은 사다리를 성공적으로 불러왔습니다!');
    return true;
  }

  private getGoalName(colIndex?: number): string {
    if (colIndex === undefined) return '';
    // 3D 씬 화면 바닥에 렌더링된 골 이름을 1순위로 사용하여 100% 일치 보장
    if (this.scene && (this.scene as any).goalNames?.[colIndex]) {
      return (this.scene as any).goalNames[colIndex];
    }
    const rawGoals = this.inGoals.value
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    return rawGoals[colIndex] || `골 #${colIndex + 1}`;
  }

  /**
   * 특정 참가자를 사다리 및 명단에서 제외하고 다음 판을 준비
   * - ladder.removeColumn으로 한쪽 가로선 보존 및 2개 사다리 연결 보장
   * - 당첨된 골(목적지)도 함께 제외하여 중복/불일치 에러 원천 차단
   */
  public excludeParticipant(winnerName: string, startCol: number, winnerGoal?: string) {
    const currentNames = this.inNames.value
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (currentNames.length <= 2) {
      this.showToast(
        t('⚠️ 최소 참가자 수는 2명입니다. 더 이상 제외할 수 없습니다.', '⚠️ Minimum 2 participants required.')
      );
      return;
    }

    // 1. 사다리에서 해당 기둥 제거 (가로선 한쪽 보존 및 남은 2개 사다리 연결 보장)
    this.ladder.removeColumn(startCol);

    // 2. 참가자 명단에서 해당 열(startCol)의 참가자 1명만 제거 (동명이인 보호)
    const nextNames = [...currentNames];
    if (startCol >= 0 && startCol < nextNames.length && nextNames[startCol] === winnerName) {
      nextNames.splice(startCol, 1);
    } else {
      const targetIdx = nextNames.indexOf(winnerName);
      if (targetIdx >= 0) {
        nextNames.splice(targetIdx, 1);
      }
    }
    this.inNames.value = nextNames.join(', ');

    // 3. 골 명단에서도 당첨자가 차지한 골(목적지) 제거하여 다음 라운드와 동기화
    const currentGoals = this.inGoals.value
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (winnerGoal) {
      const gIdx = currentGoals.indexOf(winnerGoal);
      if (gIdx >= 0) {
        currentGoals.splice(gIdx, 1);
      } else if (currentGoals.length > nextNames.length) {
        currentGoals.pop();
      }
    } else if (currentGoals.length > nextNames.length) {
      currentGoals.pop();
    }
    this.inGoals.value = currentGoals.join(', ');

    // 4. 3D 씬 및 러너 재구축 (사다리 다리는 보존된 상태로 씬 재구성)
    const goals: string[] = [];
    for (let i = 0; i < nextNames.length; i++) {
      goals.push(currentGoals[i] || `골 #${i + 1}`);
    }
    this.scene.setGoalNames(goals);
    this.scene.buildCylinderStructure();

    this.runner.setParticipants(nextNames);
    this.runner.reset();

    this.closeResultModal();
    this.scene.resetView();
    this.showToast(
      t(
        `⏭️ [${winnerName}] ➔ [${winnerGoal || '당첨'}] 제외 완료! (남은 참가자: ${nextNames.length}명)`,
        `⏭️ Excluded [${winnerName}] ➔ [${winnerGoal || 'Winner'}]! (${nextNames.length} left)`
      )
    );
  }

  private showResultModal() {
    this.activeResults = [];
    this.resultList.innerHTML = '';

    // 실제 사다리 경로 계산 및 1:1 매칭 무결성 검증
    const solutions = LadderSolver.solveAll(this.ladder);

    // 1:1 매칭(전단사) 중복 여부 사전 검사
    // 혹시라도 물리 엔진 프레임 글리치 등으로 중복이 감지되면 수학적 솔버 결과(solutions)로 자동 복구!
    const seenCols = new Set<number>();
    let hasDuplicate = false;
    for (const sol of solutions) {
      const marble = this.runner.marbles.find((m) => m.startCol === sol.startCol);
      const col = marble?.isFinished && marble.finalCol !== undefined ? marble.finalCol : sol.finalCol;
      if (seenCols.has(col)) {
        hasDuplicate = true;
        break;
      }
      seenCols.add(col);
    }

    solutions.forEach((sol) => {
      const marble = this.runner.marbles.find((m) => m.startCol === sol.startCol);
      const name = marble ? marble.name : `참가자 ${sol.startCol + 1}`;

      // 중복이 없으면 완주된 마블의 기둥을 쓰고, 중복 감지 시 솔버 결과로 100% 안전 보정
      const finalCol =
        !hasDuplicate && marble && marble.isFinished && marble.finalCol !== undefined ? marble.finalCol : sol.finalCol;
      const goal = this.getGoalName(finalCol);

      this.activeResults.push({ name, goal, startCol: sol.startCol });

      const item = document.createElement('div');
      item.className = 'result-item';

      const mainDiv = document.createElement('div');
      mainDiv.className = 'result-item-main';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'res-name';
      nameSpan.textContent = name;

      const arrowSpan = document.createElement('span');
      arrowSpan.className = 'res-arrow';
      arrowSpan.textContent = '➔';

      const goalSpan = document.createElement('span');
      goalSpan.className = 'res-goal';
      goalSpan.textContent = goal;

      mainDiv.appendChild(nameSpan);
      mainDiv.appendChild(arrowSpan);
      mainDiv.appendChild(goalSpan);

      const btnExclude = document.createElement('button');
      btnExclude.type = 'button';
      btnExclude.className = 'btn-item-exclude';
      btnExclude.title = t(`${name}님 제외하고 다음 판`, `Exclude ${name} for next round`);
      btnExclude.textContent = t('제외', 'Exclude');
      btnExclude.addEventListener('click', () => {
        this.excludeParticipant(name, sol.startCol, goal);
      });

      item.appendChild(mainDiv);
      item.appendChild(btnExclude);

      this.resultList.appendChild(item);
    });

    this.resultModal.classList.remove('hide');
  }

  private copyToClipboard(text: string, successToast: string, fallbackPrompt: string) {
    const fallbackCopy = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) {
          this.showToast(successToast);
          return;
        }
      } catch {
        // ignore and fall back to prompt
      }
      prompt(fallbackPrompt, text);
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => this.showToast(successToast))
        .catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  }

  private closeResultModal() {
    this.resultModal.classList.add('hide');
  }

  public showToast(msg: string) {
    const toast = document.createElement('div');
    toast.className = 'neon-toast';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('fade-out');
      setTimeout(() => toast.remove(), 400);
    }, 1800);
  }
}
