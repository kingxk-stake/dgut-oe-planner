/**
 * 大学 4 年选课与毕业规划器 — GPA 绩点估算模块（零依赖）
 * 暴露全局对象：window.PlannerGPA
 *
 * 支持：
 * - 5.0 制（DGUT 标准：60->1.0，线性每 10 分 +1.0）与 4.0 制（通用分段制）
 * - 加权平均分、总 GPA、分学期 GPA 统计
 * - 目标 GPA 反向推算所需剩余学分平均绩点与分数
 * - 交互式 GPA 面板渲染（防输入失焦原地更新）
 */
(function () {
  'use strict';

  var SCALE_5 = '5.0';
  var SCALE_4 = '4.0';

  var SEMESTER_LABELS = {
    1: '第 1 学期 · 大一上',
    2: '第 2 学期 · 大一下',
    3: '第 3 学期 · 大二上',
    4: '第 4 学期 · 大二下',
    5: '第 5 学期 · 大三上',
    6: '第 6 学期 · 大三下',
    7: '第 7 学期 · 大四上',
    8: '第 8 学期 · 大四下'
  };

  var SEMESTER_SHORT_LABELS = {
    1: '大一上',
    2: '大一下',
    3: '大二上',
    4: '大二下',
    5: '大三上',
    6: '大三下',
    7: '大四上',
    8: '大四下'
  };

  var containerCtxMap = new WeakMap();

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function formatCredits(n) {
    var val = round2(n);
    return Number.isInteger(val) ? String(val) : String(val);
  }

  function normalizeScale(scale) {
    return String(scale) === SCALE_4 ? SCALE_4 : SCALE_5;
  }

  function getMaxGpa(scale) {
    return normalizeScale(scale) === SCALE_4 ? 4.0 : 5.0;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseScore(raw) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') {
      return null;
    }
    if (typeof raw === 'string' && raw.trim() === '') {
      return null;
    }
    var n = Number(raw);
    if (!Number.isFinite(n)) {
      return null;
    }
    return Math.max(0, Math.min(100, n));
  }

  function getSemesterTitle(num) {
    return SEMESTER_LABELS[num] || ('第 ' + num + ' 学期');
  }

  function getSemesterShort(num) {
    return SEMESTER_SHORT_LABELS[num] || ('S' + num);
  }

  function isCustomCourse(course) {
    if (!course) return false;
    if (course.isCustom === true || course.custom === true) return true;
    var typeStr = String(course.type || '');
    if (typeStr === '自定义' || typeStr.toLowerCase() === 'custom') return true;
    return /^custom[_-]/i.test(String(course.id || ''));
  }

  /**
   * 百分制分数转绩点
   * @param {number|string} score
   * @param {'5.0'|'4.0'} [scale='5.0']
   * @returns {number|null}
   */
  function scoreToGpa(score, scale) {
    var s = parseScore(score);
    if (s === null) return null;

    var mode = normalizeScale(scale);
    if (mode === SCALE_4) {
      if (s >= 90) return 4.0;
      if (s >= 85) return 3.7;
      if (s >= 82) return 3.3;
      if (s >= 78) return 3.0;
      if (s >= 75) return 2.7;
      if (s >= 72) return 2.3;
      if (s >= 68) return 2.0;
      if (s >= 64) return 1.5;
      if (s >= 60) return 1.0;
      return 0.0;
    }

    // 5.0 制（DGUT 标准）
    if (s < 60) return 0;
    return Math.round(((s - 50) / 10) * 100) / 100;
  }

  /**
   * 计算总 GPA、加权平均分与分学期统计
   * @param {Array<{id:string,name:string,credits:number,semester:number,type?:string}>} allCourses
   * @param {Object<string, number|string>} scoresMap
   * @param {'5.0'|'4.0'} [scale='5.0']
   */
  function computeGpaStats(allCourses, scoresMap, scale) {
    var list = Array.isArray(allCourses) ? allCourses : [];
    var scores = scoresMap && typeof scoresMap === 'object' ? scoresMap : {};
    var mode = normalizeScale(scale);

    var totalCredits = 0;
    var gradedCredits = 0;
    var gradedCount = 0;
    var scoreSum = 0;
    var gpaSum = 0;
    var semMap = {};

    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (!c) continue;
      var credits = Number(c.credits);
      if (!Number.isFinite(credits) || credits <= 0) continue;

      var semNum = parseInt(c.semester, 10);
      if (!Number.isFinite(semNum) || semNum <= 0) semNum = 1;

      if (!semMap[semNum]) {
        semMap[semNum] = {
          num: semNum,
          title: getSemesterTitle(semNum),
          gradedCredits: 0,
          scoreSum: 0,
          gpaSum: 0
        };
      }

      totalCredits += credits;

      var s = parseScore(scores[c.id]);
      if (s === null) continue;

      var gp = scoreToGpa(s, mode);
      if (gp === null) continue;

      gradedCredits += credits;
      gradedCount += 1;
      scoreSum += s * credits;
      gpaSum += gp * credits;

      semMap[semNum].gradedCredits += credits;
      semMap[semNum].scoreSum += s * credits;
      semMap[semNum].gpaSum += gp * credits;
    }

    var semNums = Object.keys(semMap)
      .map(function (k) { return parseInt(k, 10); })
      .sort(function (a, b) { return a - b; });

    var bySemester = semNums.map(function (num) {
      var item = semMap[num];
      var hasGraded = item.gradedCredits > 0;
      return {
        num: item.num,
        title: item.title,
        gradedCredits: round2(item.gradedCredits),
        gpa: hasGraded ? round2(item.gpaSum / item.gradedCredits) : 0,
        avg: hasGraded ? round2(item.scoreSum / item.gradedCredits) : 0
      };
    });

    return {
      gradedCredits: round2(gradedCredits),
      totalCredits: round2(totalCredits),
      weightedAvg: gradedCredits > 0 ? round2(scoreSum / gradedCredits) : 0,
      gpa: gradedCredits > 0 ? round2(gpaSum / gradedCredits) : 0,
      gradedCount: gradedCount,
      bySemester: bySemester
    };
  }

  function map4GpaToApproxScore(neededGpa) {
    if (neededGpa > 3.7) return 90;
    if (neededGpa > 3.3) return 85;
    if (neededGpa > 3.0) return 82;
    if (neededGpa > 2.7) return 78;
    if (neededGpa > 2.3) return 75;
    if (neededGpa > 2.0) return 72;
    if (neededGpa > 1.5) return 68;
    if (neededGpa > 1.0) return 64;
    if (neededGpa > 0) return 60;
    return null;
  }

  /**
   * 目标 GPA 反推
   * @param {number} currentGpa
   * @param {number} gradedCredits
   * @param {number} remainingCredits
   * @param {number|string} targetGpa
   * @param {'5.0'|'4.0'} [scale='5.0']
   * @returns {{feasible:boolean, neededGpa:number, neededScore:number|null, message:string}}
   */
  function computeTargetRequirement(currentGpa, gradedCredits, remainingCredits, targetGpa, scale) {
    var mode = normalizeScale(scale);
    var maxGpa = getMaxGpa(mode);

    var cur = Number(currentGpa);
    var gc = Number(gradedCredits);
    var rem = Number(remainingCredits);

    if (!Number.isFinite(cur) || cur < 0) cur = 0;
    if (!Number.isFinite(gc) || gc < 0) gc = 0;

    if (targetGpa === null || targetGpa === undefined || (typeof targetGpa === 'string' && targetGpa.trim() === '')) {
      return {
        feasible: false,
        neededGpa: 0,
        neededScore: null,
        message: '请输入目标 GPA（0.00 ~ ' + maxGpa.toFixed(2) + '）与剩余待修学分，即可反推后续平均成绩要求。'
      };
    }

    var target = Number(targetGpa);
    if (!Number.isFinite(target)) {
      return {
        feasible: false,
        neededGpa: 0,
        neededScore: null,
        message: '目标 GPA 格式无效，请输入数字。'
      };
    }

    if (target < 0 || target > maxGpa) {
      return {
        feasible: false,
        neededGpa: 0,
        neededScore: null,
        message: '目标 GPA 须在 0.00 ~ ' + maxGpa.toFixed(2) + ' 之间（当前为 ' + mode + ' 制）。'
      };
    }

    if (!Number.isFinite(rem) || rem <= 0) {
      if (gc > 0) {
        if (cur >= target - 1e-9) {
          return {
            feasible: true,
            neededGpa: 0,
            neededScore: null,
            message: '当前无剩余待修学分，你的 GPA（' + cur.toFixed(2) + '）已达到目标 ' + target.toFixed(2) + '。'
          };
        }
        return {
          feasible: false,
          neededGpa: 0,
          neededScore: null,
          message: '剩余待修学分为 0，当前 GPA（' + cur.toFixed(2) + '）低于目标 ' + target.toFixed(2) + '，无法通过后续课程拉高。'
        };
      }
      return {
        feasible: false,
        neededGpa: 0,
        neededScore: null,
        message: '请填写大于 0 的剩余待修学分后再进行反推计算。'
      };
    }

    var neededRaw = ((target * (gc + rem)) - (cur * gc)) / rem;
    var neededGpa = round2(neededRaw);

    if (neededRaw <= 0) {
      return {
        feasible: true,
        neededGpa: 0,
        neededScore: null,
        message: '已稳超目标！凭当前已修成绩优势，剩余 ' + formatCredits(rem) + ' 学分正常及格即可高于目标 ' + target.toFixed(2) + '。'
      };
    }

    if (neededRaw > maxGpa + 1e-9) {
      return {
        feasible: false,
        neededGpa: neededGpa,
        neededScore: null,
        message: '剩余 ' + formatCredits(rem) + ' 学分平均需达到 ' + neededGpa.toFixed(2) + '（超过 ' + mode + ' 制上限 ' + maxGpa.toFixed(2) + '），当前目标不可达，建议适当调低目标或增加选修学分。'
      };
    }

    var neededScore = mode === SCALE_4
      ? map4GpaToApproxScore(neededRaw)
      : Math.round(Math.max(60, Math.min(100, neededRaw * 10 + 50)) * 10) / 10;

    var scoreHint = mode === SCALE_4
      ? ('约合 ' + neededScore + ' 分档及以上')
      : ('约合 ' + neededScore + ' 分');

    var paceHint = (gc > 0 && neededRaw <= cur + 1e-9)
      ? '，保持当前水平即可达成。'
      : '，加油稳住高分课程。';

    return {
      feasible: true,
      neededGpa: neededGpa,
      neededScore: neededScore,
      message: '剩余 ' + formatCredits(rem) + ' 学分平均需达到 ' + neededGpa.toFixed(2) + ' 绩点（' + scoreHint + '）' + paceHint
    };
  }

  function buildStructuralKey(courses, scale) {
    var parts = [normalizeScale(scale)];
    for (var i = 0; i < courses.length; i++) {
      var c = courses[i];
      parts.push([
        c.id,
        c.name,
        c.credits,
        c.semester,
        c.type || '',
        isCustomCourse(c) ? '1' : '0'
      ].join('|'));
    }
    return parts.join(';;');
  }

  function normalizeCourses(allCourses) {
    var list = Array.isArray(allCourses) ? allCourses : [];
    return list.filter(function (c) {
      return c && c.id != null && Number(c.credits) > 0;
    });
  }

  function buildChartHtml(stats, scale) {
    var maxGpa = getMaxGpa(scale);
    if (stats.gradedCount === 0) {
      return '<div class="gpa-chart-empty" style="text-align:center;padding:24px 12px;color:var(--text-light);font-size:13px;">' +
        '录入任意一门课程成绩后，这里将自动生成分学期 GPA 柱状图。' +
        '</div>';
    }

    var cols = stats.bySemester.map(function (sem) {
      var hasVal = sem.gradedCredits > 0;
      var pct = hasVal ? Math.max(4, Math.min(100, (sem.gpa / maxGpa) * 100)) : 0;
      var valText = hasVal ? sem.gpa.toFixed(2) : '-';
      var tooltip = hasVal
        ? (escapeHtml(sem.title) + '：GPA ' + sem.gpa.toFixed(2) + ' / 均分 ' + sem.avg.toFixed(1) + '（' + formatCredits(sem.gradedCredits) + ' 学分）')
        : (escapeHtml(sem.title) + '：暂无成绩');

      return (
        '<div class="gpa-bar-col" title="' + tooltip + '">' +
          '<div class="gpa-bar-val">' + valText + '</div>' +
          '<div class="gpa-bar-track">' +
            '<div class="gpa-bar' + (hasVal ? '' : ' is-empty') + '" style="height:' + pct + '%;"></div>' +
          '</div>' +
          '<div class="gpa-bar-label">' + escapeHtml(getSemesterShort(sem.num)) + '</div>' +
        '</div>'
      );
    }).join('');

    return '<div class="gpa-chart-bars">' + cols + '</div>';
  }

  function getTargetShortText(targetRes, targetGpa) {
    if (targetGpa === null || targetGpa === undefined || String(targetGpa).trim() === '') {
      return '待设置';
    }
    if (!targetRes.feasible) {
      return targetRes.neededGpa > 0 ? ('需 ' + targetRes.neededGpa.toFixed(2) + '（超限）') : '需调整';
    }
    if (targetRes.neededGpa <= 0) {
      return '已稳超';
    }
    return '需 ' + targetRes.neededGpa.toFixed(2);
  }

  function getTypeBadgeClass(type) {
    var t = String(type || '');
    if (t.indexOf('必修') !== -1) return 'gpa-type-badge is-required';
    if (t.indexOf('选修') !== -1) return 'gpa-type-badge is-elective';
    if (t === '自定义' || t.toLowerCase() === 'custom') return 'gpa-type-badge is-custom';
    return 'gpa-type-badge';
  }

  function updateLiveSummary(containerEl, ctx) {
    var scale = normalizeScale(ctx.state.gpaScale);
    var maxGpa = getMaxGpa(scale);
    var stats = computeGpaStats(ctx.courses, ctx.state.scores, scale);
    var targetRes = computeTargetRequirement(
      stats.gpa,
      stats.gradedCredits,
      ctx.state.targetRemainingCredits,
      ctx.state.targetGpa,
      scale
    );

    var elGpa = containerEl.querySelector('[data-gpa-kpi="gpa"]');
    if (elGpa) elGpa.textContent = stats.gradedCount > 0 ? stats.gpa.toFixed(2) : '--';

    var elGpaSub = containerEl.querySelector('[data-gpa-kpi="gpa-sub"]');
    if (elGpaSub) elGpaSub.textContent = '满分 ' + maxGpa.toFixed(1) + ' 制';

    var elAvg = containerEl.querySelector('[data-gpa-kpi="avg"]');
    if (elAvg) elAvg.textContent = stats.gradedCount > 0 ? stats.weightedAvg.toFixed(2) : '--';

    var elCredits = containerEl.querySelector('[data-gpa-kpi="credits"]');
    if (elCredits) elCredits.textContent = formatCredits(stats.gradedCredits) + ' / ' + formatCredits(stats.totalCredits);

    var elCreditsSub = containerEl.querySelector('[data-gpa-kpi="credits-sub"]');
    if (elCreditsSub) elCreditsSub.textContent = '已录 ' + stats.gradedCount + ' 门课程';

    var elTargetShort = containerEl.querySelector('[data-gpa-kpi="target"]');
    if (elTargetShort) {
      elTargetShort.textContent = getTargetShortText(targetRes, ctx.state.targetGpa);
      elTargetShort.style.color = targetRes.feasible
        ? 'var(--primary)'
        : (String(ctx.state.targetGpa == null ? '' : ctx.state.targetGpa).trim() === '' ? 'var(--text-light)' : 'var(--danger)');
    }

    var elChart = containerEl.querySelector('[data-gpa-chart]');
    if (elChart) {
      elChart.innerHTML = buildChartHtml(stats, scale);
    }

    var elTargetMsg = containerEl.querySelector('[data-gpa-target-msg]');
    if (elTargetMsg) {
      elTargetMsg.textContent = targetRes.message;
      elTargetMsg.className = 'gpa-target-msg ' + (
        String(ctx.state.targetGpa == null ? '' : ctx.state.targetGpa).trim() === ''
          ? 'is-idle'
          : (targetRes.feasible ? 'is-ok' : 'is-warn')
      );
    }

    // Update clear button disabled state
    var clearBtn = containerEl.querySelector('[data-gpa-action="clear-all"]');
    if (clearBtn) {
      clearBtn.disabled = stats.gradedCount === 0;
    }

    // Update individual course row GPA labels
    var rowGpaEls = containerEl.querySelectorAll('[data-gpa-row-val]');
    for (var i = 0; i < rowGpaEls.length; i++) {
      var node = rowGpaEls[i];
      var cid = node.getAttribute('data-gpa-row-val');
      var gp = scoreToGpa(ctx.state.scores[cid], scale);
      node.textContent = gp === null ? '--' : gp.toFixed(2);
      node.className = 'gpa-row-gpa' + (gp === null ? ' is-empty' : (gp === 0 ? ' is-fail' : ''));
    }

    // Update semester group summary badges
    var semBadges = containerEl.querySelectorAll('[data-gpa-sem-summary]');
    var semLookup = {};
    for (var j = 0; j < stats.bySemester.length; j++) {
      semLookup[stats.bySemester[j].num] = stats.bySemester[j];
    }
    for (var k = 0; k < semBadges.length; k++) {
      var b = semBadges[k];
      var sNum = parseInt(b.getAttribute('data-gpa-sem-summary'), 10);
      var sInfo = semLookup[sNum];
      if (sInfo && sInfo.gradedCredits > 0) {
        b.textContent = 'GPA ' + sInfo.gpa.toFixed(2) + ' · 均分 ' + sInfo.avg.toFixed(1) + '（' + formatCredits(sInfo.gradedCredits) + ' 学分）';
      } else {
        b.textContent = '暂无成绩';
      }
    }
  }

  function renderFullPanel(containerEl, ctx) {
    var scale = normalizeScale(ctx.state.gpaScale);
    var maxGpa = getMaxGpa(scale);
    var courses = ctx.courses;
    var scores = ctx.state.scores;
    var stats = computeGpaStats(courses, scores, scale);
    var targetVal = ctx.state.targetGpa !== null && ctx.state.targetGpa !== undefined ? String(ctx.state.targetGpa) : '';
    var remVal = ctx.state.targetRemainingCredits !== null && ctx.state.targetRemainingCredits !== undefined
      ? String(ctx.state.targetRemainingCredits)
      : '';
    var targetRes = computeTargetRequirement(stats.gpa, stats.gradedCredits, remVal, targetVal, scale);

    // Group courses by semester
    var groupsMap = {};
    for (var i = 0; i < courses.length; i++) {
      var c = courses[i];
      var semNum = parseInt(c.semester, 10);
      if (!Number.isFinite(semNum) || semNum <= 0) semNum = 1;
      if (!groupsMap[semNum]) groupsMap[semNum] = [];
      groupsMap[semNum].push(c);
    }

    var semNums = Object.keys(groupsMap)
      .map(function (k) { return parseInt(k, 10); })
      .sort(function (a, b) { return a - b; });

    var semLookup = {};
    for (var s = 0; s < stats.bySemester.length; s++) {
      semLookup[stats.bySemester[s].num] = stats.bySemester[s];
    }

    var semGroupsHtml = semNums.length === 0
      ? '<div class="panel-card" style="text-align:center;color:var(--text-light);padding:24px;">暂无可计入绩点的课程，请先在选课标签页选择课程或在上方添加自定义课程。</div>'
      : semNums.map(function (semNum) {
          var semCourses = groupsMap[semNum];
          var sInfo = semLookup[semNum];
          var semSummaryText = (sInfo && sInfo.gradedCredits > 0)
            ? ('GPA ' + sInfo.gpa.toFixed(2) + ' · 均分 ' + sInfo.avg.toFixed(1) + '（' + formatCredits(sInfo.gradedCredits) + ' 学分）')
            : '暂无成绩';

          var rowsHtml = semCourses.map(function (course) {
            var cid = String(course.id);
            var escId = escapeHtml(cid);
            var rawScore = scores[cid];
            var inputVal = (rawScore !== null && rawScore !== undefined && String(rawScore).trim() !== '')
              ? escapeHtml(String(rawScore))
              : '';
            var gp = scoreToGpa(rawScore, scale);
            var custom = isCustomCourse(course);
            var typeLabel = course.type ? escapeHtml(course.type) : (custom ? '自定义' : '课程');

            return (
              '<div class="gpa-row" data-gpa-row="' + escId + '">' +
                '<div class="gpa-row-info">' +
                  '<span class="gpa-row-name">' + escapeHtml(course.name || '未命名课程') + '</span>' +
                  '<div class="gpa-row-meta">' +
                    '<span class="badge ' + getTypeBadgeClass(course.type || (custom ? '自定义' : '')) + '">' + typeLabel + '</span>' +
                    '<span class="gpa-row-credits">' + formatCredits(course.credits) + ' 学分</span>' +
                  '</div>' +
                '</div>' +
                '<div class="gpa-row-controls">' +
                  '<input type="number" min="0" max="100" step="1" class="input gpa-score-input" ' +
                    'data-gpa-course-id="' + escId + '" value="' + inputVal + '" ' +
                    'placeholder="0-100" aria-label="' + escapeHtml(course.name || '') + ' 分数">' +
                  '<div class="gpa-quick-btns" role="group" aria-label="快捷填分">' +
                    '<button type="button" class="gpa-quick-btn" data-gpa-quick="95" data-course-id="' + escId + '">95</button>' +
                    '<button type="button" class="gpa-quick-btn" data-gpa-quick="85" data-course-id="' + escId + '">85</button>' +
                    '<button type="button" class="gpa-quick-btn" data-gpa-quick="75" data-course-id="' + escId + '">75</button>' +
                    '<button type="button" class="gpa-quick-btn" data-gpa-quick="65" data-course-id="' + escId + '">65</button>' +
                    '<button type="button" class="gpa-quick-btn is-clear" data-gpa-quick="" data-course-id="' + escId + '" title="清除此课程分数">清</button>' +
                  '</div>' +
                  '<span class="gpa-row-gpa' + (gp === null ? ' is-empty' : (gp === 0 ? ' is-fail' : '')) + '" data-gpa-row-val="' + escId + '">' +
                    (gp === null ? '--' : gp.toFixed(2)) +
                  '</span>' +
                  (custom
                    ? '<button type="button" class="gpa-remove-btn" data-gpa-remove-id="' + escId + '" title="删除自定义课程" aria-label="删除自定义课程">×</button>'
                    : '') +
                '</div>' +
              '</div>'
            );
          }).join('');

          return (
            '<div class="panel-card gpa-sem-group">' +
              '<div class="gpa-sem-header" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">' +
                '<h3 style="margin:0;font-size:15px;">' + escapeHtml(getSemesterTitle(semNum)) + '</h3>' +
                '<span class="gpa-sem-summary" data-gpa-sem-summary="' + semNum + '" style="font-size:12.5px;color:var(--text-muted);font-weight:600;">' + semSummaryText + '</span>' +
              '</div>' +
              '<div class="gpa-row-list">' + rowsHtml + '</div>' +
            '</div>'
          );
        }).join('');

    var semOptionsHtml = '';
    for (var o = 1; o <= 8; o++) {
      semOptionsHtml += '<option value="' + o + '">' + escapeHtml(getSemesterTitle(o)) + '</option>';
    }

    containerEl.innerHTML = (
      '<div class="gpa-panel">' +
        // 1. Top toolbar
        '<div class="panel-card gpa-toolbar" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">' +
          '<div class="gpa-scale-switch" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">' +
            '<span style="font-size:13px;font-weight:600;color:var(--text-muted);">绩点制度：</span>' +
            '<button type="button" class="chip' + (scale === SCALE_5 ? ' active' : '') + '" data-gpa-scale="5.0">5.0 制（DGUT 默认）</button>' +
            '<button type="button" class="chip' + (scale === SCALE_4 ? ' active' : '') + '" data-gpa-scale="4.0">4.0 制（通用）</button>' +
          '</div>' +
          '<button type="button" class="btn btn-outline" data-gpa-action="clear-all"' + (stats.gradedCount === 0 ? ' disabled' : '') + '>清空所有成绩</button>' +
        '</div>' +

        // 2. KPI summary cards
        '<div class="gpa-kpi-grid">' +
          '<div class="panel-card gpa-kpi-card">' +
            '<div class="gpa-kpi-label">当前总 GPA</div>' +
            '<div class="gpa-kpi-value" data-gpa-kpi="gpa">' + (stats.gradedCount > 0 ? stats.gpa.toFixed(2) : '--') + '</div>' +
            '<div class="gpa-kpi-sub" data-gpa-kpi="gpa-sub">满分 ' + maxGpa.toFixed(1) + ' 制</div>' +
          '</div>' +
          '<div class="panel-card gpa-kpi-card">' +
            '<div class="gpa-kpi-label">加权平均分</div>' +
            '<div class="gpa-kpi-value" data-gpa-kpi="avg">' + (stats.gradedCount > 0 ? stats.weightedAvg.toFixed(2) : '--') + '</div>' +
            '<div class="gpa-kpi-sub">按课程学分加权</div>' +
          '</div>' +
          '<div class="panel-card gpa-kpi-card">' +
            '<div class="gpa-kpi-label">已录成绩学分</div>' +
            '<div class="gpa-kpi-value" data-gpa-kpi="credits">' + formatCredits(stats.gradedCredits) + ' / ' + formatCredits(stats.totalCredits) + '</div>' +
            '<div class="gpa-kpi-sub" data-gpa-kpi="credits-sub">已录 ' + stats.gradedCount + ' 门课程</div>' +
          '</div>' +
          '<div class="panel-card gpa-kpi-card">' +
            '<div class="gpa-kpi-label">目标反推提示</div>' +
            '<div class="gpa-kpi-value gpa-kpi-value-sm" data-gpa-kpi="target" style="color:' + (targetRes.feasible ? 'var(--primary)' : (targetVal.trim() === '' ? 'var(--text-light)' : 'var(--danger)')) + ';">' +
              getTargetShortText(targetRes, targetVal) +
            '</div>' +
            '<div class="gpa-kpi-sub">剩余学分所需平均绩点</div>' +
          '</div>' +
        '</div>' +

        // 3. Per-semester bar chart
        '<div class="panel-card gpa-chart">' +
          '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:10px;flex-wrap:wrap;">' +
            '<h3 style="margin:0;font-size:15px;">分学期 GPA 趋势</h3>' +
            '<span style="font-size:12px;color:var(--text-light);">悬停柱条可查看均分与学分详情</span>' +
          '</div>' +
          '<div data-gpa-chart>' + buildChartHtml(stats, scale) + '</div>' +
        '</div>' +

        // 4. Target GPA reverse calculator
        '<div class="panel-card gpa-target-box">' +
          '<h3 style="margin:0 0 6px;font-size:15px;">目标 GPA 反推计算器</h3>' +
          '<p class="panel-sub" style="margin-bottom:10px;">输入毕业/保研目标绩点与剩余待修学分，实时估算后续课程需要拿到的平均绩点。</p>' +
          '<div class="gpa-target-inputs" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">' +
            '<label class="gpa-field" style="display:inline-flex;align-items:center;gap:6px;font-size:13px;">' +
              '<span>目标 GPA</span>' +
              '<input type="number" class="input" data-gpa-target="goal" min="0" max="' + maxGpa + '" step="0.01" value="' + escapeHtml(targetVal) + '" placeholder="如 ' + (scale === SCALE_4 ? '3.50' : '4.00') + '" style="width:96px;">' +
            '</label>' +
            '<label class="gpa-field" style="display:inline-flex;align-items:center;gap:6px;font-size:13px;">' +
              '<span>剩余学分</span>' +
              '<input type="number" class="input" data-gpa-target="remaining" min="0" max="250" step="0.5" value="' + escapeHtml(remVal) + '" placeholder="如 60" style="width:96px;">' +
            '</label>' +
          '</div>' +
          '<div class="gpa-target-msg ' + (targetVal.trim() === '' ? 'is-idle' : (targetRes.feasible ? 'is-ok' : 'is-warn')) + '" data-gpa-target-msg>' +
            escapeHtml(targetRes.message) +
          '</div>' +
        '</div>' +

        // 5. Custom GPA course adder
        '<div class="panel-card">' +
          '<h3 style="margin:0 0 6px;font-size:15px;">添加自定义计分课程</h3>' +
          '<p class="panel-sub" style="margin-bottom:10px;">可补充通识选修、跨专业旁听或未在培养方案清单里的计分课程。</p>' +
          '<form class="gpa-custom-form" data-gpa-custom-form style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
            '<input type="text" class="input" name="name" placeholder="课程名称（如 大学日语）" required style="flex:1 1 180px;min-width:150px;">' +
            '<input type="number" class="input" name="credits" placeholder="学分" min="0.5" max="20" step="0.5" required style="width:82px;">' +
            '<select class="input" name="semester" aria-label="开课学期" style="width:148px;">' + semOptionsHtml + '</select>' +
            '<input type="number" class="input" name="score" placeholder="分数(可选)" min="0" max="100" step="1" style="width:102px;">' +
            '<button type="submit" class="btn btn-primary">+ 添加课程</button>' +
          '</form>' +
        '</div>' +

        // 6. Semester-grouped score entry list
        '<div class="gpa-sem-list">' + semGroupsHtml + '</div>' +
      '</div>'
    );

    containerEl.dataset.gpaMounted = '1';
    containerEl.dataset.gpaStructKey = buildStructuralKey(courses, scale);
  }

  function bindEventsOnce(containerEl) {
    if (containerEl.dataset.gpaBound === '1') return;
    containerEl.dataset.gpaBound = '1';

    containerEl.addEventListener('input', function (e) {
      var ctx = containerCtxMap.get(containerEl);
      if (!ctx) return;

      var target = e.target;
      if (!target) return;

      if (target.matches('.gpa-score-input')) {
        var courseId = target.getAttribute('data-gpa-course-id');
        if (!courseId) return;
        var rawVal = target.value;
        var prevScoreCtx = ctx;
        ctx.state.scores[courseId] = rawVal;
        if (ctx.handlers && typeof ctx.handlers.onScoreChange === 'function') {
          ctx.handlers.onScoreChange(courseId, rawVal);
        }
        var latestScoreCtx = containerCtxMap.get(containerEl) || prevScoreCtx;
        if (latestScoreCtx === prevScoreCtx) {
          updateLiveSummary(containerEl, latestScoreCtx);
        }
        return;
      }

      if (target.matches('[data-gpa-target]')) {
        var goalInput = containerEl.querySelector('[data-gpa-target="goal"]');
        var remInput = containerEl.querySelector('[data-gpa-target="remaining"]');
        var gVal = goalInput ? goalInput.value : '';
        var rVal = remInput ? remInput.value : '';
        ctx.state.targetGpa = gVal;
        ctx.state.targetRemainingCredits = rVal;
        if (ctx.handlers && typeof ctx.handlers.onTargetChange === 'function') {
          ctx.handlers.onTargetChange(gVal, rVal);
        }
        updateLiveSummary(containerEl, ctx);
      }
    });

    containerEl.addEventListener('click', function (e) {
      var ctx = containerCtxMap.get(containerEl);
      if (!ctx) return;

      var scaleBtn = e.target.closest('[data-gpa-scale]');
      if (scaleBtn) {
        var nextScale = normalizeScale(scaleBtn.getAttribute('data-gpa-scale'));
        var prevScaleCtx = ctx;
        if (nextScale !== normalizeScale(ctx.state.gpaScale)) {
          ctx.state.gpaScale = nextScale;
          if (ctx.handlers && typeof ctx.handlers.onScaleChange === 'function') {
            ctx.handlers.onScaleChange(nextScale);
          }
          var latestScaleCtx = containerCtxMap.get(containerEl) || prevScaleCtx;
          if (latestScaleCtx === prevScaleCtx) {
            renderFullPanel(containerEl, latestScaleCtx);
          }
        }
        return;
      }

      var clearBtn = e.target.closest('[data-gpa-action="clear-all"]');
      if (clearBtn && !clearBtn.disabled) {
        if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
          if (!window.confirm('确定清空所有已录入的课程成绩吗？')) return;
        }
        ctx.state.scores = {};
        if (ctx.handlers && typeof ctx.handlers.onClearAllScores === 'function') {
          ctx.handlers.onClearAllScores();
        }
        // Clear score inputs cleanly in-place
        var inputs = containerEl.querySelectorAll('.gpa-score-input');
        for (var i = 0; i < inputs.length; i++) {
          inputs[i].value = '';
        }
        updateLiveSummary(containerEl, ctx);
        return;
      }

      var quickBtn = e.target.closest('.gpa-quick-btn');
      if (quickBtn) {
        var cid = quickBtn.getAttribute('data-course-id');
        var qVal = quickBtn.getAttribute('data-gpa-quick');
        if (!cid) return;
        ctx.state.scores[cid] = qVal;
        var rowInput = containerEl.querySelector('.gpa-score-input[data-gpa-course-id="' + CSS_escape(cid) + '"]');
        if (rowInput) rowInput.value = qVal;
        if (ctx.handlers && typeof ctx.handlers.onScoreChange === 'function') {
          ctx.handlers.onScoreChange(cid, qVal);
        }
        updateLiveSummary(containerEl, ctx);
        return;
      }

      var removeBtn = e.target.closest('[data-gpa-remove-id]');
      if (removeBtn) {
        var rmId = removeBtn.getAttribute('data-gpa-remove-id');
        if (rmId && ctx.handlers && typeof ctx.handlers.onRemoveCustomCourse === 'function') {
          ctx.handlers.onRemoveCustomCourse(rmId);
        }
      }
    });

    containerEl.addEventListener('submit', function (e) {
      var form = e.target.closest('[data-gpa-custom-form]');
      if (!form) return;
      e.preventDefault();

      var ctx = containerCtxMap.get(containerEl);
      if (!ctx) return;

      var nameEl = form.elements.name;
      var creditsEl = form.elements.credits;
      var semEl = form.elements.semester;
      var scoreEl = form.elements.score;

      var name = nameEl ? nameEl.value.trim() : '';
      var credits = creditsEl ? Number(creditsEl.value) : NaN;
      var semester = semEl ? parseInt(semEl.value, 10) : 1;
      var scoreRaw = scoreEl ? scoreEl.value.trim() : '';

      if (!name || !Number.isFinite(credits) || credits <= 0) {
        return;
      }
      if (!Number.isFinite(semester) || semester < 1) semester = 1;

      var scoreVal = scoreRaw === '' ? '' : parseScore(scoreRaw);
      if (scoreVal === null) scoreVal = '';

      if (ctx.handlers && typeof ctx.handlers.onAddCustomCourse === 'function') {
        ctx.handlers.onAddCustomCourse(name, credits, semester, scoreVal);
      }
      form.reset();
      if (nameEl) nameEl.focus();
    });
  }

  function CSS_escape(value) {
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
      return CSS.escape(value);
    }
    return String(value).replace(/["\\]/g, '\\$&');
  }

  /**
   * 渲染 GPA 绩点估算面板
   * @param {HTMLElement} containerEl
   * @param {Array} allCourses
   * @param {{gpaScale?:string,scores?:Object,targetGpa?:string|number,targetRemainingCredits?:string|number,customGpaCourses?:Array}} state
   * @param {{onScaleChange?:Function,onScoreChange?:Function,onClearAllScores?:Function,onTargetChange?:Function,onAddCustomCourse?:Function,onRemoveCustomCourse?:Function}} handlers
   */
  function renderGpaPanel(containerEl, allCourses, state, handlers) {
    if (!containerEl) return;

    var safeState = state || {};
    var courses = normalizeCourses(allCourses);
    var scale = normalizeScale(safeState.gpaScale);
    var scoresCopy = Object.assign({}, safeState.scores || {});

    var ctx = {
      courses: courses,
      state: {
        gpaScale: scale,
        scores: scoresCopy,
        targetGpa: safeState.targetGpa !== undefined && safeState.targetGpa !== null ? safeState.targetGpa : '',
        targetRemainingCredits: safeState.targetRemainingCredits !== undefined && safeState.targetRemainingCredits !== null ? safeState.targetRemainingCredits : '',
        customGpaCourses: Array.isArray(safeState.customGpaCourses) ? safeState.customGpaCourses : []
      },
      handlers: handlers || {}
    };

    containerCtxMap.set(containerEl, ctx);
    bindEventsOnce(containerEl);

    var nextKey = buildStructuralKey(courses, scale);
    var isMounted = containerEl.dataset.gpaMounted === '1';
    var sameStructure = containerEl.dataset.gpaStructKey === nextKey;
    var active = typeof document !== 'undefined' ? document.activeElement : null;
    var focusInside = active && containerEl.contains(active) &&
      (active.matches('.gpa-score-input') || active.matches('[data-gpa-target]'));

    // 如果结构一致且正在输入，原地更新汇总/图表/单行绩点，避免输入框失焦
    if (isMounted && sameStructure && focusInside) {
      updateLiveSummary(containerEl, ctx);
      return;
    }

    // 即使失焦状态下结构完全一致，也只同步数值和汇总，避免不必要的重绘
    if (isMounted && sameStructure) {
      var scoreInputs = containerEl.querySelectorAll('.gpa-score-input');
      for (var i = 0; i < scoreInputs.length; i++) {
        var inp = scoreInputs[i];
        var cid = inp.getAttribute('data-gpa-course-id');
        var nextVal = (scoresCopy[cid] !== null && scoresCopy[cid] !== undefined) ? String(scoresCopy[cid]) : '';
        if (inp.value !== nextVal) inp.value = nextVal;
      }
      var goalEl = containerEl.querySelector('[data-gpa-target="goal"]');
      var nextGoal = ctx.state.targetGpa !== '' ? String(ctx.state.targetGpa) : '';
      if (goalEl && goalEl.value !== nextGoal) goalEl.value = nextGoal;

      var remEl = containerEl.querySelector('[data-gpa-target="remaining"]');
      var nextRem = ctx.state.targetRemainingCredits !== '' ? String(ctx.state.targetRemainingCredits) : '';
      if (remEl && remEl.value !== nextRem) remEl.value = nextRem;

      updateLiveSummary(containerEl, ctx);
      return;
    }

    renderFullPanel(containerEl, ctx);
  }

  var api = {
    scoreToGpa: scoreToGpa,
    computeGpaStats: computeGpaStats,
    computeTargetRequirement: computeTargetRequirement,
    renderGpaPanel: renderGpaPanel
  };

  if (typeof window !== 'undefined') {
    window.PlannerGPA = api;
  }
})();
