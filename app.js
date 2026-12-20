(() => {
  const STORAGE_KEY = 'dgut_oe_planner_v1';

  const electiveMap = new Map(ELECTIVES.map(e => [e.id, e]));
  const presetMap = new Map(ROUTE_PRESETS.map(r => [r.id, r]));

  function cloneDefaultExtra() {
    return DEFAULT_EXTRA_ITEMS.map(item => ({ ...item }));
  }

  function cloneDefaultGenEd() {
    return DEFAULT_GEN_ED_ITEMS.map(item => ({ ...item }));
  }

  function createDefaultState() {
    const defaultPreset = presetMap.get('ai_pm');
    return {
      presetId: 'ai_pm',
      selectedElectives: [...defaultPreset.electives],
      completedCourses: [],
      extraItems: cloneDefaultExtra(),
      genEdItems: cloneDefaultGenEd(),
      activeTab: 'tabElectives',
      semFilter: 'all',
      tagFilter: 'all',
      hideGeneralInRoadmap: false
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const base = createDefaultState();
      return {
        ...base,
        ...parsed,
        selectedElectives: Array.isArray(parsed.selectedElectives)
          ? parsed.selectedElectives.filter(id => electiveMap.has(id))
          : base.selectedElectives,
        completedCourses: Array.isArray(parsed.completedCourses) ? parsed.completedCourses : [],
        extraItems: Array.isArray(parsed.extraItems) && parsed.extraItems.length
          ? parsed.extraItems
          : base.extraItems,
        genEdItems: Array.isArray(parsed.genEdItems) && parsed.genEdItems.length
          ? parsed.genEdItems
          : base.genEdItems
      };
    } catch {
      return createDefaultState();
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

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function getSelectedElectiveObjects() {
    return state.selectedElectives
      .map(id => electiveMap.get(id))
      .filter(Boolean)
      .sort((a, b) => a.semester - b.semester || a.id.localeCompare(b.id));
  }

  function computeMetrics() {
    const chosen = getSelectedElectiveObjects();
    const electiveCredits = chosen.reduce((sum, c) => sum + c.credits, 0);

    const ruleResults = GRADUATION_RULES.requiredTags.map(rule => {
      const matched = chosen.filter(c => c.tags.includes(rule.key));
      return {
        ...rule,
        passed: matched.length >= rule.minCount,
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
      electiveCredits,
      electiveCount: chosen.length,
      ruleResults,
      allHardRulesPassed: ruleResults.every(r => r.passed),
      extraCredits,
      genEdCredits
    };
  }

  function renderRoutes() {
    const grid = document.getElementById('routesGrid');
    grid.innerHTML = ROUTE_PRESETS.map(route => {
      const isActive = state.presetId === route.id;
      return `
        <button class="route-pill ${isActive ? 'active' : ''}" data-preset="${route.id}" type="button">
          <span class="route-badge">${route.badge}</span>
          <span class="route-name">${route.name}</span>
        </button>
      `;
    }).join('');

    const current = presetMap.get(state.presetId) || presetMap.get('custom');
    const detail = document.getElementById('routeDetailCard');
    detail.innerHTML = `
      <div class="route-detail-top">
        <span class="route-detail-title">当前路线：${current.name}</span>
        <span class="badge badge-sem">${current.badge}</span>
      </div>
      <p class="route-detail-tagline">${current.tagline}</p>
      <div class="route-meta-row">
        <div><strong>适合谁：</strong>${current.fitFor}</div>
        <div><strong>对口去向：</strong>${current.jobs}</div>
      </div>
    `;
  }

  function renderDashboard() {
    const m = computeMetrics();

    document.getElementById('electiveCountLabel').textContent =
      `${m.electiveCount} / ${GRADUATION_RULES.electiveCountRequired} 门`;

    const bigEl = document.getElementById('electiveCreditBig');
    bigEl.textContent = `${m.electiveCredits} / ${GRADUATION_RULES.electiveCreditsRequired} 学分`;
    bigEl.className = 'credit-big ' + (m.electiveCredits >= GRADUATION_RULES.electiveCreditsRequired ? 'ok' : 'warn');

    const statusEl = document.getElementById('electiveStatusText');
    if (m.electiveCredits === GRADUATION_RULES.electiveCreditsRequired) {
      statusEl.textContent = '✓ 刚好达标';
    } else if (m.electiveCredits > GRADUATION_RULES.electiveCreditsRequired) {
      statusEl.textContent = `多选了 ${m.electiveCredits - GRADUATION_RULES.electiveCreditsRequired} 分`;
    } else {
      statusEl.textContent = `还差 ${GRADUATION_RULES.electiveCreditsRequired - m.electiveCredits} 学分`;
    }

    const pct = Math.min(100, (m.electiveCredits / GRADUATION_RULES.electiveCreditsRequired) * 100);
    const fill = document.getElementById('electiveProgressFill');
    fill.style.width = `${pct}%`;
    fill.classList.toggle('over', m.electiveCredits > GRADUATION_RULES.electiveCreditsRequired);

    const passedCount = m.ruleResults.filter(r => r.passed).length;
    document.getElementById('hardRulesSummary').textContent =
      m.allHardRulesPassed ? '✓ 3/3 全部达标' : `已达标 ${passedCount}/3`;

    document.getElementById('hardRulesPills').innerHTML = m.ruleResults.map(r => `
      <div class="rule-pill ${r.passed ? 'pass' : 'fail'}">
        <div class="rule-pill-head">
          <span>${r.label}</span>
          <span>${r.passed ? '✓' : '✗ 缺'}</span>
        </div>
        <div class="rule-pill-sub" title="${r.passed ? r.matchedNames.join('、') : '需至少选 1 门'}">
          ${r.passed ? r.matchedNames.join('、') : '尚未选满足课程'}
        </div>
      </div>
    `).join('');

    const genEl = document.getElementById('genEdMetricVal');
    genEl.textContent = `${m.genEdCredits} / ${GRADUATION_RULES.genEdCoreRequired}`;
    genEl.className = 'mini-metric-val ' + (m.genEdCredits >= GRADUATION_RULES.genEdCoreRequired ? 'ok' : 'warn');

    const exEl = document.getElementById('extraMetricVal');
    exEl.textContent = `${Number(m.extraCredits.toFixed(1))} / ${GRADUATION_RULES.extraPracticeRequired}`;
    exEl.className = 'mini-metric-val ' + (m.extraCredits >= GRADUATION_RULES.extraPracticeRequired ? 'ok' : 'warn');
  }

  function renderElectives() {
    const selectedSet = new Set(state.selectedElectives);
    const filtered = ELECTIVES.filter(course => {
      if (state.semFilter !== 'all' && String(course.semester) !== String(state.semFilter)) {
        return false;
      }
      if (state.tagFilter === 'selected') {
        return selectedSet.has(course.id);
      }
      if (state.tagFilter !== 'all') {
        return course.tags.includes(state.tagFilter);
      }
      return true;
    });

    const grid = document.getElementById('electivesGrid');
    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="panel-card" style="grid-column:1/-1;text-align:center;color:var(--text-light);">
          当前筛选条件下没有匹配的选修课程，试试切换上方筛选标签。
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered.map(c => {
      const isSelected = selectedSet.has(c.id);
      const tagBadges = c.tags.map(t => {
        const meta = TAG_META[t];
        return meta ? `<span class="badge ${meta.badgeClass}">${meta.label}</span>` : '';
      }).join('');

      return `
        <article class="course-card ${isSelected ? 'selected' : ''}" data-elective="${c.id}" tabindex="0" role="button" aria-pressed="${isSelected}">
          <div>
            <div class="course-card-top">
              <div>
                <div class="course-code">${c.id}</div>
                <h3 class="course-title">${c.name}</h3>
              </div>
              <span class="check-circle">${isSelected ? '✓' : ''}</span>
            </div>
            <div class="course-badges" style="margin-top:8px;">
              <span class="badge badge-sem">第 ${c.semester} 学期</span>
              ${tagBadges}
            </div>
            <p class="course-desc" style="margin-top:8px;">${c.desc}</p>
          </div>
          <div class="course-foot">
            <span><strong>${c.credits}</strong> 学分 · 考试</span>
            <span>讲课 ${c.lectureHours}h / 实践 ${c.practiceHours}h</span>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderRoadmap() {
    const selectedObjects = getSelectedElectiveObjects();
    document.getElementById('roadmapElectiveCount').textContent = selectedObjects.length;

    const doneSet = new Set(state.completedCourses);
    const hideGen = state.hideGeneralInRoadmap;

    const html = SEMESTERS.map(sem => {
      const semElectives = selectedObjects
        .filter(e => e.semester === sem.num)
        .map(e => ({
          id: `el_${e.id}`,
          name: e.name,
          credits: e.credits,
          type: 'elective',
          exam: '专业选修'
        }));

      const allCourses = [...sem.courses, ...semElectives];
      const totalCredits = allCourses.reduce((s, c) => s + c.credits, 0);

      const visibleCourses = hideGen
        ? allCourses.filter(c => c.type !== 'politics' && c.type !== 'general')
        : allCourses;

      const listHtml = visibleCourses.map(c => {
        const isDone = doneSet.has(c.id);
        return `
          <li class="sem-course-item ${c.type === 'elective' ? 'is-elective' : ''} ${isDone ? 'done' : ''}">
            <label class="sem-course-left" style="cursor:pointer;">
              <input type="checkbox" data-done-id="${c.id}" ${isDone ? 'checked' : ''} />
              <span class="sem-course-name">${c.name}</span>
            </label>
            <span class="sem-course-tag">${c.credits}分 · ${c.exam}</span>
          </li>
        `;
      }).join('');

      return `
        <div class="sem-card">
          <div class="sem-head">
            <h3 class="sem-title">${sem.title}</h3>
            <span class="sem-credits">共 ${Number(totalCredits.toFixed(1))} 分</span>
          </div>
          ${sem.warning ? `<div class="sem-warning">${sem.warning}</div>` : ''}
          <p class="sem-tip">${sem.tip}</p>
          <ul class="sem-course-list">
            ${listHtml || '<li style="font-size:12px;color:var(--text-light);">当前筛选下本学期无硬核课程</li>'}
          </ul>
        </div>
      `;
    }).join('');

    document.getElementById('roadmapGrid').innerHTML = html;
  }

  function renderExtraTracker() {
    const listEl = document.getElementById('extraTrackerList');
    listEl.innerHTML = state.extraItems.map((item, idx) => `
      <div class="tracker-row ${item.checked ? 'checked' : ''}">
        <div class="tracker-info">
          <input type="checkbox" data-extra-check="${idx}" ${item.checked ? 'checked' : ''} />
          <div>
            <div class="tracker-cat">${item.category}</div>
            <div class="tracker-name">${item.name}</div>
            ${item.note ? `<div class="tracker-note">${item.note}</div>` : ''}
          </div>
        </div>
        <div class="stepper">
          <button class="step-btn" type="button" data-extra-step="-0.5" data-idx="${idx}">-</button>
          <span class="step-val">${item.credits} 分</span>
          <button class="step-btn" type="button" data-extra-step="0.5" data-idx="${idx}">+</button>
        </div>
      </div>
    `).join('');

    const genEl = document.getElementById('genEdTrackerList');
    genEl.innerHTML = state.genEdItems.map((item, idx) => `
      <div class="tracker-row ${item.checked ? 'checked' : ''}">
        <div class="tracker-info">
          <input type="checkbox" data-gened-check="${idx}" ${item.checked ? 'checked' : ''} />
          <div>
            <div class="tracker-cat">${item.module}</div>
            <div class="tracker-name">${item.name}</div>
          </div>
        </div>
        <span class="step-val">${item.credits} 分</span>
      </div>
    `).join('');
  }

  function renderTabs() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === state.activeTab);
    });
  }

  function renderFilterChips() {
    document.querySelectorAll('#semFilterGroup .chip').forEach(ch => {
      ch.classList.toggle('active', ch.dataset.sem === String(state.semFilter));
    });
    document.querySelectorAll('#tagFilterGroup .chip').forEach(ch => {
      ch.classList.toggle('active', ch.dataset.tag === state.tagFilter);
    });
    document.getElementById('toggleHideGeneral').checked = Boolean(state.hideGeneralInRoadmap);
  }

  function renderAll() {
    renderRoutes();
    renderDashboard();
    renderTabs();
    renderFilterChips();
    renderElectives();
    renderRoadmap();
    renderExtraTracker();
  }

  function selectPreset(presetId) {
    const preset = presetMap.get(presetId);
    if (!preset) return;
    state.presetId = presetId;
    if (Array.isArray(preset.electives)) {
      state.selectedElectives = [...preset.electives];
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
    // 检查是否还和某个预设完全一致，否则切到 custom
    const currentSorted = [...state.selectedElectives].sort().join(',');
    const matchedPreset = ROUTE_PRESETS.find(
      p => Array.isArray(p.electives) && [...p.electives].sort().join(',') === currentSorted
    );
    state.presetId = matchedPreset ? matchedPreset.id : 'custom';
    saveState();
    renderAll();
  }

  function buildCopyText() {
    const m = computeMetrics();
    const preset = presetMap.get(state.presetId) || presetMap.get('custom');
    const bySem = {};
    m.chosen.forEach(c => {
      if (!bySem[c.semester]) bySem[c.semester] = [];
      const tagStr = c.tags.map(t => TAG_META[t]?.label).filter(Boolean).join('/');
      bySem[c.semester].push(`${c.name}(${c.credits}分${tagStr ? '·' + tagStr : ''})`);
    });

    const semLines = Object.keys(bySem)
      .sort((a, b) => Number(a) - Number(b))
      .map(s => `- 第${s}学期：${bySem[s].join('、')}`)
      .join('\n');

    const rulesLine = m.ruleResults
      .map(r => `${r.label}: ${r.passed ? '✅已达标(' + r.matchedNames.join('、') + ')' : '❌未达标'}`)
      .join('\n');

    return [
      `【DGUT 光电信息科学与工程(080705) · 4年选课规划】`,
      `当前路线：${preset.name}`,
      `专业选修：${m.electiveCredits} / ${GRADUATION_RULES.electiveCreditsRequired} 学分（共 ${m.electiveCount} 门）`,
      ``,
      `📌 选修清单（按学期）：`,
      semLines || '- 暂未选择选修课',
      ``,
      `🎯 硬指标体检：`,
      rulesLine,
      ``,
      `🏅 其余指标：通识核心素养 ${m.genEdCredits}/6 学分 | 课外实践 ${m.extraCredits}/15 学分`
    ].join('\n');
  }

  async function copyPlan() {
    const text = buildCopyText();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast('已复制 4 年选课清单到剪贴板！');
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
    showToast('已复制 4 年选课清单到剪贴板！');
  }

  function wrapLines(ctx, text, maxWidth) {
    const lines = [];
    let current = '';
    for (const ch of text) {
      if (ctx.measureText(current + ch).width > maxWidth) {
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
    const m = computeMetrics();
    const preset = presetMap.get(state.presetId) || presetMap.get('custom');

    const W = canvas.width;
    const H = canvas.height;

    ctx.fillStyle = '#f5f7fb';
    ctx.fillRect(0, 0, W, H);

    // Header banner
    const grad = ctx.createLinearGradient(0, 0, W, 220);
    grad.addColorStop(0, '#005b46');
    grad.addColorStop(1, '#0d9488');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 220);

    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '600 24px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('东莞理工学院 · 光电信息科学与工程 (080705)', 60, 72);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('我的 4 年选课与毕业规划卡片', 60, 134);

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '600 26px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`规划路线：${preset.name}`, 60, 184);

    // Main Card
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(48, 250, W - 96, H - 330, 24);
    ctx.fill();

    let y = 320;
    ctx.fillStyle = '#007a5e';
    ctx.font = '800 32px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`专业选修学分：${m.electiveCredits} / 20 学分（${m.electiveCount} 门）`, 90, y);

    y += 50;
    ctx.fillStyle = '#334155';
    ctx.font = '600 24px "PingFang SC", "Microsoft YaHei", sans-serif';
    const hardStr = m.ruleResults.map(r => `${r.label}${r.passed ? ' ✓' : ' ✗'}`).join('   |   ');
    ctx.fillText(`硬门槛体检：${hardStr}`, 90, y);

    y += 42;
    ctx.fillText(`通识核心素养：${m.genEdCredits} / 6 学分     课外实践学分：${m.extraCredits} / 15 学分`, 90, y);

    y += 34;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(90, y);
    ctx.lineTo(W - 90, y);
    ctx.stroke();

    y += 54;
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 28px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('已选专业选修课清单：', 90, y);
    y += 44;

    ctx.font = '500 24px "PingFang SC", "Microsoft YaHei", sans-serif';
    if (m.chosen.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.fillText('暂未选择专业选修课程', 90, y);
    } else {
      m.chosen.forEach((c, i) => {
        const tagText = c.tags.map(t => TAG_META[t]?.label).filter(Boolean).join(' · ');
        const line = `${i + 1}. [第${c.semester}学期] ${c.name}（${c.credits}分）${tagText ? ' — ' + tagText : ''}`;
        const wrapped = wrapLines(ctx, line, W - 180);
        wrapped.forEach(wl => {
          ctx.fillStyle = '#1e293b';
          ctx.fillText(wl, 96, y);
          y += 38;
        });
        y += 6;
      });
    }

    // Bottom note
    ctx.fillStyle = '#64748b';
    ctx.font = '500 21px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('数据依据 DGUT 光电信息科学与工程培养方案整理，具体以学校教务系统最新通知为准', 60, H - 36);

    const link = document.createElement('a');
    link.download = `DGUT光电4年选课规划_${preset.name.replace(/[\/\s]+/g, '_')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('已导出规划卡片图片！');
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
  });

  document.getElementById('semFilterGroup').addEventListener('click', e => {
    const chip = e.target.closest('[data-sem]');
    if (!chip) return;
    state.semFilter = chip.dataset.sem;
    saveState();
    renderFilterChips();
    renderElectives();
  });

  document.getElementById('tagFilterGroup').addEventListener('click', e => {
    const chip = e.target.closest('[data-tag]');
    if (!chip) return;
    state.tagFilter = chip.dataset.tag;
    saveState();
    renderFilterChips();
    renderElectives();
  });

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

  document.getElementById('btnCopyPlan').addEventListener('click', copyPlan);
  document.getElementById('btnExportPng').addEventListener('click', exportCardPNG);
  document.getElementById('btnReset').addEventListener('click', () => {
    state = createDefaultState();
    saveState();
    renderAll();
    showToast('已恢复默认推荐规划');
  });

  renderAll();
})();
