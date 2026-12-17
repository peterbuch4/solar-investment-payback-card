# Financial sensor setup

The card performs payback calculations, not energy accounting. Use cumulative monetary amounts in the selected currency (e.g. GBP, not pence), covering the same investment period.

## Choose the appropriate example

- [Solar only, constant rates](solar-only.yaml): an estimate using lifetime PV generation and export energy. Only appropriate if there is no battery or other source of export and the energy counters cover the same period.
- [Existing financial sensors](existing-financial-sensors.yaml): works with solar, batteries and variable tariffs if the source data is appropriate.
- [Solar and battery](solar-and-battery.yaml): uses cumulative actual electricity expenditure versus a comparable no-system benchmark, with export income tracked separately. You must supply the benchmark and actual expenditure totals; the template cannot reconstruct them.
- [Manual balances](manual-balances.md): use bill totals or historical records when automated data is unavailable.

## Adding template YAML

1. Back up your Home Assistant configuration.
2. Open your configuration editor (Studio Code Server or File Editor).
3. If you already have `template: !include_dir_merge_list templates/` in configuration.yaml, create `/config/templates/solar_investment.yaml` and paste one example into it.
4. If you have no existing template configuration, create the templates directory and add the following top-level entry to configuration.yaml:

```yaml
template: !include_dir_merge_list templates/
```

If you already use another template include or an inline template list, integrate the example into that existing structure instead. Do not add a second template key.
5. Replace the placeholder source entity IDs, rates and currency with your own. Use only one example unless you deliberately rename the sensors and unique IDs. All examples create the same two financial sensor names.
6. Check configuration in Developer Tools → YAML, then reload template entities if available, or restart Home Assistant.
7. In Developer Tools → States, confirm the two sensors have sensible numeric values. If unavailable, check source IDs and units.
8. Select the sensors in the card's visual editor. The usual entity IDs are `sensor.solar_export_income_so_far` and `sensor.solar_electricity_savings_so_far`; check actual IDs in your system.

## Important assumptions

For solar-only systems, self-consumed solar energy can be approximated by generation minus solar export, ignoring losses. This is not a safe calculation for batteries that charge from the grid. Variable rates require actual monetary totals or an explicitly approximate historical weighted-average rate; today's rate must not be applied to all past energy as if it were exact.

For battery systems, compare electricity import spending against a credible counterfactual for the same household consumption and time period. Include charging costs and losses in actual spending. Use consistent treatment of standing charges, EV charging, tariff changes and taxes. Do not subtract export credits from actual import spending if export revenue is supplied separately. A historical bill benchmark is only an estimate and may be distorted by changes in usage or prices. Do not include savings attributable to equipment omitted from installation cost.

All counters must be cumulative, not daily or monthly resetting counters. Preserve offsets across inverter replacements or resets, or use the card's historical balances for amounts not already included. No currency conversion is performed. Negative electricity savings are possible.

These examples are starting points, not universal plug-and-play sensors. Validate them against your own bills before relying on the figures.