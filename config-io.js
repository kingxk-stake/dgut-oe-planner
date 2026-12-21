// 选课与毕业规划器 配置校验、AI Prompt 与 JSON 导入导出工具（零依赖）
(() => {
  'use strict';

  function isPlainObject(val) {
    return val !== null && typeof val === 'object' && !Array.isArray(val);
  }

  function isNonEmptyString(val) {
    return typeof val === 'string' && val.trim().length > 0;
  }

  function isFiniteNumber(val) {
    return typeof val === 'number' && Number.isFinite(val);
  }

  function toOptionalString(val, fallback) {
    if (typeof val === 'string') return val.trim();
    return fallback;
  }

  function toOptionalNonNegativeNumber(val, fallback) {
    if (val === undefined || val === null || val === '') return fallback;
    if (isFiniteNumber(val) && val >= 0) return val;
    return null;
  }

  function validateMajorConfig(obj) {
    const errors = [];

    if (!isPlainObject(obj)) {
      return {
        ok: false,
        errors: ['配置数据必须是一个 JSON 对象（最外层应为 { ... }）。']
      };
    }

    // 1. version
    const version = isNonEmptyString(obj.version) ? obj.version.trim() : '1.2';

    // 2. meta
    let meta = null;
    if (!isPlainObject(obj.meta)) {
      errors.push('缺少必填对象 meta（站点与专业元信息）。');
    } else {
      if (!isNonEmptyString(obj.meta.title)) {
        errors.push('meta.title 必须为非空字符串（规划器标题）。');
      }

      let pitfalls = [];
      if (obj.meta.pitfalls !== undefined) {
        if (!Array.isArray(obj.meta.pitfalls)) {
          errors.push('meta.pitfalls 若提供，必须为数组。');
        } else {
          pitfalls = obj.meta.pitfalls.map((item, idx) => {
            if (isNonEmptyString(item)) {
              return { title: '注意事项', text: item.trim() };
            }
            if (isPlainObject(item) && (isNonEmptyString(item.title) || isNonEmptyString(item.text))) {
              return {
                title: toOptionalString(item.title, '注意事项'),
                text: toOptionalString(item.text, '')
              };
            }
            errors.push(`meta.pitfalls[${idx}] 须为非空字符串或包含 title/text 的对象。`);
            return null;
          }).filter(Boolean);
        }
      }

      const school = toOptionalString(obj.meta.school, '');
      const college = toOptionalString(obj.meta.college, '');
      const majorName = toOptionalString(obj.meta.majorName, '');
      const majorCode = toOptionalString(obj.meta.majorCode, '');
      const degree = toOptionalString(obj.meta.degree, '');
      const title = isNonEmptyString(obj.meta.title) ? obj.meta.title.trim() : '';

      const defaultSubtitleParts = [];
      if (majorName) {
        const codeDeg = [majorCode, degree].filter(Boolean).join(' · ');
        defaultSubtitleParts.push(codeDeg ? `${majorName} (${codeDeg})` : majorName);
      }
      const defaultSubtitle = defaultSubtitleParts.length
        ? `${defaultSubtitleParts[0]} · 自定义培养方案配置`
        : '自定义选课与毕业规划配置';

      meta = {
        school,
        college,
        title,
        majorName,
        majorCode,
        degree,
        subtitle: toOptionalString(obj.meta.subtitle, defaultSubtitle),
        footerNote: toOptionalString(
          obj.meta.footerNote,
          '数据由用户导入的自定义培养方案 JSON 提供，仅供参考；请以学校教务系统最新通知为准。'
        ),
        extraNote: toOptionalString(
          obj.meta.extraNote,
          '可用 + / - 调整分值或添加你的比赛/项目计划（具体认定分值以学校教务/实践系统为准）。'
        ),
        genEdNote: toOptionalString(
          obj.meta.genEdNote,
          '请根据本专业培养方案补足通识选修核心素养学分。'
        ),
        pitfalls
      };
    }

    // 3. electives
    const electives = [];
    const electiveIds = new Set();
    if (!Array.isArray(obj.electives) || obj.electives.length === 0) {
      errors.push('electives 必须为非空数组（专业选修课列表）。');
    } else {
      obj.electives.forEach((item, idx) => {
        if (!isPlainObject(item)) {
          errors.push(`electives[${idx}] 必须为对象。`);
          return;
        }
        const id = isNonEmptyString(item.id) ? item.id.trim() : '';
        const name = isNonEmptyString(item.name) ? item.name.trim() : '';
        if (!id) errors.push(`electives[${idx}].id 必须为非空字符串。`);
        if (id && electiveIds.has(id)) {
          errors.push(`electives[${idx}].id "${id}" 存在重复。`);
        }
        if (id) electiveIds.add(id);
        if (!name) errors.push(`electives[${idx}].name 必须为非空字符串。`);
        if (!isFiniteNumber(item.credits) || item.credits < 0) {
          errors.push(`electives[${idx}].credits 必须为大于等于 0 的数字。`);
        }
        if (!Number.isInteger(item.semester) || item.semester < 1) {
          errors.push(`electives[${idx}].semester 必须为大于等于 1 的整数。`);
        }
        if (!Array.isArray(item.tags)) {
          errors.push(`electives[${idx}].tags 必须为数组（无标签时填 []）。`);
        } else if (item.tags.some(t => typeof t !== 'string')) {
          errors.push(`electives[${idx}].tags 中的每一项必须为字符串。`);
        }

        const lectureHours = toOptionalNonNegativeNumber(item.lectureHours, 0);
        const practiceHours = toOptionalNonNegativeNumber(item.practiceHours, 0);
        if (lectureHours === null) {
          errors.push(`electives[${idx}].lectureHours 若提供，必须为大于等于 0 的数字。`);
        }
        if (practiceHours === null) {
          errors.push(`electives[${idx}].practiceHours 若提供，必须为大于等于 0 的数字。`);
        }

        electives.push({
          id,
          name,
          credits: isFiniteNumber(item.credits) ? item.credits : 0,
          lectureHours: lectureHours === null ? 0 : lectureHours,
          practiceHours: practiceHours === null ? 0 : practiceHours,
          semester: Number.isInteger(item.semester) ? item.semester : 1,
          tags: Array.isArray(item.tags)
            ? item.tags.filter(t => typeof t === 'string').map(t => t.trim()).filter(Boolean)
            : [],
          desc: toOptionalString(item.desc, '')
        });
      });
    }

    // 4. graduationRules
    let graduationRules = null;
    if (!isPlainObject(obj.graduationRules)) {
      errors.push('缺少必填对象 graduationRules（毕业学分与硬指标规则）。');
    } else {
      const gr = obj.graduationRules;
      if (!isFiniteNumber(gr.electiveCreditsRequired) || gr.electiveCreditsRequired <= 0) {
        errors.push('graduationRules.electiveCreditsRequired 必须为大于 0 的数字。');
      }

      const electiveCountRequired = toOptionalNonNegativeNumber(gr.electiveCountRequired, null);
      if (gr.electiveCountRequired !== undefined && gr.electiveCountRequired !== null && electiveCountRequired === null) {
        errors.push('graduationRules.electiveCountRequired 若提供，必须为大于等于 0 的数字。');
      }

      const totalCreditsPlan = toOptionalNonNegativeNumber(gr.totalCreditsPlan, 0);
      if (totalCreditsPlan === null) {
        errors.push('graduationRules.totalCreditsPlan 若提供，必须为大于等于 0 的数字。');
      }

      const totalCreditsNotice = toOptionalNonNegativeNumber(gr.totalCreditsNotice, 0);
      if (totalCreditsNotice === null) {
        errors.push('graduationRules.totalCreditsNotice 若提供，必须为大于等于 0 的数字。');
      }

      const genEdCoreRequired = toOptionalNonNegativeNumber(gr.genEdCoreRequired, 0);
      if (genEdCoreRequired === null) {
        errors.push('graduationRules.genEdCoreRequired 若提供，必须为大于等于 0 的数字。');
      }

      const extraPracticeRequired = toOptionalNonNegativeNumber(gr.extraPracticeRequired, 0);
      if (extraPracticeRequired === null) {
        errors.push('graduationRules.extraPracticeRequired 若提供，必须为大于等于 0 的数字。');
      }

      const requiredTags = [];
      if (gr.requiredTags !== undefined) {
        if (!Array.isArray(gr.requiredTags)) {
          errors.push('graduationRules.requiredTags 若提供，必须为数组。');
        } else {
          gr.requiredTags.forEach((rt, idx) => {
            if (!isPlainObject(rt) || !isNonEmptyString(rt.key) || !isNonEmptyString(rt.label)) {
              errors.push(`graduationRules.requiredTags[${idx}] 必须包含非空字符串 key 和 label。`);
              return;
            }
            const minCount = rt.minCount === undefined ? 1 : rt.minCount;
            if (!Number.isInteger(minCount) || minCount < 1) {
              errors.push(`graduationRules.requiredTags[${idx}].minCount 必须为大于等于 1 的整数。`);
              return;
            }
            requiredTags.push({
              key: rt.key.trim(),
              label: rt.label.trim(),
              minCount
            });
          });
        }
      }

      const positiveCredits = electives.map(e => e.credits).filter(c => c > 0);
      const avgCredits = positiveCredits.length
        ? positiveCredits.reduce((s, c) => s + c, 0) / positiveCredits.length
        : 2;
      const inferredCount = isFiniteNumber(gr.electiveCreditsRequired) && gr.electiveCreditsRequired > 0
        ? Math.max(1, Math.round(gr.electiveCreditsRequired / avgCredits))
        : 0;

      graduationRules = {
        electiveCreditsRequired: isFiniteNumber(gr.electiveCreditsRequired) ? gr.electiveCreditsRequired : 0,
        electiveCountRequired: electiveCountRequired !== null ? electiveCountRequired : inferredCount,
        totalCreditsPlan: totalCreditsPlan !== null ? totalCreditsPlan : 0,
        totalCreditsNotice: totalCreditsNotice !== null ? totalCreditsNotice : 0,
        genEdCoreRequired: genEdCoreRequired !== null ? genEdCoreRequired : 0,
        extraPracticeRequired: extraPracticeRequired !== null ? extraPracticeRequired : 0,
        requiredTags
      };
    }

    // 5. tagMeta (optional)
    const tagMeta = {};
    if (obj.tagMeta !== undefined) {
      if (!isPlainObject(obj.tagMeta)) {
        errors.push('tagMeta 若提供，必须为对象。');
      } else {
        Object.keys(obj.tagMeta).forEach(key => {
          const val = obj.tagMeta[key];
          if (isNonEmptyString(val)) {
            tagMeta[key] = { label: val.trim(), badgeClass: 'badge-sem' };
          } else if (isPlainObject(val) && isNonEmptyString(val.label)) {
            tagMeta[key] = {
              label: val.label.trim(),
              badgeClass: toOptionalString(val.badgeClass, 'badge-sem')
            };
          } else {
            errors.push(`tagMeta["${key}"] 必须为包含非空 label 字符串的对象。`);
          }
        });
      }
    }

    // 6. routePresets
    const routePresets = [];
    if (!Array.isArray(obj.routePresets)) {
      errors.push('routePresets 必须为数组（路线预设列表，可为空数组 []）。');
    } else {
      obj.routePresets.forEach((rp, idx) => {
        if (!isPlainObject(rp)) {
          errors.push(`routePresets[${idx}] 必须为对象。`);
          return;
        }
        const id = isNonEmptyString(rp.id) ? rp.id.trim() : '';
        const name = isNonEmptyString(rp.name) ? rp.name.trim() : '';
        if (!id) errors.push(`routePresets[${idx}].id 必须为非空字符串。`);
        if (!name) errors.push(`routePresets[${idx}].name 必须为非空字符串。`);

        let presetElectives = null;
        if (rp.electives === null) {
          presetElectives = null;
        } else if (Array.isArray(rp.electives)) {
          if (rp.electives.some(eid => typeof eid !== 'string')) {
            errors.push(`routePresets[${idx}].electives 必须为 null 或字符串数组。`);
          } else {
            presetElectives = Array.from(new Set(rp.electives.map(eid => eid.trim()).filter(Boolean)));
          }
        } else {
          errors.push(`routePresets[${idx}].electives 必须为 null 或字符串数组。`);
        }

        routePresets.push({
          id,
          name,
          badge: toOptionalString(rp.badge, rp.electives === null ? '自定义' : '推荐'),
          tagline: toOptionalString(rp.tagline, ''),
          fitFor: toOptionalString(rp.fitFor, ''),
          jobs: toOptionalString(rp.jobs, ''),
          electives: presetElectives
        });
      });
    }

    // 7. semesters
    const semesters = [];
    if (!Array.isArray(obj.semesters) || obj.semesters.length === 0) {
      errors.push('semesters 必须为非空数组（各学期必修课程表）。');
    } else {
      const seenSemNums = new Set();
      obj.semesters.forEach((sem, sIdx) => {
        if (!isPlainObject(sem)) {
          errors.push(`semesters[${sIdx}] 必须为对象。`);
          return;
        }
        if (!isFiniteNumber(sem.num) || sem.num < 1) {
          errors.push(`semesters[${sIdx}].num 必须为大于等于 1 的数字。`);
        } else if (seenSemNums.has(sem.num)) {
          errors.push(`semesters[${sIdx}].num (${sem.num}) 存在重复。`);
        } else {
          seenSemNums.add(sem.num);
        }
        if (!isNonEmptyString(sem.title)) {
          errors.push(`semesters[${sIdx}].title 必须为非空字符串。`);
        }
        const courses = [];
        if (!Array.isArray(sem.courses)) {
          errors.push(`semesters[${sIdx}].courses 必须为数组。`);
        } else {
          sem.courses.forEach((c, cIdx) => {
            if (!isPlainObject(c)) {
              errors.push(`semesters[${sIdx}].courses[${cIdx}] 必须为对象。`);
              return;
            }
            const id = isNonEmptyString(c.id) ? c.id.trim() : '';
            const name = isNonEmptyString(c.name) ? c.name.trim() : '';
            if (!id) errors.push(`semesters[${sIdx}].courses[${cIdx}].id 必须为非空字符串。`);
            if (!name) errors.push(`semesters[${sIdx}].courses[${cIdx}].name 必须为非空字符串。`);
            if (!isFiniteNumber(c.credits) || c.credits < 0) {
              errors.push(`semesters[${sIdx}].courses[${cIdx}].credits 必须为大于等于 0 的数字。`);
            }
            courses.push({
              id,
              name,
              credits: isFiniteNumber(c.credits) ? c.credits : 0,
              type: toOptionalString(c.type, 'core'),
              exam: toOptionalString(c.exam, '考试')
            });
          });
        }

        semesters.push({
          num: isFiniteNumber(sem.num) ? sem.num : sIdx + 1,
          title: isNonEmptyString(sem.title) ? sem.title.trim() : `第 ${sIdx + 1} 学期`,
          warning: isNonEmptyString(sem.warning) ? sem.warning.trim() : null,
          tip: toOptionalString(sem.tip, ''),
          courses
        });
      });
    }

    // 8. defaultExtraItems (optional)
    const defaultExtraItems = [];
    if (obj.defaultExtraItems !== undefined) {
      if (!Array.isArray(obj.defaultExtraItems)) {
        errors.push('defaultExtraItems 若提供，必须为数组。');
      } else {
        obj.defaultExtraItems.forEach((it, idx) => {
          if (!isPlainObject(it) || !isNonEmptyString(it.id) || !isNonEmptyString(it.name) || !isFiniteNumber(it.credits) || it.credits < 0) {
            errors.push(`defaultExtraItems[${idx}] 必须包含非空字符串 id、name 和大于等于 0 的数字 credits。`);
            return;
          }
          defaultExtraItems.push({
            id: it.id.trim(),
            category: toOptionalString(it.category, '其他'),
            name: it.name.trim(),
            credits: it.credits,
            checked: typeof it.checked === 'boolean' ? it.checked : true,
            note: toOptionalString(it.note, '')
          });
        });
      }
    }

    // 9. defaultGenEdItems (optional)
    const defaultGenEdItems = [];
    if (obj.defaultGenEdItems !== undefined) {
      if (!Array.isArray(obj.defaultGenEdItems)) {
        errors.push('defaultGenEdItems 若提供，必须为数组。');
      } else {
        obj.defaultGenEdItems.forEach((it, idx) => {
          if (!isPlainObject(it) || !isNonEmptyString(it.id) || !isNonEmptyString(it.name) || !isFiniteNumber(it.credits) || it.credits < 0) {
            errors.push(`defaultGenEdItems[${idx}] 必须包含非空字符串 id、name 和大于等于 0 的数字 credits。`);
            return;
          }
          defaultGenEdItems.push({
            id: it.id.trim(),
            name: it.name.trim(),
            module: toOptionalString(it.module, '通识核心'),
            credits: it.credits,
            checked: typeof it.checked === 'boolean' ? it.checked : true
          });
        });
      }
    }

    if (errors.length > 0) {
      return { ok: false, errors };
    }

    return {
      ok: true,
      config: {
        version,
        meta,
        graduationRules,
        tagMeta,
        electives,
        routePresets,
        semesters,
        defaultExtraItems,
        defaultGenEdItems
      }
    };
  }

  function validateProgressBackup(obj) {
    const errors = [];

    if (!isPlainObject(obj)) {
      return {
        ok: false,
        errors: ['备份数据必须是一个 JSON 对象（最外层应为 { ... }）。']
      };
    }

    const knownKeys = [
      'presetId',
      'selectedElectives',
      'completedCourses',
      'extraItems',
      'genEdItems',
      'scores',
      'gpaScale',
      'targetGpa',
      'targetRemainingCredits',
      'customGpaCourses',
      'theme',
      'customConfig'
    ];
    const hasAnyKnownKey = knownKeys.some(k => Object.prototype.hasOwnProperty.call(obj, k));
    if (!hasAnyKnownKey) {
      return {
        ok: false,
        errors: ['未检测到有效的进度备份字段（请确认上传的是“个人进度备份 JSON”而非“专业配置 JSON”）。']
      };
    }

    const backup = {};

    if (obj.presetId !== undefined) {
      if (typeof obj.presetId !== 'string') {
        errors.push('presetId 必须为字符串。');
      } else {
        backup.presetId = obj.presetId.trim();
      }
    }

    if (obj.selectedElectives !== undefined) {
      if (!Array.isArray(obj.selectedElectives) || obj.selectedElectives.some(x => typeof x !== 'string')) {
        errors.push('selectedElectives 必须为课程代码字符串数组。');
      } else {
        backup.selectedElectives = Array.from(new Set(obj.selectedElectives.map(s => s.trim()).filter(Boolean)));
      }
    }

    if (obj.completedCourses !== undefined) {
      if (!Array.isArray(obj.completedCourses) || obj.completedCourses.some(x => typeof x !== 'string')) {
        errors.push('completedCourses 必须为课程代码字符串数组。');
      } else {
        backup.completedCourses = Array.from(new Set(obj.completedCourses.map(s => s.trim()).filter(Boolean)));
      }
    }

    if (obj.extraItems !== undefined) {
      if (!Array.isArray(obj.extraItems)) {
        errors.push('extraItems 必须为数组。');
      } else {
        backup.extraItems = [];
        obj.extraItems.forEach((it, idx) => {
          if (!isPlainObject(it) || !isNonEmptyString(it.id) || !isNonEmptyString(it.name) || !isFiniteNumber(Number(it.credits)) || Number(it.credits) < 0) {
            errors.push(`extraItems[${idx}] 必须包含有效的 id、name 和非负数字 credits。`);
            return;
          }
          backup.extraItems.push({
            id: it.id.trim(),
            category: toOptionalString(it.category, '其他'),
            name: it.name.trim(),
            credits: Number(it.credits),
            checked: typeof it.checked === 'boolean' ? it.checked : false,
            note: toOptionalString(it.note, '')
          });
        });
      }
    }

    if (obj.genEdItems !== undefined) {
      if (!Array.isArray(obj.genEdItems)) {
        errors.push('genEdItems 必须为数组。');
      } else {
        backup.genEdItems = [];
        obj.genEdItems.forEach((it, idx) => {
          if (!isPlainObject(it) || !isNonEmptyString(it.id) || !isNonEmptyString(it.name) || !isFiniteNumber(Number(it.credits)) || Number(it.credits) < 0) {
            errors.push(`genEdItems[${idx}] 必须包含有效的 id、name 和非负数字 credits。`);
            return;
          }
          backup.genEdItems.push({
            id: it.id.trim(),
            name: it.name.trim(),
            module: toOptionalString(it.module, '通识核心'),
            credits: Number(it.credits),
            checked: typeof it.checked === 'boolean' ? it.checked : false
          });
        });
      }
    }

    if (obj.scores !== undefined) {
      if (!isPlainObject(obj.scores)) {
        errors.push('scores 必须为“课程ID -> 成绩”的对象映射。');
      } else {
        backup.scores = {};
        Object.keys(obj.scores).forEach(courseId => {
          const val = obj.scores[courseId];
          if (val === '' || val === null || val === undefined) {
            return;
          }
          if (typeof val === 'boolean' || typeof val === 'object') {
            errors.push(`scores["${courseId}"] 必须是数字成绩或空值。`);
            return;
          }
          const num = Number(val);
          if (!Number.isFinite(num) || num < 0 || num > 100) {
            errors.push(`scores["${courseId}"] 成绩必须在 0 到 100 之间。`);
            return;
          }
          backup.scores[courseId] = num;
        });
      }
    }

    if (obj.gpaScale !== undefined) {
      if (obj.gpaScale !== '5.0' && obj.gpaScale !== '4.0') {
        errors.push('gpaScale 只能是 "5.0" 或 "4.0"。');
      } else {
        backup.gpaScale = obj.gpaScale;
      }
    }

    if (obj.targetGpa !== undefined) {
      const tg = obj.targetGpa;
      if (tg === '' || tg === null || (typeof tg === 'string' && tg.trim() === '')) {
        backup.targetGpa = '';
      } else if (typeof tg === 'boolean' || typeof tg === 'object') {
        errors.push('targetGpa 必须为 0 到 5 之间的数字或空值。');
      } else {
        const num = Number(tg);
        if (!Number.isFinite(num) || num < 0 || num > 5) {
          errors.push('targetGpa 必须在 0 到 5 之间。');
        } else {
          backup.targetGpa = num;
        }
      }
    }

    if (obj.targetRemainingCredits !== undefined) {
      const trc = obj.targetRemainingCredits;
      if (trc === '' || trc === null || (typeof trc === 'string' && trc.trim() === '')) {
        backup.targetRemainingCredits = '';
      } else if (typeof trc === 'boolean' || typeof trc === 'object') {
        errors.push('targetRemainingCredits 必须为大于等于 0 的数字或空值。');
      } else {
        const num = Number(trc);
        if (!Number.isFinite(num) || num < 0) {
          errors.push('targetRemainingCredits 必须为大于等于 0 的数字。');
        } else {
          backup.targetRemainingCredits = num;
        }
      }
    }

    if (obj.customGpaCourses !== undefined) {
      if (!Array.isArray(obj.customGpaCourses)) {
        errors.push('customGpaCourses 必须为数组。');
      } else {
        backup.customGpaCourses = [];
        obj.customGpaCourses.forEach((c, idx) => {
          if (
            !isPlainObject(c) ||
            !isNonEmptyString(c.id) ||
            !isNonEmptyString(c.name) ||
            !isFiniteNumber(Number(c.credits)) ||
            Number(c.credits) <= 0 ||
            !Number.isInteger(Number(c.semester)) ||
            Number(c.semester) < 1
          ) {
            errors.push(`customGpaCourses[${idx}] 必须包含有效 id、name、正数 credits 和整数 semester (>=1)。`);
            return;
          }
          const item = {
            id: c.id.trim(),
            name: c.name.trim(),
            credits: Number(c.credits),
            semester: Number(c.semester),
            type: toOptionalString(c.type, 'custom')
          };
          if (c.score !== undefined && c.score !== null && c.score !== '') {
            const s = Number(c.score);
            if (!Number.isFinite(s) || s < 0 || s > 100) {
              errors.push(`customGpaCourses[${idx}].score 必须在 0 到 100 之间。`);
              return;
            }
            item.score = s;
          }
          backup.customGpaCourses.push(item);
        });
      }
    }

    if (obj.theme !== undefined) {
      if (obj.theme !== 'light' && obj.theme !== 'dark') {
        errors.push('theme 只能是 "light" 或 "dark"。');
      } else {
        backup.theme = obj.theme;
      }
    }

    if (obj.customConfig !== undefined) {
      if (obj.customConfig === null) {
        backup.customConfig = null;
      } else {
        const cfgResult = validateMajorConfig(obj.customConfig);
        if (!cfgResult.ok) {
          cfgResult.errors.forEach(e => errors.push(`customConfig 校验失败：${e}`));
        } else {
          backup.customConfig = cfgResult.config;
        }
      }
    }

    if (errors.length > 0) {
      return { ok: false, errors };
    }

    return { ok: true, backup };
  }

  function getAiJsonPrompt() {
    return [
      '请把我提供的大学本科人才培养方案（PDF 或文字）提取并转换为一个严格合法的 JSON 对象，用于导入“4 年选课与毕业规划器”。',
      '',
      '【输出格式要求】',
      '1. 只输出纯 JSON 对象，不要附加任何解释文字、注释、尾随逗号，所有键名和字符串必须使用英文双引号。',
      '2. 不要包含任何个人隐私信息（如姓名、学号、联系方式等）。',
      '3. 若原文未明确列出某些可选字段（如路线预设、课外学分细项、通识细项），请按专业特点合理补全示例或填空数组 []。',
      '4. 所有数字字段（credits、semester、num、minCount 等）必须输出 JSON 数字而非字符串。',
      '',
      '【必须包含的顶层键名与结构】',
      '{',
      '  "version": "1.2",',
      '  "meta": {',
      '    "school": "学校名称",',
      '    "college": "学院名称",',
      '    "title": "XX 专业 4 年选课与毕业规划器",',
      '    "majorName": "专业名称",',
      '    "majorCode": "专业代码",',
      '    "degree": "授予学位（如 工学/理学）",',
      '    "subtitle": "一句话副标题",',
      '    "footerNote": "数据来源与核对免责声明",',
      '    "pitfalls": [',
      '      { "title": "避坑标题", "text": "具体说明（纯文本，不要 HTML 标签）" }',
      '    ]',
      '  },',
      '  "graduationRules": {',
      '    "electiveCreditsRequired": 20,',
      '    "electiveCountRequired": 10,',
      '    "totalCreditsPlan": 160,',
      '    "totalCreditsNotice": 160,',
      '    "genEdCoreRequired": 6,',
      '    "extraPracticeRequired": 15,',
      '    "requiredTags": [',
      '      { "key": "bilingual", "label": "双语课程", "minCount": 1 }',
      '    ]',
      '  },',
      '  "tagMeta": {',
      '    "bilingual": { "label": "双语课", "badgeClass": "badge-bilingual" },',
      '    "ai": { "label": "AI+专业课", "badgeClass": "badge-ai" },',
      '    "cross": { "label": "学科交叉", "badgeClass": "badge-cross" },',
      '    "industry": { "label": "产教融合", "badgeClass": "badge-industry" }',
      '  },',
      '  "electives": [',
      '    {',
      '      "id": "课程代码（全局唯一字符串）",',
      '      "name": "课程名称",',
      '      "credits": 2,',
      '      "lectureHours": 32,',
      '      "practiceHours": 0,',
      '      "semester": 5,',
      '      "tags": ["bilingual"],',
      '      "desc": "课程简介与就业/升学关联"',
      '    }',
      '  ],',
      '  "routePresets": [',
      '    {',
      '      "id": "preset_1",',
      '      "name": "方向名称（如：就业/考研）",',
      '      "badge": "推荐",',
      '      "tagline": "一句话亮点",',
      '      "fitFor": "适合人群",',
      '      "jobs": "对口岗位或去向",',
      '      "electives": ["课程代码1", "课程代码2"]',
      '    },',
      '    {',
      '      "id": "custom",',
      '      "name": "自由 DIY 选课",',
      '      "badge": "自定义",',
      '      "tagline": "自由搭配专业选修课",',
      '      "fitFor": "已有清晰偏好的同学",',
      '      "jobs": "自定义组合",',
      '      "electives": null',
      '    }',
      '  ],',
      '  "semesters": [',
      '    {',
      '      "num": 1,',
      '      "title": "第 1 学期（大一上）",',
      '      "warning": null,',
      '      "tip": "学期学习提示",',
      '      "courses": [',
      '        { "id": "m1_math1", "name": "高等数学", "credits": 5, "type": "core", "exam": "考试" }',
      '      ]',
      '    }',
      '  ],',
      '  "defaultExtraItems": [',
      '    { "id": "ex_1", "category": "学科竞赛", "name": "竞赛/科研项目", "credits": 4, "checked": true, "note": "备注" }',
      '  ],',
      '  "defaultGenEdItems": [',
      '    { "id": "ge_1", "name": "通识核心课程", "module": "通识模块", "credits": 2, "checked": true }',
      '  ]',
      '}',
      '',
      '课程 type 字段建议使用：core（学科基础/核心）、major（专业必修）、practice（实践环节）、general（通识必修）、politics（思政）、gen_el（通识选修）。'
    ].join('\n');
  }

  function downloadJson(filename, dataObj) {
    const jsonText = JSON.stringify(dataObj, null, 2);
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename || 'data.json';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function readJsonFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('未选择任何文件'));
        return;
      }

      const parseText = text => {
        try {
          const parsed = JSON.parse(text);
          resolve(parsed);
        } catch (err) {
          reject(new Error(`JSON 格式解析失败：${err.message}`));
        }
      };

      if (typeof FileReader !== 'undefined') {
        const reader = new FileReader();
        reader.onload = () => parseText(String(reader.result || ''));
        reader.onerror = () => reject(new Error('无法读取文件，请确认文件未损坏且具有读取权限'));
        reader.readAsText(file, 'utf-8');
      } else if (typeof file.text === 'function') {
        file.text()
          .then(parseText)
          .catch(() => reject(new Error('无法读取文件，请确认文件未损坏且具有读取权限')));
      } else {
        reject(new Error('当前浏览器不支持读取本地文件'));
      }
    });
  }

  const api = {
    validateMajorConfig,
    validateProgressBackup,
    getAiJsonPrompt,
    downloadJson,
    readJsonFile
  };

  if (typeof window !== 'undefined') {
    window.PlannerConfigIO = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})();
