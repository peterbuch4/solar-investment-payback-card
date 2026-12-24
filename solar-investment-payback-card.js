
const TAG = 'solar-investment-payback-card';
const VERSION = '1.0.2';

const defaults = {
  title: 'Solar Investment & Payback',
  currency: 'GBP',
  installation_cost: '',
  installation_date: '',
  accent: '#ffbb54',
  positive_colour: '#b8eacb',
  progress_start: '#48b98b',
  progress_end: '#ffbb54',
  progress_height: 14,
  title_size: 24,
  value_size: 22,
  label_size: 12,
  columns: 3,
  historical_income: 0,
  historical_savings: 0,
  manual_income: false,
  manual_savings: false,
  show_export_income: true,
  show_savings: true,
  show_remaining: true,
  show_annual: true,
  show_daily: true,
  show_payback: true,
  show_payoff: true,
  show_generation: true,
  show_power: true,
  show_net_benefit: true,
  show_footer: true
};

const esc = v => String(v ?? '').replace(
  /[&<>"']/g,
  c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c])
);

function numeric(v) {
  return v !== null &&
    v !== undefined &&
    String(v).trim() !== '' &&
    Number.isFinite(Number(v))
    ? Number(v)
    : null;
}

function colour(v, fallback) {
  return /^#[0-9a-f]{6}$/i.test(v)
    ? v
    : fallback;
}

function bounded(v, fallback, min, max) {
  const n = numeric(v);
  return Math.min(max, Math.max(min, n ?? fallback));
}

function validDate(value) {

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) {
    return null;
  }

  const date = new Date(value + 'T00:00:00Z');

  if (!Number.isFinite(date.getTime())) {
    return null;
  }

  if (date.toISOString().slice(0, 10) !== value) {
    return null;
  }

  return date;
}

function calculate(cost, income, savings, date) {

  const now = Date.now();
  const start = validDate(date);

  const earned = income === null || savings === null
    ? null
    : income + savings;

  const days = start
    ? (now - start.getTime()) / 86400000
    : null;

  const daily = earned !== null && days > 0
    ? earned / days
    : null;

  const annual = daily === null
    ? null
    : daily * 365.25;

  const validCost = cost !== null && cost > 0;

  const remaining = validCost && earned !== null
    ? Math.max(cost - earned, 0)
    : null;

  const years = remaining === 0
    ? 0
    : remaining !== null && annual > 0
      ? remaining / annual
      : null;

  let payoff = null;

  if (years !== null) {

    const forecast = new Date(
      now + years * 365.25 * 86400000
    );

    if (Number.isFinite(forecast.getTime())) {
      payoff = forecast.getUTCFullYear();
    }
  }

  const percent = validCost && earned !== null
    ? earned / cost * 100
    : null;

  const fullyRecovered =
    validCost &&
    earned !== null &&
    earned >= cost;

  const netBenefit = validCost && earned !== null
    ? earned - cost
    : null;

  const roi = validCost && netBenefit !== null
    ? netBenefit / cost * 100
    : null;

  return {
    earned,
    daily,
    annual,
    remaining,
    years,
    payoff,
    percent,
    fullyRecovered,
    netBenefit,
    roi
  };
}


function patchSolarMarkup(root, markup) {
  if (!root.__stableMarkupCache) {
    Object.defineProperty(root, '__stableMarkupCache', { value: { html: null }, configurable: true });
  }
  const cache = root.__stableMarkupCache;
  if (cache.html === markup) return;
  const template = document.createElement('template');
  template.innerHTML = markup;
  const sameKind = (a, b) => a && b && a.nodeType === b.nodeType &&
    (a.nodeType !== 1 || (a.localName === b.localName && a.namespaceURI === b.namespaceURI));
  function syncNode(current, desired) {
    if (current.nodeType !== 1) {
      if (current.nodeValue !== desired.nodeValue) current.nodeValue = desired.nodeValue;
      return;
    }
    for (const attr of Array.from(current.attributes)) {
      // Native details is user-controlled; HA custom elements may own extra attributes.
      if ((current.localName === 'details' && attr.name === 'open') ||
          (current.localName.includes('-') && !desired.hasAttributeNS(attr.namespaceURI, attr.localName))) continue;
      if (!desired.hasAttributeNS(attr.namespaceURI, attr.localName)) {
        current.removeAttributeNS(attr.namespaceURI, attr.localName);
      }
    }
    for (const attr of Array.from(desired.attributes)) {
      if (current.getAttributeNS(attr.namespaceURI, attr.localName) !== attr.value) {
        current.setAttributeNS(attr.namespaceURI, attr.name, attr.value);
      }
    }
    syncChildren(current, desired);
  }
  function syncChildren(current, desired) {
    const children = Array.from(desired.childNodes);
    let node = current.firstChild;
    for (const next of children) {
      if (sameKind(node, next)) {
        syncNode(node, next);
        node = node.nextSibling;
      } else {
        // Reuse a later matching node (for example an open Predbat details panel).
        let match = node;
        while (match && !sameKind(match, next)) match = match.nextSibling;
        if (match) {
          current.insertBefore(match, node);
          syncNode(match, next);
          node = match.nextSibling;
        } else {
          current.insertBefore(next.cloneNode(true), node);
        }
      }
    }
    while (node) {
      const following = node.nextSibling;
      node.remove();
      node = following;
    }
  }
  syncChildren(root, template.content);
  cache.html = markup;
}

class SolarInvestmentCard extends HTMLElement {

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  setConfig(config) {
    this.config = { ...defaults, ...config };
    this.render();
  }

  set hass(hass) {
    this._hass = hass;
    this.render();
  }

  static getConfigElement() {
    return document.createElement(TAG + '-editor');
  }

  static getStubConfig() {
    return { ...defaults };
  }

  getCardSize() {
    return 6;
  }

  render() {

    if (!this.config) return;

    const c = this.config;
    const warnings = [];

    const state = id => this._hass?.states?.[id];

    const read = id => numeric(state(id)?.state);

    const unit = id =>
      state(id)?.attributes?.unit_of_measurement || '';

    const cost = numeric(c.installation_cost);
    const installed = validDate(c.installation_date);

    if (cost === null || cost <= 0) {
      warnings.push(
        'Enter an installation cost greater than zero.'
      );
    }

    if (!installed) {
      warnings.push('Enter a valid installation date.');
    } else if (installed.getTime() > Date.now()) {
      warnings.push(
        'Installation date cannot be in the future.'
      );
    }

    const financial = (id, baseline, label, manual) => {

      const starting = numeric(baseline) ?? 0;

      if (!id) {

        if (manual === true || starting !== 0) {
          return starting;
        }

        warnings.push(
          'Select a suitable ' + label.toLowerCase() +
          ' sensor or enable its manual balance.'
        );

        return null;
      }

      if (!this._hass) return null;

      if (!state(id)) {
        warnings.push(label + ' entity not found.');
        return null;
      }

      const current = read(id);

      if (current === null) {
        warnings.push(
          label + ' sensor is unavailable or non-numeric.'
        );
        return null;
      }

      return starting + current;
    };

    const income = financial(
      c.export_income_entity,
      c.historical_income,
      'Export income',
      c.manual_income
    );

    const savings = financial(
      c.savings_entity,
      c.historical_savings,
      'Electricity savings',
      c.manual_savings
    );

    const x = calculate(
      cost,
      income,
      savings,
      c.installation_date
    );

    let currency;

    try {

      currency = new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: String(c.currency).toUpperCase(),
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });

    } catch {

      warnings.push('Enter a valid ISO currency code.');

      currency = new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: 'GBP'
      });
    }

    const money = n =>
      n === null || !Number.isFinite(n)
        ? '—'
        : currency.format(n);

    const fmt = (n, d = 1) =>
      n === null || !Number.isFinite(n)
        ? '—'
        : n.toLocaleString(undefined, {
            maximumFractionDigits: d
          });

    const accent = colour(
      c.accent,
      defaults.accent
    );

    const positive = colour(
      c.positive_colour,
      defaults.positive_colour
    );

    const progressStart = colour(
      c.progress_start,
      defaults.progress_start
    );

    const progressEnd = colour(
      c.progress_end,
      defaults.progress_end
    );

    const columns = Math.round(
      bounded(c.columns, 3, 1, 4)
    );

    const progressHeight = bounded(
      c.progress_height, 14, 6, 30
    );

    const titleSize = bounded(
      c.title_size, 24, 14, 40
    );

    const valueSize = bounded(
      c.value_size, 22, 12, 36
    );

    const labelSize = bounded(
      c.label_size, 12, 9, 20
    );

    const generation = read(c.generation_entity);
    const power = read(c.power_entity);

    let generationText = '—';

    if (generation !== null) {

      const u = unit(c.generation_entity).toLowerCase();

      if (u === 'kwh' && generation >= 1000) {

        generationText =
          (generation / 1000).toFixed(2) + ' MWh';

      } else if (u === 'wh' && generation >= 1000000) {

        generationText =
          (generation / 1000000).toFixed(2) + ' MWh';

      } else if (u === 'wh' && generation >= 1000) {

        generationText =
          (generation / 1000).toFixed(2) + ' kWh';

      } else {

        generationText =
          fmt(generation, 2) + ' ' +
          unit(c.generation_entity);
      }
    }

    let powerText = '—';

    if (power !== null) {

      const u = unit(c.power_entity).toLowerCase();

      if (u === 'kw' && Math.abs(power) < 1) {

        powerText = fmt(power * 1000, 0) + ' W';

      } else if (u === 'w' && Math.abs(power) >= 1000) {

        powerText = (power / 1000).toFixed(2) + ' kW';

      } else {

        powerText =
          fmt(power, 2) + ' ' +
          unit(c.power_entity);
      }
    }

    const dateText = installed
      ? installed.toLocaleDateString(undefined, {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC'
        })
      : 'Not configured';

    const progress = x.percent === null
      ? 0
      : Math.max(0, Math.min(100, x.percent));

    const remainingPercent = x.percent === null
      ? null
      : Math.max(0, 100 - x.percent);

    const showNetBenefit =
      x.fullyRecovered &&
      c.show_net_benefit !== false;

    const rows = [];

    const add = (enabled, label, value, color) => {

      if (enabled !== false) {
        rows.push({ label, value, color });
      }
    };

    add(
      c.show_export_income,
      'Export income',
      money(income),
      positive
    );

    add(
      c.show_savings,
      'Electricity savings (estimated)',
      money(savings),
      positive
    );

    add(
      c.show_remaining,
      'Remaining investment',
      money(x.remaining),
      accent
    );

    add(
      c.show_annual,
      'Annual benefit (estimated)',
      money(x.annual),
      positive
    );

    add(
      c.show_daily,
      'Daily average',
      money(x.daily),
      '#ffffff'
    );

    add(
      c.show_payback,
      'Payback remaining',
      x.years === null
        ? '—'
        : x.years.toFixed(1) + ' yrs',
      accent
    );

    add(
      c.show_payoff,
      'Estimated payoff',
      x.fullyRecovered
        ? 'Recovered'
        : x.payoff === null
          ? '—'
          : x.payoff,
      x.fullyRecovered ? positive : accent
    );

    if (c.generation_entity) {

      add(
        c.show_generation,
        'Lifetime generation',
        generationText,
        '#ffffff'
      );
    }

    if (c.power_entity) {

      add(
        c.show_power,
        'Live generation',
        powerText,
        '#ffffff'
      );
    }

    patchSolarMarkup(this.shadowRoot, `

      <style>

        :host {
          display: block;
          container-type: inline-size;
        }

        ha-card {
          --accent: ${accent};
          --positive: ${positive};
          --columns: ${columns};
          --tile-gap: 9px;
          padding: 20px;
          border-radius: 20px;
          border: 1px solid ${accent}66;
          border-top: 4px solid ${accent};
          background: radial-gradient(
            circle at top left,
            ${accent}26 0%,
            #141a2e 35%,
            #080c18 100%
          );
          color: white;
          box-sizing: border-box;
          overflow: hidden;
        }

        .heading {
          display: flex;
          align-items: center;
          gap: 9px;
          color: var(--accent);
          font-size: ${titleSize}px;
          font-weight: 800;
          line-height: 1.25;
          margin-bottom: 22px;
          overflow-wrap: anywhere;
        }

        .heading ha-icon {
          --mdc-icon-size: 28px;
          flex-shrink: 0;
        }

        .sub {
          color: #c9c4d5;
          font-size: ${labelSize}px;
          font-weight: 500;
        }

        .total {
          font-size: clamp(22px, 6cqw, 38px);
          font-weight: 800;
          margin: 10px 0;
          color: var(--positive);
          line-height: 1.3;
          overflow-wrap: anywhere;
        }

        .cost {
          color: #aab2c4;
          font-size: 0.68em;
          font-weight: 600;
          white-space: nowrap;
        }

        .track {
          height: ${progressHeight}px;
          background: #30384b;
          border-radius: 30px;
          overflow: hidden;
          margin: 16px 0 10px;
        }

        .fill {
          height: 100%;
          border-radius: 30px;
          background: linear-gradient(
            90deg,
            ${progressStart},
            ${progressEnd}
          );
          box-shadow: 0 0 12px ${progressEnd}55;
          transition: width 0.3s ease;
        }

        .progress-labels {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          font-size: ${labelSize}px;
        }

        .recovered {
          color: var(--positive);
          font-weight: 700;
        }

        .remaining {
          color: #aab2c4;
        }

        .fully-recovered {
          display: flex;
          align-items: center;
          gap: 5px;
          color: #86efac;
          font-weight: 700;
        }

        .fully-recovered ha-icon {
          --mdc-icon-size: 16px;
        }

        .warning {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          background: rgba(251,191,36,0.09);
          border: 1px solid rgba(251,191,36,0.3);
          border-radius: 10px;
          padding: 12px;
          margin: 15px 0;
          color: #fcd34d;
          font-size: 12px;
          line-height: 1.5;
        }

        .warning ha-icon {
          flex-shrink: 0;
          --mdc-icon-size: 20px;
        }

        .warning ul {
          margin: 5px 0 0;
          padding-left: 16px;
        }

        .net-benefit {
          margin-top: 20px;
          padding: 17px;
          border-radius: 15px;
          border: 1px solid rgba(74,222,128,0.35);
          border-top: 3px solid #4ade80;
          background: radial-gradient(
            circle at top left,
            rgba(74,222,128,0.18),
            rgba(20,38,37,0.88) 55%,
            rgba(8,22,22,0.95)
          );
        }

        .net-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          font-size: ${labelSize}px;
          font-weight: 800;
          letter-spacing: 0.5px;
          color: #b8eacb;
        }

        .net-heading ha-icon {
          color: #4ade80;
          --mdc-icon-size: 26px;
          flex-shrink: 0;
        }

        .net-value {
          color: #4ade80;
          font-size: clamp(25px, 6cqw, 36px);
          line-height: 1.3;
          font-weight: 800;
          margin-top: 9px;
          overflow-wrap: anywhere;
        }

        .net-description {
          font-size: 11px;
          color: #a7c4b8;
          margin-top: 5px;
          line-height: 1.5;
        }

        .roi {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 8px;
          border-top: 1px solid rgba(74,222,128,0.18);
          margin-top: 14px;
          padding-top: 12px;
        }

        .roi-label {
          color: #b8eacb;
          font-size: ${labelSize}px;
          font-weight: 700;
        }

        .roi-value {
          color: #4ade80;
          font-size: 21px;
          font-weight: 800;
        }

        .grid {
          display: flex;
          flex-wrap: wrap;
          gap: var(--tile-gap);
          margin-top: 20px;
        }

        .tile {
          flex: 1 1 calc(
            (100% - (var(--columns) - 1) *
            var(--tile-gap)) / var(--columns)
          );
          container-type: inline-size;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          min-width: 0;
          background: #ffffff06;
          border: 1px solid #ffffff20;
          border-radius: 13px;
          padding: 13px;
          box-sizing: border-box;
        }

        .tile-label {
          color: #b7bbca;
          font-size: ${labelSize}px;
          font-weight: 700;
          letter-spacing: 0.3px;
          text-transform: uppercase;
          line-height: 1.4;
          min-height: 2.8em;
          overflow-wrap: anywhere;
        }

        .value {
          font-size: ${valueSize}px;
          font-size: clamp(
            ${Math.min(12, valueSize)}px,
            var(--fit-size),
            ${valueSize}px
          );
          font-weight: 800;
          line-height: 1.3;
          margin-top: 8px;
          font-variant-numeric: tabular-nums;
          overflow-wrap: anywhere;
        }

        footer {
          border-top: 1px solid #ffffff18;
          margin-top: 18px;
          padding-top: 12px;
          font-size: 11px;
          color: #aab2c4;
          line-height: 1.6;
        }

        .installed {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #d5d9e4;
          margin-bottom: 6px;
          font-size: 12px;
        }

        .installed ha-icon {
          color: var(--accent);
          --mdc-icon-size: 17px;
        }

        @container (max-width: 480px) {

          ha-card {
            --columns: ${Math.min(columns, 3)};
            padding: 16px;
          }

          .tile {
            padding: 10px;
          }
        }

        @container (max-width: 380px) {

          ha-card {
            --columns: ${Math.min(columns, 2)};
            padding: 14px;
          }

          .heading {
            font-size: ${Math.min(titleSize, 21)}px;
          }

          .tile {
            padding: 10px;
          }

          .tile-label {
            font-size: ${Math.min(labelSize, 11)}px;
          }

          .net-benefit {
            padding: 13px;
          }
        }

        @container (max-width: 240px) {

          ha-card {
            --columns: 1;
            padding: 10px;
          }
        }

        @media (prefers-reduced-motion: reduce) {

          .fill {
            transition: none;
          }
        }

      </style>

      <ha-card>

        <div class="heading">
          <ha-icon icon="mdi:solar-power"></ha-icon>
          ${esc(c.title)}
        </div>

        ${warnings.length ? `

          <div class="warning" role="status">

            <ha-icon icon="mdi:alert-circle-outline">
            </ha-icon>

            <div>

              <strong>Configuration notice</strong>

              <ul>
                ${warnings.map(w =>
                  `<li>${esc(w)}</li>`
                ).join('')}
              </ul>

            </div>

          </div>

        ` : ''}

        <div class="sub">
          INVESTMENT RECOVERED
        </div>

        <div class="total">

          ${esc(money(x.earned))}

          <span class="cost">
            / ${esc(money(cost))}
          </span>

        </div>

        <div class="track"
          role="progressbar"
          aria-label="Investment recovered"
          aria-valuemin="0"
          aria-valuemax="100"
          ${x.percent === null
            ? ''
            : `aria-valuenow="${progress}"`}>

          <div class="fill"
            style="width:${progress}%">
          </div>

        </div>

        <div class="progress-labels">

          <span class="recovered">

            ${x.percent === null
              ? (cost === null || cost <= 0
                ? 'Awaiting valid installation cost'
                : 'Awaiting financial data')
              : esc(x.percent.toFixed(1) + '% recovered')}

          </span>

          ${x.fullyRecovered ? `

            <span class="fully-recovered">

              <ha-icon icon="mdi:check-circle">
              </ha-icon>

              Fully recovered

            </span>

          ` : `

            <span class="remaining">

              ${remainingPercent === null
                ? ''
                : esc(
                    remainingPercent.toFixed(1) +
                    '% remaining'
                  )}

            </span>

          `}

        </div>

        ${showNetBenefit ? `

          <div class="net-benefit">

            <div class="net-heading">

              <span>NET BENEFIT AFTER PAYBACK</span>

              <ha-icon icon="mdi:trending-up">
              </ha-icon>

            </div>

            <div class="net-value">
              +${esc(money(x.netBenefit))}
            </div>

            <div class="net-description">
              Additional financial benefit above
              the original installation cost.
            </div>

            <div class="roi">

              <span class="roi-label">
                RETURN ON INVESTMENT
              </span>

              <span class="roi-value">
                +${esc(x.roi.toFixed(1))}%
              </span>

            </div>

            <div class="net-description">
              Based on recorded and estimated benefits.
              Maintenance or replacement costs may
              not be included.
            </div>

          </div>

        ` : ''}

        ${rows.length ? `

          <div class="grid">

            ${rows.map(r => {

              const length = Math.max(
                5,
                String(r.value).length
              );

              const fit = 155 / length;

              return `

                <div class="tile">

                  <div class="tile-label">
                    ${esc(r.label)}
                  </div>

                  <div class="value"
                    style="
                      color:${r.color};
                      --fit-size:${fit.toFixed(2)}cqw;
                    ">

                    ${esc(r.value)}

                  </div>

                </div>

              `;

            }).join('')}

          </div>

        ` : ''}

        ${c.show_footer !== false ? `

          <footer>

            <div class="installed">

              <ha-icon icon="mdi:calendar-check">
              </ha-icon>

              Installed ${esc(dateText)}

            </div>

            Estimated returns based on historical income
            and savings. Future performance may vary.
            Avoid overlapping benefits.

          </footer>

        ` : ''}

      </ha-card>

    `);
  }
}

class SolarInvestmentEditor extends HTMLElement {

  constructor() {

    super();

    this.attachShadow({ mode: 'open' });

    this.searchTerms = {};
  }

  setConfig(config) {

    this.config = { ...defaults, ...config };

    this.render();
  }

  set hass(hass) {

    const first = !this._hass;

    this._hass = hass;

    if (first || !this.shadowRoot.firstChild) {
      this.render();
    }
  }

  update(key, value) {

    this.config = {
      ...this.config,
      [key]: value
    };

    this.dispatchEvent(
      new CustomEvent('config-changed', {
        detail: { config: this.config },
        bubbles: true,
        composed: true
      })
    );
  }

  entityOptions(key, search = '') {

    const current = this.config[key] || '';

    const query = String(search).trim().toLowerCase();

    const entities = Object.keys(
      this._hass?.states || {}
    ).filter(id =>
      id.startsWith('sensor.') ||
      id.startsWith('input_number.')
    );

    const options = [...new Set([
      ...entities,
      ...(current ? [current] : [])
    ])].sort();

    const matches = options.filter(id => {

      const name =
        this._hass?.states?.[id]
          ?.attributes?.friendly_name || id;

      return id === current ||
        !query ||
        `${name} ${id}`.toLowerCase().includes(query);
    });

    return `

      <option value="">${current ? 'None (clear selection)' : 'Select an entity…'}</option>

      ${matches.map(id => {

        const name =
          this._hass?.states?.[id]
            ?.attributes?.friendly_name || id;

        const u =
          this._hass?.states?.[id]
            ?.attributes?.unit_of_measurement || '';

        return `

          <option value="${esc(id)}"
            ${id === current ? 'selected' : ''}>

            ${esc(name)}
            ${u ? ` (${esc(u)})` : ''}
            — ${esc(id)}

          </option>

        `;

      }).join('')}

    `;
  }

  render() {

    if (!this.config) return;

    const c = this.config;

    const openSections = new Set(
      Array.from(
        this.shadowRoot.querySelectorAll('details[open]')
      ).map(el => el.dataset.section)
    );

    const opened = section =>
      openSections.has(section) ? 'open' : '';

    const field = (
      key,
      label,
      type = 'text',
      min = '',
      max = '',
      step = ''
    ) => `

      <label>

        ${esc(label)}

        <input
          data-key="${key}"
          type="${type}"
          value="${esc(c[key] ?? '')}"
          ${min !== '' ? `min="${min}"` : ''}
          ${max !== '' ? `max="${max}"` : ''}
          ${step !== '' ? `step="${step}"` : ''}
        >

      </label>

    `;

    const entityField = (key, label) => `

      <div class="entity-field">

        <label for="search-${key}">
          ${esc(label)}
        </label>

        <div class="search-wrap">

          <ha-icon icon="mdi:magnify"></ha-icon>

          <input
            id="search-${key}"
            type="search"
            data-search="${key}"
            placeholder="Search entities..."
            value="${esc(this.searchTerms[key] || '')}"
          >

        </div>

        <div class="entity-hint" id="hint-${key}">
          Search for your sensor, then select it from the dropdown below.
        </div>

        <select
          data-key="${key}"
          aria-label="${esc(label)}"
          aria-describedby="hint-${key}">

          ${this.entityOptions(
            key,
            this.searchTerms[key] || ''
          )}

        </select>

        ${c[key] ? `

          <div class="selected-entity">
            ${esc(c[key])}
          </div>

        ` : ''}

      </div>

    `;

    const toggle = (key, label, defaultOn = true) => {

      const checked = defaultOn
        ? c[key] !== false
        : c[key] === true;

      return `

        <label class="toggle">

          <input
            type="checkbox"
            data-key="${key}"
            ${checked ? 'checked' : ''}
          >

          ${esc(label)}

        </label>

      `;
    };

    this.shadowRoot.innerHTML = `

      <style>

        :host {
          display: block;
          color: var(--primary-text-color);
        }

        h3 {
          font-size: 15px;
          margin: 22px 0 12px;
          border-bottom: 1px solid var(--divider-color);
          padding-bottom: 9px;
        }

        label {
          display: block;
          margin: 12px 0 6px;
          font-size: 13px;
        }

        input, select {
          display: block;
          box-sizing: border-box;
          width: 100%;
          min-width: 0;
          padding: 10px;
          margin-top: 6px;
          background: var(--card-background-color, #fff);
          color: var(--primary-text-color, #222);
          border: 1px solid var(--divider-color, #aaa);
          border-radius: 7px;
          font-size: 13px;
        }

        input[type=color] {
          height: 40px;
          padding: 5px;
        }

        .pair {
          display: grid;
          grid-template-columns:
            repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .toggle {
          display: flex;
          align-items: center;
          gap: 9px;
          margin: 12px 0;
        }

        .toggle input {
          width: 17px;
          height: 17px;
          margin: 0;
          flex-shrink: 0;
        }

        .note {
          font-size: 12px;
          line-height: 1.5;
          color: var(--secondary-text-color);
          background: var(--secondary-background-color);
          padding: 10px;
          border-radius: 7px;
          margin-top: 8px;
        }

        details {
          margin-top: 16px;
          border: 1px solid var(--divider-color);
          border-radius: 8px;
          padding: 12px;
        }

        summary {
          cursor: pointer;
          font-size: 14px;
          font-weight: 600;
        }

        .entity-field {
          margin-bottom: 18px;
        }

        .search-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }

        .search-wrap ha-icon {
          position: absolute;
          left: 10px;
          top: 16px;
          color: var(--secondary-text-color);
          --mdc-icon-size: 18px;
          pointer-events: none;
        }

        .search-wrap input {
          padding-left: 35px;
        }

        .entity-hint {
          margin-top: 6px;
          font-size: 12px;
          line-height: 1.4;
          color: var(--secondary-text-color, #888);
        }

        .selected-entity {
          margin-top: 6px;
          font-size: 11px;
          color: var(--secondary-text-color);
          overflow-wrap: anywhere;
        }

        .version {
          margin-top: 18px;
          font-size: 11px;
          text-align: center;
          color: var(--secondary-text-color);
        }

      </style>

      <h3>Investment details</h3>

      ${field('title', 'Card title')}

      <div class="pair">

        ${field(
          'installation_cost',
          'Installation cost',
          'number', 0, '', 0.01
        )}

        ${field(
          'currency',
          'Currency (ISO code)'
        )}

      </div>

      ${field(
        'installation_date',
        'Installation date',
        'date'
      )}

      <h3>Energy and financial sensors</h3>

      <div class="note">
        Select cumulative financial sensors covering
        the same investment period and using the
        selected currency. Electricity savings must
        exclude export income to avoid double counting.
      </div>

      ${entityField(
        'export_income_entity',
        'Lifetime export income'
      )}

      ${entityField(
        'savings_entity',
        'Lifetime electricity savings'
      )}

      ${entityField(
        'generation_entity',
        'Lifetime solar generation (optional)'
      )}

      ${entityField(
        'power_entity',
        'Live solar power (optional)'
      )}

      <details
        data-section="historical"
        ${opened('historical')}>

        <summary>Historical starting balances</summary>

        <div class="note">

          Only enter income or savings earned before
          your selected sensors started recording.

          Do not include amounts already recorded
          by those sensors.

          If you have no financial sensor for a
          category, enable its manual balance option.

          Manual balances do not update automatically.

        </div>

        ${field(
          'historical_income',
          'Historical export income',
          'number', '', '', 0.01
        )}

        ${toggle(
          'manual_income',
          'Use manual export income if no sensor is selected',
          false
        )}

        ${field(
          'historical_savings',
          'Historical electricity savings',
          'number', '', '', 0.01
        )}

        ${toggle(
          'manual_savings',
          'Use manual electricity savings if no sensor is selected',
          false
        )}

      </details>

      <details
        data-section="appearance"
        ${opened('appearance')}>

        <summary>Appearance and colours</summary>

        <div class="pair">

          ${field(
            'accent',
            'Accent colour',
            'color'
          )}

          ${field(
            'positive_colour',
            'Savings colour',
            'color'
          )}

          ${field(
            'progress_start',
            'Progress start colour',
            'color'
          )}

          ${field(
            'progress_end',
            'Progress end colour',
            'color'
          )}

          ${field(
            'progress_height',
            'Progress bar thickness (px)',
            'number', 6, 30, 1
          )}

          ${field(
            'columns',
            'Number of columns',
            'number', 1, 4, 1
          )}

          ${field(
            'title_size',
            'Title font size (px)',
            'number', 14, 40, 1
          )}

          ${field(
            'value_size',
            'Maximum value font size (px)',
            'number', 12, 36, 1
          )}

          ${field(
            'label_size',
            'Label font size (px)',
            'number', 9, 20, 1
          )}

        </div>

        <div class="note">

          Tiles automatically expand to fill
          incomplete rows. Financial text scales
          according to available space, and narrow
          screens use fewer columns.

        </div>

      </details>

      <details
        data-section="visibility"
        ${opened('visibility')}>

        <summary>Visible information</summary>

        ${toggle(
          'show_export_income',
          'Export income'
        )}

        ${toggle(
          'show_savings',
          'Electricity savings'
        )}

        ${toggle(
          'show_remaining',
          'Remaining investment'
        )}

        ${toggle(
          'show_annual',
          'Annual benefit'
        )}

        ${toggle(
          'show_daily',
          'Daily average'
        )}

        ${toggle(
          'show_payback',
          'Payback remaining'
        )}

        ${toggle(
          'show_payoff',
          'Estimated payoff'
        )}

        ${toggle(
          'show_generation',
          'Lifetime generation'
        )}

        ${toggle(
          'show_power',
          'Live solar generation'
        )}

        ${toggle(
          'show_net_benefit',
          'Net benefit after payback and ROI'
        )}

        <div class="note">

          The net benefit panel automatically
          appears when 100% of the installation
          cost has been recovered.

        </div>

        ${toggle(
          'show_footer',
          'Installation date and footer'
        )}

      </details>

      <div class="version">
        Solar Investment & Payback · V${VERSION}
      </div>

    `;

    this.shadowRoot
      .querySelectorAll('[data-search]')
      .forEach(input => {

        input.addEventListener('input', () => {

          const key = input.dataset.search;

          this.searchTerms[key] = input.value;

          const select = this.shadowRoot.querySelector(
            'select[data-key="' + key + '"]'
          );

          if (select) {

            select.innerHTML = this.entityOptions(
              key,
              input.value
            );
          }

        });
      });

    this.shadowRoot
      .querySelectorAll('[data-key]')
      .forEach(el => {

        el.addEventListener('change', () => {

          let value;

          if (el.type === 'checkbox') {
            value = el.checked;

          } else if (el.type === 'number') {
            value = numeric(el.value);

          } else {
            value = el.value;
          }

          this.update(el.dataset.key, value);

        });
      });
  }
}

if (!customElements.get(TAG)) {

  customElements.define(
    TAG,
    SolarInvestmentCard
  );
}

if (!customElements.get(TAG + '-editor')) {

  customElements.define(
    TAG + '-editor',
    SolarInvestmentEditor
  );
}

window.customCards = window.customCards || [];

if (!window.customCards.some(x => x.type === TAG)) {

  window.customCards.push({

    type: TAG,

    name: 'Solar Investment & Payback',

    description:
      'Track solar investment, energy savings, estimated payback and post-payback financial benefit.',

    preview: true

  });
}

console.info(
  '%c SOLAR INVESTMENT & PAYBACK %c V' + VERSION + ' ',
  'color:#ffbb54;background:#141a2e;font-weight:bold;',
  'color:#ffffff;background:#263348;'
);

