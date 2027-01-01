/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, TOOLKIT_ID } from '../constants.js';

/**
 * Lightweight progress overlay for long-running background tasks
 */

export class SightlinesProgress extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    tag: 'div',
    classes: [MODULE_ID, TOOLKIT_ID, 'sf-window', 'themed', 'theme-dark'],
    window: {
      title: game.i18n.localize('SF2E_SIGHTLINES.DIALOG_TITLES.APPLYING_CHANGES'),
      icon: 'fas fa-spinner',
      resizable: false,
    },
    position: { width: 360, height: 'auto' },
  };

  static PARTS = {
    content: { template: null },
  };

  constructor(title = 'Applying Changes', total = 0) {
    super({ window: { title } });
    this.total = total;
    this.completed = 0;
  }

  async _renderHTML(context, options) {
    const percent = this.total > 0 ? Math.floor((this.completed / this.total) * 100) : 0;
    return `
      <div class="sightlines-progress">
        <div class="sightlines-progress-text">
          <span>Working...</span>
          <span class="label">${this.completed}/${this.total} (${percent}%)</span>
        </div>
        <span class="sf-meter"><span class="bar" style="width: ${percent}%"></span></span>
      </div>`;
  }

  _replaceHTML(result, content, options) {
    content.innerHTML = result;
    return content;
  }

  setProgress(completed, total) {
    this.completed = Math.min(completed, total);
    this.total = Math.max(total, 0);
    try {
      const percent = this.total > 0 ? Math.floor((this.completed / this.total) * 100) : 0;
      const el = this.element;
      const bar = el?.querySelector?.('.bar');
      const label = el?.querySelector?.('.label');
      if (bar) bar.style.width = `${percent}%`;
      if (label) label.textContent = `${this.completed}/${this.total} (${percent}%)`;
      if (!bar || !label) this.render({ force: true });
    } catch (_) {
      this.render({ force: true });
    }
  }
}

/**
 * Run an array of task functions/promises while showing a progress overlay
 * @param {string} title
 * @param {Array<Function|Promise>} tasks - functions returning promises or raw promises
 */
export async function runTasksWithProgress(title, tasks) {
  const total = Array.isArray(tasks) ? tasks.length : 0;
  const overlay = new SightlinesProgress(title, total);
  overlay.render(true);
  let completed = 0;

  const toPromise = (t) => (typeof t === 'function' ? (async () => t())() : Promise.resolve(t));
  const wrapped = tasks.map((t) =>
    toPromise(t)
      .catch(() => {})
      .finally(() => {
        completed += 1;
        try {
          overlay.setProgress(completed, total);
        } catch (_) {}
      }),
  );

  await Promise.allSettled(wrapped);
  try {
    overlay.close();
  } catch (_) {}
}
