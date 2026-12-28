# Solar Investment & Payback Card

A custom Home Assistant dashboard card for tracking solar investment, electricity savings, export income, estimated payback and return on investment.

**Status:** Tested on desktop Safari and iPhone, including installation through HACS as a custom repository. Not yet listed in the HACS default catalogue.

## Screenshots

Examples from a working Home Assistant installation. The fully recovered example uses a temporary test installation cost.

| Investment recovery | After payback |
| --- | --- |
| ![Solar investment recovery card](https://raw.githubusercontent.com/peterbuch4/solar-investment-payback-card/main/investment-overview.png) | ![Fully recovered investment with net benefit and ROI](https://raw.githubusercontent.com/peterbuch4/solar-investment-payback-card/main/investment-recovered.png) |

### Visual configuration editor

![Visual card editor with configurable appearance and columns](https://raw.githubusercontent.com/peterbuch4/solar-investment-payback-card/main/visual-editor.png)

### Mobile layout

![Solar investment card on iPhone](https://raw.githubusercontent.com/peterbuch4/solar-investment-payback-card/main/mobile-layout.png)

## Features

- Investment recovery progress bar
- Lifetime export income and electricity savings
- Estimated annual and daily benefit, remaining investment and estimated payoff
- Net benefit and ROI panel after full recovery
- Optional lifetime solar generation and live solar power
- Searchable entity selectors, visual configuration, custom colours, fonts, columns and metric visibility
- Historical starting balances and manual financial balances

## Required data

Enter the total installation cost and installation date. Select cumulative monetary sensors for export income and electricity savings (excluding export income). Both must cover the same investment period and use the same currency. If a category does not apply, use an explicit manual zero balance.

Optional: lifetime solar generation and live solar power.

## Sensor creation guide

If you do not already have suitable financial sensors, follow the [step-by-step setup guide](examples/README.md). It includes copy-and-paste YAML for solar-only systems, existing financial sensors, and solar-and-battery systems, plus a manual-balance option. The examples require your own source entities and validation against your bills. Their calculations and availability checks have been tested with simulated data using Jinja; they have not been tested in a live Home Assistant installation.

## Manual installation

Download [`solar-investment-payback-card.js`](solar-investment-payback-card.js) and copy it to `/config/www/`. In Home Assistant, go to Settings → Dashboards → Resources and add `/local/solar-investment-payback-card.js` as a JavaScript module. Refresh the browser and add the card using the visual editor or manual YAML.

```yaml
type: custom:solar-investment-payback-card
title: Solar Investment & Payback
currency: GBP
installation_cost: 7000
installation_date: "2025-03-06"
export_income_entity: sensor.solar_export_income_so_far
savings_entity: sensor.solar_electricity_savings_so_far
generation_entity: sensor.solar_lifetime_generated
power_entity: sensor.solar_power
```

Replace the example entity IDs with your own. The supplied sensor examples normally create `sensor.solar_electricity_savings_so_far` for electricity savings; select that entity if using those examples.

## Install via Home Assistant Marketplace (HACS custom repository)

[![Open your Home Assistant instance and open this repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=peterbuch4&repository=solar-investment-payback-card&category=plugin)

Use the Marketplace button above to open this custom Dashboard repository directly in Home Assistant, or follow the manual HACS steps below.

In HACS, open the custom repositories menu and add `https://github.com/peterbuch4/solar-investment-payback-card` as a Dashboard repository. Download the card, refresh your browser, then add Solar Investment & Payback from the dashboard card picker. Configure the installation details and financial entities in the visual editor. Both manual installation and HACS custom repository installation have been tested. Do not load both manual and HACS copies simultaneously.

## Selecting sensors in the visual editor

Each entity selector has two controls: a search box and a dropdown underneath it.

1. Type part of the entity ID or friendly name into the search box (for example, `solar_export_income`).
2. Click the dropdown directly below the search box (initially labelled **Select an entity…**).
3. Select the correct sensor from the filtered list. Typing into the search box alone does not select a sensor.
4. Repeat for lifetime electricity savings and, optionally, lifetime solar generation and live solar power.
5. Check the live preview and save the card.

If a financial category does not apply, leave the dropdown unselected (or choose None to clear it) and configure its manual balance under Historical starting balances.

## Troubleshooting

- Card not found: check the JavaScript module resource, file name and browser cache.
- Configuration notice: verify installation cost, date, selected financial entities and their numeric states in Developer Tools → States.
- No export payments: leave export income unselected, enable manual export income and enter zero.
- Unexpected totals: check currency units, counter resets, historical offsets and double counting.
- Net benefit panel missing: it appears only after full recovery and when enabled under Visible information.

## Financial calculations

Total benefit = export income + electricity savings. Recovery percentage = total benefit / installation cost × 100. Annual benefit is estimated from the lifetime daily average × 365.25. Remaining investment is the installation cost less total benefit, floored at zero. After payback, net benefit is total benefit less installation cost, and ROI is net benefit divided by installation cost.

Include the cost of batteries if their benefits are counted. Avoid double counting export income and historical balances. Grid export is not necessarily solar export when batteries charge from the grid. Forecasts are estimates; maintenance, financing and replacement costs may not be included.

## Licence

MIT. See [LICENSE](LICENSE).
