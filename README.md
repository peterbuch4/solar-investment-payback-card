# Solar Investment & Payback Card

A custom Home Assistant dashboard card for tracking solar investment, electricity savings, export income, estimated payback and return on investment.

**Status:** Development version 0.4.1, tested locally on desktop Safari and iPhone. The public installation package is being prepared; not yet released through HACS.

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

## Manual installation (once the JavaScript file is available)

Copy `solar-investment-payback-card.js` to `/config/www/`. In Home Assistant, go to Settings → Dashboards → Resources and add `/local/solar-investment-payback-card.js` as a JavaScript module. Refresh the browser and add the card using the visual editor or manual YAML.

```yaml
type: custom:solar-investment-payback-card
title: Solar Investment & Payback
currency: GBP
installation_cost: 7000
installation_date: "2025-03-06"
export_income_entity: sensor.solar_export_income_so_far
savings_entity: sensor.solar_self_use_savings_so_far
generation_entity: sensor.solar_lifetime_generated
power_entity: sensor.solar_power
```

Replace the example entity IDs with your own.

## Financial calculations

Total benefit = export income + electricity savings. Recovery percentage = total benefit / installation cost × 100. Annual benefit is estimated from the lifetime daily average × 365.25. Remaining investment is the installation cost less total benefit, floored at zero. After payback, net benefit is total benefit less installation cost, and ROI is net benefit divided by installation cost.

Include the cost of batteries if their benefits are counted. Avoid double counting export income and historical balances. Grid export is not necessarily solar export when batteries charge from the grid. Forecasts are estimates; maintenance, financing and replacement costs may not be included.

## Licence

MIT. See [LICENSE](LICENSE).
