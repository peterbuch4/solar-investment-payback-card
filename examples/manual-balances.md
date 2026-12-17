# Manual balances

No financial sensor is needed if you maintain cumulative totals yourself.

1. In the visual card editor, set the relevant financial entity to None.
2. Expand Historical starting balances.
3. Enter your cumulative export income or electricity savings, in the card currency.
4. Tick the corresponding manual balance option. For zero export payments, enter 0 and tick the option.
5. Save and update the manual figures periodically.

If you later select a sensor, the historical figure becomes an additive offset. Set it to zero if the sensor already includes that history.

Example (illustrative values):

```yaml
type: custom:solar-investment-payback-card
installation_cost: 7000
installation_date: "2025-03-06"
currency: GBP
manual_income: true
manual_savings: true
historical_income: 900
historical_savings: 1000
```

Manual figures do not automatically update.