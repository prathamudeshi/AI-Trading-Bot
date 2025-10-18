# Security & Risk

- Live trading only. Double-check limits and symbols.
- Use `RISK_WHITELIST_SYMBOLS` to restrict tradables.
- Keep `.env` out of source control; rotate `KITE_ACCESS_TOKEN` regularly.
- Logging:
  - Avoid logging sensitive tokens.
  - Set `LOG_LEVEL` appropriately; use production JSON logs in live environments.
- Availability:
  - The MCP server is stateless; consider process supervision for reliability.


