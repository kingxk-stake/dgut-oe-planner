(() => {
  const STORAGE_KEY = 'dgut_oe_planner_v2';
  const LEGACY_STORAGE_KEY = 'dgut_oe_planner_v1';

  const FALLBACK_CUSTOM_PRESET = {
    id: 'custom',
    name: '自定义组合',
    badge: '自由搭配',
    tagline: '已按你的选择自由调整专业选修课程。',
    fitFor: '自主规划选课',
    jobs: '视所选课程组合而定',
    electives: null
  };

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function validateConfigSafe(cfg) {
    if (!cfg || typeof cfg !== 'object') return null;
    if (window.PlannerConfigIO && typeof window.PlannerConfigIO.validateMajorConfig === 'function') {
      const res = window.PlannerConfigIO.validateMajorConfig(cfg);
      return res && res.ok ? res.config : null;
    }
    return null;
  }

  let activeConfig = DEFAULT_CONFIG;
  let electiveMap = new Map();
  let presetMap = new Map();

  function rebuildMaps() {
    electiveMap = new Map((activeConfig.electives || []).map(e => [e.id, e]));
    presetMap = new Map((activeConfig.routePresets || []).map(r => [r.id, r]));
  }

  function getDefaultPreset(cfg) {
    const presets = cfg.routePresets || [];
    const preferred = presets.find(r => r.id === 'ai_pm' && Array.isArray(r.electives));
    if (preferred) return preferred;
    const firstWithCourses = presets.find(r => Array.isArray(r.electives));
    if (firstWithCourses) return firstWithCourses;
    return presets[0] || FALLBACK_CUSTOM_PRESET;
  }

  function cloneItems(arr) {
    return Array.isArray(arr) ? arr.map(item => ({ ...item })) : [];
  }

  function createDefaultState(cfg = DEFAULT_CONFIG, keepPrefs = {}) {
    const defaultPreset = getDefaultPreset(cfg);
    return {
      customConfig: keepPrefs.customConfig || null,
      theme: keepPrefs.theme === 'dark' ? 'dark' : 'light',
      presetId: defaultPreset.id,
      selectedElectives: Array.isArray(defaultPreset.electives)
        ? [...defaultPreset.electives]
        : [],
      completedCourses: [],
      extraItems: cloneItems(cfg.defaultExtraItems),
      genEdItems: cloneItems(cfg.defaultGenEdItems),
      activeTab: 'tabElectives',
      semFilter: 'all',
      tagFilter: 'all',
      searchQuery: '',
      hideGeneralInRoadmap: false,
      gpaScale: '5.0',
      scores: {},
      targetGpa: 3.5,
      targetRemainingCredits: 40,
      customGpaCourses: []
    };
  }

  function clampScore(num) {
    return Math.min(100, Math.max(0, num));
  }

  function sanitizeScores(rawScores) {
    if (!rawScores || typeof rawScores !== 'object' || Array.isArray(rawScores)) return {};
    const out = {};
    Object.keys(rawScores).forEach(k => {
      const v = rawScores[k];
      if (v === '' || v === null || v === undefined) return;
      const num = Number(v);
      if (Number.isFinite(num)) out[k] = clampScore(num);
    });
    return out;
  }

  function normalizeTargetField(raw, fallback, minVal = 0) {
    if (raw === '' || raw === null) return '';
    if (raw === undefined) return fallback;
    const trimmed = typeof raw === 'string' ? raw.trim() : raw;
    if (trimmed === '') return '';
    const num = Number(trimmed);
    return Number.isFinite(num) ? Math.max(minVal, num) : fallback;
  }

  function sanitizeCustomGpaCourses(rawList) {
    if (!Array.isArray(rawList)) return [];
    return rawList
      .filter(it => it && typeof it === 'object' && it.id && it.name && Number(it.credits) > 0)
      .map(it => ({
        id: String(it.id),
        name: String(it.name),
        credits: Number(it.credits),
        semester: Math.max(1, Math.round(Number(it.semester) || 1)),
        type: 'custom'
      }));
  }

  function loadState() {
    try {
      let raw = localStorage.getItem(STORAGE_KEY);
      let migratedFromV1 = false;
      if (!raw) {
        const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacyRaw) {
          raw = legacyRaw;
          migratedFromV1 = true;
        }
      }
      if (!raw) {
        activeConfig = DEFAULT_CONFIG;
        rebuildMaps();
        return createDefaultState(activeConfig);
      }

      const parsed = JSON.parse(raw);
      const validCustom = migratedFromV1 ? null : validateConfigSafe(parsed.customConfig);
      activeConfig = validCustom || DEFAULT_CONFIG;
      rebuildMaps();

      const base = createDefaultState(activeConfig, {
        customConfig: validCustom || null,
        theme: parsed.theme
      });

      const merged = {
        ...base,
        ...parsed,
        customConfig: validCustom || null,
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        selectedElectives: Array.isArray(parsed.selectedElectives)
          ? parsed.selectedElectives.filter(id => electiveMap.has(id))
          : base.selectedElectives,
        completedCourses: Array.isArray(parsed.completedCourses) ? parsed.completedCourses : [],
        extraItems: Array.isArray(parsed.extraItems) && parsed.extraItems.length
          ? parsed.extraItems
          : base.extraItems,
        genEdItems: Array.isArray(parsed.genEdItems) && parsed.genEdItems.length
          ? parsed.genEdItems
          : base.genEdItems,
        searchQuery: typeof parsed.searchQuery === 'string' ? parsed.searchQuery : '',
        gpaScale: parsed.gpaScale === '4.0' ? '4.0' : '5.0',
        scores: sanitizeScores(parsed.scores),
        targetGpa: normalizeTargetField(parsed.targetGpa, 3.5, 0),
        targetRemainingCredits: normalizeTargetField(parsed.targetRemainingCredits, 40, 0),
        customGpaCourses: sanitizeCustomGpaCourses(parsed.customGpaCourses)
      };

      if (!['tabElectives', 'tabRoadmap', 'tabPitfalls', 'tabGpa'].includes(merged.activeTab)) {
        merged.activeTab = 'tabElectives';
      }

      if (migratedFromV1) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // ignore
        }
      }

      return merged;
    } catch {
      activeConfig = DEFAULT_CONFIG;
      rebuildMaps();
      return createDefaultState(activeConfig);
    }
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }

  function applyTheme() {
    const theme = state.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    const btn = document.getElementById('btnThemeToggle');
    if (btn) {
      btn.setAttribute('aria-label', theme === 'dark' ? '切换为浅色主题' : '切换为深色主题');
      btn.title = theme === 'dark' ? '切换为浅色主题' : '切换为深色主题';
      btn.textContent = theme === 'dark' ? '☀️' : '🌙';
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function getActiveRules() {
    return activeConfig.graduationRules || {};
  }

  function getActiveTagMeta() {
    return activeConfig.tagMeta || {};
  }

  function getSelectedElectiveObjects() {
    return state.selectedElectives
      .map(id => electiveMap.get(id))
      .filter(Boolean)
      .sort((a, b) => a.semester - b.semester || a.id.localeCompare(b.id));
  }

  function mapCourseTypeLabel(rawType) {
    const map = {
      core: '专业必修',
      major: '专业必修',
      required: '必修',
      basic: '学科基础',
      elective: '专业选修',
      practice: '实践必修',
      politics: '思政必修',
      general: '通识必修',
      gen_el: '通识选修',
      custom: '自定义'
    };
    return map[rawType] || (rawType ? String(rawType) : '必修');
  }

  function buildAllGpaCourses() {
    const courses = [];
    const seen = new Set();

    (activeConfig.semesters || []).forEach(sem => {
      (sem.courses || []).forEach(c => {
        const credits = Number(c.credits) || 0;
        if (credits <= 0) return;
        const id = String(c.id);
        if (seen.has(id)) return;
        seen.add(id);
        courses.push({
          id,
          name: c.name,
          credits,
          semester: Number(sem.num) || 1,
          type: mapCourseTypeLabel(c.type)
        });
      });
    });

    getSelectedElectiveObjects().forEach(e => {
      const credits = Number(e.credits) || 0;
      if (credits <= 0) return;
      const id = `el_${e.id}`;
      if (seen.has(id)) return;
      seen.add(id);
      courses.push({
        id,
        name: e.name,
        credits,
        semester: Number(e.semester) || 1,
        type: '专业选修'
      });
    });

    (state.customGpaCourses || []).forEach(c => {
      const credits = Number(c.credits) || 0;
      if (credits <= 0) return;
      const id = String(c.id);
      if (seen.has(id)) return;
      seen.add(id);
      courses.push({
        id,
        name: c.name,
        credits,
        semester: Number(c.semester) || 1,
        type: '自定义',
        isCustom: true
      });
    });

    return courses;
  }

  function getGpaStats() {
    if (!window.PlannerGPA || typeof window.PlannerGPA.computeGpaStats !== 'function') {
      return null;
    }
    return window.PlannerGPA.computeGpaStats(buildAllGpaCourses(), state.scores, state.gpaScale);
  }

  function computeMetrics() {
    const rules = getActiveRules();
    const chosen = getSelectedElectiveObjects();
    const electiveCredits = chosen.reduce((sum, c) => sum + Number(c.credits || 0), 0);

    const requiredTags = Array.isArray(rules.requiredTags) ? rules.requiredTags : [];
    const ruleResults = requiredTags.map(rule => {
      const matched = chosen.filter(c => Array.isArray(c.tags) && c.tags.includes(rule.key));
      return {
        ...rule,
        passed: matched.length >= (rule.minCount || 1),
        matchedNames: matched.map(m => m.name)
      };
    });

    const extraCredits = state.extraItems
      .filter(it => it.checked)
      .reduce((sum, it) => sum + Number(it.credits || 0), 0);

    const genEdCredits = state.genEdItems
      .filter(it => it.checked)
      .reduce((sum, it) => sum + Number(it.credits || 0), 0);

    return {
      chosen,
      electiveCredits: Number(electiveCredits.toFixed(1)),
      electiveCount: chosen.length,
      ruleResults,
      allHardRulesPassed: ruleResults.length === 0 || ruleResults.every(r => r.passed),
      extraCredits: Number(extraCredits.toFixed(1)),
      genEdCredits: Number(genEdCredits.toFixed(1))
    };
  }

  function getCurrentPreset() {
    return presetMap.get(state.presetId) || presetMap.get('custom') || FALLBACK_CUSTOM_PRESET;
  }

  function renderMeta() {
    const meta = activeConfig.meta || {};
    const rules = getActiveRules();
    const semestersCount = (activeConfig.semesters || []).length;
    const totalElectives = (activeConfig.electives || []).length;
    const reqCredits = rules.electiveCreditsRequired ?? 20;
    const reqCount = rules.electiveCountRequired ?? 0;
    const genReq = rules.genEdCoreRequired ?? 6;
    const extraReq = rules.extraPracticeRequired ?? 15;

    const eyebrowText = [meta.school, meta.college].filter(Boolean).join(' · ');
    const eyebrowEl = document.getElementById('brandEyebrow');
    if (eyebrowEl) eyebrowEl.textContent = eyebrowText || '自定义专业培养方案';

    const titleEl = document.getElementById('brandTitle');
    if (titleEl) titleEl.textContent = meta.title || '大学选课与毕业规划器';
    document.title = meta.title || '大学选课与毕业规划器';

    const subEl = document.getElementById('brandSubtitle');
    if (subEl) {
      subEl.textContent = meta.subtitle || [
        meta.majorName ? `${meta.majorName}${meta.majorCode ? ` (${meta.majorCode}${meta.degree ? ' · ' + meta.degree : ''})` : ''}` : '',
        '选修学分 / 硬指标体检 / 学期全景 / GPA估算'
      ].filter(Boolean).join(' · ');
    }

    const footerEl = document.getElementById('footerNote');
    if (footerEl) {
      footerEl.textContent = meta.footerNote || '数据由当前导入的配置生成，仅供参考；具体开课学期与学分认定请以学校教务系统最新通知为准。';
    }

    const routesTitleEl = document.getElementById('routesSectionTitle');
    if (routesTitleEl) {
      routesTitleEl.textContent = reqCount > 0
        ? `① 选择你的未来发展路线（一键配齐 ${reqCount} 门专业选修）`
        : '① 选择你的未来发展路线（一键配齐推荐专业选修）';
    }

    const electiveReqTitleEl = document.getElementById('electiveReqTitle');
    if (electiveReqTitleEl) {
      electiveReqTitleEl.textContent = `专业选修学分进度（需修满 ${reqCredits} 学分）`;
    }

    const hardRulesReqTitleEl = document.getElementById('hardRulesReqTitle');
    if (hardRulesReqTitleEl) {
      const ruleCount = Array.isArray(rules.requiredTags) ? rules.requiredTags.length : 0;
      hardRulesReqTitleEl.textContent = ruleCount > 0
        ? `专业选修毕业 ${ruleCount} 项硬门槛（缺一不可）`
        : '专业选修毕业硬门槛';
    }

    const tabElectivesBtn = document.getElementById('tabElectivesBtn');
    if (tabElectivesBtn) {
      tabElectivesBtn.textContent = reqCount > 0
        ? `📚 专业选修规划 (${totalElectives}选${reqCount})`
        : `📚 专业选修规划 (${totalElectives}门)`;
    }

    const tabRoadmapBtn = document.getElementById('tabRoadmapBtn');
    if (tabRoadmapBtn) {
      tabRoadmapBtn.textContent = `🗓️ ${semestersCount} 学期全景路线图`;
    }

    const tabPitfallsBtn = document.getElementById('tabPitfallsBtn');
    if (tabPitfallsBtn) {
      tabPitfallsBtn.textContent = `⚠️ 课外${extraReq}分 & 通识${genReq}分避坑`;
    }

    const extraPanelTitleEl = document.getElementById('extraPanelTitle');
    if (extraPanelTitleEl) {
      extraPanelTitleEl.textContent = `🏅 课外实践学分规划器（需修满 ${extraReq} 学分）`;
    }

    const genEdPanelTitleEl = document.getElementById('genEdPanelTitle');
    if (genEdPanelTitleEl) {
      genEdPanelTitleEl.textContent = `🎨 通识选修核心素养课（需修满 ${genReq} 学分）`;
    }

    const extraPanelNoteEl = document.getElementById('extraPanelNote');
    if (extraPanelNoteEl && meta.extraNote) {
      extraPanelNoteEl.textContent = meta.extraNote;
    }

    const genEdPanelNoteEl = document.getElementById('genEdPanelNote');
    if (genEdPanelNoteEl && meta.genEdNote) {
      genEdPanelNoteEl.textContent = meta.genEdNote;
    }

    const pitfallsPanelTitleEl = document.getElementById('pitfallsPanelTitle');
    const pitfalls = Array.isArray(meta.pitfalls) ? meta.pitfalls : [];
    if (pitfallsPanelTitleEl) {
      const label = meta.majorName || '毕业';
      pitfallsPanelTitleEl.textContent = pitfalls.length > 0
        ? `🚨 ${label} 毕业 ${pitfalls.length} 大避坑清单`
        : `🚨 ${label} 毕业避坑清单`;
    }

    const pitfallListEl = document.getElementById('pitfallList');
    if (pitfallListEl) {
      if (pitfalls.length === 0) {
        pitfallListEl.innerHTML = '<li>暂无额外避坑说明，可在导入 JSON 的 <code>meta.pitfalls</code> 中补充。</li>';
      } else {
        pitfallListEl.innerHTML = pitfalls.map(p => {
          if (typeof p === 'string') return `<li>${escapeHtml(p)}</li>`;
          const title = p && p.title ? `<strong>${escapeHtml(p.title)}：</strong>` : '';
          const text = p && p.text ? escapeHtml(p.text) : '';
          return `<li>${title}${text}</li>`;
        }).join('');
      }
    }
  }

  function renderFilterGroups() {
    const semSet = new Set();
    (activeConfig.electives || []).forEach(c => {
      if (Number.isFinite(Number(c.semester))) semSet.add(Number(c.semester));
    });
    const semNums = [...semSet].sort((a, b) => a - b);

    if (state.semFilter !== 'all' && !semSet.has(Number(state.semFilter))) {
      state.semFilter = 'all';
    }

    const semLabelMap = new Map();
    (activeConfig.semesters || []).forEach(s => {
      semLabelMap.set(Number(s.num), s.title || `第${s.num}学期`);
    });

    const semGroup = document.getElementById('semFilterGroup');
    if (semGroup) {
      semGroup.innerHTML = [
        `<button class="chip ${state.semFilter === 'all' ? 'active' : ''}" data-sem="all" type="button">全部学期</button>`,
        ...semNums.map(num => {
          const shortTitle = semLabelMap.get(num) || `第${num}学期`;
          return `<button class="chip ${String(state.semFilter) === String(num) ? 'active' : ''}" data-sem="${num}" type="button">${escapeHtml(shortTitle)}</button>`;
        })
      ].join('');
    }

    const tagMeta = getActiveTagMeta();
    const tagKeys = Object.keys(tagMeta);
    if (state.tagFilter !== 'all' && state.tagFilter !== 'selected' && !tagKeys.includes(state.tagFilter)) {
      state.tagFilter = 'all';
    }

    const tagGroup = document.getElementById('tagFilterGroup');
    if (tagGroup) {
      tagGroup.innerHTML = [
        `<button class="chip ${state.tagFilter === 'all' ? 'active' : ''}" data-tag="all" type="button">全部标签</button>`,
        `<button class="chip ${state.tagFilter === 'selected' ? 'active' : ''}" data-tag="selected" type="button">仅看已选</button>`,
        ...tagKeys.map(k => {
          const label = tagMeta[k]?.label || k;
          return `<button class="chip ${state.tagFilter === k ? 'active' : ''}" data-tag="${escapeHtml(k)}" type="button">${escapeHtml(label)}</button>`;
        })
      ].join('');
    }

    const searchInput = document.getElementById('electiveSearchInput');
    if (searchInput && searchInput.value !== state.searchQuery) {
      searchInput.value = state.searchQuery;
    }
    const clearBtn = document.getElementById('btnClearSearch');
    if (clearBtn) clearBtn.hidden = !state.searchQuery;

    const toggleGen = document.getElementById('toggleHideGeneral');
    if (toggleGen) toggleGen.checked = Boolean(state.hideGeneralInRoadmap);
  }

  function renderRoutes() {
    const grid = document.getElementById('routesGrid');
    const presets = activeConfig.routePresets || [];
    if (grid) {
      grid.innerHTML = presets.map(route => {
        const isActive = state.presetId === route.id;
        return `
          <button class="route-pill ${isActive ? 'active' : ''}" data-preset="${escapeHtml(route.id)}" type="button">
            <span class="route-badge">${escapeHtml(route.badge || '路线')}</span>
            <span class="route-name">${escapeHtml(route.name)}</span>
          </button>
        `;
      }).join('');
    }

    const current = getCurrentPreset();
    const detail = document.getElementById('routeDetailCard');
    if (detail) {
      detail.innerHTML = `
        <div class="route-detail-top">
          <span class="route-detail-title">当前路线：${escapeHtml(current.name)}</span>
          <span class="badge badge-sem">${escapeHtml(current.badge || '自由搭配')}</span>
        </div>
        <p class="route-detail-tagline">${escapeHtml(current.tagline || '已按你的选择自由调整专业选修课程。')}</p>
        <div class="route-meta-row">
          <div><strong>适合谁：</strong>${escapeHtml(current.fitFor || '自主规划选课')}</div>
          <div><strong>对口去向：</strong>${escapeHtml(current.jobs || '视所选课程组合而定')}</div>
        </div>
      `;
    }
  }

  function renderDashboard() {
    const rules = getActiveRules();
    const reqCredits = Number(rules.electiveCreditsRequired ?? 20);
    const reqCount = Number(rules.electiveCountRequired ?? 0);
    const genReq = Number(rules.genEdCoreRequired ?? 6);
    const extraReq = Number(rules.extraPracticeRequired ?? 15);
    const m = computeMetrics();

    const countEl = document.getElementById('electiveCountLabel');
    if (countEl) {
      countEl.textContent = reqCount > 0 ? `${m.electiveCount} / ${reqCount} 门` : `${m.electiveCount} 门`;
    }

    const bigEl = document.getElementById('electiveCreditBig');
    if (bigEl) {
      bigEl.textContent = `${m.electiveCredits} / ${reqCredits} 学分`;
      bigEl.className = 'credit-big ' + (m.electiveCredits >= reqCredits ? 'ok' : 'warn');
    }

    const statusEl = document.getElementById('electiveStatusText');
    if (statusEl) {
      const diff = Number((m.electiveCredits - reqCredits).toFixed(1));
      if (diff === 0) statusEl.textContent = '✓ 刚好达标';
      else if (diff > 0) statusEl.textContent = `多选了 ${diff} 分`;
      else statusEl.textContent = `还差 ${Math.abs(diff)} 学分`;
    }

    const pct = reqCredits > 0 ? Math.min(100, (m.electiveCredits / reqCredits) * 100) : 100;
    const fill = document.getElementById('electiveProgressFill');
    if (fill) {
      fill.style.width = `${pct}%`;
      fill.classList.toggle('over', m.electiveCredits > reqCredits);
    }

    const passedCount = m.ruleResults.filter(r => r.passed).length;
    const totalRules = m.ruleResults.length;
    const summaryEl = document.getElementById('hardRulesSummary');
    if (summaryEl) {
      summaryEl.textContent = totalRules === 0
        ? '无额外门槛'
        : m.allHardRulesPassed
          ? `✓ ${totalRules}/${totalRules} 全部达标`
          : `已达标 ${passedCount}/${totalRules}`;
    }

    const pillsEl = document.getElementById('hardRulesPills');
    if (pillsEl) {
      if (totalRules === 0) {
        pillsEl.innerHTML = '<div class="rule-pill pass"><div class="rule-pill-head"><span>已达标</span><span>✓</span></div><div class="rule-pill-sub">当前配置未设置硬门槛标签</div></div>';
      } else {
        pillsEl.innerHTML = m.ruleResults.map(r => {
          const matchedText = r.matchedNames.join('、');
          const needText = `需至少选 ${r.minCount || 1} 门`;
          return `
            <div class="rule-pill ${r.passed ? 'pass' : 'fail'}">
              <div class="rule-pill-head">
                <span>${escapeHtml(r.label)}</span>
                <span>${r.passed ? '✓' : '✗ 缺'}</span>
              </div>
              <div class="rule-pill-sub" title="${escapeHtml(r.passed ? matchedText : needText)}">
                ${escapeHtml(r.passed ? matchedText : '尚未选满足课程')}
              </div>
            </div>
          `;
        }).join('');
      }
    }

    const genEl = document.getElementById('genEdMetricVal');
    if (genEl) {
      genEl.textContent = `${m.genEdCredits} / ${genReq}`;
      genEl.className = 'mini-metric-val ' + (m.genEdCredits >= genReq ? 'ok' : 'warn');
    }

    const exEl = document.getElementById('extraMetricVal');
    if (exEl) {
      exEl.textContent = `${m.extraCredits} / ${extraReq}`;
      exEl.className = 'mini-metric-val ' + (m.extraCredits >= extraReq ? 'ok' : 'warn');
    }
  }

  function renderElectives() {
    const selectedSet = new Set(state.selectedElectives);
    const query = state.searchQuery.trim().toLowerCase();
    const tagMeta = getActiveTagMeta();

    const filtered = (activeConfig.electives || []).filter(course => {
      if (state.semFilter !== 'all' && String(course.semester) !== String(state.semFilter)) {
        return false;
      }
      if (state.tagFilter === 'selected' && !selectedSet.has(course.id)) {
        return false;
      }
      if (state.tagFilter !== 'all' && state.tagFilter !== 'selected') {
        if (!Array.isArray(course.tags) || !course.tags.includes(state.tagFilter)) {
          return false;
        }
      }
      if (query) {
        const hay = `${course.name || ''} ${course.id || ''} ${course.desc || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const grid = document.getElementById('electivesGrid');
    if (!grid) return;

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="panel-card" style="grid-column:1/-1;text-align:center;color:var(--text-light);">
          当前筛选或搜索条件下没有匹配的选修课程，试试清空关键词或切换筛选标签。
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered.map(c => {
      const isSelected = selectedSet.has(c.id);
      const tagBadges = (Array.isArray(c.tags) ? c.tags : []).map(t => {
        const meta = tagMeta[t];
        return meta ? `<span class="badge ${escapeHtml(meta.badgeClass || 'badge-sem')}">${escapeHtml(meta.label)}</span>` : '';
      }).join('');

      const lectureHours = c.lectureHours ?? 0;
      const practiceHours = c.practiceHours ?? 0;
      const hoursText = (lectureHours || practiceHours)
        ? `讲课 ${escapeHtml(lectureHours)}h / 实践 ${escapeHtml(practiceHours)}h`
        : '学时见教务系统';

      return `
        <article class="course-card ${isSelected ? 'selected' : ''}" data-elective="${escapeHtml(c.id)}" tabindex="0" role="button" aria-pressed="${isSelected}">
          <div>
            <div class="course-card-top">
              <div>
                <div class="course-code">${escapeHtml(c.id)}</div>
                <h3 class="course-title">${escapeHtml(c.name)}</h3>
              </div>
              <span class="check-circle">${isSelected ? '✓' : ''}</span>
            </div>
            <div class="course-badges" style="margin-top:8px;">
              <span class="badge badge-sem">第 ${escapeHtml(c.semester)} 学期</span>
              ${tagBadges}
            </div>
            <p class="course-desc" style="margin-top:8px;">${escapeHtml(c.desc || '')}</p>
          </div>
          <div class="course-foot">
            <span><strong>${escapeHtml(c.credits)}</strong> 学分 · 考试</span>
            <span>${hoursText}</span>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderRoadmap() {
    const selectedObjects = getSelectedElectiveObjects();
    const countEl = document.getElementById('roadmapElectiveCount');
    if (countEl) countEl.textContent = selectedObjects.length;

    const doneSet = new Set(state.completedCourses);
    const hideGen = state.hideGeneralInRoadmap;

    const html = (activeConfig.semesters || []).map(sem => {
      const semElectives = selectedObjects
        .filter(e => Number(e.semester) === Number(sem.num))
        .map(e => ({
          id: `el_${e.id}`,
          name: e.name,
          credits: Number(e.credits) || 0,
          type: 'elective',
          exam: '专业选修'
        }));

      const allCourses = [...(sem.courses || []), ...semElectives];
      const totalCredits = allCourses.reduce((s, c) => s + (Number(c.credits) || 0), 0);

      const visibleCourses = hideGen
        ? allCourses.filter(c => c.type !== 'politics' && c.type !== 'general')
        : allCourses;

      const listHtml = visibleCourses.map(c => {
        const isDone = doneSet.has(c.id);
        return `
          <li class="sem-course-item ${c.type === 'elective' ? 'is-elective' : ''} ${isDone ? 'done' : ''}">
            <label class="sem-course-left" style="cursor:pointer;">
              <input type="checkbox" data-done-id="${escapeHtml(c.id)}" ${isDone ? 'checked' : ''} />
              <span class="sem-course-name">${escapeHtml(c.name)}</span>
            </label>
            <span class="sem-course-tag">${escapeHtml(c.credits)}分 · ${escapeHtml(c.exam || '必修')}</span>
          </li>
        `;
      }).join('');

      return `
        <div class="sem-card">
          <div class="sem-head">
            <h3 class="sem-title">${escapeHtml(sem.title)}</h3>
            <span class="sem-credits">共 ${Number(totalCredits.toFixed(1))} 分</span>
          </div>
          ${sem.warning ? `<div class="sem-warning">${escapeHtml(sem.warning)}</div>` : ''}
          ${sem.tip ? `<p class="sem-tip">${escapeHtml(sem.tip)}</p>` : ''}
          <ul class="sem-course-list">
            ${listHtml || '<li style="font-size:12px;color:var(--text-light);">当前筛选下本学期无硬核课程</li>'}
          </ul>
        </div>
      `;
    }).join('');

    const grid = document.getElementById('roadmapGrid');
    if (grid) grid.innerHTML = html;
  }

  function renderExtraTracker() {
    const listEl = document.getElementById('extraTrackerList');
    if (listEl) {
      listEl.innerHTML = state.extraItems.length === 0
        ? '<div style="font-size:13px;color:var(--text-light);">暂无预设项，可通过下方表单自由添加。</div>'
        : state.extraItems.map((item, idx) => `
          <div class="tracker-row ${item.checked ? 'checked' : ''}">
            <div class="tracker-info">
              <input type="checkbox" data-extra-check="${idx}" ${item.checked ? 'checked' : ''} />
              <div>
                <div class="tracker-cat">${escapeHtml(item.category || '课外实践')}</div>
                <div class="tracker-name">${escapeHtml(item.name)}</div>
                ${item.note ? `<div class="tracker-note">${escapeHtml(item.note)}</div>` : ''}
              </div>
            </div>
            <div class="stepper">
              <button class="step-btn" type="button" data-extra-step="-0.5" data-idx="${idx}" aria-label="减少0.5分">-</button>
              <span class="step-val">${escapeHtml(item.credits)} 分</span>
              <button class="step-btn" type="button" data-extra-step="0.5" data-idx="${idx}" aria-label="增加0.5分">+</button>
            </div>
          </div>
        `).join('');
    }

    const genEl = document.getElementById('genEdTrackerList');
    if (genEl) {
      genEl.innerHTML = state.genEdItems.length === 0
        ? '<div style="font-size:13px;color:var(--text-light);">当前配置暂无预设通识核查项。</div>'
        : state.genEdItems.map((item, idx) => `
          <div class="tracker-row ${item.checked ? 'checked' : ''}">
            <div class="tracker-info">
              <input type="checkbox" data-gened-check="${idx}" ${item.checked ? 'checked' : ''} />
              <div>
                <div class="tracker-cat">${escapeHtml(item.module || '通识选修')}</div>
                <div class="tracker-name">${escapeHtml(item.name)}</div>
              </div>
            </div>
            <span class="step-val">${escapeHtml(item.credits)} 分</span>
          </div>
        `).join('');
    }
  }

  function renderGpa() {
    const container = document.getElementById('gpaPanelContainer');
    if (!container || !window.PlannerGPA || typeof window.PlannerGPA.renderGpaPanel !== 'function') {
      return;
    }
    const allCourses = buildAllGpaCourses();
    window.PlannerGPA.renderGpaPanel(container, allCourses, {
      gpaScale: state.gpaScale,
      scores: state.scores,
      targetGpa: state.targetGpa,
      targetRemainingCredits: state.targetRemainingCredits,
      customGpaCourses: state.customGpaCourses
    }, {
      onScaleChange(scale) {
        state.gpaScale = scale === '4.0' ? '4.0' : '5.0';
        if (state.gpaScale === '4.0' && state.targetGpa !== '' && Number(state.targetGpa) > 4.0) {
          state.targetGpa = 3.5;
        }
        saveState();
        renderGpa();
      },
      onScoreChange(courseId, val) {
        if (val === '' || val === null || val === undefined) {
          delete state.scores[courseId];
        } else {
          const num = Number(val);
          if (Number.isFinite(num)) state.scores[courseId] = clampScore(num);
        }
        saveState();
      },
      onClearAllScores() {
        state.scores = {};
        saveState();
        renderGpa();
        showToast('已清空所有已录入成绩');
      },
      onTargetChange(targetGpa, remainingCredits) {
        state.targetGpa = normalizeTargetField(targetGpa, state.targetGpa, 0);
        state.targetRemainingCredits = normalizeTargetField(remainingCredits, state.targetRemainingCredits, 0);
        saveState();
      },
      onAddCustomCourse(name, credits, semester, score) {
        const cleanName = String(name || '').trim();
        const cr = Number(credits);
        const sem = Math.max(1, Math.round(Number(semester) || 1));
        if (!cleanName || !Number.isFinite(cr) || cr <= 0) {
          showToast('请填写有效的课程名称与正数学分');
          return;
        }
        const id = 'gpa_custom_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
        state.customGpaCourses.push({
          id,
          name: cleanName,
          credits: Number(cr.toFixed(1)),
          semester: sem,
          type: 'custom'
        });
        if (score !== '' && score !== null && score !== undefined && Number.isFinite(Number(score))) {
          state.scores[id] = clampScore(Number(score));
        }
        saveState();
        renderGpa();
        showToast(`已添加自定义课程：${cleanName}`);
      },
      onRemoveCustomCourse(courseId) {
        state.customGpaCourses = state.customGpaCourses.filter(c => c.id !== courseId);
        delete state.scores[courseId];
        saveState();
        renderGpa();
        showToast('已移除自定义课程');
      }
    });
  }

  function renderTabs() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === state.activeTab);
    });
  }

  function renderAll() {
    applyTheme();
    renderMeta();
    renderRoutes();
    renderDashboard();
    renderTabs();
    renderFilterGroups();
    renderElectives();
    renderRoadmap();
    renderExtraTracker();
    renderGpa();
  }

  function selectPreset(presetId) {
    const preset = presetMap.get(presetId);
    if (!preset) return;
    state.presetId = presetId;
    if (Array.isArray(preset.electives)) {
      state.selectedElectives = preset.electives.filter(id => electiveMap.has(id));
    }
    saveState();
    renderAll();
    showToast(`已切换到：${preset.name}`);
  }

  function toggleElective(courseId) {
    const idx = state.selectedElectives.indexOf(courseId);
    if (idx >= 0) {
      state.selectedElectives.splice(idx, 1);
    } else {
      state.selectedElectives.push(courseId);
    }
    const currentSorted = [...state.selectedElectives].sort().join(',');
    const matchedPreset = (activeConfig.routePresets || []).find(
      p => Array.isArray(p.electives) && [...p.electives].sort().join(',') === currentSorted
    );
    state.presetId = matchedPreset ? matchedPreset.id : 'custom';
    saveState();
    renderRoutes();
    renderDashboard();
    renderElectives();
    renderRoadmap();
    renderGpa();
  }

  function buildCopyText() {
    const meta = activeConfig.meta || {};
    const rules = getActiveRules();
    const tagMeta = getActiveTagMeta();
    const m = computeMetrics();
    const preset = getCurrentPreset();
    const gpaStats = getGpaStats();

    const bySem = {};
    m.chosen.forEach(c => {
      if (!bySem[c.semester]) bySem[c.semester] = [];
      const tagStr = (Array.isArray(c.tags) ? c.tags : [])
        .map(t => tagMeta[t]?.label)
        .filter(Boolean)
        .join('/');
      bySem[c.semester].push(`${c.name}(${c.credits}分${tagStr ? '·' + tagStr : ''})`);
    });

    const semLines = Object.keys(bySem)
      .sort((a, b) => Number(a) - Number(b))
      .map(s => `- 第${s}学期：${bySem[s].join('、')}`)
      .join('\n');

    const rulesLine = m.ruleResults.length > 0
      ? m.ruleResults
        .map(r => `${r.label}: ${r.passed ? '✅已达标(' + r.matchedNames.join('、') + ')' : '❌未达标'}`)
        .join('\n')
      : '无额外硬门槛标签要求';

    const headerLabel = [
      meta.school || '',
      meta.majorName ? `${meta.majorName}${meta.majorCode ? `(${meta.majorCode})` : ''}` : (meta.title || '选课规划')
    ].filter(Boolean).join(' ');

    const lines = [
      `【${headerLabel} · 选课与毕业规划】`,
      `当前路线：${preset.name}`,
      `专业选修：${m.electiveCredits} / ${rules.electiveCreditsRequired ?? 20} 学分（共 ${m.electiveCount} 门）`,
      ``,
      `📌 选修清单（按学期）：`,
      semLines || '- 暂未选择选修课',
      ``,
      `🎯 硬指标体检：`,
      rulesLine,
      ``,
      `🏅 其余指标：通识核心素养 ${m.genEdCredits}/${rules.genEdCoreRequired ?? 6} 学分 | 课外实践 ${m.extraCredits}/${rules.extraPracticeRequired ?? 15} 学分`
    ];

    if (gpaStats && gpaStats.gradedCredits > 0) {
      lines.push(`🎓 GPA 估算（${state.gpaScale} 制）：当前 GPA ${gpaStats.gpa.toFixed(2)} | 加权均分 ${gpaStats.weightedAvg.toFixed(2)} | 已录 ${gpaStats.gradedCredits} 学分`);
    }

    return lines.join('\n');
  }

  async function copyTextWithFallback(text, successMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast(successMsg);
        return;
      }
    } catch {
      // fallback below
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast(successMsg);
  }

  function copyPlan() {
    copyTextWithFallback(buildCopyText(), '已复制选课规划清单到剪贴板！');
  }

  function wrapLines(ctx, text, maxWidth) {
    const lines = [];
    let current = '';
    for (const ch of String(text || '')) {
      if (ctx.measureText(current + ch).width > maxWidth && current) {
        lines.push(current);
        current = ch;
      } else {
        current += ch;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function exportCardPNG() {
    const canvas = document.getElementById('exportCanvas');
    const ctx = canvas.getContext('2d');
    const meta = activeConfig.meta || {};
    const rules = getActiveRules();
    const tagMeta = getActiveTagMeta();
    const m = computeMetrics();
    const preset = getCurrentPreset();
    const gpaStats = getGpaStats();
    const hasGpa = Boolean(gpaStats && gpaStats.gradedCredits > 0);

    const W = 1080;
    const contentWidth = W - 180;
    const fontFamily = '"PingFang SC", "Microsoft YaHei", sans-serif';

    // 预计算折行与动态高度，防止选课过多时裁剪
    ctx.font = `600 24px ${fontFamily}`;
    const hardStr = m.ruleResults.length > 0
      ? m.ruleResults.map(r => `${r.label}${r.passed ? ' ✓' : ' ✗'}`).join('   |   ')
      : '无额外硬门槛要求';
    const hardLines = wrapLines(ctx, `硬门槛体检：${hardStr}`, contentWidth);

    ctx.font = `500 24px ${fontFamily}`;
    const courseLineGroups = m.chosen.length === 0
      ? [['暂未选择专业选修课程']]
      : m.chosen.map((c, i) => {
        const tagText = (Array.isArray(c.tags) ? c.tags : [])
          .map(t => tagMeta[t]?.label)
          .filter(Boolean)
          .join(' · ');
        const line = `${i + 1}. [第${c.semester}学期] ${c.name}（${c.credits}分）${tagText ? ' — ' + tagText : ''}`;
        return wrapLines(ctx, line, contentWidth);
      });

    const totalCourseLines = courseLineGroups.reduce((sum, g) => sum + g.length, 0);
    const courseBlockHeight = totalCourseLines * 38 + courseLineGroups.length * 8;
    const gpaBlockHeight = hasGpa ? 48 : 0;

    const topBannerH = 228;
    const cardTop = 254;
    const cardPaddingTop = 64;
    const cardHeaderHeight = 52 + hardLines.length * 36 + 44 + gpaBlockHeight + 36 + 56;
    const cardPaddingBottom = 48;
    const cardHeight = Math.max(540, cardPaddingTop + cardHeaderHeight + courseBlockHeight + cardPaddingBottom);
    const H = cardTop + cardHeight + 88;

    canvas.width = W;
    canvas.height = H;

    ctx.fillStyle = '#f5f7fb';
    ctx.fillRect(0, 0, W, H);

    // Header banner
    const grad = ctx.createLinearGradient(0, 0, W, topBannerH);
    grad.addColorStop(0, '#005b46');
    grad.addColorStop(1, '#0d9488');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, topBannerH);

    const schoolMajorLine = [
      meta.school || '',
      meta.majorName ? `${meta.majorName}${meta.majorCode ? ` (${meta.majorCode})` : ''}` : ''
    ].filter(Boolean).join(' · ') || '自定义专业培养方案';

    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = `600 24px ${fontFamily}`;
    ctx.fillText(schoolMajorLine, 60, 72);

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 42px ${fontFamily}`;
    const cardTitle = meta.title || '我的选课与毕业规划卡片';
    const titleFitted = wrapLines(ctx, cardTitle, W - 120)[0] || cardTitle;
    ctx.fillText(titleFitted, 60, 134);

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `600 26px ${fontFamily}`;
    ctx.fillText(`规划路线：${preset.name}`, 60, 186);

    // Main Card
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(48, cardTop, W - 96, cardHeight, 24);
    ctx.fill();

    let y = cardTop + cardPaddingTop;
    ctx.fillStyle = '#007a5e';
    ctx.font = `800 32px ${fontFamily}`;
    ctx.fillText(
      `专业选修学分：${m.electiveCredits} / ${rules.electiveCreditsRequired ?? 20} 学分（${m.electiveCount} 门）`,
      90,
      y
    );

    y += 52;
    ctx.fillStyle = '#334155';
    ctx.font = `600 24px ${fontFamily}`;
    hardLines.forEach(hl => {
      ctx.fillText(hl, 90, y);
      y += 36;
    });

    y += 8;
    ctx.fillText(
      `通识核心素养：${m.genEdCredits} / ${rules.genEdCoreRequired ?? 6} 学分     课外实践学分：${m.extraCredits} / ${rules.extraPracticeRequired ?? 15} 学分`,
      90,
      y
    );

    if (hasGpa) {
      y += 42;
      ctx.fillStyle = '#0f766e';
      ctx.font = `700 24px ${fontFamily}`;
      ctx.fillText(
        `GPA 估算（${state.gpaScale} 制）：${gpaStats.gpa.toFixed(2)}   |   加权均分：${gpaStats.weightedAvg.toFixed(2)}   |   已录 ${gpaStats.gradedCredits} 学分`,
        90,
        y
      );
    }

    y += 34;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(90, y);
    ctx.lineTo(W - 90, y);
    ctx.stroke();

    y += 52;
    ctx.fillStyle = '#0f172a';
    ctx.font = `800 28px ${fontFamily}`;
    ctx.fillText('已选专业选修课清单：', 90, y);
    y += 46;

    ctx.font = `500 24px ${fontFamily}`;
    courseLineGroups.forEach(group => {
      group.forEach(wl => {
        ctx.fillStyle = m.chosen.length === 0 ? '#64748b' : '#1e293b';
        ctx.fillText(wl, 96, y);
        y += 38;
      });
      y += 8;
    });

    // Bottom note
    ctx.fillStyle = '#64748b';
    ctx.font = `500 20px ${fontFamily}`;
    const footerShort = (meta.majorName ? `数据依据 ${meta.school || ''}《${meta.majorName}》配置整理` : '数据由当前导入配置整理') + '，具体以学校教务系统最新通知为准';
    ctx.fillText(wrapLines(ctx, footerShort, W - 120)[0] || footerShort, 60, H - 36);

    const safeName = (meta.majorName || '专业规划').replace(/[\\/:*?"<>|\s]+/g, '_');
    const safePreset = (preset.name || '自定义').replace(/[\\/:*?"<>|\s]+/g, '_');
    const link = document.createElement('a');
    link.download = `${safeName}_选课规划_${safePreset}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('已导出规划卡片图片！');
  }

  // Modal helpers
  function showConfigError(msg) {
    const el = document.getElementById('configImportError');
    if (!el) return;
    if (!msg) {
      el.hidden = true;
      el.textContent = '';
      return;
    }
    el.hidden = false;
    el.textContent = msg;
  }

  function openConfigModal() {
    const modal = document.getElementById('configModal');
    if (!modal) return;
    showConfigError('');
    const promptEl = document.getElementById('aiPromptPreview');
    if (promptEl && window.PlannerConfigIO && typeof window.PlannerConfigIO.getAiJsonPrompt === 'function') {
      promptEl.value = window.PlannerConfigIO.getAiJsonPrompt();
    }
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeConfigModal() {
    const modal = document.getElementById('configModal');
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  function applyImportedConfigObj(rawObj) {
    if (!window.PlannerConfigIO || typeof window.PlannerConfigIO.validateMajorConfig !== 'function') {
      showConfigError('配置校验模块 config-io.js 未正确加载。');
      return false;
    }
    const res = window.PlannerConfigIO.validateMajorConfig(rawObj);
    if (!res.ok) {
      showConfigError('配置校验未通过：\n- ' + (res.errors || ['未知错误']).join('\n- '));
      return false;
    }
    activeConfig = res.config;
    rebuildMaps();
    const defaultPreset = getDefaultPreset(activeConfig);
    state = {
      ...createDefaultState(activeConfig, {
        customConfig: res.config,
        theme: state.theme
      }),
      presetId: defaultPreset.id,
      selectedElectives: Array.isArray(defaultPreset.electives)
        ? defaultPreset.electives.filter(id => electiveMap.has(id))
        : [],
      gpaScale: state.gpaScale
    };
    saveState();
    renderAll();
    showConfigError('');
    closeConfigModal();
    showToast(`已切换专业配置：${activeConfig.meta?.title || activeConfig.meta?.majorName || '自定义专业'}`);
    return true;
  }

  function applyConfigFromTextarea() {
    const ta = document.getElementById('configJsonTextarea');
    const rawText = (ta?.value || '').trim();
    if (!rawText) {
      showConfigError('请先粘贴专业配置 JSON，或点击“选择 JSON 文件”上传。');
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (err) {
      showConfigError(`JSON 格式解析失败：${err.message}`);
      return;
    }
    applyImportedConfigObj(parsed);
  }

  function buildProgressBackup() {
    return {
      version: '1.2',
      exportedAt: new Date().toISOString(),
      presetId: state.presetId,
      selectedElectives: state.selectedElectives,
      completedCourses: state.completedCourses,
      extraItems: state.extraItems,
      genEdItems: state.genEdItems,
      scores: state.scores,
      gpaScale: state.gpaScale,
      targetGpa: state.targetGpa,
      targetRemainingCredits: state.targetRemainingCredits,
      customGpaCourses: state.customGpaCourses,
      theme: state.theme,
      customConfig: state.customConfig || null
    };
  }

  // Event Binding
  document.getElementById('routesGrid').addEventListener('click', e => {
    const btn = e.target.closest('[data-preset]');
    if (btn) selectPreset(btn.dataset.preset);
  });

  document.getElementById('electivesGrid').addEventListener('click', e => {
    const card = e.target.closest('[data-elective]');
    if (card) toggleElective(card.dataset.elective);
  });

  document.getElementById('electivesGrid').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      const card = e.target.closest('[data-elective]');
      if (card) {
        e.preventDefault();
        toggleElective(card.dataset.elective);
      }
    }
  });

  document.querySelector('.tabs-nav').addEventListener('click', e => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    state.activeTab = btn.dataset.tab;
    saveState();
    renderTabs();
    if (state.activeTab === 'tabGpa') {
      renderGpa();
    }
  });

  document.getElementById('semFilterGroup').addEventListener('click', e => {
    const chip = e.target.closest('[data-sem]');
    if (!chip) return;
    state.semFilter = chip.dataset.sem;
    saveState();
    renderFilterGroups();
    renderElectives();
  });

  document.getElementById('tagFilterGroup').addEventListener('click', e => {
    const chip = e.target.closest('[data-tag]');
    if (!chip) return;
    state.tagFilter = chip.dataset.tag;
    saveState();
    renderFilterGroups();
    renderElectives();
  });

  const searchInputEl = document.getElementById('electiveSearchInput');
  const clearSearchBtn = document.getElementById('btnClearSearch');
  if (searchInputEl) {
    searchInputEl.addEventListener('input', e => {
      state.searchQuery = e.target.value;
      if (clearSearchBtn) clearSearchBtn.hidden = !state.searchQuery;
      saveState();
      renderElectives();
    });
  }
  if (clearSearchBtn) {
    clearSearchBtn.addEventListener('click', () => {
      state.searchQuery = '';
      if (searchInputEl) {
        searchInputEl.value = '';
        searchInputEl.focus();
      }
      clearSearchBtn.hidden = true;
      saveState();
      renderElectives();
    });
  }

  document.getElementById('toggleHideGeneral').addEventListener('change', e => {
    state.hideGeneralInRoadmap = e.target.checked;
    saveState();
    renderRoadmap();
  });

  document.getElementById('roadmapGrid').addEventListener('change', e => {
    const id = e.target.dataset.doneId;
    if (!id) return;
    const set = new Set(state.completedCourses);
    if (e.target.checked) set.add(id);
    else set.delete(id);
    state.completedCourses = [...set];
    saveState();
    renderRoadmap();
  });

  document.getElementById('extraTrackerList').addEventListener('change', e => {
    const idx = e.target.dataset.extraCheck;
    if (idx === undefined) return;
    state.extraItems[Number(idx)].checked = e.target.checked;
    saveState();
    renderDashboard();
    renderExtraTracker();
  });

  document.getElementById('extraTrackerList').addEventListener('click', e => {
    const step = e.target.dataset.extraStep;
    if (!step) return;
    const idx = Number(e.target.dataset.idx);
    const next = Math.max(0.5, Number(state.extraItems[idx].credits) + Number(step));
    state.extraItems[idx].credits = Number(next.toFixed(1));
    saveState();
    renderDashboard();
    renderExtraTracker();
  });

  document.getElementById('genEdTrackerList').addEventListener('change', e => {
    const idx = e.target.dataset.genedCheck;
    if (idx === undefined) return;
    state.genEdItems[Number(idx)].checked = e.target.checked;
    saveState();
    renderDashboard();
    renderExtraTracker();
  });

  document.getElementById('btnAddCustomExtra').addEventListener('click', () => {
    const nameInput = document.getElementById('customExtraName');
    const crInput = document.getElementById('customExtraCredits');
    const name = nameInput.value.trim();
    const credits = Math.max(0.5, parseFloat(crInput.value) || 1);
    if (!name) {
      showToast('请先填写自定义项目名称');
      return;
    }
    state.extraItems.push({
      id: 'ex_custom_' + Date.now(),
      category: '自定义课外实践',
      name,
      credits: Number(credits.toFixed(1)),
      checked: true,
      note: '个人规划补充项'
    });
    nameInput.value = '';
    saveState();
    renderDashboard();
    renderExtraTracker();
    showToast('已添加课外实践规划项');
  });

  document.getElementById('btnThemeToggle').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveState();
    applyTheme();
  });

  document.getElementById('btnCopyPlan').addEventListener('click', copyPlan);
  document.getElementById('btnExportPng').addEventListener('click', exportCardPNG);
  document.getElementById('btnReset').addEventListener('click', () => {
    state = createDefaultState(activeConfig, {
      customConfig: state.customConfig,
      theme: state.theme
    });
    saveState();
    renderAll();
    showToast('已恢复当前专业的默认推荐规划');
  });

  // Modal bindings
  document.getElementById('btnOpenConfig').addEventListener('click', openConfigModal);
  document.getElementById('btnCloseConfig').addEventListener('click', closeConfigModal);
  document.getElementById('configModal').addEventListener('click', e => {
    if (e.target.id === 'configModal') closeConfigModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      const modal = document.getElementById('configModal');
      if (modal && !modal.hidden) closeConfigModal();
    }
  });

  document.getElementById('btnApplyConfigJson').addEventListener('click', applyConfigFromTextarea);

  document.getElementById('configFileInput').addEventListener('change', async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    e.target.value = '';
    try {
      if (!window.PlannerConfigIO || typeof window.PlannerConfigIO.readJsonFile !== 'function') {
        throw new Error('config-io.js 未加载');
      }
      const obj = await window.PlannerConfigIO.readJsonFile(file);
      const ta = document.getElementById('configJsonTextarea');
      if (ta) ta.value = JSON.stringify(obj, null, 2);
      applyImportedConfigObj(obj);
    } catch (err) {
      showConfigError(err.message || '读取 JSON 文件失败');
    }
  });

  document.getElementById('btnDownloadConfigTemplate').addEventListener('click', () => {
    if (!window.PlannerConfigIO || typeof window.PlannerConfigIO.downloadJson !== 'function') {
      showToast('导出模块未加载');
      return;
    }
    const safeName = (activeConfig.meta?.majorName || 'major').replace(/[\\/:*?"<>|\s]+/g, '_');
    window.PlannerConfigIO.downloadJson(`${safeName}_planner_config.json`, activeConfig);
    showToast('已下载当前专业配置 JSON 模板');
  });

  document.getElementById('btnRestoreDefaultConfig').addEventListener('click', () => {
    activeConfig = DEFAULT_CONFIG;
    rebuildMaps();
    state = createDefaultState(DEFAULT_CONFIG, {
      customConfig: null,
      theme: state.theme
    });
    saveState();
    renderAll();
    showConfigError('');
    closeConfigModal();
    showToast('已恢复默认 DGUT 光电培养方案');
  });

  document.getElementById('btnCopyAiPrompt').addEventListener('click', () => {
    const promptEl = document.getElementById('aiPromptPreview');
    const text = (promptEl && promptEl.value)
      || (window.PlannerConfigIO && window.PlannerConfigIO.getAiJsonPrompt
        ? window.PlannerConfigIO.getAiJsonPrompt()
        : '');
    if (!text) {
      showToast('暂无可复制的 Prompt');
      return;
    }
    copyTextWithFallback(text, '已复制 AI 转换 Prompt！');
  });

  document.getElementById('btnExportBackup').addEventListener('click', () => {
    if (!window.PlannerConfigIO || typeof window.PlannerConfigIO.downloadJson !== 'function') {
      showToast('导出模块未加载');
      return;
    }
    const dateStr = new Date().toISOString().slice(0, 10);
    window.PlannerConfigIO.downloadJson(`course_planner_backup_${dateStr}.json`, buildProgressBackup());
    showToast('已导出个人进度备份 JSON');
  });

  document.getElementById('btnImportBackup').addEventListener('click', () => {
    const input = document.getElementById('backupFileInput');
    if (input) input.click();
  });

  document.getElementById('backupFileInput').addEventListener('change', async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    e.target.value = '';
    try {
      if (!window.PlannerConfigIO || typeof window.PlannerConfigIO.readJsonFile !== 'function') {
        throw new Error('config-io.js 未加载');
      }
      const rawObj = await window.PlannerConfigIO.readJsonFile(file);
      const res = window.PlannerConfigIO.validateProgressBackup(rawObj);
      if (!res.ok) {
        showConfigError('备份校验未通过：\n- ' + (res.errors || ['未知错误']).join('\n- '));
        return;
      }
      const b = res.backup;
      const customCfg = b.customConfig ? validateConfigSafe(b.customConfig) : null;
      activeConfig = customCfg || DEFAULT_CONFIG;
      rebuildMaps();

      const base = createDefaultState(activeConfig, {
        customConfig: customCfg,
        theme: b.theme || state.theme
      });

      state = {
        ...base,
        presetId: b.presetId || base.presetId,
        selectedElectives: Array.isArray(b.selectedElectives)
          ? b.selectedElectives.filter(id => electiveMap.has(id))
          : base.selectedElectives,
        completedCourses: Array.isArray(b.completedCourses) ? b.completedCourses : base.completedCourses,
        extraItems: Array.isArray(b.extraItems) && b.extraItems.length ? b.extraItems : base.extraItems,
        genEdItems: Array.isArray(b.genEdItems) && b.genEdItems.length ? b.genEdItems : base.genEdItems,
        scores: sanitizeScores(b.scores),
        gpaScale: b.gpaScale === '4.0' ? '4.0' : (b.gpaScale === '5.0' ? '5.0' : base.gpaScale),
        targetGpa: normalizeTargetField(b.targetGpa, base.targetGpa, 0),
        targetRemainingCredits: normalizeTargetField(b.targetRemainingCredits, base.targetRemainingCredits, 0),
        customGpaCourses: sanitizeCustomGpaCourses(b.customGpaCourses),
        theme: b.theme === 'dark' ? 'dark' : (b.theme === 'light' ? 'light' : state.theme),
        customConfig: customCfg
      };

      saveState();
      renderAll();
      showConfigError('');
      closeConfigModal();
      showToast('已恢复个人进度备份！');
    } catch (err) {
      showConfigError(err.message || '恢复备份文件失败');
    }
  });

  renderAll();
})();
